# YaneuraOu engine asset location

No engine binary is bundled in this version. The application intentionally reports an error instead of claiming a connection when the engine is absent.

To integrate a verified engine build, place its adapter at the profile-specific `adapter.js` path listed below. The adapter must be an ES module that registers `self.SHOGILAB2_USI` in the worker global and implements this contract:

```ts
self.SHOGILAB2_USI = {
  async create() {
    return {
      writeLine(line: string): void,
      setOutput(callback: (line: string) => void): void,
      close?(): void
    };
  }
};
```

`writeLine` must send a complete USI command to the engine's stdin. `setOutput` must deliver complete stdout lines in order. The adapter must not emit `usiok` or `readyok` itself; those must come from the actual engine process.

Before adding an engine build, verify its source, exact version, GPL-3.0 obligations, evaluation-file redistribution terms, WASM SIMD/thread requirements, and iPad Safari compatibility. The historical `@mizarjp/yaneuraou.k-p@7.6.3-alpha.0` package is not automatically selected: its published metadata is old and its WASM lineage documents SIMD and COOP/COEP browser requirements, without confirming Safari support.


## USI option handling (v0.6.0)

The application reads the engine's own `option` declarations during `usi`. It only sends profile values when matching options are advertised:

- `USI_LimitStrength` (`check`) and `USI_Elo` (`spin`) for approximate strength selection. The displayed rank-to-Elo mapping is a SHOGILAB2 estimate, not an official rating conversion.
- `USI_Style` (`combo`) for a strategy only when the exact selected Japanese label appears in the engine's `var` list.
- `USI_Castle` (`combo`) for a castle only when the exact selected Japanese label appears in the engine's `var` list.

`USI_Style` and `USI_Castle` are optional engine-specific extensions, not assumed standard USI options. Unsupported settings are reported instead of being sent under guessed option names. After changing options, SHOGILAB2 sends `isready` and waits for the real engine's `readyok` before starting analysis.


## WASM build profile selection

SHOGILAB2 v0.10.0 reports which build profile a future adapter should use:

- `wasm-baseline-single`: no SIMD support; requires a baseline WASM build.
- `wasm-simd-single`: SIMD is available but shared-memory threading is not; requires a SIMD single-thread build.
- `wasm-simd-threads`: SIMD and cross-origin-isolated shared memory are available; requires a separate pthread-enabled build.

Do not assume a pthread-enabled build can fall back to single-threaded execution. Emscripten documents separate threaded and non-threaded builds. The displayed thread count is only a conservative starting point, not a performance guarantee. `navigator.deviceMemory` is a coarse estimate and may not be exposed by the browser.


## v0.11.0 profile-specific adapter paths

The Worker now detects the runtime profile itself and imports exactly one of these paths:

- `wasm-baseline-single/adapter.js` — baseline WebAssembly, single thread
- `wasm-simd-single/adapter.js` — SIMD WebAssembly, single thread
- `wasm-simd-threads/adapter.js` — SIMD + pthread build

Each adapter must load the matching JS/WASM/evaluation assets from its own directory. Do not point multiple profiles at one threaded binary or silently fall back after a failed module instantiation. If no matching adapter exists, SHOGILAB2 reports the selected missing path. `unsupported` is rejected before import.

The selected profile is emitted as an `ENGINE_PROFILE` Worker event for diagnostics. The actual engine artifacts are still not included in this repository.
