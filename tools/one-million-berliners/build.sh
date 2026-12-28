#!/usr/bin/env bash
# Optional maintainer-only rebuild. Static site deployments need no compiler.
set -euo pipefail
cd "$(dirname "$0")/../.."
src=tools/one-million-berliners
out=static/lab/one-million-berliners
test "$(tsc --version)" = "Version 5.9.3"
blood --version | grep -q '^blood 0.0.25 '
rustc +1.91.1 --version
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
python3 "$src/build-metadata.py"
node --test "$src/test.mjs"
echo "Rebuild complete. Increment the ?v= cache versions and benchmark VERSION if the workload changes."
