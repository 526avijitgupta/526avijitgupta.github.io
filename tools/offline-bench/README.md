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

The checked and unchecked builds are **not safety-equivalent**. C++, Rust, Zig,
Swift and Go bypass array bounds checks in the hot loop; Blood and CPython
retain checked indexing, Java retains checked array semantics, and V8 retains
typed-array bounds semantics (JITs may prove some checks redundant). Unchecked
access is only appropriate for the generated, validated fixtures. Every full
benchmark's metadata and CSV files record the applicable bounds policy. Do
not describe the rankings as universal or claim an equal memory-safety comparison.

Python here means the pinned, conventional CPython 3.13 interpreter; PyPy,
Numba, Cython and NumPy are outside this experiment.

No explicit SIMD or assembly anywhere; compilers may vectorize on their own.

## Where to run

- Use your Mac for code editing and Git; installing local compilers is optional.
- GitHub Actions builds and verifies every language on Ubuntu and runs a short
  smoke test. CI timings are not publication measurements.
- Collect final results on a single modern Ubuntu 24.04 LTS **x86-64** server
  with dedicated (not shared or burstable) vCPUs. Run every language on the
  same host. Record the instance/CPU, OS and toolchain versions.
- No WebAssembly, hosted backend or interactive experiment is needed.

## First run on a Linux server

Provision the server and connect over SSH using the provider's instructions.
Run as a user with sudo access (or root). Install Git first if it is absent:

```bash
if ! command -v git >/dev/null; then
    sudo apt-get update
    sudo apt-get install -y --no-install-recommends git ca-certificates
fi
git clone https://github.com/526avijitgupta/526avijitgupta.github.io
cd 526avijitgupta.github.io/tools/offline-bench
bash setup.sh
python3 run.py check --require-all
python3 run.py bench --quick --require-all
```

If already root, omit `sudo` in the Git bootstrap commands. No restart is
required. The installer takes C++ and Java from Ubuntu's packages and downloads
pinned versions of the rest into `toolchains/`, checking a hash or signature
where it fetches a file itself. It does not change CPU settings, start
benchmarks or upgrade the system. Re-run it safely: what is already in place is
kept.

- `bash setup.sh --only cpp,rust` sets up some languages only.
- `bash setup.sh --dry-run` previews dependencies (on the target host).
- `bash setup.sh --check-only` verifies an installation without installing.

The quick run checks byte-for-byte output and times 10k and 100k commuters. The
separate `check` command also validates 1 million commuters.

## JIT stability diagnostic (dedicated-vCPU server)

Before collecting final data, pin the benchmark to one available CPU and test
Java and TypeScript with normal versus doubled warm-up and measured batch
length. The default minimum untimed warm-up is 1000 ms per JVM/V8 process;
both this time and the minimum warm-up tick count must be met. Outputs are
reset before measurement; each configuration is checked against the reference.

```bash
CPU=$(python3 -c 'import os; print(min(os.sched_getaffinity(0)))')
taskset -c "$CPU" python3 -u run.py jit-check --require-all
```

This produces a separate `results/<time>-jit-check/` diagnostic folder, not a
language ranking. It alternates configurations, runs three trials of each at
each of the four workloads, and exits nonzero if the median difference exceeds
5% (relative to the smaller median). This is a practical sensitivity check,
not statistical proof that a JIT has reached steady state. If inconclusive,
repeat on an idle host or raise `--jit-warmup-ms` and `--batch-ms`. Use the
validated settings for publication runs. Do not run this performance gate on
shared CI; `--quick` optionally limits the diagnostic to the two small workloads.

## Full run on the dedicated-vCPU server

Once the quick run passes, record the exact commit and pin the runner to one
CPU available on the server:

```bash
git rev-parse HEAD
bash setup.sh --check-only
CPU=$(python3 -c 'import os; print(min(os.sched_getaffinity(0)))')
taskset -c "$CPU" python3 -u run.py bench --require-all --batch-ms 50
```

The full run validates correctness, measures 10k, 100k, 500k and 1M, and stops
if any language's tools are missing. The default 50 ms target applies to the fastest implementation at each workload;
all languages run the same number of ticks, so Python sets the pace. Unlike
`--quick`, this still collects nine trials per language at all four sizes.
Allow roughly 30–60 minutes or more depending on hardware. Repeat with the same
settings, then consider a 100 ms sensitivity run; do not combine differently
configured samples into one ranking.

Do not run other workloads or package updates during measurement. If the
environment changes, rerun all languages on the same host. Copy `results/`
(including environment metadata and raw samples) off the server and save the
commit and setup output before deleting the instance.

## Optional local smoke test (macOS)

With the Xcode Command Line Tools and any other toolchains you already have:

```bash
xcode-select --install
python3 run.py check
python3 run.py bench --quick
```

`check` and `--quick` skip, and name, any language you have not installed. Set
`ZIG`, `GO`, `RUSTC`, `SWIFTC`, `TSC`, `NODE`, `BLOOD` or `BENCH_PYTHON` to use a
tool that is not on your `PATH`. On battery, the runner stops unless you add
`--allow-noisy`. Blood builds on macOS only on Apple silicon (macOS 15+). Local
and CI results are not the article's headline data.

## Output

`results/<time>/` holds `environment.json`, every sample in `raw.csv`, and
`summary.csv`. Full-run metadata includes commit, fixture SHA-256, optimization
flags, runtime versions, actual configuration and indexing-safety policy. Raw
samples include minimum warm-up and bounds-policy fields; CPU speed limit is
blank when it isn't reported (including Linux). Folders ending in `-quick` or
`-jit-check` contain diagnostics, not publication results. The route table in
`routes.bin` is the one the browser version used.
