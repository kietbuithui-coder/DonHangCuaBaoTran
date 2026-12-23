// The best runs this browser has seen. No DOM here.
export const KEEP = 5;
export function addRecord(list = [], run) {
  return [...list, run].sort((a, b) => b.days - a.days).slice(0, KEEP);
}
