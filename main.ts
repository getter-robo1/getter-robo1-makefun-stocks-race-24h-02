// stocks-race-24h-02: bot ladder (DCA) untuk lomba bot saham tokenisasi 24 jam.
//
// Ide (dari data dev window, bukan dari kode bot lain):
// - Harga 1-menit keempat aset hampir semuanya noise: median |return 1 mnt| 0-2 bps,
//   sedangkan satu round trip penuh menelan ~30-42 bps (fee 10 + slip 5 + impact).
//   Semua baseline aktif di kit (momentum, ema-cross, adx, rsi-bollinger) RUGI
//   $32-$65 di dev karena churn. Satu-satunya baseline yang profit adalah
//   buy-and-hold (+$1,96) — hari dev memang drift naik (+0,15% s.d. +1,32%).
// - Jadi bot ini TIDAK trading aktif: ia membeli keempat aset secara bertahap
//   (ladder) lalu menahannya sampai akhir. Keuntungan datang dari drift hari itu,
//   bukan dari menebak tiap menit.
// - Ladder 8 slice x 30 bar per aset = 32 trade, memenuhi guardrail balapan
//   (>= 20 trade) dengan margin, sementara fee tetap proporsional notional
//   (slice kecil = impact kecil). Tidak ada exit, tidak ada stop: setiap aturan
//   keluar yang diuji di backtester malah merugi karena whipsaw (hasil berubah
//   drastis hanya karena geser threshold 15 bps — overfit satu hari).
// - Deterministik: tidak ada clock, env, atau Math.random. Semua keputusan hanya
//   dari bar yang dikirim harness + hello.seed (tidak dipakai).
//
// Aturan main:
// - Target tiap aset 25% dari ekuitas saat slice diputuskan.
// - 8 slice per aset, satu slice tiap 30 bar tradable (seq - warmupBars).
// - Slice = target / 8, dibatasi weight room (maks 50% ekuitas per posisi),
//   kas yang tersisa di reply ini, dan notional minimum $1.
// - Slice yang ditolak harness (terlihat di fills batch berikut) dihitung ulang
//   dan dicoba lagi bar berikut; slice yang dilewati karena kas kurang juga
//   dicoba lagi bar berikut, bukan 30 bar kemudian.
// - Tidak ada order jual: harness menutup semua posisi otomatis di akhir window.
// - Tidak ada entry baru setelah bar tradable 1380.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

const SYMBOLS = ['NVDAX', 'QQQX', 'SPYX', 'TSLAX'];
const SLICES = 8;
const INTERVAL_BARS = 30;
const ENTER_CUTOFF = 1380;
const MAX_SLIPPAGE_BPS = 200;
const MIN_NOTIONAL = 1_000_000n; // $1 dalam micro-USDC

interface AssetState {
  slicesBought: number;
  nextSeq: number;
}

const assets = new Map<string, AssetState>();
for (const s of SYMBOLS) {
  assets.set(s, { slicesBought: 0, nextSeq: 0 });
}

function sliceClientId(symbol: string, n: number): string {
  return `${symbol.toLowerCase()}-s${n}`;
}

// ---------------------------------------------------------------------------
// Logika per batch: (1) periksa fills batch ini — slice yang ditolak dihitung
// ulang supaya dicoba lagi; (2) kirim slice ladder yang jatuh tempo.
// ---------------------------------------------------------------------------
function onBatch(state: BarsState, batch: Batch): OrderInput[] {
  // (1) Slice yang ditolak pada batch sebelumnya: batalkan hitungannya.
  for (const f of batch.fills) {
    if (f.status !== 'rejected' || f.side !== 'buy') continue;
    const st = assets.get(f.symbol);
    if (!st) continue;
    const m = /^([a-z]+)-s(\d+)$/.exec(f.client_id);
    if (!m) continue;
    const n = Number(m[2]);
    if (n === st.slicesBought) {
      st.slicesBought -= 1;
      st.nextSeq = state.seq + 1;
    }
  }

  const tradableSeq = state.seq - state.warmupBars;
  if (state.warmingUp || tradableSeq < 0 || tradableSeq >= ENTER_CUTOFF) {
    return [];
  }

  const orders: OrderInput[] = [];
  let cashLeft = state.cash;

  for (const symbol of SYMBOLS) {
    const st = assets.get(symbol)!;
    if (st.slicesBought >= SLICES) continue;
    if (tradableSeq < st.nextSeq) continue;
    if (state.close(symbol) === null) {
      st.nextSeq = state.seq + 1; // belum ada bar aset ini: coba lagi bar berikut
      continue;
    }
    const target = state.equity / 4n; // 25% ekuitas
    let notional = target / BigInt(SLICES);
    const room = state.weightRoom(symbol);
    if (notional > room) notional = room;
    if (notional > cashLeft) notional = cashLeft;
    if (notional < MIN_NOTIONAL) {
      st.nextSeq = state.seq + 1; // kas/room belum cukup: coba lagi bar berikut
      continue;
    }
    orders.push({
      side: 'buy',
      symbol,
      notional_quote_units: notional,
      max_slippage_bps: MAX_SLIPPAGE_BPS,
      client_id: sliceClientId(symbol, st.slicesBought + 1),
    });
    cashLeft -= notional;
    st.slicesBought += 1;
    st.nextSeq = state.seq + INTERVAL_BARS;
  }

  return orders;
}

await runBars({ onBatch });
