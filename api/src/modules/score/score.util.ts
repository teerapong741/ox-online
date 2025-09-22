export function expectedScore(rA: number, rB: number) {
  return 1 / (1 + Math.pow(10, (rB - rA) / 400));
}

export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}