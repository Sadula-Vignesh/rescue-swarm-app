import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import http from 'node:http';
import { createAppServer, sanitizeBrief, localBrief } from '../server/index.mjs';

const fixture = { requests: [{ title: 'Hospital A', supply: 'medical', priority: 'critical', quantity: 100, delivered: 0, allocated: 100, status: 'active' }], shipments: [{ status: 'in-transit', quantity: 100, etaMinutes: 4, reroutes: 1 }], weather: { level: 'severe', condition: 'Simulated flood', rainMm: 12, windKph: 20 }, blockedRoads: 2, reroutes: 1 };

async function withServer(options, run) {
  const dir = await mkdtemp(path.join(tmpdir(), 'rescue-server-'));
  await mkdir(path.join(dir, 'assets'));
  await writeFile(path.join(dir, 'index.html'), '<!doctype html><title>Rescue test</title>');
  await writeFile(path.join(dir, 'assets', 'test.js'), 'console.log("ok")');
  const server = createAppServer({ distDir: dir, env: {}, ...options });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await run(base, server); }
  finally { await new Promise((resolve) => server.close(resolve)); await rm(dir, { recursive: true, force: true }); }
}
const post = (base, body = fixture, headers = {}) => fetch(`${base}/api/brief`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

test('local briefing and public configuration work with zero third-party calls', async () => {
  let calls = 0;
  await withServer({ fetchImpl: async () => { calls++; throw new Error('must not call'); }, env: { GEMINI_API_KEY: 'not-enabled-secret' } }, async (base) => {
    assert.deepEqual(await (await fetch(`${base}/api/health`)).json(), { ok: true, app: 'RESCUE SWARM', mode: 'simulation', version: 1 });
    const config = await (await fetch(`${base}/api/config`)).json();
    assert.equal(config.aiEnabled, false); assert.equal(JSON.stringify(config).includes('secret'), false);
    const brief = await (await post(base)).json();
    assert.equal(brief.source, 'local'); assert.match(brief.summary, /1 critical request/); assert.match(brief.summary, /2 roads closed/);
    assert.equal(calls, 0);
  });
});

test('static assets, SPA fallback, missing assets, and security headers', async () => {
  await withServer({}, async (base) => {
    const home = await fetch(base); assert.equal(home.status, 200); assert.match(await home.text(), /Rescue test/);
    assert.equal(home.headers.get('x-content-type-options'), 'nosniff'); assert.match(home.headers.get('content-security-policy'), /object-src 'none'/);
    const deep = await fetch(`${base}/operations`); assert.equal(deep.status, 200); assert.match(await deep.text(), /Rescue test/);
    const js = await fetch(`${base}/assets/test.js`); assert.match(js.headers.get('cache-control'), /immutable/); assert.match(js.headers.get('content-type'), /javascript/);
    assert.equal((await fetch(`${base}/assets/missing.js`)).status, 404);
    assert.equal((await fetch(`${base}/assets/missing`)).status, 404);
    assert.equal((await fetch(`${base}/assets`)).status, 404);
    assert.equal((await fetch(`${base}/assets/`)).status, 404);
    assert.equal((await fetch(`${base}/.env`)).status, 404);
    assert.equal((await fetch(`${base}/api/nope`)).status, 404);
    assert.equal((await fetch(base, { method: 'POST' })).status, 405);
  });
});

test('encoded traversal is rejected before filesystem reads', async () => {
  await withServer({}, async (base) => {
    const response = await new Promise((resolve, reject) => {
      const url = new URL(base);
      http.get({ hostname: url.hostname, port: url.port, path: '/%2e%2e/%2e%2e/server/index.mjs' }, (res) => { res.resume(); resolve(res); }).on('error', reject);
    });
    assert.equal(response.statusCode, 404);
  });
});

test('invalid JSON, wrong shape, wrong type and oversized request are rejected', async () => {
  await withServer({}, async (base) => {
    assert.equal((await post(base, { requests: 'not-array' })).status, 400);
    assert.equal((await post(base, { requests: new Array(101).fill({}) })).status, 400);
    assert.equal((await post(base, { huge: 'x'.repeat(17_000) })).status, 413);
    assert.equal((await fetch(`${base}/api/brief`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{broken' })).status, 400);
    assert.equal((await fetch(`${base}/api/brief`, { method: 'POST', body: '{}' })).status, 415);
  });
});

test('cross-origin requests are rejected and client quota is enforced', async () => {
  await withServer({}, async (base) => {
    assert.equal((await post(base, fixture, { Origin: 'https://unrelated.example' })).status, 403);
    for (let i = 0; i < 20; i++) assert.equal((await post(base)).status, 200);
    const limited = await post(base); assert.equal(limited.status, 429); assert.equal(limited.headers.get('retry-after'), '60');
  });
});

test('context is whitelisted and invalid numeric values cannot corrupt a brief', () => {
  const context = sanitizeBrief({ ...fixture, apiKey: 'secret', requests: [{ ...fixture.requests[0], quantity: -4, delivered: Infinity, title: 'x'.repeat(200), arbitrary: 'not forwarded' }], blockedRoads: -9 });
  assert.equal(context.requests[0].quantity, 0); assert.equal(context.requests[0].delivered, 0); assert.equal(context.requests[0].title.length, 80);
  assert.equal(context.blockedRoads, 0); assert.equal('apiKey' in context, false); assert.equal('arbitrary' in context.requests[0], false);
  assert.match(localBrief(context), /simulation/);
});

test('Dashboard request and weather fields are accepted without leaking extra fields', () => {
  const input = { ...fixture, requests: [{ ...fixture.requests[0], id: 'REQ-001' }], shipments: [{ ...fixture.shipments[0], id: 'SHP-002' }], weather: { ...fixture.weather, source: 'simulation', temperature: -3, updatedAt: 12.5 } };
  const context = sanitizeBrief(input);
  assert.equal(context.requests[0].id, 'REQ-001');
  assert.equal(context.shipments[0].id, 'SHP-002');
  assert.equal(context.weather.source, 'simulation');
  assert.equal(context.weather.temperature, -3);
  assert.equal(context.weather.updatedAt, 12.5);
});

test('explicit Gemini opt-in sends only sanitized data and returns generated summary', async () => {
  let seen = null;
  await withServer({ env: { ENABLE_GEMINI: 'true', GEMINI_API_KEY: 'test-key' }, fetchImpl: async (url, options) => {
    seen = { url, options };
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'This simulation has one critical delivery underway.' }] } }] }), { status: 200 });
  } }, async (base) => {
    const data = await (await post(base, { ...fixture, secret: 'do-not-forward' })).json();
    assert.equal(data.source, 'gemini'); assert.match(data.summary, /one critical/);
    assert.equal(seen.options.headers['x-goog-api-key'], 'test-key'); assert.equal(seen.url.includes('test-key'), false);
    assert.equal(seen.options.body.includes('do-not-forward'), false); assert.ok(seen.options.signal);
    const config = await (await fetch(`${base}/api/config`)).json(); assert.equal(config.aiEnabled, true); assert.equal(config.model, 'gemini-2.5-flash-lite');
  });
});

test('Gemini quota failure falls back without exposing provider errors', async () => {
  await withServer({ env: { ENABLE_GEMINI: 'true', GEMINI_API_KEY: 'secret-key' }, fetchImpl: async () => new Response('secret-key: private error', { status: 429 }) }, async (base) => {
    const response = await post(base); assert.equal(response.status, 200);
    const data = await response.json(); assert.equal(data.source, 'local'); assert.match(data.reason, /quota/); assert.equal(JSON.stringify(data).includes('secret-key'), false);
  });
});

test('live weather uses a fixed endpoint and caches requests', async () => {
  let calls = 0;
  await withServer({ fetchImpl: async (url) => {
    calls++; assert.match(url, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?/); assert.match(url, /latitude=17.385/);
    return new Response(JSON.stringify({ current: { temperature_2m: 27, precipitation: 0.3, wind_speed_10m: 10, weather_code: 3, time: '2026-12-08T10:00' } }), { status: 200 });
  } }, async (base) => {
    const data = await (await fetch(`${base}/api/weather?url=https://evil.example`)).json();
    assert.equal(data.source, 'open-meteo'); assert.equal(data.temperature, 27); assert.equal(data.stale, false); assert.equal(data.observedAt, '2026-12-08T10:00Z');
    await fetch(`${base}/api/weather`); assert.equal(calls, 1);
  });
});

test('weather failures are honest and are briefly cached to avoid hammering provider', async () => {
  let calls = 0;
  await withServer({ fetchImpl: async () => { calls++; throw new Error('private upstream failure'); } }, async (base) => {
    const response = await fetch(`${base}/api/weather`); assert.equal(response.status, 503);
    const data = await response.json(); assert.match(data.error, /temporarily unavailable/); assert.equal(data.error.includes('private'), false);
    await fetch(`${base}/api/weather`); assert.equal(calls, 1);
  });
});
