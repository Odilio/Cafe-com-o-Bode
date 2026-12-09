# Proveniência e Licenciamento de Áudio — Café com o Bode (Portal I)

Este documento registra a origem, o licenciamento e o papel de todos os arquivos de áudio em `public/assets/runtime/audio/`.

## Política Editorial e Técnica

- **Sem duplicação sonora**: cada camada gravada substitui integralmente o sintetizador Web Audio correspondente assim que decodificada; a síntese procedural permanece exclusivamente como *fallback* silencioso caso o navegador bloqueie ou falhe ao carregar o arquivo.
- **Canais independentes**: todos os arquivos passam pelos barramentos de volume e pausa do motor `src/game/audio.ts` (`master`, `ambience`, `music`, `sfx`, `voice`).
- **Silêncio preservado**: o tema instrumental cede integralmente à rua, ao deserto, à casa do protagonista (*O Recolhimento*), ao vinil diegético da Xícara 006 e à atenuação vocal da Xícara 010.

## Catálogo de Arquivos

| Arquivo | Categoria | Uso no Jogo | Proveniência e Licença |
| --- | --- | --- | --- |
| `ambience_rain_street.mp3` | Ambiência (loop contínuo) | Chuva aberta na rua / entrada / despedida | Produção acústica original renderizada offline para *Café com o Bode* (uso livre no projeto). |
| `ambience_rain_window.mp3` | Ambiência (loop contínuo) | Chuva abafada pela vitrine arqueada da cafeteria e janela doméstica | Produção acústica original renderizada offline para *Café com o Bode* (uso livre no projeto). |
| `music_portal1_contemplative.mp3` | Trilha original (loop com silêncios) | Tema principal do Portal I — piano com feltro e violoncelo em Ré dórico/menor com respiros de silêncio | Composição original em Ré dórico/menor renderizada offline para *Café com o Bode* (uso livre no projeto). |
| `music_portal1_cellar.mp3` | Trilha original (loop contínuo) | Variação sombria de violoncelo grave e piano distante para aproximação ao porão e Ruptura I | Composição original derivada do tema do Portal I para *Café com o Bode* (uso livre no projeto). |
| `sfx_coffee_pour.mp3` | Foley / SFX | Servir café do bule na xícara (oficina e cenas narrativas) | Renderização acústica original offline para *Café com o Bode* (uso livre no projeto). |
| `sfx_hand_grinder.mp3` | Foley / SFX | Moedor manual de grãos na oficina de café | Renderização acústica original offline para *Café com o Bode* (uso livre no projeto). |
| `sfx_porcelain_contact.mp3` | Foley / SFX | Contato da xícara de porcelana com pires e mesa | Renderização acústica original offline para *Café com o Bode* (uso livre no projeto). |
| `sfx_wood_creak.mp3` | Foley / SFX | Ranger de madeira envelhecida (porta, limiar, salão) | Renderização acústica original offline para *Café com o Bode* (uso livre no projeto). |
| `sfx_page_turn.mp3` | Foley / SFX | Virar páginas e manipular folhas no Caderno do Porão | Renderização acústica original offline para *Café com o Bode* (uso livre no projeto). |
| `voice_010_nao.mp3` | Voz (Xícara 010) | Voz cansada atrás da porta baixa: “Não.” | Gravação vocal pt-BR integrada anteriormente ao projeto (uso livre no projeto). |
| `voice_010_chega.mp3` | Voz (Xícara 010) | Voz cansada atrás da porta baixa: “Chega.” | Gravação vocal pt-BR integrada anteriormente ao projeto (uso livre no projeto). |
| `voice_010_eu_avisei.mp3` | Voz (Xícara 010) | Voz cansada atrás da porta baixa: “Eu avisei.” | Gravação vocal pt-BR integrada anteriormente ao projeto (uso livre no projeto). |
