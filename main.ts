// Hourly Solana Trading Bot Sprint — cold-start momentum rotation.
//
// The final window is 3 days (72 hourly bars) with no warm-up history, so
// the bot bootstraps like buy-and-hold and then rotates:
//   - Bar 0: buy an equal slice of every priced symbol (never above the
//     max-weight cap), so the first day is fully invested like the
//     baseline it has to beat.
//   - Every 12 bars after that: rank symbols by trailing return over the
//     last min(24, elapsed) bars, keep the top 5 with a positive trailing
//     return, sell everything else outright (proceeds sit in cash when
//     nothing is trending up — in a falling tape that alone beats holding
//     the whole universe), and buy the entrants on the next bar once the
//     sell proceeds have landed. Entrant size: cash split evenly, capped
//     by max_weight_bps of equity. Kept positions are never resized, so
//     turnover (and the 10 bps fee + slippage + pool impact on each leg)
//     stays low: a 72-bar window sees rebalances at bars 0/12/24/36/48/60.
// Parameters (24-bar lookback, 12-bar rebalance, top 5, positive-only)
// were chosen on the kit's dev window: over its 136 bars this ruleset
// lost about $594 of $10,000 against buy-and-hold's $869 in a falling
// market, and beat buy-and-hold in 5 of 8 rolling cold-start 72-bar
// windows (average +$96). Faster rotation (4-8 bars) churned fees and
// whipsawed; slower (24 bars) reacted too late. Deterministic: no clock,
// no randomness, ties break by universe order.
import { BPS, runBars, type BarsState, type BuyInput, type OrderInput } from './vendor/makefun-bars.ts';

const LOOKBACK = 24;
const REBALANCE_EVERY = 12;
const TOP_N = 5;
const MAX_SLIPPAGE_BPS = 10_000;

const closes = new Map<string, (bigint | null)[]>();
let entering: string[] | null = null;
let started = false;

function buys(state: BarsState, symbols: readonly string[]): BuyInput[] {
  const { caps, fees } = state.hello;
  const coming = symbols
    .filter((s) => !state.positions.has(s) && state.close(s) !== null)
    .slice(0, caps.max_orders_per_bar);
  if (coming.length === 0 || state.cash <= 0n) return [];
  const even = state.cash / BigInt(coming.length);
  const byWeight = (BigInt(caps.max_weight_bps) * state.equity) / BPS;
  const slice = even < byWeight ? even : byWeight;
  if (slice < BigInt(fees.min_notional_quote_units)) return [];
  return coming.map((symbol) => ({ side: 'buy', symbol, notional_quote_units: slice, max_slippage_bps: MAX_SLIPPAGE_BPS }));
}

await runBars({
  onBatch(state, batch) {
    for (const { symbol } of state.hello.symbols) {
      const arr = closes.get(symbol) ?? [];
      arr.push(state.close(symbol));
      closes.set(symbol, arr);
    }
    if (state.warmingUp) return [];
    const t = batch.seq - state.warmupBars;
    if (!started) {
      started = true;
      const priced = state.hello.symbols.map((s) => s.symbol).filter((s) => state.close(s) !== null);
      return buys(state, priced);
    }
    if (entering !== null) {
      const orders = buys(state, entering);
      entering = null;
      return orders;
    }
    if (t % REBALANCE_EVERY !== 0) return [];
    const look = Math.min(LOOKBACK, t);
    const ranked: { symbol: string; now: bigint; then: bigint }[] = [];
    for (const { symbol } of state.hello.symbols) {
      const arr = closes.get(symbol)!;
      const now = arr[arr.length - 1];
      const then = arr[arr.length - 1 - look];
      if (now !== null && now !== undefined && then !== null && then !== undefined && then > 0n) {
        ranked.push({ symbol, now, then });
      }
    }
    ranked.sort((a, b) => {
      const l = a.now * b.then;
      const r = b.now * a.then;
      return l > r ? -1 : l < r ? 1 : 0;
    });
    const want = ranked.filter((x) => x.now > x.then).slice(0, TOP_N).map((x) => x.symbol);
    const sells: OrderInput[] = [...state.positions]
      .filter(([symbol]) => !want.includes(symbol))
      .map(([symbol, p]) => ({ side: 'sell', symbol, qty: p.qty, max_slippage_bps: MAX_SLIPPAGE_BPS }));
    if (sells.length === 0) return buys(state, want);
    entering = want;
    return sells;
  },
});
