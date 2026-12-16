// Small client-side indicator used by browser-evaluated price alerts.
export function rsi(values: number[], period = 14): number | null {
  if (values.length < period + 1) return null
  let gain = 0
  let loss = 0
  for (let i = 1; i <= period; i++) {
    const diff = values[i] - values[i - 1]
    if (diff >= 0) gain += diff
    else loss -= diff
  }
  gain /= period
  loss /= period
  for (let i = period + 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1]
    gain = (gain * (period - 1) + (diff > 0 ? diff : 0)) / period
    loss = (loss * (period - 1) + (diff < 0 ? -diff : 0)) / period
  }
  if (loss === 0) return 100
  return 100 - 100 / (1 + gain / loss)
}
