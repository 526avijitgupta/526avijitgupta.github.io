#include <stdint.h>
#include <stddef.h>

// All ranges are guaranteed by the host. This freestanding C build uses raw,
// disjoint pointers and no runtime bounds checks.
void step(const uint32_t *restrict route, size_t count,
          uint32_t *restrict phase, size_t phase_len,
          const uint32_t *restrict speed, size_t speed_len,
          const int32_t *restrict table, size_t table_len,
          float *restrict positions, size_t position_len) {
    (void)phase_len; (void)speed_len; (void)table_len; (void)position_len;
    for (size_t i = 0; i < count; ++i) {
        uint32_t p = (phase[i] + speed[i]) & 65535u;
        phase[i] = p;
        uint32_t segment = p >> 8;
        int32_t fraction = (int32_t)(p & 255u);
        size_t base = route[i] * 512u;
        size_t a = base + segment * 2u, b = base + ((segment + 1u) & 255u) * 2u;
        int32_t x = table[a], y = table[a+1];
        positions[2*i] = (float)(x + (((table[b] - x) * fraction) >> 8));
        positions[2*i+1] = (float)(y + (((table[b+1] - y) * fraction) >> 8));
    }
}
