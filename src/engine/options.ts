export type UsiOptionType = 'check' | 'spin' | 'combo' | 'button' | 'string';
export type UsiOption = {
  name: string;
  type: UsiOptionType;
  default?: string;
  min?: number;
  max?: number;
  vars: string[];
};

/** Parse one USI `option` declaration while preserving multi-word names/values. */
export function parseUsiOption(line: string): UsiOption | null {
  const match = /^option\s+name\s+(.+?)\s+type\s+(check|spin|combo|button|string)(?:\s+(.*))?$/i.exec(line.trim());
  if (!match) return null;
  const [, name, rawType, tail = ''] = match;
  const type = rawType.toLowerCase() as UsiOptionType;
  const option: UsiOption = { name: name.trim(), type, vars: [] };
  const markers = [...tail.matchAll(/(?:^|\s)(default|min|max|var)\s+/g)];
  for (let i = 0; i < markers.length; i++) {
    const marker = markers[i];
    const key = marker[1];
    const valueStart = (marker.index ?? 0) + marker[0].length;
    const valueEnd = i + 1 < markers.length ? markers[i + 1].index ?? tail.length : tail.length;
    const value = tail.slice(valueStart, valueEnd).trim();
    if (!value) continue;
    if (key === 'default') option.default = value;
    else if (key === 'min') { const n = Number(value); if (Number.isFinite(n)) option.min = n; }
    else if (key === 'max') { const n = Number(value); if (Number.isFinite(n)) option.max = n; }
    else if (key === 'var') option.vars.push(value);
  }
  return option;
}

export type EngineProfile = { level: string; style: string; castle: string };
export type ProfileCommandResult = { commands: string[]; applied: string[]; unsupported: string[] };
// Approximate strength ladder for the engine's Stockfish-compatible UCI limiter.
const levelElo: Record<string, number> = {
  '初心者': 1350, '10級': 1500, '5級': 1650, '1級': 1800,
  '初段': 1950, '二段': 2100, '三段': 2250, '四段': 2400,
  '五段': 2550, '六段': 2700, '七段': 2850, '八段': 3000, '九段': 3150,
};
const levelSkill: Record<string, number> = {
  '初心者': 0, '10級': 2, '5級': 4, '1級': 6,
  '初段': 8, '二段': 10, '三段': 12, '四段': 14,
  '五段': 15, '六段': 16, '七段': 17, '八段': 18, '九段': 20,
};
const findOption = (options: UsiOption[], names: string[], type: UsiOptionType) =>
  options.find(option => names.some(name => option.name.toLowerCase() === name.toLowerCase()) && option.type === type);
const setOption = (option: UsiOption, value: string) => `setoption name ${option.name} value ${value}`;

/** Only maps settings to options explicitly advertised by the connected engine. */
export function buildProfileCommands(options: UsiOption[], profile: EngineProfile, threadLimit = 2): ProfileCommandResult {
  const commands: string[] = [];
  const applied: string[] = [];
  const unsupported: string[] = [];
  const elo = levelElo[profile.level];
  const limit = findOption(options, ['UCI_LimitStrength', 'USI_LimitStrength'], 'check');
  const eloOption = findOption(options, ['UCI_Elo', 'USI_Elo'], 'spin');
  const skillOption = findOption(options, ['Skill Level'], 'spin');
  if (profile.level !== 'おまかせ' && elo !== undefined) {
    if (limit && eloOption) {
      const value = Math.max(eloOption.min ?? elo, Math.min(eloOption.max ?? elo, elo));
      commands.push(setOption(limit, 'true'));
      commands.push(setOption(eloOption, String(value)));
      applied.push(`棋力調整 ${profile.level}（Elo ${value}・目安）`);
      if (skillOption) {
        const skill = levelSkill[profile.level] ?? 20;
        commands.push(setOption(skillOption, String(Math.max(skillOption.min ?? skill, Math.min(skillOption.max ?? skill, skill)))));
      }
    } else if (skillOption) {
      const skill = levelSkill[profile.level] ?? 20;
      commands.push(setOption(skillOption, String(Math.max(skillOption.min ?? skill, Math.min(skillOption.max ?? skill, skill)))));
      applied.push(`棋力調整 ${profile.level}（Skill Level ${skill}）`);
    } else {
      unsupported.push(`段位別の棋力調整（${profile.level}）`);
    }
  } else if (profile.level === 'おまかせ' && limit) {
    commands.push(setOption(limit, 'false'));
    if (skillOption) commands.push(setOption(skillOption, String(skillOption.max ?? 20)));
  }

  // Give the search a useful transposition table and use the available worker threads.
  const hash = findOption(options, ['USI_Hash', 'Hash'], 'spin');
  if (hash) {
    const value = Math.max(hash.min ?? 64, Math.min(hash.max ?? 64, 64));
    commands.push(setOption(hash, String(value)));
    applied.push(`探索メモリ ${value}MB`);
  }
  const threads = findOption(options, ['Threads'], 'spin');
  if (threads) {
    const value = Math.max(threads.min ?? 1, Math.min(threads.max ?? 4, Math.max(1, Math.floor(threadLimit))));
    commands.push(setOption(threads, String(value)));
    if (value > 1) applied.push(`探索スレッド ${value}`);
  }

  const multiPvOption = findOption(options, ['MultiPV'], 'spin');
  const canCompareCandidates = !!multiPvOption && (multiPvOption.max ?? 5) >= 2;
  const wantsStyle = profile.style !== 'おまかせ' && profile.style !== 'その他';
  const wantsCastle = profile.castle !== 'おまかせ' && profile.castle !== 'その他';
  let needsCandidateComparison = wantsStyle || wantsCastle;
  if (wantsStyle) {
    const styleOption = findOption(options, ['USI_Style'], 'combo');
    if (styleOption?.vars.includes(profile.style)) {
      commands.push(setOption(styleOption, profile.style)); applied.push(`戦法 ${profile.style}`);
    } else if (!canCompareCandidates) unsupported.push(`戦法 ${profile.style}`);
  }
  if (wantsCastle) {
    const castleOption = findOption(options, ['USI_Castle'], 'combo');
    if (castleOption?.vars.includes(profile.castle)) {
      commands.push(setOption(castleOption, profile.castle)); applied.push(`囲い ${profile.castle}`);
    } else if (!canCompareCandidates) unsupported.push(`囲い ${profile.castle}`);
  }
  if (needsCandidateComparison && canCompareCandidates) {
    const requested = Math.min(8, multiPvOption!.max ?? 8);
    const value = Math.max(multiPvOption!.min ?? 1, requested);
    commands.push(setOption(multiPvOption!, String(value)));
    applied.push('設定した戦法・囲いへの進行を候補比較');
  } else if (multiPvOption) {
    const value = Math.max(multiPvOption.min ?? 1, Math.min(multiPvOption.max ?? 1, 1));
    commands.push(setOption(multiPvOption, String(value)));
  }
  return { commands, applied, unsupported };
}
