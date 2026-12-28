#!/usr/bin/env python3
"""Shared runner: builds each language, checks its output, then times it.

    python3 run.py check            correctness only
    python3 run.py bench --quick    short smoke run, not for publishing
    python3 run.py bench            the full run
    python3 run.py jit-check        JVM/V8 warm-up and batch sensitivity diagnostic

Standard library only; works with the Python 3.9 in Apple's Command Line Tools.
"""
import argparse
import csv
import hashlib
import json
import math
import os
import platform
import re
import shutil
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
DEFAULT_BATCH_MS = 50
DEFAULT_JIT_WARMUP_MS = 1000
JIT_LANGUAGES = ("java", "typescript")
JIT_STABILITY_LIMIT = 0.05

# setup.sh puts pinned toolchains here; they take priority when present.
TOOLS = ROOT / "toolchains/bin"
if TOOLS.is_dir():
    os.environ["PATH"] = f"{TOOLS}{os.pathsep}{os.environ['PATH']}"

CXX = os.environ.get("CXX", "clang++")
RUSTC = os.environ.get("RUSTC", "rustc")
ZIG = os.environ.get("ZIG", "zig").split()
SWIFTC = os.environ.get("SWIFTC", "swiftc")
GO = os.environ.get("GO", "go")
TSC = os.environ.get("TSC", "tsc")
NODE = os.environ.get("NODE", "node")
BLOOD = os.environ.get("BLOOD", "blood")
PYTHON = os.environ.get("BENCH_PYTHON") or shutil.which("python3.13") or sys.executable


def native_cpu():
    """The host CPU's LLVM name, for compilers that do not accept "native"."""
    if not shutil.which(CXX):
        return None
    done = subprocess.run([CXX, "-march=native", "-###", "-c", "-x", "c++", os.devnull],
                          capture_output=True, text=True)
    found = re.search(r'"-target-cpu" "([^"]+)"', done.stderr)
    return found.group(1) if found else None


CPU = native_cpu()
CXXFLAGS = ["-std=c++17", "-O3", "-march=native"]
RUSTFLAGS = ["--edition=2021", "-Copt-level=3", "-Ctarget-cpu=native",
             "-Ccodegen-units=1", "-Cpanic=abort"]
ZIGFLAGS = ["-O", "ReleaseFast", "-mcpu=native"]
SWIFTFLAGS = ["-Ounchecked", "-wmo", *(["-target-cpu", CPU] if CPU else [])]
GOFLAGS = ["-gcflags=-B"]
TSFLAGS = ["--project", "tsconfig.json"]


def source(path):
    return str(ROOT / path)


def binary(name):
    return str(BUILD / f"{name}-bench")


# One entry per language. "build" commands run from the language's own folder.
LANGUAGES = {
    "cpp": {
        "build": [CXX, *CXXFLAGS, source("cpp/bench.cpp"), "-o", binary("cpp")],
        "run": [binary("cpp")],
        "version": [CXX, "--version"],
        "flags": CXXFLAGS,
    },
    "rust": {
        "build": [RUSTC, *RUSTFLAGS, source("rust/bench.rs"), "-o", binary("rust")],
        "run": [binary("rust")],
        "version": [RUSTC, "--version"],
        "flags": RUSTFLAGS,
    },
    "zig": {
        "build": [*ZIG, "build-exe", *ZIGFLAGS, source("zig/bench.zig"),
                  "--cache-dir", str(BUILD / "zig-cache"), f"-femit-bin={binary('zig')}"],
        "run": [binary("zig")],
        "version": [*ZIG, "version"],
        "flags": ZIGFLAGS,
    },
    "swift": {
        "build": [SWIFTC, *SWIFTFLAGS, source("swift/bench.swift"), "-o", binary("swift")],
        "run": [binary("swift")],
        "version": [SWIFTC, "--version"],
        "flags": SWIFTFLAGS,
    },
    "go": {
        "build": [GO, "build", *GOFLAGS, "-o", binary("go"), source("go/bench.go")],
        "env": {"GOAMD64": "v3"},
        "run": [binary("go")],
        "version": [GO, "version"],
        "flags": [*GOFLAGS, "GOAMD64=v3"],
    },
    "java": {
        "build": ["javac", "-d", str(BUILD / "java"), source("java/Bench.java")],
        "run": ["java", "-cp", str(BUILD / "java"), "Bench"],
        "version": ["java", "--version"],
        "flags": [],
    },
    "typescript": {
        "build": [TSC, *TSFLAGS, "--outDir", str(BUILD / "typescript")],
        "run": [NODE, str(BUILD / "typescript/bench.js")],
        "needs": [NODE],
        "version": [NODE, "--version"],
        "compiler_version": [TSC, "--version"],
        "flags": TSFLAGS,
    },
    "python": {
        "run": [PYTHON, source("python/bench.py")],
        "version": [PYTHON, "--version"],
        "flags": [],
    },
    "blood": {
        "build": [BLOOD, "build", "-o", binary("blood")],
        "env": {"BLOOD_CPU": "native"},
        "run": [binary("blood")],
        "version": [BLOOD, "--version"],
        "flags": ["BLOOD_CPU=native"],
    },
}

# The safety policy travels with each measurement; these are not equally checked builds.
BOUNDS_POLICY = {
    "cpp": "unchecked raw pointers",
    "rust": "unchecked indexing",
    "zig": "unchecked (ReleaseFast)",
    "swift": "unchecked raw pointers (-Ounchecked)",
    "go": "disabled (-gcflags=-B)",
    "java": "checked array semantics (JIT may eliminate redundant checks)",
    "typescript": "typed-array bounds semantics (JIT may eliminate redundant checks)",
    "python": "checked array indexing",
    "blood": "checked slice indexing",
}


def missing_tools(name):
    language = LANGUAGES[name]
    needed = [language.get("build", language["run"])[0], *language.get("needs", [])]
    return [tool for tool in needed if not shutil.which(tool)]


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


def run_once(name, fixture, output, warmup, ticks, jit_warmup_ms=0):
    command = [*LANGUAGES[name]["run"], str(fixture), str(output), str(warmup), str(ticks)]
    if name in JIT_LANGUAGES:
        command.append(str(jit_warmup_ms))
    done = subprocess.run(command, check=True, capture_output=True, text=True)
    elapsed = int(done.stdout.split()[-1])
    if elapsed < 0:
        raise RuntimeError(f"negative elapsed time from {name}")
    return elapsed


# ---- Machine state ----------------------------------------------------------

def shell(*command):
    try:
        done = subprocess.run(command, capture_output=True, text=True)
        return (done.stdout or done.stderr).strip()
    except OSError:
        return ""


def speed_limit():
    """macOS thermal throttling: 100 means none. Not reported elsewhere."""
    found = re.search(r"CPU_Speed_Limit\s*=\s*(\d+)", shell("pmset", "-g", "therm"))
    return int(found.group(1)) if found else None


def wait_until_fit(allow_noisy):
    if platform.system() != "Darwin" or allow_noisy:
        return
    if "AC Power" not in shell("pmset", "-g", "batt"):
        sys.exit("Stopped: plug in the charger (or pass --allow-noisy).")
    for _ in range(60):
        if speed_limit() in (None, 100):
            return
        print("  CPU is throttled by heat, waiting 10 s...", flush=True)
        time.sleep(10)
    sys.exit("Stopped: the CPU stayed throttled for 10 minutes.")


def environment(names):
    info = {
        "platform": platform.platform(),
        "machine": platform.machine(),
        "cpu_count": os.cpu_count(),
        "load_average_at_start": os.getloadavg(),
        "seed": SEED,
        "git_commit": shell("git", "-C", str(ROOT), "rev-parse", "HEAD"),
        "fixture_sha256": hashlib.sha256((ROOT / "routes.bin").read_bytes()).hexdigest(),
        "bounds_policy": {n: BOUNDS_POLICY[n] for n in names},
        "native_cpu": CPU,
        "flags": {n: LANGUAGES[n]["flags"] for n in names},
        "versions": {n: shell(*LANGUAGES[n]["version"]) for n in names},
    }
    if "typescript" in names:
        info["versions"]["typescript compiler"] = shell(
            *LANGUAGES["typescript"]["compiler_version"])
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
        language = LANGUAGES[name]
        if "build" not in language:
            continue
        print(f"building {name}", flush=True)
        subprocess.run(language["build"], check=True, cwd=ROOT / name,
                       env={**os.environ, **language.get("env", {})})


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
    batch_ms = args.batch_ms
    stamp = time.strftime("%Y%m%d-%H%M%S") + ("-quick" if args.quick else "")
    results = ROOT / "results" / stamp
    results.mkdir(parents=True)
    info = environment(names)
    info.update(sizes=sizes, trials=trials, batch_ms=batch_ms,
                jit_warmup_ms=args.jit_warmup_ms, cooldown_seconds=args.cooldown,
                noisy_allowed=args.allow_noisy)
    (results / "environment.json").write_text(json.dumps(info, indent=2))

    rows = []
    with tempfile.TemporaryDirectory() as tmp, open(results / "raw.csv", "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["language", "commuters", "trial", "position", "ticks",
                         "elapsed_ns", "ms_per_tick", "cpu_speed_limit",
                         "warmup_ticks_min", "jit_warmup_ms_min", "bounds_policy"])
        fixture, output = Path(tmp, "in.bin"), Path(tmp, "out.bin")
        for size in sizes:
            data = make_input(size)
            write_fixture(fixture, data)
            # One common tick count: long enough for the fastest language.
            wait_until_fit(args.allow_noisy)
            per_tick = min(run_once(n, fixture, output, 10, 10, args.jit_warmup_ms) / 10
                           for n in names)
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
                        elapsed = run_once(name, fixture, output, ticks, ticks, args.jit_warmup_ms)
                        limit = speed_limit() if platform.system() == "Darwin" else None
                        if limit in (None, 100) or args.allow_noisy:
                            break
                    else:
                        sys.exit("Stopped: every attempt was throttled. Let the machine cool.")
                    if output.read_bytes() != want:
                        sys.exit(f"WRONG OUTPUT from {name}; no results are valid.")
                    ms = elapsed / 1e6 / ticks
                    times[name].append(ms)
                    writer.writerow([name, size, trial, position, ticks, elapsed, ms, limit, ticks,
                                     args.jit_warmup_ms if name in JIT_LANGUAGES else 0,
                                     BOUNDS_POLICY[name]])
                    f.flush()
            for name in names:
                median = statistics.median(times[name])
                if len(times[name]) >= 4:
                    q1, _, q3 = statistics.quantiles(times[name], n=4, method="inclusive")
                else:
                    q1, q3 = min(times[name]), max(times[name])
                rows.append([name, size, median, q1, q3, BOUNDS_POLICY[name]])
                spread = "range" if len(times[name]) < 4 else "middle half"
                print(f"  {name:<10} median {median:9.4f} ms/tick   {spread} {q1:.4f} to {q3:.4f}")

    with open(results / "summary.csv", "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["language", "commuters", "median_ms_per_tick", "q1", "q3",
                         "bounds_policy"])
        writer.writerows(rows)
    print(f"\nsaved to {results}")


def jit_check(names, args):
    """Diagnostic, not headline data: compare normal and doubled warm-up/batch."""
    sizes = [10_000, 100_000] if args.quick else SIZES
    trials = 3
    stamp = time.strftime("%Y%m%d-%H%M%S") + "-jit-check"
    results = ROOT / "results" / stamp
    results.mkdir(parents=True)
    info = environment(names)
    info.update(kind="jit-stability", sizes=sizes, trials=trials,
                batch_ms=args.batch_ms, jit_warmup_ms=args.jit_warmup_ms,
                cooldown_seconds=args.cooldown, limit_fraction=JIT_STABILITY_LIMIT,
                noisy_allowed=args.allow_noisy)
    (results / "environment.json").write_text(json.dumps(info, indent=2))

    rows = []
    failed = []
    with tempfile.TemporaryDirectory() as tmp, open(results / "raw.csv", "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["language", "commuters", "trial", "configuration", "ticks",
                         "jit_warmup_ms_min", "elapsed_ns", "ms_per_tick"])
        fixture, output = Path(tmp, "in.bin"), Path(tmp, "out.bin")
        for size in sizes:
            data = make_input(size)
            write_fixture(fixture, data)
            for name in names:
                wait_until_fit(args.allow_noisy)
                pilot = run_once(name, fixture, output, 10, 10, args.jit_warmup_ms)
                if output.read_bytes() != expected(data, 10):
                    sys.exit(f"WRONG OUTPUT from {name} pilot")
                base_ticks = max(10, math.ceil(args.batch_ms * 1e6 / max(pilot / 10, 1)))
                configs = [
                    ("normal", base_ticks, args.jit_warmup_ms),
                    ("longer", 2 * base_ticks, 2 * args.jit_warmup_ms),
                ]
                wants = {ticks: expected(data, ticks) for _, ticks, _ in configs}
                times = {label: [] for label, _, _ in configs}
                for trial in range(trials):
                    order = configs if trial % 2 == 0 else configs[::-1]
                    for label, ticks, warmup_ms in order:
                        wait_until_fit(args.allow_noisy)
                        time.sleep(args.cooldown)
                        elapsed = run_once(name, fixture, output, ticks, ticks, warmup_ms)
                        if (not args.allow_noisy and platform.system() == "Darwin"
                                and speed_limit() not in (None, 100)):
                            sys.exit("Stopped: CPU throttled during JIT stability check.")
                        if output.read_bytes() != wants[ticks]:
                            sys.exit(f"WRONG OUTPUT from {name}; diagnostic is invalid.")
                        ms = elapsed / 1e6 / ticks
                        times[label].append(ms)
                        writer.writerow([name, size, trial, label, ticks, warmup_ms, elapsed, ms])
                        f.flush()
                normal = statistics.median(times["normal"])
                longer = statistics.median(times["longer"])
                difference = abs(normal - longer) / max(min(normal, longer), 1e-12)
                stable = normal > 0 and longer > 0 and difference <= JIT_STABILITY_LIMIT
                rows.append([name, size, normal, longer, difference * 100, stable])
                print(f"{name:<10} {size:>9,} commuters: normal {normal:.4f}, "
                      f"longer {longer:.4f} ms/tick ({difference:.1%} difference) "
                      f"{'PASS' if stable else 'INVESTIGATE'}", flush=True)
                if not stable:
                    failed.append(f"{name}/{size}")

    with open(results / "summary.csv", "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["language", "commuters", "normal_median_ms_per_tick",
                         "longer_median_ms_per_tick", "difference_percent", "stable"])
        writer.writerows(rows)
    print(f"\nsaved diagnostics to {results}")
    if failed:
        sys.exit("JIT stability inconclusive for " + ", ".join(failed) +
                 ". Repeat on an idle host or increase --jit-warmup-ms and --batch-ms "
                 "before using these settings for publication.")
    print("JIT stability check passed (diagnostic, not publication data).")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("command", choices=["check", "bench", "jit-check"])
    parser.add_argument("--only", help="comma-separated languages, default all")
    parser.add_argument("--quick", action="store_true")
    parser.add_argument("--batch-ms", type=int, default=DEFAULT_BATCH_MS,
                        help="target duration of fastest timed batch in ms (default: 50)")
    parser.add_argument("--jit-warmup-ms", type=int, default=DEFAULT_JIT_WARMUP_MS,
                        help="minimum untimed warm-up for JVM/V8 per benchmark process (default: 1000)")
    parser.add_argument("--cooldown", type=float, default=2.0, help="seconds between trials")
    parser.add_argument("--allow-noisy", action="store_true",
                        help="ignore battery and heat checks; never for published numbers")
    parser.add_argument("--require-all", action="store_true",
                        help="fail instead of skipping a language whose tools are missing")
    args = parser.parse_args()
    if args.batch_ms <= 0 or args.jit_warmup_ms <= 0 or args.cooldown < 0:
        parser.error("batch-ms and jit-warmup-ms must be positive; cooldown must be nonnegative")
    names = args.only.split(",") if args.only else (list(JIT_LANGUAGES) if args.command == "jit-check"
                                                   else list(LANGUAGES))
    unknown = [n for n in names if n not in LANGUAGES]
    if unknown:
        parser.error(f"unknown language: {', '.join(unknown)}")
    if len(set(names)) != len(names):
        parser.error("duplicate languages")
    if args.command == "jit-check" and any(n not in JIT_LANGUAGES for n in names):
        parser.error("jit-check only supports java and typescript")
    absent = {n: missing_tools(n) for n in names if missing_tools(n)}
    if absent:
        report = "; ".join(f"{n} (no {', '.join(t)})" for n, t in absent.items())
        # A full run with a language silently left out must never happen.
        full_run = args.command == "bench" and not args.quick
        if args.require_all or args.only or full_run or args.command == "jit-check":
            sys.exit(f"Stopped: missing tools for {report}.")
        print(f"SKIPPED: {report}")
        names = [n for n in names if n not in absent]
    if not names:
        sys.exit("Stopped: no supported toolchains are available.")
    build(names)
    if args.command == "jit-check":
        jit_check(names, args)
    elif args.command == "check":
        check(names)
    else:
        check(names, full=not args.quick)
        bench(names, args)


if __name__ == "__main__":
    main()
