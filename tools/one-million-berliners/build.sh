#!/usr/bin/env bash
# Optional maintainer-only rebuild. Static site deployments need no compiler.
#
# Needs on PATH: tsc 5.9.3, rustc 1.97.1 (wasm32-unknown-unknown), clang-19,
# wasm-ld-19, zig 0.15.2, go 1.27.5, javac 17+, node 22+, wasm-as and
# wasm-opt (Binaryen 134), python3.
# Needs in the environment:
#   TEAVM_CP     classpath of TeaVM 0.14.1 (compiler, class library and interop)
#   TEAVM_SRC    TeaVM 0.14.1 source checkout, for its WebAssembly GC loader
#   ESBUILD      esbuild binary, used to bundle that loader
#   MICROPYTHON  unpacked @micropython/micropython-webassembly-pyscript 1.29.0-6
#   V3C          Virgil III-12.1989 compiler (virgil/bin/v3c)
#   WAXC         Wax compiler built from LingDong-/wax at 901d17c
# Optional:
#   BLOOD=1      also rebuild blood.wasm with Blood 0.0.25 (otherwise it is kept)
set -euo pipefail
cd "$(dirname "$0")/../.."
src="$PWD/tools/one-million-berliners"
out="$PWD/static/lab/one-million-berliners"
: "${TEAVM_CP:?}" "${TEAVM_SRC:?}" "${ESBUILD:?}" "${MICROPYTHON:?}" "${V3C:?}" "${WAXC:?}"
test "$(tsc --version)" = "Version 5.9.3"
rustc --version | grep -q '^rustc 1.97.1 '
test "$(zig version)" = "0.15.2"
GOTOOLCHAIN=local go version | grep -q 'go1.27.5 '
clang-19 --version | grep -q 'clang version 19\.'
wasm-opt --version | grep -q 'version 134'
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

node "$src/generate-routes.mjs"
tsc "$src/reference.ts" --strict --target ES2020 --module ES2020 --outDir "$out"

rustc --edition 2021 --crate-name kernel --target wasm32-unknown-unknown --crate-type cdylib \
  -C opt-level=3 -C lto=fat -C panic=abort -C strip=symbols -C target-feature=+simd128 \
  "$src/kernel.rs" -o "$tmp/rust.wasm"
clang-19 --target=wasm32 -O3 -msimd128 -ffreestanding -c "$src/kernel.c" -o "$tmp/c.o"
wasm-ld-19 --no-entry --export=step --export=__heap_base --export-memory "$tmp/c.o" -o "$tmp/c.wasm"
(cd "$tmp" && zig build-exe "$src/kernel.zig" -target wasm32-freestanding -O ReleaseFast \
  -mcpu=baseline+simd128 -fno-entry -rdynamic --export=__heap_base -fstrip -femit-bin="$tmp/zig.wasm")
GOTOOLCHAIN=local GOOS=wasip1 GOARCH=wasm go build -trimpath -ldflags="-s -w" \
  -buildmode=c-shared -o "$tmp/go.wasm" "$src/kernel.go"
"$V3C" -target=wasm -O3 -heap-size=24m -output="$tmp" "$src/kernel.v3"
mv "$tmp/kernel.wasm" "$tmp/virgil.wasm"
"$WAXC" "$src/kernel.wax" --wat "$tmp/wax.wat"
wasm-as "$tmp/wax.wat" -all -o "$tmp/wax.wasm"
mkdir "$tmp/java"
javac -proc:none -d "$tmp/java" -cp "$TEAVM_CP" "$src/Kernel.java"
java -cp "$TEAVM_CP" "$src/BuildJava.java" "$tmp/java" "$tmp/out"

# The same Binaryen pass for every freshly built module.
for name in rust c zig virgil wax; do
  wasm-opt -O3 -all "$tmp/$name.wasm" -o "$out/$name.wasm"
done
# No extra pass for Java: it measured no faster on the WebAssembly GC module.
cp "$tmp/out/java.wasm" "$out/java.wasm"
wasm-opt -O3 --enable-bulk-memory --enable-sign-ext --enable-nontrapping-float-to-int \
  "$tmp/go.wasm" -o "$tmp/go.opt.wasm"
gzip -n -9 -c "$tmp/go.opt.wasm" > "$out/go.wasm.gz"

"$ESBUILD" "$TEAVM_SRC/core/src/main/js/wasm-gc-runtime/module-wrapper.ts" --bundle \
  --platform=neutral --format=esm --target=es2022 '--external:node:*' --minify \
  --legal-comments=none --log-level=warning --outfile="$out/java-runtime.js"
sed -i '1i // TeaVM 0.14.1 WebAssembly GC loader, Apache-2.0. See licenses.txt.' "$out/java-runtime.js"
cp "$MICROPYTHON/micropython.mjs" "$MICROPYTHON/micropython.wasm" "$out/"

if [ "${BLOOD:-}" = 1 ]; then
  blood --version | grep -q '^blood 0.0.25 '
  (cd "$src/blood" && blood check && blood build --target wasm32-unknown-unknown \
    --emit cdylib --release --opt 3 -o "$out/blood.wasm")
fi
chmod a-x "$out/"*.wasm
python3 "$src/build-metadata.py"
node --test "$src/test.mjs"
echo "Rebuild complete. Increment every cache query and benchmark VERSION if the workload/build changes."
