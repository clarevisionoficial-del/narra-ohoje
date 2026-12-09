// Função da Netlify: GET /api/fotomarca?q=nome  -> fotos reais de produtos de marca (Open Food Facts e afins)
//                    GET /api/fotomarca?img=URL -> repassa a foto (só dos domínios dessas bases)
import { searchBrandPhotos, proxyImage } from '../../lib/fotomarca.js';

export default async (req) => {
  const sp = new URL(req.url).searchParams;
  try {
    if (sp.get('img')) {
      const out = await proxyImage(sp.get('img'));
      if (out.status !== 200) return Response.json(out.body, { status: out.status });
      return new Response(out.body, { status: 200, headers: {
        'Content-Type': out.contentType, 'Cache-Control': 'public, max-age=31536000, immutable',
        'Netlify-CDN-Cache-Control': 'public, s-maxage=31536000, durable' } });
    }
    const out = await searchBrandPhotos(sp.get('q'));
    return Response.json(out.body, { status: out.status, headers: out.status === 200
      ? { 'Cache-Control': 'public, max-age=3600', 'Netlify-CDN-Cache-Control': 'public, s-maxage=86400, durable' } : {} });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'Erro ao buscar fotos.' }, { status: 500 });
  }
};

export const config = { path: '/api/fotomarca' };
