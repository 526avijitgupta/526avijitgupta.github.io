// C++ entry for the offline benchmark.
// Usage: bench <fixture> <output> <warmup_ticks> <ticks>
// Reads the shared inputs, warms up, resets, times <ticks> calls of step(),
// writes the final phases and positions, and prints elapsed nanoseconds.
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <stdint.h>
#include <stddef.h>
#include <vector>

// ---- Kernel: the earlier browser C++ kernel (repo history, before #49) ----
// Lightweight non-owning views for a freestanding C++ build.
template<class T> struct View {
    T* data;
    size_t size;
    T& operator[](size_t i) const { return data[i]; }
};

__attribute__((noinline)) static void step(const uint32_t* __restrict routes, size_t count,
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
// ---- Harness ----

template<class T> static void read_all(FILE* file, std::vector<T>& out) {
    if (fread(out.data(), sizeof(T), out.size(), file) != out.size()) {
        fputs("fixture is too short\n", stderr);
        exit(1);
    }
}

int main(int argc, char** argv) {
    if (argc != 5) {
        fputs("usage: bench <fixture> <output> <warmup_ticks> <ticks>\n", stderr);
        return 2;
    }
    const long warmup = atol(argv[3]), ticks = atol(argv[4]);

    FILE* in = fopen(argv[1], "rb");
    if (!in) { perror(argv[1]); return 1; }
    std::vector<uint32_t> header(2);
    read_all(in, header);
    const size_t count = header[0], table_len = header[1];
    std::vector<uint32_t> route(count), initial(count), speed(count);
    std::vector<int32_t> table(table_len);
    read_all(in, route);
    read_all(in, initial);
    read_all(in, speed);
    read_all(in, table);
    fclose(in);

    std::vector<uint32_t> phase(initial);
    std::vector<float> positions(count * 2);
    auto tick = [&] {
        step(route.data(), count, phase.data(), count, speed.data(), count,
             table.data(), table_len, positions.data(), positions.size());
    };

    for (long t = 0; t < warmup; ++t) tick();
    phase = initial;
    std::fill(positions.begin(), positions.end(), 0.0f);

    const auto start = std::chrono::steady_clock::now();
    for (long t = 0; t < ticks; ++t) tick();
    const auto stop = std::chrono::steady_clock::now();

    FILE* out = fopen(argv[2], "wb");
    if (!out) { perror(argv[2]); return 1; }
    fwrite(phase.data(), sizeof(uint32_t), count, out);
    fwrite(positions.data(), sizeof(float), positions.size(), out);
    fclose(out);

    printf("%lld\n", static_cast<long long>(
        std::chrono::duration_cast<std::chrono::nanoseconds>(stop - start).count()));
    return 0;
}
