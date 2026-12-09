// Cliente mínimo do Supabase (Auth + Storage + RPC) feito só com fetch.
// Sem depender de CDN: o login funciona mesmo se a internet/antivírus/rede bloquear cdn.jsdelivr.net.
// Imita a parte da API do supabase-js que o site usa.

const KEY = 'ofv-session';

export function createClient(url, anonKey) {
  if (!/^https?:\/\//.test(url || '')) throw new Error('SUPABASE_URL inválida');
  if (!anonKey) throw new Error('SUPABASE_ANON_KEY ausente');
  url = url.replace(/\/+$/, '');
  const subs = [];
  let session = load();
  let refreshing = null;

  const fire = (ev, s) => subs.forEach(cb => { try { cb(ev, s); } catch (e) { console.error(e); } });
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } }
  function store(s) {
    session = s;
    try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* sem storage */ }
  }
  const toSession = j => j?.access_token ? {
    access_token: j.access_token, refresh_token: j.refresh_token, token_type: 'bearer',
    expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: j.user,
  } : null;
  const errOf = (j, status) => ({ message: j?.error_description || j?.msg || j?.message || j?.error || `Erro ${status}`, code: j?.error_code || j?.code, status });

  async function call(path, { method = 'GET', body, auth = false, headers = {}, raw = false } = {}) {
    const h = { apikey: anonKey, ...headers };
    if (body !== undefined && !(body instanceof Blob)) h['Content-Type'] = 'application/json';
    if (auth) {
      const s = await getSessionFresh();
      h.Authorization = `Bearer ${s ? s.access_token : anonKey}`;
    }
    let r;
    try {
      r = await fetch(url + path, { method, headers: h, body: body === undefined ? undefined : body instanceof Blob ? body : JSON.stringify(body) });
    } catch {
      console.error('Falha de rede ao chamar', url + path);
      return { error: { message: `Sem conexão com o servidor de login (${new URL(url).host}). Verifique a internet.` } };
    }
    if (raw) return { response: r };
    const text = await r.text();
    let j = null; try { j = text ? JSON.parse(text) : null; } catch { j = { message: text }; }
    return r.ok ? { data: j } : { error: errOf(j, r.status) };
  }

  async function refresh() {
    if (!session?.refresh_token) return null;
    if (!refreshing) {
      refreshing = (async () => {
        const { data, error } = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh_token } });
        if (error) {
          if (error.status && error.status < 500) { store(null); fire('SIGNED_OUT', null); }
          return null;
        }
        store(toSession(data)); fire('TOKEN_REFRESHED', session);
        return session;
      })().finally(() => { refreshing = null; });
    }
    return refreshing;
  }
  async function getSessionFresh() {
    if (!session) return null;
    if (session.expires_at - 60 < Date.now() / 1000) return refresh();
    return session;
  }

  // Link de "esqueci minha senha" / confirmação: #access_token=...&type=recovery
  if (/access_token=/.test(location.hash)) {
    const p = new URLSearchParams(location.hash.slice(1));
    const s = toSession({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: +p.get('expires_in') || 3600, expires_at: +p.get('expires_at') || undefined });
    if (s) {
      store(s);
      history.replaceState(null, '', location.pathname + location.search);
      const type = p.get('type');
      setTimeout(async () => {
        const { data } = await call('/auth/v1/user', { auth: true });
        if (data) { session.user = data; store(session); }
        fire(type === 'recovery' ? 'PASSWORD_RECOVERY' : 'SIGNED_IN', session);
      }, 0);
    }
  }

  const auth = {
    async getSession() { return { data: { session: await getSessionFresh() } }; },
    onAuthStateChange(cb) { subs.push(cb); return { data: { subscription: { unsubscribe() { subs.splice(subs.indexOf(cb), 1); } } } }; },
    async signInWithPassword({ email, password }) {
      const { data, error } = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
      if (error) return { data: {}, error };
      store(toSession(data)); fire('SIGNED_IN', session);
      return { data: { session, user: session.user }, error: null };
    },
    async signUp({ email, password, options = {} }) {
      const q = options.emailRedirectTo ? `?redirect_to=${encodeURIComponent(options.emailRedirectTo)}` : '';
      const { data, error } = await call(`/auth/v1/signup${q}`, { method: 'POST', body: { email, password } });
      if (error) return { data: {}, error };
      const s = toSession(data);
      if (s) { store(s); fire('SIGNED_IN', s); return { data: { session: s, user: s.user }, error: null }; }
      // Confirmação de e-mail ligada: volta só o usuário
      if (Array.isArray(data?.identities) && data.identities.length === 0) {
        return { data: {}, error: { message: 'User already registered', code: 'user_already_exists' } };
      }
      return { data: { session: null, user: data }, error: null };
    },
    async signOut() {
      if (session) await call('/auth/v1/logout', { method: 'POST', auth: true, body: {} });
      store(null); fire('SIGNED_OUT', null);
      return { error: null };
    },
    async resetPasswordForEmail(email, { redirectTo } = {}) {
      const q = redirectTo ? `?redirect_to=${encodeURIComponent(redirectTo)}` : '';
      const { error } = await call(`/auth/v1/recover${q}`, { method: 'POST', body: { email } });
      return { data: {}, error: error || null };
    },
    async updateUser(attrs) {
      const { data, error } = await call('/auth/v1/user', { method: 'PUT', auth: true, body: attrs });
      if (error) return { data: {}, error };
      if (session) { session.user = data; store(session); fire('USER_UPDATED', session); }
      return { data: { user: data }, error: null };
    },
  };

  async function rpc(name, args = {}) {
    const { data, error } = await call(`/rest/v1/rpc/${name}`, { method: 'POST', auth: true, body: args });
    return { data: error ? null : data, error: error || null };
  }

  const enc = p => p.split('/').map(encodeURIComponent).join('/');
  const storage = {
    from(bucket) {
      return {
        async upload(path, blob, { contentType, upsert = false } = {}) {
          const { data, error } = await call(`/storage/v1/object/${bucket}/${enc(path)}`, {
            method: 'POST', auth: true, body: blob,
            headers: { 'Content-Type': contentType || blob.type || 'application/octet-stream', 'x-upsert': String(upsert), 'cache-control': '3600' },
          });
          return { data: error ? null : { path, ...data }, error: error || null };
        },
        async list(prefix = '', { limit = 100, offset = 0, sortBy = { column: 'name', order: 'asc' } } = {}) {
          const { data, error } = await call(`/storage/v1/object/list/${bucket}`, { method: 'POST', auth: true, body: { prefix, limit, offset, sortBy } });
          return { data: error ? null : data, error: error || null };
        },
        async createSignedUrl(path, expiresIn, { download } = {}) {
          const { data, error } = await call(`/storage/v1/object/sign/${bucket}/${enc(path)}`, { method: 'POST', auth: true, body: { expiresIn } });
          if (error) return { data: null, error };
          let signedUrl = url + '/storage/v1' + (data.signedURL || data.signedUrl);
          if (download) signedUrl += `&download=${encodeURIComponent(download === true ? '' : download)}`;
          return { data: { signedUrl }, error: null };
        },
        async remove(paths) {
          const { data, error } = await call(`/storage/v1/object/${bucket}`, { method: 'DELETE', auth: true, body: { prefixes: paths } });
          return { data: error ? null : data, error: error || null };
        },
      };
    },
  };

  return { auth, rpc, storage };
}
