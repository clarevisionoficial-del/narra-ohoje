# 🎬 Ofertas em Vídeo

Site para donos de supermercado criarem **vídeos de ofertas com locução** em poucos minutos.

## O que o lojista faz

1. **Loja** – envia a logo, nome, WhatsApp, endereço e validade das ofertas.
2. **Tema** – escolhe um fundo pronto (5 de Natal + Ofertão, Hortifrúti, Açougue) ou envia a própria imagem.
3. **Produtos** – escolhe entre 54 produtos já configurados, com **foto real sem fundo** (ceia de Natal com chester, peru, pernil, panetone; mercearia; bebidas; açougue; hortifrúti; laticínios; limpeza) ou cria um novo. Coloca o preço, a unidade (un, kg, dúzia...) e marca **"Em promoção"** para mostrar "DE R$ X POR R$ Y" com selo de desconto. Pode trocar o ícone por foto do produto.
4. **Voz** – escolhe entre 8 vozes (4 femininas, 4 masculinas) e pode ouvir cada uma. O roteiro é montado sozinho (preço falado por extenso) e pode ser editado.
5. **Gerar** – o vídeo vertical 1080×1920 (Reels/Stories/Status) é montado com a narração e aparece o botão **Baixar**.

A prévia animada aparece ao lado o tempo todo, antes de gerar.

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

## Trocar as vozes

As 8 vozes padrão são vozes prontas da ElevenLabs que falam português pelo modelo `eleven_multilingual_v2`.
Para usar vozes com sotaque brasileiro da Voice Library, adicione-as à sua conta ElevenLabs e defina:

```
VOICES_JSON=[{"id":"ID_DA_VOZ","name":"Ana","gender":"Feminina","style":"Animada"}, ...]
```

## Custos

Cada vídeo usa cerca de 60–80 caracteres de locução por produto (≈ 1.000 caracteres para 12 produtos).
O `server.js` limita 60 falas por minuto por IP. Na Vercel, considere adicionar login/plano antes de abrir ao público,
para ninguém gastar seus créditos da ElevenLabs.
