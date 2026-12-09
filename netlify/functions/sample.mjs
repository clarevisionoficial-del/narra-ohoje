// Função da Netlify: GET /api/sample?voice=ID -> amostra da voz (gerada 1 vez e guardada)
import { getSample, LONG_CACHE } from '../../lib/sample.js';

export default async (req) => {
  const voiceId = new URL(req.url).searchParams.get('voice') || '';
  try {
    const out = await getSample(voiceId);
    if (out.status !== 200) return Response.json(out.body, { status: out.status });
    const headers = { 'Content-Type': out.contentType };
    if (out.demo) headers['Cache-Control'] = 'no-store';
    else {
      headers['Cache-Control'] = LONG_CACHE;
      headers['Netlify-CDN-Cache-Control'] = 'public, s-maxage=31536000, durable';
    }
    return new Response(out.body, { status: 200, headers });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'Erro interno.' }, { status: 500 });
  }
};

export const config = { path: '/api/sample' };
