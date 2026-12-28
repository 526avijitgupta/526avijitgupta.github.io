#!/usr/bin/env bash
# Install and verify the toolchains needed by the standalone benchmark.
# C++ uses Ubuntu's own packages. Other languages get pinned versions in
# ./toolchains, which run.py picks up on its own.
set -euo pipefail

SWIFT_VERSION=6.4.4
BLOOD_VERSION=0.0.25
BLOOD_SHA256=0c5e90877eda2a174500dbe02f37b35b0c5e771a7e60919b3eb42cb517fd7e84
RUST_VERSION=1.100.1
GO_VERSION=1.27.5
ZIG_VERSION=0.15.2
NODE_VERSION=24.19.0
TYPESCRIPT_VERSION=7.1.2
PYTHON_VERSION=3.13.18
ALL=(cpp rust zig swift go java typescript python blood)

usage() {
    cat <<'EOF'
Usage: bash setup.sh [--only LIST] [--check-only | --dry-run]

Supported host: Ubuntu 24.04 LTS (x86-64).
Languages: cpp rust zig swift go java typescript python blood (default: all).

  --only LIST   Comma-separated languages to set up.
  --check-only  Verify the existing installation; do not install anything.
  --dry-run     Print what would be installed without modifying the system.
  --help        Show this help.
EOF
}

die() {
    printf 'setup: %s\n' "$*" >&2
    exit 1
}

only=""
mode=install
while (($#)); do
    case "$1" in
        --only)
            (($# >= 2)) || die "--only requires a language"
            only=$2
            shift 2
            ;;
        --check-only|--dry-run)
            [[ "$mode" == install ]] || die "choose only one of --check-only and --dry-run"
            mode=$1
            shift
            ;;
        --help|-h)
            usage
            exit 0
            ;;
        *)
            die "unknown argument: $1 (see --help)"
            ;;
    esac
done

if [[ -n "$only" ]]; then
    IFS=, read -r -a languages <<< "$only"
else
    languages=("${ALL[@]}")
fi

# Shared utilities plus only the selected languages' packages.
packages=(python3 git util-linux ca-certificates)
for language in "${languages[@]}"; do
    case "$language" in
        cpp) packages+=(clang g++) ;; # Clang plus standard C++ headers and linker.
        rust)
            packages+=(gcc libc6-dev)
            command -v rustup >/dev/null || packages+=(rustup)
            ;;
        zig|typescript|python) packages+=(python3-venv) ;;
        swift)
            packages+=(curl gnupg2 binutils libc6-dev libcurl4-openssl-dev libedit2
                libgcc-13-dev libncurses-dev libpython3-dev libsqlite3-0 libstdc++-13-dev
                libxml2-dev libz3-dev pkg-config tzdata zip unzip zlib1g-dev) ;;
        go) packages+=(golang-go) ;;
        java) packages+=(openjdk-21-jdk-headless) ;;
        blood) packages+=(curl clang gcc libc6-dev) ;;
        *) die "unknown language: $language (see --help)" ;;
    esac
done
mapfile -t packages < <(printf '%s\n' "${packages[@]}" | awk '!seen[$0]++')

[[ "$(uname -s)" == Linux ]] || die "run on an Ubuntu 24.04 x86-64 server, not your Mac"
[[ "$(uname -m)" == x86_64 ]] || die "an x86-64 server is required"
[[ -r /etc/os-release ]] || die "cannot identify the operating system"
# shellcheck source=/dev/null
. /etc/os-release
[[ "${ID:-}" == ubuntu && "${VERSION_ID:-}" == 24.04 ]] ||
    die "Ubuntu 24.04 LTS is required (found ${PRETTY_NAME:-unknown})"

if [[ "$mode" == --dry-run ]]; then
    printf 'Selected languages: %s\n' "${languages[*]}"
    printf 'Required packages: %s\n' "${packages[*]}"
    printf 'Install if missing: apt-get update && apt-get install -y --no-install-recommends %s\n' "${packages[*]}"
    printf 'Pinned toolchains (cpp and java come from apt): Rust %s, Zig %s, Swift %s, Go %s, ' \
        "$RUST_VERSION" "$ZIG_VERSION" "$SWIFT_VERSION" "$GO_VERSION"
    printf 'Node.js %s, TypeScript %s, CPython %s, Blood %s\n' \
        "$NODE_VERSION" "$TYPESCRIPT_VERSION" "$PYTHON_VERSION" "$BLOOD_VERSION"
    exit 0
fi

missing=()
for package in "${packages[@]}"; do
    if [[ "$(dpkg-query -W -f='${db:Status-Status}' "$package" 2>/dev/null || true)" != installed ]]; then
        missing+=("$package")
    fi
done

if ((${#missing[@]})); then
    [[ "$mode" == install ]] || die "missing packages: ${missing[*]}; run bash setup.sh"
    apt=(apt-get)
    if ((EUID != 0)); then
        command -v sudo >/dev/null || die "sudo is required to install missing packages"
        apt=(sudo apt-get)
    fi
    "${apt[@]}" update
    "${apt[@]}" install -y --no-install-recommends "${missing[@]}"
else
    printf 'All required packages are already installed.\n'
fi

T="$(cd "$(dirname "$0")" && pwd)/toolchains"
scratch=$(mktemp -d)
trap 'GNUPGHOME="$scratch/gnupg" gpgconf --kill all >/dev/null 2>&1 || true; rm -rf -- "$scratch"' EXIT

# wrap <name> <program> [VAR=value]: puts a launcher in toolchains/bin.
wrap() {
    mkdir -p "$T/bin"
    printf '#!/bin/sh\n%s PATH="%s:$PATH" exec "%s" "$@"\n' "${3:-}" "$T/bin" "$2" > "$T/bin/$1"
    chmod +x "$T/bin/$1"
}

# fresh <dir>: an empty toolchains/<dir>, replacing any earlier attempt.
fresh() {
    if [[ -d "$T/$1" ]]; then
        chmod -R u+w "$T/$1"
        rm -rf -- "${T:?}/$1"
    fi
    mkdir -p "$T/$1"
}

# reports <name> <expected text> <args...>: does the wrapped tool report that version?
reports() {
    local name=$1 expected=$2 output
    shift 2
    [[ -x "$T/bin/$name" ]] || return 1
    output=$("$T/bin/$name" "$@" 2>&1) || return 1
    [[ "$output" == *"$expected"* ]]
}

verify() {
    case "$1" in
        cpp)
            # Match the compiler selected by run.py, and check that it, the C++
            # standard library and the linker actually work.
            local compiler=${CXX:-clang++}
            command -v "$compiler" >/dev/null || return 1
            cat > "$scratch/probe.cpp" <<'PROBE'
#include <chrono>
#include <vector>
int main() {
    const std::vector<int> values{42};
    return values.front() == 42 &&
           std::chrono::steady_clock::is_steady ? 0 : 1;
}
PROBE
            "$compiler" -std=c++17 -O3 -march=native "$scratch/probe.cpp" -o "$scratch/probe" &&
                "$scratch/probe"
            ;;
        rust) reports rustc "rustc $RUST_VERSION " --version ;;
        zig) reports zig "$ZIG_VERSION" version ;;
        swift) reports swiftc "Swift version $SWIFT_VERSION" --version ;;
        go) reports go "go$GO_VERSION " version ;;
        java) reports javac "javac 21" -version && reports java '"21' -version ;;
        typescript)
            reports node "v$NODE_VERSION" --version &&
                reports tsc "Version $TYPESCRIPT_VERSION" --version
            ;;
        python) reports python3.13 "Python $PYTHON_VERSION" --version ;;
        blood) reports blood "blood $BLOOD_VERSION" --version ;;
    esac
}

# pypi <package==version> <sha256>: installs into toolchains/venv, checking the hash.
pypi() {
    [[ -x "$T/venv/bin/pip" ]] || python3 -m venv "$T/venv"
    printf '%s --hash=sha256:%s\n' "$1" "$2" > "$scratch/requirements.txt"
    "$T/venv/bin/pip" install -q --require-hashes --only-binary=:all: -r "$scratch/requirements.txt"
}

package_dir() {
    "$T/venv/bin/python" -c "import os, $1; print(os.path.dirname($1.__file__))"
}

install_rust() {
    rustup toolchain install "$RUST_VERSION" --profile minimal
    wrap rustc "$(rustup which --toolchain "$RUST_VERSION" rustc)"
}

install_zig() {
    pypi "ziglang==$ZIG_VERSION" 806316453d1ede7174ed3fefb8e5348154629089c3bb5fe812dfd0e172fac130
    wrap zig "$(package_dir ziglang)/zig"
}

install_swift() {
    local url="https://download.swift.org/swift-$SWIFT_VERSION-release/ubuntu2404/swift-$SWIFT_VERSION-RELEASE"
    local file="swift-$SWIFT_VERSION-RELEASE-ubuntu24.04.tar.gz"
    curl -fsSL --retry 3 -o "$scratch/$file" "$url/$file"
    curl -fsSL --retry 3 -o "$scratch/$file.sig" "$url/$file.sig"
    mkdir -m 700 "$scratch/gnupg"
    curl -fsSL --retry 3 https://swift.org/keys/all-keys.asc |
        GNUPGHOME="$scratch/gnupg" gpg --quiet --import
    GNUPGHOME="$scratch/gnupg" gpg --verify "$scratch/$file.sig" "$scratch/$file"
    fresh swift
    tar -xzf "$scratch/$file" -C "$T/swift" --strip-components=1
    wrap swiftc "$T/swift/usr/bin/swiftc"
}

install_go() {
    # Ubuntu's Go fetches the pinned release and verifies it itself.
    local goroot
    goroot=$(cd "$scratch" && GOTOOLCHAIN="go$GO_VERSION" GOMODCACHE="$T/gomod" \
        GOFLAGS=-modcacherw GOPROXY=https://proxy.golang.org GOSUMDB=sum.golang.org \
        /usr/bin/go env GOROOT)
    wrap go "$goroot/bin/go" "GOTOOLCHAIN=local"
}

install_java() {
    local tool
    for tool in java javac; do
        wrap "$tool" "/usr/lib/jvm/java-21-openjdk-amd64/bin/$tool"
    done
}

install_typescript() {
    local node_dir
    pypi "nodejs-wheel-binaries==$NODE_VERSION" 4196a947bcc883f2003ab101762d729f3e99b5e86b75bd09151563403e2eceb8
    node_dir=$(package_dir nodejs_wheel)
    wrap node "$node_dir/bin/node"
    fresh typescript
    "$T/bin/node" "$node_dir/lib/node_modules/npm/bin/npm-cli.js" install --silent \
        --no-audit --no-fund --prefix "$T/typescript" "typescript@$TYPESCRIPT_VERSION"
    wrap tsc "$T/typescript/node_modules/.bin/tsc"
}

install_python() {
    local python
    pypi uv==0.14.0 db600d1278ae358b79cad74f956e1e147a9d234303dbf67c2749bb9f0446bb66
    UV_PYTHON_INSTALL_DIR="$T/python" UV_MANAGED_PYTHON=1 \
        "$T/venv/bin/uv" python install --no-bin "$PYTHON_VERSION"
    python=$(UV_PYTHON_INSTALL_DIR="$T/python" UV_MANAGED_PYTHON=1 \
        "$T/venv/bin/uv" python find "$PYTHON_VERSION")
    wrap python3.13 "$python"
}

install_blood() {
    local file="blood-$BLOOD_VERSION-linux-x86_64.tar.gz"
    curl -fsSL --retry 3 -o "$scratch/$file" \
        "https://github.com/anomalyco/blood/releases/download/v$BLOOD_VERSION/$file"
    echo "$BLOOD_SHA256  $scratch/$file" | sha256sum -c -
    fresh blood
    tar -xzf "$scratch/$file" -C "$T/blood"
    wrap blood "$T/blood/blood" "BLOOD_CC=clang"
}

failed=()
for language in "${languages[@]}"; do
    printf '\n== %s\n' "$language"
    if verify "$language"; then
        printf 'ready\n'
        continue
    fi
    # cpp has nothing to install beyond its packages.
    if [[ "$mode" == install && "$language" != cpp ]]; then
        "install_$language"
        if verify "$language"; then
            printf 'ready\n'
            continue
        fi
    fi
    failed+=("$language")
done
((${#failed[@]} == 0)) || die "not set up: ${failed[*]}"

printf '\nInstalled package versions:\n'
dpkg-query -W -f='${Package}\t${Version}\n' "${packages[@]}"

selected=$(IFS=,; printf '%s' "${languages[*]}")
printf '\nSetup complete. From tools/offline-bench, run:\n'
printf '  python3 run.py check --only %s\n' "$selected"
printf '  python3 run.py bench --quick --only %s\n' "$selected"
