"""Raw and reproducible gzip byte counts of each language-specific artifact."""
import gzip
import json
from pathlib import Path

root = Path(__file__).resolve().parents[2] / "static/lab/one-million-berliners"
# name, compiler, flags, language artifact, runtime files it cannot run without
spec = [
    ("TypeScript", "5.9.3 → JavaScript", "ES2020, strict", "reference.js", []),
    ("Rust", "1.97.1 → WASM", "opt-level=3, fat LTO, SIMD128, panic=abort, unchecked indexing, non-overlapping references; wasm-opt -O3", "rust.wasm", []),
    ("Blood", "0.0.25 → WASM (pre-alpha)", "release, opt=3, SIMD128; bounded @overflow(wrap), slice checks; Clang/LLD 19.1.7; unchanged from v2, no wasm-opt", "blood.wasm", []),
    ("Java", "TeaVM 0.14.1 → WASM GC", "full optimisation, obfuscated, raw off-heap addresses", "java.wasm", ["java-runtime.js"]),
    ("Python", "MicroPython 1.29.0 (WASM) interpreting source", "no compile step; prebuilt interpreter, 48 MB heap", "kernel.py", ["micropython.wasm", "micropython.mjs"]),
    ("C", "Clang 19.1.1 → WASM", "O3, SIMD128, freestanding, restrict pointers; wasm-opt -O3", "c.wasm", []),
    ("Zig", "0.15.2 → WASM", "ReleaseFast, SIMD128, freestanding, noalias pointers; wasm-opt -O3", "zig.wasm", []),
    ("Go", "1.27.5 → WASI reactor", "standard Go, wasip1, c-shared, -trimpath, -s -w, raw pointers; wasm-opt -O3", "go.wasm.gz", ["wasi.js"]),
    ("Virgil", "III-12.1989 → WASM", "O3, off-heap pointers, 24 MB fixed memory; wasm-opt -O3", "virgil.wasm", []),
    ("Wax", "waxc 901d17c → WASM", "Wax arrays (unchecked); Binaryen wasm-as, wasm-opt -O3", "wax.wasm", []),
]
engines = []
for name, compiler, flags, filename, runtime in spec:
    data = (root / filename).read_bytes()
    compressed = len(data) if filename.endswith(".gz") else len(gzip.compress(data, mtime=0))
    raw = len(gzip.decompress(data)) if filename.endswith(".gz") else len(data)
    entry = dict(name=name, compiler=compiler, flags=flags, raw=raw, gzip=compressed)
    if runtime:
        files = [(root / f).read_bytes() for f in runtime]
        entry.update(adapterRaw=sum(map(len, files)),
                     adapterGzip=sum(len(gzip.compress(f, mtime=0)) for f in files))
    engines.append(entry)
(root / "builds.json").write_text(json.dumps({"engines": engines}, indent=2) + "\n")
