/**
 * Quizzy Cloudflare Worker — Share Links + Anonymous Browser/Device Stats
 *
 * Preserves original ALLOWED_ORIGIN, QUIZZY_SHARE_KV, payload checks, and
 * 12-char token generation, and adds /visit + /stats routes.
 *
 * Setup on Cloudflare Worker (`quizzy-share`):
 * 1. Keep your existing KV binding: QUIZZY_SHARE_KV
 * 2. Settings -> Variables and Secrets -> Add Secret:
 *      Name:  STATS_KEY
 *      Value: <your private secret key to view Visitor Stats in Manifest Editor>
 */

const ALLOWED_ORIGIN = 'https://quizzy.linkpc.net';
const TTL_SECONDS = 3600; // 1 hour
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function corsHeaders(origin) {
  const allow = origin === ALLOWED_ORIGIN ? origin : ALLOWED_ORIGIN;
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Stats-Key',
    'Access-Control-Max-Age': '86400'
  };
}

function jsonResp(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...corsHeaders(origin)
    }
  });
}

function generateToken() {
  const bytes = new Uint8Array(9); // 12 base64url chars
  crypto.getRandomValues(bytes);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function cleanStr(val, maxLen = 64) {
  if (val === null || val === undefined) return '';
  return String(val).replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    // Only accept browser calls from your real domain
    if (origin !== ALLOWED_ORIGIN) {
      return jsonResp({ error: 'Forbidden origin' }, 403, origin);
    }

    if (!env.QUIZZY_SHARE_KV) {
      return jsonResp({ error: 'KV binding QUIZZY_SHARE_KV missing' }, 500, origin);
    }

    // 1. Create 1-hour Share Link: POST /share
    if (request.method === 'POST' && path === '/share') {
      const raw = await request.text();
      if (!raw || raw.length > MAX_BYTES) {
        return jsonResp({ error: 'Payload empty or exceeds 5 MB' }, 413, origin);
      }

      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return jsonResp({ error: 'Invalid JSON' }, 400, origin);
      }

      if (!parsed || parsed.app !== 'quizzy' || !parsed.data) {
        return jsonResp({ error: 'Invalid Quizzy payload' }, 400, origin);
      }

      const code = generateToken();
      await env.QUIZZY_SHARE_KV.put(code, raw, { expirationTtl: TTL_SECONDS });
      return jsonResp({ ok: true, code, expiresIn: TTL_SECONDS }, 200, origin);
    }

    // 2. Fetch 1-hour Share Link: GET /share?code=...
    if (request.method === 'GET' && path === '/share') {
      const code = url.searchParams.get('code') || '';
      if (!/^[A-Za-z0-9_-]{8,32}$/.test(code)) {
        return jsonResp({ error: 'Invalid share code' }, 400, origin);
      }

      const stored = await env.QUIZZY_SHARE_KV.get(code);
      if (!stored) {
        return jsonResp({ error: 'Link expired or not found (links last 1 hour)' }, 404, origin);
      }

      return new Response(stored, {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          ...corsHeaders(origin)
        }
      });
    }

    // 3. Record anonymous browser/device visit: POST /visit
    if (request.method === 'POST' && path === '/visit') {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResp({ error: 'Invalid JSON' }, 400, origin);
      }

      const vid = cleanStr(body && body.vid, 64);
      if (!/^[A-Za-z0-9_-]{6,64}$/.test(vid)) {
        return jsonResp({ error: 'Invalid visitor id' }, 400, origin);
      }

      const kvKey = 'v:' + vid;
      const now = Date.now();
      let prev = null;
      try {
        const res = await env.QUIZZY_SHARE_KV.getWithMetadata(kvKey);
        if (res && res.metadata && typeof res.metadata === 'object') {
          prev = res.metadata;
        }
      } catch {}

      const cf = request.cf || {};
      const meta = {
        dt: cleanStr(body.dt, 20) || (prev && prev.dt) || 'Unknown',
        mdl: cleanStr(body.mdl, 60) || (prev && prev.mdl) || '',
        os: cleanStr(body.os, 40) || (prev && prev.os) || '',
        br: cleanStr(body.br, 40) || (prev && prev.br) || '',
        scr: cleanStr(body.scr, 24) || (prev && prev.scr) || '',
        pwa: body.pwa ? 1 : 0,
        tz: cleanStr(body.tz, 48) || (prev && prev.tz) || '',
        host: cleanStr(body.host, 64) || (prev && prev.host) || '',
        c: cleanStr(cf.country, 8) || (prev && prev.c) || '',
        ct: cleanStr(cf.city, 48) || (prev && prev.ct) || '',
        rg: cleanStr(cf.region, 48) || (prev && prev.rg) || '',
        fs: (prev && typeof prev.fs === 'number') ? prev.fs : now,
        ls: now,
        n: (prev && typeof prev.n === 'number') ? prev.n + 1 : 1
      };

      if (JSON.stringify(meta).length > 960) {
        meta.tz = meta.tz.slice(0, 24);
        meta.ct = meta.ct.slice(0, 24);
        meta.rg = meta.rg.slice(0, 24);
        meta.mdl = meta.mdl.slice(0, 32);
      }

      await env.QUIZZY_SHARE_KV.put(kvKey, '1', { metadata: meta });
      return jsonResp({ ok: true, n: meta.n }, 200, origin);
    }

    // 4. Admin Stats Endpoint: GET /stats
    if (request.method === 'GET' && path === '/stats') {
      const expectedKey = cleanStr(env.STATS_KEY || '', 200);
      if (!expectedKey) {
        return jsonResp({ error: 'STATS_KEY secret is not configured on Worker.' }, 503, origin);
      }
      const authHeader = request.headers.get('Authorization') || '';
      const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
      const suppliedKey = cleanStr(
        request.headers.get('X-Stats-Key') || bearer || url.searchParams.get('key') || '',
        200
      );
      if (!timingSafeEqualStr(suppliedKey, expectedKey)) {
        return jsonResp({ error: 'Unauthorized' }, 401, origin);
      }

      let cursor = url.searchParams.get('cursor') || undefined;
      const visitors = [];
      let pages = 0;
      let listComplete = true;

      while (pages < 40) {
        const page = await env.QUIZZY_SHARE_KV.list({ prefix: 'v:', limit: 1000, cursor });
        pages++;
        for (const item of page.keys || []) {
          visitors.push({
            vid: item.name.slice(2),
            ...(item.metadata || {})
          });
        }
        if (page.list_complete || !page.cursor) {
          cursor = null;
          listComplete = true;
          break;
        }
        cursor = page.cursor;
        listComplete = false;
      }

      return jsonResp({
        visitors,
        count: visitors.length,
        complete: listComplete,
        nextCursor: listComplete ? null : cursor
      }, 200, origin);
    }

    return jsonResp({ error: 'Not found' }, 404, origin);
  }
};
