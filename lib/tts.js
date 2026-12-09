// Lógica compartilhada de locução (usada pelo server.js e pelas funções da Vercel).
// Gera a fala com a API da ElevenLabs. Sem chave configurada, entra em MODO DEMO
// (devolve um áudio de teste) para o site continuar funcionando.
import { env } from './env.js';

export const DEFAULT_VOICES = [
  // ⭐ As mais usadas do Brasil na Voice Library da ElevenLabs (ranking de uso do último ano).
  // `lib` = nome para achar a voz na biblioteca e adicioná-la sozinha à conta, se ainda não estiver lá.
  { id: 'plASsyS7JE6GCAvx9uIc', name: 'Marcio',        gender: 'Masculina', style: 'A voz dos vídeos virais', top: true, lib: 'Marcio - Viral Hook Narrator' },
  { id: 'NKKvpecEshlHm99K9zn9', name: 'Manoel',        gender: 'Masculina', style: 'Natural e confiante', top: true, lib: 'Manoel Cota' },
  { id: 'rpNe0HOx7heUulPiOEaG', name: 'Locutor Propaganda', gender: 'Masculina', style: 'Locução clássica de comercial', top: true, lib: 'Locução para Propaganda' },
  { id: '29Pm0vQJJRoVfMCsUKB6', name: 'Marcio Grave',  gender: 'Masculina', style: 'Grave, estilo trailer de cinema', top: true, lib: 'Marcio Brasil Brasileiro' },
  { id: '7lu3ze7orhWaNeSPowWx', name: 'Lucas',         gender: 'Masculina', style: 'Voz de Reels e TikTok', top: true, lib: 'Lucas - Social Media Voice' },
  { id: '4za2kOXGgUd57HRSQ1fn', name: 'Lendário',      gender: 'Masculina', style: 'Empolgado, redes sociais', top: true, lib: 'Lendario Midias sociais' },
  { id: '9pDzHy2OpOgeXM8SeL0t', name: 'Borges',        gender: 'Masculina', style: 'Persuasivo, tom de jornal', top: true, lib: 'Borges' },
  { id: 'Qrdut83w0Cr152Yb4Xn3', name: 'Paulo',         gender: 'Masculina', style: 'Grave e marcante', top: true, lib: 'Paulo Radames' },
  { id: 'GDzHdQOi6jjf8zaXhCYD', name: 'Raquel',        gender: 'Feminina',  style: 'Jovem e simpática', top: true, lib: 'Raquel' },
  { id: 'ohZOfA9iwlZ5nOsoY7LB', name: 'Roberta',       gender: 'Feminina',  style: 'Vendas e anúncios', top: true, lib: 'Roberta - Casual Sales' },
  { id: '33B4UnXyTNbgLmdEDh5P', name: 'Keren',         gender: 'Feminina',  style: 'Jovem e animada', top: true, lib: 'Keren' },
  { id: 'ORgG8rwdAiMYRug8RJwR', name: 'Ana Alice',     gender: 'Feminina',  style: 'Clara, estilo TikTok', top: true, lib: 'Ana Alice' },
  // Outras vozes
  { id: '1oZawzZ4adgYtgm1oMqN', name: 'Will',    gender: 'Masculina', style: 'Locutor de varejo e supermercado', lib: 'Will - Retail Announcer' },
  { id: 'HR2TRGmi4QbMsO5omv7l', name: 'Rômulo',  gender: 'Masculina', style: 'Radialista, 20 anos de locução' },
  { id: 'zhza6dIY7yb1xz5MKTvQ', name: 'Nassif',  gender: 'Masculina', style: 'Vendedor, ofertas com urgência', lib: 'Nassif' },
  { id: 'WPgqgCVa3mD38JuyODU6', name: 'Gabriel', gender: 'Masculina', style: 'Comercial, simpático e confiante', lib: 'Gabriel - Friendly Brazilian Ad' },
  { id: 'uMk2ijhneJaRm2sKMgdi', name: 'Daniel',  gender: 'Masculina', style: 'Locutor de rádio FM', lib: 'Daniel Mercer' },
  { id: 'F6z5r8W1ZxTsvUyVlvpG', name: 'Samuel',  gender: 'Masculina', style: 'Voz grave e aveludada', lib: 'Samuel - Deep & Corporate' },
  { id: 'Vt2wXa5zSaS5HQMb3E9Q', name: 'Marianne', gender: 'Feminina', style: 'Anúncios, preços bem claros' },
  { id: 'RqO9a86p7KIlAA8RMw0I', name: 'Betina',   gender: 'Feminina', style: 'Comercial e vibrante' },
];

const MAX_CHARS = 400;

// Permite trocar as vozes sem mexer no código: VOICES_JSON='[{"id":"...","name":"...","gender":"...","style":"..."}]'
export function getVoices() {
  return allVoices().map(({ lib, ...v }) => v);
}
function allVoices() {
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
  return !env('ELEVENLABS_API_KEY');
}

/**
 * @returns {Promise<{status:number, contentType?:string, body:Buffer|object}>}
 */
export async function synthesize({ text, voiceId }) {
  text = String(text || '').trim();
  if (!text) return { status: 400, body: { error: 'Texto vazio.' } };
  if (text.length > MAX_CHARS) return { status: 400, body: { error: `Texto muito longo (máx. ${MAX_CHARS} caracteres).` } };

  const voice = allVoices().find(v => v.id === voiceId);
  if (!voice) return { status: 400, body: { error: 'Voz inválida.' } };

  if (isDemo()) {
    return { status: 200, contentType: 'audio/wav', demo: true, body: demoWav(text) };
  }

  const model = process.env.ELEVENLABS_MODEL || 'eleven_multilingual_v2';
  const call = () => fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
    method: 'POST',
    signal: AbortSignal.timeout(25000),
    headers: {
      'xi-api-key': env('ELEVENLABS_API_KEY'),
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text,
      model_id: model,
      voice_settings: { stability: 0.4, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true },
    }),
  });
  let r;
  try { r = await call(); } catch (e) {
    console.error('ElevenLabs sem resposta', e?.name, e?.message);
    return { status: 504, body: { error: 'O servidor de voz demorou demais para responder.' } };
  }
  if (!r.ok) {
    let detail = await r.text().catch(() => '');
    // Voz da biblioteca que ainda não está na conta: adiciona sozinha e tenta de novo
    if (/voice_not_found|voice.*not.*found/i.test(detail) && voice.lib && await addLibraryVoice(voice)) {
      r = await call();
      if (r.ok) return { status: 200, contentType: 'audio/mpeg', body: Buffer.from(await r.arrayBuffer()) };
      detail = await r.text().catch(() => '');
    }
    console.error('ElevenLabs erro', r.status, detail.slice(0, 300));
    if (/voice_not_found|voice.*not.*found/i.test(detail)) {
      return { status: 502, body: { error: `A voz "${voice.name}" não está na conta ElevenLabs do site. Adicione-a em Voice Library > "Add to My Voices".` } };
    }
    if (r.status === 429 || /too_many_concurrent|rate.?limit/i.test(detail)) {
      return { status: 429, body: { error: 'Muitas locuções ao mesmo tempo. Aguarde alguns segundos e tente de novo.' } };
    }
    if (r.status === 401 || /invalid_api_key|api.key/i.test(detail)) {
      return { status: 502, body: { error: 'A chave da ElevenLabs do site foi recusada. Confira ELEVENLABS_API_KEY na hospedagem.' } };
    }
    if (/quota_exceeded|credits|insufficient/i.test(detail)) {
      return { status: 502, body: { error: 'Os créditos de voz do site acabaram. Fale com o suporte.' } };
    }
    if (/voice_limit|maximum.*voices|slots/i.test(detail)) {
      return { status: 502, body: { error: 'A conta ElevenLabs do site atingiu o limite de vozes. Remova vozes não usadas em My Voices.' } };
    }
    return { status: 502, body: { error: 'Falha ao gerar a locução. Tente novamente em instantes.' } };
  }
  return { status: 200, contentType: 'audio/mpeg', body: Buffer.from(await r.arrayBuffer()) };
}

// Procura a voz na Voice Library (pelo nome) e adiciona em "My Voices" da conta.
const adding = new Map();
async function addLibraryVoice(voice) {
  if (adding.has(voice.id)) return adding.get(voice.id);
  const job = (async () => {
    try {
      const h = { 'xi-api-key': env('ELEVENLABS_API_KEY') };
      const q = new URLSearchParams({ search: voice.lib, page_size: '100', language: 'pt' });
      const r = await fetch(`https://api.elevenlabs.io/v1/shared-voices?${q}`, { headers: h });
      if (!r.ok) return false;
      const found = (await r.json()).voices?.find(v => v.voice_id === voice.id);
      if (!found?.public_owner_id) { console.error('Voz não achada na biblioteca:', voice.lib); return false; }
      const a = await fetch(`https://api.elevenlabs.io/v1/voices/add/${found.public_owner_id}/${voice.id}`, {
        method: 'POST', headers: { ...h, 'Content-Type': 'application/json' },
        body: JSON.stringify({ new_name: `${voice.name} (Ofertas em Vídeo)` }),
      });
      if (!a.ok) console.error('Não consegui adicionar a voz', voice.lib, a.status, (await a.text()).slice(0, 200));
      return a.ok;
    } catch (e) { console.error(e); return false; }
  })();
  adding.set(voice.id, job);
  const ok = await job;
  if (!ok) adding.delete(voice.id);
  return ok;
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
