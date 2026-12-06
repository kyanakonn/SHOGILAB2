const fs = require('node:fs');
fs.mkdirSync('.tmp/options', { recursive: true });
fs.writeFileSync('.tmp/options/package.json', JSON.stringify({ type: 'commonjs' }));
const assert = require('node:assert/strict');
const { parseUsiOption, buildProfileCommands } = require('../.tmp/options/options.js');
const hash = parseUsiOption('option name Hash type spin default 16 min 1 max 33554432');
assert.deepEqual(hash, { name: 'Hash', type: 'spin', default: '16', min: 1, max: 33554432, vars: [] });
const threads = parseUsiOption('option name Threads type spin default 1 min 1 max 8');
const style = parseUsiOption('option name USI_Style type combo default おまかせ var おまかせ var 居飛車 var 振り飛車');
assert.equal(style.name, 'USI_Style');
assert.deepEqual(style.vars, ['おまかせ', '居飛車', '振り飛車']);
const limit = parseUsiOption('option name UCI_LimitStrength type check default false');
const elo = parseUsiOption('option name UCI_Elo type spin default 1500 min 1320 max 3190');
const skill = parseUsiOption('option name Skill Level type spin default 20 min 0 max 20');
const castle = parseUsiOption('option name USI_Castle type combo default おまかせ var おまかせ var 美濃囲い');
const multiPv = parseUsiOption('option name MultiPV type spin default 1 min 1 max 8');
const result = buildProfileCommands([limit, elo, skill, hash, threads, style, castle, multiPv], { level: '初段', style: '振り飛車', castle: '美濃囲い' });
assert.deepEqual(result.commands, [
  'setoption name UCI_LimitStrength value true',
  'setoption name UCI_Elo value 1950',
  'setoption name Skill Level value 8',
  'setoption name Hash value 64',
  'setoption name Threads value 2',
  'setoption name USI_Style value 振り飛車',
  'setoption name USI_Castle value 美濃囲い',
  'setoption name MultiPV value 4',
]);
assert.equal(result.unsupported.length, 0);
const lowThread = buildProfileCommands([threads], { level: 'おまかせ', style: 'おまかせ', castle: 'おまかせ' }, 1);
assert.deepEqual(lowThread.commands, ['setoption name Threads value 1']);
const absent = buildProfileCommands([], { level: '三段', style: '矢倉', castle: '穴熊' });
assert.equal(absent.commands.length, 0);
assert.equal(absent.unsupported.length, 3);
const fallback = buildProfileCommands([multiPv, skill], { level: '四段', style: '四間飛車', castle: '美濃囲い' });
assert.deepEqual(fallback.commands, ['setoption name Skill Level value 14', 'setoption name MultiPV value 4']);
assert.deepEqual(fallback.applied, ['棋力調整 四段（Skill Level 14）', '設定した戦法・囲いへの進行を候補比較']);
assert.equal(fallback.unsupported.length, 0);
const oneLine = buildProfileCommands([parseUsiOption('option name MultiPV type spin default 1 min 1 max 1'), skill], { level: '四段', style: '四間飛車', castle: '美濃囲い' });
assert.deepEqual(oneLine.commands, ['setoption name Skill Level value 14', 'setoption name MultiPV value 1']);
assert.deepEqual(oneLine.unsupported, ['戦法 四間飛車', '囲い 美濃囲い']);
const nineDan = buildProfileCommands([limit, elo, skill], { level: '九段', style: 'おまかせ', castle: 'おまかせ' });
assert.deepEqual(nineDan.commands, ['setoption name UCI_LimitStrength value true', 'setoption name UCI_Elo value 3150', 'setoption name Skill Level value 20']);
console.log('USI option parsing and NNUE strength profile mapping tests passed');
