# Cold-Start Momentum

[![make.fun · u-vinzsenzo-hourly-solana-trading-5475075b](https://make.fun/badge/u-vinzsenzo-hourly-solana-trading-5475075b.svg)](https://make.fun/bounty/u-vinzsenzo-hourly-solana-trading-5475075b?utm_source=github&utm_medium=readme&utm_campaign=u-vinzsenzo-hourly-solana-trading-5475075b)
[![rank](https://make.fun/badge/u-vinzsenzo-hourly-solana-trading-5475075b/dagedao/cold-start-momentum/rank.svg)](https://make.fun/bounty/u-vinzsenzo-hourly-solana-trading-5475075b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-vinzsenzo-hourly-solana-trading-5475075b)
[![reward](https://make.fun/badge/u-vinzsenzo-hourly-solana-trading-5475075b/dagedao/cold-start-momentum/reward.svg)](https://make.fun/bounty/u-vinzsenzo-hourly-solana-trading-5475075b?utm_source=github&utm_medium=readme&utm_campaign=u-vinzsenzo-hourly-solana-trading-5475075b)

Hourly Solana trading bot for the make.fun bounty "Hourly Solana Trading Bot Sprint" (bars-replay/v1, Node 22, vendored SDK in `vendor/`).

The final window is 72 hourly bars with no warm-up, so the bot bootstraps like buy-and-hold — equal slice of every symbol on bar 0 — then rotates every 12 bars: rank by trailing 24-bar return, keep the top 5 with a positive trailing return, sell the rest to cash, buy entrants next bar once proceeds land. Low turnover keeps the 10 bps fee, slippage and pool impact from eating the edge.

On the kit's dev window (136 bars, official `grade-local`): net PnL -$617.86 on $10,000 vs buy-and-hold's -$869.34, 30 trades, max drawdown 6.2%, guardrails met, two executions byte-identical. In rolling cold-start 72-bar windows inside the dev data it beat buy-and-hold in 5 of 8 (average +$96).

![results](screenshots/results.png)

MIT licensed.
