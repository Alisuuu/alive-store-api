'use strict';

const http = require('node:http');
const path = require('node:path');

const PORT = Number(process.env.PORT) || 3000;
const UPSTREAM_URL = (process.env.UPSTREAM_URL || 'https://alive-bot-j126.onrender.com').replace(/\/+$/, '');
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Range');
  res.setHeader('Access-Control-Max-Age', '86400');
}

function sendJson(res, status, obj) {
  setCors(res);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(obj, null, 2));
}

function readRawBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('Payload exceeds 50MB limit'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function isAllowedV1Path(pathname) {
  return pathname === '/api/v1' || pathname.startsWith('/api/v1/');
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = u.pathname;

  if (req.method === 'OPTIONS') {
    setCors(res);
    res.writeHead(204);
    res.end();
    return;
  }

  if (p === '/' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      service: 'alive-store-api',
      docs: 'See PUBLIC_API.md',
      basePath: '/api/v1',
      health: '/api/v1/health',
      themes: '/api/v1/themes',
      avatars: '/api/v1/avatars'
    });
  }

  if (!isAllowedV1Path(p)) {
    return sendJson(res, 404, { ok: false, error: 'Only /api/v1/* endpoints are exposed.' });
  }

  try {
    const targetUrl = UPSTREAM_URL + p + (u.search || '');
    const headers = {};
    if (req.headers['range']) headers['range'] = req.headers['range'];
    if (req.headers['accept']) headers['accept'] = req.headers['accept'];

    let body = undefined;
    if (req.method === 'POST') {
      const buf = await readRawBody(req, MAX_UPLOAD_BYTES);
      if (!buf.length) {
        return sendJson(res, 400, { ok: false, error: 'Empty body. Expected .zip binary.' });
      }
      if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4B) {
        return sendJson(res, 400, { ok: false, error: 'Invalid archive. Expected a .zip file.' });
      }
      headers['content-type'] = req.headers['content-type'] || 'application/zip';
      body = buf;
    } else if (req.method !== 'GET') {
      return sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    }

    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body
    });

    setCors(res);
    const outHeaders = {};
    for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'content-disposition', 'cache-control']) {
      const val = upstream.headers.get(h);
      if (val) outHeaders[h] = val;
    }
    res.writeHead(upstream.status, outHeaders);
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.end(buf);
  } catch (err) {
    sendJson(res, 502, { ok: false, error: err.message || 'Upstream error' });
  }
});

server.listen(PORT, () => {
  console.log(`Alive Store Public API listening on http://localhost:${PORT}/api/v1`);
});
