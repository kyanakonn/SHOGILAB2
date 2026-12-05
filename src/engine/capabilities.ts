export type EngineCapabilities = {
  wasm: boolean;
  simd: boolean;
  worker: boolean;
  threads: boolean;
  crossOriginIsolated: boolean;
  hardwareConcurrency: number | null;
  deviceMemoryGB: number | null;
};

/** Detect browser primitives without downloading or starting an engine. */
export function detectEngineCapabilities(): EngineCapabilities {
  const wasm = typeof WebAssembly !== 'undefined' && typeof WebAssembly.validate === 'function';
  let simd = false;
  if (wasm) {
    // Minimal module whose function type returns v128. Validation fails on engines
    // without the WebAssembly SIMD proposal and does not instantiate executable code.
    const simdModule = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123]);
    try { simd = WebAssembly.validate(simdModule); } catch { simd = false; }
  }
  const crossOriginIsolated = typeof globalThis.crossOriginIsolated === 'boolean'
    ? globalThis.crossOriginIsolated
    : false;
  const sharedArrayBuffer = typeof SharedArrayBuffer !== 'undefined';
  return {
    wasm,
    simd,
    worker: typeof Worker !== 'undefined',
    threads: wasm && sharedArrayBuffer && crossOriginIsolated,
    crossOriginIsolated,
    hardwareConcurrency: typeof navigator !== 'undefined' && Number.isFinite(navigator.hardwareConcurrency)
      ? Math.max(1, Math.floor(navigator.hardwareConcurrency)) : null,
    // Chromium exposes this as a coarse estimate; Safari may omit it.
    deviceMemoryGB: typeof navigator !== 'undefined'
      && Number.isFinite((navigator as unknown as { deviceMemory?: number }).deviceMemory)
      ? (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? null : null,
  };
}
