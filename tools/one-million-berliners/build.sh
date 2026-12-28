#!/usr/bin/env bash
# Optional maintainer-only rebuild. Static site deployments need no compiler.
set -euo pipefail
cd "$(dirname "$0")/../.."
src=tools/one-million-berliners
out=static/lab/one-million-berliners
test "$(tsc --version)" = "Version 5.9.3"
blood --version | grep -q '^blood 0.0.25 '
rustc +1.91.1 --version
test "$(zig version)" = "0.15.2"
go version | grep -q 'go1.25.5 '
asc --version | grep -q '0.28.9'
clang --version | grep -q '19.1.7'
wasm-ld --version | grep -q '19.1.7'
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$src/generate-routes.mjs"
tsc "$src/reference.ts" --strict --target ES2020 --module ES2020 --outDir "$out"
rustc +1.91.1 --target wasm32-unknown-unknown --crate-type cdylib \
  -C opt-level=3 -C lto=fat -C panic=abort -C strip=symbols -C target-feature=+simd128 \
  "$src/kernel.rs" -o "$out/rust.wasm"
(
  cd "$src/blood"
  blood check
  blood build --target wasm32-unknown-unknown --emit cdylib --release --opt 3 \
    -o "../../../$out/blood.wasm"
)
clang --target=wasm32 -O3 -msimd128 -ffreestanding -c "$src/kernel.c" -o "$tmp/c.o"
wasm-ld --no-entry --export=step --export=__heap_base --export-memory "$tmp/c.o" -o "$out/c.wasm"
clang++ --target=wasm32 -O3 -msimd128 -ffreestanding -fno-exceptions -fno-rtti -c "$src/kernel.cpp" -o "$tmp/cpp.o"
wasm-ld --no-entry --export=step --export=__heap_base --export-memory "$tmp/cpp.o" -o "$out/cpp.wasm"
zig build-exe "$src/kernel.zig" -target wasm32-freestanding -O ReleaseFast -mcpu=baseline+simd128 \
  -fno-entry -rdynamic --export=__heap_base -femit-bin="$out/zig.wasm"
asc "$src/kernel.as.ts" --runtime stub --noAssert -O3 --enable simd --outFile "$out/assemblyscript.wasm"
GOOS=wasip1 GOARCH=wasm go build -trimpath -ldflags="-s -w" -buildmode=c-shared -o "$tmp/go.wasm" "$src/kernel.go"
gzip -n -9 -c "$tmp/go.wasm" > "$out/go.wasm.gz"
chmod a-x "$out/"*.wasm
python3 "$src/build-metadata.py"
node --test "$src/test.mjs"
echo "Rebuild complete. Increment every cache query and benchmark VERSION if the workload/build changes."
