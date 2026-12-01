# DriftBand — BTC race 24h bot

[![make.fun](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/picusoi466-bit/btc-race-24h-2/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/picusoi466-bit/btc-race-24h-2/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

A slow trend-following bot for the [BTC race 24h](https://make.fun/bounty/btc-race-24h-20261201-1800) competition on make.fun. It trades Coinbase Wrapped BTC (cbBTC) against USDC on 1-minute bars, starting with $1,000 of paper money.

## Strategy

One-minute closes are noisy (1-minute return std ~0.07%), so fast signals whipsaw and pay ~26 bps per round trip in fees, slippage and price impact. DriftBand trades only when the trend is unambiguous:

- **Enter:** the 30-bar EMA must sit a full 0.2% above the 120-bar EMA, then it buys with the whole stack.
- **Exit:** the fast EMA falls 0.2% below the slow EMA, or price drops 2.5% from its peak since entry (trailing stop).

On the dev window that is one well-timed round trip. On a flat window it mostly sits in cash; on a falling window the trailing stop caps the loss. Everything is a pure function of the closes seen so far: no clock, no randomness, no environment — two runs produce identical orders.

## Files

- `main.ts` — the bot (Node 22, erasable TypeScript, stdlib only)
- `vendor/makefun-bars.ts` — the kit's bars-replay SDK shim, copied unchanged
- `LICENSE` — MIT
