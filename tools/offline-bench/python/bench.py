"""Python entry, for CPython. Usage: bench.py <fixture> <output> <warmup_ticks> <ticks>

A plain loop over typed arrays: no NumPy or other extension does the work.
"""
import sys
from array import array
from time import perf_counter_ns


def step(route, phase, speed, table, positions):
    # Everything is a local, which is CPython's fastest kind of variable.
    for i in range(len(route)):
        p = (phase[i] + speed[i]) & 65535
        phase[i] = p
        segment = p >> 8
        fraction = p & 255
        base = route[i] << 9
        a = base + (segment << 1)
        b = base + (((segment + 1) & 255) << 1)
        x = table[a]
        y = table[a + 1]
        j = i << 1
        positions[j] = x + (((table[b] - x) * fraction) >> 8)
        positions[j + 1] = y + (((table[b + 1] - y) * fraction) >> 8)


def main():
    fixture, output = sys.argv[1], sys.argv[2]
    warmup, ticks = int(sys.argv[3]), int(sys.argv[4])

    with open(fixture, "rb") as f:
        count, table_length = array("I", f.read(8))
        route, initial, speed, table = array("I"), array("I"), array("I"), array("i")
        for part in (route, initial, speed):
            part.fromfile(f, count)
        table.fromfile(f, table_length)

    phase = array("I", initial)
    positions = array("f", bytes(8 * count))
    for _ in range(warmup):
        step(route, phase, speed, table, positions)
    phase[:] = initial
    positions[:] = array("f", bytes(8 * count))

    start = perf_counter_ns()
    for _ in range(ticks):
        step(route, phase, speed, table, positions)
    elapsed = perf_counter_ns() - start

    with open(output, "wb") as f:
        phase.tofile(f)
        positions.tofile(f)
    print(elapsed)


if __name__ == "__main__":
    main()
