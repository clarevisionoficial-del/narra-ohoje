import { env } from './env.js';
// Login dos clientes (Supabase Auth).
// Variáveis no servidor: SUPABASE_URL e SUPABASE_ANON_KEY (a "anon public key", que é pública por natureza).
// Sem essas variáveis o site funciona sem login (modo de desenvolvimento).
// Com elas, /api/tts e /api/roteiro só respondem para quem está logado: ninguém de fora gasta seus créditos.

const cache = new Map(); // token -> { user, exp }
const CACHE_MS = 5 * 60 * 1000;
const NO_ACCESS = 'Seu acesso ainda não foi liberado. Ele é liberado automaticamente quando a compra é aprovada com o mesmo e-mail do cadastro.';

// Aceita a URL em qualquer formato que o painel mostra e devolve sempre https://<ref>.supabase.co
// (ex.: link do dashboard "supabase.com/dashboard/project/<ref>", só o <ref>, com aspas, espaços ou "/rest/v1").
export function normalizeSupabaseUrl(raw) {
  const v = String(raw || '').trim().replace(/^["'\s]+|["'\s]+$/g, '');
  if (!v) return '';
  const ref = /^([a-z0-9]{20})$/i.exec(v)?.[1]
    || /([a-z0-9]{20})\.supabase\.(co|in)/i.exec(v)?.[1]
    || /supabase\.com\/dashboard\/project\/([a-z0-9]{20})/i.exec(v)?.[1];
  if (ref) return `https://${ref.toLowerCase()}.supabase.co`;
  try { const u = new URL(v); return `${u.protocol}//${u.host}`; } catch { return ''; } // domínio próprio
}
export function authConfig() {
  const url = normalizeSupabaseUrl(process.env.SUPABASE_URL);
  const anonKey = env('SUPABASE_ANON_KEY');
  return url && anonKey ? { url, anonKey } : null;
}

export function authEnabled() {
  return !!authConfig();
}

/** Dados públicos para o navegador iniciar o login. */
export function publicAuth() {
  const c = authConfig();
  return c ? { url: c.url, anonKey: c.anonKey } : null;
}

/**
 * Confere o token "Authorization: Bearer ..." enviado pelo navegador.
 * @returns {Promise<{ok:true,user:object|null} | {ok:false,status:number,body:object}>}
 */
export async function requireUser(authorization) {
  const c = authConfig();
  if (!c) return { ok: true, user: null }; // login desligado
  const token = /^Bearer\s+(.+)$/i.exec(authorization || '')?.[1]?.trim();
  if (!token) return { ok: false, status: 401, body: { error: 'Faça login para continuar.' } };

  const hit = cache.get(token);
  if (hit && hit.exp > Date.now()) return hit.ativo ? { ok: true, user: hit.user, token } : { ok: false, status: 403, body: { error: NO_ACCESS } };

  let r;
  try {
    r = await fetch(`${c.url}/auth/v1/user`, { headers: { apikey: c.anonKey, Authorization: `Bearer ${token}` } });
  } catch {
    return { ok: false, status: 503, body: { error: 'Não foi possível confirmar o login agora. Tente de novo.' } };
  }
  if (!r.ok) return { ok: false, status: 401, body: { error: 'Sua sessão expirou. Entre de novo.' } };
  const user = await r.json().catch(() => null);
  if (!user?.id) return { ok: false, status: 401, body: { error: 'Sua sessão expirou. Entre de novo.' } };
  if (user.banned_until && new Date(user.banned_until) > new Date()) {
    return { ok: false, status: 403, body: { error: 'Acesso bloqueado. Fale com o suporte.' } };
  }

  // Acesso liberado? (compra aprovada na SyncPay com o mesmo e-mail, ou liberação manual na tabela "acessos")
  let ativo = false;
  try {
    const a = await fetch(`${c.url}/rest/v1/rpc/meu_acesso`, {
      method: 'POST',
      headers: { apikey: c.anonKey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    ativo = a.ok && (await a.json())?.ativo === true;
  } catch {
    return { ok: false, status: 503, body: { error: 'Não foi possível confirmar seu acesso agora. Tente de novo.' } };
  }

  if (cache.size > 2000) cache.clear();
  const info = { user: { id: user.id, email: user.email }, ativo };
  cache.set(token, { ...info, exp: Date.now() + (ativo ? CACHE_MS : 20 * 1000) });
  if (!ativo) return { ok: false, status: 403, body: { error: NO_ACCESS } };
  return { ok: true, user: info.user, token };
}

/**
 * Limite de vídeos por dia: cada locução precisa do "ticket" do vídeo (criado por iniciar_video no navegador).
 * Sem login ligado, não há limite.
 */
export async function useVideoTicket(auth, videoId) {
  const c = authConfig();
  if (!c || !auth?.token) return { ok: true };
  if (!/^[0-9a-f-]{36}$/i.test(videoId || '')) {
    return { ok: false, status: 403, body: { error: 'Atualize a página (Ctrl+Shift+R) e gere o vídeo de novo.' } };
  }
  try {
    const r = await fetch(`${c.url}/rest/v1/rpc/usar_tts`, {
      method: 'POST',
      headers: { apikey: c.anonKey, Authorization: `Bearer ${auth.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_video: videoId }),
    });
    if (r.ok && (await r.json()) === true) return { ok: true };
  } catch {
    return { ok: false, status: 503, body: { error: 'Não foi possível conferir seu limite de vídeos agora. Tente de novo.' } };
  }
  return { ok: false, status: 403, body: { error: 'Você atingiu o limite de vídeos de hoje. Amanhã, a partir de 00h (horário de Brasília), o limite renova.' } };
}

/** Marca uma locução pronta no vídeo (usado para só devolver ao limite vídeos que falharam no começo). */
export async function markTtsOk(auth, videoId) {
  const c = authConfig();
  if (!c || !auth?.token || !videoId) return;
  try {
    await fetch(`${c.url}/rest/v1/rpc/tts_ok`, {
      method: 'POST',
      headers: { apikey: c.anonKey, Authorization: `Bearer ${auth.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_video: videoId }),
      signal: AbortSignal.timeout(4000),
    });
  } catch { /* não impede a entrega da locução */ }
}
