// Swift entry. Usage: bench <fixture> <output> <warmup_ticks> <ticks>
// Raw pointers and -Ounchecked, so there are no bounds or overflow checks.
// Only the C library is imported: no Foundation.
#if canImport(Glibc)
import Glibc
#else
import Darwin
#endif

@inline(never)
func step(
    _ count: Int,
    _ route: UnsafePointer<UInt32>,
    _ phase: UnsafeMutablePointer<UInt32>,
    _ speed: UnsafePointer<UInt32>,
    _ table: UnsafePointer<Int32>,
    _ positions: UnsafeMutablePointer<Float>
) {
    for i in 0..<count {
        let p = (phase[i] &+ speed[i]) & 65535
        phase[i] = p
        let segment = Int(p >> 8)
        let fraction = Int32(truncatingIfNeeded: p & 255)
        let base = Int(route[i]) &* 512
        let a = base &+ segment &* 2
        let b = base &+ ((segment &+ 1) & 255) &* 2
        let x = table[a]
        let y = table[a &+ 1]
        positions[2 &* i] = Float(x &+ (((table[b] &- x) &* fraction) >> 8))
        positions[2 &* i &+ 1] = Float(y &+ (((table[b &+ 1] &- y) &* fraction) >> 8))
    }
}

func now() -> Int64 {
    var time = timespec()
    clock_gettime(CLOCK_MONOTONIC, &time)
    return Int64(time.tv_sec) * 1_000_000_000 + Int64(time.tv_nsec)
}

func fail(_ message: String) -> Never {
    print(message)
    exit(1)
}

let arguments = CommandLine.arguments
guard arguments.count == 5, let warmup = Int(arguments[3]), let ticks = Int(arguments[4]) else {
    fail("usage: bench <fixture> <output> <warmup_ticks> <ticks>")
}
guard let input = fopen(arguments[1], "rb") else { fail("cannot open fixture") }

func readValues<T>(_ type: T.Type, _ length: Int) -> UnsafeMutablePointer<T> {
    let buffer = UnsafeMutablePointer<T>.allocate(capacity: length)
    if fread(buffer, MemoryLayout<T>.stride, length, input) != length { fail("fixture is too short") }
    return buffer
}

let header = readValues(UInt32.self, 2)
let count = Int(header[0])
let tableLength = Int(header[1])
let route = readValues(UInt32.self, count)
let initial = readValues(UInt32.self, count)
let speed = readValues(UInt32.self, count)
let table = readValues(Int32.self, tableLength)
fclose(input)

let phase = UnsafeMutablePointer<UInt32>.allocate(capacity: count)
let positions = UnsafeMutablePointer<Float>.allocate(capacity: 2 * count)
phase.initialize(from: initial, count: count)
positions.initialize(repeating: 0, count: 2 * count)
for _ in 0..<warmup { step(count, route, phase, speed, table, positions) }
phase.update(from: initial, count: count)
positions.update(repeating: 0, count: 2 * count)

let start = now()
for _ in 0..<ticks { step(count, route, phase, speed, table, positions) }
let elapsed = now() - start

guard let output = fopen(arguments[2], "wb") else { fail("cannot open output") }
fwrite(phase, MemoryLayout<UInt32>.stride, count, output)
fwrite(positions, MemoryLayout<Float>.stride, 2 * count, output)
fclose(output)
print(elapsed)
