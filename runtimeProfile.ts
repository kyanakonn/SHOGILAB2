import type { EngineCapabilities } from './capabilities';

export type EngineRuntimeProfile =
  | 'unsupported'
  | 'wasm-baseline-single'
  | 'wasm-simd-single'
  | 'wasm-simd-threads';

export type EngineRuntimeAdvice = {
  profile: EngineRuntimeProfile;
  threads: number;
  title: string;
  detail: string;
  yaneuraOuSimdCandidateCompatible: boolean;
  memoryWarning: boolean;
};

/**
 * Selects a build target, not an engine binary. Threaded and single-threaded
 * Emscripten pthread builds are separate artifacts; runtime fallback cannot
 * turn one into the other.
 */
export function getEngineRuntimeAdvice(
  capabilities: EngineCapabilities,
  hardwareConcurrency: number | null = null,
  deviceMemoryGB: number | null = null,
): EngineRuntimeAdvice {
  if (!capabilities.wasm || !capabilities.worker) {
    return {
      profile: 'unsupported', threads: 0,
      title: 'この環境では実行できません',
      detail: 'WebAssemblyとWeb Workerの両方が必要です。',
      yaneuraOuSimdCandidateCompatible: false,
      memoryWarning: false,
    };
  }

  const memoryWarning = deviceMemoryGB !== null && deviceMemoryGB <= 2;
  if (capabilities.simd && capabilities.threads) {
    const cores = Number.isFinite(hardwareConcurrency) && hardwareConcurrency !== null
      ? Math.max(1, Math.floor(hardwareConcurrency)) : 2;
    const threads = Math.max(1, Math.min(4, cores - 1));
    return {
      profile: 'wasm-simd-threads', threads,
      title: 'SIMD・マルチスレッド構成を利用可能',
      detail: `専用のスレッド対応ビルドが必要です。推奨スレッド数の目安は${threads}です。`,
      yaneuraOuSimdCandidateCompatible: true,
      memoryWarning,
    };
  }
  if (capabilities.simd) {
    return {
      profile: 'wasm-simd-single', threads: 1,
      title: 'SIMD・単一スレッド構成を推奨',
      detail: '共有メモリが使えないため、単一スレッド専用ビルドを選択します。',
      yaneuraOuSimdCandidateCompatible: true,
      memoryWarning,
    };
  }
  return {
    profile: 'wasm-baseline-single', threads: 1,
    title: 'ベースラインWASM・単一スレッド構成',
    detail: 'SIMD非対応のため、SIMD命令を含まない専用ビルドが必要です。',
    yaneuraOuSimdCandidateCompatible: false,
    memoryWarning,
  };
}
