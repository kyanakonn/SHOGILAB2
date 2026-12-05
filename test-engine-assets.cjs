const assert = require('node:assert/strict');
const { selectEngineAssets } = require('../.tmp/engine-assets/engineAssets.js');

assert.equal(selectEngineAssets('unsupported'), null);
for (const profile of ['wasm-baseline-single', 'wasm-simd-single', 'wasm-simd-threads']) {
  const selected = selectEngineAssets(profile);
  assert.equal(selected.profile, profile);
  assert.ok(selected.adapterUrl.endsWith(`/${profile}/adapter.js`));
}
assert.notEqual(
  selectEngineAssets('wasm-simd-single').adapterUrl,
  selectEngineAssets('wasm-simd-threads').adapterUrl,
  'threaded and single-threaded builds must never share an adapter path',
);
console.log('Engine asset selection tests passed.');
