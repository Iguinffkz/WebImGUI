# Dear ImGui Studio — arquitetura e design

## Arquitetura
- Frontend: HTML/CSS/JavaScript sem framework, servido por `server.mjs`, com CodeMirror 6 para edição C++.
- Backend: servidor Node HTTP sem dependências de runtime, com API `/api/project`, `/api/files`, `/api/compile` e `/api/preview`.
- Compilação: `build/compile.mjs` prepara um workspace temporário por projeto e chama `em++` diretamente ou um container Emscripten quando configurado. O backend principal (`web.cpp`) e a árvore `imgui/` são copiados do pacote anexado.
- Cache: objetos por fonte e assinatura do compilador em `.imgui-cache/<projectId>`, com recompilação por hash de conteúdo; o preview gerado fica separado por build.
- Segurança: cada chamada cria um diretório de trabalho privado por projeto, desativa acesso de rede no container, aplica timeout e limite virtual de memória e não executa comandos enviados pelo navegador.
- Preview: iframe aponta para os artefatos `build/index.html` gerados pelo Emscripten; não há interpretação do C++ nem widgets HTML equivalentes.

## Direções visuais consideradas
- **Workbench terminal editorial** (probabilidade 0,05): IDE escura com cartões editoriais e acentos de cobre.
- **Instrument panel neon** (probabilidade 0,07): console técnico quase preto com ciano elétrico e violeta de estado.
- **Paper compiler lab** (probabilidade 0,04): laboratório claro com tipografia monoespaçada e azul royal.

## Direção escolhida: Instrument panel neon

### Design Movement
Terminal de sistemas dos anos 90 reinterpretado como painel de instrumentação contemporâneo: denso, preciso e legível em telas pequenas.

### Core Principles
1. O código é o protagonista: o preview e os painéis orbitam o editor.
2. Estado do compilador sempre visível por cor, ícone e texto.
3. Densidade controlada: bordas finas, poucos raios e hierarquia tipográfica clara.
4. Touch-first no celular sem abandonar atalhos e arrastar no desktop.

### Color Philosophy
Fundo azul-marinho quase preto para reduzir fadiga e tornar o ciano do estado “compilado” uma assinatura útil, não decorativa. Verde menta comunica sucesso; âmbar indica cache e violeta separa o runtime visual do código.

### Layout Paradigm
Uma fita superior de status, uma coluna lateral de projeto e um palco central em três zonas: árvore de arquivos, editor e preview. Em telas estreitas, as zonas viram abas com o preview e os erros preservando o contexto.

### Signature Elements
- Linha vertical ciano no item selecionado e marcador de linha no editor.
- Chips de estado com brilho mínimo, nunca gradientes pesados.
- Cabeçalho “OLM // IMGUi” como marca de instrumento e não como logotipo genérico.

### Interaction Philosophy
Cada ação responde no mesmo lugar: compilar altera o chip da barra, erros aparecem no painel e o iframe só troca quando um build passa. A última compilação válida continua visível durante erros.

### Animation
Transições curtas de 120–180ms em abas, chips e painéis. Nenhuma animação contínua no canvas ou no editor. Respeitar `prefers-reduced-motion`.

### Typography System
IBM Plex Mono para código, labels e números; Inter para títulos e textos de apoio. Títulos usam peso 650 e tracking levemente negativo; labels usam uppercase 10–11px com tracking de 0.12em.

### Brand Essence
Um laboratório web para transformar funções C++ em menus Dear ImGui reais, com feedback de compilação imediato. Preciso, direto, experimental.

### Brand Voice
Microcopy técnica e curta, como: “Último build válido preservado” e “Cache quente · 3 objetos reutilizados”.

### Wordmark & Logo
Um cursor quadrado ciano atravessando duas linhas de código, acompanhado do wordmark `OLM // IMGUi`.

### Signature Brand Color
Ciano elétrico `#48d8d1`, usado apenas para seleção, foco e o estado de preview pronto.
