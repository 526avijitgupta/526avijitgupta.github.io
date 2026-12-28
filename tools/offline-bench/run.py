#!/usr/bin/env python3
"""Shared runner: builds each language, checks its output, then times it.

    python3 run.py check            correctness only
    python3 run.py bench --quick    short smoke run, not for publishing
    python3 run.py bench            the full run

Standard library only; works with the Python 3.9 in Apple's Command Line Tools.
"""
import argparse
import csv
import json
import math
import os
import platform
import re
import statistics
import subprocess
import sys
import tempfile
import time
from array import array
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BUILD = ROOT / "build"
SEED = 0x0B3E110
SIZES = [10_000, 100_000, 500_000, 1_000_000]

# Add one entry here for each new language.
CXXFLAGS = ["-std=c++17", "-O3", "-march=native"]
CXX = os.environ.get("CXX", "clang++")
LANGUAGES = {
    "cpp": {
        "build": [CXX, *CXXFLAGS, str(ROOT / "cpp/bench.cpp"), "-o", str(BUILD / "cpp-bench")],
        "run": [str(BUILD / "cpp-bench")],
        "version": [CXX, "--version"],
    },
}


# ---- Inputs and reference answer --------------------------------------------

def load_table():
    table = array("i")
    table.frombytes((ROOT / "routes.bin").read_bytes())
    return table


def make_input(count, seed=SEED):
    """Same xorshift32 sequence as the browser version."""
    routes = len(load_table()) // 512
    s = seed or 1
    route, phase, speed = array("I"), array("I"), array("I")

    def rand():
        nonlocal s
        s ^= (s << 13) & 0xFFFFFFFF
        s ^= s >> 17
        s ^= (s << 5) & 0xFFFFFFFF
        return s

    for _ in range(count):
        r = rand() % routes
        p = rand()
        if p % 5:
            p = (p & 16383) + ((p >> 24) & 1) * 32768 + r * 791
        route.append(r)
        phase.append(p & 65535)
        speed.append(22 + rand() % 70)
    return route, phase, speed


def boundary_input(count=512):
    """Phases next to wraparound and every route, including downhill segments."""
    routes = len(load_table()) // 512
    return (array("I", (i % routes for i in range(count))),
            array("I", (65535 - i for i in range(count))),
            array("I", (1 + i % 51 for i in range(count))))


def write_fixture(path, data):
    route, phase, speed = data
    table = load_table()
    with open(path, "wb") as f:
        array("I", [len(route), len(table)]).tofile(f)
        for part in (route, phase, speed, table):
            part.tofile(f)


def expected(data, ticks):
    """Closed-form answer: final phases and positions as raw bytes."""
    route, phase, speed = data
    table = load_table()
    phases = array("I", ((p + v * ticks) & 65535 for p, v in zip(phase, speed)))
    positions = array("f", bytes(8 * len(route)))
    if ticks:
        for i, (r, p) in enumerate(zip(route, phases)):
            segment, fraction = p >> 8, p & 255
            a = r * 512 + segment * 2
            b = r * 512 + ((segment + 1) & 255) * 2
            x, y = table[a], table[a + 1]
            positions[2 * i] = x + (((table[b] - x) * fraction) >> 8)
            positions[2 * i + 1] = y + (((table[b + 1] - y) * fraction) >> 8)
    return phases.tobytes() + positions.tobytes()


def run_once(name, fixture, output, warmup, ticks):
    command = [*LANGUAGES[name]["run"], str(fixture), str(output), str(warmup), str(ticks)]
    done = subprocess.run(command, check=True, capture_output=True, text=True)
    return int(done.stdout.split()[-1])


# ---- Machine state ----------------------------------------------------------

def shell(*command):
    try:
        return subprocess.run(command, capture_output=True, text=True).stdout.strip()
    except OSError:
        return ""


def speed_limit():
    """macOS thermal throttling: 100 means none. Not reported elsewhere."""
    found = re.search(r"CPU_Speed_Limit\s*=\s*(\d+)", shell("pmset", "-g", "therm"))
    return int(found.group(1)) if found else 100


def wait_until_fit(allow_noisy):
    if platform.system() != "Darwin" or allow_noisy:
        return
    if "AC Power" not in shell("pmset", "-g", "batt"):
        sys.exit("Stopped: plug in the charger (or pass --allow-noisy).")
    for _ in range(60):
        if speed_limit() == 100:
            return
        print("  CPU is throttled by heat, waiting 10 s...", flush=True)
        time.sleep(10)
    sys.exit("Stopped: the CPU stayed throttled for 10 minutes.")


def environment():
    info = {
        "platform": platform.platform(),
        "machine": platform.machine(),
        "cpu_count": os.cpu_count(),
        "load_average_at_start": os.getloadavg(),
        "seed": SEED,
        "flags": {"cpp": CXXFLAGS},
        "versions": {n: shell(*l["version"]) for n, l in LANGUAGES.items()},
    }
    if platform.system() == "Darwin":
        info["cpu"] = shell("sysctl", "-n", "machdep.cpu.brand_string")
        info["memory_bytes"] = shell("sysctl", "-n", "hw.memsize")
        info["macos"] = shell("sw_vers", "-productVersion")
        info["power"] = shell("pmset", "-g")
    else:
        info["cpu"] = shell("lscpu")
        if hasattr(os, "sched_getaffinity"):
            info["affinity"] = sorted(os.sched_getaffinity(0))
    return info


# ---- Commands ---------------------------------------------------------------

def build(names):
    BUILD.mkdir(exist_ok=True)
    for name in names:
        print(f"building {name}")
        subprocess.run(LANGUAGES[name]["build"], check=True)


def check(names, full=True):
    cases = [("boundary phases", boundary_input(), [0, 1, 5, 1000])]
    for seed in (SEED, 5, 0x1234ABCD):
        cases.append((f"seed {seed}", make_input(10_000, seed), [0, 1, 1000]))
    if full:
        cases.append(("1,000,000 commuters", make_input(1_000_000), [20]))
    failed = []
    with tempfile.TemporaryDirectory() as tmp:
        fixture, output = Path(tmp, "in.bin"), Path(tmp, "out.bin")
        for label, data, tick_list in cases:
            write_fixture(fixture, data)
            for ticks in tick_list:
                want = expected(data, ticks)
                for name in names:
                    run_once(name, fixture, output, 3, ticks)
                    if output.read_bytes() != want:
                        failed.append(f"{name}: {label}, {ticks} ticks")
            print(f"checked {label}")
    if failed:
        sys.exit("WRONG OUTPUT:\n  " + "\n  ".join(failed))
    print("all outputs match the reference byte for byte")


def bench(names, args):
    sizes = [10_000, 100_000] if args.quick else SIZES
    trials = 2 if args.quick else max(6, len(names))
    batch_ms = 50 if args.quick else args.batch_ms
    stamp = time.strftime("%Y%m%d-%H%M%S") + ("-quick" if args.quick else "")
    results = ROOT / "results" / stamp
    results.mkdir(parents=True)
    info = environment()
    info.update(sizes=sizes, trials=trials, batch_ms=batch_ms, noisy_allowed=args.allow_noisy)
    (results / "environment.json").write_text(json.dumps(info, indent=2))

    rows = []
    with tempfile.TemporaryDirectory() as tmp, open(results / "raw.csv", "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["language", "commuters", "trial", "position", "ticks",
                         "elapsed_ns", "ms_per_tick", "cpu_speed_limit"])
        fixture, output = Path(tmp, "in.bin"), Path(tmp, "out.bin")
        for size in sizes:
            data = make_input(size)
            write_fixture(fixture, data)
            # One common tick count: long enough for the fastest language.
            wait_until_fit(args.allow_noisy)
            per_tick = min(run_once(n, fixture, output, 10, 10) / 10 for n in names)
            ticks = max(10, math.ceil(batch_ms * 1e6 / max(per_tick, 1)))
            want = expected(data, ticks)
            print(f"\n{size:,} commuters, {ticks} ticks per batch")
            times = {n: [] for n in names}
            for trial in range(trials):
                order = names[trial % len(names):] + names[:trial % len(names)]
                for position, name in enumerate(order):
                    for _ in range(5):
                        wait_until_fit(args.allow_noisy)
                        time.sleep(args.cooldown)
                        elapsed = run_once(name, fixture, output, ticks, ticks)
                        limit = speed_limit() if platform.system() == "Darwin" else 100
                        if limit == 100 or args.allow_noisy:
                            break
                    else:
                        sys.exit("Stopped: every attempt was throttled. Let the machine cool.")
                    if output.read_bytes() != want:
                        sys.exit(f"WRONG OUTPUT from {name}; no results are valid.")
                    ms = elapsed / 1e6 / ticks
                    times[name].append(ms)
                    writer.writerow([name, size, trial, position, ticks, elapsed, ms, limit])
                    f.flush()
            for name in names:
                median = statistics.median(times[name])
                if len(times[name]) >= 4:
                    q1, _, q3 = statistics.quantiles(times[name], n=4, method="inclusive")
                else:
                    q1, q3 = min(times[name]), max(times[name])
                rows.append([name, size, median, q1, q3])
                print(f"  {name:<10} median {median:9.4f} ms/tick   middle half {q1:.4f} to {q3:.4f}")

    with open(results / "summary.csv", "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["language", "commuters", "median_ms_per_tick", "q1", "q3"])
        writer.writerows(rows)
    print(f"\nsaved to {results}")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("command", choices=["check", "bench"])
    parser.add_argument("--only", help="comma-separated languages, default all")
    parser.add_argument("--quick", action="store_true")
    parser.add_argument("--batch-ms", type=int, default=200)
    parser.add_argument("--cooldown", type=float, default=2.0, help="seconds between trials")
    parser.add_argument("--allow-noisy", action="store_true",
                        help="ignore battery and heat checks; never for published numbers")
    args = parser.parse_args()
    names = args.only.split(",") if args.only else list(LANGUAGES)
    unknown = [n for n in names if n not in LANGUAGES]
    if unknown:
        parser.error(f"unknown language: {', '.join(unknown)}")
    build(names)
    if args.command == "check":
        check(names)
    else:
        check(names, full=not args.quick)
        bench(names, args)


if __name__ == "__main__":
    main()
