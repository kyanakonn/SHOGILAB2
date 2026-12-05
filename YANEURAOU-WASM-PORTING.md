# YaneuraOu WebAssembly integration

## Successful upstream build

The manual workflow `.github/workflows/engine-wasm.yml` builds the official
YaneuraOu MATERIAL target from upstream commit
`96f9f52195f579e352defbc207e35082fc13f718` using
`emscripten/emsdk:3.1.43`.

The successful GitHub Actions run
`47466043729` passed both:
- the official MATERIAL WebAssembly compilation; and
- the upstream `wasm_thread_smoke.js` test, which receives real `usiok`,
  `readyok`, and `bestmove` responses and changes the thread count before
  running a second search.

## Browser adapter

The generated Emscripten module exposes `addMessageListener`,
`removeMessageListener`, `postMessage`, and `terminate`. The upstream
module uses a pthread worker that loads the main generated JavaScript using
`importScripts()`. Therefore SHOGILAB2 uses two Worker layers:

1. `engine.worker.ts` (module Worker) loads the profile adapter.
2. `adapter.js` starts `bootstrap.js` as a classic Worker.
3. The classic Worker loads the generated Emscripten module and its pthread
   worker, fetches the matching WASM binary, and forwards real USI stdout.

The adapter never fabricates protocol responses. It waits for the actual
engine to emit `usiok` and `readyok` through the existing USI state machine.

## Current runtime limitation

The first integrated artifact is the SIMD + pthread profile only:
`wasm-simd-threads`. It requires:
- WebAssembly SIMD;
- SharedArrayBuffer;
- `crossOriginIsolated === true`, enabled by the configured COOP/COEP headers.

Baseline and SIMD single-thread builds have not yet been produced. Those
profiles must not be pointed at this pthread binary. Browsers that do not
meet the threaded requirements will show an explicit unsupported/missing
profile error rather than attempting an incompatible binary.

## Evaluation strength

This is the upstream MATERIAL evaluation (material-only). It verifies the
browser integration and real USI pipeline, but it is not the requested final
NNUE playing strength. NNUE weights must be selected separately after
checking their architecture, provenance, and redistribution terms.

## Browser verification

The manual WASM workflow now runs a Playwright Chromium end-to-end test against the production Vite build. It serves the app with the same COOP/COEP isolation headers as Vercel, verifies SharedArrayBuffer, loads the real adapter/bootstrap/WASM/pthread assets, waits for a legal engine recommendation, then disconnects and reconnects to verify the lifecycle. This checks the actual browser Worker pipeline rather than only the Node smoke test.

## Verification still required

- Actual deployment through Vercel and testing on the deployed origin.
- Desktop Safari/Chrome and iPad/iOS Safari.
- A compatible NNUE evaluation build for the final engine.
