const fs = require('node:fs');
fs.mkdirSync('.tmp/options', { recursive: true });
fs.writeFileSync('.tmp/options/package.json', JSON.stringify({ type: 'commonjs' }));
const assert = require('node:assert/strict');
const { parseUsiOption, buildProfileCommands } = require('../.tmp/options/options.js');
const hash = parseUsiOption('option name USI_Hash type spin default 16 min 1 max 33554432');
assert.deepEqual(hash, { name: 'USI_Hash', type: 'spin', default: '16', min: 1, max: 33554432, vars: [] });
const threads = parseUsiOption('option name Threads type spin default 1 min 1 max 8');
const style = parseUsiOption('option name USI_Style type combo default おまかせ var おまかせ var 居飛車 var 振り飛車');
assert.equal(style.name, 'USI_Style');
assert.deepEqual(style.vars, ['おまかせ', '居飛車', '振り飛車']);
const limit = parseUsiOption('option name USI_LimitStrength type check default false');
const elo = parseUsiOption('option name USI_Elo type spin default 1500 min 100 max 4000');
const castle = parseUsiOption('option name USI_Castle type combo default おまかせ var おまかせ var 美濃囲い');
const multiPv = parseUsiOption('option name MultiPV type spin default 1 min 1 max 8');
const result = buildProfileCommands([limit, elo, hash, threads, style, castle, multiPv], { level: '初段', style: '振り飛車', castle: '美濃囲い' });
assert.deepEqual(result.commands, [
  'setoption name USI_LimitStrength value true',
  'setoption name USI_Elo value 2500',
  'setoption name USI_Hash value 64',
  'setoption name Threads value 4',
  'setoption name USI_Style value 振り飛車',
  'setoption name USI_Castle value 美濃囲い',
  'setoption name MultiPV value 5',
]);
assert.equal(result.unsupported.length, 0);
const absent = buildProfileCommands([], { level: '三段', style: '矢倉', castle: '穴熊' });
assert.equal(absent.commands.length, 0);
assert.equal(absent.unsupported.length, 2);
const fallback = buildProfileCommands([multiPv], { level: '四段', style: '四間飛車', castle: '美濃囲い' });
assert.deepEqual(fallback.commands, ['setoption name MultiPV value 5']);
assert.deepEqual(fallback.applied, ['設定した戦法・囲いへの進行を候補比較']);
assert.equal(fallback.unsupported.length, 0);
const oneLine = buildProfileCommands([parseUsiOption('option name MultiPV type spin default 1 min 1 max 1')], { level: '四段', style: '四間飛車', castle: '美濃囲い' });
assert.deepEqual(oneLine.commands, ['setoption name MultiPV value 1']);
assert.deepEqual(oneLine.unsupported, ['戦法 四間飛車', '囲い 美濃囲い']);
const nineDan = buildProfileCommands([limit, elo], { level: '九段', style: 'おまかせ', castle: 'おまかせ' });
assert.deepEqual(nineDan.commands, ['setoption name USI_LimitStrength value true', 'setoption name USI_Elo value 4000']);
console.log('USI option parsing and stronger profile mapping tests passed');
