// AssemblyScript is a separate compiler/language, not TypeScript transpiled to JS.
// The host supplies disjoint, aligned linear memory and validates its ranges.
export function reserve(bytes: i32): usize {
  return heap.alloc(bytes);
}

export function step(
  route: usize, count: i32, phase: usize, phaseLen: i32,
  speed: usize, speedLen: i32, table: usize, tableLen: i32,
  positions: usize, positionLen: i32
): void {
  for (let i: i32 = 0; i < count; i++) {
    const off = <usize>(i << 2);
    const p = (load<u32>(phase + off) + load<u32>(speed + off)) & 65535;
    store<u32>(phase + off, p);
    const segment = p >> 8;
    const fraction = <i32>(p & 255);
    const base = load<u32>(route + off) * 512;
    const a = table + <usize>((base + segment * 2) * 4);
    const b = table + <usize>((base + ((segment + 1) & 255) * 2) * 4);
    const x = load<i32>(a), y = load<i32>(a + 4);
    store<f32>(positions + off * 2, <f32>(x + (((load<i32>(b) - x) * fraction) >> 8)));
    store<f32>(positions + off * 2 + 4, <f32>(y + (((load<i32>(b + 4) - y) * fraction) >> 8)));
  }
}
