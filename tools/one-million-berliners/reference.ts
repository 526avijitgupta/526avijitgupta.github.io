// Canonical single-threaded kernel. The other engines implement this contract.
export function step(
  route: Uint32Array, phase: Uint32Array, speed: Uint32Array,
  table: Int32Array, positions: Float32Array, count: number
): void {
  for (let i = 0; i < count; i++) {
    const p = (phase[i] + speed[i]) & 65535;
    phase[i] = p;
    const segment = p >>> 8;
    const fraction = p & 255;
    const base = route[i] * 512;
    const a = base + segment * 2;
    const b = base + ((segment + 1) & 255) * 2;
    const x = table[a], y = table[a + 1];
    positions[i * 2] = x + (((table[b] - x) * fraction) >> 8);
    positions[i * 2 + 1] = y + (((table[b + 1] - y) * fraction) >> 8);
  }
}
