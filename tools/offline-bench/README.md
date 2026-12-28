# Offline benchmark

`run.py` is shared by all languages. Each language has one program under its own folder.
So far: C++. The C++ kernel is the earlier browser one, unchanged apart from
`static noinline`.

## Where to run

Published numbers come from one Linux server with **dedicated** vCPUs. A Mac is
for testing only.

## Test on a Mac

    xcode-select --install     # once; provides clang++ and python3
    python3 run.py check       # correctness
    python3 run.py bench --quick

On battery, the runner stops unless you add `--allow-noisy`.

## Final run on a dedicated-vCPU server (Ubuntu 24.04, x86-64)

    sudo apt-get update && sudo apt-get install -y clang python3 git
    git clone --depth 1 https://github.com/526avijitgupta/526avijitgupta.github.io
    cd 526avijitgupta.github.io/tools/offline-bench
    python3 run.py check
    taskset -c 0 python3 run.py bench     # pinned to one CPU

Run nothing else on the server meanwhile. Copy `results/` off it before you
delete it.

## Output

`results/<time>/` holds `environment.json`, every sample in `raw.csv`, and
`summary.csv`. Folders ending in `-quick` are smoke tests. The route table in
`routes.bin` is the one the browser version used.
