// Servidor Node simples (sem dependências) para rodar no seu computador ou em qualquer
// hospedagem Node (Render, Railway, VPS...). Uso:  ELEVENLABS_API_KEY=xxx node server.js
import { requireUser, publicAuth, useVideoTicket, markTtsOk } from './lib/auth.js';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { synthesize, getVoices, isDemo } from './lib/tts.js';
import { getSample, LONG_CACHE } from './lib/sample.js';
import { gerarRoteiro, aiEnabled } from './lib/roteiro.js';
import { searchBrandPhotos, proxyImage } from './lib/fotomarca.js';

const PORT = Number(process.env.PORT) || 3000;
process.env.SAMPLE_CACHE_DIR ||= join(fileURLToPath(new URL('.', import.meta.url)), 'cache', 'amostras');
const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon', '.webp': 'image/webp',
};

// Limite simples por IP para não estourar créditos da ElevenLabs.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter(t => now - t < 60_000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > 60; // 60 falas por minuto por IP
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/api/voices') return sendJson(res, 200, { voices: getVoices(), demo: isDemo(), ai: aiEnabled(), auth: publicAuth() });

    if (url.pathname === '/api/roteiro') {
      if (req.method !== 'POST') return sendJson(res, 405, { error: 'Use POST.' });
      { const auth = await requireUser(req.headers.authorization); if (!auth.ok) return sendJson(res, auth.status, auth.body); }
      if (limited(req.socket.remoteAddress)) return sendJson(res, 429, { error: 'Muitas requisições. Aguarde um minuto.' });
      let raw = '';
      for await (const chunk of req) { raw += chunk; if (raw.length > 20_000) break; }
      const out = await gerarRoteiro(JSON.parse(raw || '{}'));
      return sendJson(res, out.status, out.body);
    }

    if (url.pathname === '/api/sample') {
      const out = await getSample(url.searchParams.get('voice') || '');
      if (out.status !== 200) return sendJson(res, out.status, out.body);
      res.writeHead(200, { 'Content-Type': out.contentType, 'Cache-Control': out.demo ? 'no-store' : LONG_CACHE });
      return res.end(out.body);
    }

    if (url.pathname === '/api/fotomarca') {
      if (url.searchParams.get('img')) {
        const out = await proxyImage(url.searchParams.get('img'));
        if (out.status !== 200) return sendJson(res, out.status, out.body);
        res.writeHead(200, { 'Content-Type': out.contentType, 'Cache-Control': 'public, max-age=31536000' });
        return res.end(out.body);
      }
      const out = await searchBrandPhotos(url.searchParams.get('q'));
      return sendJson(res, out.status, out.body);
    }

    if (url.pathname === '/api/tts') {
      if (req.method !== 'POST') return sendJson(res, 405, { error: 'Use POST.' });
      const auth = await requireUser(req.headers.authorization); if (!auth.ok) return sendJson(res, auth.status, auth.body);
      const ticket = await useVideoTicket(auth, req.headers['x-video-id']); if (!ticket.ok) return sendJson(res, ticket.status, ticket.body);
      if (limited(req.socket.remoteAddress)) return sendJson(res, 429, { error: 'Muitas requisições. Aguarde um minuto.' });
      let raw = '';
      for await (const chunk of req) { raw += chunk; if (raw.length > 10_000) break; }
      const out = await synthesize(JSON.parse(raw || '{}'));
      if (out.status !== 200) return sendJson(res, out.status, out.body);
      await markTtsOk(auth, req.headers['x-video-id']);
      res.writeHead(200, { 'Content-Type': out.contentType, 'Cache-Control': 'no-store', ...(out.demo ? { 'X-Demo-Mode': '1' } : {}) });
      return res.end(out.body);
    }

    // Arquivos estáticos
    let path = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
    if (!path || path.endsWith('/')) path += 'index.html';
    const file = join(ROOT, path);
    if (!file.startsWith(ROOT)) return sendJson(res, 403, { error: 'Proibido' });
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch (e) {
    if (e.code === 'ENOENT') return sendJson(res, 404, { error: 'Não encontrado' });
    console.error(e);
    sendJson(res, 500, { error: 'Erro interno.' });
  }
});

server.listen(PORT, () => {
  console.log(`Ofertas em Vídeo rodando em http://localhost:${PORT}`);
  if (isDemo()) console.log('⚠️  MODO DEMO: defina ELEVENLABS_API_KEY para usar as vozes reais.');
});
