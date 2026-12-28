# 1 Million Berliners

Unlisted static experiment: `/lab/one-million-berliners/` (noindex, no home or experiments listing entry). Merging deploys it to the direct URL just like Outrun the Sunset; it is not publicly promoted. No runtime third-party requests, dependencies, API calls or compilation.

## Design

Original schematic transport corridors inspired by Berlin, not geographic data or an actual BVG simulation. Neutrals = city/track/background; amber = commuters and active simulation; blue = selection, control and measured comparison; teal = the Spree. Light and dark CSS tokens, Lato, one column, no generated art. The displayed route samples are computed from the same original schematic and the immutable benchmark table is checked in.

## Run locally

From the repository root, initialize the theme submodule, run `hugo server`, open `/lab/one-million-berliners/`. The page itself is plain static HTML/CSS/ES modules and checked-in WASM. Alternatively serve the generated Hugo `public/` directory on localhost. No Node or Rust/Blood install is needed to serve the experiment.

Run parity tests with Node 22+:

```sh
node --test tools/one-million-berliners/test.mjs
```

These exercise actual compiled WASM (zero imports) and the emitted TypeScript/JavaScript module, not stand-ins. They check seeded prefixes, wraparound and signed interpolation, reset and many ticks, plus all position and phase values for a million commuters. The worker additionally validates every timed trial with a closed-form oracle, outside the timer.

## Optional rebuild

Pinned build tools: TypeScript 5.9.3 (tsc), Rust 1.91.1 with the wasm32-unknown-unknown target, Anomaly Blood 0.0.25 (pre-alpha), Clang and LLD 19.1.7, Node 22+, Python 3. Blood's official [release](https://github.com/anomalyco/blood/releases/tag/v0.0.25) and [FFI guide](https://github.com/anomalyco/blood/blob/v0.0.25/docs/guide/ffi.md) document the freestanding browser build. The initial Linux x86-64 Blood release archive was verified against its published SHA-256 `0c5e90877eda2a174500dbe02f37b35b0c5e771a7e60919b3eb42cb517fd7e84`. Use supported tooling on a development machine, not on visitors' devices. Set BLOOD_CC/BLOOD_WASM_LD when the compilers are not on PATH.

Run `tools/one-million-berliners/build.sh`, inspect the emitted files, verify the metadata and commit the artifacts alongside their source. Keep all cache-version query parameters aligned when updating modules; advance the benchmark VERSION when changing the contract or builds. Deployment remains build-free for the experiment.

## Benchmark contract

- Fixed synthetic routes, 256 sampled positions per closed path, each coordinate an integer 0..16384. 27 routes. Every commuter has route ID, 16-bit phase stored in u32, and speed in u32. A single tick advances each phase, interpolates coordinates using signed arithmetic shift, and writes float32 x/y values (exact integers). Inputs come from one seeded xorshift32 generator. All three execute the same algorithm with preallocated contiguous buffers, not JS objects.
- Rust and Blood export a batched slice-based step via freestanding WASM; the Rust host allocation starts at the aligned heap base while Blood uses its own allocator. Typed views of the WASM memory are used directly, refreshed if necessary. Neither calls a host library. The JS version uses typed arrays. Release optimisations and SIMD128 are enabled for the two WASM targets; this compares specific implementations and runtimes, not native language speed.
- Live: one common WebGL2 renderer, all commuters drawn; per-count point opacity/size is visual only, the same for every language. No rendering in the race. Fixed simulation clock, capped catch-up; animation callbacks and GPU performance are not language metrics.
- Race: one worker, identical input and fixed ticks per trial, pilots and warm-up, six trials cycling all language orders, median per-tick time + interquartile range. Engine calls are inside timing, loading/reset/oracle outside. Near-ties (within 5% of the leading median or overlapping leading IQR) are practical ties; median batch shorter than 5 ms or IQR spread >50% of median is inconclusive. The 30-second budget includes preparation; incomplete work isn't ranked. Workers are terminated on cancellation or hidden-tab interruption.
- Build size excludes shared harness, map and renderer; raw and gzip-compressed build artifacts, not transfer timing. No device ID or telemetry. Challenge links include population and benchmark version only.

## Follow-up technical post

Before publishing a technical article, gather version-pinned controlled reference runs at 10k, 100k, 500k, 1M (if supported) with browser/OS/hardware, benchmark version, actual trial samples and seed, parity reports and bundle metadata. Use the result card’s Save raw timings (JSON) button; it exports individual samples, versions and browser context locally. Record any tooling/AI assistance, prompts where appropriate, elapsed vs active time, retries and interventions prospectively; do not infer productivity rankings from this implementation. Present this as one workload rather than a universal speed claim.

Expected checks before promotion: mobile and desktop, both themes, keyboard and reduced motion, cancellation/timeout, successful race and copied result, noindex/no navigation entry, no network beyond the served site. Test on a real phone and get Avi's approval before listing.
