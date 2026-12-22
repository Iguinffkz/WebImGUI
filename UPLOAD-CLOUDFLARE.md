# Upload do ZIP no Cloudflare Workers

## Estrutura obrigatória

O arquivo `worker.js` está na raiz do ZIP, sem ficar dentro de `src/` ou outra pasta. O `wrangler.jsonc` também está na raiz e aponta para `worker.js`.

```text
imgui-cloudflare/
├── worker.js
├── wrangler.jsonc
├── public/
├── Dockerfile
├── build/
├── imgui-base/
├── server.mjs
└── package.json
```

## Método recomendado: Wrangler

O painel do Cloudflare aceita o script do Worker, mas o site também possui muitos arquivos estáticos em `public/`. Para publicar o ZIP inteiro, use o Wrangler no computador:

```bash
unzip imgui-cloudflare-worker.zip -d imgui-cloudflare
cd imgui-cloudflare
npm install -D wrangler
npx wrangler login
npx wrangler deploy
```

O Wrangler lê `wrangler.jsonc`, encontra `worker.js` na raiz e envia a pasta `public/` como Static Assets.

## Conectar o compilador Emscripten

Depois de publicar a interface, configure a URL HTTPS de um servidor que execute `server.mjs` com Emscripten:

```bash
npx wrangler secret put COMPILER_ORIGIN
```

Informe uma URL como:

```text
https://imgui-compiler.seudominio.com
```

Depois publique novamente:

```bash
npx wrangler deploy
```

Teste:

```bash
curl https://SEU-WORKER.workers.dev/api/health
```

O resultado deve conter `"compilerConfigured":true`.

## Se você quiser usar somente o painel do Cloudflare

É possível criar um Worker no painel e colar o conteúdo de `worker.js`, mas isso publica apenas o código do Worker. Para este projeto também é necessário publicar a pasta `public/` como Static Assets; por isso o fluxo com Wrangler é o recomendado.

O Worker não compila C++ sozinho. O arquivo `Dockerfile` incluído no ZIP prepara um serviço com Emscripten. Cloudflare Containers é uma opção para hospedar esse serviço, mas exige o plano e a configuração de Containers da Cloudflare.

## Diagnóstico

- `worker.js` na raiz: correto.
- `/api/health` com `compilerConfigured:false`: a interface subiu, mas o compilador ainda não foi conectado.
- Erro 404 em arquivos CSS/JS: o deploy não enviou a pasta `public/`; execute `npx wrangler deploy` na pasta extraída do ZIP.
- Erro de build C++: verifique os logs do serviço apontado por `COMPILER_ORIGIN`.
