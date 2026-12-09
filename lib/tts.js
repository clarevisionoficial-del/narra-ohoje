// Lógica compartilhada de locução (usada pelo server.js e pelas funções da Vercel).
// Gera a fala com a API da ElevenLabs. Sem chave configurada, entra em MODO DEMO
// (devolve um áudio de teste) para o site continuar funcionando.

export const DEFAULT_VOICES = [
  // Masculinas (locutores brasileiros da Voice Library da ElevenLabs)
  { id: '1oZawzZ4adgYtgm1oMqN', name: 'Will',    gender: 'Masculina', style: 'Locutor de varejo e supermercado' },
  { id: 'HR2TRGmi4QbMsO5omv7l', name: 'Rômulo',  gender: 'Masculina', style: 'Radialista, 20 anos de locução' },
  { id: 'zhza6dIY7yb1xz5MKTvQ', name: 'Nassif',  gender: 'Masculina', style: 'Vendedor, ofertas com urgência' },
  { id: 'WPgqgCVa3mD38JuyODU6', name: 'Gabriel', gender: 'Masculina', style: 'Comercial, simpático e confiante' },
  { id: 'uMk2ijhneJaRm2sKMgdi', name: 'Daniel',  gender: 'Masculina', style: 'Locutor de rádio FM' },
  { id: 'F6z5r8W1ZxTsvUyVlvpG', name: 'Samuel',  gender: 'Masculina', style: 'Voz grave e aveludada' },
  // Femininas
  { id: 'Vt2wXa5zSaS5HQMb3E9Q', name: 'Marianne', gender: 'Feminina', style: 'Anúncios, preços bem claros' },
  { id: 'RqO9a86p7KIlAA8RMw0I', name: 'Betina',   gender: 'Feminina', style: 'Comercial e vibrante' },
];

const MAX_CHARS = 400;

// Permite trocar as vozes sem mexer no código: VOICES_JSON='[{"id":"...","name":"...","gender":"...","style":"..."}]'
export function getVoices() {
  try {
    if (process.env.VOICES_JSON) {
      const list = JSON.parse(process.env.VOICES_JSON);
      if (Array.isArray(list) && list.length) return list;
    }
  } catch (e) {
    console.error('VOICES_JSON inválido, usando vozes padrão');
  }
  return DEFAULT_VOICES;
}

export function isDemo() {
  return !process.env.ELEVENLABS_API_KEY;
}

/**
 * @returns {Promise<{status:number, contentType?:string, body:Buffer|object}>}
 */
export async function synthesize({ text, voiceId }) {
  text = String(text || '').trim();
  if (!text) return { status: 400, body: { error: 'Texto vazio.' } };
  if (text.length > MAX_CHARS) return { status: 400, body: { error: `Texto muito longo (máx. ${MAX_CHARS} caracteres).` } };

  const voices = getVoices();
  if (!voices.some(v => v.id === voiceId)) return { status: 400, body: { error: 'Voz inválida.' } };

  if (isDemo()) {
    return { status: 200, contentType: 'audio/wav', demo: true, body: demoWav(text) };
  }

  const model = process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2';
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`;
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': process.env.ELEVENLABS_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text,
      model_id: model,
      voice_settings: { stability: 0.4, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true },
    }),
  });
  if (!r.ok) {
    const detail = await r.text().catch(() => '');
    console.error('ElevenLabs erro', r.status, detail.slice(0, 300));
    if (/voice_not_found|voice.*not.*found/i.test(detail)) {
      return { status: 502, body: { error: 'Esta voz não está na conta ElevenLabs do site. Adicione-a em Voice Library > "Add to My Voices".' } };
    }
    return { status: 502, body: { error: 'Falha ao gerar a locução. Tente novamente em instantes.' } };
  }
  return { status: 200, contentType: 'audio/mpeg', body: Buffer.from(await r.arrayBuffer()) };
}

// Áudio de teste: "bipes" curtos com duração proporcional ao texto (≈ fala real).
function demoWav(text) {
  const rate = 22050;
  const seconds = Math.min(12, Math.max(1.2, text.length * 0.062));
  const n = Math.floor(rate * seconds);
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const syl = (t * 4.5) % 1; // ~4,5 "sílabas" por segundo
    const env = syl < 0.6 ? Math.sin((syl / 0.6) * Math.PI) : 0;
    const f = 180 + 40 * Math.sin(t * 2.1);
    const s = env * 0.18 * Math.sin(2 * Math.PI * f * t);
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  return buf;
}
