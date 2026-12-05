import type { EngineRuntimeProfile } from './runtimeProfile';

export type EngineAssetSelection = {
  profile: Exclude<EngineRuntimeProfile, 'unsupported'>;
  adapterUrl: string;
  directory: string;
};

const ENGINE_ROOT = '/engines/yaneuraou';
const PROFILE_DIRECTORIES: Record<Exclude<EngineRuntimeProfile, 'unsupported'>, string> = {
  'wasm-baseline-single': 'wasm-baseline-single',
  'wasm-simd-single': 'wasm-simd-single',
  'wasm-simd-threads': 'wasm-simd-threads',
};

/** Resolve a runtime profile to its own adapter bundle. */
export function selectEngineAssets(profile: EngineRuntimeProfile): EngineAssetSelection | null {
  if (profile === 'unsupported') return null;
  const directory = `${ENGINE_ROOT}/${PROFILE_DIRECTORIES[profile]}`;
  return { profile, directory, adapterUrl: `${directory}/adapter.js` };
}
