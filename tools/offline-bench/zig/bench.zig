// Zig entry. Usage: bench <fixture> <output> <warmup_ticks> <ticks>
// Built with ReleaseFast, so indexing is unchecked.
const std = @import("std");

noinline fn step(
    noalias route: []const u32,
    noalias phase: []u32,
    noalias speed: []const u32,
    noalias table: []const i32,
    noalias positions: []f32,
) void {
    for (0..route.len) |i| {
        const p = (phase[i] +% speed[i]) & 65535;
        phase[i] = p;
        const segment: usize = p >> 8;
        const fraction: i32 = @intCast(p & 255);
        const base: usize = @as(usize, route[i]) * 512;
        const a = base + segment * 2;
        const b = base + ((segment + 1) & 255) * 2;
        const x = table[a];
        const y = table[a + 1];
        positions[2 * i] = @floatFromInt(x + (((table[b] - x) * fraction) >> 8));
        positions[2 * i + 1] = @floatFromInt(y + (((table[b + 1] - y) * fraction) >> 8));
    }
}

pub fn main() !void {
    var arena = std.heap.ArenaAllocator.init(std.heap.page_allocator);
    defer arena.deinit();
    const gpa = arena.allocator();

    const args = try std.process.argsAlloc(gpa);
    if (args.len != 5) return error.Usage;
    const warmup = try std.fmt.parseInt(u64, args[3], 10);
    const ticks = try std.fmt.parseInt(u64, args[4], 10);

    const bytes = try std.fs.cwd().readFileAlloc(gpa, args[1], 1 << 30);
    const words = try gpa.alloc(u32, bytes.len / 4);
    @memcpy(std.mem.sliceAsBytes(words), bytes);
    const count: usize = words[0];
    const table_len: usize = words[1];
    const route = words[2..][0..count];
    const initial = words[2 + count ..][0..count];
    const speed = words[2 + 2 * count ..][0..count];
    const table: []const i32 = @ptrCast(words[2 + 3 * count ..][0..table_len]);
    for (route) |r| if ((@as(usize, r) + 1) * 512 > table_len) return error.BadRoute;

    const phase = try gpa.dupe(u32, initial);
    const positions = try gpa.alloc(f32, 2 * count);
    @memset(positions, 0);
    for (0..warmup) |_| step(route, phase, speed, table, positions);
    @memcpy(phase, initial);
    @memset(positions, 0);

    var timer = try std.time.Timer.start();
    for (0..ticks) |_| step(route, phase, speed, table, positions);
    const elapsed = timer.read();

    const out = try std.fs.cwd().createFile(args[2], .{});
    defer out.close();
    try out.writeAll(std.mem.sliceAsBytes(phase));
    try out.writeAll(std.mem.sliceAsBytes(positions));

    var buffer: [32]u8 = undefined;
    try std.fs.File.stdout().writeAll(try std.fmt.bufPrint(&buffer, "{d}\n", .{elapsed}));
}
