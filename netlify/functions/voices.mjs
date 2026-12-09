// Função da Netlify: GET /api/voices -> lista de vozes disponíveis
import { aiEnabled } from '../../lib/roteiro.js';
import { getVoices, isDemo } from '../../lib/tts.js';

export default async () => Response.json({ voices: getVoices(), demo: isDemo(), ai: aiEnabled() }, { headers: { 'Cache-Control': 'no-store' } });

export const config = { path: '/api/voices' };
