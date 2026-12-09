# 🎬 Ofertas em Vídeo

Site para donos de supermercado criarem **vídeos de ofertas com locução** em poucos minutos.

## O que o lojista faz

1. **Loja** – escolhe o **tipo de loja** (Supermercado, Açougue, Hortifrúti, Farmácia, Eletrodomésticos, Móveis, Roupas e Calçados), envia a logo, nome, WhatsApp, endereço e validade das ofertas.
2. **Tema** – escolhe um fundo pronto (5 de Natal + Ofertão, Hortifrúti, Açougue) ou envia a própria imagem.
3. **Selo do preço** – escolhe o fundo que fica atrás do preço: Clássico, Oferta, Promoção, Super Oferta, Imperdível, Só Hoje, Liquida, Preço Baixo, Black Friday ou Oferta de Natal.
4. **Produtos** – escolhe entre 97 produtos já configurados, com **foto real sem fundo**, filtrados pelo tipo de loja (ceia de Natal, mercearia, bebidas, açougue, hortifrúti, laticínios, limpeza, farmácia, eletrodomésticos, móveis, moda) ou cria um novo. Coloca o preço, a unidade (un, kg, dúzia...) e marca **"Em promoção"** para mostrar "DE R$ X POR R$ Y" com selo de desconto. Pode trocar o ícone por foto do produto.
5. **Voz** – escolhe entre 8 vozes e pode ouvir cada uma. O roteiro é montado sozinho (preço falado por extenso), pode ser gerado com IA e editado.
6. **Gerar** – o vídeo vertical 1080×1920 (Reels/Stories/Status) é montado com a narração e aparece o botão **Baixar**.

A prévia animada aparece ao lado o tempo todo, antes de gerar. Enquanto o lojista ainda não adicionou produtos, a prévia mostra 3 produtos de exemplo do tipo de loja escolhido.

## Como funciona

- O vídeo é montado **no navegador do cliente** (canvas + MediaRecorder): não precisa de servidor de vídeo.
  No Chrome/Edge atual sai em **MP4**; em navegadores antigos sai em WebM.
- A voz vem da **ElevenLabs** pelo endpoint `POST /api/tts` (a chave fica só no servidor).
- Sem a chave configurada o site roda em **modo demonstração** (áudio de teste) para você testar tudo.

```
public/          site (HTML, CSS, JS — sem build)
  data.js        produtos pré-configurados e temas
  produtos/      fotos dos produtos (WebP transparente)
  render.js      desenho do vídeo, roteiro e preço por extenso
  app.js         tela do editor, prévia e geração
api/             funções serverless (Vercel): /api/tts e /api/voices
netlify/         as mesmas funções para a Netlify
lib/tts.js       integração ElevenLabs + vozes
server.js        servidor Node sem dependências (para rodar local ou em VPS)
```

## Rodar no computador

Precisa do Node 18 ou mais novo.

```bash
ELEVENLABS_API_KEY=sua_chave node server.js
# abra http://localhost:3000
```

## Publicar na Vercel (grátis)

1. Importe este repositório em vercel.com → **Add New → Project**.
2. Framework: **Other**. Não precisa de comando de build.
3. Em **Settings → Environment Variables**, crie `ELEVENLABS_API_KEY` com a sua chave.
4. Deploy. Pronto.

## Publicar na Netlify (grátis)

1. Em app.netlify.com → **Add new site → Import an existing project** → escolha este repositório do GitHub.
2. Deixe o comando de build vazio. A pasta de publicação (`public`) e as funções já vêm do `netlify.toml`.
3. Em **Site configuration → Environment variables**, crie `ELEVENLABS_API_KEY` com a sua chave.
4. Deploy (se criou a variável depois, faça **Trigger deploy** de novo).

Também roda em Render, Railway ou qualquer VPS com `npm start`.

## Roteiro com IA (ChatGPT / OpenAI)

O botão **✨ Gerar roteiro com IA** escreve abertura, uma fala por produto e encerramento usando o nome da loja,
telefone, endereço, validade e os produtos com preço (já por extenso, para a voz falar certo). O lojista pode editar depois.

1. Em platform.openai.com → **API keys** → **Create new secret key**. Adicione saldo em **Billing** (a API é cobrada à parte do ChatGPT Plus).
2. No servidor (Netlify: **Site configuration → Environment variables**) crie `OPENAI_API_KEY` com a chave.
3. Opcional: `OPENAI_MODEL` (padrão `gpt-5.4-mini`).
4. Publique de novo (**Trigger deploy**).

A chave nunca vai para o navegador: o site chama `/api/roteiro` e o servidor fala com a OpenAI.

## Login e "Meus vídeos" (Supabase)

Com o login ligado, ninguém de fora usa o site nem gasta seus créditos: `/api/tts` e `/api/roteiro` só respondem
para quem entrou com e-mail e senha. Cada vídeo gerado também fica salvo na conta do cliente, em **🎞️ Meus vídeos**,
para assistir, baixar de novo ou excluir.

1. Crie uma conta grátis em **supabase.com** → **New project** (região São Paulo).
2. **SQL Editor → New query**: cole o arquivo `supabase/setup.sql` e clique em **Run** (cria o armazenamento privado dos vídeos).
3. **Authentication → Sign In / Providers**: deixe **Allow new users to sign up** ligado (o acesso é controlado pela compra)
   e desligue **Confirm email**.
4. **Authentication → URL Configuration**: em **Site URL** coloque o endereço do site (ex.: `https://seusite.netlify.app`).
   É para onde vai o link de "Esqueci minha senha".
5. **Project Settings → API**: copie a **Project URL** e a **anon public key**.
6. Na Netlify (**Site configuration → Environment variables**) crie `SUPABASE_URL` e `SUPABASE_ANON_KEY` e publique de novo.

### Acesso liberado pela compra (SyncPay)

O cliente cria a própria conta no site (**Criar minha conta**), com o aviso para usar **o mesmo e-mail da compra**.
O acesso só abre quando esse e-mail tem uma compra aprovada:

1. A SyncPay avisa o pagamento na Edge Function `syncpay-webhook` do Supabase (webhook do tipo `transaction`,
   assinatura HMAC conferida). Status `completed` libera o e-mail na tabela `acessos`; reembolso/chargeback bloqueia.
2. Quem entrou sem compra aprovada vê a tela "Acesso aguardando liberação", que confere sozinha a cada 15 s.
3. `/api/tts` e `/api/roteiro` também recusam quem não tem acesso (não dá para burlar pelo navegador).

Configuração (já feita): segredos `SYNCPAY_CLIENT_ID` e `SYNCPAY_CLIENT_SECRET` em Supabase → Edge Functions → Secrets;
o webhook foi cadastrado na SyncPay pela própria função. No Supabase, **Allow new users to sign up** precisa estar **ligado**
e **Confirm email** desligado.

### Limite de 3 vídeos por dia

Cada cliente pode gerar **3 vídeos por dia** (renova à meia-noite, horário de Brasília). O site mostra
quantos ainda restam hoje e avisa que o limite é diário. O servidor só gera locução para um vídeo que foi
"reservado" no limite do dia, então não dá para burlar pelo navegador. Se a geração falhar logo no começo
(antes de 3 falas prontas), o vídeo volta para o limite.

Mudar o limite de alguém: Table Editor → `acessos` → coluna `limite_diario`. (A sua conta está com 50.)

**Liberar alguém na mão** (cortesia, compra por fora): Supabase → Table Editor → `acessos` → Insert row
(e-mail em minúsculas, status `ativo`, origem `manual`). **Bloquear:** mude o status para `bloqueado`.
Histórico dos avisos recebidos: tabela `private.syncpay_eventos` (SQL Editor).

Para liberar só um produto específico (se você vende outros na SyncPay), preencha `produtos_permitidos`
em `private.syncpay_config` com o `reference_id` do produto.

Sem `SUPABASE_URL`/`SUPABASE_ANON_KEY` o site abre sem login (bom para testar no computador).

> A anon key é pública por natureza (vai para o navegador). Nunca coloque a **service_role key** no site.

## Fotos reais das marcas

- **Catálogo:** 225 produtos prontos, com o nome da marca (ex.: "Coca-Cola 2L", "Arroz Tio João 5kg", "Papel Higiênico Neve 12 rolos"). A imagem padrão de cada um é uma ilustração genérica, sem logotipo.
- **🔎 Foto da marca:** busca a foto da embalagem real nas bases abertas Open Food Facts, Open Beauty Facts e Open Products Facts. O fundo é recortado automaticamente.
  - Ao adicionar um produto do catálogo, o site tenta achar sozinho a foto da marca certa. Só usa a foto se a marca bater com o nome.
  - Essas fotos têm licença CC BY-SA. Por isso o vídeo mostra o crédito pequeno "Foto: Open Food Facts (CC BY-SA)" abaixo do produto.
  - A cobertura é boa para alimentos, bebidas, higiene e limpeza. É fraca para eletro, móveis e moda.
  - O navegador busca direto nas bases. Se falhar, usa a rota `/api/fotomarca` (busca e proxy de imagem, só para os domínios dessas bases).
- **📷 Sua foto:** o lojista envia a foto do produto (ex.: tirada na loja). O fundo é recortado e a foto fica salva na conta dele (bucket privado `fotos` no Supabase). Da próxima vez que ele adicionar o mesmo produto, a foto volta sozinha.

## Fundos com foto

`public/fundos/` tem 12 cenários 1080x1920 (Natal, corredor de mercado, feira, açougue, farmácia, tecnologia, casa, moda, Black Friday e 2 abstratos). Os temas `type: 'photo'` em `public/data.js` usam essas imagens com uma camada escura (`shade`) para o texto ficar legível. A lista mostra 8 temas e um botão "Ver mais fundos".

## Logo

O lojista ajusta o **tamanho** (40% a 250%), move com as setas ou **arrasta a logo direto na prévia**. Vale para todas as cenas.

## Vozes

Primeiro aparecem as **⭐ Mais usadas no Brasil**: as 12 vozes brasileiras com mais uso na Voice Library da ElevenLabs
(Marcio, Manoel, Locutor Propaganda, Marcio Grave, Lucas, Lendário, Borges, Paulo, Raquel, Roberta, Keren e Ana Alice).
Depois, as outras 8 (Will, Rômulo, Nassif, Gabriel, Daniel, Samuel, Marianne e Betina).

Se uma voz da biblioteca ainda não estiver na conta, o servidor **adiciona sozinho** em *My Voices* na primeira vez que ela for usada
(cada voz ocupa 1 espaço de voz da conta). Se der o erro "não está na conta", adicione manualmente em Voice Library → **Add to My Voices**.

Para trocar as vozes sem mexer no código, defina:

```
VOICES_JSON=[{"id":"ID_DA_VOZ","name":"Ana","gender":"Feminina","style":"Animada","top":true}, ...]
```

### Prévia das vozes (▶) sem gastar crédito

O botão ▶ toca uma locução de oferta fixa ("Atenção, clientes! Chegou o Natal de ofertas!..."). Ela é gerada **uma única vez
por voz** (na primeira vez que alguém clica) e fica guardada:
- Netlify: no **Netlify Blobs** + cache da CDN (dependência `@netlify/blobs`, instalada automaticamente no deploy)
- Servidor Node: na pasta `cache/amostras`
- Vercel: no cache da CDN

Depois disso, ninguém gasta crédito da ElevenLabs para escutar a prévia — só quando gera o vídeo.
Para regravar as amostras (ex.: mudou o texto), troque `SAMPLE_VERSION` em `lib/sample.js` e `v=1` em `public/app.js`.

## Custos

Cada vídeo usa cerca de 60–80 caracteres de locução por produto (≈ 1.000 caracteres para 12 produtos).
O `server.js` limita 60 falas por minuto por IP. Em produção, ligue o login (seção acima) para ninguém de fora
gastar seus créditos da ElevenLabs e da OpenAI.

Armazenamento dos vídeos: um vídeo de 30 s fica com ~15–20 MB. O plano grátis do Supabase tem 1 GB
(≈ 50–60 vídeos no total); o plano Pro tem 100 GB.
