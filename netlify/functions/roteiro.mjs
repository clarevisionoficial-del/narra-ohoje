// Função da Netlify: POST /api/roteiro -> roteiro da locução gerado pela IA (OpenAI)
import { gerarRoteiro } from '../../lib/roteiro.js';
import { requireUser } from '../../lib/auth.js';

export default async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'Use POST.' }, { status: 405 });
  const auth = await requireUser(req.headers.get('authorization'));
  if (!auth.ok) return Response.json(auth.body, { status: auth.status });
  try {
    const out = await gerarRoteiro(await req.json().catch(() => ({})));
    return Response.json(out.body, { status: out.status, headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'Erro interno.' }, { status: 500 });
  }
};

export const config = { path: '/api/roteiro' };
