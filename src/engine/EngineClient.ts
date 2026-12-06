import type { UsiInfo, UsiBestMove } from './usi';
import { buildProfileCommands, type EngineProfile, type UsiOption } from './options';

type EngineStatus = '未接続' | '読み込み中' | '初期化中' | '接続済み' | '解析中' | 'エラー';
type Listener = (event: { type: 'status'; status: EngineStatus; message?: string } | { type: 'info'; info: UsiInfo } | { type: 'bestmove'; bestmove: UsiBestMove | null; raw: string } | { type: 'options'; options: UsiOption[] } | { type: 'log'; line: string }) => void;

export class EngineClient {
  private worker: Worker;
  private listeners = new Set<Listener>();
  private statusValue: EngineStatus = '未接続';
  private optionsValue: UsiOption[] = [];
  private lastProfileKey = ''; 
  constructor() {
    this.worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }) => {
      if (data.type === 'STATUS') {
        this.statusValue = data.status as EngineStatus;
        this.emit({ type: 'status', status: this.statusValue, message: data.message });
      } else if (data.type === 'OPTIONS') { this.optionsValue = data.options as UsiOption[]; this.emit({ type: 'options', options: this.optionsValue }); }
      else if (data.type === 'INFO') this.emit({ type: 'info', info: data.info });
      else if (data.type === 'BESTMOVE') this.emit({ type: 'bestmove', bestmove: data.bestmove, raw: data.raw });
      else if (data.type === 'LOG') this.emit({ type: 'log', line: data.line });
    };
    this.worker.onerror = (event) => {
      this.statusValue = 'エラー';
      this.emit({ type: 'status', status: 'エラー', message: event.message || '解析ワーカーで予期しないエラーが発生しました。' });
    };
    this.worker.onmessageerror = () => {
      this.statusValue = 'エラー';
      this.emit({ type: 'status', status: 'エラー', message: '解析ワーカーからのメッセージを読み取れませんでした。' });
    };
  }
  private emit(event: Parameters<Listener>[0]) { this.listeners.forEach(listener => listener(event)); }
  subscribe(listener: Listener) { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  get status() { return this.statusValue; }
  get options() { return this.optionsValue; }
  configureProfile(profile: EngineProfile, threadLimit = 2) {
    const key = JSON.stringify(profile);
    const result = buildProfileCommands(this.optionsValue, profile, threadLimit);
    if (key === this.lastProfileKey) return { applied: result.applied, unsupported: result.unsupported, changed: false };
    this.lastProfileKey = key;
    if (result.commands.length && this.statusValue === '接続済み') this.worker.postMessage({ type: 'CONFIGURE', commands: result.commands });
    return { applied: result.applied, unsupported: result.unsupported, changed: result.commands.length > 0 };
  }
  connect() { this.optionsValue = []; this.lastProfileKey = ''; this.worker.postMessage({ type: 'CONNECT' }); }
  command(command: string) { this.worker.postMessage({ type: 'COMMAND', command }); }
  analyze(sfen: string, milliseconds = 1200) {
    if (this.statusValue !== '接続済み') return;
    this.command(`position sfen ${sfen}`);
    this.command(`go movetime ${Math.max(1, Math.min(milliseconds, 15000))}`);
  }
  stop() { this.command('stop'); }
  disconnect() { this.lastProfileKey = ''; this.optionsValue = []; this.worker.postMessage({ type: 'DISCONNECT' }); }
  terminate() { this.worker.terminate(); this.listeners.clear(); }
}
