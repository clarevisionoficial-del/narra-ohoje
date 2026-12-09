// Fotos reais de produtos de marca (embalagem oficial), das bases abertas Open Food Facts / Beauty / Products.
// Licença das fotos: CC BY-SA -> o vídeo mostra "Foto: Open Food Facts (CC BY-SA)".
const SOURCES = [
  { base: 'https://br.openfoodfacts.org', name: 'Open Food Facts' },
  { base: 'https://br.openbeautyfacts.org', name: 'Open Beauty Facts' },
  { base: 'https://br.openproductsfacts.org', name: 'Open Products Facts' },
];
const FIELDS = 'code,product_name,product_name_pt,brands,quantity,image_front_url,image_front_small_url';
const cache = new Map();

const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const words = s => norm(s).replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 1 && !/^\d/.test(w) && !['de', 'da', 'do', 'com', 'em', 'un', 'kg', 'ml', 'lata', 'pct'].includes(w));

function normalizeResp(json, src) {
  return (json?.products || []).filter(p => p.image_front_url).map(p => ({
    code: p.code, name: (p.product_name_pt || p.product_name || '').trim(),
    brand: String(p.brands || '').split(',')[0].trim(), qty: (p.quantity || '').trim(),
    img: p.image_front_url, thumb: p.image_front_small_url || p.image_front_url, source: src.name,
  }));
}
async function withTimeout(promise, ms) {
  let t; const timer = new Promise((_, rej) => { t = setTimeout(() => rej(new Error('timeout')), ms); });
  try { return await Promise.race([promise, timer]); } finally { clearTimeout(t); }
}
async function direct(q) {
  const res = await Promise.allSettled(SOURCES.map(async src => {
    const u = `${src.base}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=24&fields=${FIELDS}`;
    const r = await withTimeout(fetch(u), 9000);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return normalizeResp(await r.json(), src);
  }));
  if (res.every(r => r.status === 'rejected')) throw new Error('sem resposta');
  return res.flatMap(r => (r.status === 'fulfilled' ? r.value : []));
}

/** Procura fotos reais pelo nome (ex.: "Coca-Cola 2L"). */
export async function searchBrandPhotos(q) {
  q = String(q || '').trim();
  if (q.length < 2) return [];
  if (cache.has(q)) return cache.get(q);
  let items;
  try { items = await direct(q); }
  catch {
    const r = await withTimeout(fetch(`/api/fotomarca?q=${encodeURIComponent(q)}`), 15000);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'A busca de fotos não respondeu. Tente de novo.');
    items = j.items || [];
  }
  // Mais parecidos com o que foi digitado primeiro
  const qw = words(q);
  const score = it => { const tw = new Set(words(`${it.brand} ${it.name} ${it.qty}`)); return qw.filter(w => tw.has(w)).length; };
  items = items.map(it => ({ it, s: score(it) })).sort((a, b) => b.s - a.s).map(x => x.it).slice(0, 30);
  cache.set(q, items);
  return items;
}

function loadImg(src, cors) {
  return new Promise((ok, err) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = err; i.src = src; });
}
/** Carrega a foto de forma que dê para usar no vídeo (direto ou pelo nosso servidor). */
export async function loadBrandImage(url) {
  try { return await withTimeout(loadImg(url, true), 12000); }
  catch { return await withTimeout(loadImg(`/api/fotomarca?img=${encodeURIComponent(url)}`, false), 20000); }
}

/** Escolhe sozinho a foto certa para um produto do catálogo, só se a marca e o produto baterem. */
export async function autoBrandPhoto(name) {
  const items = await searchBrandPhotos(name);
  const nw = words(name);
  for (const it of items) {
    const bw = words(it.brand);
    const tw = new Set(words(`${it.brand} ${it.name}`));
    const brandOk = bw.length && bw.every(w => nw.includes(w));
    const hits = nw.filter(w => tw.has(w)).length;
    if (brandOk && hits >= Math.min(2, nw.length)) return it;
  }
  return null;
}
