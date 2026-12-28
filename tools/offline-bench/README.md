# Offline benchmark

The same commuter-update loop in C++, Rust, Zig, Swift, Go, Java, TypeScript,
Python and Blood. `run.py` builds each one, checks that its output matches a
reference byte for byte, then times it. Each language has one program in its own
folder and uses only its standard library.

## How each one runs

All run directly on the machine, not in a browser or as WebAssembly. Step
functions are kept out of line where the language can say so.

| Language | Runs as | Build |
|---|---|---|
| C++ | native binary | Clang `-O3 -march=native`, no-alias pointers |
| Rust | native binary | `-C opt-level=3 -C target-cpu=native`, unchecked indexing |
| Zig | native binary | `ReleaseFast`, native CPU, `noalias` |
| Swift | native binary | `-Ounchecked -wmo`, native CPU, raw pointers |
| Go | native binary | `-gcflags=-B` (no bounds checks), `GOAMD64=v3` |
| Blood | native binary | release build, native CPU, **bounds checks on** |
| Java | JIT on the JVM | primitive arrays, default HotSpot flags |
| TypeScript | compiled to JavaScript, JIT on Node.js | typed arrays |
| Python | CPython interpreter | `array` module, plain loop |

Blood has no unchecked indexing for its own arrays, so it pays for checks that
C++, Rust, Zig, Swift and Go skip. Say so next to its result.

No explicit SIMD or assembly anywhere; compilers may vectorize on their own.

## Where to run

Published numbers come from one Linux server with **dedicated** vCPUs. A Mac is
for testing only.

## Final run on a dedicated-vCPU server (Ubuntu 24.04, x86-64)

    sudo apt-get update && sudo apt-get install -y git
    git clone --depth 1 https://github.com/526avijitgupta/526avijitgupta.github.io
    cd 526avijitgupta.github.io/tools/offline-bench
    bash setup-ubuntu.sh
    python3 run.py check --require-all
    taskset -c 0 python3 run.py bench     # pinned to one CPU

Run nothing else on the server meanwhile. Allow about an hour: every language
runs the same number of ticks, so Python sets the pace. Copy `results/` off the
server before you delete it.

A full run stops if any language's tools are missing.

## Test on a Mac

    xcode-select --install     # once; provides clang++, swiftc and python3
    python3 run.py check
    python3 run.py bench --quick

`check` and `--quick` skip, and name, any language you have not installed. Set
`ZIG`, `GO`, `RUSTC`, `SWIFTC`, `TSC`, `NODE`, `BLOOD` or `BENCH_PYTHON` to use a
tool that is not on your `PATH`. On battery, the runner stops unless you add
`--allow-noisy`. Blood builds on macOS only on Apple silicon (macOS 15+).

## Output

`results/<time>/` holds `environment.json` (CPU, versions and flags), every
sample in `raw.csv`, and `summary.csv`. Folders ending in `-quick` are smoke
tests. The route table in `routes.bin` is the one the browser version used.
