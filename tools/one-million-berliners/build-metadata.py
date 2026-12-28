"""Raw and reproducible gzip byte counts of each language-specific artifact."""
import gzip
import json
from pathlib import Path

root = Path(__file__).resolve().parents[2] / "static/lab/one-million-berliners"
spec = [
    ("TypeScript", "5.9.3 → JavaScript", "ES2020, strict", "reference.js"),
    ("Rust", "1.91.1 → WASM", "opt-level=3, fat LTO, SIMD128, panic=abort; slice checks", "rust.wasm"),
    ("Blood", "0.0.25 → WASM (pre-alpha)", "release, opt=3, SIMD128; bounded @overflow(wrap), slice checks; Clang/LLD 19.1.7", "blood.wasm"),
    ("C", "Clang 19.1.7 → WASM", "O3, SIMD128, freestanding raw pointers", "c.wasm"),
    ("C++", "Clang++ 19.1.7 → WASM", "O3, SIMD128, freestanding unchecked views; no exceptions/RTTI", "cpp.wasm"),
    ("Zig", "0.15.2 → WASM", "ReleaseFast, SIMD128, freestanding raw pointers", "zig.wasm"),
    ("Go", "1.25.5 → WASI reactor", "standard Go, wasip1, c-shared, -trimpath, -s -w; slice checks", "go.wasm.gz"),
    ("AssemblyScript", "0.28.9 → WASM", "O3, SIMD enabled, stub runtime, raw memory", "assemblyscript.wasm"),
]
engines = []
for name, compiler, flags, filename in spec:
    data = (root / filename).read_bytes()
    compressed = len(data) if filename.endswith(".gz") else len(gzip.compress(data, mtime=0))
    raw = len(gzip.decompress(data)) if filename.endswith(".gz") else len(data)
    entry = dict(name=name, compiler=compiler, flags=flags, raw=raw, gzip=compressed)
    if name == "Go":
        shim = (root / "wasi.js").read_bytes()
        entry.update(adapterRaw=len(shim), adapterGzip=len(gzip.compress(shim, mtime=0)))
    engines.append(entry)
(root / "builds.json").write_text(json.dumps({"engines": engines}, indent=2) + "\n")
