import http from 'http';
import fs from 'fs';
import { execFile } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CLI_PATH = path.resolve(__dirname, '../build/package_manager_cli');
const DIST_PATH = path.resolve(__dirname, 'dist');
const PORT = process.env.PORT || 3005;

function runCli(args) {
  return new Promise((resolve, reject) => {
    execFile(CLI_PATH, args, { cwd: path.resolve(__dirname, '..'), maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        return reject(new Error(stderr || err.message));
      }
      try {
        const parsed = JSON.parse(stdout);
        resolve(parsed);
      } catch (parseErr) {
        resolve({ raw: stdout });
      }
    });
  });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const server = http.createServer(async (req, res) => {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  try {
    // ----------------- API Endpoints -----------------
    if (pathname === '/api/catalog' && req.method === 'GET') {
      const presetsPath = path.resolve(__dirname, 'demo_presets.json');
      if (fs.existsSync(presetsPath)) {
        const raw = fs.readFileSync(presetsPath, 'utf-8');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(raw);
        return;
      }
      const data = await runCli(['--catalog']);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
      return;
    }

    if (pathname === '/api/installed' && req.method === 'GET') {
      const data = await runCli(['--installed']);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
      return;
    }

    if (pathname === '/api/full-graph' && req.method === 'GET') {
      const data = await runCli(['--full-graph']);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
      return;
    }

    if (pathname === '/api/plan' && req.method === 'GET') {
      const pkg = url.searchParams.get('pkg');
      const ver = url.searchParams.get('version');
      if (!pkg) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Missing pkg parameter' }));
        return;
      }
      const args = ver ? ['--plan', pkg, ver] : ['--plan', pkg];
      const data = await runCli(args);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
      return;
    }

    if (pathname === '/api/install' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', async () => {
        try {
          const { pkg, version } = JSON.parse(body || '{}');
          if (!pkg) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Missing pkg' }));
            return;
          }
          const args = version ? ['--install', pkg, version] : ['--install', pkg];
          const data = await runCli(args);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(data));
        } catch (e) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: e.message }));
        }
      });
      return;
    }

    if (pathname === '/api/remove-plan' && req.method === 'GET') {
      const pkg = url.searchParams.get('pkg');
      if (!pkg) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Missing pkg parameter' }));
        return;
      }
      const data = await runCli(['--plan-remove', pkg]);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
      return;
    }

    if (pathname === '/api/uninstall' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', async () => {
        try {
          const { pkg, cascade, withUnused } = JSON.parse(body || '{}');
          if (!pkg) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Missing pkg' }));
            return;
          }
          let args;
          if (cascade) {
            args = withUnused ? ['--uninstall-cascade', pkg, '--with-unused'] : ['--uninstall-cascade', pkg];
          } else {
            args = ['--uninstall', pkg];
          }
          const data = await runCli(args);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(data));
        } catch (e) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: e.message }));
        }
      });
      return;
    }

    if (pathname === '/api/uninstall-all' && req.method === 'POST') {
      const data = await runCli(['--uninstall-all']);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
      return;
    }

    if (pathname === '/api/benchmark' && req.method === 'GET') {
      const data = await runCli(['--benchmark']);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
      return;
    }

    // ----------------- Static Frontend Files -----------------
    let filePath = path.join(DIST_PATH, pathname === '/' ? 'index.html' : pathname);

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_PATH, 'index.html');
    }

    if (fs.existsSync(filePath)) {
      const ext = path.extname(filePath);
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': contentType });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message }));
  }
});

server.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(`  Package Manager Web GUI is live!`);
  console.log(`  URL: http://localhost:${PORT}`);
  console.log(`======================================================\n`);
});
