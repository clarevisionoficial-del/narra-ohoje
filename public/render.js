// Motor do vídeo: textos da locução, linha do tempo e desenho de cada quadro (canvas 1080x1920).
import { THEMES, UNITS, CUSTOM_THEME_BASE, PRICE_STYLES } from './data.js';

export const W = 1080, H = 1920;
const FONT = '"Montserrat", "Arial Black", Arial, sans-serif';

/* ------------------------------ Preços ------------------------------ */

export function parsePrice(v) {
  if (v === null || v === undefined) return NaN;
  const s = String(v).replace(/[^\d,.]/g, '');
  if (!s) return NaN;
  // "1.299,90" -> 1299.90 ; "12,99" -> 12.99 ; "12.99" -> 12.99 ; "1.000" -> 1000 ; "15.000" -> 15000 ; "1.5" -> 1.5
  let norm;
  if (s.includes(',')) {
    const i = s.lastIndexOf(',');
    norm = s.slice(0, i).replace(/[.,]/g, '') + '.' + s.slice(i + 1).replace(/[.,]/g, '');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    norm = s.replace(/\./g, ''); // ponto de milhar: 1.000 / 1.299 / 12.000
  } else {
    const i = s.lastIndexOf('.');
    norm = i < 0 ? s : s.slice(0, i).replace(/\./g, '') + '.' + s.slice(i + 1);
  }
  const n = Number(norm);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

export function fmtPrice(n) {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const UNI = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze',
  'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DEZ = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CEN = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

function below1000(n) {
  if (n === 0) return '';
  if (n === 100) return 'cem';
  const c = Math.floor(n / 100), r = n % 100, parts = [];
  if (c) parts.push(CEN[c]);
  if (r) {
    if (r < 20) parts.push(UNI[r]);
    else { const d = Math.floor(r / 10), u = r % 10; parts.push(u ? `${DEZ[d]} e ${UNI[u]}` : DEZ[d]); }
  }
  return parts.join(' e ');
}

export function numberWords(n) {
  n = Math.floor(n);
  if (n === 0) return 'zero';
  if (n < 1000) return below1000(n);
  const th = Math.floor(n / 1000), rest = n % 1000;
  const head = th === 1 ? 'mil' : `${below1000(th)} mil`;
  if (!rest) return head;
  const joiner = (rest < 100 || rest % 100 === 0) ? ' e ' : ' ';
  return head + joiner + below1000(rest);
}

/** 12.99 -> "doze reais e noventa e nove centavos" */
export function priceWords(v) {
  const reais = Math.floor(v + 1e-9);
  const cents = Math.round((v - reais) * 100);
  const r = reais === 1 ? 'um real' : `${numberWords(reais)} reais`;
  const c = cents === 1 ? 'um centavo' : `${numberWords(cents)} centavos`;
  if (!reais) return c;
  if (!cents) return r;
  return `${r} e ${c}`;
}

/* ------------------------------ Locução ------------------------------ */

const PROMO_LINES = [
  '{n}{u}: de {a}, por apenas {b}!',
  'Olha só: {n}{u}, de {a}, por só {b}!',
  '{n}{u} saiu de {a} e agora está por apenas {b}!',
];
const NORMAL_LINES = [
  '{n}{u} por apenas {b}!',
  'Aproveite: {n}{u}, só {b}!',
  '{n}{u}, por {b}!',
];

export function productLine(p, idx) {
  if (p.customLine && p.customLine.trim()) return p.customLine.trim();
  const price = parsePrice(p.price);
  const old = parsePrice(p.oldPrice);
  const u = UNITS[p.unit]?.spoken || '';
  const name = (p.name || 'Produto').trim();
  if (!Number.isFinite(price)) return `${name}.`;
  const isPromo = p.promo && Number.isFinite(old) && old > price;
  const tpl = (isPromo ? PROMO_LINES : NORMAL_LINES)[idx % 3];
  return tpl.replace('{n}', name).replace('{u}', u)
    .replace('{a}', isPromo ? priceWords(old) : '').replace('{b}', priceWords(price));
}

export function introLine(state) {
  if (state.introText?.trim()) return state.introText.trim();
  const loja = state.store.name?.trim() || 'nosso mercado';
  const theme = getTheme(state);
  return theme.natal
    ? `Chegou o Natal de ofertas do ${loja}! Confira:`
    : `Atenção, são as super ofertas do ${loja}! Confira:`;
}

export function outroLine(state) {
  if (state.outroText?.trim()) return state.outroText.trim();
  const loja = state.store.name?.trim() || 'nosso mercado';
  const theme = getTheme(state);
  const natal = theme.natal ? ' Feliz Natal!' : '';
  return `Corra para o ${loja}! Ofertas válidas enquanto durarem os estoques.${natal}`;
}

export function validProducts(state) {
  return state.products.filter(p => p.name?.trim() && Number.isFinite(parsePrice(p.price)));
}

/** Monta as cenas. durations: array opcional com duração real (s) do áudio de cada cena. */
export function buildTimeline(state, durations) {
  const segs = [{ type: 'intro', text: introLine(state) }];
  validProducts(state).forEach((p, i) => segs.push({ type: 'product', product: p, index: i, text: productLine(p, i) }));
  segs.push({ type: 'outro', text: outroLine(state) });
  let t = 0;
  segs.forEach((s, i) => {
    const est = s.text.length * 0.068; // estimativa de fala (s) para a prévia
    const audio = durations ? durations[i] : est;
    const pad = s.type === 'outro' ? 1.2 : s.type === 'intro' ? 0.6 : 0.5;
    const min = s.type === 'product' ? 2.8 : 3.2;
    s.audioStart = t + 0.25;
    s.audioDur = audio;
    s.start = t;
    s.dur = Math.max(min, audio + 0.25 + pad);
    t += s.dur;
  });
  return { segs, total: t };
}

export function getTheme(state) {
  if (state.themeId === 'custom') return { ...CUSTOM_THEME_BASE, ...(state.customColors || {}) };
  return THEMES.find(t => t.id === state.themeId) || THEMES[0];
}

/* ------------------------------ Desenho ------------------------------ */

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = rng(42);
const SNOW = Array.from({ length: 110 }, () => ({ x: R() * W, y: R() * H, r: 3 + R() * 9, s: 40 + R() * 110, w: R() * 6.28 }));
const STARS = Array.from({ length: 90 }, () => ({ x: R() * W, y: R() * H * 0.75, r: 1.5 + R() * 3.5, p: R() * 6.28 }));
const SPARK = Array.from({ length: 50 }, () => ({ x: R() * W, y: R() * H, r: 4 + R() * 10, p: R() * 6.28, s: 0.6 + R() * 1.6 }));

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
const easeBack = t => { t = clamp(t); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitFont(ctx, text, maxW, size, weight = 900) {
  do { ctx.font = `${weight} ${size}px ${FONT}`; size -= 2; } while (ctx.measureText(text).width > maxW && size > 20);
  return size + 2;
}

function wrap(ctx, text, maxW, maxLines) {
  const words = text.split(/\s+/); const lines = []; let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { const keep = lines.slice(0, maxLines); keep[maxLines - 1] += '…'; return keep; }
  return lines;
}

function outlinedText(ctx, text, x, y, fill, stroke, sw) {
  ctx.lineJoin = 'round';
  if (stroke) { ctx.lineWidth = sw; ctx.strokeStyle = stroke; ctx.strokeText(text, x, y); }
  ctx.fillStyle = fill; ctx.fillText(text, x, y);
}

function drawImageContain(ctx, img, x, y, w, h) {
  const s = Math.min(w / img.width, h / img.height);
  const iw = img.width * s, ih = img.height * s;
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}
function drawImageCover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  const iw = img.width * s, ih = img.height * s;
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}

function drawBackground(ctx, theme, t, assets) {
  if (theme.type === 'photo' && assets.themeBg) {
    // leve zoom lento (efeito Ken Burns) + camada para o texto ficar legível
    const z = 1.04 + 0.03 * Math.sin(t * 0.25);
    drawImageCover(ctx, assets.themeBg, (W - W * z) / 2, (H - H * z) / 2, W * z, H * z);
    const sh = theme.shade ?? 0.4, base = theme.light ? '255,255,255' : '0,0,0';
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgba(${base},${Math.min(0.85, sh + 0.3)})`);
    g.addColorStop(0.3, `rgba(${base},${sh})`);
    g.addColorStop(0.7, `rgba(${base},${sh})`);
    g.addColorStop(1, `rgba(${base},${Math.min(0.9, sh + 0.35)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else if (theme.type === 'photo') {
    const g = ctx.createRadialGradient(W / 2, H * 0.4, 100, W / 2, H * 0.4, 1300);
    g.addColorStop(0, theme.c1); g.addColorStop(1, theme.c2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else if (theme.type === 'image' && assets.bg) {
    drawImageCover(ctx, assets.bg, 0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
  } else if (theme.type === 'candy') {
    ctx.fillStyle = theme.c2; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-Math.PI / 4);
    const off = (t * 60) % 180;
    ctx.fillStyle = theme.c1;
    for (let x = -2200; x < 2200; x += 180) ctx.fillRect(x + off, -2200, 90, 4400);
    ctx.restore();
    const g = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 1100);
    g.addColorStop(0, 'rgba(120,0,10,0.55)'); g.addColorStop(1, 'rgba(60,0,5,0.85)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else if (theme.type === 'rays') {
    ctx.fillStyle = theme.c1; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H * 0.42); ctx.rotate(t * 0.15);
    ctx.fillStyle = theme.c2;
    for (let i = 0; i < 24; i++) {
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, 2400, (i * 2 * Math.PI) / 24, ((i + 0.5) * 2 * Math.PI) / 24); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  } else {
    const g = ctx.createRadialGradient(W / 2, H * 0.4, 100, W / 2, H * 0.45, 1300);
    g.addColorStop(0, theme.c1); g.addColorStop(1, theme.c2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  if (theme.stars) {
    for (const s of STARS) {
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + s.p));
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (theme.moon) {
    ctx.fillStyle = 'rgba(255,240,190,0.9)'; ctx.beginPath(); ctx.arc(170, 330, 80, 0, 7); ctx.fill();
    ctx.fillStyle = theme.c2; ctx.beginPath(); ctx.arc(205, 305, 72, 0, 7); ctx.fill();
  }
  if (theme.sparkles) {
    for (const s of SPARK) {
      const a = Math.max(0, Math.sin(t * s.s * 2 + s.p));
      ctx.globalAlpha = a * 0.8; ctx.fillStyle = theme.accent;
      star4(ctx, s.x, s.y, s.r * (0.6 + a * 0.6));
    }
    ctx.globalAlpha = 1;
  }
  if (theme.natal) drawTreeCorners(ctx, theme);
  if (theme.lights) drawLights(ctx, t);
}

function star4(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fill();
}

function drawTreeCorners(ctx, theme) {
  // Pinheirinhos estilizados nos cantos inferiores
  const tree = (cx, base, s) => {
    ctx.fillStyle = 'rgba(8,70,35,0.92)';
    for (let i = 0; i < 3; i++) {
      const w = (150 - i * 32) * s, top = base - (110 + i * 85) * s, bottom = base - i * 70 * s;
      ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx + w, bottom); ctx.lineTo(cx - w, bottom); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffd34d'; star5(ctx, cx, base - 290 * s, 26 * s);
    const balls = [[-60, -30, '#e3242b'], [55, -50, '#ffd34d'], [-25, -120, '#3fa9f5'], [35, -170, '#e3242b'], [-10, -230, '#fff']];
    for (const [dx, dy, c] of balls) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx + dx * s, base + dy * s, 11 * s, 0, 7); ctx.fill(); }
  };
  tree(90, H - 170, 0.9); tree(W - 90, H - 170, 0.9);
}

function star5(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fill();
}

function drawLights(ctx, t) {
  ctx.strokeStyle = '#1d3b22'; ctx.lineWidth = 5;
  ctx.beginPath();
  for (let x = -20; x <= W + 20; x += 10) ctx.lineTo(x, 34 + Math.sin(x / 90) * 22);
  ctx.stroke();
  const colors = ['#ff3b30', '#ffd60a', '#34c759', '#0a84ff', '#ff9f0a'];
  for (let i = 0, x = 20; x < W; x += 72, i++) {
    const y = 34 + Math.sin(x / 90) * 22 + 22;
    const on = Math.sin(t * 4 + i * 1.3) > -0.2;
    const c = colors[i % colors.length];
    ctx.globalAlpha = on ? 1 : 0.35;
    if (on) { ctx.shadowColor = c; ctx.shadowBlur = 30; }
    ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, 13, 19, 0, 0, 7); ctx.fill();
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
}

function drawSnow(ctx, t) {
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const f of SNOW) {
    const y = (f.y + t * f.s) % (H + 40) - 20;
    const x = f.x + Math.sin(t * 1.2 + f.w) * 30;
    ctx.globalAlpha = 0.5 + f.r / 24;
    ctx.beginPath(); ctx.arc(x, y, f.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLogo(ctx, assets, cx, cy, maxW, maxH, store) {
  // Ajustes do lojista: tamanho e posição (valem para todas as cenas)
  const k = Number(store.logoScale) || 1;
  maxW *= k; maxH *= k;
  cx += Number(store.logoX) || 0; cy += Number(store.logoY) || 0;
  if (assets.logo) {
    const img = assets.logo;
    const s = Math.min(maxW / img.width, maxH / img.height);
    const w = img.width * s, h = img.height * s;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 24;
    ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h); ctx.restore();
  } else if (store.name) {
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fitFont(ctx, store.name.toUpperCase(), Math.max(maxW, 900), Math.min(96, maxH * 0.6));
    outlinedText(ctx, store.name.toUpperCase(), cx, cy, '#fff', 'rgba(0,0,0,0.55)', 12);
    ctx.restore();
  }
}

function drawFooter(ctx, theme, state) {
  const parts = [state.store.phone && `📞 ${state.store.phone}`, state.store.address].filter(Boolean);
  if (!parts.length) return;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, H - 120, W, 120);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const txt = parts.join('   •   ');
  fitFont(ctx, txt, W - 80, 40, 700);
  ctx.fillStyle = '#fff'; ctx.fillText(txt, W / 2, H - 60);
}

function contrastOn(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#111' : '#fff';
}

function drawIntro(ctx, seg, lt, state, theme, assets) {
  const a = easeBack(lt / 0.7);
  ctx.save(); ctx.translate(W / 2, 560); ctx.scale(a, a);
  drawLogo(ctx, assets, 0, 0, 640, 420, state.store);
  ctx.restore();
  const title = (state.title?.trim() || theme.title).toUpperCase();
  ctx.save();
  const ribbonText = title;
  drawRibbonSafe(ctx, ribbonText, 1020, theme, (lt - 0.35) / 0.6);
  ctx.restore();
  const b = easeOut((lt - 0.8) / 0.6);
  ctx.globalAlpha = b;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `800 64px ${FONT}`;
  outlinedText(ctx, 'Confira as ofertas!', W / 2, 1210 + (1 - b) * 60, theme.text === '#1d1d1d' ? '#1d1d1d' : '#fff', theme.text === '#1d1d1d' ? null : 'rgba(0,0,0,0.4)', 10);
  if (state.store.validity) {
    ctx.font = `700 44px ${FONT}`;
    outlinedText(ctx, state.store.validity, W / 2, 1310, theme.text === '#1d1d1d' ? '#1d1d1d' : '#fff', theme.text === '#1d1d1d' ? null : 'rgba(0,0,0,0.4)', 8);
  }
  ctx.globalAlpha = 1;
}

function drawRibbonSafe(ctx, text, cy, theme, appear) {
  if (appear <= 0) return;
  const a = easeBack(appear);
  ctx.save(); ctx.translate(W / 2, cy); ctx.scale(a, a); ctx.rotate(-0.035);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lines = text.length > 16 ? splitTwo(text) : [text];
  let size = 130;
  for (const l of lines) size = Math.min(size, fitFont(ctx, l, 880, 130));
  ctx.font = `900 ${size}px ${FONT}`;
  const tw = Math.max(...lines.map(l => ctx.measureText(l).width));
  const lh = size * 1.08, h = lh * lines.length + size * 0.45;
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
  ctx.fillStyle = theme.accent; rr(ctx, -tw / 2 - 50, -h / 2, tw + 100, h, 30); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = contrastOn(theme.accent);
  lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * lh + 8));
  ctx.restore();
}

function splitTwo(text) {
  const w = text.split(' ');
  if (w.length < 2) return [text];
  let best = 1, diff = Infinity;
  for (let i = 1; i < w.length; i++) {
    const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length);
    if (d < diff) { diff = d; best = i; }
  }
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
}

function drawProduct(ctx, seg, lt, state, theme, assets, count) {
  const p = seg.product;
  // Cabeçalho com logo
  drawLogo(ctx, assets, W / 2, 200, 420, 190, state.store);

  // Produto: foto recortada (sem fundo) com brilho atrás, ou foto do lojista dentro de um card branco
  const ap = easeBack(lt / 0.55);
  const cx = W / 2, cy = 770;
  const photo = assets.photos.get(p.id);
  const cutout = photo && (!p.photo || p.photoCut);
  const bob = Math.sin(lt * 2.4) * 10;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(ap, ap); ctx.rotate((1 - clamp(lt / 0.55)) * -0.15);
  if (cutout) {
    // brilho atrás do produto
    const glow = ctx.createRadialGradient(0, 0, 40, 0, 0, 470);
    glow.addColorStop(0, 'rgba(255,255,255,0.55)');
    glow.addColorStop(0.55, 'rgba(255,255,255,0.18)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 470, 0, 7); ctx.fill();
    // raios girando
    ctx.save(); ctx.rotate(lt * 0.4); ctx.globalAlpha = 0.16; ctx.fillStyle = '#fff';
    for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 520, (i * Math.PI) / 6, (i * Math.PI) / 6 + 0.13); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    // sombra no "chão"
    const sc = Math.min(800 / photo.width, 780 / photo.height);
    const iw = photo.width * sc, ih = photo.height * sc, bottom = -400 + (780 + ih) / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, bottom - 6, iw * 0.42 - bob, 26, 0, 0, 7); ctx.fill();
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
    drawImageContain(ctx, photo, -400, -400 + bob, 800, 780);
    ctx.shadowColor = 'transparent';
  } else {
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20;
    ctx.fillStyle = '#ffffff'; rr(ctx, -400, -380, 800, 760, 60); ctx.fill();
    ctx.shadowColor = 'transparent';
    if (photo) {
      ctx.save(); rr(ctx, -370, -350, 740, 700, 44); ctx.clip();
      drawImageContain(ctx, photo, -360, -340 + bob, 720, 680);
      ctx.restore();
    } else {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `460px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      ctx.fillText(p.emoji || '🛒', 0, 20 + bob);
    }
  }
  ctx.restore();
  if (p.photoCredit && photo) { // crédito exigido pela licença das fotos abertas (CC BY-SA)
    ctx.save(); ctx.globalAlpha = 0.75 * clamp(lt / 0.5); ctx.fillStyle = theme.text || '#fff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `600 22px ${FONT}`;
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 6;
    ctx.fillText(`Foto: ${p.photoCredit} (CC BY-SA)`, cx, cy + 405); ctx.restore();
  }

  const price = parsePrice(p.price), old = parsePrice(p.oldPrice);
  const isPromo = p.promo && Number.isFinite(old) && old > price;

  // Selo de desconto
  if (isPromo) {
    const pct = Math.round((1 - price / old) * 100);
    const sb = easeBack((lt - 0.5) / 0.4);
    if (sb > 0) {
      ctx.save(); ctx.translate(880, 430); ctx.scale(sb, sb); ctx.rotate(0.2 + Math.sin(lt * 3) * 0.05);
      ctx.fillStyle = theme.priceBg === '#ffffff' ? '#e3141b' : theme.priceBg;
      ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 20;
      burst(ctx, 0, 0, 125, 100, 16); ctx.shadowColor = 'transparent';
      ctx.fillStyle = theme.priceFg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `900 64px ${FONT}`; ctx.fillText(`-${pct}%`, 0, 4);
      ctx.restore();
    }
  }

  // Nome
  const an = easeOut((lt - 0.2) / 0.5);
  ctx.save(); ctx.globalAlpha = an; ctx.translate((1 - an) * 200, 0);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 86px ${FONT}`;
  const lines = wrap(ctx, p.name.toUpperCase(), 960, 2);
  const nameColor = theme.text;
  const nameStroke = theme.text === '#1d1d1d' ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.5)';
  lines.forEach((l, i) => {
    fitFont(ctx, l, 960, 86);
    outlinedText(ctx, l, W / 2, 1240 + i * 92 - (lines.length - 1) * 46, nameColor, nameStroke, 14);
  });
  ctx.restore();

  // Preço
  const priceY = 1530;
  // Selos com faixa escrita (OFERTA, PROMOÇÃO...) ganham espaço extra para não cobrir o "DE R$"
  const labeled = isPromo && !!PRICE_STYLES.find(s => s.id === state.priceStyle)?.label;
  const tagY = priceY + (labeled ? 85 : 30), oldY = priceY - (labeled ? 185 : 165);
  if (isPromo) {
    const ao = easeOut((lt - 0.35) / 0.4);
    ctx.save(); ctx.globalAlpha = ao; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `800 58px ${FONT}`;
    const txt = `DE R$ ${fmtPrice(old)}`;
    outlinedText(ctx, txt, W / 2, oldY, theme.text, theme.text === '#1d1d1d' ? null : 'rgba(0,0,0,0.5)', 10);
    const tw = ctx.measureText(txt).width;
    ctx.strokeStyle = theme.priceBg === '#ffffff' ? '#e3141b' : theme.priceBg; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(W / 2 - tw / 2 - 10, oldY + 5); ctx.lineTo(W / 2 + tw / 2 + 10, oldY - 7); ctx.stroke();
    ctx.restore();
  }
  const pb = easeBack((lt - 0.45) / 0.5);
  if (pb > 0) {
    const pulse = 1 + Math.max(0, Math.sin((lt - 1) * 5)) * 0.025;
    ctx.save(); ctx.translate(W / 2, tagY); ctx.scale(pb * pulse, pb * pulse); ctx.rotate(-0.03);
    drawPriceTag(ctx, { styleId: state.priceStyle, theme, price, unit: UNITS[p.unit]?.short || '', isPromo, t: lt });
    ctx.restore();
  }

  // Contador de produtos
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 34px ${FONT}`; ctx.globalAlpha = 0.85;
  const dots = Math.min(count, 15);
  for (let i = 0; i < dots; i++) {
    ctx.fillStyle = i === seg.index ? theme.accent : 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.arc(W / 2 + (i - (dots - 1) / 2) * 30, 1755, i === seg.index ? 10 : 7, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function burst(ctx, x, y, r1, r2, n) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i * Math.PI) / n, r = i % 2 ? r2 : r1;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill();
}

function drawOutro(ctx, seg, lt, state, theme, assets) {
  const a = easeBack(lt / 0.7);
  ctx.save(); ctx.translate(W / 2, 600); ctx.scale(a, a);
  drawLogo(ctx, assets, 0, 0, 700, 460, state.store);
  ctx.restore();
  const msg = theme.natal ? 'FELIZ NATAL!' : 'APROVEITE!';
  drawRibbonSafe(ctx, msg, 1030, theme, (lt - 0.3) / 0.6);
  const b = easeOut((lt - 0.7) / 0.6);
  ctx.globalAlpha = b; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const dark = theme.text === '#1d1d1d';
  const fill = dark ? '#1d1d1d' : '#fff', stroke = dark ? null : 'rgba(0,0,0,0.45)';
  ctx.font = `800 62px ${FONT}`;
  outlinedText(ctx, 'Venha conferir!', W / 2, 1230, fill, stroke, 10);
  let y = 1330;
  for (const line of [state.store.address, state.store.phone && `📞 ${state.store.phone}`, state.store.validity].filter(Boolean)) {
    fitFont(ctx, line, 940, 46, 700);
    outlinedText(ctx, line, W / 2, y, fill, stroke, 8); y += 75;
  }
  ctx.font = `600 32px ${FONT}`;
  outlinedText(ctx, 'Ofertas válidas enquanto durarem os estoques.', W / 2, 1700, fill, stroke, 6);
  ctx.globalAlpha = 1;
}

/** Desenha o quadro do tempo t (segundos) */
export function drawFrame(ctx, state, assets, timeline, t) {
  const theme = getTheme(state);
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  drawBackground(ctx, theme, t, assets);
  const seg = timeline.segs.find(s => t >= s.start && t < s.start + s.dur) || timeline.segs[timeline.segs.length - 1];
  const lt = t - seg.start;
  const count = timeline.segs.filter(s => s.type === 'product').length;

  // Transição: leve fade nas bordas da cena
  const fadeOut = clamp((seg.start + seg.dur - t) / 0.25);
  ctx.globalAlpha = fadeOut;
  if (seg.type === 'intro') drawIntro(ctx, seg, lt, state, theme, assets);
  else if (seg.type === 'product') drawProduct(ctx, seg, lt, state, theme, assets, count);
  else drawOutro(ctx, seg, lt, state, theme, assets);
  ctx.globalAlpha = 1;

  if (theme.snow) drawSnow(ctx, t);
  if (seg.type === 'product') drawFooter(ctx, theme, state);
  ctx.restore();
  return seg;
}

/* ------------------------------ Selos de preço ------------------------------ */

function tagShape(ctx, shape, w, h) {
  const x = -w / 2, y = -h / 2;
  ctx.beginPath();
  if (shape === 'burst') {
    const n = 22, rx = w / 2 + 70, ry = h / 2 + 70;
    for (let i = 0; i < n * 2; i++) {
      const a = (i * Math.PI) / n, k = i % 2 ? 0.86 : 1;
      ctx.lineTo(Math.cos(a) * rx * k, Math.sin(a) * ry * k);
    }
    ctx.closePath();
  } else if (shape === 'tag') {
    const notch = 80, r = 30;
    ctx.moveTo(x + notch, y);
    ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + notch, y + h); ctx.lineTo(x - 10, 0); ctx.closePath();
  } else if (shape === 'bubble') {
    const r = 50;
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.lineTo(x + 180, y + h); ctx.lineTo(x + 60, y + h + 70); ctx.lineTo(x + 110, y + h);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  } else if (shape === 'arrow') {
    ctx.moveTo(x, y); ctx.lineTo(x + w - 40, y); ctx.lineTo(x + w + 50, 0); ctx.lineTo(x + w - 40, y + h);
    ctx.lineTo(x, y + h); ctx.lineTo(x + 50, 0); ctx.closePath();
  } else if (shape === 'ticket') {
    const r = 36;
    ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, -r); ctx.arc(x + w, 0, r, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, r); ctx.arc(x, 0, r, Math.PI / 2, -Math.PI / 2, true); ctx.closePath();
  } else {
    const r = shape === 'square' ? 8 : 44;
    rr(ctx, x, y, w, h, r);
  }
}

/** Desenha o selo de preço centralizado na origem. opts: { styleId, theme, price, unit, isPromo, t } */
export function drawPriceTag(ctx, { styleId, theme, price, unit = '', isPromo = false, t = 2 }) {
  const st = PRICE_STYLES.find(s => s.id === styleId) || PRICE_STYLES[0];
  const bg = st.bg || theme.priceBg, fg = st.fg || theme.priceFg;
  const [ri, ce] = fmtPrice(price).split(',');
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.font = `900 230px ${FONT}`; const wInt = ctx.measureText(ri).width;
  ctx.font = `900 96px ${FONT}`; const wCe = ctx.measureText(',' + ce).width;
  ctx.font = `800 70px ${FONT}`; const wRs = ctx.measureText('R$').width;
  ctx.font = `800 52px ${FONT}`; const wU = unit ? ctx.measureText(unit).width : 0;
  const total = wRs + 20 + wInt + Math.max(wCe, wU) + 10;
  const boxW = Math.max(total + 120, 560), boxH = 290;
  // preços grandes (ex.: 1.899,90) encolhem para caber na tela
  const fit = Math.min(1, 900 / (boxW + (st.shape === 'burst' ? 140 : st.shape === 'arrow' ? 100 : 0)));
  ctx.scale(fit, fit);

  // Fundo do selo
  ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 16;
  if (st.border === 'stripes') {
    const pc = document.createElement('canvas'); pc.width = pc.height = 40;
    const px = pc.getContext('2d'); px.fillStyle = '#ffd400'; px.fillRect(0, 0, 40, 40);
    px.fillStyle = '#111'; px.beginPath(); px.moveTo(0, 0); px.lineTo(20, 0); px.lineTo(0, 20); px.fill();
    px.beginPath(); px.moveTo(40, 0); px.lineTo(40, 20); px.lineTo(20, 40); px.lineTo(0, 40); px.fill();
    ctx.fillStyle = ctx.createPattern(pc, 'repeat');
    rr(ctx, -boxW / 2 - 22, -boxH / 2 - 22, boxW + 44, boxH + 44, 30); ctx.fill();
    ctx.shadowColor = 'transparent';
  }
  ctx.fillStyle = bg; tagShape(ctx, st.shape, boxW, boxH); ctx.fill();
  ctx.shadowColor = 'transparent';
  if (st.border === 'dashed') {
    ctx.setLineDash([22, 14]); ctx.lineWidth = 7; ctx.strokeStyle = fg;
    rr(ctx, -boxW / 2 + 18, -boxH / 2 + 18, boxW - 36, boxH - 36, 30); ctx.stroke(); ctx.setLineDash([]);
  }
  if (st.shape === 'tag') { // furo da etiqueta
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(-boxW / 2 + 40, 0, 16, 0, 7); ctx.fill();
  }
  if (st.shine) { // brilho passando
    ctx.save(); tagShape(ctx, st.shape, boxW, boxH); ctx.clip();
    const sx = ((t * 0.6) % 1.6 - 0.3) * boxW * 1.6 - boxW;
    const g = ctx.createLinearGradient(sx, 0, sx + 160, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(-boxW, -boxH, boxW * 2, boxH * 2); ctx.restore();
  }

  // Texto do preço
  const off = st.shape === 'tag' ? 30 : st.shape === 'arrow' ? 10 : 0;
  if (isPromo && !st.label) {
    ctx.fillStyle = fg; ctx.font = `900 40px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('POR APENAS', off, -boxH / 2 + 50);
  }
  let x = -total / 2 + off; const base = isPromo && !st.label ? 105 : 80;
  ctx.textAlign = 'left'; ctx.fillStyle = fg;
  ctx.font = `800 70px ${FONT}`; ctx.fillText('R$', x, base - 95); x += wRs + 20;
  ctx.font = `900 230px ${FONT}`; ctx.fillText(ri, x, base); x += wInt + 6;
  ctx.font = `900 96px ${FONT}`; ctx.fillText(',' + ce, x, base - 120);
  if (unit) { ctx.font = `800 52px ${FONT}`; ctx.fillText(unit, x, base - 10); }

  // Faixa com a palavra (OFERTA, PROMOÇÃO...)
  if (st.label) {
    const lb = st.labelBg || (theme.accent !== bg ? theme.accent : '#111');
    ctx.save(); ctx.translate(st.labelX || 0, -boxH / 2 - (st.shape === 'burst' ? 70 : 18)); ctx.rotate(st.labelTilt ?? -0.06);
    ctx.font = `900 74px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(st.label).width;
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    ctx.fillStyle = lb; rr(ctx, -tw / 2 - 34, -52, tw + 68, 104, 18); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = st.labelFg || contrastOn(lb); ctx.fillText(st.label, 0, 4);
    ctx.restore();
  }
  ctx.restore();
}
