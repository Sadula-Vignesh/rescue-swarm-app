/** One development command: Vite + same-origin API. No global tools required. */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apiPort = process.env.API_PORT || '8787';
const api = spawn(process.execPath, ['server/index.mjs'], { cwd: root, stdio: 'inherit', env: { ...process.env, PORT: apiPort } });
const web = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '0.0.0.0', ...process.argv.slice(2)], { cwd: root, stdio: 'inherit', env: { ...process.env, API_PORT: apiPort } });
let stopped = false;
function stop(code = 0) { if(stopped) return; stopped = true; api.kill(); web.kill(); process.exitCode = code; }
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop());
for (const child of [api, web]) {
  child.on('error', error => { console.error(error.message); stop(1); });
  child.on('exit', (code) => { if(!stopped) stop(code || 0); });
}
