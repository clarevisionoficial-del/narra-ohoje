// Função da Netlify: GET /api/voices -> lista de vozes disponíveis
import { aiEnabled } from '../../lib/roteiro.js';
import { getVoices, isDemo } from '../../lib/tts.js';
import { publicAuth } from '../../lib/auth.js';

export default async () => Response.json({ voices: getVoices(), demo: isDemo(), ai: aiEnabled(), auth: publicAuth() }, { headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8' } });

export const config = { path: '/api/voices' };
