# 1 Million Berliners

Unlisted static experiment: `/lab/one-million-berliners/` (noindex, no home or experiments listing entry). Merging deploys it to the direct URL just like Outrun the Sunset; it is not publicly promoted. No runtime third-party requests, dependencies, API calls or compilation.

## Design

Original schematic transport corridors inspired by Berlin, not geographic data or an actual BVG simulation. Neutrals = city/track/background; amber = commuters and active simulation; blue = selection, control and measured comparison; teal = the Spree. Light and dark CSS tokens, Lato, one column, no generated art. The displayed route samples are computed from the same original schematic and the immutable benchmark table is checked in.

## Run locally

From the repository root, initialize the theme submodule, run `hugo server`, open `/lab/one-million-berliners/`. The page itself is plain static HTML/CSS/ES modules and checked-in WASM. Alternatively serve the generated Hugo `public/` directory on localhost. No Node or language toolchain install is needed to serve the experiment.

Run parity tests with Node 22+:

```sh
node --test tools/one-million-berliners/test.mjs
```

These exercise all ten implementations, not stand-ins: the compiled WASM modules (including the standard Go WASI reactor and its local host), Java through TeaVM's loader, the Python source inside the shipped MicroPython interpreter, and the emitted JavaScript. They check seeded prefixes, wraparound and signed interpolation, reset and many ticks, plus all position and phase values for a million commuters.

## Optional rebuild

`tools/one-million-berliners/build.sh` lists the pinned tools and the environment variables it needs, rebuilds every artifact, writes `builds.json` and runs the tests. Versions: TypeScript 5.9.3, Rust 1.97.1, Clang/LLD 19.1.1, Zig 0.15.2, Go 1.27.5, TeaVM 0.14.1, MicroPython 1.29.0 (the official npm build, copied unchanged), Virgil III-12.1989, Wax at commit 901d17c, Binaryen 134, Blood 0.0.25.

- **Blood** is the artifact from version 2, not rebuilt for version 3 (its compiler release was not reachable from the build machine). `BLOOD=1` rebuilds it with the official [release](https://github.com/anomalyco/blood/releases/tag/v0.0.25); see the [FFI guide](https://github.com/anomalyco/blood/blob/v0.0.25/docs/guide/ffi.md). The Linux x86-64 archive used originally matched SHA-256 `0c5e90877eda2a174500dbe02f37b35b0c5e771a7e60919b3eb42cb517fd7e84`. Set BLOOD_CC/BLOOD_WASM_LD when the compilers are not on PATH.
- **TeaVM** was built from the 0.14.1 tag with plain `javac` against Debian's Java libraries. That library set has an older hppc, so one `putIfAbsent` call in `WasmGCClassGenerator` was replaced with `containsKey`/`put`. A build against TeaVM's published jars needs no change.
- **Go** uses the official [WASI reactor support](https://go.dev/blog/wasmexport). The small checked-in WASI host supplies only the imports the reactor needs, with no network or filesystem access.

Keep all cache-version query parameters aligned when updating modules, and advance the benchmark VERSION when changing the contract or builds. Deployment stays build-free.

## Benchmark contract (version 3)

- Fixed synthetic routes, 256 sampled positions per closed path, each coordinate an integer 0..16384. 27 routes. Every commuter has a route ID, a 16-bit phase stored in u32 and a u32 speed. A tick advances each phase, interpolates coordinates with a signed arithmetic shift and writes float32 x/y values (exact integers). Inputs come from one seeded xorshift32 generator. All ten run the same loop over preallocated contiguous buffers, one batched call per tick, with no copying across the boundary.
- Ten implementations: TypeScript (run as JavaScript), Rust, Blood, Java, Python, C, Zig, Go, Virgil and Wax.
- Speed policy: each build uses its language's fastest plain form, with no third-party library doing the work, no handwritten assembly and no explicit SIMD. Indexing is unchecked where the language allows it (C, Rust, Zig, Go, Java, Virgil, Wax). C, Rust and Zig all promise the compiler that the buffers do not overlap. Blood and TypeScript keep their bounds checks, and MicroPython checks every access. SIMD128 is enabled for Rust, C and Zig, and any vectorisation is the compiler's own.
- What the labels mean: Java is TeaVM's WebAssembly GC output, not HotSpot, and needs a browser with WebAssembly GC. Python is source code interpreted by MicroPython, not CPython.
- Live: one common WebGL2 density renderer with markers sampled from the real commuter positions, falling back to a sampled Canvas2D view. Python animates live only up to 25,000 commuters, because it runs on the main thread.
- Race: one worker, identical input and fixed ticks per trial, pilots and warm-up, and max(6, N) rotated trials for the N fast engines. Each trial instantiates and warms a fresh engine, keeping at most one full-sized engine resident. Python then runs on its own: a 20,000-commuter probe predicts whether three trials fit in the remaining time; if not, it is listed as unavailable. Its trials use as few ticks as needed (one at large crowds), so results are compared per tick. Every trial of every engine is checked against the closed-form oracle outside the timer. Median and interquartile range are reported. Near-ties (within 5% of the leading median or overlapping leading IQR) are practical ties; a median batch under 5 ms or IQR spread above 50% of the median marks an implementation as variable, and noisy leading results are inconclusive. The 48-second worker budget and 50-second timeout include preparation; incomplete work is never ranked. Workers are terminated on cancellation or when the tab is hidden.
- Build size covers each language's artifact; its runtime or host code is reported separately. No device ID or telemetry. Challenge links carry the population and benchmark version only.

## Roadmap: browser demo first, separate technical post later

- The interactive experiment remains entirely browser-local, using TypeScript-to-JavaScript and nine WebAssembly-hosted implementations. Keep the interface concise: a short accuracy/variance note near the title, a compact collapsed explanation and links to this full methodology. No live backend, remote submissions, server-based rankings or comparison against native results. The browser's raw JSON export remains available for reproduction and debugging, not for combining with native measurements.
- After the demo is polished and approved, build a separate offline command-line benchmark harness on a controlled machine for the technical blog post. Reuse the canonical seeded workload and exact output/parity contract. Compile Rust, Blood, C, Zig, Go and Virgil to native code where supported; run TypeScript's emitted JS under pinned Node.js, Java on a pinned JVM, Python on a pinned CPython and Wax as WASM under a pinned standalone runtime (or omit transparently if the chosen environment cannot support it). Label what each one actually runs on.
- Record machine/OS/CPU, core affinity, power/frequency settings and background load, toolchain versions and optimisation flags, seed, workload sizes (10k, 100k, 500k, 1M), repeated rotated trials, warm-up, identical initial state, median and spread, raw samples, parity reports and exact commit. Time computation only, not startup, rendering or network. Publish reproducible commands and limitations; no universal language-speed claim.
- The blog reports the independently measured offline results and links to the fun browser demo. No browser-vs-native comparison table, combined ranking, server result overlay or ongoing backend hosting. Do not start the offline study until after the experiment is ready. Record any tooling/AI assistance prospectively; do not infer productivity rankings or fabricate missing logs.

Expected checks before promotion: mobile and desktop, both themes, keyboard and reduced motion, cancellation/timeout, successful race and copied result, noindex/no navigation entry, no network beyond the served site. Test on a real phone and get Avi's approval before listing. Version 3 changes the build set, safety policy and race protocol; do not combine timing samples across versions.
