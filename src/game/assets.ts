import { BodePose, EpisodeId } from './types';

/**
 * Organized runtime asset manifest for Café com o Bode — A Cafeteria do Limiar.
 * Master source files are preserved intact in /assets-master (outside public/ and dist/).
 * Everyday café host Bode poses share a single dark Nigredo gothic identity
 * (tailored obsidian wool frock coat, charcoal waistcoat, antique brass buttons —
 * harmonized with Prologue Movement IV's ancestral elegance, never farmer overalls).
 *
 * Drop-in slots (`null` until creative direction provides/approves dedicated plates)
 * are explicitly tracked in PROVISIONAL_ART_ASSETS below so replacements require
 * changing only a single path here without altering component or narrative logic.
 */
/**
 * V44 Item 30: Resolves runtime asset URLs coherently for domain-root hosting (`/`),
 * relative distribution builds (`./`), and explicit subdirectory hosting (`/cafe-com-o-bode/`).
 * Keeps `/assets/...` intact in Node tests and Vite dev while emitting `./assets/...`
 * in relative production builds (`base: './'`).
 */
export function resolveRuntimeAssetUrl(assetPath: string, explicitBaseUrl?: string): string {
  if (!assetPath || !assetPath.startsWith('/assets/')) return assetPath;
  const envBase =
    explicitBaseUrl ??
    ((import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/');
  const trimmed = envBase.trim();
  if (!trimmed || trimmed === '/') {
    return assetPath;
  }
  if (trimmed === './' || trimmed === '.') {
    return `./${assetPath.slice(1)}`;
  }
  const normalizedBase = trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
  return `${normalizedBase}${assetPath.slice(1)}`;
}

function runtimeAsset(path: string): string {
  return resolveRuntimeAssetUrl(path);
}

const RAW_ASSETS = {
  // Allegorical lantern Bode (reserved for symbolic prologue / archival emblem)
  bodeAlegorico: '/assets/runtime/bode/bode_alegorico.webp',
  // Canonical Title Screen key-art painting matching the in-game Nigredo Bode identity
  bodeTituloCanonico: '/assets/runtime/bode/bode_titulo_canonico.webp',
  // Group B — Standing Nigredo Bode poses (820x1080 RGBA WebP for entrance, counter, wide hall, displacement)
  bode: '/assets/runtime/bode/bode_nigredo_repouso.webp',
  bodeRepouso: '/assets/runtime/bode/bode_nigredo_repouso.webp',
  bodeSorriso: '/assets/runtime/bode/bode_nigredo_sorriso.webp',
  bodeBebendo: '/assets/runtime/bode/bode_nigredo_beber.webp',
  bodeJanela: '/assets/runtime/bode/bode_nigredo_janela.webp',
  bodePorta: '/assets/runtime/bode/bode_nigredo_porta.webp',
  bodeServindo: '/assets/runtime/bode/bode_nigredo_servindo.webp',
  bodeManipulando: '/assets/runtime/bode/bode_nigredo_manipulando.webp',

  // Group A — Seated across-the-table Nigredo Bode poses (unified 1120x840 RGBA WebP + foreground table-crossing layers)
  bodeSentadoRepouso: '/assets/runtime/bode/bode_sentado_repouso.webp',
  bodeSentadoRepousoFrente: '/assets/runtime/bode/bode_sentado_repouso_frente.webp',
  bodeSentadoSorriso: '/assets/runtime/bode/bode_sentado_sorriso.webp',
  bodeSentadoSorrisoFrente: '/assets/runtime/bode/bode_sentado_sorriso_frente.webp',
  bodeSentadoServindo: '/assets/runtime/bode/bode_sentado_servindo.webp',
  bodeSentadoServindoFrente: '/assets/runtime/bode/bode_sentado_servindo_frente.webp',
  bodeSentadoServindoFerro: '/assets/runtime/bode/bode_sentado_servindo_ferro.webp',
  bodeSentadoServindoFerroFrente: '/assets/runtime/bode/bode_sentado_servindo_ferro_frente.webp',
  bodeSentadoBeber: '/assets/runtime/bode/bode_sentado_beber.webp',
  bodeSentadoBeberFrente: '/assets/runtime/bode/bode_sentado_beber_frente.webp',
  bodeSentadoJanela: '/assets/runtime/bode/bode_sentado_janela.webp',
  bodeSentadoJanelaFrente: '/assets/runtime/bode/bode_sentado_janela_frente.webp',
  bodeSentadoPorta: '/assets/runtime/bode/bode_sentado_porta.webp',
  bodeSentadoPortaFrente: '/assets/runtime/bode/bode_sentado_porta_frente.webp',
  bodeSentadoManipulando: '/assets/runtime/bode/bode_sentado_manipulando.webp',
  bodeSentadoManipulandoFrente: '/assets/runtime/bode/bode_sentado_manipulando_frente.webp',
  bodeSentadoManipulandoLivre: '/assets/runtime/bode/bode_sentado_manipulando_livre.webp',
  bodeSentadoManipulandoLivreFrente: '/assets/runtime/bode/bode_sentado_manipulando_livre_frente.webp',
  bodeSentadoOlhosFechados: '/assets/runtime/bode/bode_sentado_olhos_fechados.webp',
  bodeSentadoOlhosFechadosFrente: '/assets/runtime/bode/bode_sentado_olhos_fechados_frente.webp',
  bodeSentadoOlhosPiscando: '/assets/runtime/bode/bode_sentado_olhos_piscando.webp',
  bodeSentadoOlharXicara: '/assets/runtime/bode/bode_sentado_olhar_xicara.webp',
  bodeSentadoOlharXicaraFrente: '/assets/runtime/bode/bode_sentado_olhar_xicara_frente.webp',
  bodeSentadoEscuta: '/assets/runtime/bode/bode_sentado_escuta.webp',
  bodeSentadoEscutaFrente: '/assets/runtime/bode/bode_sentado_escuta_frente.webp',
  bodeSentadoMaosJuntas: '/assets/runtime/bode/bode_sentado_maos_juntas.webp',
  bodeSentadoMaosJuntasFrente: '/assets/runtime/bode/bode_sentado_maos_juntas_frente.webp',
  // Part IV — Pictorial Bode Acting Sheet (prepared bases without duplicated arm + articulated wool sleeve & clawed hands)
  bodeSentadoAtuacaoBase: '/assets/runtime/bode/bode_sentado_atuacao_base.webp',
  bodeEmPeAtuacaoBase: '/assets/runtime/bode/bode_em_pe_atuacao_base.webp',
  bodeMangaArticulada: '/assets/runtime/bode/bode_manga_articulada.webp',
  bodeMaoAproximacao: '/assets/runtime/bode/bode_mao_aproximacao.webp',
  bodeMaoPreensao: '/assets/runtime/bode/bode_mao_preensao.webp',
  bodeMaoRepouso: '/assets/runtime/bode/bode_mao_repouso.webp',

  // Supporting characters & Prologue artwork / separated depth layers
  protagonista: '/assets/runtime/personagens/protagonista.webp',
  prologoDoisBodes: '/assets/runtime/prologo/prologue_sacred_two_goats_1796452572626.jpg' as string | null,
  prologoM1CascosUmbral: '/assets/runtime/prologo/prologo_m1_cascos_umbral.webp',
  prologoM1SorteAltar: '/assets/runtime/prologo/prologo_m1_sorte_altar.webp',
  prologoMaosFaltas: '/assets/runtime/prologo/prologue_hands_burden_1796452573402.jpg' as string | null,
  prologoM2ExpulsaoPortao: '/assets/runtime/prologo/prologo_m2_expulsao_portao.webp',
  prologoDeserto: '/assets/runtime/prologo/prologue_exile_desert_1796478526440.jpg',
  prologoDesertoFundo: '/assets/runtime/prologo/prologo_deserto_fundo.webp',
  prologoDesertoBode: '/assets/runtime/prologo/prologo_deserto_bode.webp',
  prologoDesertoPrimeiroPlano: '/assets/runtime/prologo/prologo_deserto_primeiro_plano.webp',
  prologoM3OlhosRetorno: '/assets/runtime/prologo/prologo_m3_olhos_retorno.webp',
  prologoRetorno: '/assets/runtime/prologo/prologue_bode_return_1796452576925.jpg' as string | null,
  prologoRetornoFundo: '/assets/runtime/prologo/prologo_retorno_fundo.webp',
  prologoRetornoBode: '/assets/runtime/prologo/prologo_retorno_bode.webp',
  prologoM4LimiarPorta: '/assets/runtime/prologo/prologo_m4_limiar_porta.webp',
  prologoM5ServindoCafe: '/assets/runtime/prologo/prologo_m5_servindo_cafe.webp',
  prologoMesaCadeiraAdulta: '/assets/runtime/prologo/prologue_adult_chair_table_1796452576380.jpg' as string | null,
  prologoMesaFundo: '/assets/runtime/prologo/prologo_mesa_fundo.webp',
  prologoMesaFrente: '/assets/runtime/prologo/prologo_mesa_frente.webp',
  prologoMesaJanelasMask: '/assets/runtime/prologo/prologo_mesa_janelas_mask.webp',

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
  /** Hidden-narrative Small Chair (Cadeira Pequena) — NEVER used for hospitality/prologue/009! */
  cadeira: '/assets/runtime/objetos/cadeira_pequena.webp',
  xicara: '/assets/runtime/objetos/xicara.webp',
  xicaraVazia: '/assets/runtime/objetos/xicara_vazia.webp',
  xicara014Marcada: '/assets/runtime/objetos/xicara_014_marcada.webp',
  buleSprite: '/assets/runtime/objetos/bule.webp',
  buleFerro009: '/assets/runtime/objetos/bule_ferro_009.webp',
  velaSprite: '/assets/runtime/objetos/vela_apagada.webp',
  espelhoSprite: '/assets/runtime/objetos/espelho.webp',
  colherSprite: '/assets/runtime/objetos/colher.webp',
  colherSilhuetaMask: '/assets/runtime/objetos/colher_silhueta_mask.webp',
  colherConchaMask: '/assets/runtime/objetos/colher_concha_mask.webp',
  plantaSprite: '/assets/runtime/objetos/planta.webp',
  panoSprite: '/assets/runtime/objetos/pano.webp',
  // First-person painterly human hands interacting with ceramic cups & tabletop props
  maoJogadorEsquerdaXicara: '/assets/runtime/objetos/mao_jogador_esquerda_xicara.webp',
  maoJogadorDireitaXicara: '/assets/runtime/objetos/mao_jogador_direita_xicara.webp',
  maoJogadorDireitaToque: '/assets/runtime/objetos/mao_jogador_direita_toque.webp',
  maoJogadorDireitaPinca: '/assets/runtime/objetos/mao_jogador_direita_pinca.webp',
  maoJogadorDireitaTecido: '/assets/runtime/objetos/mao_jogador_direita_tecido.webp',
  maoJogadorDireitaFaca: '/assets/runtime/objetos/mao_jogador_direita_faca.webp',
  maoJogadorDireitaLamparina: '/assets/runtime/objetos/mao_jogador_direita_lamparina.webp',
  mangaTecidoJogador: '/assets/runtime/objetos/manga_tecido_jogador.webp',

  // Dedicated 002 surface-adapted pictorial reflection plates (preserving exact authorial protagonist identity)
  reflexoCafe002: '/assets/runtime/objetos/reflexo_002_cafe_sereno.webp',
  reflexoColher002: '/assets/runtime/objetos/reflexo_002_prata_tenso.webp',
  reflexoAssentado002: '/assets/runtime/objetos/reflexo_002_cafe_assentado.webp',
  reflexoPrataAssentado002: '/assets/runtime/objetos/reflexo_002_prata_assentado.webp',
  frascoEscuroFechado003: null as string | null,
  frascoEscuroAberto003: '/assets/runtime/objetos/frasco_003_aberto.png',
  frascoMedoRotulado003: null as string | null,
  rolhaFrasco003: '/assets/runtime/objetos/rolha_003.png',

  // Dedicated 004–010 painterly plates & drop-in slots
  reflexo004Rosto1: '/assets/runtime/objetos/reflexo_004_rosto1.jpg',
  reflexo004Rosto2: '/assets/runtime/objetos/reflexo_004_rosto2.jpg',
  reflexo004TracoProprio: '/assets/runtime/objetos/reflexo_002_tenso.jpg',
  gatoPreto004: '/assets/runtime/objetos/gato_preto_farejando.png',
  gatoPretoAndando004: '/assets/runtime/objetos/gato_preto_andando.png',
  gatoPretoFarejando004: '/assets/runtime/objetos/gato_preto_farejando.png',
  gatoPretoRepousando004: '/assets/runtime/objetos/gato_preto_repousando.png',
  segundaXicara004: null as string | null,
  cadeiraAdulta004: '/assets/runtime/objetos/cadeira_adulta.png',
  acucarDerramado005: null as string | null,
  guardanapoMesa005: null as string | null,
  guardanapoPequenoMesaBaixa005: null as string | null,
  xicaraContraste006: '/assets/runtime/objetos/xicara_006_borda.webp',
  xicara006Exterior: '/assets/runtime/objetos/xicara_006_exterior.webp',
  xicara006Borda: '/assets/runtime/objetos/xicara_006_borda.webp',
  xicara006Interior: '/assets/runtime/objetos/xicara_006_interior.webp',
  pires006: '/assets/runtime/objetos/pires_006.webp',
  xicara006CopoExterior: '/assets/runtime/objetos/xicara_006_copo_exterior.webp',
  xicara006CopoBorda: '/assets/runtime/objetos/xicara_006_copo_borda.webp',
  xicara006CopoInterior: '/assets/runtime/objetos/xicara_006_copo_interior.webp',
  espelhoManchado006: '/assets/runtime/objetos/reflexo_006_mandibula_tensa.webp',
  reflexo006Sereno: '/assets/runtime/objetos/reflexo_006_sereno.webp',
  reflexo006MandibulaTensa: '/assets/runtime/objetos/reflexo_006_mandibula_tensa.webp',
  vitrola006: '/assets/runtime/objetos/vitrola_006.png',
  tampaPreta007: null as string | null,
  chaveEnferrujada007: null as string | null,
  facaAfiada007: null as string | null,
  ferroForjado007: '/assets/runtime/objetos/ferro_forjado_007.jpg',
  lataoEnvelhecido007: '/assets/runtime/objetos/latao_envelhecido_007.jpg',
  acucareiro008: null as string | null,
  portaAtrasCadeira010: null as string | null,

  // O Último Gole & Caderno do Porão painterly stationery plates
  cadernoPoraoCouro: '/assets/runtime/ultimo_gole/caderno_porao_couro.jpg',
  frascoPessoalVidro: '/assets/runtime/ultimo_gole/frasco_pessoal_vidro.jpg',
  envelopeLacreCera: '/assets/runtime/ultimo_gole/envelope_lacre_cera.jpg',
  mascaraFolha002: '/assets/runtime/ultimo_gole/mascara_folha_002.jpg',

  // O Recolhimento — Protagonist's domestic space between mornings (3 full-screen 16:9 compositions)
  casaMesaLuminaria: '/assets/runtime/casa/casa_mesa_luminaria.jpg',
  casaJanelaNoite: '/assets/runtime/casa/casa_janela_noite.jpg',
  casaMadrugadaMesa: '/assets/runtime/casa/casa_madrugada_mesa.jpg',

  // Portal I Late Mornings (011–017) & Ruptura I bespoke painted plates and cutout props
  portaBaixaAnimal011: '/assets/runtime/cenarios/porta_baixa_animal_011.webp',
  animal011Sombra: '/assets/runtime/objetos/animal_011_sombra.webp',
  animal011Defesa: '/assets/runtime/objetos/animal_011_defesa.webp',
  animal011Observando: '/assets/runtime/objetos/animal_011_observando.webp',
  animal011Aproximando: '/assets/runtime/objetos/animal_011_aproximando.webp',
  animal011Bebendo: '/assets/runtime/objetos/animal_011_bebendo.webp',
  tigelaAgua011: '/assets/runtime/objetos/tigela_agua_011.webp',
  xicara014Intacta: '/assets/runtime/objetos/xicara_014_intacta.webp',
  xicara014Obliqua: '/assets/runtime/objetos/xicara_014_obliqua.webp',
  xicara014VersoParcial: '/assets/runtime/objetos/xicara_014_verso_parcial.webp',
  facaLimpa015: '/assets/runtime/objetos/faca_limpa_015.webp',
  lamparina016: '/assets/runtime/objetos/lamparina_016.webp',
  lamparina016Apagada: '/assets/runtime/objetos/lamparina_016_apagada.webp',
  poraoDegraus016: '/assets/runtime/cenarios/porao_degraus_016.webp',
  espelhoPoraoR1: '/assets/runtime/cenarios/espelho_porao_r1.webp',
  espelhoPanoR1: '/assets/runtime/objetos/espelho_pano_r1.webp',

  // BLOCO IV / BLOCO III (v46) — Ruptura I Mirror Memory Pictorial Compositions & Decomposed Clean Plates
  memoria015CordaMesa: '/assets/runtime/memorias/memoria_015_corda_mesa.webp',
  memoria015FundoLimpo: '/assets/runtime/memorias/memoria_015_fundo_limpo.webp',
  memoria003FrascoLousa: '/assets/runtime/memorias/memoria_003_frasco_lousa.webp',
  memoria002LuzColher: '/assets/runtime/memorias/memoria_002_luz_colher.webp',
  memoria002FundoLimpo: '/assets/runtime/memorias/memoria_002_fundo_limpo.webp',
  memoria009CadeiraVapor: '/assets/runtime/memorias/memoria_009_cadeira_vapor.webp',
  memoria009FundoLimpo: '/assets/runtime/memorias/memoria_009_fundo_limpo.webp',
  memoria016PoraoPedra: '/assets/runtime/memorias/memoria_016_porao_pedra.webp',
  memoria016PrateleiraLimpa: '/assets/runtime/memorias/memoria_016_prateleira_limpa.webp',
  memoria014PorcelanaMarca: '/assets/runtime/memorias/memoria_014_porcelana_marca.webp',
  memoria014FundoLimpo: '/assets/runtime/memorias/memoria_014_fundo_limpo.webp',
  memoria005GuardanapoRasgado: '/assets/runtime/memorias/memoria_005_guardanapo_rasgado.webp',
  memoria005FundoAcucar: '/assets/runtime/memorias/memoria_005_fundo_acucar.webp',
  memoria012SalFronteira: '/assets/runtime/memorias/memoria_012_sal_fronteira.webp',
  memoria012FundoLimpo: '/assets/runtime/memorias/memoria_012_fundo_limpo.webp',
  memoria004GotaCafe: '/assets/runtime/memorias/memoria_004_gota_cafe.webp',
  pano002Suspenso: '/assets/runtime/objetos/pano_002_suspenso.webp',
  pano002Luminaria: '/assets/runtime/objetos/pano_002_luminaria.webp',
  pano002Dobrado: '/assets/runtime/objetos/pano_002_dobrado.webp',
  guardanapo005Integro: '/assets/runtime/objetos/guardanapo_005_integro.webp',
} as const;

export const ASSETS = Object.fromEntries(
  Object.entries(RAW_ASSETS).map(([key, value]) => [
    key,
    typeof value === 'string' ? runtimeAsset(value) : value,
  ])
) as { readonly [K in keyof typeof RAW_ASSETS]: (typeof RAW_ASSETS)[K] };

export type ArtAssetKey = keyof typeof ASSETS;
export type ArtDirectionCategory = 'bode' | 'prologo' | 'reflexos' | 'objetos' | 'espacos';

export interface ProvisionalArtAssetEntry {
  slotKey: ArtAssetKey;
  category: ArtDirectionCategory;
  context: string;
  status: 'provisional_composition' | 'awaiting_plate' | 'ready_for_approved_upgrade';
  currentFallback: string;
}

/**
 * Single authoritative resolver mapping any BodePose to its approved everyday Bode image path.
 * Used identically across Encounter001View, MorningEncounterView, and SalaView (§4).
 */
const CLOTH_COMPATIBLE_EPISODES: ReadonlySet<EpisodeId> = new Set(['002', '005', '010']);

export type BodeManipulationContext =
  | 'cloth_or_napkin'
  | 'spoon'
  | 'jar'
  | 'key'
  | 'kettle'
  | 'knife'
  | 'sugar_bowl'
  | 'chalk'
  | 'none';

/**
 * Infers which physical object/utensil O Bode is actually handling during a given beat or topic (§4).
 * Ensures the burgundy linen cloth sprite (`bode_nigredo_manipulando.webp`) is only used when
 * cloth or napkin manipulation genuinely applies — never for spoons alone, jars, keys, kettles, or knives.
 */
export function inferBodeManipulationContext(
  episodeId?: EpisodeId,
  stepId?: string,
  activeTopicId?: string | null
): BodeManipulationContext {
  if (activeTopicId) {
    if (activeTopicId === 'pano_bordo' || activeTopicId === 'guardanapo_escrito_010') {
      return 'cloth_or_napkin';
    }
    if (activeTopicId === 'colher_polida') return 'spoon';
    if (activeTopicId === 'chave_ferrugem') return 'key';
    if (activeTopicId === 'bule_ferro') return 'kettle';
    if (activeTopicId === 'faca_balcao') return 'knife';
    return 'none';
  }

  if (stepId) {
    if (
      stepId === 'm002_chegada' ||
      stepId === 'm002_explorar_colher' ||
      stepId === 'm002_filtrar_luz' ||
      stepId === 'm005_mancha_guardanapo' ||
      stepId === 'm010_guardanapo_escuta'
    ) {
      return 'cloth_or_napkin';
    }
    if (stepId.startsWith('m002_')) return 'spoon';
    if (stepId.startsWith('m003_')) return stepId.includes('quadro') ? 'chalk' : 'jar';
    if (stepId.startsWith('m005_')) return stepId.includes('quadro') ? 'chalk' : 'sugar_bowl';
    if (stepId.startsWith('m007_')) return stepId.includes('faca') ? 'knife' : 'key';
    if (stepId.startsWith('m008_')) return 'sugar_bowl';
    if (stepId.startsWith('m009_')) return 'kettle';
    return 'none';
  }

  if (episodeId && CLOTH_COMPATIBLE_EPISODES.has(episodeId)) {
    return 'cloth_or_napkin';
  }
  return 'none';
}

export type BodePostureRegime = 'seated' | 'standing';

export function resolveBodePoseAsset(
  pose: BodePose,
  overrides?: Partial<Record<ArtAssetKey, string | null>>,
  posture: BodePostureRegime = 'standing'
): string {
  const get = (key: ArtAssetKey): string => overrides?.[key] ?? (ASSETS[key] as string);
  if (posture === 'seated') {
    switch (pose) {
      case 'sorriso_discreto':
        return get('bodeSentadoSorriso');
      case 'escuta':
      case 'inclinacao_cabeca':
        return get('bodeSentadoEscuta');
      case 'olhar_xicara':
        return get('bodeSentadoOlharXicara');
      case 'maos_juntas':
      case 'empurrar_xicara':
        return get('bodeSentadoMaosJuntas');
      case 'respiracao_pesada':
        return get('bodeSentadoOlhosFechados');
      case 'servir_cafe':
        return get('bodeSentadoServindo');
      case 'beber':
        return get('bodeSentadoBeber');
      case 'olhar_janela':
        return get('bodeSentadoJanela');
      case 'direcionar_porta':
        return get('bodeSentadoPorta');
      case 'manipular_objeto':
        return get('bodeSentadoManipulando');
      case 'repouso':
      default:
        return get('bodeSentadoRepouso');
    }
  }
  switch (pose) {
    case 'sorriso_discreto':
    case 'inclinacao_cabeca':
      return get('bodeSorriso');
    case 'beber':
      return get('bodeBebendo');
    case 'olhar_janela':
      return get('bodeJanela');
    case 'direcionar_porta':
      return get('bodePorta');
    case 'servir_cafe':
      return get('bodeServindo');
    case 'manipular_objeto':
      // `bode_nigredo_manipulando.webp` holds a burgundy linen cloth — reserve exclusively for cloth/napkin manipulation
      return get('bodeManipulando');
    case 'olhar_xicara':
    case 'empurrar_xicara':
    case 'repouso':
    case 'escuta':
    default:
      return get('bodeRepouso');
  }
}

export interface ContextualBodePoseOptions {
  stepId?: string;
  activeTopicId?: string | null;
  manipulationContext?: BodeManipulationContext;
  posture?: BodePostureRegime;
  kettleVariant?: 'copper' | 'iron';
}

/**
 * Context-aware Bode pose resolver (§4–§6 & Group A/B seated/standing regimes):
 * - Reserves cloth-holding manipulation pose exclusively for cloth/napkin contexts and uses
 *   `bode_sentado_manipulando_livre.webp` for all cloth-free seated manipulations.
 * - Uses `bode_sentado_servindo_ferro.webp` for Cup 009's cast-iron kettle silent coffee service.
 */
export function resolveContextualBodePoseAsset(
  pose: BodePose,
  episodeId?: EpisodeId,
  overrides?: Partial<Record<ArtAssetKey, string | null>>,
  contextOptions?: ContextualBodePoseOptions
): string {
  const posture: BodePostureRegime = contextOptions?.posture ?? 'standing';
  const get = (key: ArtAssetKey): string => overrides?.[key] ?? (ASSETS[key] as string);

  if (pose === 'servir_cafe' && posture === 'seated') {
    const useIronKettle = contextOptions?.kettleVariant === 'iron' || episodeId === '009';
    if (useIronKettle) {
      return get('bodeSentadoServindoFerro');
    }
  }

  if (pose === 'manipular_objeto') {
    const context =
      contextOptions?.manipulationContext ??
      inferBodeManipulationContext(episodeId, contextOptions?.stepId, contextOptions?.activeTopicId);
    if (context !== 'cloth_or_napkin') {
      if (posture === 'seated') {
        return get('bodeSentadoManipulandoLivre');
      }
      return resolveBodePoseAsset('olhar_xicara', overrides, posture);
    }
  }
  return resolveBodePoseAsset(pose, overrides, posture);
}

/**
 * Returns the coordinated foreground table-crossing overlay sprite (hands/forearms resting on
 * the oak edge) rendered above `mesa_frontal.webp` strictly for seated poses that carry an
 * aligned foreground layer sharing identical canvas, anchor, and transform.
 */
export function resolveBodeForegroundLayer(
  spriteSrc: string,
  posture: BodePostureRegime = 'seated',
  overrides?: Partial<Record<ArtAssetKey, string | null>>
): string | null {
  if (posture !== 'seated') return null;
  const get = (key: ArtAssetKey): string => overrides?.[key] ?? (ASSETS[key] as string);
  if (spriteSrc === get('bodeSentadoRepouso')) return get('bodeSentadoRepousoFrente');
  if (spriteSrc === get('bodeSentadoSorriso')) return get('bodeSentadoSorrisoFrente');
  if (spriteSrc === get('bodeSentadoServindo')) return get('bodeSentadoServindoFrente');
  if (spriteSrc === get('bodeSentadoServindoFerro')) return get('bodeSentadoServindoFerroFrente');
  if (spriteSrc === get('bodeSentadoBeber')) return get('bodeSentadoBeberFrente');
  if (spriteSrc === get('bodeSentadoJanela')) return get('bodeSentadoJanelaFrente');
  if (spriteSrc === get('bodeSentadoPorta')) return get('bodeSentadoPortaFrente');
  if (spriteSrc === get('bodeSentadoManipulando')) return get('bodeSentadoManipulandoFrente');
  if (spriteSrc === get('bodeSentadoManipulandoLivre')) return get('bodeSentadoManipulandoLivreFrente');
  if (spriteSrc === get('bodeSentadoOlhosFechados')) return get('bodeSentadoOlhosFechadosFrente');
  if (spriteSrc === get('bodeSentadoOlharXicara')) return get('bodeSentadoOlharXicaraFrente');
  if (spriteSrc === get('bodeSentadoEscuta')) return get('bodeSentadoEscutaFrente');
  if (spriteSrc === get('bodeSentadoMaosJuntas')) return get('bodeSentadoMaosJuntasFrente');
  return null;
}

export function isSeatedBodeSprite(spriteSrc: string): boolean {
  return spriteSrc.includes('/bode_sentado_');
}

/**
 * Returns true when the seated Bode sprite shares the exact frontal head alignment
 * of `bode_sentado_olhos_piscando.webp` so natural eye blinks and heavy-sigh eyelid
 * lowering align seamlessly without shifting horns, beard, or hands.
 */
export function canOverlayBodeBlink(spriteSrc: string): boolean {
  return (
    spriteSrc === ASSETS.bodeSentadoRepouso ||
    spriteSrc === ASSETS.bodeSentadoSorriso ||
    spriteSrc === ASSETS.bodeSentadoOlharXicara ||
    spriteSrc === ASSETS.bodeSentadoEscuta ||
    spriteSrc === ASSETS.bodeSentadoMaosJuntas ||
    spriteSrc === ASSETS.bodeSentadoBeber ||
    spriteSrc === ASSETS.bodeSentadoManipulandoLivre
  );
}

/**
 * Resolves the active painterly drop-in plate for the 003 apothecary jar (closed / open / labeled),
 * returning null when falling back to the provisional dark-glass rendering (§4 & §19).
 */
export function resolveJar003Plate(
  state: 'closed' | 'open' | 'labeled',
  overrides?: Partial<Record<ArtAssetKey, string | null>>
): string | null {
  const pick = (key: ArtAssetKey): string | null =>
    overrides && key in overrides ? (overrides[key] ?? null) : (ASSETS[key] as string | null);
  if (state === 'labeled') return pick('frascoMedoRotulado003');
  if (state === 'open') return pick('frascoEscuroAberto003');
  return pick('frascoEscuroFechado003');
}

export type Reflection002ExpressionPlate =
  | 'serene_glare'
  | 'tense_smile_exposed'
  | 'settled_calm';

/**
 * Resolves the pictorial reflection plate for Cup 002 coffee surface or silver spoon bowl,
 * distinguishing:
 * - apparently serene under harsh glare (`reflexoCafe002`)
 * - tense forced smile caught in metal (`reflexoColher002`)
 * - calm settled honest expression after lamp flicker (`reflexoAssentado002`)
 * Falls back cleanly to `ASSETS.protagonista` if a slot override is explicitly nulled.
 */
export function resolveReflection002Asset(
  surface: 'coffee' | 'spoon',
  overrides?: Partial<Record<ArtAssetKey, string | null>>,
  expressionState?: Reflection002ExpressionPlate
): { src: string; isApprovedPlate: boolean; slotKey: ArtAssetKey } {
  const slotKey: ArtAssetKey =
    expressionState === 'settled_calm'
      ? surface === 'spoon'
        ? 'reflexoPrataAssentado002'
        : 'reflexoAssentado002'
      : expressionState === 'tense_smile_exposed'
        ? 'reflexoColher002'
        : surface === 'coffee'
          ? 'reflexoCafe002'
          : 'reflexoColher002';
  const candidate =
    overrides && slotKey in overrides
      ? (overrides[slotKey] ?? null)
      : (ASSETS[slotKey] as string | null);
  if (candidate) {
    return { src: candidate, isApprovedPlate: true, slotKey };
  }
  return { src: ASSETS.protagonista, isApprovedPlate: false, slotKey };
}

/**
 * Resolves any optional drop-in plate slot (004–010 objects, prologue movements, etc.)
 * without requiring narrative or component logic changes when plates arrive (§16 & §19).
 */
export function resolveArtSlot(
  slotKey: ArtAssetKey,
  overrides?: Partial<Record<ArtAssetKey, string | null>>
): string | null {
  if (overrides && slotKey in overrides) {
    return overrides[slotKey] ?? null;
  }
  return ASSETS[slotKey] as string | null;
}

/**
 * Registry of everyday Bode pose slots ready for approved definitive plates without
 * changing identity or component wiring (drop-in replacement by path in ASSETS).
 */
export const BODE_ART_INTEGRATION_SLOTS: readonly ArtAssetKey[] = [
  'bodeRepouso',
  'bodeSorriso',
  'bodeBebendo',
  'bodeJanela',
  'bodePorta',
  'bodeServindo',
  'bodeManipulando',
  'bodeSentadoRepouso',
  'bodeSentadoSorriso',
  'bodeSentadoServindo',
  'bodeSentadoServindoFerro',
  'bodeSentadoBeber',
  'bodeSentadoJanela',
  'bodeSentadoPorta',
  'bodeSentadoManipulando',
  'bodeSentadoManipulandoLivre',
  'bodeSentadoOlhosFechados',
  'bodeSentadoOlharXicara',
  'bodeSentadoEscuta',
  'bodeSentadoMaosJuntas',
  'bodeTituloCanonico',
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
    status: 'ready_for_approved_upgrade',
    currentFallback: 'Pintura gótica Nigredo dedicada (dois bodes diante do altar antigo)',
  },
  {
    slotKey: 'prologoMaosFaltas',
    category: 'prologo',
    context: 'Prólogo — Movimento II (As mãos depositando faltas sobre o animal vivo)',
    status: 'ready_for_approved_upgrade',
    currentFallback: 'Pintura gótica Nigredo dedicada (mãos humanas sobre a cabeça do bode vivo)',
  },
  {
    slotKey: 'prologoDeserto',
    category: 'prologo',
    context: 'Prólogo — Movimento III (O Exílio no deserto, harmonizado com o bode negro ancestral)',
    status: 'ready_for_approved_upgrade',
    currentFallback: 'Pintura gótica Nigredo dedicada (bode negro atravessando o deserto rumo ao horizonte)',
  },
  {
    slotKey: 'prologoRetorno',
    category: 'prologo',
    context: 'Prólogo — Movimento IV (O retorno do Bode do deserto para a cafeteria)',
    status: 'ready_for_approved_upgrade',
    currentFallback: 'Pintura gótica Nigredo dedicada (retorno do anfitrião do deserto sob a chuva)',
  },
  {
    slotKey: 'prologoMesaCadeiraAdulta',
    category: 'prologo',
    context: 'Prólogo — Movimento V (Cadeira adulta de hospitalidade e xícara servida)',
    status: 'ready_for_approved_upgrade',
    currentFallback: 'Pintura gótica Nigredo dedicada (mesa de carvalho, xícara fumegante e cadeira adulta)',
  },
  {
    slotKey: 'reflexoCafe002',
    category: 'reflexos',
    context: 'Xícara 002 — Reflexo aparentemente sereno sob clarão branco na superfície escura do café',
    status: 'ready_for_approved_upgrade',
    currentFallback: 'Prancha pictórica gótica dedicada (rosto lavado sob luz branca fria no café)',
  },
  {
    slotKey: 'reflexoColher002',
    category: 'reflexos',
    context: 'Xícara 002 — Reflexo de sorriso tenso na concha curva da colher de prata polida',
    status: 'ready_for_approved_upgrade',
    currentFallback: 'Prancha pictórica gótica dedicada (sorriso rígido e maxilar tenso na prata)',
  },
  {
    slotKey: 'reflexoAssentado002',
    category: 'reflexos',
    context: 'Xícara 002 — Reflexo final assentado e calmo após a oscilação da lâmpada',
    status: 'ready_for_approved_upgrade',
    currentFallback: 'Prancha pictórica gótica dedicada (rosto sereno e sem pose em âmbar quente)',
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
  {
    slotKey: 'gatoPreto004',
    category: 'objetos',
    context: 'Xícara 004 — Gato preto autônomo junto ao pires e à cadeira',
    status: 'provisional_composition',
    currentFallback: 'Silhueta pictórica felina em nanquim escuro com olhos âmbar',
  },
  {
    slotKey: 'segundaXicara004',
    category: 'objetos',
    context: 'Xícara 004 / 009 — Segunda xícara diante da cadeira adulta vazia',
    status: 'provisional_composition',
    currentFallback: 'Reutilização coerente de xicara.webp em escala de profundidade com reflexo autoral',
  },
  {
    slotKey: 'cadeiraAdulta004',
    category: 'objetos',
    context: 'Xícara 004 / 009 / 010 — Cadeira vazia adulta de madeira escura (distinta da Cadeira Pequena)',
    status: 'provisional_composition',
    currentFallback: 'Silhueta pictórica de cadeira adulta de madeira escura compatível com o salão',
  },
  {
    slotKey: 'acucarDerramado005',
    category: 'objetos',
    context: 'Xícara 005 — Açúcar espalhado e mancha pegajosa sobre o carvalho',
    status: 'provisional_composition',
    currentFallback: 'Camada pictórica de grãos de açúcar e brilho pegajoso espalhado na mesa',
  },
  {
    slotKey: 'guardanapoMesa005',
    category: 'objetos',
    context: 'Xícara 005 — Guardanapo de papel intacto e rasgado pela mancha',
    status: 'provisional_composition',
    currentFallback: 'Renderização pictórica de guardanapo dobrado e depois rasgado/encharcado',
  },
  {
    slotKey: 'guardanapoPequenoMesaBaixa005',
    category: 'objetos',
    context: 'Xícara 005 — Pequeno guardanapo dobrado e intocado sobre a mesa baixa ao fundo',
    status: 'provisional_composition',
    currentFallback: 'Presença discreta em segundo plano sem marcador de missão',
  },
  {
    slotKey: 'xicaraContraste006',
    category: 'objetos',
    context: 'Xícara 006 — Xícara branca por fora e escura por dentro com fissura fina',
    status: 'provisional_composition',
    currentFallback: 'Composição pictórica de porcelana branca exterior com interior escuro e fissura sem quebra',
  },
  {
    slotKey: 'espelhoManchado006',
    category: 'objetos',
    context: 'Xícara 006 — Espelho manchado com reflexo de serenidade aparente e mandíbula tensa',
    status: 'provisional_composition',
    currentFallback: 'Reutilização de espelho.webp e protagonista.webp com mancha de vidro fosco',
  },
  {
    slotKey: 'tampaPreta007',
    category: 'objetos',
    context: 'Xícara 007 — Tampa de porcelana preta sobre a xícara e ao lado dela',
    status: 'provisional_composition',
    currentFallback: 'Renderização pictórica de tampa de porcelana negra fosca com puxador',
  },
  {
    slotKey: 'chaveEnferrujada007',
    category: 'objetos',
    context: 'Xícara 007 — Chave enferrujada antiga sobre o carvalho',
    status: 'provisional_composition',
    currentFallback: 'Renderização pictórica de chave de ferro oxidado com pátina fria',
  },
  {
    slotKey: 'facaAfiada007',
    category: 'objetos',
    context: 'Xícara 007 — Pequena faca afiada calmamente pelo Bode atrás do balcão',
    status: 'provisional_composition',
    currentFallback: 'Lâmina discreta e pedra de amolar sobre o balcão em segundo plano',
  },
  {
    slotKey: 'acucareiro008',
    category: 'objetos',
    context: 'Xícara 005 / 008 — Açucareiro afastado e devolvido à mesa',
    status: 'provisional_composition',
    currentFallback: 'Renderização pictórica de açucareiro antigo de cerâmica e tampa de latão',
  },
  {
    slotKey: 'portaAtrasCadeira010',
    category: 'espacos',
    context: 'Xícara 010 — Porta baixa surgindo atrás da cadeira adulta (distinta da porta do porão ao fundo)',
    status: 'provisional_composition',
    currentFallback: 'Batente baixo de madeira escura com marcas discretas atrás da cadeira adulta',
  },
];

const preloadedImageUrls = new Set<string>();

export type PreloadSceneContext =
  | 'title'
  | 'table'
  | 'encounter'
  | 'home'
  | 'sala'
  | 'limiar'
  | EpisodeId;

const PORTAL1_PRELOAD_SEQUENCE: readonly EpisodeId[] = [
  '001',
  '002',
  '003',
  '004',
  '005',
  '006',
  '007',
  '008',
  '009',
  '010',
  '011',
  '012',
  '013',
  '014',
  '015',
  '016',
  '017',
  'ruptura_1',
];

/**
 * V44 Item 26: Pure resolver listing only the specific visual assets required for a given
 * Portal I scene or episode — avoiding loading all of Nigredo at once.
 */
export function resolveSceneAssetUrls(context: PreloadSceneContext): string[] {
  const urls: Array<string | null> = [];
  if (context === 'title') {
    urls.push(
      ASSETS.bodeTituloCanonico,
      ASSETS.ruaChuvosa,
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente
    );
  } else if (context === 'table') {
    urls.push(ASSETS.mesa, ASSETS.xicara, ASSETS.colherSprite);
  } else if (context === 'home') {
    urls.push(ASSETS.casaMesaLuminaria, ASSETS.casaJanelaNoite, ASSETS.casaMadrugadaMesa);
  } else if (context === 'sala') {
    urls.push(ASSETS.sala, ASSETS.bodeRepouso);
  } else if (context === 'limiar' || context === 'ruptura_1') {
    urls.push(
      ASSETS.porao,
      ASSETS.espelhoPoraoR1,
      ASSETS.espelhoPanoR1,
      ASSETS.bodePorta,
      ASSETS.lamparina016,
      ASSETS.memoria015CordaMesa,
      ASSETS.memoria015FundoLimpo,
      ASSETS.memoria003FrascoLousa,
      ASSETS.memoria002LuzColher,
      ASSETS.memoria002FundoLimpo,
      ASSETS.memoria009CadeiraVapor,
      ASSETS.memoria009FundoLimpo,
      ASSETS.memoria016PoraoPedra,
      ASSETS.memoria016PrateleiraLimpa,
      ASSETS.memoria014PorcelanaMarca,
      ASSETS.memoria014FundoLimpo,
      ASSETS.memoria005GuardanapoRasgado,
      ASSETS.memoria005FundoAcucar,
      ASSETS.memoria012SalFronteira,
      ASSETS.memoria012FundoLimpo,
      ASSETS.memoria004GotaCafe,
      ASSETS.pano002Suspenso,
      ASSETS.guardanapo005Integro,
      ASSETS.xicara,
      ASSETS.xicara014Marcada,
      ASSETS.xicara014Obliqua,
      ASSETS.xicara014Intacta,
      ASSETS.xicara006Exterior
    );
  } else if (context === '001') {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.bodeSentadoServindo,
      ASSETS.bodeSentadoServindoFrente,
      ASSETS.bodeSentadoSorriso,
      ASSETS.bodeSentadoSorrisoFrente,
      ASSETS.bodeSentadoBeber,
      ASSETS.bodeSentadoBeberFrente,
      ASSETS.bodeSentadoOlharXicara,
      ASSETS.bodeSentadoOlharXicaraFrente,
      ASSETS.bodeSentadoEscuta,
      ASSETS.bodeSentadoEscutaFrente,
      ASSETS.xicara,
      ASSETS.colherSprite
    );
  } else if (context === '002') {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.bodeSentadoManipulando,
      ASSETS.bodeSentadoManipulandoFrente,
      ASSETS.bodeSentadoServindo,
      ASSETS.bodeSentadoServindoFrente,
      ASSETS.bodeSentadoAtuacaoBase,
      ASSETS.bodeEmPeAtuacaoBase,
      ASSETS.bodeMangaArticulada,
      ASSETS.bodeMaoAproximacao,
      ASSETS.bodeMaoPreensao,
      ASSETS.bodeMaoRepouso,
      ASSETS.colherSprite,
      ASSETS.colherSilhuetaMask,
      ASSETS.colherConchaMask,
      ASSETS.panoSprite,
      ASSETS.pano002Suspenso,
      ASSETS.pano002Luminaria,
      ASSETS.pano002Dobrado,
      ASSETS.reflexoCafe002,
      ASSETS.reflexoColher002,
      ASSETS.reflexoAssentado002,
      ASSETS.reflexoPrataAssentado002
    );
  } else if (context === '003') {
    urls.push(
      ASSETS.cenarioManha003,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.bodeSentadoPorta,
      ASSETS.bodeSentadoPortaFrente,
      ASSETS.bodeEmPeAtuacaoBase,
      ASSETS.bodeMangaArticulada,
      ASSETS.bodeMaoAproximacao,
      ASSETS.bodeMaoPreensao,
      ASSETS.frascoEscuroAberto003,
      ASSETS.rolhaFrasco003
    );
  } else if (context === '004') {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.bodeSentadoJanela,
      ASSETS.bodeSentadoJanelaFrente,
      ASSETS.cadeiraAdulta004,
      ASSETS.gatoPreto004,
      ASSETS.gatoPretoAndando004,
      ASSETS.gatoPretoRepousando004,
      ASSETS.reflexo004Rosto1,
      ASSETS.reflexo004Rosto2
    );
  } else if (context === '005') {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.bodeSentadoManipulandoLivre,
      ASSETS.bodeSentadoManipulandoLivreFrente,
      ASSETS.guardanapo005Integro,
      ASSETS.xicara
    );
  } else if (context === '006') {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.xicara006Exterior,
      ASSETS.xicara006Borda,
      ASSETS.xicara006Interior,
      ASSETS.pires006,
      ASSETS.xicara006CopoExterior,
      ASSETS.xicara006CopoBorda,
      ASSETS.xicara006CopoInterior,
      ASSETS.reflexo006Sereno,
      ASSETS.reflexo006MandibulaTensa,
      ASSETS.vitrola006
    );
  } else if (context === '007') {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.bodeSentadoPorta,
      ASSETS.bodeSentadoPortaFrente,
      ASSETS.porao,
      ASSETS.ferroForjado007,
      ASSETS.lataoEnvelhecido007
    );
  } else if (context === '008') {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.bodeSentadoBeber,
      ASSETS.bodeSentadoBeberFrente,
      ASSETS.xicara,
      ASSETS.colherSprite,
      ASSETS.colherConchaMask
    );
  } else if (context === '009') {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.bodeSentadoServindoFerro,
      ASSETS.bodeSentadoServindoFerroFrente,
      ASSETS.bodeSentadoManipulandoLivre,
      ASSETS.bodeSentadoManipulandoLivreFrente,
      ASSETS.cadeiraAdulta004,
      ASSETS.buleFerro009,
      ASSETS.xicara,
      ASSETS.xicaraVazia
    );
  } else if (context === '010') {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.bodeSentadoEscuta,
      ASSETS.bodeSentadoEscutaFrente,
      ASSETS.cadeiraAdulta004,
      ASSETS.xicara
    );
  } else if (context === '011') {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.portaBaixaAnimal011,
      ASSETS.animal011Sombra,
      ASSETS.animal011Defesa,
      ASSETS.animal011Observando,
      ASSETS.animal011Aproximando,
      ASSETS.animal011Bebendo,
      ASSETS.tigelaAgua011,
      ASSETS.panoSprite
    );
  } else if (context === '012' || context === '013') {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.bodeSentadoEscuta,
      ASSETS.bodeSentadoEscutaFrente,
      ASSETS.cadeiraAdulta004,
      ASSETS.xicara
    );
  } else if (context === '014') {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.xicara014Marcada,
      ASSETS.xicara014Obliqua,
      ASSETS.xicara014Intacta,
      ASSETS.xicara014VersoParcial
    );
  } else if (context === '015') {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.bodeSentadoAtuacaoBase,
      ASSETS.bodeMangaArticulada,
      ASSETS.bodeMaoAproximacao,
      ASSETS.bodeMaoPreensao,
      ASSETS.facaLimpa015,
      ASSETS.cadeiraAdulta004,
      ASSETS.xicara
    );
  } else if (context === '016') {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoPorta,
      ASSETS.bodeSentadoPortaFrente,
      ASSETS.porao,
      ASSETS.poraoDegraus016,
      ASSETS.lamparina016,
      ASSETS.lamparina016Apagada
    );
  } else if (context === '017') {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.xicara014Marcada,
      ASSETS.facaLimpa015,
      ASSETS.tigelaAgua011,
      ASSETS.lamparina016,
      ASSETS.cadeira,
      ASSETS.cadeiraAdulta004
    );
  } else {
    urls.push(
      ASSETS.cafeteriaHabitada,
      ASSETS.mesaFrontal,
      ASSETS.bodeSentadoRepouso,
      ASSETS.bodeSentadoRepousoFrente,
      ASSETS.bodeSentadoSorriso,
      ASSETS.bodeSentadoSorrisoFrente,
      ASSETS.bodeSentadoServindo,
      ASSETS.bodeSentadoServindoFrente,
      ASSETS.bodeSentadoBeber,
      ASSETS.bodeSentadoBeberFrente,
      ASSETS.xicara
    );
  }

  // Keep lightweight first-person player hand sprites warm for café encounters (never on home screen)
  if (context !== 'home' && context !== 'sala') {
    urls.push(
      ASSETS.maoJogadorEsquerdaXicara,
      ASSETS.maoJogadorDireitaXicara,
      ASSETS.maoJogadorDireitaToque,
      ASSETS.maoJogadorDireitaPinca,
      ASSETS.maoJogadorDireitaTecido,
      ASSETS.maoJogadorDireitaFaca,
      ASSETS.maoJogadorDireitaLamparina
    );
  }

  return Array.from(new Set(urls.filter((u): u is string => typeof u === 'string' && u.length > 0)));
}

/**
 * V44 Item 26: Pure planner returning strictly the current/next scene preload contexts
 * during quiet transitions (arrival, farewell/street/home interval, loading a save)
 * without ever preloading the entire Nigredo campaign at once.
 */
export function resolveNextOpportunisticPreloadContexts(params: {
  screen: 'title' | 'prologue' | 'arrival' | 'game' | 'playing' | 'interval' | 'desvelamento' | 'portal1_close';
  perspective?: 'sala' | 'bancada' | 'mesa' | 'limiar';
  activeEpisodeId: EpisodeId;
  pendingNextEpisodeId?: EpisodeId | null;
}): PreloadSceneContext[] {
  const contexts: PreloadSceneContext[] = [];
  const pushUnique = (ctx: PreloadSceneContext | null | undefined) => {
    if (ctx && !contexts.includes(ctx)) contexts.push(ctx);
  };

  if (params.screen === 'title') {
    pushUnique('title');
    return contexts;
  }

  if (params.screen === 'prologue' || params.screen === 'arrival') {
    pushUnique(params.activeEpisodeId);
    return contexts;
  }

  if (params.screen === 'interval') {
    pushUnique('home');
    const explicitNext = params.pendingNextEpisodeId;
    if (explicitNext && PORTAL1_PRELOAD_SEQUENCE.includes(explicitNext)) {
      pushUnique(explicitNext);
    } else {
      const idx = PORTAL1_PRELOAD_SEQUENCE.indexOf(params.activeEpisodeId);
      if (idx >= 0 && idx + 1 < PORTAL1_PRELOAD_SEQUENCE.length) {
        pushUnique(PORTAL1_PRELOAD_SEQUENCE[idx + 1]);
      }
    }
    return contexts;
  }

  if (params.screen === 'desvelamento' || params.screen === 'portal1_close') {
    pushUnique('limiar');
    return contexts;
  }

  // Active 'game' screen: warm only the active episode / perspective
  if (params.perspective === 'limiar') {
    pushUnique('limiar');
  } else if (params.perspective === 'mesa' || params.perspective === 'bancada') {
    pushUnique('table');
    pushUnique(params.activeEpisodeId);
  } else {
    pushUnique(params.activeEpisodeId);
    if (params.activeEpisodeId === '017') {
      pushUnique('limiar');
    }
  }
  return contexts;
}

/**
 * Etapa 8.2 / V44 Item 26: Non-blocking background image preloader invoked during quiet scene
 * intervals and transitions so the active or immediately upcoming morning warms without blocking
 * first paint or adding loading screens.
 */
export function preloadSceneAssets(context: PreloadSceneContext): void {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return;
  const urls = resolveSceneAssetUrls(context);
  for (const url of urls) {
    if (!url || preloadedImageUrls.has(url)) continue;
    preloadedImageUrls.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  }
}

