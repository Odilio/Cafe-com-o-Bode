/**
 * Organized runtime asset manifest for Café com o Bode — A Cafeteria do Limiar.
 * Master source files are preserved intact in /assets-master (outside public/ and dist/).
 * Everyday Bode poses share a single dark-apron + coarse-shirt visual identity;
 * the allegorical lantern portrait is kept separately for title/symbolic framing.
 *
 * Drop-in slots (`null` until creative direction provides/approves dedicated plates)
 * are explicitly tracked in PROVISIONAL_ART_ASSETS below so replacements require
 * changing only a single path here without altering component logic.
 */
export const ASSETS = {
  // Allegorical lantern Bode (Title screen / archival emblem)
  bodeAlegorico: '/assets/runtime/bode/bode_alegorico.webp',
  // Everyday café host Bode (coarse charcoal-brown shirt + dark apron — 7 distinct poses)
  bode: '/assets/runtime/bode/bode_repouso.webp',
  bodeRepouso: '/assets/runtime/bode/bode_repouso.webp',
  bodeSorriso: '/assets/runtime/bode/bode_sorriso.webp',
  bodeBebendo: '/assets/runtime/bode/bode_bebendo.webp',
  bodeJanela: '/assets/runtime/bode/bode_janela.webp',
  bodePorta: '/assets/runtime/bode/bode_porta.webp',
  bodeServindo: '/assets/runtime/bode/bode_servindo.webp',
  bodeManipulando: '/assets/runtime/bode/bode_manipulando.webp',

  // Supporting characters & Prologue artwork / drop-in slots
  protagonista: '/assets/runtime/personagens/protagonista.webp',
  prologoDoisBodes: null as string | null,
  prologoMaosFaltas: null as string | null,
  prologoDeserto: '/assets/aistudio/Captura_de_tela_2026-12-03_162747_290d80ec.png',
  prologoRetorno: null as string | null,
  prologoMesaCadeiraAdulta: null as string | null,

  // Architectural & atmospheric backdrops
  ruaChuvosa: '/assets/runtime/cenarios/rua_chuvosa.webp',
  encontroFundo: '/assets/runtime/cenarios/cafeteria_habitada.webp',
  cafeteriaHabitada: '/assets/runtime/cenarios/cafeteria_habitada.webp',
  cenarioManha003: '/assets/runtime/cenarios/cenario_manha_003.webp',
  mesaFrontal: '/assets/runtime/cenarios/mesa_frontal.webp',
  sala: '/assets/runtime/cenarios/sala_principal.webp',
  bancada: '/assets/runtime/cenarios/bancada.webp',
  mesa: '/assets/runtime/cenarios/mesa_superior.webp',
  porao: '/assets/runtime/cenarios/porta_porao.webp',

  // Furniture & true RGBA alpha-transparent painterly tabletop objects
  /** Hidden-narrative Small Chair (Cadeira Pequena) — NEVER used for hospitality/prologue! */
  cadeira: '/assets/runtime/objetos/cadeira_pequena.webp',
  xicara: '/assets/runtime/objetos/xicara.webp',
  xicaraVazia: '/assets/runtime/objetos/xicara_vazia.webp',
  xicara014Marcada: '/assets/runtime/objetos/xicara_014_marcada.webp',
  buleSprite: '/assets/runtime/objetos/bule.webp',
  velaSprite: '/assets/runtime/objetos/vela_apagada.webp',
  espelhoSprite: '/assets/runtime/objetos/espelho.webp',
  colherSprite: '/assets/runtime/objetos/colher.webp',
  plantaSprite: '/assets/runtime/objetos/planta.webp',
  panoSprite: '/assets/runtime/objetos/pano.webp',

  // Dedicated 002 / 003 painterly material drop-in slots (pending definitive creative-direction plates)
  reflexoCafe002: null as string | null,
  reflexoColher002: null as string | null,
  frascoEscuroFechado003: null as string | null,
  frascoEscuroAberto003: null as string | null,
  frascoMedoRotulado003: null as string | null,
} as const;

export type ArtDirectionCategory = 'bode' | 'prologo' | 'reflexos' | 'objetos';

export interface ProvisionalArtAssetEntry {
  slotKey: keyof typeof ASSETS;
  category: ArtDirectionCategory;
  context: string;
  status: 'provisional_composition' | 'awaiting_plate' | 'ready_for_approved_upgrade';
  currentFallback: string;
}

/**
 * Registry of everyday Bode pose slots ready for approved definitive plates without
 * changing identity or component wiring (drop-in replacement by path in ASSETS).
 */
export const BODE_ART_INTEGRATION_SLOTS: readonly (keyof typeof ASSETS)[] = [
  'bodeRepouso',
  'bodeSorriso',
  'bodeBebendo',
  'bodeJanela',
  'bodePorta',
  'bodeServindo',
  'bodeManipulando',
  'bodeAlegorico',
];

/**
 * Explicit registry of visual slots awaiting definitive creative-direction illustrations
 * or photographic/painterly replacements. Zero hidden/untracked placeholders.
 */
export const PROVISIONAL_ART_ASSETS: readonly ProvisionalArtAssetEntry[] = [
  {
    slotKey: 'prologoDoisBodes',
    category: 'prologo',
    context: 'Prólogo — Movimento I (Os dois bodes diante do sagrado)',
    status: 'awaiting_plate',
    currentFallback: 'Composição pictórica crepuscular derivada da paleta aprovada do deserto',
  },
  {
    slotKey: 'prologoMaosFaltas',
    category: 'prologo',
    context: 'Prólogo — Movimento II (As mãos depositando faltas sobre o animal vivo)',
    status: 'awaiting_plate',
    currentFallback: 'Composição em claro-escuro sombrio derivada da paleta aprovada do deserto',
  },
  {
    slotKey: 'prologoRetorno',
    category: 'prologo',
    context: 'Prólogo — Movimento IV (O retorno do Bode do deserto para a cafeteria)',
    status: 'provisional_composition',
    currentFallback: 'Composição entre rua_chuvosa.webp, prologoDeserto e bode_alegorico.webp',
  },
  {
    slotKey: 'prologoMesaCadeiraAdulta',
    category: 'prologo',
    context: 'Prólogo — Movimento V (Cadeira adulta de hospitalidade e xícara servida)',
    status: 'provisional_composition',
    currentFallback: 'Salão com cadeiras adultas (sala_principal.webp), mesa_frontal.webp e xicara.webp',
  },
  {
    slotKey: 'reflexoCafe002',
    category: 'reflexos',
    context: 'Xícara 002 — Reflexo do protagonista na superfície escura do café',
    status: 'provisional_composition',
    currentFallback: 'Composição ótica com protagonista.webp sob filtro de clarão / pano bordô',
  },
  {
    slotKey: 'reflexoColher002',
    category: 'reflexos',
    context: 'Xícara 002 — Reflexo distorcido na colher de prata polida',
    status: 'provisional_composition',
    currentFallback: 'Composição ótica curva sobre colher.webp com protagonista.webp',
  },
  {
    slotKey: 'frascoEscuroFechado003',
    category: 'objetos',
    context: 'Xícara 003 — Frasco escuro com rolha sobre a mesa de carvalho',
    status: 'provisional_composition',
    currentFallback: 'Renderização dedicada em vidro escuro fosco com rolha de cortiça',
  },
  {
    slotKey: 'frascoEscuroAberto003',
    category: 'objetos',
    context: 'Xícara 003 — Frasco escuro destampado com névoa fria',
    status: 'provisional_composition',
    currentFallback: 'Renderização dedicada com rolha retirada sobre a mesa e névoa fria',
  },
  {
    slotKey: 'frascoMedoRotulado003',
    category: 'objetos',
    context: 'Xícara 003 — Frasco escuro com etiqueta manuscrita “Medo”',
    status: 'provisional_composition',
    currentFallback: 'Renderização dedicada com tira de papel pardo manuscrita “Medo”',
  },
];
