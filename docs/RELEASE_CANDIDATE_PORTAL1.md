# Café com o Bode — Portal I (Luz e Sombra)
## Notas da Primeira Versão Candidata à Entrega (v44)

### 1. Distribuição e Hospedagem
- O build de produção (`npm run build`) gera o diretório `dist/` com `base: './'` (`vite.config.ts`) e resolução relativa de caminhos de arte e áudio (`resolveRuntimeAssetUrl`), funcionando tanto na raiz de um domínio (`/`) quanto em subdiretórios (ex.: `/cafe-com-o-bode/`).
- Arquivos de referência de desenvolvimento mantidos em `public/assets/aistudio/` permanecem preservados no repositório, mas são excluídos automaticamente de `dist/` ao fim do build de entrega.
- Partidas salvas, configurações globais e o Caderno do Porão são persistidos exclusivamente no `localStorage` do navegador do jogador, sem envio a servidores externos.

### 2. Tipografia e Condições Offline
- As famílias `Cormorant Garamond` (títulos) e `Lora` (leitura) são carregadas externamente via Google Fonts em `index.html`.
- **Aviso transparente**: essas fontes **não** são empacotadas localmente para uso 100% offline; caso o acesso à rede esteja indisponível, o aplicativo recorre imediatamente a pilhas serifadas clássicas locais (`Georgia, "Times New Roman", serif`), preservando legibilidade, contraste e ritmo editorial.

### 3. Proveniência Sonora
- Todos os 31 arquivos `.mp3` em `public/assets/runtime/audio/` (incluindo os loops estéreo de chuva de 36s, temas musicais, 19 foleys materiais e 3 vozes da Xícara 010) permanecem preservados como renderizações offline provisórias, documentadas integralmente em `docs/AUDIO_PROVENANCE.md`, com fallback individual para síntese Web Audio e retentativa limitada após falhas temporárias de carregamento.

### 4. Pendência Editorial Registrada — Porão (Xícara 016)
- `cup_016_cellar_cloth_origin` permanece registrada em `AUTHORIAL_PENDING_RESOLUTIONS` (`src/game/morningsPortal1Late.ts`) e `docs/CAMPANHA_NIGREDO.md`: o manuscrito literário integral da 16ª manhã não consta neste repositório (`src/game/anatomiaInvisivel.ts` cita apenas *"O pano."*). Nenhuma origem foi inventada nem fundida arbitrariamente; o item aguarda conferência autoral direta para confirmar se o pano da prateleira remete exclusivamente à Xícara 002, à Xícara 011 ou a uma condensação simbólica entre ambas.
