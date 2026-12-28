"""Raw and reproducible gzip byte counts of each language-specific artifact."""
import gzip
import json
from pathlib import Path

root = Path(__file__).resolve().parents[2] / "static/lab/one-million-berliners"
spec = [
    ("TypeScript", "5.9.3 → JavaScript", "ES2020, strict", "reference.js"),
    ("Rust", "1.91.1 → WASM", "opt-level=3, fat LTO, SIMD128, panic=abort", "rust.wasm"),
    ("Blood", "0.0.25 → WASM (pre-alpha)", "release, opt=3, default SIMD128; Clang/LLD 19.1.7", "blood.wasm"),
]
engines = []
for name, compiler, flags, filename in spec:
    data = (root / filename).read_bytes()
    engines.append(dict(name=name, compiler=compiler, flags=flags,
                        raw=len(data), gzip=len(gzip.compress(data, mtime=0))))
(root / "builds.json").write_text(json.dumps({"engines": engines}, indent=2) + "\n")
