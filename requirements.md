# Requisitos do produto

## Editor
- Explorador de arquivos e pastas com criar, renomear, apagar e upload de arquivos, pastas e ZIP.
- Editor com CodeMirror 6 e destaque C++.
- Área de preview que carrega o canvas WebAssembly do Dear ImGui compilado pelo Emscripten, recebendo mouse, toque e teclado.
- Terminal/painel de erros com arquivo e linha.
- No celular, navegação pelas abas Arquivos, Código, Preview e Erros.

## Compilação
- O código do usuário começa por `void RenderOlarMundo()` e pode conter vários `.cpp` e `.h`, funções, loops, `static` e `struct`.
- A compilação é real, usando o Dear ImGui oficial e o backend web fornecido pelo usuário; não interpretar C++ por regex e não simular widgets HTML.
- Cache incremental por objeto e hash de conteúdo.
- Botão Executar e compilação automática após pausa de digitação configurável.
- Em erro, não substituir o último preview compilado com sucesso.

## Segurança
- Diretório isolado por projeto/build.
- Sem rede no container de compilação.
- Limites de tempo e memória.
- O backend nunca executa comandos fornecidos pelo navegador; apenas fontes são aceitas e os flags/base são definidos pelo servidor.

## Aceitação
- O projeto inicial `menu.cpp` deve compilar no toolchain Emscripten.
- Um segundo projeto deve compilar com Checkbox, SliderFloat, abas e uma função declarada em segundo arquivo.
- Preview é trocado somente após sucesso e deve receber interação do ponteiro/toque/teclado pelo canvas do runtime ImGui.
- Se a máquina não tiver Emscripten disponível, a UI deve mostrar a limitação sem declarar sucesso falso.
