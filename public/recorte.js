// Recorte automático do fundo de fotos de produto, feito no próprio navegador (sem enviar a foto a ninguém).
// Funciona melhor com o produto sobre fundo liso (parede, mesa, papel, foto de fornecedor com fundo branco).
// Ideia: a cor que domina as bordas da foto é o "fundo"; ele é preenchido a partir das bordas enquanto a cor
// continuar parecida, então o que sobra no meio é o produto.

const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

/**
 * @param {HTMLImageElement|HTMLCanvasElement} img
 * @param {number} max lado máximo do resultado
 * @returns {{canvas: HTMLCanvasElement, ok: boolean, coverage: number}}
 */
export function removeBackground(img, max = 900) {
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * s)), h = Math.max(1, Math.round(img.height * s));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const id = ctx.getImageData(0, 0, w, h), px = id.data, n = w * h;

  // Se a imagem já tem transparência (PNG recortado), não mexe.
  let transp = 0;
  for (let i = 3; i < px.length; i += 4 * 7) if (px[i] < 200) transp++;
  if (transp > n / 7 * 0.05) return { canvas: c, ok: true, coverage: 1, already: true };

  // Cor de referência do fundo: mediana dos pixels da borda (2 px de espessura)
  const border = [];
  const pushPx = (x, y) => { const i = (y * w + x) * 4; border.push([px[i], px[i + 1], px[i + 2]]); };
  for (let x = 0; x < w; x++) for (let t = 0; t < 2; t++) { pushPx(x, t); pushPx(x, h - 1 - t); }
  for (let y = 0; y < h; y++) for (let t = 0; t < 2; t++) { pushPx(t, y); pushPx(w - 1 - t, y); }
  const med = k => { const a = border.map(p => p[k]).sort((x, y) => x - y); return a[a.length >> 1]; };
  const ref = [med(0), med(1), med(2)];
  const dist = i => {
    const dr = px[i] - ref[0], dg = px[i + 1] - ref[1], db = px[i + 2] - ref[2];
    return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11 + (lum(px[i], px[i + 1], px[i + 2]) - lum(...ref)) ** 2 * 0.5);
  };
  // Tolerância adaptativa: quanto mais "sujo" o fundo, mais folga
  const bd = border.map(([r, g, b]) => { const dr = r - ref[0], dg = g - ref[1], db = b - ref[2]; return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11); }).sort((a, b) => a - b);
  const spread = bd[Math.floor(bd.length * 0.8)];
  const T = Math.min(70, Math.max(22, spread * 1.6 + 14));

  // Preenchimento a partir das bordas
  const bg = new Uint8Array(n), D = new Float32Array(n);
  for (let p = 0; p < n; p++) D[p] = dist(p * 4);
  const stack = [];
  const seed = p => { if (!bg[p] && D[p] < T) { bg[p] = 1; stack.push(p); } };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  while (stack.length) {
    const p = stack.pop(), x = p % w;
    if (x > 0) seed(p - 1);
    if (x < w - 1) seed(p + 1);
    if (p >= w) seed(p - w);
    if (p < n - w) seed(p + w);
  }

  // Mantém só o maior bloco do produto (tira sujeirinhas soltas)
  const lab = new Int32Array(n); let best = 0, bestSize = 0, cur = 0;
  for (let p = 0; p < n; p++) {
    if (bg[p] || lab[p]) continue;
    cur++; let size = 0; stack.push(p); lab[p] = cur;
    while (stack.length) {
      const q = stack.pop(), x = q % w; size++;
      const nb = [x > 0 ? q - 1 : -1, x < w - 1 ? q + 1 : -1, q >= w ? q - w : -1, q < n - w ? q + w : -1];
      for (const r of nb) if (r >= 0 && !bg[r] && !lab[r]) { lab[r] = cur; stack.push(r); }
    }
    if (size > bestSize) { bestSize = size; best = cur; }
  }
  const sizes = new Map();
  for (let p = 0; p < n; p++) if (lab[p]) sizes.set(lab[p], (sizes.get(lab[p]) || 0) + 1);
  const keep = new Uint8Array(n);
  for (let p = 0; p < n; p++) if (lab[p] && (lab[p] === best || sizes.get(lab[p]) > bestSize * 0.06)) keep[p] = 1;

  const coverage = keep.reduce((a, v) => a + v, 0) / n;
  const ok = coverage > 0.06 && coverage < 0.96;
  if (!ok) return { canvas: c, ok: false, coverage };

  // Borda suave: alfa proporcional à distância da cor do fundo perto da fronteira + leve desfoque
  const a = new Float32Array(n);
  for (let p = 0; p < n; p++) a[p] = keep[p] ? 1 : Math.max(0, Math.min(1, (D[p] - T * 0.6) / (T * 0.6))) * (bg[p] ? 0 : 1);
  const b2 = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s2 = 0, k = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      s2 += a[yy * w + xx]; k++;
    }
    const p = y * w + x; b2[p] = keep[p] ? Math.max(a[p] * 0.85, s2 / k) : s2 / k * 0.9;
  }
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let p = 0; p < n; p++) {
    px[p * 4 + 3] = Math.round(b2[p] * 255);
    if (b2[p] > 0.1) { const x = p % w, y = (p / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  ctx.putImageData(id, 0, 0);

  // Corta a sobra transparente em volta do produto
  const pad = 6;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return { canvas: out, ok: true, coverage };
}
