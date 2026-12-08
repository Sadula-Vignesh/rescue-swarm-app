import { build } from 'vite';
import { readFile, writeFile } from 'node:fs/promises';
await build({ configFile: 'vite.standalone.config.ts' });
const svg = await readFile('public/favicon.svg', 'utf8');
const html = await readFile('standalone/index.html', 'utf8');
const output = html.replace(/href="(?:\.\/|\/)favicon\.svg"/g, `href="data:image/svg+xml,${encodeURIComponent(svg)}"`);
await writeFile('standalone/index.html', output);
console.log('Standalone offline demo built; scripts, styles, fonts and icon are embedded.');
