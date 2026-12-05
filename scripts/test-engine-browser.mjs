import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

function serveFile(pathname, response) {
  let path = resolve(root, `.${pathname}`);
  if (path !== root && !path.startsWith(root + sep)) {
    response.writeHead(403).end('Forbidden');
    return;
  }
  if (!existsSync(path) || !statSync(path).isFile()) path = resolve(root, 'index.html');
  if (!existsSync(path)) {
    response.writeHead(404).end('Not found');
    return;
  }
  response.writeHead(200, {
    'Content-Type': mime[extname(path)] || 'application/octet-stream',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Cache-Control': 'no-store',
  });
  createReadStream(path).pipe(response);
}

const server = createServer((request, response) => {
  const pathname = new URL(request.url || '/', 'http://127.0.0.1').pathname;
  serveFile(decodeURIComponent(pathname), response);
});
let browser;
try {
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 1365, height: 1000 } });
  const pageErrors = [];
  const failedRequests = [];
  const loadedEngineAssets = new Set();
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('requestfailed', request => {\n    if (request.url().includes('/engines/yaneuraou/wasm-simd-threads/')) {\n      failedRequests.push({ url: request.url(), error: request.failure()?.errorText });\n    }\n  });
  page.on('response', response => {
    const url = response.url();
    if (url.includes('/engines/yaneuraou/wasm-simd-threads/')) {
      if (!response.ok()) failedRequests.push({ url, error: `HTTP ${response.status()}` });
      else if (url.endsWith('.wasm') || url.endsWith('.worker.js') || url.endsWith('/adapter.js') || url.endsWith('/bootstrap.js')) {
        loadedEngineAssets.add(url.split('/').pop());
      }
    }
  });

  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  const isolation = await page.evaluate(() => ({
    crossOriginIsolated: globalThis.crossOriginIsolated,
    sharedArrayBuffer: typeof SharedArrayBuffer !== 'undefined',
    wasm: typeof WebAssembly !== 'undefined',
  }));
  if (!isolation.crossOriginIsolated || !isolation.sharedArrayBuffer || !isolation.wasm) {
    throw new Error(`Cross-origin isolation / SharedArrayBuffer unavailable: ${JSON.stringify(isolation)}`);
  }

  const connect = page.getByRole('button', { name: 'エンジンに接続' });
  await connect.click();
  await page.locator('.engine-card .pill-on').waitFor({ state: 'visible', timeout: 60000 });
  await page.waitForFunction(
    () => [...document.querySelectorAll('.empty-insight strong')].some(node => node.textContent?.startsWith('推奨手：')),
    null, { timeout: 60000 },
  );

  const firstMove = await page.locator('.empty-insight strong').first().textContent();
  const firstAssets = [...loadedEngineAssets];
  for (const required of ['adapter.js', 'bootstrap.js', 'yaneuraou.material.wasm', 'yaneuraou.material.worker.js']) {
    if (!firstAssets.includes(required)) throw new Error(`Engine asset was not observed loading: ${required}`);
  }
  if (failedRequests.length) throw new Error(`Failed browser requests: ${JSON.stringify(failedRequests)}`);
  if (pageErrors.length) throw new Error(`Browser runtime errors: ${pageErrors.join(' | ')}`);

  await page.getByRole('button', { name: '切断' }).click();
  await page.locator('.engine-card .pill-off').waitFor({ state: 'visible', timeout: 10000 });
  await connect.click();
  await page.locator('.engine-card .pill-on').waitFor({ state: 'visible', timeout: 60000 });
  await page.waitForFunction(
    () => [...document.querySelectorAll('.empty-insight strong')].some(node => node.textContent?.startsWith('推奨手：')),
    null, { timeout: 60000 },
  );

  console.log(JSON.stringify({
    result: 'PASS', isolation, firstMove, engineAssets: firstAssets,
    reconnect: 'PASS', pageErrors, failedRequests,
  }, null, 2));
} finally {
  if (browser) await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
