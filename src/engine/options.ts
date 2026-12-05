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
const levelElo: Record<string, number> = {
  '初心者': 600, '10級': 900, '5級': 1200, '1級': 1500,
  '初段': 1800, '二段': 2000, '三段': 2200, '四段': 2400,
  '五段': 2600, '六段': 2800, '七段': 3000, '八段': 3200, '九段': 3400,
};
const findOption = (options: UsiOption[], names: string[], type: UsiOptionType) =>
  options.find(option => names.some(name => option.name.toLowerCase() === name.toLowerCase()) && option.type === type);
const setOption = (option: UsiOption, value: string) => `setoption name ${option.name} value ${value}`;

/** Only maps settings to options explicitly advertised by the connected engine. */
export function buildProfileCommands(options: UsiOption[], profile: EngineProfile): ProfileCommandResult {
  const commands: string[] = [];
  const applied: string[] = [];
  const unsupported: string[] = [];
  const elo = levelElo[profile.level];
  const limit = findOption(options, ['USI_LimitStrength'], 'check');
  const eloOption = findOption(options, ['USI_Elo'], 'spin');
  if (profile.level !== 'おまかせ' && elo !== undefined && eloOption) {
    const value = Math.max(eloOption.min ?? elo, Math.min(eloOption.max ?? elo, elo));
    if (limit) commands.push(setOption(limit, 'true'));
    commands.push(setOption(eloOption, String(value)));
    applied.push(`棋力 ${profile.level}`);
  } else if (profile.level === 'おまかせ' && limit) commands.push(setOption(limit, 'false'));

  const multiPvOption = findOption(options, ['MultiPV'], 'spin');
  const canCompareCandidates = !!multiPvOption && (multiPvOption.max ?? 3) >= 2;
  let needsCandidateComparison = false;
  if (profile.style !== 'おまかせ') {
    const styleOption = findOption(options, ['USI_Style'], 'combo');
    if (styleOption?.vars.includes(profile.style)) {
      commands.push(setOption(styleOption, profile.style)); applied.push(`戦法 ${profile.style}`);
    } else if (canCompareCandidates) { needsCandidateComparison = true; applied.push(`戦法 ${profile.style}（候補比較）`); }
    else unsupported.push(`戦法 ${profile.style}`);
  }
  if (profile.castle !== 'おまかせ') {
    const castleOption = findOption(options, ['USI_Castle'], 'combo');
    if (castleOption?.vars.includes(profile.castle)) {
      commands.push(setOption(castleOption, profile.castle)); applied.push(`囲い ${profile.castle}`);
    } else if (canCompareCandidates) { needsCandidateComparison = true; applied.push(`囲い ${profile.castle}（候補比較）`); }
    else unsupported.push(`囲い ${profile.castle}`);
  }
  if (multiPvOption) {
    const requested = needsCandidateComparison ? 3 : 1;
    const value = Math.max(multiPvOption.min ?? requested, Math.min(multiPvOption.max ?? requested, requested));
    commands.push(setOption(multiPvOption, String(value)));
  }
  return { commands, applied, unsupported };
}
