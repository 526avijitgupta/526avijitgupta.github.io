// TypeScript entry, compiled to JavaScript and run on Node.js (V8).
// Usage: node bench.js <fixture> <output> <warmup_ticks> <ticks>
// The two declarations below avoid needing the @types/node package.
declare const require: (name: string) => any;
declare const process: { argv: string[]; hrtime: { bigint(): bigint } };
const fs = require("node:fs");

function step(
  route: Uint32Array, phase: Uint32Array, speed: Uint32Array,
  table: Int32Array, positions: Float32Array,
): void {
  for (let i = 0; i < route.length; i++) {
    const p = (phase[i] + speed[i]) & 65535;
    phase[i] = p;
    const segment = p >>> 8;
    const fraction = p & 255;
    const base = route[i] << 9;
    const a = base + (segment << 1);
    const b = base + (((segment + 1) & 255) << 1);
    const x = table[a], y = table[a + 1];
    positions[i << 1] = x + (((table[b] - x) * fraction) >> 8);
    positions[(i << 1) + 1] = y + (((table[b + 1] - y) * fraction) >> 8);
  }
}

function main(): void {
  const [fixture, output, warmupText, ticksText, warmupMsText = "0"] = process.argv.slice(2);
  const warmup = Number(warmupText), ticks = Number(ticksText);
  const warmupNs = BigInt(warmupMsText) * 1000000n;

  const file: Uint8Array = fs.readFileSync(fixture);
  const data = new Uint8Array(file).buffer; // an aligned copy
  const [count, tableLength] = new Uint32Array(data, 0, 2);
  const route = new Uint32Array(data, 8, count);
  const initial = new Uint32Array(data, 8 + 4 * count, count);
  const speed = new Uint32Array(data, 8 + 8 * count, count);
  const table = new Int32Array(data, 8 + 12 * count, tableLength);

  const phase = initial.slice();
  const positions = new Float32Array(2 * count);
  const warmupStart = process.hrtime.bigint();
  for (let t = 0; t < warmup || process.hrtime.bigint() - warmupStart < warmupNs; t++) {
    step(route, phase, speed, table, positions);
  }
  phase.set(initial);
  positions.fill(0);

  const start = process.hrtime.bigint();
  for (let t = 0; t < ticks; t++) step(route, phase, speed, table, positions);
  const elapsed = process.hrtime.bigint() - start;

  const out = new Uint8Array(12 * count);
  out.set(new Uint8Array(phase.buffer), 0);
  out.set(new Uint8Array(positions.buffer), 4 * count);
  fs.writeFileSync(output, out);
  console.log(String(elapsed));
}

main();
