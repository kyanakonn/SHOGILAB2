// Classic Worker bootstrap required by the generated Emscripten pthread runtime.
'use strict';

let engine = null;
let initialized = false;

self.onmessage = async (event) => {
  const message = event.data;
  if (!message || typeof message !== 'object') return;

  if (message.type === 'init' && !initialized) {
    initialized = true;
    try {
      const baseUrl = new URL('.', self.location.href);
      const engineUrl = new URL('./yaneuraou.material.js', baseUrl);
      const wasmUrl = new URL('./yaneuraou.material.wasm', baseUrl);
      const wasmResponse = await fetch(wasmUrl);
      if (!wasmResponse.ok) {
        throw new Error(`WASMファイルを取得できませんでした (HTTP ${wasmResponse.status})`);
      }

      // The generated upstream file is loaded as a classic script, not imported
      // as an ES module, because Emscripten's pthread worker uses importScripts().
      importScripts(engineUrl.href);
      const factory = self.YaneuraOu_Material;
      if (typeof factory !== 'function') {
        throw new Error('生成されたYaneuraOuモジュールを確認できません。');
      }

      engine = await factory({
        wasmBinary: await wasmResponse.arrayBuffer(),
        mainScriptUrlOrBlob: engineUrl.href,
        locateFile(file) {
          return new URL(file, baseUrl).href;
        },
      });

      engine.addMessageListener((line) => {
        self.postMessage({ type: 'line', line: String(line) });
      });

      self.onmessage = (commandEvent) => {
        const command = commandEvent.data;
        if (command?.type === 'command' && typeof command.line === 'string') {
          engine?.postMessage(command.line);
        } else if (command?.type === 'close') {
          try { engine?.terminate(); } finally {
            engine = null;
            self.close();
          }
        }
      };

      self.postMessage({ type: 'ready' });
    } catch (error) {
      self.postMessage({
        type: 'error',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
};
