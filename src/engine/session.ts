/** Small, deterministic USI search-state helpers shared by the worker and tests. */
export type EngineSessionState = 'idle' | 'loading' | 'usi' | 'ready' | 'searching' | 'error';

/** While a search is active, only `stop` may be sent. */
export function canSendUsiCommand(state: EngineSessionState, command: string): boolean {
  if (state === 'ready') return true;
  return state === 'searching' && command.trim() === 'stop';
}

/** A stop request does not mean the search has ended; wait for the engine's bestmove. */
export function stateAfterUsiCommand(state: EngineSessionState, command: string): EngineSessionState {
  const normalized = command.trim();
  if (normalized.startsWith('go ')) return 'searching';
  if (normalized === 'stop') return state;
  return state;
}

export function stateAfterBestMove(): EngineSessionState {
  return 'ready';
}
