// Busca de fotos REAIS de produtos de marca (embalagem oficial) nas bases abertas Open Food Facts,
// Open Beauty Facts e Open Products Facts. As fotos dessas bases são de uso livre sob a licença
// CC BY-SA, com a condição de dar o crédito ("Foto: Open Food Facts"), que o vídeo mostra.
// Este módulo é usado pelo servidor só como reserva (quando o navegador não consegue falar direto com a base)
// e para repassar a imagem com o cabeçalho certo, para ela poder ser usada no vídeo.

const UA = 'OfertasEmVideo/1.0 (+https://github.com/clarevisionoficial-del/narra-ohoje)';
export const SOURCES = [
  { id: 'food', base: 'https://br.openfoodfacts.org', name: 'Open Food Facts' },
  { id: 'beauty', base: 'https://br.openbeautyfacts.org', name: 'Open Beauty Facts' },
  { id: 'products', base: 'https://br.openproductsfacts.org', name: 'Open Products Facts' },
];
const IMG_HOSTS = /^(images|static)\.open(food|beauty|products|petfood)facts\.org$/;
const FIELDS = 'code,product_name,product_name_pt,brands,quantity,image_front_url,image_front_small_url';

export function normalize(json, src) {
  return (json?.products || [])
    .filter(p => p.image_front_url)
    .map(p => ({
      code: p.code,
      name: (p.product_name_pt || p.product_name || '').trim(),
      brand: String(p.brands || '').split(',')[0].trim(),
      qty: (p.quantity || '').trim(),
      img: p.image_front_url,
      thumb: p.image_front_small_url || p.image_front_url,
      source: src.name,
    }));
}

async function searchOne(src, q, signal) {
  const u = `${src.base}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=24&fields=${FIELDS}`;
  const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return normalize(await r.json(), src);
}

export async function searchBrandPhotos(q) {
  q = String(q || '').trim().slice(0, 80);
  if (q.length < 2) return { status: 400, body: { error: 'Digite o nome do produto.' } };
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await Promise.allSettled(SOURCES.map(s => searchOne(s, q, ctrl.signal)));
    const items = res.flatMap(r => (r.status === 'fulfilled' ? r.value : []));
    if (!items.length && res.every(r => r.status === 'rejected')) return { status: 502, body: { error: 'A base de fotos não respondeu. Tente de novo em instantes.' } };
    return { status: 200, body: { items: items.slice(0, 36) } };
  } finally { clearTimeout(t); }
}

export async function proxyImage(url) {
  let u; try { u = new URL(url); } catch { return { status: 400, body: { error: 'Endereço inválido.' } }; }
  if (u.protocol !== 'https:' || !IMG_HOSTS.test(u.hostname)) return { status: 400, body: { error: 'Imagem não permitida.' } };
  const r = await fetch(u, { headers: { 'User-Agent': UA } });
  if (!r.ok) return { status: 502, body: { error: 'Não foi possível baixar a foto.' } };
  const type = r.headers.get('content-type') || 'image/jpeg';
  if (!/^image\//.test(type)) return { status: 502, body: { error: 'Arquivo não é imagem.' } };
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > 6e6) return { status: 413, body: { error: 'Foto grande demais.' } };
  return { status: 200, body: buf, contentType: type };
}
