/// <reference lib="webworker" />
import { parseUsiInfo, parseUsiBestMove } from './usi';
import { parseUsiOption, type UsiOption } from './options';
import { canSendUsiCommand, stateAfterBestMove, stateAfterUsiCommand } from './session';
import { withTimeout } from './asyncGuard';
import { detectEngineCapabilities } from './capabilities';
import { getEngineRuntimeAdvice } from './runtimeProfile';
import { selectEngineAssets } from './engineAssets';

type ToWorker = { type: 'CONNECT' } | { type: 'COMMAND'; command: string } | { type: 'CONFIGURE'; commands: string[] } | { type: 'DISCONNECT' };
type EngineBridge = { writeLine: (line: string) => void; setOutput: (callback: (line: string) => void) => void; setError?: (callback: (message: string) => void) => void; close?: () => void };
type WorkerScope = { postMessage: (message: unknown) => void; onmessage: ((event: MessageEvent<ToWorker>) => void) | null; SHOGILAB2_USI?: { create: () => Promise<EngineBridge> | EngineBridge } };
const scope = self as unknown as WorkerScope;
let bridge: EngineBridge | null = null;
let state: 'idle' | 'loading' | 'usi' | 'ready' | 'searching' | 'error' = 'idle';
let readyTimer: ReturnType<typeof setTimeout> | undefined;
let connectionToken = 0;
let discoveredOptions: UsiOption[] = [];
let stopRequested = false;
let waitingForUsiOk = false;
let waitingForReadyOk = false;

function fail(message: string) {
  connectionToken++;
  clearTimeout(readyTimer);
  readyTimer = undefined;
  waitingForUsiOk = false;
  waitingForReadyOk = false;
  try { bridge?.close?.(); } catch { /* failure cleanup is best effort */ }
  bridge = null;
  state = 'error';
  status('エラー', message);
}

function status(value: string, message?: string) { scope.postMessage({ type: 'STATUS', status: value, message }); }
function send(line: string) { bridge?.writeLine(line); }
function handleLine(raw: string) {
  const line = raw.trim();
  if (!line) return;
  if (line.startsWith('option ')) {
    const option = parseUsiOption(line);
    if (option && !discoveredOptions.some(item => item.name.toLowerCase() === option.name.toLowerCase())) discoveredOptions.push(option);
    return;
  }
  if (line === 'usiok') {
    if (!waitingForUsiOk || state === 'error') return;
    waitingForUsiOk = false;
    clearTimeout(readyTimer);
    readyTimer = undefined;
    scope.postMessage({ type: 'OPTIONS', options: discoveredOptions });
    state = 'usi';
    waitingForReadyOk = true;
    send('isready');
    status('初期化中');
    readyTimer = setTimeout(() => { if (waitingForReadyOk) fail('エンジンの準備がタイムアウトしました。'); }, 15000);
    return;
  }
  if (line === 'readyok') {
    if (!waitingForReadyOk || state === 'error') return;
    clearTimeout(readyTimer);
    readyTimer = undefined;
    waitingForReadyOk = false;
    state = 'ready';
    status('接続済み');
    scope.postMessage({ type: 'READY' });
    return;
  }
  const info = parseUsiInfo(line);
  if (info) { scope.postMessage({ type: 'INFO', info }); return; }
  if (line.startsWith('bestmove')) {
    if (state !== 'searching') return;
    state = stateAfterBestMove();
    stopRequested = false;
    scope.postMessage({ type: 'BESTMOVE', bestmove: parseUsiBestMove(line), raw: line });
    status('接続済み'); return;
  }
  scope.postMessage({ type: 'LOG', line });
}

scope.onmessage = async (event: MessageEvent<ToWorker>) => {
  const message = event.data;
  if (message.type === 'CONNECT') {
    if (state === 'loading' || state === 'ready' || state === 'usi' || state === 'searching') return;
    const token = ++connectionToken;
    state = 'loading'; status('読み込み中');
    try {
      // Engine adapter is intentionally a separate, replaceable asset. It must expose
      // SHOGILAB2_USI.create() and bridge.writeLine()/setOutput(). No fake engine is used.
      const capabilities = detectEngineCapabilities();
      const advice = getEngineRuntimeAdvice(capabilities, capabilities.hardwareConcurrency, capabilities.deviceMemoryGB);
      const assets = selectEngineAssets(advice.profile);
      if (!assets) throw new Error('このブラウザでは利用可能なWASMエンジン構成を選択できません。');
      if (assets.profile !== 'wasm-simd-threads') {
        throw new Error('現在組み込まれているYaneuraOuはSIMD・マルチスレッド専用です。共有メモリとクロスオリジン分離に対応した環境が必要です。');
      }
      scope.postMessage({ type: 'ENGINE_PROFILE', profile: assets.profile, adapterUrl: assets.adapterUrl, threads: advice.threads });
      await withTimeout(
        import(/* @vite-ignore */ assets.adapterUrl),
        15000,
        `エンジンアダプターの読み込みがタイムアウトしました。(${assets.profile})`
      );
      if (token !== connectionToken) return;
      const factory = scope.SHOGILAB2_USI;
      if (!factory?.create) throw new Error(`対応するエンジンアダプターがありません。${assets.adapterUrl} を配置してください。`);
      const createdBridge = await withTimeout(
        Promise.resolve(factory.create()),
        15000,
        'エンジンの起動がタイムアウトしました。'
      );
      if (token !== connectionToken) { createdBridge.close?.(); return; }
      bridge = createdBridge;
      bridge.setOutput(handleLine);
      bridge.setError?.(message => fail(message));
      state = 'usi';
      waitingForUsiOk = true;
      send('usi');
      readyTimer = setTimeout(() => { if (waitingForUsiOk) fail('USI初期化がタイムアウトしました。'); }, 15000);
    } catch (error) {
      if (token !== connectionToken) return;
      fail(error instanceof Error ? error.message : String(error));
    }
  } else if (message.type === 'CONFIGURE') {
    if (!bridge || state !== 'ready') return;
    if (!message.commands.length) return;
    state = 'usi';
    waitingForUsiOk = false;
    waitingForReadyOk = true;
    status('初期化中', 'エンジン設定を反映しています。');
    try {
      for (const command of message.commands) send(command);
      send('isready');
    } catch (error) {
      fail(error instanceof Error ? error.message : String(error));
      return;
    }
    clearTimeout(readyTimer);
    readyTimer = setTimeout(() => { if (waitingForReadyOk) fail('設定反映後の準備がタイムアウトしました。'); }, 15000);
  } else if (message.type === 'COMMAND') {
    const command = message.command.trim();
    if (!bridge || !canSendUsiCommand(state, command)) return;
    if (command === 'stop') {
      if (stopRequested) return;
      stopRequested = true;
    }
    state = stateAfterUsiCommand(state, command);
    if (command.startsWith('go ')) { stopRequested = false; status('解析中'); }
    try { send(command); } catch (error) { fail(error instanceof Error ? error.message : String(error)); }
  } else if (message.type === 'DISCONNECT') {
    connectionToken++;
    clearTimeout(readyTimer);
    try {
      // Closing the adapter is authoritative; do not send `quit` while a search may
      // still be active (USI requires waiting for bestmove after stop).
      if (state === 'searching') send('stop');
      bridge?.close?.();
    } catch { /* shutdown best effort */ }
    bridge = null;
    discoveredOptions = [];
    stopRequested = false;
    waitingForUsiOk = false;
    waitingForReadyOk = false;
    state = 'idle';
    status('未接続');
  }
};

export {};
