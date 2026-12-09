// Função serverless (Vercel): POST /api/tts  { text, voiceId }  -> áudio
import { synthesize } from '../lib/tts.js';
import { requireUser, useVideoTicket, markTtsOk } from '../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST.' });
  }
  const auth = await requireUser(req.headers.authorization);
  if (!auth.ok) return res.status(auth.status).json(auth.body);
  const ticket = await useVideoTicket(auth, req.headers['x-video-id']);
  if (!ticket.ok) return res.status(ticket.status).json(ticket.body);
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const out = await synthesize(body);
    if (out.status !== 200) return res.status(out.status).json(out.body);
    await markTtsOk(auth, req.headers['x-video-id']);
    res.setHeader('Content-Type', out.contentType);
    res.setHeader('Cache-Control', 'no-store');
    if (out.demo) res.setHeader('X-Demo-Mode', '1');
    return res.status(200).send(out.body);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Erro interno.' });
  }
}
