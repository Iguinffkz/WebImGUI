# Deploy recomendado: Render

O Render é a opção gratuita mais compatível com este projeto porque executa um Dockerfile completo. O servidor Node e o `em++` ficam no mesmo container, então não existe o problema do Worker não conseguir rodar `server.mjs`.

## Limitações do plano gratuito

O serviço gratuito dorme depois de 15 minutos sem tráfego e leva aproximadamente um minuto para acordar. O Render também pode reiniciar o serviço e o filesystem local é temporário. Para uso pessoal e testes, isso é aceitável; para guardar projetos permanentemente, será necessário adicionar banco/storage ou usar um plano pago.

## Publicação pelo GitHub

1. Crie um repositório no GitHub.
2. Extraia o ZIP deste projeto.
3. Envie todos os arquivos para a raiz do repositório, mantendo `Dockerfile`, `server.mjs`, `public/`, `build/` e `imgui-base/`.
4. No Render, abra **New + → Web Service**.
5. Conecte o repositório GitHub.
6. Em Runtime, escolha **Docker**.
7. Selecione o plano **Free**.
8. Use `/api/health` como Health Check Path.
9. Clique em **Create Web Service**.

O `Dockerfile` já inicia `node server.mjs`, escuta em `0.0.0.0` e usa a porta `PORT` fornecida pelo Render.

## Teste

Depois do deploy, abra:

```text
https://SEU-SERVICO.onrender.com/
```

Teste o health check:

```bash
curl https://SEU-SERVICO.onrender.com/api/health
```

Depois clique em **Executar** dentro da interface. O build usa `em++` de verdade no container e o preview gerado é carregado pelo canvas WebAssembly.

## GitHub Pages não serve para este caso

GitHub Pages publica somente arquivos estáticos. Ele não executa `server.mjs`, não roda Emscripten e não pode receber `/api/compile`. O GitHub pode ser usado como repositório de código conectado ao Render, mas não como o servidor do editor.
