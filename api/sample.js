// Função serverless (Vercel): GET /api/sample?voice=ID -> amostra da voz (cache da CDN)
import { getSample, LONG_CACHE } from '../lib/sample.js';

export default async function handler(req, res) {
  try {
    const out = await getSample(String(req.query.voice || ''));
    if (out.status !== 200) return res.status(out.status).json(out.body);
    res.setHeader('Content-Type', out.contentType);
    res.setHeader('Cache-Control', out.demo ? 'no-store' : `${LONG_CACHE}, s-maxage=31536000`);
    return res.status(200).send(out.body);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Erro interno.' });
  }
}
