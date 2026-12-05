# YaneuraOu WebAssembly porting status

## Decision for v0.12.0

Do not ship an engine binary yet. The official YaneuraOu build guide documents native builds using its `source/Makefile`, Clang/GCC, and CPU targets. It does not provide a supported Emscripten/WebAssembly target. Treat an Emscripten port as a source/build-system port, not as a flag-only rebuild.

The official build guide distinguishes the normal, tournament, and learning editions and describes CPU-specific native SIMD targets. The browser build must not reuse native x86/ARM CPU flags as if they were WebAssembly features.

## Required build variants

| Profile | Compiler intent | Deployment requirements |
|---|---|---|
| `wasm-baseline-single` | No WebAssembly SIMD; no pthreads | WebAssembly + Worker |
| `wasm-simd-single` | `-msimd128`; no pthreads | WebAssembly SIMD + Worker |
| `wasm-simd-threads` | `-msimd128 -pthread` at compile and link | SIMD + SharedArrayBuffer + cross-origin isolation + Worker |

The pthread build is a separate artifact. Emscripten requires `-pthread` during compilation and linking; browsers gate SharedArrayBuffer behind COOP/COEP. Do not try to turn a pthread artifact into a single-thread artifact at runtime.

## Porting checkpoints

1. Pin a YaneuraOu commit and record its license and all required evaluation-file licenses.
2. Inspect `source/Makefile`, `config.h`, SIMD headers/intrinsics, file I/O, threading, and platform-specific code.
3. Add an Emscripten-specific build target rather than changing native targets.
4. Build the baseline single-thread variant first. Keep the hash table deliberately small and configurable; do not inherit desktop defaults without measuring memory use.
5. Verify the executable starts in a Worker and emits genuine `usiok`, `readyok`, `info`, and `bestmove` lines.
6. Add SIMD only after baseline correctness. Add pthreads last, with COOP/COEP deployment verification.
7. Run identical SFEN test positions against a native reference build and WASM build; compare legal bestmove output and USI behavior.
8. Test current Safari on iPad/iOS, Safari on macOS, Chrome, and Firefox. Browser feature detection alone is not engine validation.

## Local preflight

Set `YANEURAOU_SOURCE_DIR` to a local checkout, then run:

```sh
YANEURAOU_SOURCE_DIR=/path/to/YaneuraOu npm run check:wasm-env
```

The script checks for `emcc`, `em++`, `emmake`, `make`, Node.js, and `source/Makefile`. It does not compile the engine and does not imply that the source is Emscripten-compatible.

## Current verified state

- SHOGILAB2 can select a profile-specific adapter path.
- No YaneuraOu source checkout is bundled in this project.
- No `.wasm`, generated Emscripten JavaScript, NNUE evaluation file, or production adapter is bundled.
- No actual YaneuraOu-to-WASM compile or browser engine run has been completed.
- The project environment used to prepare this release did not provide a verified Emscripten toolchain or upstream source checkout; therefore no engine build is claimed.

## References

- YaneuraOu build guide: https://github.com/yaneurao/YaneuraOu/wiki/やねうら王のビルド手順
- Emscripten SIMD: https://emscripten.org/docs/porting/simd.html
- Emscripten pthreads: https://emscripten.org/docs/porting/pthreads.html
