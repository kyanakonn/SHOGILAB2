const assert = require('node:assert/strict');
require('node:fs').writeFileSync('.tmp/async-guard/package.json', JSON.stringify({ type: 'commonjs' }));
const { withTimeout } = require('../.tmp/async-guard/asyncGuard.js');

(async () => {
  assert.equal(await withTimeout(Promise.resolve('ready'), 100, 'timeout'), 'ready');
  await assert.rejects(
    withTimeout(new Promise(() => {}), 10, 'startup timeout'),
    /startup timeout/
  );
  await assert.rejects(
    withTimeout(Promise.reject(new Error('adapter failed')), 100, 'timeout'),
    /adapter failed/
  );
  console.log('Async startup guard tests passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
