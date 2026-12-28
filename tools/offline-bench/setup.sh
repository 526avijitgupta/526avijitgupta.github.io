#!/usr/bin/env bash
# Install and verify the toolchains needed by the standalone benchmark.
# Add a language here when its corresponding run.py entry is ready.
set -euo pipefail

usage() {
    cat <<'EOF'
Usage: bash setup.sh [--only cpp] [--check-only | --dry-run]

Supported host: Ubuntu 24.04 LTS (x86-64).
Currently supported language: cpp (default).

  --only cpp    Select the implemented C++ benchmark toolchain.
  --check-only  Verify the existing installation; do not install anything.
  --dry-run     Print the required packages without modifying the system.
  --help        Show this help.
EOF
}

die() {
    printf 'setup: %s\n' "$*" >&2
    exit 1
}

language=cpp
mode=install
while (($#)); do
    case "$1" in
        --only)
            (($# >= 2)) || die "--only requires a language"
            language=$2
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

# Shared utilities plus only the selected compiler/runtime packages.
packages=(python3 git util-linux ca-certificates)
case "$language" in
    cpp) packages+=(clang g++) ;; # Clang plus standard C++ headers and linker.
    *) die "unsupported language: $language (currently only cpp is implemented)" ;;
esac

[[ "$(uname -s)" == Linux ]] || die "run on an Ubuntu 24.04 x86-64 server, not your Mac"
[[ "$(uname -m)" == x86_64 ]] || die "an x86-64 server is required"
[[ -r /etc/os-release ]] || die "cannot identify the operating system"
# shellcheck source=/dev/null
. /etc/os-release
[[ "${ID:-}" == ubuntu && "${VERSION_ID:-}" == 24.04 ]] ||
    die "Ubuntu 24.04 LTS is required (found ${PRETTY_NAME:-unknown})"

if [[ "$mode" == --dry-run ]]; then
    printf 'Required packages: %s\n' "${packages[*]}"
    printf 'Install if missing: apt-get update && apt-get install -y --no-install-recommends %s\n' "${packages[*]}"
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

# Match the compiler selected by run.py (defaults to clang++).
compiler=${CXX:-clang++}
for executable in "$compiler" python3 git taskset; do
    command -v "$executable" >/dev/null || die "not found on PATH: $executable"
done

# Verify that the compiler, C++ standard library and linker actually work.
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
cat > "$scratch/probe.cpp" <<'EOF'
#include <chrono>
#include <vector>
int main() {
    const std::vector<int> values{42};
    return values.front() == 42 &&
           std::chrono::steady_clock::is_steady ? 0 : 1;
}
EOF
"$compiler" -std=c++17 -O3 -march=native "$scratch/probe.cpp" -o "$scratch/probe"
"$scratch/probe"

printf '\nVerified toolchain:\n'
"$compiler" --version
python3 --version
git --version
taskset --version
printf '\nInstalled package versions:\n'
dpkg-query -W -f='${Package}\t${Version}\n' "${packages[@]}"
printf '\nSetup complete. From tools/offline-bench, run:\n'
printf '  python3 run.py check --only cpp\n'
printf '  python3 run.py bench --quick --only cpp\n'
