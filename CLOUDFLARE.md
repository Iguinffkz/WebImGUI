# Deploy no Cloudflare Workers

## O que mudou

O Worker em `src/index.js` serve `public/` como Static Assets e intercepta `/api/*` e `/preview/*`. Assim, a interface não depende do servidor Node local para abrir no Cloudflare e não mostra um falso estado de “offline”.

A compilação continua real e separada: `em++` não pode ser instalado nem executado em um Worker padrão. A variável `COMPILER_ORIGIN` deve apontar para uma instância pública HTTPS que execute `server.mjs` com Emscripten, por exemplo um Cloudflare Container (Containers exige plano pago) ou um serviço/container próprio. O `Dockerfile` raiz já usa a imagem Emscripten e inicia o servidor na porta 3000.

## Publicar apenas a interface

```bash
npm install -D wrangler
npx wrangler login
npx wrangler deploy
```

Isso publica a UI e o canvas compilado existente, mas os botões de salvar/compilar informam que o `COMPILER_ORIGIN` ainda não foi configurado.

## Publicar a compilação real

1. Suba o container da raiz com HTTPS e confirme `GET /api/health`.
2. Configure a URL do serviço no Worker:

```bash
npx wrangler secret put COMPILER_ORIGIN
# informe, por exemplo: https://imgui-compiler.example.com
```

Para desenvolvimento, use `wrangler.jsonc` com uma URL pública de teste ou `wrangler dev --remote`.

3. Publique novamente:

```bash
npx wrangler deploy
```

O Worker encaminha os corpos JSON dos projetos sem interpretar o C++; o serviço Emscripten continua responsável pelo isolamento, timeout, limite de memória, cache de objetos e geração do `index.wasm`.

## Cloudflare Containers

A opção recomendada para manter tudo no ecossistema Cloudflare é colocar o `Dockerfile` em um Worker Container e apontar `COMPILER_ORIGIN` para o endpoint HTTPS desse container. O container precisa responder em `/api/health`, `/api/compile`, `/api/project`, `/api/files`, `/api/upload` e servir `/preview/*`. A configuração de Containers é paga e exige o binding Durable Object/Container correspondente no painel ou no Wrangler.

## Diagnóstico rápido

```bash
curl https://SEU-WORKER.workers.dev/api/health
```

A resposta precisa trazer `compilerConfigured: true`. Se estiver `false`, a UI está publicada corretamente, mas o endpoint de compilação ainda não foi conectado.
