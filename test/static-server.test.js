import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createStaticServer } from '../src/index.js';

let server;
let baseUrl;
let temporaryDirectory;

before(async () => {
  temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), 'whs-static-'));
  await mkdir(path.join(temporaryDirectory, 'assets'));
  await mkdir(path.join(temporaryDirectory, '.git'));
  await mkdir(path.join(temporaryDirectory, 'src'));
  await mkdir(path.join(temporaryDirectory, 'assets', '.private'));
  await writeFile(path.join(temporaryDirectory, 'index.html'), '<h1>WHS test site</h1>');
  await writeFile(path.join(temporaryDirectory, 'assets', 'site.css'), 'body { color: plum; }');
  await writeFile(path.join(temporaryDirectory, 'assets', 'backup.pem'), 'private key');
  await writeFile(path.join(temporaryDirectory, '.git', 'config'), 'secret');
  await writeFile(path.join(temporaryDirectory, '.env'), 'SECRET=test');
  await writeFile(path.join(temporaryDirectory, '.gitignore'), 'secret');
  await writeFile(path.join(temporaryDirectory, 'package.json'), '{"private":true}');
  await writeFile(path.join(temporaryDirectory, 'assets', '.private', 'file.txt'), 'secret');
  await writeFile(path.join(temporaryDirectory, 'src', 'index.js'), 'console.log("source")');

  server = createStaticServer({ root: temporaryDirectory });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server?.listening) {
    await new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });
  }
  if (temporaryDirectory) {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
});

test('serves the website homepage and static assets', async () => {
  const page = await fetch(baseUrl);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /WHS test site/);
  assert.match(page.headers.get('content-type'), /text\/html/);

  const asset = await fetch(`${baseUrl}/assets/site.css`);
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get('content-type'), /text\/css/);
});

test('supports HEAD and reports missing files', async () => {
  const head = await fetch(baseUrl, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');

  const missing = await fetch(`${baseUrl}/missing.html`);
  assert.equal(missing.status, 404);
});

test('rejects unsupported methods and paths outside the website root', async () => {
  const method = await fetch(baseUrl, { method: 'POST' });
  assert.equal(method.status, 405);
  assert.equal(method.headers.get('allow'), 'GET, HEAD');

  const traversal = await fetch(`${baseUrl}/..%2foutside.txt`);
  assert.equal(traversal.status, 403);

  const doubleEncodedTraversal = await fetch(`${baseUrl}/%252e%252e%252foutside.txt`);
  assert.equal(doubleEncodedTraversal.status, 404);

  const nullByte = await fetch(`${baseUrl}/%00`);
  assert.equal(nullByte.status, 400);
});

test('blocks hidden and sensitive repository paths and sets security headers', async () => {
  for (const pathname of [
    '/.git/config',
    '/.env',
    '/.gitignore',
    '/.htaccess',
    '/assets/.private/file.txt',
    '/assets/backup.pem',
    '/package.json',
    '/src/index.js'
  ]) {
    const response = await fetch(`${baseUrl}${pathname}`);
    assert.equal(response.status, 404);
  }

  const page = await fetch(baseUrl);
  assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(page.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.equal(page.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(page.headers.get('permissions-policy'), 'camera=(), microphone=(), geolocation=()');
  assert.match(page.headers.get('content-security-policy'), /object-src 'none'/);
  assert.match(page.headers.get('strict-transport-security'), /max-age=31536000/);
});
