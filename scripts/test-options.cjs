const fs = require('node:fs');
fs.mkdirSync('.tmp/options', { recursive: true });
fs.writeFileSync('.tmp/options/package.json', JSON.stringify({ type: 'commonjs' }));
const assert = require('node:assert/strict');
const { parseUsiOption, buildProfileCommands } = require('../.tmp/options/options.js');
const hash = parseUsiOption('option name USI_Hash type spin default 16 min 1 max 33554432');
assert.deepEqual(hash, { name: 'USI_Hash', type: 'spin', default: '16', min: 1, max: 33554432, vars: [] });
const style = parseUsiOption('option name USI_Style type combo default おまかせ var おまかせ var 居飛車 var 振り飛車');
assert.equal(style.name, 'USI_Style');
assert.deepEqual(style.vars, ['おまかせ', '居飛車', '振り飛車']);
const limit = parseUsiOption('option name USI_LimitStrength type check default false');
const elo = parseUsiOption('option name USI_Elo type spin default 1500 min 100 max 4000');
const castle = parseUsiOption('option name USI_Castle type combo default おまかせ var おまかせ var 美濃囲い');
const result = buildProfileCommands([limit, elo, style, castle], { level: '初段', style: '振り飛車', castle: '美濃囲い' });
assert.deepEqual(result.commands, [
  'setoption name USI_LimitStrength value true',
  'setoption name USI_Elo value 1800',
  'setoption name USI_Style value 振り飛車',
  'setoption name USI_Castle value 美濃囲い',
]);
assert.equal(result.unsupported.length, 0);
const absent = buildProfileCommands([], { level: '三段', style: '矢倉', castle: '穴熊' });
assert.equal(absent.commands.length, 0);
assert.equal(absent.unsupported.length, 2);
const nineDan = buildProfileCommands([limit, elo], { level: '九段', style: 'おまかせ', castle: 'おまかせ' });
assert.deepEqual(nineDan.commands, ['setoption name USI_LimitStrength value true', 'setoption name USI_Elo value 3400']);
console.log('USI option parsing and profile mapping tests passed');
