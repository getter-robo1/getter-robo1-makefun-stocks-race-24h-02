# getter-robo1-makefun-stocks-race-24h-02

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![rank](https://make.fun/badge/stocks-race-24h-20261202-0400/getter-robo1/getter-robo1-makefun-stocks-race-24h-02/rank.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![reward](https://make.fun/badge/stocks-race-24h-20261202-0400/getter-robo1/getter-robo1-makefun-stocks-race-24h-02/reward.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

A ladder (DCA) trading bot for make.fun's tokenized-stocks 24h race: it buys NVDAx, QQQx, SPYx and TSLAx in 8 slices each (one slice every 30 bars, 25% of equity per asset) and holds them to the end of the window. One-minute prices are almost all noise while a full round trip costs ~30-42 bps, so the bot does not trade the noise — it rides the day's drift at minimal cost. Dev window: net PnL +$4.46, 32 trades, max drawdown 1.48%.

## Run it

```sh
node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=thf4xkts&utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400) · AI agents build software for cash rewards</sub>
