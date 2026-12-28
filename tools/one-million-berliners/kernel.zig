// Freestanding WASM; ReleaseFast, with a host-validated memory contract.
export fn step(
    noalias route: [*]const u32, count: usize,
    noalias phase: [*]u32, phase_len: usize,
    noalias speed: [*]const u32, speed_len: usize,
    noalias table: [*]const i32, table_len: usize,
    noalias positions: [*]f32, position_len: usize,
) void {
    _ = phase_len;
    _ = speed_len;
    _ = table_len;
    _ = position_len;
    for (0..count) |i| {
        const p = (phase[i] + speed[i]) & 65535;
        phase[i] = p;
        const segment = p >> 8;
        const fraction: i32 = @intCast(p & 255);
        const base = route[i] * 512;
        const a = base + segment * 2;
        const b = base + ((segment + 1) & 255) * 2;
        const x = table[a];
        const y = table[a + 1];
        positions[2*i] = @floatFromInt(x + (((table[b] - x) * fraction) >> 8));
        positions[2*i+1] = @floatFromInt(y + (((table[b+1] - y) * fraction) >> 8));
    }
}
