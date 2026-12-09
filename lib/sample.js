// Amostras de voz ("ouvir a voz"): geradas UMA vez por voz e guardadas.
// Depois disso, ninguém gasta crédito da ElevenLabs para escutar a prévia.
//  - Netlify: guarda no Netlify Blobs (permanente) + cache da CDN
//  - Servidor Node (server.js): guarda na pasta definida em SAMPLE_CACHE_DIR
//  - Vercel: cache da CDN (s-maxage)
import { synthesize, getVoices, isDemo } from './tts.js';

// Mude a versão se trocar o texto, para gerar as amostras de novo.
export const SAMPLE_VERSION = '1';
export const SAMPLE_TEXT =
  'Atenção, clientes! Chegou o Natal de ofertas! Chester temperado, de trinta e nove e noventa, ' +
  'por apenas vinte e nove reais e noventa centavos o quilo! E o panetone, só doze e noventa e nove! ' +
  'Corre que é por tempo limitado!';

const memory = new Map();

async function blobStore() {
  try {
    const { getStore } = await import('@netlify/blobs');
    return getStore('amostras-voz');
  } catch {
    return null;
  }
}

async function fileCache() {
  const dir = process.env.SAMPLE_CACHE_DIR;
  if (!dir) return null;
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  await fs.mkdir(dir, { recursive: true }).catch(() => {});
  return {
    async get(key) { try { return await fs.readFile(path.join(dir, key)); } catch { return null; } },
    async set(key, ab) { await fs.writeFile(path.join(dir, key), Buffer.from(ab)).catch(() => {}); },
  };
}

/** @returns {Promise<{status:number, contentType?:string, body:any, demo?:boolean, cached?:boolean}>} */
export async function getSample(voiceId) {
  if (!getVoices().some(v => v.id === voiceId)) return { status: 400, body: { error: 'Voz inválida.' } };
  if (isDemo()) return synthesize({ text: SAMPLE_TEXT, voiceId }); // áudio de teste, sem custo

  const key = `${voiceId}-v${SAMPLE_VERSION}.mp3`;
  if (memory.has(key)) return { status: 200, contentType: 'audio/mpeg', body: memory.get(key), cached: true };

  const store = (await blobStore()) || (await fileCache());
  if (store) {
    try {
      const data = await store.get(key, { type: 'arrayBuffer' });
      if (data && data.byteLength) {
        const buf = Buffer.from(data);
        memory.set(key, buf);
        return { status: 200, contentType: 'audio/mpeg', body: buf, cached: true };
      }
    } catch (e) { console.error('Cache (leitura):', e.message); }
  }

  const out = await synthesize({ text: SAMPLE_TEXT, voiceId });
  if (out.status === 200) {
    memory.set(key, out.body);
    if (store) {
      const ab = out.body.buffer.slice(out.body.byteOffset, out.body.byteOffset + out.body.byteLength);
      try { await store.set(key, ab); } catch (e) { console.error('Cache (gravação):', e.message); }
    }
  }
  return out;
}

export const LONG_CACHE = 'public, max-age=31536000, immutable';
