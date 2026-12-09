// Função serverless (Vercel): GET /api/voices -> lista de vozes disponíveis
import { getVoices, isDemo } from '../lib/tts.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ voices: getVoices(), demo: isDemo() });
}
