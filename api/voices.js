// Função serverless (Vercel): GET /api/voices -> lista de vozes disponíveis
import { aiEnabled } from '../lib/roteiro.js';
import { getVoices, isDemo } from '../lib/tts.js';
import { publicAuth } from '../lib/auth.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ voices: getVoices(), demo: isDemo(), ai: aiEnabled(), auth: publicAuth() });
}
