# Offline benchmark

`run.py` is shared by all languages. Each language has one program under its own folder.
So far: **C++ only**. The C++ kernel is the earlier browser one, unchanged apart from
`static noinline`.

## Where to run

- Use your Mac for code editing and Git; installing local compilers is optional.
- GitHub Actions builds and verifies the benchmark on Ubuntu for correctness
  and runs a short smoke test. CI timings are not publication measurements.
- Collect final results on a single modern Ubuntu 24.04 LTS **x86-64** server
  with dedicated (not shared or burstable) vCPUs. Run every language on the
  same host. Record the instance/CPU, OS and toolchain versions.
- No WebAssembly, hosted backend or interactive experiment is needed.

## First run on a Linux server: C++ only

Provision the server and connect over SSH using the provider's instructions.
Run as a user with sudo access (or root). Install Git first if it is absent:

```bash
if ! command -v git >/dev/null; then
    sudo apt-get update
    sudo apt-get install -y --no-install-recommends git ca-certificates
fi
git clone https://github.com/526avijitgupta/526avijitgupta.github.io
cd 526avijitgupta.github.io/tools/offline-bench
bash setup.sh --only cpp
python3 run.py check --only cpp
python3 run.py bench --quick --only cpp
```

If already root, omit `sudo` in the Git bootstrap commands. No restart is
required by the setup script. The installer uses Ubuntu's package repositories,
installs missing packages only, checks the compiler and prints exact installed
versions. It does not change CPU settings, install other languages, start
benchmarks or upgrade the entire system. Re-run it safely as needed.
Use `bash setup.sh --dry-run` to preview dependencies (on the target host) or
`bash setup.sh --check-only` to verify an installed toolchain without installing
anything. The single installer will be extended alongside future implementations.

The quick run checks byte-for-byte output correctness and times 10k and 100k
commuters. Verify it succeeds before adding another language. The separate
`check` command also validates 1 million commuters.

## Full run on the dedicated-vCPU server

Once the quick run passes, record the exact commit and pin the runner to one
CPU available on the server:

```bash
git rev-parse HEAD
bash setup.sh --check-only
CPU=$(python3 -c 'import os; print(min(os.sched_getaffinity(0)))')
taskset -c "$CPU" python3 run.py bench --only cpp
```

The full run validates correctness and measures 10k, 100k, 500k and 1M.
Do not run other workloads or package updates during measurement. Keep toolchain
versions fixed throughout the eventual multi-language final study; rerun all
languages on the same host if the environment changes. A C++-only run is
preliminary, not a language ranking.

Copy `results/` (including environment metadata and raw samples) off the server
and save the commit and setup/version output before deleting the instance.

## Optional local smoke test (macOS)

If you already have or want the compatible Xcode Command Line Tools:

```bash
xcode-select --install
python3 run.py check --only cpp
python3 run.py bench --quick --only cpp
```

On battery, the runner stops unless you add `--allow-noisy`. Local and CI results
are useful for checking the workflow but are not the article's headline data.

## Output

`results/<time>/` holds `environment.json`, every sample in `raw.csv`, and
`summary.csv`. Folders ending in `-quick` are smoke tests. The route table in
`routes.bin` is the one the browser version used.
