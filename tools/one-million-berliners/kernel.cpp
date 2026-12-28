#include <stdint.h>
#include <stddef.h>

// Lightweight non-owning views for a freestanding C++ build.
template<class T> struct View {
    T* data;
    size_t size;
    T& operator[](size_t i) const { return data[i]; }
};

extern "C" void step(const uint32_t* __restrict routes, size_t count,
          uint32_t* __restrict phases, size_t phase_len,
          const uint32_t* __restrict speeds, size_t speed_len,
          const int32_t* __restrict samples, size_t table_len,
          float* __restrict output, size_t position_len) {
    View<const uint32_t> route{routes, count}, speed{speeds, speed_len};
    View<uint32_t> phase{phases, phase_len};
    View<const int32_t> table{samples, table_len};
    View<float> positions{output, position_len};
    for (size_t i = 0; i < route.size; ++i) {
        const auto p = (phase[i] + speed[i]) & 65535u;
        phase[i] = p;
        const auto segment = p >> 8;
        const auto fraction = static_cast<int32_t>(p & 255u);
        const size_t base = route[i] * 512u;
        const size_t a = base + segment * 2u, b = base + ((segment + 1u) & 255u) * 2u;
        const auto x = table[a], y = table[a+1];
        positions[2*i] = static_cast<float>(x + (((table[b] - x) * fraction) >> 8));
        positions[2*i+1] = static_cast<float>(y + (((table[b+1] - y) * fraction) >> 8));
    }
}
