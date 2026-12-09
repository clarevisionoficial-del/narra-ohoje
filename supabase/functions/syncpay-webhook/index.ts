// SyncPay -> libera o acesso pelo e-mail da compra.
//
// 1) POST ?setup=<código>  : registra este endereço como webhook na SyncPay (usa SYNCPAY_CLIENT_ID/SECRET)
//                            e guarda o segredo de assinatura. O código é de uso único (private.syncpay_config).
// 2) POST da SyncPay       : confere a assinatura X-SyncPay-Signature (HMAC-SHA256, t=<unix>,v1=<hex>),
//                            "completed" libera o e-mail; reembolso/chargeback bloqueia.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const API = 'https://api.syncpayments.com.br/api/partner/v1';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function hmacHex(secret: string, msg: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg)));
  return [...sig].map(b => b.toString(16).padStart(2, '0')).join('');
}
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function getConfig() {
  const { data, error } = await db.rpc('syncpay_config_get');
  if (error) throw error;
  return (data || {}) as Record<string, any>;
}

async function syncpayToken() {
  const r = await fetch(`${API}/auth-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ client_id: Deno.env.get('SYNCPAY_CLIENT_ID'), client_secret: Deno.env.get('SYNCPAY_CLIENT_SECRET') }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(`auth-token ${r.status}: ${JSON.stringify(j).slice(0, 300)}`);
  return j.access_token as string;
}

async function setup(req: Request, code: string) {
  const cfg = await getConfig();
  if (!cfg.setup_code || !safeEqual(cfg.setup_code, code)) return json({ error: 'código inválido' }, 403);
  const token = await syncpayToken();
  const h = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' };

  // Produtos (para poder limitar a liberação a este produto depois)
  const pr = await fetch(`${API}/products?per_page=100`, { headers: h });
  const produtos = pr.ok ? ((await pr.json()).data || []).map((p: any) => ({
    reference_id: p.reference_id, name: p.name, status: p.status, price: p.price, checkout_url: p.checkout_url,
  })) : { erro: pr.status, corpo: (await pr.text()).slice(0, 300) };

  // Endereço público desta função
  const url = `${Deno.env.get('SUPABASE_URL')}/functions/v1/syncpay-webhook`;
  let webhook: any = null;
  if (!cfg.webhook_secret) {
    const wr = await fetch(`${API}/webhooks`, {
      method: 'POST', headers: h,
      body: JSON.stringify({ title: 'Ofertas em Vídeo - liberar acesso', url, event: 'transaction', trigger_all_products: true }),
    });
    webhook = await wr.json().catch(() => ({}));
    if (!wr.ok || !webhook.token) {
      await db.rpc('syncpay_config_set', { p: { produtos_disponiveis: produtos } });
      return json({ error: `criar webhook ${wr.status}`, detalhe: webhook }, 502);
    }
  }
  await db.rpc('syncpay_config_set', {
    p: {
      ...(webhook ? { webhook_id: String(webhook.id), webhook_secret: webhook.token } : {}),
      produtos_disponiveis: produtos,
      setup_code: null,
    },
  });
  return json({ ok: true, webhook_id: webhook?.id ?? cfg.webhook_id, url, produtos });
}

async function receive(req: Request) {
  const raw = await req.text();
  const cfg = await getConfig();
  const secret = cfg.webhook_secret || Deno.env.get('SYNCPAY_WEBHOOK_SECRET');
  if (!secret) return json({ error: 'webhook ainda não configurado' }, 503);

  // Assinatura: t=<unix>,v1=<hex>  sobre "{t}.{corpo bruto}"
  const sigHeader = req.headers.get('x-syncpay-signature') || '';
  const parts = Object.fromEntries(sigHeader.split(',').map(s => s.trim().split('=')).filter(p => p.length === 2));
  const t = Number(parts.t);
  if (!t || !parts.v1) return json({ error: 'assinatura ausente' }, 401);
  if (Math.abs(Date.now() / 1000 - t) > 300) return json({ error: 'assinatura expirada' }, 401);
  const expected = await hmacHex(secret, `${parts.t}.${raw}`);
  if (!safeEqual(expected, String(parts.v1).toLowerCase())) return json({ error: 'assinatura inválida' }, 401);

  let body: any;
  try { body = JSON.parse(raw); } catch { return json({ error: 'json inválido' }, 400); }
  const tx = body.transaction || body.data || {};
  const evento = body.event || req.headers.get('x-syncpay-event') || '';
  const status = String(tx.status || body.status || '').toLowerCase();
  const email = String(tx.customer?.email || body.customer?.email || tx.client?.email || '').trim().toLowerCase();
  const items = tx.checkout?.items || body.checkout?.items || [];
  const produtos: string[] = items.map((i: any) => i.reference_id).filter(Boolean);
  const nomes: string[] = items.map((i: any) => i.name).filter(Boolean);
  const txId = String(tx.id || tx.reference_id || tx.identifier || body.event_id || '');
  const eventId = String(body.event_id || req.headers.get('x-syncpay-delivery') || crypto.randomUUID());

  let resultado = 'ignorado';
  const permitidos: string[] | null = cfg.produtos_permitidos;
  const doProduto = !permitidos?.length || produtos.some(p => permitidos.includes(p));

  if (!email) resultado = 'sem e-mail';
  else if (!doProduto) resultado = 'outro produto';
  else if (status === 'completed') {
    const { error } = await db.from('acessos').upsert({
      email, status: 'ativo', origem: 'syncpay', transacao_id: txId, produto: nomes.join(', ') || null, atualizado_em: new Date().toISOString(),
    });
    resultado = error ? `erro: ${error.message}` : 'liberado';
  } else if (['refunded', 'chargeback', 'med'].includes(status)) {
    // Só bloqueia se o acesso veio desta mesma transação (não mexe em liberação manual)
    const { error } = await db.from('acessos').update({ status: 'bloqueado', atualizado_em: new Date().toISOString(), observacao: `SyncPay: ${status}` })
      .eq('email', email).eq('origem', 'syncpay').eq('transacao_id', txId);
    resultado = error ? `erro: ${error.message}` : 'bloqueado';
  }

  await db.rpc('syncpay_registrar_evento', { p: { event_id: eventId, evento, status, email, produtos, resultado } });
  if (resultado.startsWith('erro')) return json({ error: resultado }, 500); // SyncPay tenta de novo
  return json({ ok: true, resultado });
}

Deno.serve(async req => {
  if (req.method !== 'POST') return json({ ok: true, info: 'webhook SyncPay - Ofertas em Vídeo' });
  try {
    const code = new URL(req.url).searchParams.get('setup');
    return code ? await setup(req, code) : await receive(req);
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
