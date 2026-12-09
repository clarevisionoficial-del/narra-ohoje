// Login (Supabase Auth) + "Meus vídeos" (Supabase Storage, bucket privado "videos").
// Cada cliente só enxerga a própria pasta: <id do usuário>/arquivo.mp4 (regras em supabase/setup.sql).

const BUCKET = 'videos';
let sb = null;
let session = null;

export const authOn = () => !!sb;
export const currentUser = () => session?.user || null;
/** Chama uma função do banco (ex.: iniciar_video, meu_uso). */
export async function rpc(name, args = {}) {
  if (!sb) return { data: null, error: null };
  return sb.rpc(name, args);
}

/** Cabeçalho para as rotas protegidas (/api/tts e /api/roteiro). */
export async function authHeaders() {
  if (!sb) return {};
  const { data } = await sb.auth.getSession(); // renova o token sozinho se estiver perto de vencer
  session = data.session;
  return session ? { Authorization: `Bearer ${session.access_token}` } : {};
}

/**
 * Liga o login. Resolve quando o usuário estiver logado.
 * @param {{url:string, anonKey:string}|null} cfg vindo de /api/voices
 */
export async function initAuth(cfg, { onLogout } = {}) {
  if (!cfg) return null; // login desligado no servidor
  const gate = document.getElementById('authGate');
  gate.hidden = false;
  document.body.classList.add('locked');
  const wasRecovery = /type=recovery/.test(location.hash); // ler antes: o cliente limpa o #hash
  try {
    const { createClient } = await import('./sbmini.js');
    sb = createClient(cfg.url, cfg.anonKey);
  } catch (e) {
    console.error(e);
    showGateMsg(`Não foi possível iniciar o login (${e.message}). Recarregue a página.`, true);
    return new Promise(() => {}); // fica travado na tela de login
  }

  let recovering = wasRecovery;
  wireGate();

  return new Promise(resolve => {
    let done = false;
    let pollTimer = null;
    const open = s => {
      clearInterval(pollTimer);
      gate.hidden = true; document.body.classList.remove('locked');
      showUserBar();
      if (!done) { done = true; resolve(s.user); }
    };
    const enter = async s => {
      session = s;
      const st = await checkAccess();
      if (st === 'ok') return open(s);
      // Logado, mas a compra ainda não apareceu: tela de espera que confere sozinha
      $('pendingEmail').textContent = s.user?.email || '';
      showForm('pending');
      if (st === 'erro') showGateMsg('Não foi possível conferir seu acesso agora. Tentando de novo…', true);
      clearInterval(pollTimer);
      pollTimer = setInterval(async () => { if (await checkAccess() === 'ok') open(s); }, 15000);
      $('pendingCheck').onclick = async () => {
        const b = $('pendingCheck'); busy(b, true, 'Verificando…');
        const r = await checkAccess();
        busy(b, false, 'Já paguei, verificar agora');
        if (r === 'ok') open(s);
        else showGateMsg(r === 'erro' ? 'Não foi possível conferir agora. Tente de novo.' : 'Ainda não encontramos a compra aprovada para este e-mail.', true);
      };
      $('pendingLogout').onclick = e => { e.preventDefault(); sb.auth.signOut(); };
    };
    sb.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') { recovering = true; showForm('newpass'); return; }
      if (event === 'SIGNED_OUT') { session = null; onLogout?.(); location.reload(); return; }
      if (s && !recovering) enter(s);
    });
    sb.auth.getSession().then(({ data }) => {
      if (recovering) return showForm('newpass');
      if (data.session) enter(data.session); else showForm('login');
    });
    gate._enter = s => { recovering = false; history.replaceState(null, '', location.pathname); enter(s); };
  });
}

/* ------------------------------ Tela de login ------------------------------ */
const $ = id => document.getElementById(id);
function showGateMsg(msg, err = false) { const m = $('authMsg'); m.textContent = msg || ''; m.className = 'auth-msg' + (err ? ' err' : ' ok'); m.hidden = !msg; }
function showForm(which) {
  for (const f of ['login', 'signup', 'forgot', 'newpass', 'pending']) $(`form-${f}`).hidden = f !== which;
  showGateMsg('');
}
/** 'ok' = liberado, 'nao' = sem compra aprovada, 'erro' = não deu para conferir */
async function checkAccess() {
  try {
    const { data, error } = await sb.rpc('meu_acesso');
    if (error) return 'erro';
    return data?.ativo ? 'ok' : 'nao';
  } catch { return 'erro'; }
}
function busy(btn, on, label) { btn.disabled = on; if (label) btn.textContent = label; }

function wireGate() {
  $('form-login').onsubmit = async e => {
    e.preventDefault();
    const btn = e.submitter || $('form-login').querySelector('button');
    busy(btn, true, 'Entrando…');
    const { data, error } = await sb.auth.signInWithPassword({ email: $('authEmail').value.trim(), password: $('authPass').value });
    busy(btn, false, 'Entrar');
    if (error) return showGateMsg(/invalid/i.test(error.message + error.code) ? 'E-mail ou senha incorretos.' : /not.?confirmed/i.test(error.message + error.code) ? 'Confirme seu e-mail pelo link que enviamos e tente de novo.' : error.message, true);
    $('authGate')._enter(data.session);
  };
  $('toSignup').onclick = e => { e.preventDefault(); $('signEmail').value = $('authEmail').value; showForm('signup'); };
  $('toLogin').onclick = e => { e.preventDefault(); showForm('login'); };
  $('form-signup').onsubmit = async e => {
    e.preventDefault();
    const email = $('signEmail').value.trim().toLowerCase(), p1 = $('signPass').value, p2 = $('signPass2').value;
    if (p1.length < 6) return showGateMsg('A senha precisa ter pelo menos 6 caracteres.', true);
    if (p1 !== p2) return showGateMsg('As senhas não são iguais.', true);
    const btn = $('form-signup').querySelector('button');
    busy(btn, true, 'Criando…');
    const { data, error } = await sb.auth.signUp({ email, password: p1, options: { emailRedirectTo: location.origin + location.pathname } });
    busy(btn, false, 'Criar conta');
    if (error) {
      if (/already|registered|exists/i.test(error.message + (error.code || ''))) return showGateMsg('Este e-mail já tem conta. Clique em "Entrar".', true);
      if (/signups? not allowed|signup_disabled|disabled/i.test(error.message + (error.code || ''))) return showGateMsg('O cadastro está fechado no momento. Fale com o suporte.', true);
      return showGateMsg(error.message, true);
    }
    if (data.session) return $('authGate')._enter(data.session);
    // Projeto com confirmação de e-mail ligada
    showForm('login'); $('authEmail').value = email;
    showGateMsg('Conta criada! Confirme pelo link que enviamos para o seu e-mail e depois entre.');
  };
  $('forgotLink').onclick = e => { e.preventDefault(); $('forgotEmail').value = $('authEmail').value; showForm('forgot'); };
  $('backLogin').onclick = e => { e.preventDefault(); showForm('login'); };
  $('form-forgot').onsubmit = async e => {
    e.preventDefault();
    const btn = $('form-forgot').querySelector('button');
    busy(btn, true, 'Enviando…');
    const { error } = await sb.auth.resetPasswordForEmail($('forgotEmail').value.trim(), { redirectTo: location.origin + location.pathname });
    busy(btn, false, 'Enviar link');
    if (error) return showGateMsg(error.message, true);
    showGateMsg('Se o e-mail estiver cadastrado, você vai receber um link para criar uma nova senha.');
  };
  $('form-newpass').onsubmit = async e => {
    e.preventDefault();
    const p1 = $('newPass').value, p2 = $('newPass2').value;
    if (p1.length < 6) return showGateMsg('A senha precisa ter pelo menos 6 caracteres.', true);
    if (p1 !== p2) return showGateMsg('As senhas não são iguais.', true);
    const btn = $('form-newpass').querySelector('button');
    busy(btn, true, 'Salvando…');
    const { data, error } = await sb.auth.updateUser({ password: p1 });
    busy(btn, false, 'Salvar nova senha');
    if (error) return showGateMsg(error.message, true);
    const { data: s } = await sb.auth.getSession();
    $('authGate')._enter(s.session || { user: data.user });
  };
}

function showUserBar() {
  const bar = $('userBar');
  bar.hidden = false;
  $('userEmail').textContent = session?.user?.email || '';
  $('logoutBtn').onclick = () => sb.auth.signOut();
  $('myVideosBtn').onclick = openMyVideos;
}

/* ------------------------------ Meus vídeos ------------------------------ */
const slugify = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase().replace(/^-|-$/g, '').slice(0, 60);

/** Guarda o vídeo gerado na conta do cliente. */
export async function saveVideo(blob, { title, ext }) {
  if (!sb || !session) return null;
  const d = new Date();
  const stamp = d.toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const path = `${session.user.id}/${stamp}_${slugify(title) || 'ofertas'}.${ext}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, upsert: false });
  if (error) throw new Error(/exceeded|too large|size/i.test(error.message)
    ? 'O vídeo ficou grande demais para salvar na nuvem. Baixe pelo botão acima.'
    : `Não foi possível salvar em "Meus vídeos": ${error.message}`);
  return path;
}

function prettyName(name) {
  const m = /^(\d{4})-(\d{2})-(\d{2})-(\d{2})-(\d{2})-\d{2}_(.*)\.(mp4|webm)$/.exec(name);
  if (!m) return { title: name, when: '' };
  const dt = new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]));
  const title = m[6].replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  return { title, when: dt.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) };
}
const fmtSize = b => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`);

async function openMyVideos() {
  const modal = $('videosModal'), list = $('videosList');
  modal.hidden = false;
  $('videosClose').onclick = () => { modal.hidden = true; list.querySelectorAll('video').forEach(v => v.pause()); };
  modal.onclick = e => { if (e.target === modal) $('videosClose').onclick(); };
  list.innerHTML = '<p class="muted">Carregando…</p>';
  const uid = session.user.id;
  const { data, error } = await sb.storage.from(BUCKET).list(uid, { limit: 200, sortBy: { column: 'created_at', order: 'desc' } });
  if (error) { list.innerHTML = ''; const p = document.createElement('p'); p.className = 'auth-msg err'; p.textContent = `Não foi possível carregar seus vídeos: ${error.message}`; list.appendChild(p); return; }
  const files = (data || []).filter(f => /\.(mp4|webm)$/i.test(f.name));
  if (!files.length) { list.innerHTML = '<p class="muted">Você ainda não tem vídeos salvos. Gere um vídeo e ele aparece aqui.</p>'; return; }
  list.innerHTML = '';
  for (const f of files) {
    const path = `${uid}/${f.name}`;
    const { title, when } = prettyName(f.name);
    const row = document.createElement('div'); row.className = 'vrow';
    row.innerHTML = `<div class="vthumb"><button class="vplay" title="Assistir">▶</button></div>
      <div class="vinfo"><b></b><span></span></div>
      <div class="vact"><button class="btn primary small vdl">⬇️ Baixar</button><button class="btn ghost small vdel" title="Excluir">🗑️</button></div>`;
    row.querySelector('b').textContent = title;
    row.querySelector('span').textContent = [when, f.metadata?.size ? fmtSize(f.metadata.size) : ''].filter(Boolean).join(' · ');
    row.querySelector('.vplay').onclick = async () => {
      const { data: u } = await sb.storage.from(BUCKET).createSignedUrl(path, 3600);
      if (!u) return;
      const v = document.createElement('video'); v.src = u.signedUrl; v.controls = true; v.autoplay = true; v.playsInline = true;
      row.querySelector('.vthumb').replaceChildren(v);
    };
    row.querySelector('.vdl').onclick = async () => {
      const ext = f.name.split('.').pop();
      const { data: u, error: e } = await sb.storage.from(BUCKET).createSignedUrl(path, 600, { download: `video-ofertas-${slugify(title) || 'mercado'}.${ext}` });
      if (e) return alert('Não foi possível baixar: ' + e.message);
      const a = document.createElement('a'); a.href = u.signedUrl; a.click();
    };
    row.querySelector('.vdel').onclick = async () => {
      if (!confirm('Excluir este vídeo para sempre?')) return;
      const { error: e } = await sb.storage.from(BUCKET).remove([path]);
      if (e) return alert('Não foi possível excluir: ' + e.message);
      row.remove();
      if (!list.children.length) list.innerHTML = '<p class="muted">Você ainda não tem vídeos salvos.</p>';
    };
    list.appendChild(row);
  }
}

/* ------------------------------ Minhas fotos de produto ------------------------------ */
// Fotos reais que o lojista envia ficam guardadas na conta dele (bucket privado "fotos", uma por produto),
// e voltam automaticamente quando ele escolher o mesmo produto de novo, em qualquer aparelho.
const FOTOS = 'fotos';
export const photoKey = name => slugify(name) || 'produto';
let photoIndex = null; // Set com as chaves salvas

export async function listMyPhotos() {
  if (!sb || !session) return new Set();
  if (photoIndex) return photoIndex;
  const { data, error } = await sb.storage.from(FOTOS).list(session.user.id, { limit: 1000 });
  photoIndex = new Set(error ? [] : (data || []).filter(f => /\.png$/i.test(f.name)).map(f => f.name.replace(/\.png$/i, '')));
  return photoIndex;
}

export async function saveMyPhoto(name, blob) {
  if (!sb || !session) return false;
  const key = photoKey(name);
  const { error } = await sb.storage.from(FOTOS).upload(`${session.user.id}/${key}.png`, blob, { contentType: 'image/png', upsert: true });
  if (error) { console.warn('Foto não salva na conta:', error.message); return false; }
  (await listMyPhotos()).add(key);
  return true;
}

/** Devolve a foto salva (data URL) para o nome do produto, ou null. */
export async function loadMyPhoto(name) {
  if (!sb || !session) return null;
  const key = photoKey(name);
  if (!(await listMyPhotos()).has(key)) return null;
  const { data } = await sb.storage.from(FOTOS).createSignedUrl(`${session.user.id}/${key}.png`, 600);
  if (!data) return null;
  try {
    const blob = await (await fetch(data.signedUrl)).blob();
    return await new Promise((ok, err) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = err; r.readAsDataURL(blob); });
  } catch { return null; }
}

export async function deleteMyPhoto(name) {
  if (!sb || !session) return;
  const key = photoKey(name);
  await sb.storage.from(FOTOS).remove([`${session.user.id}/${key}.png`]);
  (await listMyPhotos()).delete(key);
}
