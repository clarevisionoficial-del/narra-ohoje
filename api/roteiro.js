// Função serverless (Vercel): POST /api/roteiro -> roteiro da locução gerado pela IA (OpenAI)
import { gerarRoteiro } from '../lib/roteiro.js';
import { requireUser } from '../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  const auth = await requireUser(req.headers.authorization);
  if (!auth.ok) return res.status(auth.status).json(auth.body);
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const out = await gerarRoteiro(body);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(out.status).json(out.body);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Erro interno.' });
  }
}
