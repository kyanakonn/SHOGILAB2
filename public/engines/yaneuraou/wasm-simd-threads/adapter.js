// SHOGILAB2 adapter for the official YaneuraOu MATERIAL Emscripten build.
// The engine itself runs in a classic Worker so Emscripten can use importScripts
// for its pthread workers. USI output is forwarded verbatim from the real engine.
const scope = self;

scope.SHOGILAB2_USI = {
  create() {
    const worker = new Worker(new URL('./bootstrap.js', import.meta.url), {
      type: 'classic',
      name: 'shogilab2-yaneuraou-material',
    });

    let output = () => {};
    let onError = () => {};
    let settled = false;
    let startupTimer;

    const ready = new Promise((resolve, reject) => {
      const fail = (message) => {
        if (settled) {
          onError(message);
          worker.terminate();
          return;
        }
        settled = true;
        clearTimeout(startupTimer);
        worker.terminate();
        reject(new Error(message));
      };

      startupTimer = setTimeout(() => {
        fail('YaneuraOu WASMの初期化がタイムアウトしました。');
      }, 30000);

      worker.onmessage = (event) => {
        const message = event.data;
        if (message?.type === 'ready') {
          if (settled) return;
          settled = true;
          clearTimeout(startupTimer);
          resolve();
        } else if (message?.type === 'line' && typeof message.line === 'string') {
          output(message.line);
        } else if (message?.type === 'error') {
          fail(message.message || 'YaneuraOu Workerの起動に失敗しました。');
        }
      };

      worker.onerror = (event) => {
        fail(event.message || 'YaneuraOu Workerでエラーが発生しました。');
      };

      worker.postMessage({ type: 'init' });
    });

    return ready.then(() => ({
      writeLine(line) {
        worker.postMessage({ type: 'command', line });
      },
      setOutput(callback) {
        output = callback;
      },
      setError(callback) {
        onError = callback;
      },
      close() {
        clearTimeout(startupTimer);
        worker.terminate();
      },
    }));
  },
};
