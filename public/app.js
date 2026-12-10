import { PRESET_PRODUCTS, THEMES, UNITS, NICHES, PRICE_STYLES } from './data.js';
import { initAuth, authHeaders, saveVideo, authOn, rpc, saveMyPhoto, loadMyPhoto, deleteMyPhoto } from './auth.js';
import { removeBackground } from './recorte.js';
import { searchBrandPhotos, loadBrandImage, autoBrandPhoto } from './fotomarca.js';
import { W, H, buildTimeline, drawFrame, drawPriceTag, parsePrice, priceWords, getTheme, productLine, introLine, outroLine, validProducts } from './render.js';

const $ = id => document.getElementById(id);
const MAX_PRODUCTS = 15;
const STORAGE_KEY = 'ofertas-video-v1';
const THEME_ICONS = { 'natal-classico': '🎄', 'natal-verde': '🎅', 'noite-feliz': '🌙', 'natal-dourado': '✨', 'natal-candy': '🍬', ofertao: '🔥', hortifruti: '🥬', acougue: '🥩' };

/* ------------------------------ Estado ------------------------------ */
const defaultState = () => ({
  store: { name: '', phone: '', address: '', validity: '', logo: null },
  themeId: 'natal-classico', customBg: null, title: '', niche: 'mercado', priceStyle: 'classico',
  products: [], voiceId: null, introText: '', outroText: '',
});
let state = load();
const assets = { logo: null, bg: null, themeBg: null, photos: new Map() };
let voices = [];
let demoMode = false;
let aiOn = false;

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (s && s.store && Array.isArray(s.products)) return { ...defaultState(), ...s, store: { ...defaultState().store, ...s.store } };
  } catch { /* sem armazenamento */ }
  return defaultState();
}
let saveTimer;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state, (k, v) => (k === 'photoOrig' ? undefined : v))); }
    catch {
      try { // sem espaço: salva sem as fotos dos produtos
        const strip = list => (list || []).map(p => ({ ...p, photo: null, photoOrig: undefined, photoCredit: null }));
        const byNiche = Object.fromEntries(Object.entries(state.byNiche || {}).map(([k, v]) => [k, strip(v)]));
        const lite = { ...state, products: strip(state.products), byNiche };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(lite));
      } catch { /* ignora */ }
    }
  }, 400);
}
function changed() { save(); refreshTimeline(); updateScript(); updateCounts(); }

const uid = () => Math.random().toString(36).slice(2, 9);

/* ------------------------------ Imagens ------------------------------ */
function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
async function fileToDataURL(file, max, keepAlpha) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const s = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return keepAlpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.86);
  } finally { URL.revokeObjectURL(url); }
}
const imgCache = new Map();
function cachedImage(src) {
  if (!imgCache.has(src)) imgCache.set(src, loadImage(src).catch(() => null));
  return imgCache.get(src);
}
async function loadProductAsset(p) {
  const src = p.photo || p.img;
  if (!src) { assets.photos.delete(p.id); return; }
  const img = await cachedImage(src);
  if (img) assets.photos.set(p.id, img);
}
async function syncAssets() {
  assets.logo = state.store.logo ? await loadImage(state.store.logo).catch(() => null) : null;
  assets.bg = state.customBg ? await loadImage(state.customBg).catch(() => null) : null;
  await syncThemeBg();
  // Vídeos salvos na versão antiga (com ícones): associa a foto do produto pronto pelo nome
  for (const p of state.products) {
    if (!p.img && !p.photo) { const m = PRESET_PRODUCTS.find(x => x.name === p.name); if (m) p.img = m.img; }
  }
  await Promise.all(state.products.map(loadProductAsset));
}

/* ------------------------------ Loja ------------------------------ */
function initStore() {
  const map = { storeName: 'name', storePhone: 'phone', storeAddress: 'address', storeValidity: 'validity' };
  for (const [id, key] of Object.entries(map)) {
    $(id).value = state.store[key] || '';
    $(id).addEventListener('input', e => { state.store[key] = e.target.value; changed(); });
  }
  $('videoTitle').value = state.title || '';
  $('videoTitle').addEventListener('input', e => { state.title = e.target.value; changed(); });
  $('logoInput').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    state.store.logo = await fileToDataURL(f, 800, true);
    assets.logo = await loadImage(state.store.logo);
    showLogo(); changed(); e.target.value = '';
  });
  $('removeLogo').addEventListener('click', e => {
    e.preventDefault();
    if (!confirm('Excluir a logo?')) return;
    state.store.logo = null; assets.logo = null;
    state.store.logoX = 0; state.store.logoY = 0; state.store.logoScale = 1; syncLogoUi();
    $('logoInput').value = ''; // permite escolher o mesmo arquivo de novo
    showLogo(); changed();
  });
  $('changeLogo').addEventListener('click', e => { e.preventDefault(); $('logoInput').value = ''; $('logoInput').click(); });
  // Tamanho e posição da logo
  const syncLogoUi = () => {
    const pct = Math.round((Number(state.store.logoScale) || 1) * 100);
    $('logoScale').value = pct; $('logoScaleVal').textContent = pct + '%';
  };
  $('logoScale').addEventListener('input', e => { state.store.logoScale = e.target.value / 100; syncLogoUi(); changed(); });
  document.querySelectorAll('.nudge .icon-btn').forEach(b => b.addEventListener('click', () => {
    state.store.logoX = (Number(state.store.logoX) || 0) + Number(b.dataset.dx);
    state.store.logoY = (Number(state.store.logoY) || 0) + Number(b.dataset.dy);
    changed();
  }));
  $('logoReset').addEventListener('click', () => { state.store.logoX = 0; state.store.logoY = 0; state.store.logoScale = 1; syncLogoUi(); changed(); });
  syncLogoUi();
  // Arrastar a logo direto na prévia
  const cv = $('previewCanvas');
  let drag = null;
  cv.addEventListener('pointerdown', e => {
    if (rendering) return;
    const r = cv.getBoundingClientRect();
    drag = { x: e.clientX, y: e.clientY, k: W / r.width, ox: Number(state.store.logoX) || 0, oy: Number(state.store.logoY) || 0 };
    cv.setPointerCapture(e.pointerId); cv.classList.add('dragging');
  });
  cv.addEventListener('pointermove', e => {
    if (!drag) return;
    state.store.logoX = Math.round(drag.ox + (e.clientX - drag.x) * drag.k);
    state.store.logoY = Math.round(drag.oy + (e.clientY - drag.y) * drag.k);
  });
  const endDrag = () => { if (drag) { drag = null; cv.classList.remove('dragging'); changed(); } };
  cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
  showLogo();
}
function showLogo() {
  const has = !!state.store.logo;
  $('logoImg').hidden = !has; $('logoHint').hidden = has;
  $('logoActions').hidden = !has; $('logoAdjust').hidden = !has;
  if (has) $('logoImg').src = state.store.logo;
}

/* ------------------------------ Temas ------------------------------ */
let themeBgSrc = null;
async function syncThemeBg() {
  const t = THEMES.find(x => x.id === state.themeId);
  const src = t?.img || null;
  if (src === themeBgSrc) return;
  themeBgSrc = src;
  const img = src ? await loadImage(src).catch(() => null) : null;
  if (themeBgSrc === src) { assets.themeBg = img; changed(); }
}
const THEMES_FIRST = 8;
let themesAll = false;
function renderThemes() {
  const box = $('themes'); box.innerHTML = '';
  syncThemeBg();
  const selIdx = THEMES.findIndex(t => t.id === state.themeId);
  const list = themesAll ? THEMES : THEMES.filter((t, i) => i < THEMES_FIRST || i === selIdx);
  for (const t of list) {
    const b = document.createElement('button');
    b.className = 'theme' + (state.themeId === t.id ? ' on' : '');
    const bg = t.img ? `url(${t.img}) center/cover`
      : t.type === 'candy'
      ? `repeating-linear-gradient(45deg, ${t.c1} 0 14px, #fff 14px 28px)`
      : t.type === 'rays' ? `repeating-conic-gradient(${t.c1} 0 10deg, ${t.c2} 10deg 20deg)`
      : `radial-gradient(circle at 50% 40%, ${t.c1}, ${t.c2})`;
    b.innerHTML = `<div class="sw" style="background:${bg}">${t.natal ? '<span class="tag">NATAL</span>' : ''}${THEME_ICONS[t.id] || ''}</div><div class="nm">${t.name}</div>`;
    b.onclick = () => { state.themeId = t.id; renderThemes(); renderPriceStyles(); changed(); };
    box.appendChild(b);
  }
  const up = document.createElement('label');
  up.className = 'theme upload' + (state.themeId === 'custom' ? ' on' : '');
  up.innerHTML = state.customBg
    ? `<div class="sw" style="background:url(${state.customBg}) center/cover"></div><div class="nm">Minha imagem</div>`
    : `<div class="sw">+ Enviar fundo</div><div class="nm">Minha imagem</div>`;
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true;
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    state.customBg = await fileToDataURL(f, 1400, false);
    assets.bg = await loadImage(state.customBg);
    state.themeId = 'custom'; renderThemes(); changed();
  };
  up.appendChild(inp);
  up.addEventListener('click', e => { if (state.customBg && state.themeId !== 'custom' && e.target !== inp) { e.preventDefault(); state.themeId = 'custom'; renderThemes(); changed(); } });
  box.appendChild(up);
  if (THEMES.length > THEMES_FIRST) {
    const more = document.createElement('button');
    more.type = 'button'; more.className = 'btn small ghost-dark themes-more';
    more.textContent = themesAll ? 'Ver menos fundos ▴' : `Ver mais fundos (${THEMES.length - THEMES_FIRST}) ▾`;
    more.onclick = () => { themesAll = !themesAll; renderThemes(); };
    box.appendChild(more);
  }
}

/* ------------------------------ Tipo de loja ------------------------------ */
const currentNiche = () => NICHES.find(n => n.id === state.niche) || NICHES[0];
function renderNiches() {
  const box = $('niches'); box.innerHTML = '';
  for (const n of NICHES) {
    const b = document.createElement('button');
    b.className = 'niche' + (n.id === currentNiche().id ? ' on' : '');
    b.innerHTML = `<span>${n.icon}</span>${n.name}`;
    b.onclick = async () => {
      if (n.id === currentNiche().id) return;
      // Cada ramo guarda a própria lista de produtos: trocar de ramo troca a prévia inteira
      state.byNiche = state.byNiche || {};
      state.byNiche[currentNiche().id] = state.products;
      state.niche = n.id; activeCat = n.cats[0]; $('presetSearch').value = '';
      state.products = state.byNiche[n.id] || [];
      delete state.byNiche[n.id];
      renderNiches(); renderCats(); renderPresets(); renderProducts();
      previewStart = performance.now(); focusId = null;
      await Promise.all([loadDemo(), Promise.all(state.products.map(loadProductAsset))]);
      changed();
    };
    box.appendChild(b);
  }
}
// Produtos de exemplo do segmento: aparecem na prévia enquanto o lojista não adiciona os dele
let demoProducts = [];
async function loadDemo() {
  demoProducts = currentNiche().demo.map(([id, price, old]) => {
    const pr = PRESET_PRODUCTS.find(x => x.id === id);
    return { id: 'demo-' + id, name: pr.name, img: pr.img, unit: pr.unit, price, oldPrice: old || '', promo: !!old, photo: null };
  });
  await Promise.all(demoProducts.map(loadProductAsset));
}
function viewState() {
  return validProducts(state).length ? state : { ...state, products: demoProducts };
}

/* ------------------------------ Selo do preço ------------------------------ */
function renderPriceStyles() {
  const box = $('priceStyles'); box.innerHTML = '';
  const theme = getTheme(state);
  for (const st of PRICE_STYLES) {
    const b = document.createElement('button');
    b.className = 'pstyle' + (state.priceStyle === st.id ? ' on' : '');
    const c = document.createElement('canvas'); c.width = 300; c.height = 190;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(150, 95, 10, 150, 95, 200);
    g.addColorStop(0, theme.c1); g.addColorStop(1, theme.c2);
    x.fillStyle = g; x.fillRect(0, 0, 300, 190);
    x.save(); x.translate(150, 112); x.scale(0.26, 0.26);
    drawPriceTag(x, { styleId: st.id, theme, price: 9.99, unit: '', isPromo: false, t: 1.2 });
    x.restore();
    b.appendChild(c);
    const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = st.name; b.appendChild(nm);
    b.onclick = () => { state.priceStyle = st.id; renderPriceStyles(); changed(); };
    box.appendChild(b);
  }
}

/* ------------------------------ Produtos ------------------------------ */
let activeCat = 'Ceia de Natal';
function renderCats() {
  const cats = currentNiche().cats;
  if (!cats.includes(activeCat)) activeCat = cats[0];
  $('cats').innerHTML = '';
  for (const c of cats) {
    const b = document.createElement('button');
    b.className = 'cat' + (c === activeCat && !$('presetSearch').value ? ' on' : '');
    b.textContent = c;
    b.onclick = () => { activeCat = c; $('presetSearch').value = ''; renderCats(); renderPresets(); };
    $('cats').appendChild(b);
  }
}
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function renderPresets() {
  const q = norm($('presetSearch').value.trim());
  const nicheCats = currentNiche().cats;
  const list = q ? PRESET_PRODUCTS.filter(p => nicheCats.includes(p.cat) && norm(p.name).includes(q)) : PRESET_PRODUCTS.filter(p => p.cat === activeCat);
  const box = $('presets'); box.innerHTML = '';
  const names = new Set(state.products.map(p => p.name));
  const key = `${currentNiche().id}|${activeCat}|${q}`;
  if (key !== presetKey) { presetKey = key; presetShown = PRESETS_FIRST; }
  for (const p of list.slice(0, presetShown)) {
    const b = document.createElement('button');
    b.className = 'preset' + (names.has(p.name) ? ' added' : '');
    b.innerHTML = `<img src="${p.img}" alt="" loading="lazy"><span>${p.name}</span>`;
    b.onclick = () => addProduct({ id: p.id, name: p.name, img: p.img, unit: p.unit });
    box.appendChild(b);
  }
  if (!list.length) box.innerHTML = `<p class="empty" style="margin:4px 0">Nada encontrado. Use “+ Produto novo”.</p>`;
  // "Ver mais": mostra poucos de cada vez para a página não ficar enorme
  const more = $('presetsMore');
  const rest = list.length - presetShown;
  more.hidden = rest <= 0;
  more.textContent = `Ver mais produtos (${rest}) ▾`;
  $('presetsLess').hidden = presetShown <= PRESETS_FIRST || list.length <= PRESETS_FIRST;
}
const PRESETS_FIRST = 12, PRESETS_STEP = 24;
let presetShown = PRESETS_FIRST, presetKey = '';
document.getElementById('presetsMore').onclick = () => { presetShown += PRESETS_STEP; renderPresets(); };
document.getElementById('presetsLess').onclick = () => {
  presetShown = PRESETS_FIRST; renderPresets();
  document.getElementById('presets').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};
function addProduct(base) {
  if (state.products.length >= MAX_PRODUCTS) return showError(`Máximo de ${MAX_PRODUCTS} produtos por vídeo.`);
  const p = { id: uid(), name: base.name || '', img: base.img || null, emoji: '🛒', unit: base.unit || 'un', price: '', oldPrice: '', promo: false, photo: null, customLine: '' };
  state.products.push(p);
  loadProductAsset(p).then(refreshTimeline);
  renderProducts(); renderPresets(); changed();
  if (p.name) (async () => {
    // 1º: foto que o próprio lojista já usou antes para este produto
    const d = await loadMyPhoto(p.name).catch(() => null);
    if (d && !p.photo && state.products.includes(p)) { p.photo = d; p.photoCut = true; await loadProductAsset(p); renderProducts(); changed(); return; }
    // 2º: foto real da embalagem da marca, quando a base aberta tem o produto certo
    if (!base.id || p.photo || /produtos\/(marca\/|coca-cola)/.test(base.img || '')) return; // já tem a foto oficial
    const it = await autoBrandPhoto(p.name).catch(() => null);
    if (it && !p.photo && state.products.includes(p)) await applyBrandPhoto(p, it, { silent: true });
  })();
  const row = document.querySelector(`[data-id="${p.id}"]`);
  row?.querySelector(base.name ? '.in-price' : '.in-name')?.focus();
  row?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function renderProducts() {
  const ul = $('products'); ul.innerHTML = '';
  state.products.forEach((p, i) => {
    const li = document.createElement('li'); li.className = 'prod'; li.dataset.id = p.id;
    const unitOpts = Object.entries(UNITS).map(([k, u]) => `<option value="${k}" ${p.unit === k ? 'selected' : ''}>por ${u.label}</option>`).join('');
    li.innerHTML = `
      <label class="thumb${p.photo || !p.img ? '' : ' cut'}${p.photo ? ' real' : ''}" title="Usar foto real do produto">${p.photo || p.img ? `<img src="${p.photo || p.img}" alt="">` : p.emoji}<small>${p.photoCredit ? 'foto da marca' : p.photo ? 'sua foto' : '📷 trocar'}</small><input type="file" accept="image/*" hidden></label>
      <div class="prod-main">
        <div class="prod-row">
          <input class="in-name" placeholder="Nome do produto" maxlength="40">
          <div class="price-in"><span>R$</span><input class="in-price" inputmode="decimal" placeholder="0,00" maxlength="10"></div>
        </div>
        <div class="prod-row2">
          <select class="in-unit">${unitOpts}</select>
          <label class="promo-toggle"><input type="checkbox" class="in-promo" ${p.promo ? 'checked' : ''}> Em promoção</label>
        </div>
        <div class="photo-row">
          <button class="btn small photo-btn in-brand" type="button">🔎 Foto da marca</button>
          <label class="btn small photo-btn">📷 ${p.photo ? 'Trocar foto' : 'Sua foto'}<input type="file" accept="image/*" class="in-photo" hidden></label>
          ${p.photoOrig ? `<button class="btn small ghost-dark in-cut" type="button">${p.photoCut ? '↩️ Manter o fundo' : '✂️ Tirar o fundo'}</button>` : ''}
          ${p.photo ? '<button class="link in-unphoto" type="button">Voltar à foto padrão</button>' : ''}
        </div>
        <div class="old-price price-in" ${p.promo ? '' : 'hidden'}><span>De</span><input class="in-old" inputmode="decimal" placeholder="Preço antigo (ex.: 15,99)" maxlength="10" style="padding-left:40px"></div>
      </div>
      <div class="prod-actions">
        <button class="icon-btn up" title="Subir">▲</button>
        <button class="icon-btn down" title="Descer">▼</button>
        <button class="icon-btn del" title="Remover">✕</button>
      </div>`;
    const q = s => li.querySelector(s);
    q('.in-name').value = p.name; q('.in-price').value = p.price; q('.in-old').value = p.oldPrice;
    q('.in-name').oninput = e => { p.name = e.target.value; changed(); };
    q('.in-price').oninput = e => { p.price = e.target.value; changed(); };
    q('.in-old').oninput = e => { p.oldPrice = e.target.value; changed(); };
    q('.in-unit').onchange = e => { p.unit = e.target.value; changed(); };
    q('.in-promo').onchange = e => { p.promo = e.target.checked; q('.old-price').hidden = !p.promo; if (p.promo) q('.in-old').focus(); changed(); };
    const pick = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await usePhoto(p, f); };
    q('.thumb input').onchange = pick;
    q('.in-photo').onchange = pick;
    if (q('.in-cut')) q('.in-cut').onclick = () => togglePhotoCut(p);
    q('.in-brand').onclick = () => openBrandSearch(p);
    if (q('.in-unphoto')) q('.in-unphoto').onclick = async () => {
      p.photo = null; p.photoOrig = undefined; p.photoCut = false; p.photoCredit = null;
      assets.photos.delete(p.id); await loadProductAsset(p); renderProducts(); changed();
      if (p.name) deleteMyPhoto(p.name).catch(() => {});
    };
    q('.up').onclick = () => { if (i > 0) { [state.products[i - 1], state.products[i]] = [state.products[i], state.products[i - 1]]; renderProducts(); changed(); } };
    q('.down').onclick = () => { if (i < state.products.length - 1) { [state.products[i + 1], state.products[i]] = [state.products[i], state.products[i + 1]]; renderProducts(); changed(); } };
    q('.del').onclick = () => { state.products.splice(i, 1); assets.photos.delete(p.id); renderProducts(); renderPresets(); changed(); };
    li.addEventListener('focusin', () => focusProduct(p.id));
    li.addEventListener('click', () => focusProduct(p.id));
    ul.appendChild(li);
  });
  updateCounts();
}
/* Foto real do produto: recorta o fundo sozinho e guarda na conta do lojista */
const dataUrlToBlob = async d => (await fetch(d)).blob();
async function usePhoto(p, file) {
  if (!/^image\//.test(file.type || 'image/')) return showError('Escolha um arquivo de imagem (foto).');
  const row = document.querySelector(`[data-id="${p.id}"]`);
  row?.classList.add('busy');
  try {
    const orig = await fileToDataURL(file, 1200, false);
    const img = await loadImage(orig);
    const r = removeBackground(img, 900);
    p.photoOrig = orig; p.photoCredit = null;
    p.photoCut = r.ok;
    p.photo = r.ok ? r.canvas.toDataURL('image/png') : await fileToDataURL(file, 900, false);
    assets.photos.set(p.id, await loadImage(p.photo));
    renderProducts(); changed();
    if (!r.ok) showError('Não deu para tirar o fundo dessa foto sozinho (o fundo é muito parecido com o produto). A foto foi usada inteira. Dica: fotografe o produto em cima de uma mesa ou parede lisa.');
    await rememberPhoto(p);
  } catch (e) {
    showError('Não foi possível usar essa foto. Tente outra imagem.');
  } finally { document.querySelector(`[data-id="${p.id}"]`)?.classList.remove('busy'); }
}
async function togglePhotoCut(p) {
  if (!p.photoOrig) return;
  const img = await loadImage(p.photoOrig);
  if (p.photoCut) { p.photo = p.photoOrig; p.photoCut = false; }
  else {
    const r = removeBackground(img, 900);
    if (!r.ok) return showError('Não deu para tirar o fundo dessa foto sozinho. Tente uma foto com fundo liso.');
    p.photo = r.canvas.toDataURL('image/png'); p.photoCut = true;
  }
  assets.photos.set(p.id, await loadImage(p.photo));
  renderProducts(); changed();
  rememberPhoto(p);
}
async function rememberPhoto(p) {
  if (!p.name || !p.photo || p.photoCredit || !authOn()) return; // fotos da base aberta não precisam ser guardadas
  const img = await loadImage(p.photo);
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  c.getContext('2d').drawImage(img, 0, 0);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/png'));
  if (blob && blob.size < 3e6) saveMyPhoto(p.name, blob).catch(() => {});
}

/* Foto real da embalagem da marca (bases abertas Open Food Facts e afins) */
async function applyBrandPhoto(p, it, { silent } = {}) {
  try {
    const img = await loadBrandImage(it.img);
    const c = document.createElement('canvas');
    const sc = Math.min(1, 1200 / Math.max(img.width, img.height));
    c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const orig = c.toDataURL('image/jpeg', 0.9);
    const r = removeBackground(c, 900);
    p.photoOrig = orig; p.photoCut = r.ok; p.photoCredit = it.source || 'Open Food Facts';
    p.photo = r.ok ? r.canvas.toDataURL('image/png') : orig;
    assets.photos.set(p.id, await loadImage(p.photo));
    renderProducts(); changed();
    return true;
  } catch (e) {
    if (!silent) showError('Não foi possível carregar essa foto. Escolha outra.');
    return false;
  }
}
let brandTarget = null;
function openBrandSearch(p) {
  brandTarget = p;
  const m = $('brandModal'); m.hidden = false;
  $('brandQuery').value = p.name || '';
  $('brandFor').textContent = p.name ? `para "${p.name}"` : '';
  runBrandSearch();
  setTimeout(() => $('brandQuery').focus(), 50);
}
async function runBrandSearch() {
  const q = $('brandQuery').value.trim(), box = $('brandResults');
  if (q.length < 2) { box.innerHTML = '<p class="muted">Digite a marca e o produto. Ex.: Coca-Cola 2L, Arroz Tio João, Papel Higiênico Neve.</p>'; return; }
  box.innerHTML = '<p class="muted">Procurando fotos reais…</p>';
  try {
    const items = await searchBrandPhotos(q);
    if ($('brandQuery').value.trim() !== q) return;
    if (!items.length) { box.innerHTML = '<p class="muted">Nenhuma foto encontrada para essa busca. Tente escrever só a marca e o tipo (ex.: "Neve papel higiênico") ou use "📷 Sua foto".</p>'; return; }
    box.innerHTML = '';
    for (const it of items) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'brand-item';
      b.innerHTML = '<img loading="lazy" alt=""><b></b><small></small>';
      b.querySelector('img').src = it.thumb;
      b.querySelector('b').textContent = [it.brand, it.name].filter(Boolean).join(' · ') || 'Produto';
      b.querySelector('small').textContent = it.qty || '';
      b.onclick = async () => {
        if (!brandTarget) return;
        b.classList.add('busy'); b.disabled = true;
        const ok = await applyBrandPhoto(brandTarget, it);
        b.classList.remove('busy'); b.disabled = false;
        if (ok) $('brandModal').hidden = true;
      };
      box.appendChild(b);
    }
  } catch (e) { box.innerHTML = ''; const pe = document.createElement('p'); pe.className = 'auth-msg err'; pe.textContent = e.message; box.appendChild(pe); }
}
function setupBrandModal() {
  let t;
  $('brandQuery').addEventListener('input', () => { clearTimeout(t); t = setTimeout(runBrandSearch, 450); });
  $('brandClose').onclick = () => { $('brandModal').hidden = true; };
  $('brandModal').onclick = e => { if (e.target === $('brandModal')) $('brandModal').hidden = true; };
}

function updateCounts() {
  const n = state.products.length;
  $('prodCount').textContent = n ? `(${n}/${MAX_PRODUCTS})` : '';
  $('emptyProducts').hidden = n > 0;
}

/* ------------------------------ Vozes ------------------------------ */
let samplePlayer = null;
let serverCfg = null;
async function loadConfig() {
  try { serverCfg = await (await fetch('api/voices')).json(); } catch { serverCfg = null; }
  return serverCfg;
}
async function initVoices() {
  try {
    const j = serverCfg || await loadConfig();
    if (!j) throw new Error('sem config');
    voices = j.voices || [];
    demoMode = !!j.demo;
    aiOn = !!j.ai;
  } catch {
    showError('Não foi possível carregar as vozes. Verifique se o servidor está rodando.');
  }
  $('demoNote').hidden = !demoMode;
  $('demoAlert').hidden = !demoMode;
  if (!aiOn) $('aiHint').innerHTML = '⚠️ A IA ainda não está ligada no servidor (falta a chave <code>OPENAI_API_KEY</code>).';
  if (!state.voiceId || !voices.some(v => v.id === state.voiceId)) state.voiceId = voices[0]?.id || null;
  renderVoices();
}
function renderVoices() {
  const box = $('voices'); box.innerHTML = '';
  const hasTop = voices.some(v => v.top);
  let lastTop = null;
  for (const v of voices) {
    if (hasTop && !!v.top !== lastTop) {
      lastTop = !!v.top;
      const h = document.createElement('div'); h.className = 'voices-head';
      h.textContent = v.top ? '⭐ Mais usadas no Brasil' : 'Outras vozes';
      box.appendChild(h);
    }
    const fem = /fem/i.test(v.gender || '');
    const d = document.createElement('div');
    d.className = 'voice' + (state.voiceId === v.id ? ' on' : '');
    d.innerHTML = `<div class="av" style="background:${fem ? '#ffe3ec' : '#e3efff'}">${fem ? '👩' : '👨'}</div>
      <div class="vt"><b>${v.name}${v.top ? ' <i class="hot">TOP</i>' : ''}</b><span>${v.gender || ''} · ${v.style || ''}</span></div>
      <button class="play${sampleVoice === v.id && sampleLabel === '…' ? ' loading' : ''}" title="Ouvir">${sampleVoice === v.id ? sampleLabel : '▶'}</button>`;
    d.onclick = () => { state.voiceId = v.id; renderVoices(); save(); };
    const btn = d.querySelector('.play');
    btn.onclick = e => {
      e.stopPropagation();
      state.voiceId = v.id; renderVoices(); save();
      // Amostra fixa de locução de oferta, gerada 1 vez no servidor e guardada (não gasta crédito a cada clique)
      if (sampleVoice === v.id) { stopSample(); return; } // mesmo botão: pausa (mesmo se ainda estiver carregando)
      stopSample();
      const player = new Audio(`api/sample?voice=${encodeURIComponent(v.id)}&v=1`);
      samplePlayer = player; sampleVoice = v.id; setSampleBtn('…');
      player.oncanplay = () => { if (samplePlayer === player) setSampleBtn('❚❚'); };
      player.onended = () => { if (samplePlayer === player) stopSample(); };
      player.onerror = async () => {
        if (samplePlayer !== player) return;
        stopSample();
        let msg = 'Não foi possível tocar a amostra desta voz.';
        try { const r = await fetch(player.src); msg = (await r.json()).error || msg; } catch { /* */ }
        showError(msg);
      };
      player.play().catch(() => {});
    };
    box.appendChild(d);
  }
}
let sampleVoice = null, sampleLabel = '▶';
function setSampleBtn(label) {
  sampleLabel = label;
  const i = voices.findIndex(x => x.id === sampleVoice);
  const b = document.querySelectorAll('.voice .play')[i];
  if (b) { b.textContent = label; b.classList.toggle('loading', label === '…'); }
}
function stopSample() {
  if (samplePlayer) {
    samplePlayer.oncanplay = samplePlayer.onended = samplePlayer.onerror = null;
    samplePlayer.pause();
    samplePlayer.removeAttribute('src'); samplePlayer.load(); // corta o download/stream também
  }
  setSampleBtn('▶');
  samplePlayer = null; sampleVoice = null;
}
// Uma fala: tempo-limite de 60 s e até 3 tentativas (rede instável, servidor ocupado, limite da ElevenLabs)
async function tts(text, voiceId) {
  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 60000);
    try {
      const r = await fetch('api/tts', {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()), ...(videoTicket ? { 'X-Video-Id': videoTicket } : {}) },
        body: JSON.stringify({ text, voiceId }),
      });
      if (r.ok) {
        const blob = await r.blob();
        if (blob.size > 200) return blob;
        throw Object.assign(new Error('A locução voltou vazia.'), { retry: true });
      }
      let msg = `Falha ao gerar a voz (erro ${r.status}).`;
      try { msg = (await r.json()).error || msg; } catch { /* resposta não-JSON */ }
      // 4xx = problema que não se resolve tentando de novo (login, acesso, voz inválida, texto)
      if (r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429) throw new Error(msg);
      throw Object.assign(new Error(msg), { retry: true });
    } catch (e) {
      lastErr = e.name === 'AbortError' ? new Error('O servidor de voz demorou demais para responder.') : e;
      if (!(e.retry || e.name === 'AbortError' || e instanceof TypeError) || attempt === 3) break;
      await new Promise(res => setTimeout(res, 1500 * attempt));
    } finally { clearTimeout(timer); }
  }
  throw lastErr;
}
// decodeAudioData que funciona no Safari antigo (callback) e nunca fica preso
function decodeAudio(actx, buf) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Não foi possível ler o áudio da locução.')), 20000);
    const ok = b => { clearTimeout(t); resolve(b); };
    const fail = e => { clearTimeout(t); reject(new Error('Não foi possível ler o áudio da locução.' + (e?.message ? ` (${e.message})` : ''))); };
    try {
      const p = actx.decodeAudioData(buf, ok, fail);
      if (p && p.then) p.then(ok, fail);
    } catch (e) { fail(e); }
  });
}

/* ------------------------------ Roteiro ------------------------------ */
function initScript() {
  $('introText').value = state.introText || '';
  $('outroText').value = state.outroText || '';
  $('introText').oninput = e => { state.introText = e.target.value; save(); refreshTimeline(); };
  $('outroText').oninput = e => { state.outroText = e.target.value; save(); refreshTimeline(); };
}
// Mensagem da IA aparece logo abaixo do botão (o aviso de erro geral fica lá no passo Gerar, fora da vista)
function aiMsg(msg, err = false) {
  const h = $('aiHint');
  if (!h.dataset.def) h.dataset.def = h.innerHTML;
  if (!msg) { h.innerHTML = aiOn ? h.dataset.def : h.innerHTML; h.classList.remove('err', 'ok'); return; }
  h.textContent = msg; h.classList.toggle('err', err); h.classList.toggle('ok', !err);
}
async function gerarComIA() {
  const prods = validProducts(state);
  aiMsg('');
  if (!prods.length) return aiMsg('Adicione pelo menos um produto com nome e preço (passo 4) antes de gerar o roteiro. Os produtos de exemplo da prévia não entram no roteiro.', true);
  const btn = $('aiBtn');
  btn.disabled = true; btn.textContent = '✨ Escrevendo…';
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 45000);
  try {
    const r = await fetch('api/roteiro', {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) }, signal: ctrl.signal,
      body: JSON.stringify({
        store: { name: state.store.name, phone: state.store.phone, address: state.store.address, validity: state.store.validity },
        natal: !!getTheme(state).natal,
        tom: $('aiTom').value,
        products: prods.map(p => {
          const price = parsePrice(p.price), old = parsePrice(p.oldPrice);
          const promo = p.promo && old > price;
          return { name: p.name, unitSpoken: UNITS[p.unit]?.spoken || '', priceSpoken: priceWords(price), oldPriceSpoken: promo ? priceWords(old) : '', promo };
        }),
      }),
    });
    const raw = await r.text();
    let j = {}; try { j = JSON.parse(raw); } catch { /* resposta não-JSON (timeout/erro da hospedagem) */ }
    if (!r.ok) {
      if (r.status === 404) throw new Error('A função da IA não foi encontrada no servidor (api/roteiro). Publique o site de novo.');
      if (r.status === 502 || r.status === 504) throw new Error(j.error || 'A IA demorou demais para responder. Tente de novo.');
      throw new Error(j.error || `Falha ao gerar o roteiro (erro ${r.status}).`);
    }
    if (!j.abertura || !Array.isArray(j.produtos)) throw new Error('A IA não devolveu o roteiro. Tente de novo.');
    state.introText = j.abertura; $('introText').value = j.abertura;
    state.outroText = j.encerramento; $('outroText').value = j.encerramento;
    prods.forEach((p, i) => { if (j.produtos[i]) p.customLine = j.produtos[i]; });
    $('scriptLines').dataset.sig = ''; // força redesenhar as falas
    $('scriptBox').open = true;
    save(); refreshTimeline(); updateScript();
    aiMsg('✅ Roteiro criado! Confira e ajuste o texto abaixo se quiser.');
  } catch (err) { aiMsg(err.name === 'AbortError' ? 'A IA demorou demais para responder. Tente de novo.' : err.message, true); }
  finally { clearTimeout(timer); btn.disabled = false; btn.textContent = '✨ Gerar roteiro com IA'; }
}

function updateScript() {
  $('introText').placeholder = introLine({ ...state, introText: '' });
  $('outroText').placeholder = outroLine({ ...state, outroText: '' });
  const box = $('scriptLines');
  const list = validProducts(state);
  // Mantém o foco se o usuário estiver editando uma fala
  const activeId = document.activeElement?.dataset?.pid;
  if (box.dataset.sig === list.map(p => p.id).join() && activeId) {
    list.forEach((p, i) => { const el = box.querySelector(`[data-pid="${p.id}"]`); if (el) el.placeholder = productLine({ ...p, customLine: '' }, i); });
    return;
  }
  box.dataset.sig = list.map(p => p.id).join();
  box.innerHTML = '';
  list.forEach((p, i) => {
    const l = document.createElement('label');
    l.textContent = `${i + 1}. ${p.name}`;
    const inp = document.createElement('input');
    inp.dataset.pid = p.id; inp.value = p.customLine || ''; inp.maxLength = 300;
    inp.placeholder = productLine({ ...p, customLine: '' }, i);
    inp.oninput = e => { p.customLine = e.target.value; save(); refreshTimeline(); };
    l.appendChild(inp); box.appendChild(l);
  });
}

/* ------------------------------ Prévia ------------------------------ */
const canvas = $('previewCanvas');
const ctx = canvas.getContext('2d');
let timeline = buildTimeline(state);
let previewPlaying = true, previewStart = performance.now(), pausedAt = 0, focusId = null, rendering = false;

function refreshTimeline() { timeline = buildTimeline(viewState()); updatePreviewInfo(); }
function updatePreviewInfo() {
  if (focusId) return;
  $('previewInfo').textContent = validProducts(state).length ? 'Prévia' : `Prévia com produtos de exemplo (${currentNiche().name})`;
}
function focusProduct(id) {
  if (focusId === id) return;
  focusId = id; previewStart = performance.now();
  $('previewInfo').innerHTML = 'Mostrando o produto · <a href="#" id="seeAll">ver vídeo todo</a>';
  $('seeAll').onclick = e => { e.preventDefault(); focusId = null; previewStart = performance.now(); updatePreviewInfo(); };
}
function previewTime(now) {
  const el = previewPlaying ? (now - previewStart) / 1000 : pausedAt;
  if (focusId) {
    const seg = timeline.segs.find(s => s.product?.id === focusId);
    if (seg) return seg.start + Math.min(el % (seg.dur + 0.8), seg.dur - 0.3);
  }
  return el % timeline.total;
}
function loop(now) {
  if (!rendering) drawFrame(ctx, viewState(), assets, timeline, previewTime(now));
  requestAnimationFrame(loop);
}
$('playPause').onclick = () => {
  if (previewPlaying) { pausedAt = (performance.now() - previewStart) / 1000; previewPlaying = false; $('playPause').textContent = '▶️ Continuar'; }
  else { previewStart = performance.now() - pausedAt * 1000; previewPlaying = true; $('playPause').textContent = '⏸️ Pausar'; }
};

/* ------------------------------ Gerar vídeo ------------------------------ */
function pickMime() {
  const opts = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4',
    'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return opts.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
}
function setProgress(p, text) { $('progressBar').style.width = `${Math.round(p * 100)}%`; if (text) $('progressText').textContent = text; }
function showError(msg) { const e = $('errorBox'); e.textContent = msg; e.hidden = !msg; if (msg) setTimeout(() => { if (e.textContent === msg) e.hidden = true; }, 7000); }

/* ------------------------------ Limite diário de vídeos ------------------------------ */
let videoTicket = null;
let usage = null; // { limite, usados, restantes }
function showUsage() {
  const box = $('usageInfo'), pill = $('usagePill');
  if (!usage || !authOn()) { box.hidden = true; pill.hidden = true; return; }
  const { limite, restantes } = usage;
  box.hidden = false; pill.hidden = false;
  pill.textContent = `🎬 Hoje: ${restantes} de ${limite}`;
  box.className = 'usage' + (restantes <= 0 ? ' out' : '');
  box.innerHTML = restantes > 0
    ? `📅 <b>Limite diário: ${limite} vídeos por dia</b> (não é por mês). Hoje você ainda pode gerar <b>${restantes} ${restantes === 1 ? 'vídeo' : 'vídeos'}</b>.<br><small>Todo dia, à meia-noite (horário de Brasília), seu limite volta para ${limite} vídeos.</small>`
    : `⏳ <b>Você já gerou os ${limite} vídeos de hoje.</b> Amanhã, a partir de 00h (horário de Brasília), você pode gerar <b>mais ${limite} vídeos</b>.<br><small>O limite é diário: renova todo dia. Seus vídeos continuam em 🎞️ Meus vídeos para baixar.</small>`;
  $('generateBtn').disabled = restantes <= 0 || rendering;
}
async function refreshUsage() {
  if (!authOn()) return;
  const { data } = await rpc('meu_uso');
  if (data) { usage = data; showUsage(); }
}
async function generate() {
  showError('');
  const prods = validProducts(state);
  if (!prods.length) return showError('Adicione pelo menos um produto com nome e preço.');
  const badPromo = prods.find(p => p.promo && !(parsePrice(p.oldPrice) > parsePrice(p.price)));
  if (badPromo) return showError(`“${badPromo.name}”: o preço antigo precisa ser maior que o preço da oferta.`);
  if (!state.voiceId) return showError('Escolha uma voz.');
  const mime = pickMime();
  if (!mime || !canvas.captureStream) return showError('Seu navegador não grava vídeo. Use o Google Chrome ou Edge atualizado.');

  // Limite diário: reserva 1 vídeo de hoje (o servidor só gera locução com esse ticket)
  videoTicket = null;
  if (authOn()) {
    $('generateBtn').disabled = true;
    const { data, error } = await rpc('iniciar_video');
    if (error || !data) { $('generateBtn').disabled = false; return showError('Não foi possível conferir seu limite de vídeos agora. Tente de novo.'); }
    if (data.uso) { usage = data.uso; showUsage(); }
    if (!data.ok) {
      $('generateBtn').disabled = data.erro === 'limite';
      if (data.erro === 'limite') return showError(`Você já gerou os ${usage?.limite ?? 3} vídeos de hoje. Amanhã, a partir de 00h (horário de Brasília), você pode gerar mais ${usage?.limite ?? 3}.`);
      return showError('Seu acesso ainda não está liberado para gerar vídeos.');
    }
    videoTicket = data.video_id;
  }

  $('generateBtn').disabled = true; $('result').hidden = true; $('progress').hidden = false;
  rendering = true;
  const actx = new (window.AudioContext || window.webkitAudioContext)();
  try {
    // 1) Locução de cada cena
    const draft = buildTimeline(state);
    const buffers = new Array(draft.segs.length);
    let done = 0;
    setProgress(0.02, 'Gravando a locução…');
    const queue = draft.segs.map((s, i) => i);
    let failed = null;
    const worker = async () => {
      while (queue.length && !failed) {
        const i = queue.shift();
        try {
          const blob = await tts(draft.segs[i].text, state.voiceId);
          buffers[i] = await decodeAudio(actx, await blob.arrayBuffer());
        } catch (e) { failed = failed || e; return; }
        done++; setProgress(0.02 + 0.38 * (done / draft.segs.length), `Gravando a locução… (${done}/${draft.segs.length})`);
      }
    };
    await Promise.all([worker(), worker()]);
    if (failed) throw failed;

    // 2) Linha do tempo com as durações reais
    const tl = buildTimeline(state, buffers.map(b => b.duration));
    await document.fonts.ready;

    // 3) Grava canvas + áudio
    setProgress(0.4, 'Montando o vídeo…');
    await actx.resume();
    const dest = actx.createMediaStreamDestination();
    const vstream = canvas.captureStream(30);
    const stream = new MediaStream([...vstream.getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5_000_000, audioBitsPerSecond: 160_000 });
    const chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const stopped = new Promise(r => (rec.onstop = r));

    drawFrame(ctx, state, assets, tl, 0);
    rec.start(500);
    const t0 = actx.currentTime + 0.15;
    tl.segs.forEach((s, i) => {
      const src = actx.createBufferSource();
      src.buffer = buffers[i]; src.connect(dest); src.start(t0 + s.audioStart);
    });
    await new Promise(resolve => {
      const tick = () => {
        const t = Math.max(0, actx.currentTime - t0);
        drawFrame(ctx, state, assets, tl, Math.min(t, tl.total - 0.01));
        setProgress(0.4 + 0.6 * Math.min(1, t / tl.total), `Montando o vídeo… ${Math.min(100, Math.round((t / tl.total) * 100))}%`);
        if (t >= tl.total + 0.15) return resolve();
        if (document.hidden) setTimeout(tick, 33); else requestAnimationFrame(tick);
      };
      tick();
    });
    rec.stop(); await stopped;
    vstream.getTracks().forEach(t => t.stop());

    // 4) Resultado
    const type = mime.split(';')[0];
    const blob = new Blob(chunks, { type });
    const url = URL.createObjectURL(blob);
    $('resultVideo').src = url;
    const ext = type.includes('mp4') ? 'mp4' : 'webm';
    const slug = (state.store.name || 'ofertas').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase().replace(/^-|-$/g, '');
    $('downloadBtn').href = url;
    $('downloadBtn').download = `video-ofertas-${slug || 'mercado'}.${ext}`;
    $('progress').hidden = true; $('result').hidden = false;
    $('result').scrollIntoView({ behavior: 'smooth', block: 'center' });
    // Guarda uma cópia em "Meus vídeos" (só com login ligado)
    const cm = $('cloudMsg'); cm.hidden = true;
    if (authOn()) {
      cm.hidden = false; cm.className = 'cloud-msg'; cm.textContent = '☁️ Salvando em "Meus vídeos"…';
      const title = [state.store.name, prods.map(p => p.name).slice(0, 2).join(' e ')].filter(Boolean).join(' - ');
      saveVideo(blob, { title, ext })
        .then(() => { cm.className = 'cloud-msg ok'; cm.textContent = '✅ Salvo em "Meus vídeos". Você pode baixar de novo quando quiser.'; })
        .catch(e => { cm.className = 'cloud-msg err'; cm.textContent = e.message; });
    }
  } catch (err) {
    console.error(err);
    $('progress').hidden = true;
    showError(err.message || 'Algo deu errado ao gerar o vídeo.');
    // Falhou logo no começo: o vídeo volta para o limite de hoje
    if (videoTicket) await rpc('devolver_video', { p_video: videoTicket }).catch(() => {});
  } finally {
    rendering = false; $('generateBtn').disabled = false;
    actx.close().catch(() => {});
    videoTicket = null;
    await refreshUsage();
  }
}
$('generateBtn').onclick = generate;
$('aiBtn').onclick = gerarComIA;
$('newBtn').onclick = () => { $('result').hidden = true; window.scrollTo({ top: 0, behavior: 'smooth' }); };

/* ------------------------------ Início ------------------------------ */
$('presetSearch').addEventListener('input', () => { renderCats(); renderPresets(); });
$('addCustom').onclick = () => addProduct({});
(async function init() {
  canvas.width = W; canvas.height = H;
  // Login: com Supabase configurado no servidor, nada abre antes de entrar
  const cfg = await loadConfig();
  if (cfg?.auth) { await initAuth(cfg.auth); refreshUsage(); }
  await syncAssets();
  if (!NICHES.some(n => n.id === state.niche)) state.niche = 'mercado';
  if (!PRICE_STYLES.some(p => p.id === state.priceStyle)) state.priceStyle = 'classico';
  activeCat = currentNiche().cats[0];
  await document.fonts.ready;
  await loadDemo();
  initStore(); setupBrandModal(); renderNiches(); renderThemes(); renderPriceStyles(); renderCats(); renderPresets(); renderProducts(); initScript(); updateScript();
  refreshTimeline();
  requestAnimationFrame(loop);
  initVoices();
})();
