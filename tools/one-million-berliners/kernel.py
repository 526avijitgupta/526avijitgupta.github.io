# Runs in MicroPython (WebAssembly). Plain Python over array buffers that
# JavaScript reads directly; no libraries do any of the work.
from array import array
import gc
import uctypes

buffers = None


def reserve(count, table_length):
    global buffers
    buffers = None
    gc.collect()
    buffers = (
        array("I", bytearray(4 * count)),
        array("I", bytearray(4 * count)),
        array("I", bytearray(4 * count)),
        array("i", bytearray(4 * table_length)),
        array("f", bytearray(8 * count)),
    )
    return ",".join(str(uctypes.addressof(b)) for b in buffers)


def step():
    # Locals are MicroPython's fastest variables.
    routes, phases, speeds, table, positions = buffers
    j = 0
    for i in range(len(routes)):
        p = (phases[i] + speeds[i]) & 65535
        phases[i] = p
        segment = p >> 8
        fraction = p & 255
        row = routes[i] << 9
        a = row + (segment << 1)
        b = row + (((segment + 1) & 255) << 1)
        x = table[a]
        y = table[a + 1]
        positions[j] = x + (((table[b] - x) * fraction) >> 8)
        positions[j + 1] = y + (((table[b + 1] - y) * fraction) >> 8)
        j += 2
