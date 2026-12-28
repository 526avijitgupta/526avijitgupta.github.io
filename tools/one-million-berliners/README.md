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

These exercise the seven actual compiled WASM modules (including the standard Go WASI reactor and its local host) and the emitted TypeScript/JavaScript module, not stand-ins. They check seeded prefixes, wraparound and signed interpolation, reset and many ticks, plus all position and phase values for a million commuters. The worker additionally validates every timed trial with a closed-form oracle, outside the timer.

## Optional rebuild

Pinned build tools: TypeScript 5.9.3 (tsc), Rust 1.91.1 with the wasm32-unknown-unknown target, Anomaly Blood 0.0.25 (pre-alpha), Clang/Clang++ and LLD 19.1.7, Zig 0.15.2, standard Go 1.25.5, AssemblyScript 0.28.9, Node 22+, Python 3. Blood's official [release](https://github.com/anomalyco/blood/releases/tag/v0.0.25) and [FFI guide](https://github.com/anomalyco/blood/blob/v0.0.25/docs/guide/ffi.md) document the freestanding browser build. The initial Linux x86-64 Blood release archive was verified against its published SHA-256 `0c5e90877eda2a174500dbe02f37b35b0c5e771a7e60919b3eb42cb517fd7e84`. Use supported tooling on a development machine, not on visitors' devices. Set BLOOD_CC/BLOOD_WASM_LD when the compilers are not on PATH. The Go build uses the official [WASI reactor support](https://go.dev/blog/wasmexport); its compressed module is fetched only when Go is selected or raced, and decompressed locally with the browser DecompressionStream API. The tiny checked-in WASI host supplies only imports needed by the reactor, without network or filesystem access.

Run `tools/one-million-berliners/build.sh`, inspect the emitted files, verify the metadata and commit the artifacts alongside their source. Keep all cache-version query parameters aligned when updating modules; advance the benchmark VERSION when changing the contract or builds. Deployment remains build-free for the experiment.

## Benchmark contract

- Fixed synthetic routes, 256 sampled positions per closed path, each coordinate an integer 0..16384. 27 routes. Every commuter has route ID, 16-bit phase stored in u32, and speed in u32. A single tick advances each phase, interpolates coordinates using signed arithmetic shift, and writes float32 x/y values (exact integers). Inputs come from one seeded xorshift32 generator. All eight execute the same algorithm with preallocated contiguous buffers, not JS objects.
- The eight builds are TypeScript-to-JavaScript, Rust, Blood, C, C++, Zig, standard Go and AssemblyScript. Each exports a single batched step (or the corresponding JS function) and uses the same fixed-width data and integer interpolation. TS uses typed arrays; the WASM engines use linear-memory views refreshed outside the timed loop. C/C++ use the same Clang backend, Zig uses ReleaseFast, AssemblyScript uses raw memory, and Rust/Blood/Go retain slice bounds checks. Blood v2 explicitly opts into wrapping arithmetic for bounded intermediate values, which cannot overflow under this input contract. These compare specific release builds and browser engines, not general/native language speed. See builds.json for exact flags.
- Live: one common WebGL2 density renderer with high-contrast moving markers sampled from the actual commuter positions. If WebGL is unavailable, lost or consistently slow, Canvas2D samples the displayed commuters while the engine still updates every commuter. All graphics are common across languages and excluded from the race. Fixed simulation clock, capped catch-up; animation callbacks and GPU performance are not language metrics.
- Race: one worker, identical input and fixed ticks per trial, pilots and warm-up, at least six trials with rotated order (eight trials each for all eight engines). Each trial instantiates and warms a fresh engine before resetting, keeping at most one full-sized engine resident. We report median per-tick time + interquartile range. Engine calls are inside timing, loading/instantiation/warm-up/reset/oracle outside. Near-ties (within 5% of the leading median or overlapping leading IQR) are practical ties; median batch shorter than 5 ms or IQR spread >50% of median flags that implementation as variable, and noisy leading results are inconclusive. The 48-second worker budget/50-second supervisory timeout includes preparation; incomplete work isn't ranked. Workers are terminated on cancellation or hidden-tab interruption.
- Build size excludes shared harness, map and renderer; raw and gzip-compressed build artifacts, not transfer timing; the local Go host adapter is reported separately. No device ID or telemetry. Challenge links include population and benchmark version only.

## Roadmap: browser demo first, separate technical post later

- The interactive experiment remains entirely browser-local, using TypeScript-to-JavaScript and seven WebAssembly builds. Keep the interface concise: a short accuracy/variance note near the title, a compact collapsed explanation and links to this full methodology. No live backend, remote submissions, server-based rankings or comparison against native results. The browser's raw JSON export remains available for reproduction and debugging, not for combining with native measurements.
- After the demo is polished and approved, build a separate offline command-line benchmark harness on a controlled machine for the technical blog post. Reuse the canonical seeded workload and exact output/parity contract. Compile Rust, Blood, C, C++, Zig and Go to native code where supported; run TypeScript's emitted JS under pinned Node.js, and AssemblyScript as WASM under a pinned standalone runtime (or omit transparently if the chosen environment cannot support it). Do not label those latter two native binaries.
- Record machine/OS/CPU, core affinity, power/frequency settings and background load, toolchain versions and optimisation flags, seed, workload sizes (10k, 100k, 500k, 1M), repeated rotated trials, warm-up, identical initial state, median and spread, raw samples, parity reports and exact commit. Time computation only, not startup, rendering or network. Publish reproducible commands and limitations; no universal language-speed claim.
- The blog reports the independently measured offline results and links to the fun browser demo. No browser-vs-native comparison table, combined ranking, server result overlay or ongoing backend hosting. Do not start the offline study until after the experiment is ready. Record any tooling/AI assistance prospectively; do not infer productivity rankings or fabricate missing logs.

Expected checks before promotion: mobile and desktop, both themes, keyboard and reduced motion, cancellation/timeout, successful race and copied result, noindex/no navigation entry, no network beyond the served site. Test on a real phone and get Avi's approval before listing. Version 2 changes the build set and methodology; do not combine v1 and v2 timing samples.
