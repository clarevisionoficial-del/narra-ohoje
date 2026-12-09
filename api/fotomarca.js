// Função serverless (Vercel): GET /api/fotomarca?q=nome | ?img=URL
import { searchBrandPhotos, proxyImage } from '../lib/fotomarca.js';

export default async function handler(req, res) {
  try {
    if (req.query.img) {
      const out = await proxyImage(String(req.query.img));
      if (out.status !== 200) return res.status(out.status).json(out.body);
      res.setHeader('Content-Type', out.contentType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
      return res.status(200).send(out.body);
    }
    const out = await searchBrandPhotos(String(req.query.q || ''));
    if (out.status === 200) res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
    return res.status(out.status).json(out.body);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Erro ao buscar fotos.' });
  }
}
