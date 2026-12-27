# Proveniência e Licenciamento de Áudio — Café com o Bode (Portal I)

Este documento registra com transparência a origem, o estado atual e o plano de substituição de todos os arquivos de áudio em `public/assets/runtime/audio/`.

## Estado Atual (Aviso Editorial Transparente)

Os arquivos `.mp3` atualmente presentes em `public/assets/runtime/audio/` são **renderizações offline provisórias** (*provisional offline renders*) produzidas dentro do próprio projeto por modelagem física para estruturar a arquitetura de loops contínuos, crossfades e foley material sem depender apenas de síntese Web Audio em tempo real. **Eles ainda não constituem gravações acústicas reais de campo, estúdio vocal humano ou instrumentos acústicos gravados em sala**, permanecendo explicitamente marcados como provisórios (`procedural_provisional`) em `PROVISIONAL_AUDIO_ASSETS` (`src/game/audio.ts`) até sua substituição definitiva por gravações externas licenciadas ou captadas em estúdio.

## Política Editorial e Técnica

- **Fallback individual por faixa e sem duplicação sonora**: cada arquivo carregado substitui exclusivamente a camada correspondente no contexto ativo (`ambience_rain_street` para rua, `ambience_rain_window` para ambientes internos, `music_portal1_contemplative` para salão/mesa e `music_portal1_cellar` para porão/manifestações, além de cada arquivo de foley `sfx_*.mp3`). Se uma faixa individual falhar, o motor recua automaticamente para síntese Web Audio apenas naquela faixa ausente, sem silenciar nem duplicar camadas.
- **Canais independentes e pausa limpa**: todos os arquivos passam pelos barramentos de volume e pausa do motor `src/game/audio.ts` (`master`, `ambience`, `music`, `sfx`, `voice`).
- **Som condicionado ao contato real**: efeitos de manipulação iniciam somente no contato efetivo com o objeto/superfície, sem disparo automático ao concluir a cena nem reexecução após o encerramento.
- **Silêncio preservado**: o tema instrumental cede integralmente à rua, ao deserto, à casa do protagonista (*O Recolhimento*), ao vinil diegético da Xícara 006 e à atenuação vocal da Xícara 010.

## Catálogo de Arquivos

| Arquivo | Categoria | Estado | Uso no Jogo | Proveniência Atual e Substituição Prevista |
| --- | --- | --- | --- | --- |
| `ambience_rain_street.mp3` | Ambiência (loop 36s) | Provisório (render offline) | Chuva aberta na rua / entrada / despedida | Renderização offline provisória de 36s com costura cruzada; aguardando gravação acústica real de chuva em rua externa. |
| `ambience_rain_window.mp3` | Ambiência (loop 36s) | Provisório (render offline) | Chuva abafada pela vitrine arqueada e janela doméstica | Renderização offline provisória de 36s com costura cruzada; aguardando gravação acústica real de chuva em vidro/interior. |
| `music_portal1_contemplative.mp3` | Trilha (loop com silêncios) | Provisório (render offline) | Tema principal do Portal I em Ré dórico/menor com respiros de silêncio | Arranjo provisório renderizado offline; aguardando gravação instrumental real (piano com feltro e violoncelo). |
| `music_portal1_cellar.mp3` | Trilha (loop) | Provisório (render offline) | Variação sombria para aproximação ao porão, Xícara 016 e Ruptura I | Arranjo provisório renderizado offline; aguardando gravação instrumental real (violoncelo grave e piano distante). |
| `sfx_coffee_pour.mp3` | Foley material | Provisório (render offline) | Servir café do bule na xícara (oficina e cenas narrativas) | Renderização offline provisória; aguardando foley acústico real de líquido vertido em porcelana. |
| `sfx_hand_grinder.mp3` | Foley material | Provisório (render offline) | Moedor manual de grãos na oficina de café | Renderização offline provisória; aguardando foley acústico real de moedor manual de ferro/latão. |
| `sfx_porcelain_contact.mp3` | Foley material | Provisório (render offline) | Contato da xícara de porcelana com pires e mesa | Renderização offline provisória; aguardando foley acústico real de porcelana em madeira. |
| `sfx_porcelain_crack_006.mp3` | Foley material / narrativo | Provisório (render offline) | Fissura fina da porcelana na Xícara 006 | Renderização offline provisória; aguardando gravação acústica real de estalo fino em porcelana. |
| `sfx_silver_touch.mp3` | Foley material | Provisório (render offline) | Toque e manipulação da colher de prata (001, 008 e vestígios) | Renderização offline provisória; aguardando foley acústico real de colher de prata. |
| `sfx_sugar_stir.mp3` | Foley material | Provisório (render offline) | Açúcar e agitação suave da colher na porcelana (001, 008) | Renderização offline provisória; aguardando foley acústico real de açúcar e colher em porcelana. |
| `sfx_cloth_gather.mp3` | Foley material | Provisório (render offline) | Atrito e recolhimento do pano escuro sobre madeira (002 e Ruptura I) | Renderização offline provisória; aguardando foley acústico real de linho/tecido espesso. |
| `sfx_cloth_fold.mp3` | Foley material | Provisório (render offline) | Dobra e pouso abafado do pano bordô sobre o tampo (002) | Renderização offline provisória; aguardando foley acústico real de dobra de tecido em madeira. |
| `sfx_cork_pop.mp3` | Foley material | Provisório (render offline) | Abertura da rolha de cortiça do frasco escuro (003) | Renderização offline provisória; aguardando foley acústico real de rolha sendo sacada de vidro. |
| `sfx_cork_seat.mp3` | Foley material | Provisório (render offline) | Encaixe e vedação da rolha de cortiça na despedida da 003 | Renderização offline provisória; aguardando foley acústico real de fechamento de cortiça. |
| `sfx_glass_wood.mp3` | Foley material | Provisório (render offline) | Pouso do frasco de vidro escuro na prateleira de madeira (003) | Renderização offline provisória; aguardando foley acústico real de vidro espesso em madeira. |
| `sfx_knife_lift.mp3` | Foley material | Provisório (render offline) | Elevação contida da faca limpa sobre o tampo (015) | Renderização offline provisória; aguardando foley acústico real de aço sobre carvalho. |
| `sfx_knife_store.mp3` | Foley material | Provisório (render offline) | Recolhimento silencioso da faca na despedida da 015 | Renderização offline provisória; aguardando foley acústico real de guarda de lâmina. |
| `sfx_knife_sharpen.mp3` | Foley material | Provisório (render offline) | Deslize controlado da lâmina na Xícara 015 | Renderização offline provisória; aguardando foley acústico real de lâmina em pedra/madeira. |
| `sfx_wood_creak.mp3` | Foley arquitetônico | Provisório (render offline) | Ranger de madeira envelhecida (porta, limiar, salão) | Renderização offline provisória; aguardando foley acústico real de tábua/porta antiga. |
| `sfx_page_turn.mp3` | Foley material | Provisório (render offline) | Virar páginas e manipular folhas no Caderno do Porão | Renderização offline provisória; aguardando foley acústico real de papel algodão. |
| `sfx_footstep_wood.mp3` | Arquitetura / Passos | Provisório (render offline) | Passos sobre as tábuas de madeira do salão da cafeteria | Renderização offline provisória; aguardando gravação acústica real de passos em soalho de madeira. |
| `sfx_footstep_stone.mp3` | Arquitetura / Passos | Provisório (render offline) | Passos sobre os degraus e pedra úmida do porão | Renderização offline provisória; aguardando gravação acústica real de passos em pedra subterrânea. |
| `sfx_footstep_wet.mp3` | Arquitetura / Passos | Provisório (render offline) | Passos sobre o calçamento molhado da rua | Renderização offline provisória; aguardando gravação acústica real de passos em pavimento molhado. |
| `sfx_footstep_sand.mp3` | Arquitetura / Passos | Provisório (render offline) | Passos na areia do Prólogo da Nigredo | Renderização offline provisória; aguardando gravação acústica real de passos em areia seca. |
| `sfx_cellar_drop.mp3` | Arquitetura / Porão | Provisório (render offline) | Gota isolada com reverberação discreta no porão | Renderização offline provisória; aguardando gravação acústica real de gotejamento em pedra. |
| `sfx_vinyl_needle_lift.mp3` | Evento narrativo | Provisório (render offline) | Levantamento da agulha quando o disco riscado da 006 cessa | Renderização offline provisória; aguardando gravação acústica real de braço de vitrola. |
| `sfx_chalk_write.mp3` | Evento narrativo | Provisório (render offline) | Risco de giz seco na lousa da Xícara 003 | Renderização offline provisória; aguardando gravação acústica real de giz em ardósia. |
| `sfx_lantern_soft.mp3` | Evento narrativo / material | Provisório (render offline) | Manejo suave da alça de arame e chama baixa da lamparina (016 / Ruptura I) | Renderização offline provisória; aguardando gravação acústica real de lamparina de latão. |
| `voice_010_nao.mp3` | Voz (Xícara 010) | Provisório | Voz cansada atrás da porta baixa: “Não.” | Faixa vocal pt-BR provisória; prevista gravação definitiva de voz em estúdio. |
| `voice_010_chega.mp3` | Voz (Xícara 010) | Provisório | Voz cansada atrás da porta baixa: “Chega.” | Faixa vocal pt-BR provisória; prevista gravação definitiva de voz em estúdio. |
| `voice_010_eu_avisei.mp3` | Voz (Xícara 010) | Provisório | Voz cansada atrás da porta baixa: “Eu avisei.” | Faixa vocal pt-BR provisória; prevista gravação definitiva de voz em estúdio. |
