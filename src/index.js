import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createBrotliCompress, createGzip } from 'node:zlib';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function getWelcomeMessage(name) {
  return `Welcome to ${name}! Your workspace is ready.`;
}

const contentTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.ico', 'image/x-icon'],
  ['.jpeg', 'image/jpeg'],
  ['.jpg', 'image/jpeg'],
  ['.avif', 'image/avif'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.mp3', 'audio/mpeg'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp']
]);

const blockedPathSegments = ['node_modules', 'src', 'test', 'reso'];
const blockedFileNames = [
  'package.json',
  'package-lock.json',
  'readme.md',
  '.gitignore',
  '.htaccess',
  '.htpasswd'
];
const blockedExtensions = [
  '.env',
  '.sqlite',
  '.sqlite3',
  '.db',
  '.log',
  '.bak',
  '.backup',
  '.old',
  '.orig',
  '.swp',
  '.pem',
  '.key',
  '.crt'
];

function isBlockedPublicPath(pathname) {
  const normalized = pathname.toLowerCase();
  const segments = normalized.split('/').filter(Boolean);

  if (segments.some(segment =>
    segment.startsWith('.') &&
    segment !== '.' &&
    segment !== '..' &&
    segment !== '.well-known'
  )) {
    return true;
  }
  if (segments.some(segment => blockedPathSegments.includes(segment))) {
    return true;
  }
  if (segments.some(segment => segment.startsWith('.env'))) {
    return true;
  }
  if (blockedFileNames.includes(segments.at(-1) ?? '')) {
    return true;
  }
  return blockedExtensions.some(extension => normalized.endsWith(extension));
}

function setSecurityHeaders(response) {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'SAMEORIGIN');
  response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  response.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; " +
    "script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src 'self' https://fonts.gstatic.com data:; " +
    "img-src 'self' data: https://*.googleusercontent.com https://www.google.com; " +
    "frame-src 'self' https://www.google.com https://maps.google.com; " +
    "connect-src 'self'; form-action 'self' https://formsubmit.co"
  );
}

function getCacheControl(pathname, filePath) {
  if (pathname.endsWith('.html') || pathname === '/') {
    return 'no-cache';
  }
  if (pathname.endsWith('.json') || pathname.startsWith('/data/')) {
    return 'no-cache';
  }
  if (['.css', '.js', '.jpg', '.jpeg', '.png', '.svg', '.webp', '.ico'].includes(path.extname(filePath).toLowerCase())) {
    return 'public, max-age=3600';
  }
  return 'no-cache';
}

function getCompression(request, response, filePath) {
  const compressible = new Set([
    'text/html', 'text/css', 'text/javascript', 'application/javascript',
    'application/json', 'application/xml', 'image/svg+xml'
  ]);
  const contentType = contentTypes.get(path.extname(filePath).toLowerCase()) ?? 'application/octet-stream';
  const mimeBase = contentType.split(';')[0];

  if (!compressible.has(mimeBase)) {
    return { contentType, encoding: null };
  }

  const accepted = request.headers['accept-encoding'] ?? '';
  if (/\bbr\b/.test(accepted)) {
    response.setHeader('Content-Encoding', 'br');
    response.setHeader('Vary', 'Accept-Encoding');
    return { contentType, encoding: 'br' };
  }
  if (/\bgzip\b/.test(accepted)) {
    response.setHeader('Content-Encoding', 'gzip');
    response.setHeader('Vary', 'Accept-Encoding');
    return { contentType, encoding: 'gzip' };
  }
  response.setHeader('Vary', 'Accept-Encoding');
  return { contentType, encoding: null };
}

export function createStaticServer({ root = process.cwd() } = {}) {
  const serverRoot = path.resolve(root);

  return createServer(async (request, response) => {
    setSecurityHeaders(response);

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed');
      return;
    }

    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    } catch {
      response.writeHead(400).end('Bad request');
      return;
    }

    if (pathname.includes('\0')) {
      response.writeHead(400).end('Bad request');
      return;
    }

    if (isBlockedPublicPath(pathname)) {
      response.writeHead(404).end('Not found');
      return;
    }

    let filePath = path.resolve(serverRoot, `.${pathname}`);
    if (filePath !== serverRoot && !filePath.startsWith(`${serverRoot}${path.sep}`)) {
      response.writeHead(403).end('Forbidden');
      return;
    }

    try {
      const realRoot = await realpath(serverRoot);
      filePath = await realpath(filePath);

      if (filePath !== realRoot && !filePath.startsWith(`${realRoot}${path.sep}`)) {
        response.writeHead(403).end('Forbidden');
        return;
      }

      let fileStats = await stat(filePath);
      if (fileStats.isDirectory()) {
        filePath = path.join(filePath, 'index.html');
        fileStats = await stat(filePath);
      }

      if (!fileStats.isFile()) {
        response.writeHead(404).end('Not found');
        return;
      }

      let { contentType, encoding } = getCompression(request, response, filePath);
      if (request.method === 'HEAD') {
        encoding = null;
        response.removeHeader('Content-Encoding');
      }
      const headers = {
        'Content-Type': contentType,
        'Cache-Control': getCacheControl(pathname, filePath)
      };
      if (request.method === 'HEAD' || encoding) {
        if (!encoding) {
          headers['Content-Length'] = fileStats.size;
        }
      } else {
        headers['Content-Length'] = fileStats.size;
      }
      response.writeHead(200, headers);

      if (request.method === 'HEAD') {
        response.end();
        return;
      }

      const stream = createReadStream(filePath);
      stream.on('error', error => {
        console.error(`Unable to read ${filePath}:`, error);
        if (!response.headersSent) {
          response.writeHead(500).end('Internal server error');
        } else {
          response.destroy(error);
        }
      });
      if (encoding === 'br') {
        stream.pipe(createBrotliCompress()).pipe(response);
      } else if (encoding === 'gzip') {
        stream.pipe(createGzip()).pipe(response);
      } else {
        stream.pipe(response);
      }
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') {
        response.writeHead(404).end('Not found');
        return;
      }

      console.error(`Unable to serve ${pathname}:`, error);
      response.writeHead(500).end('Internal server error');
    }
  });
}

export function startServer() {
  const port = Number(process.env.PORT ?? 8000);
  const host = process.env.HOST ?? '0.0.0.0';

  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid PORT value: ${process.env.PORT}`);
  }

  const server = createStaticServer();
  server.listen(port, host, () => {
    const address = server.address();
    const listeningPort = typeof address === 'object' && address ? address.port : port;
    console.log(`WHS website available at http://localhost:${listeningPort}`);
  });

  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  startServer();
}
