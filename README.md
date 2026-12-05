# SHOGILAB2

将棋Webアプリケーション。React + TypeScript + Viteで構成されています。

## YaneuraOu WASM engine

SHOGILAB2 currently packages the official YaneuraOu **MATERIAL** WebAssembly build for the `wasm-simd-threads` runtime profile.

- The application starts the engine in a dedicated classic Worker. This is intentional: the generated Emscripten pthread worker uses `importScripts()`.
- The adapter forwards real engine stdout lines to the SHOGILAB2 USI client. It does not synthesize `usiok`, `readyok`, `info`, or `bestmove`.
- The threaded build requires WebAssembly SIMD, SharedArrayBuffer, and a cross-origin-isolated page. The repository's Vercel configuration supplies COOP/COEP headers.
- Devices without the required threaded runtime do not silently load this binary. A separate non-threaded build is required for those environments.
- MATERIAL evaluation is a build/connection milestone only. It evaluates material and is not the final NNUE-strength engine.

The generated engine files are populated by the manual GitHub Actions workflow **YaneuraOu WASM build** under `public/engines/yaneuraou/wasm-simd-threads/`. Build provenance and the upstream GPL-3.0 license are kept beside the files.

Upstream source: https://github.com/yaneurao/YaneuraOu/tree/96f9f52195f579e352defbc207e35082fc13f718
License: GPL-3.0. See `public/engines/yaneuraou/wasm-simd-threads/LICENSE` and `SOURCE.txt`.
