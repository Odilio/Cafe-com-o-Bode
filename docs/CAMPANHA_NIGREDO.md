# Café com o Bode — Nigredo: Escopo Definitivo da Campanha

## 1. Definição da obra jogável

Este jogo é exclusivamente a adaptação jogável do **Livro I** de *Café com o Bode*:

**Nigredo — A Descida ao Porão.**

### Escopo completo da campanha

- **Prólogo** (*Prólogo da Nigredo — O Bode no Deserto*).
- **85 xícaras** cotidianas, construindo vínculo, hospitalidade, familiaridade e memória na cafeteria.
- **5 portais** temáticos (17 xícaras por portal).
- **5 rupturas** de transformação, que alteram a forma de habitar o lugar.
- **Encerramento próprio da Nigredo**, culminando no reconhecimento alcançado ao final da quinta ruptura.

> **Nota sobre o universo literário:** as 365 xícaras e as demais estações alquímicas pertencem ao projeto literário completo de referência, mas não fazem parte da campanha jogável deste jogo nem constituem expansões obrigatórias. Os documentos editoriais originais em `docs/editorial/` permanecem preservados integralmente como arquivo literário de referência.

---

## 2. Os cinco arcos da Nigredo

| Portal | Arco | Xícaras | Ruptura Culminante | Papel na Campanha |
| :--- | :--- | :---: | :--- | :--- |
| **I** | Luz e Sombra | 001–017 | **Ruptura I — O Espelho do Porão** | Descida e reconhecimento do oculto |
| **II** | Ordem e Caos | 018–034 | **Ruptura II — A Cafeteria Fora do Lugar** | Deslocamento espacial da casa inteira |
| **III** | Razão e Intuição | 035–051 | **Ruptura III — A Xícara que Soube Antes** | Percepção anterior à prova |
| **IV** | Masculino e Feminino | 052–068 | **Ruptura IV — O Espelho Partido em Dois** | Tensão e espelhamento da dualidade |
| **V** | Apego e Desapego | 069–085 | **Ruptura V — A Chave Devolvida** | Encerramento próprio da Nigredo |

---

## 3. Regimes de encenação

- **Xícaras cotidianas (`xicara_cotidiana`)**: convivência à mesa compartilhada, conversa, hospitalidade, gestos materiais (ou delegação ao Bode em participação contemplativa), permanência voluntária, despedida e intervalo antes do retorno.
- **Rupturas de transformação (`ruptura_transformacao`)**: não exigem o ciclo cotidiano de chegada–mesa–despedida. Admitem mudanças livres de enquadramento, protagonismo do ambiente, ausência do Bode, uso distinto dos objetos e encerramentos não convencionais.

---

## 4. Distinção de produção — Planejado, Cadastrado e Realizado

1. **Conteúdo planejado (horizonte definitivo da Nigredo)**: Prólogo, **85 xícaras**, **5 portais**, **5 rupturas** e encerramento próprio na **Ruptura V — A Chave Devolvida**. As 85 xícaras não devem ser anunciadas como já jogáveis enquanto sua produção estiver incompleta.
2. **Conteúdo cadastrado nesta versão**: **36 xícaras (001–036)** e **2 rupturas (Ruptura I e Ruptura II)**, distinguindo explicitamente experiências jogáveis preservadas e referências literárias ainda pendentes de encenação.
3. **Experiências efetivamente consolidadas nesta etapa**: **Prólogo** e **Xícaras 001–010**, com travessia contínua na estrutura compartilhada à mesa, participação ativa e contemplativa unificadas, preservação de decisões pessoais (como aceitar ou recusar café, adoçar após a verdade ou testar o trinco do porão), despedidas, intervalos temporais, snapshots de entrada por visita para revisitas isoladas e continuidade legítima para a **011** e demais conteúdos preservados.
4. **Próxima frente (direção artística)**: integração das artes definitivas aprovadas para as poses do Bode, pinturas do prólogo, reflexos da 002, frascos da 003 e objetos/elementos espaciais das xícaras 004–010, usando os espaços já catalogados em `src/game/assets.ts` (`PROVISIONAL_ART_ASSETS`) sem alterar a lógica narrativa.

---

## 5. Pendências autorais registradas (verificação transparente)

- **Xícara 016 — Origem do pano na prateleira do porão (`cup_016_cellar_cloth_origin`)**: o manuscrito literário integral da décima sexta manhã não integra os arquivos deste repositório (`src/game/anatomiaInvisivel.ts` registra apenas *"O pano."* na lista da prateleira). No código existente do Portal I, `SHELF_016_META.pano` remete ao pano escuro da **Xícara 002** (*"O pano escuro manchado de café da manhã da luz forte."*), enquanto `inspectCellarShelfItemIn016` remete à **Xícara 011** (*"O pano manchado da tigela de água guarda a marca escura sem vergonha."*, embora a 011 nomeie seu tecido como *"o pano limpo"*). Conforme diretriz editorial, nenhuma referência foi suprimida ou inventada arbitrariamente: o ponto permanece registrado em `AUTHORIAL_PENDING_RESOLUTIONS` (`src/game/morningsPortal1Late.ts`) aguardando conferência direta no manuscrito autoral da 016.



