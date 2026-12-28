#!/usr/bin/env bash
# Installs the pinned toolchains on Ubuntu 24.04 (x86-64). run.py picks them up
# from ./toolchains on its own. Safe to run again; it starts from scratch.
set -euo pipefail

SWIFT_VERSION=6.4.4
BLOOD_VERSION=0.0.25
BLOOD_SHA256=0c5e90877eda2a174500dbe02f37b35b0c5e771a7e60919b3eb42cb517fd7e84
RUST_VERSION=1.100.1
GO_VERSION=1.27.5
PYTHON_VERSION=3.13.18
TYPESCRIPT_VERSION=7.1.2

[ "$(uname -m)" = x86_64 ] && grep -q 'VERSION_ID="24.04"' /etc/os-release \
  || { echo "This script supports Ubuntu 24.04 on x86-64 only." >&2; exit 1; }

sudo=""
[ "$(id -u)" = 0 ] || sudo=sudo

$sudo apt-get update -qq
$sudo apt-get install -y -qq clang curl ca-certificates git gnupg2 python3 python3-venv \
  openjdk-21-jdk-headless golang-go \
  binutils libc6-dev libcurl4-openssl-dev libedit2 libgcc-13-dev libncurses-dev \
  libpython3-dev libsqlite3-0 libstdc++-13-dev libxml2-dev libz3-dev pkg-config \
  tzdata zip unzip zlib1g-dev >/dev/null
command -v rustup >/dev/null || $sudo apt-get install -y -qq rustup >/dev/null

T="$(cd "$(dirname "$0")" && pwd)/toolchains"
[ -d "$T" ] && chmod -R u+w "$T"
rm -rf "$T"
mkdir -p "$T/bin" "$T/dl" "$T/swift" "$T/blood"

# wrap <name> <program> [VAR=value]: puts a launcher in toolchains/bin.
wrap() {
  printf '#!/bin/sh\n%s PATH="%s:$PATH" exec "%s" "$@"\n' "${3:-}" "$T/bin" "$2" > "$T/bin/$1"
  chmod +x "$T/bin/$1"
}

echo "== Java 21"
for tool in java javac; do wrap "$tool" "/usr/lib/jvm/java-21-openjdk-amd64/bin/$tool"; done

echo "== Zig, Node.js, uv (from PyPI, checked against these hashes)"
cat > "$T/dl/requirements.txt" <<'REQ'
ziglang==0.15.2 --hash=sha256:806316453d1ede7174ed3fefb8e5348154629089c3bb5fe812dfd0e172fac130
nodejs-wheel-binaries==24.19.0 --hash=sha256:4196a947bcc883f2003ab101762d729f3e99b5e86b75bd09151563403e2eceb8
uv==0.14.0 --hash=sha256:db600d1278ae358b79cad74f956e1e147a9d234303dbf67c2749bb9f0446bb66
REQ
python3 -m venv "$T/venv"
"$T/venv/bin/pip" install -q --require-hashes --only-binary=:all: -r "$T/dl/requirements.txt"
package_dir() { "$T/venv/bin/python" -c "import os, $1; print(os.path.dirname($1.__file__))"; }
wrap zig "$(package_dir ziglang)/zig"
NODE_DIR="$(package_dir nodejs_wheel)"
wrap node "$NODE_DIR/bin/node"

echo "== TypeScript $TYPESCRIPT_VERSION"
"$T/bin/node" "$NODE_DIR/lib/node_modules/npm/bin/npm-cli.js" install --silent \
  --no-audit --no-fund --prefix "$T/typescript" "typescript@$TYPESCRIPT_VERSION"
wrap tsc "$T/typescript/node_modules/.bin/tsc"

echo "== CPython $PYTHON_VERSION"
export UV_PYTHON_INSTALL_DIR="$T/python" UV_MANAGED_PYTHON=1
"$T/venv/bin/uv" python install --no-bin "$PYTHON_VERSION"
wrap python3.13 "$("$T/venv/bin/uv" python find "$PYTHON_VERSION")"

echo "== Go $GO_VERSION (fetched and verified by Go itself)"
GOROOT_PINNED="$(cd "$T/dl" && GOTOOLCHAIN="go$GO_VERSION" GOMODCACHE="$T/gomod" \
  GOFLAGS=-modcacherw GOPROXY=https://proxy.golang.org GOSUMDB=sum.golang.org go env GOROOT)"
wrap go "$GOROOT_PINNED/bin/go" "GOTOOLCHAIN=local"

echo "== Rust $RUST_VERSION"
rustup toolchain install "$RUST_VERSION" --profile minimal
wrap rustc "$(rustup which --toolchain "$RUST_VERSION" rustc)"

echo "== Swift $SWIFT_VERSION (signature checked)"
swift_url="https://download.swift.org/swift-$SWIFT_VERSION-release/ubuntu2404/swift-$SWIFT_VERSION-RELEASE"
swift_file="swift-$SWIFT_VERSION-RELEASE-ubuntu24.04.tar.gz"
curl -fsSL --retry 3 -o "$T/dl/$swift_file" "$swift_url/$swift_file"
curl -fsSL --retry 3 -o "$T/dl/$swift_file.sig" "$swift_url/$swift_file.sig"
export GNUPGHOME="$T/dl/gnupg"
mkdir -m 700 "$GNUPGHOME"
curl -fsSL --retry 3 https://swift.org/keys/all-keys.asc | gpg --quiet --import
gpg --verify "$T/dl/$swift_file.sig" "$T/dl/$swift_file"
tar -xzf "$T/dl/$swift_file" -C "$T/swift" --strip-components=1
wrap swiftc "$T/swift/usr/bin/swiftc"

echo "== Blood $BLOOD_VERSION"
blood_file="blood-$BLOOD_VERSION-linux-x86_64.tar.gz"
curl -fsSL --retry 3 -o "$T/dl/$blood_file" \
  "https://github.com/anomalyco/blood/releases/download/v$BLOOD_VERSION/$blood_file"
echo "$BLOOD_SHA256  $T/dl/$blood_file" | sha256sum -c -
tar -xzf "$T/dl/$blood_file" -C "$T/blood"
wrap blood "$T/blood/blood" "BLOOD_CC=clang"

gpgconf --kill all 2>/dev/null || true
rm -rf "$T/dl"
echo "Done. Next: python3 run.py check --require-all"
