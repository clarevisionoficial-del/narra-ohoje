// Função da Netlify: POST /api/tts  { text, voiceId }  -> áudio
import { synthesize } from '../../lib/tts.js';
import { requireUser, useVideoTicket, markTtsOk } from '../../lib/auth.js';

export default async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'Use POST.' }, { status: 405, headers: { Allow: 'POST' } });
  const auth = await requireUser(req.headers.get('authorization'));
  if (!auth.ok) return Response.json(auth.body, { status: auth.status });
  const ticket = await useVideoTicket(auth, req.headers.get('x-video-id'));
  if (!ticket.ok) return Response.json(ticket.body, { status: ticket.status });
  try {
    const out = await synthesize(await req.json().catch(() => ({})));
    if (out.status !== 200) return Response.json(out.body, { status: out.status });
    await markTtsOk(auth, req.headers.get('x-video-id'));
    const headers = { 'Content-Type': out.contentType, 'Cache-Control': 'no-store' };
    if (out.demo) headers['X-Demo-Mode'] = '1';
    return new Response(out.body, { status: 200, headers });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'Erro interno.' }, { status: 500 });
  }
};

export const config = { path: '/api/tts' };
