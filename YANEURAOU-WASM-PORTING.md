# YaneuraOu WebAssembly integration

## Current engine and NNUE migration

The currently checked-in browser binary was originally built as the official
YaneuraOu MATERIAL target. MATERIAL is material-only evaluation and is not
representative of normal tournament engine strength.

The next build target is the official **NNUE HalfKP** edition from the same
pinned upstream source. The upstream build script's `halfkp` package embeds
the Suisho5 2021-11-23 HalfKP network from:

`https://github.com/mizar/YaneuraOu/releases/download/resource/suisho5_20211123.halfkp.nnue.cpp.gz`

The manual/automatic workflow `.github/workflows/engine-wasm.yml` now:
- builds `node tools/build/wasm_build.js halfkp` with Emscripten;
- runs the upstream real-USI and pthread smoke test;
- installs the generated NNUE JS, worker and WASM files into the existing
  browser engine directory;
- runs the app test suite, production build and Playwright browser test against
  the actual NNUE engine;
- commits generated engine assets only after those checks pass.

The workflow runs manually or when its own build configuration, NNUE adapter,
bootstrap, or this document changes on `main`. A successful workflow will
replace the MATERIAL runtime assets and push the generated binary files.

## Browser adapter

The engine bridge is implemented as two Worker layers:

1. `engine.worker.ts` loads the profile adapter.
2. `adapter.js` starts `bootstrap.js` as a classic Worker.
3. The classic Worker loads the generated Emscripten module and pthread worker,
   fetches the matching WASM binary, and forwards real USI stdout.

The adapter does not fabricate USI protocol responses. It waits for the real
engine to emit `usiok`, `readyok`, and `bestmove`.

The NNUE browser profile requires:
- WebAssembly SIMD;
- SharedArrayBuffer;
- `crossOriginIsolated === true`, enabled by the configured COOP/COEP headers.

Baseline and SIMD single-thread builds have not yet been produced. Browsers
without the threaded requirements will continue to show an explicit
unsupported/missing-profile error rather than trying an incompatible binary.

## Strength settings

The NNUE build advertises Stockfish-compatible `UCI_LimitStrength`,
`UCI_Elo`, and `Skill Level` controls. SHOGILAB2 maps its displayed levels
to these controls as approximate difficulty settings. The Elo numbers are
not certified shogi-dan ratings; actual playing strength must be calibrated
with match testing before claiming a dan equivalence.

## Provenance and license

The upstream source is pinned to commit
`96f9f52195f579e352defbc207e35082fc13f718` in
`https://github.com/yaneurao/YaneuraOu`. The build uses
`emscripten/emsdk:3.1.43`. YaneuraOu is GPL-3.0; the generated asset folder
includes the upstream license and corresponding-source reference.

## Verification still required

- NNUE compilation, upstream smoke test and Playwright browser test must pass.
- Verify actual deployment through Vercel and test the deployed origin.
- Test desktop Safari/Chrome and iPad/iOS Safari.
- Calibrate the displayed rank levels with shogi match results rather than
  assuming Stockfish-compatible Elo values equal shogi ranks.
