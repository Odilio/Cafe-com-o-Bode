/**
 * Organized runtime asset manifest for Café com o Bode — A Cafeteria do Limiar.
 * Master source files are preserved intact in /assets-master (outside public/ and dist/).
 * Everyday Bode poses share a single dark-apron + coarse-shirt visual identity;
 * the allegorical lantern portrait is kept separately for title/symbolic framing.
 */
export const ASSETS = {
  // Allegorical lantern Bode (Title screen / archival emblem)
  bodeAlegorico: '/assets/runtime/bode/bode_alegorico.webp',
  // Everyday café host Bode (coarse charcoal-brown shirt + dark apron — 5 distinct poses)
  bode: '/assets/runtime/bode/bode_repouso.webp',
  bodeRepouso: '/assets/runtime/bode/bode_repouso.webp',
  bodeSorriso: '/assets/runtime/bode/bode_sorriso.webp',
  bodeBebendo: '/assets/runtime/bode/bode_bebendo.webp',
  bodeJanela: '/assets/runtime/bode/bode_janela.webp',
  bodePorta: '/assets/runtime/bode/bode_porta.webp',

  // Supporting characters
  protagonista: '/assets/runtime/personagens/protagonista.webp',

  // Architectural & atmospheric backdrops
  ruaChuvosa: '/assets/runtime/cenarios/rua_chuvosa.webp',
  encontroFundo: '/assets/runtime/cenarios/encontro_fundo.webp',
  cafeteriaHabitada: '/assets/runtime/cenarios/encontro_fundo.webp',
  mesaFrontal: '/assets/runtime/cenarios/mesa_frontal.webp',
  sala: '/assets/runtime/cenarios/sala_principal.webp',
  bancada: '/assets/runtime/cenarios/bancada.webp',
  mesa: '/assets/runtime/cenarios/mesa_superior.webp',
  porao: '/assets/runtime/cenarios/porta_porao.webp',

  // Furniture & true RGBA alpha-transparent painterly tabletop objects
  cadeira: '/assets/runtime/objetos/cadeira_pequena.webp',
  xicara: '/assets/runtime/objetos/xicara.webp',
  buleSprite: '/assets/runtime/objetos/bule.webp',
  velaSprite: '/assets/runtime/objetos/vela_apagada.webp',
  espelhoSprite: '/assets/runtime/objetos/espelho.webp',
  colherSprite: '/assets/runtime/objetos/colher.webp',
  plantaSprite: '/assets/runtime/objetos/planta.webp',
  panoSprite: '/assets/runtime/objetos/pano.webp',
} as const;
