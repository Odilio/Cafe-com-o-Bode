# Proveniência e Licenciamento de Áudio — Café com o Bode (Portal I)

Este documento registra com transparência a origem, o estado atual e o plano de substituição de todos os arquivos de áudio em `public/assets/runtime/audio/`.

## Estado Atual (Aviso Editorial Transparente)

Os arquivos `.mp3` atualmente presentes em `public/assets/runtime/audio/` são **renderizações offline provisórias** (*provisional offline renders*) produzidas dentro do próprio projeto para estruturar a arquitetura de loops contínuos, crossfades e foley sem depender apenas de síntese em tempo real. **Eles ainda não constituem gravações acústicas reais de campo, estúdio vocal humano ou instrumentos acústicos gravados em sala**, permanecendo marcados como provisórios (`procedural_provisional`) em `PROVISIONAL_AUDIO_ASSETS` (`src/game/audio.ts`) até sua substituição definitiva por gravações externas licenciadas ou gravadas em estúdio.

## Política Editorial e Técnica

- **Fallback individual por faixa e sem duplicação sonora**: cada arquivo carregado substitui exclusivamente a camada correspondente no contexto ativo (`ambience_rain_street` para rua, `ambience_rain_window` para ambientes internos, `music_portal1_contemplative` para salão/mesa e `music_portal1_cellar` para porão/manifestações). Se uma faixa individual falhar, o motor recua automaticamente para síntese Web Audio apenas naquela faixa ausente, sem silenciar nem duplicar camadas.
- **Canais independentes**: todos os arquivos passam pelos barramentos de volume e pausa do motor `src/game/audio.ts` (`master`, `ambience`, `music`, `sfx`, `voice`).
- **Silêncio preservado**: o tema instrumental cede integralmente à rua, ao deserto, à casa do protagonista (*O Recolhimento*), ao vinil diegético da Xícara 006 e à atenuação vocal da Xícara 010.

## Catálogo de Arquivos

| Arquivo | Categoria | Estado | Uso no Jogo | Proveniência Atual e Substituição Prevista |
| --- | --- | --- | --- | --- |
| `ambience_rain_street.mp3` | Ambiência (loop) | Provisório (render offline) | Chuva aberta na rua / entrada / despedida | Renderização offline provisória do projeto; aguardando gravação acústica real de chuva em rua externa. |
| `ambience_rain_window.mp3` | Ambiência (loop) | Provisório (render offline) | Chuva abafada pela vitrine arqueada e janela doméstica | Renderização offline provisória do projeto; aguardando gravação acústica real de chuva em vidro/interior. |
| `music_portal1_contemplative.mp3` | Trilha (loop com silêncios) | Provisório (render offline) | Tema principal do Portal I em Ré dórico/menor com respiros de silêncio | Arranjo provisório renderizado offline; aguardando gravação instrumental real (piano com feltro e violoncelo). |
| `music_portal1_cellar.mp3` | Trilha (loop) | Provisório (render offline) | Variação sombria para aproximação ao porão, Xícara 016 e Ruptura I | Arranjo provisório renderizado offline; aguardando gravação instrumental real (violoncelo grave e piano distante). |
| `sfx_coffee_pour.mp3` | Foley / SFX | Provisório (render offline) | Servir café do bule na xícara (oficina e cenas narrativas) | Renderização offline provisória; aguardando foley acústico real de líquido vertido em porcelana. |
| `sfx_hand_grinder.mp3` | Foley / SFX | Provisório (render offline) | Moedor manual de grãos na oficina de café | Renderização offline provisória; aguardando foley acústico real de moedor manual de ferro/latão. |
| `sfx_porcelain_contact.mp3` | Foley / SFX | Provisório (render offline) | Contato da xícara de porcelana com pires e mesa | Renderização offline provisória; aguardando foley acústico real de porcelana em madeira. |
| `sfx_wood_creak.mp3` | Foley / SFX | Provisório (render offline) | Ranger de madeira envelhecida (porta, limiar, salão) | Renderização offline provisória; aguardando foley acústico real de tábua/porta antiga. |
| `sfx_page_turn.mp3` | Foley / SFX | Provisório (render offline) | Virar páginas e manipular folhas no Caderno do Porão | Renderização offline provisória; aguardando foley acústico real de papel algodão. |
| `voice_010_nao.mp3` | Voz (Xícara 010) | Provisório | Voz cansada atrás da porta baixa: “Não.” | Faixa vocal pt-BR provisória; prevista gravação definitiva de voz em estúdio. |
| `voice_010_chega.mp3` | Voz (Xícara 010) | Provisório | Voz cansada atrás da porta baixa: “Chega.” | Faixa vocal pt-BR provisória; prevista gravação definitiva de voz em estúdio. |
| `voice_010_eu_avisei.mp3` | Voz (Xícara 010) | Provisório | Voz cansada atrás da porta baixa: “Eu avisei.” | Faixa vocal pt-BR provisória; prevista gravação definitiva de voz em estúdio. |
