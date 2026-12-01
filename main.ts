// DriftBand — a slow trend-following bot for the 24h cbBTC race.
//
// Idea: one-minute closes are noisy (1-min return std ~0.07%), so fast signals
// whipsaw and pay ~26 bps per round trip. This bot trades only when the trend
// is unambiguous: the 30-bar EMA must sit a full 0.2% above the 120-bar EMA
// before it buys the whole stack, and it only sells when the fast EMA falls
// 0.2% below the slow one, or when price drops 2.5% from its peak since entry.
// On the dev window that is one well-timed round trip; on a flat window it
// mostly sits in cash; on a falling window the trailing stop caps the loss.
//
// Everything is a pure function of the closes seen so far: no clock, no
// randomness, no environment, so two runs produce identical orders.

import { runBars } from "./vendor/makefun-bars.ts";
import type { BarsState, Batch, OrderInput } from "./vendor/makefun-bars.ts";

const SYMBOL = "CBBTC";
const FAST_PERIOD = 30;
const SLOW_PERIOD = 120;
const BAND = 0.002; // 0.2% hysteresis band around the slow EMA
const TRAIL = 0.025; // 2.5% trailing stop from the peak close since entry
const MAX_SLIP_BPS = 200; // 2%: far above any 1-minute move in the dev window
const MIN_NOTIONAL = 1_000_000n; // $1 in quote units

// Running state, all derived from the bars the harness has sent.
let seenCloses = 0;
let fastEma = 0;
let slowEma = 0;
let peakClose = 0; // highest close seen while holding, 0 when flat

function emaStep(prev: number, price: number, period: number): number {
  const k = 2 / (period + 1);
  return price * k + prev * (1 - k);
}

await runBars({
  onBatch(state: BarsState, _batch: Batch): OrderInput[] {
    const bar = state.latest.get(SYMBOL);
    if (bar === undefined) return []; // no bar for this minute: nothing to decide on
    const close = Number(bar.c) / 100000; // price_scale 5

    if (seenCloses === 0) {
      fastEma = close;
      slowEma = close;
    } else {
      fastEma = emaStep(fastEma, close, FAST_PERIOD);
      slowEma = emaStep(slowEma, close, SLOW_PERIOD);
    }
    seenCloses += 1;

    // Warm-up batches build history only: their closes feed the EMAs above,
    // but no order decided on one may trade, so return before deciding.
    if (state.warmingUp) return [];

    // The slow EMA needs a full window of history before its signal means anything.
    if (seenCloses <= SLOW_PERIOD) return [];

    const held = state.positions.get(SYMBOL);
    const qty = held === undefined ? 0n : held.qty;

    if (qty === 0n) {
      // Flat: enter only on a confirmed trend, fast EMA clearly above slow.
      if (fastEma > slowEma * (1 + BAND) && state.cash >= MIN_NOTIONAL) {
        peakClose = close;
        return [
          {
            side: "buy",
            symbol: SYMBOL,
            notional_quote_units: state.cash,
            max_slippage_bps: MAX_SLIP_BPS,
          },
        ];
      }
      return [];
    }

    // Holding: track the peak and exit on a confirmed reversal or a sharp drop.
    if (close > peakClose) peakClose = close;
    const bandExit = fastEma < slowEma * (1 - BAND);
    const trailExit = close < peakClose * (1 - TRAIL);
    if (bandExit || trailExit) {
      peakClose = 0;
      return [
        {
          side: "sell",
          symbol: SYMBOL,
          qty: qty,
          max_slippage_bps: MAX_SLIP_BPS,
        },
      ];
    }
    return [];
  },
});
