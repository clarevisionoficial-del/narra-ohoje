// Login dos clientes (Supabase Auth).
// Variáveis no servidor: SUPABASE_URL e SUPABASE_ANON_KEY (a "anon public key", que é pública por natureza).
// Sem essas variáveis o site funciona sem login (modo de desenvolvimento).
// Com elas, /api/tts e /api/roteiro só respondem para quem está logado: ninguém de fora gasta seus créditos.

const cache = new Map(); // token -> { user, exp }
const CACHE_MS = 5 * 60 * 1000;

export function authConfig() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = (process.env.SUPABASE_ANON_KEY || '').trim();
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
  if (hit && hit.exp > Date.now()) return { ok: true, user: hit.user };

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

  if (cache.size > 2000) cache.clear();
  cache.set(token, { user: { id: user.id, email: user.email }, exp: Date.now() + CACHE_MS });
  return { ok: true, user: { id: user.id, email: user.email } };
}
