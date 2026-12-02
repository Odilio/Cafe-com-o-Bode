export type GameScreenState = 'title' | 'arrival' | 'playing' | 'paused';

export type PerspectiveId = 'sala' | 'bancada' | 'mesa' | 'limiar';

export type TableObjectId =
  | 'xicara'
  | 'bule'
  | 'vela'
  | 'espelho'
  | 'pano'
  | 'colher'
  | 'papel'
  | 'planta';

export type ObjectMaterial =
  | 'ceramic'
  | 'copper'
  | 'wax'
  | 'brass_glass'
  | 'cloth'
  | 'silver'
  | 'paper'
  | 'botanical';

export type CoffeeGrainId = 'meia_noite' | 'cinza_antiga' | 'raiz_funda' | 'orvalho_vidro';
export type CoffeeAromaId = 'cardamomo' | 'laranja_queimada' | 'musgo_doce' | 'cedro_fumaca';
export type BrewMethodId = 'sifao' | 'prensa' | 'bule_cobre';

export interface CoffeeDrink {
  id: string;
  name: string;
  grain: CoffeeGrainId;
  aroma: CoffeeAromaId;
  method: BrewMethodId;
  colorHex: string;
  steamStrength: number; // 0.5 to 1.0
  resonanceTag: 'sombra' | 'vapor' | 'botanica' | 'estrela';
  description: string;
  createdAt: number;
}

export interface TableObjectState {
  id: TableObjectId;
  name: string;
  subtitle: string;
  material: ObjectMaterial;
  /** Normalized coordinates inside the 1000 x 750 logical tabletop coordinate space */
  x: number;
  y: number;
  /** Rotation in degrees (0-360) */
  angle: number;
  /** Collision / interaction radius in logical units */
  radius: number;
  /** Whether the object is activated (e.g., candle lit, cloth spread) */
  active: boolean;
  /** Liquid fill level 0..1 (for xicara, bule, planta moisture) */
  fill: number;
  /** Heat level 0..1 (for xicara, bule) */
  heat: number;
  /** Plant bloom maturation 0..1 */
  maturation: number;
  /** Whether paper holds a traced sketch */
  inscribedId?: ManifestationId | null;
}

export type ManifestationId =
  | 'segunda_sombra'
  | 'inscricao_vapor'
  | 'ramo_no_papel'
  | 'sombra_florida'
  | 'manifestacao_floral'
  | 'ceu_na_xicara'
  | 'espelho_porao';

export interface ManifestationState {
  id: ManifestationId;
  title: string;
  family: string;
  /** 0..1 intensity currently active on the table */
  intensity: number;
  active: boolean;
  /** Short evocative observation shown when perceived */
  hint: string;
}

export interface CoffeeRingMark {
  x: number;
  y: number;
  opacity: number;
}

export interface TableSimulationSnapshot {
  /** Direct light intensity reaching each object (0..1) */
  directLight: Record<TableObjectId, number>;
  /** Reflected light intensity reaching each object from the mirror (0..1) */
  reflectedLight: Record<TableObjectId, number>;
  /** Total illumination per object */
  totalLight: Record<TableObjectId, number>;
  /** Steam / warmth reaching each object (0..1) */
  steamExposure: Record<TableObjectId, number>;
  /** Whether the mirror is currently hit by candle light */
  mirrorLit: boolean;
  /** Mirror reflected beam segment (logical coords) when mirrorLit is true */
  reflectedBeam: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    blockedByCloth: boolean;
  } | null;
  /** Direct light ray from candle to mirror if lit */
  candleToMirrorBlocked: boolean;
  /** Which objects are blocked from candle by cloth */
  blockedFromCandle: Record<TableObjectId, boolean>;
  /** Currently active / partial manifestations */
  manifestations: Record<ManifestationId, ManifestationState>;
  /** Which manifestation is currently registrable on the paper (if any) */
  registrableManifestation: ManifestationId | null;
}

export interface JournalEntry {
  id: ManifestationId;
  title: string;
  family: string;
  note: string;
  discoveredAt: number;
}

export type CharacterId = 'bode' | 'jardineira' | 'cadeira';

export interface DialogueChoice {
  id: string;
  label: string;
  nextNodeId: string;
  /** Optional condition requirement for display */
  requiresCoffee?: boolean;
  requiresManifestation?: ManifestationId;
  effect?:
    | 'serve_coffee_bode'
    | 'serve_coffee_jardineira'
    | 'show_ramo_jardineira'
    | 'welcome_jardineira'
    | 'open_limiar'
    | 'shift_cadeira'
    | 'go_bancada'
    | 'go_mesa'
    | 'go_limiar'
    | 'receive_first_coffee'
    | 'discover_cellar_door';
}

export interface DialogueNode {
  id: string;
  speaker: 'O Bode' | 'Helena, a Jardineira' | 'Observação';
  characterId: CharacterId;
  text: string;
  whisper?: string;
  choices: DialogueChoice[];
}

export type PortalMovementId =
  | 'reconhecimento'
  | 'mascaras'
  | 'presenca_oculto'
  | 'recuperacao'
  | 'descida_reacao';

export type PortalCupId =
  | '001'
  | '002'
  | '003'
  | '004'
  | '005'
  | '006'
  | '007'
  | '008'
  | '009'
  | '010'
  | '011'
  | '012'
  | '013'
  | '014'
  | '015'
  | '016'
  | '017';

export type PortalId = 'portal_1' | 'portal_2' | 'portal_3';

export type EpisodeId =
  | '001'
  | '002'
  | '003'
  | '004'
  | '005'
  | '006'
  | '007'
  | '008'
  | '009'
  | '010'
  | '011'
  | '012'
  | '013'
  | '014'
  | '015'
  | '016'
  | '017'
  | 'ruptura_1'
  | '018'
  | '019'
  | '020'
  | '021'
  | '022'
  | '023'
  | '024'
  | '025'
  | '026'
  | '027'
  | '028'
  | '029'
  | '030'
  | '031'
  | '032'
  | '033'
  | '034'
  | 'ruptura_2'
  | '035'
  | '036';

/** Differentiates genuinely realizing a scene from witnessing its contemplative vignette */
export type EpisodeOutcomeMode = 'realized' | 'observed';

/** Manipulable apothecary jars on the Bancada for Xícara 003 */
export type JarId = 'cinza_umida' | 'raiz_fria' | 'medo_escuro' | 'cedro_antigo';

export interface SceneRuntimeState {
  /** Tracks whether each finished episode was actively realized or contemplatively observed */
  episodeOutcomes: Partial<Record<EpisodeId, EpisodeOutcomeMode>>;
  /** Scene 001 — O Porão da Luz lived progression */
  arrivedFromRain: boolean;
  scene001FirstCoffeeServed: boolean;
  scene001SteamStairsObserved: boolean;
  cellarDoorDiscovered: boolean;
  /** Scene 002 — A Máscara da Luz lived progression & persistent vestige */
  scene002GlareActive: boolean;
  scene002SpoonInspected: boolean;
  scene002GlareFiltered: boolean;
  scene002ReflectionsCompared: boolean;
  clothStained: boolean;
  /** Scene 003 — O Nome no Escuro lived progression & persistent vestige */
  scene003OpenedJars: JarId[];
  scene003ChalkMedoVisible: boolean;
  scene003MedoNamed: boolean;
  /** Active-episode entry baselines preventing spurious auto-completion from prior states */
  enteredEpisodeId: EpisodeId;
  enteredSpoonAngle: number;
  enteredCupAngle: number;
  enteredDrinksCount: number;
  enteredClothActive: boolean;
  enteredMirrorCupDist: number;
  brewedInActiveScene: boolean;
  movedObjectsInScene: TableObjectId[];
  rotatedObjectsInScene: TableObjectId[];
  /** Contemplative in-scene mode ("Observar em silêncio") */
  contemplativeActive: boolean;
  contemplativeEpisodeId: EpisodeId | null;
  contemplativeBeatIndex: number;
}

export interface DramaturgiaState {
  activeEpisodeId: EpisodeId;
  completedEpisodes: EpisodeId[];
  /** Records non-judgmental path variations taken by the player */
  episodeVariations: Partial<Record<EpisodeId, string>>;
  /** Portal I specific lasting material states */
  medoLabeled: boolean;
  sugarSweetenedAfter: boolean;
  adultChairPlaced: boolean;
  /** Ruptura I — O Espelho do Porão */
  ruptura1Uncovered: boolean;
  ruptura1ChosenObject: string | null;
  /** Portal II — Ordem e Caos lasting material states */
  struckRuleIndex: number | null;
  agendaStained: boolean;
  napkinUnfolded: boolean;
  shardsGathered: boolean;
  windowOpen: boolean;
  doorListened: boolean;
  doughResting: boolean;
  drawerCleared: boolean;
  otherTableRespected: boolean;
  wrongOrderChoice: 'tasted' | 'refused' | 'remade' | null;
  queueObserved: boolean;
  stoveRegulated: boolean;
  clockAdjusted: boolean;
  mapStained: boolean;
  tableShifted: boolean;
  /** Ruptura II — A Cafeteria Fora do Lugar (Cadeira Pequena turns sideways here!) */
  ruptura2Seated: boolean;
  cadeiraPequenaSideways: boolean;
  /** Portal III — Razão e Intuição */
  spoonPreTouchHeard: boolean;
  thermometerReadings: number;
  drankBeforeMeasuring: boolean;
  /** Formal per-scene lived runtime & entry baselines */
  sceneRuntime: SceneRuntimeState;
}

export interface Portal1State {
  activeCupId: PortalCupId;
  completedCups: PortalCupId[];
  lastCompletedCupId: PortalCupId | null;
  observedSteamStairs: boolean;
  sugarCleaned: boolean;
  cellarKeyTurned: boolean;
  tastedBitterCoffee: boolean;
  heardDoorVoice: boolean;
  saltRingDrawn: boolean;
  rangNoBell: boolean;
  ropeCut: boolean;
  lanternLitOnStairs: boolean;
  tableReorganizedFreely: boolean;
}

export interface WorldState {
  perspective: PerspectiveId;
  nightStage: number;
  hasMetBode: boolean;
  jardineiraArrived: boolean;
  servedBodeCount: number;
  servedJardineiraCount: number;
  showedRamoToJardineira: boolean;
  limiarMirrorAwakened: boolean;
  limiarResonanceAngle: number; // 0..360 for cellar mirror
  cadeiraTurned: boolean;
  currentDrink: CoffeeDrink | null;
  savedDrinks: CoffeeDrink[];
  tableObjects: Record<TableObjectId, TableObjectState>;
  coffeeRings: CoffeeRingMark[];
  journalEntries: JournalEntry[];
  playerNotes: string;
  lastObservation: string;
  muted: boolean;
  largeText: boolean;
  /** Optional development/assistance companion panel (hidden by default in main play) */
  showCompanionAid: boolean;
  portal1: Portal1State;
  dramaturgia: DramaturgiaState;
}
