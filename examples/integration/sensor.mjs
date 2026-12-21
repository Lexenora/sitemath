// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §§20–21
/** Biblioteca simulada e independente. As leituras são locais e determinísticas. */
export function above(value, limit) { return value > limit; }
export const scale = Object.freeze({ unit: "kg" });
export async function sample(stop) {
  stop.throwIfAborted();
  return 12;
}
export function* rows() { yield 3; yield 12; }
export function readings(next, close, fail, stop) {
  if (stop.aborted) return;
  next(12);
  if (!stop.aborted) close();
}
export function calibrate() { throw Error("NOT_SUPPORTED"); }

/** Mesmo domínio em uso independente e na transformação do literal. */
export async function kilograms(text) {
  if (!/^[0-9]+kg$/u.test(text)) throw Error("UNIT");
  const value = Number(text.slice(0, -2));
  if (!Number.isSafeInteger(value)) throw Error("RANGE");
  return value;
}
