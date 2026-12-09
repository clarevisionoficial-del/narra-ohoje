// Gera o roteiro da locução com a IA do ChatGPT (API da OpenAI).
// A chave fica SÓ no servidor: variável de ambiente OPENAI_API_KEY.
// Modelo opcional: OPENAI_MODEL (padrão gpt-5.4-mini).

const MAX_LINE = 220;

export function aiEnabled() {
  return !!process.env.OPENAI_API_KEY;
}

const clean = (v, n = 80) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/**
 * body: { store:{name,phone,address,validity}, natal:boolean, tom:string,
 *         products:[{name, unitSpoken, priceSpoken, oldPriceSpoken, promo}] }
 * @returns {Promise<{status:number, body:object}>}
 */
export async function gerarRoteiro(body) {
  if (!aiEnabled()) {
    return { status: 501, body: { error: 'A IA ainda não está ligada. Configure OPENAI_API_KEY no servidor.' } };
  }
  const store = body?.store || {};
  const products = Array.isArray(body?.products) ? body.products.slice(0, 15) : [];
  if (!products.length) return { status: 400, body: { error: 'Adicione pelo menos um produto com preço.' } };

  const tons = { animado: 'animado e alegre, de locutor de supermercado', urgente: 'de urgência, "corre que acaba"', natal: 'festivo de Natal, caloroso', classico: 'clássico de rádio, claro e direto' };
  const tom = tons[body?.tom] || (body?.natal ? tons.natal : tons.animado);

  const lista = products.map((p, i) => {
    const preco = clean(p.priceSpoken, 120);
    const antigo = p.promo && p.oldPriceSpoken ? `, preço antigo: ${clean(p.oldPriceSpoken, 120)}` : '';
    return `${i + 1}. ${clean(p.name)}${p.unitSpoken ? ` (preço ${clean(p.unitSpoken, 20)})` : ''} — preço: ${preco}${antigo}`;
  }).join('\n');

  const loja = clean(store.name) || 'o supermercado';
  const info = [store.phone && `WhatsApp/telefone: ${clean(store.phone, 30)}`, store.address && `Endereço: ${clean(store.address)}`, store.validity && `Validade: ${clean(store.validity)}`]
    .filter(Boolean).join('\n');

  const system = 'Você é um redator de locução para anúncios de supermercado no Brasil. Escreve em português do Brasil, frases curtas, fáceis de falar em voz alta, com energia de carro de som/rádio. Nunca invente preços nem produtos.';
  const user = `Crie o roteiro de locução de um vídeo de ofertas.
Loja: ${loja}
${info}
Tom: ${tom}

Produtos (na ordem):
${lista}

Regras:
- "abertura": 1 ou 2 frases chamando atenção e citando a loja (máx. 160 caracteres).
- "produtos": uma fala por produto, NA MESMA ORDEM, cada uma com no máximo 150 caracteres. Use o preço EXATAMENTE como está escrito por extenso. Se houver preço antigo, diga "de ... por apenas ...". Varie o jeito de falar entre os produtos.
- "encerramento": convite para ir à loja (pode citar endereço ou WhatsApp se houver) e lembrar que é enquanto durarem os estoques (máx. 180 caracteres).
- Não use emojis, hashtags, números com R$ ou símbolos: tudo por extenso, do jeito que se fala.
Responda só com JSON: {"abertura": "...", "produtos": ["...", "..."], "encerramento": "..."}`;

  const model = (process.env.OPENAI_MODEL || 'gpt-5.4-mini').trim();
  const payload = {
    model,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    response_format: { type: 'json_object' },
  };
  // gpt-5 / gpt-5-mini aceitam 'minimal'; gpt-5.1 em diante usam 'none'. Outros modelos usam temperatura.
  if (/^gpt-5(-mini|-nano)?(-20\d\d-\d\d-\d\d)?$/.test(model) || /^o\d/.test(model)) payload.reasoning_effort = 'minimal';
  else if (/^gpt-5\./.test(model)) payload.reasoning_effort = 'none';
  else payload.temperature = 0.9;

  const call = p => fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(p),
  });
  let r = await call(payload);
  if (r.status === 400 && ('reasoning_effort' in payload || 'temperature' in payload)) {
    // O modelo não aceitou o parâmetro: tenta de novo sem ele
    const detail = await r.text().catch(() => '');
    console.error('OpenAI 400, tentando sem reasoning_effort/temperature:', detail.slice(0, 300));
    const { reasoning_effort, temperature, ...rest } = payload;
    r = await call(rest);
  }
  if (!r.ok) {
    const detail = await r.text().catch(() => '');
    console.error('OpenAI erro', r.status, detail.slice(0, 400));
    const msg = r.status === 401 ? 'Chave da OpenAI inválida.' : r.status === 404 ? `Modelo "${model}" não disponível na sua conta OpenAI. Ajuste OPENAI_MODEL.` : r.status === 429 ? 'Limite ou saldo da OpenAI esgotado. Verifique os créditos da conta.' : 'Falha ao gerar o roteiro. Tente de novo.';
    return { status: 502, body: { error: msg } };
  }
  const data = await r.json();
  let out;
  try { out = JSON.parse(data.choices?.[0]?.message?.content || '{}'); } catch { out = {}; }
  const linhas = Array.isArray(out.produtos) ? out.produtos : [];
  if (!out.abertura || linhas.length < products.length) {
    return { status: 502, body: { error: 'A IA respondeu fora do formato. Tente de novo.' } };
  }
  return {
    status: 200,
    body: {
      abertura: clean(out.abertura, MAX_LINE),
      produtos: linhas.slice(0, products.length).map(l => clean(l, MAX_LINE)),
      encerramento: clean(out.encerramento, MAX_LINE),
    },
  };
}
