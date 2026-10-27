// Dev-only bridge so a benchmark can be triggered from the terminal and run inside the real app
// (native Tauri window on the real GPU). Results land in review/perf/.
//   curl -X POST http://127.0.0.1:1420/__bench/request -d @scripts/bench-scenarios.json
import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const readBody = req => new Promise(resolve => {let data = ''; req.on('data', c => {data += c;}); req.on('end', () => resolve(data));});

export function benchBridge() {
  let pending = null;
  return {
    name: 'arcadia-bench-bridge',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__bench', async (req, res) => {
        res.setHeader('content-type', 'application/json');
        if (req.method === 'POST' && req.url === '/request') {try {pending = JSON.parse(await readBody(req) || '{}');} catch {res.statusCode = 400; res.end('{"error":"invalid json"}'); return;} res.end('{"queued":true}'); return;}
        // A request naming an app ("app": "local.arcadia.desktop") is only handed to that app's window, so another
        // Arcádia build open on the same dev server (e.g. a QA app) cannot take it.
        if (req.url.startsWith('/poll')) {
          const app = new URL(req.url, 'http://bench').searchParams.get('app');
          if (pending?.app && pending.app !== app) {res.end('null'); return;}
          res.end(JSON.stringify(pending)); pending = null; return;
        }
        if (req.method === 'POST' && req.url === '/result') {
          const body = await readBody(req); const dir = join(server.config.root, 'review', 'perf'); mkdirSync(dir, {recursive: true});
          const file = join(dir, `bench-${new Date().toISOString().replace(/[:.]/g, '-')}.json`); writeFileSync(file, body);
          writeFileSync(join(dir, 'bench-latest.json'), body); res.end(JSON.stringify({saved: file})); return;
        }
        res.statusCode = 404; res.end('{}');
      });
    },
  };
}
