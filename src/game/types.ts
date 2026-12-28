export type GameScreenState = 'title' | 'prologue' | 'arrival' | 'playing' | 'interval' | 'paused';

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

export type SceneAudioCue =
  | ObjectMaterial
  | 'bell'
  | 'pour'
  | 'manifestation'
  | 'crack'
  | 'wood_creak'
  | 'chalk'
  | 'vinyl'
  | 'knife_sharpen'
  | 'door_latch'
  | 'door_scratch'
  | 'weary_voice'
  | 'voice_nao'
  | 'voice_chega'
  | 'voice_eu_avisei'
  | 'lock_key_engage'
  | 'lock_key_friction'
  | 'lock_cover_play'
  | 'lock_interference_hit'
  | 'lock_cover_slide'
  | 'lock_linkage_move'
  | 'lock_batente_stop'
  | 'lock_key_withdraw'
  | 'door_knock'
  | 'animal_drink';

export type TextSpeedMode = 'slow' | 'normal' | 'fast' | 'instant';

export type MusicalMood =
  | 'chegada'
  | 'convivencia'
  | 'investigacao'
  | 'manifestacao'
  | 'permanencia'
  | 'aproximacao_porao'
  | 'despedida';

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
  steamStrength: number; // 0.45 to 1.0
  resonanceTag: 'sombra' | 'vapor' | 'botanica' | 'estrela';
  description: string;
  createdAt: number;
  /** Artisanal vs. quick brew parameters affecting cup physics & sensory notes */
  prepMode: 'artesanal' | 'rapido';
  grindFineness: number; // 0..100
  pourRhythm: number; // 0..100
  aromaInfusion: boolean;
  initialFill: number; // 0.55..0.98
  initialHeat: number; // 0.7..0.98
  bodyNote: string;
  /** Optional real sugar scoops recorded by the material coffee workshop */
  sugarScoops?: number;
  /** Optional stirred state preserved when conserving and re-brewing recipes */
  stirred?: boolean;
  /** Optional vessel choice recorded by the material coffee workshop */
  vessel?: string;
  /** Origin of the beverage so narrative coffee served by Bode is never confused with an authorial workshop brew */
  origin?: 'workshop' | 'bancada' | 'narrative_bode';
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
  /** Optional sugar scoops dissolved in this cup (everyday preparation & Cup 008) */
  sugarScoops?: number;
  /** Whether the liquid was stirred since last pour or sugar scoop */
  stirred?: boolean;
  /** True while the cup is lifted during a continuous drag so only 1 resting-origin ring is recorded per lift */
  liftedInDrag?: boolean;
  /** True when the tabletop spoon currently holds a scoop of sugar ready to transfer to the cup */
  spoonHasSugar?: boolean;
  /** Explicit nature of the liquid currently held inside the copper/iron kettle */
  kettleContent?: KettleLiquidContent | null;
}

export type KettleLiquidContent =
  | { kind: 'water' }
  | { kind: 'narrative_bode'; drink?: CoffeeDrink }
  | { kind: 'authorial_coffee'; drink: CoffeeDrink };

export type KettleServicePhase = 'resting' | 'held' | 'pouring';

export interface KettleServiceState {
  phase: KettleServicePhase;
  /** Current logical coordinates of the kettle spout/body while held or pouring */
  x: number;
  y: number;
  /** True when kettle spout is positioned over the cup rim */
  overCup: boolean;
  /** Current tilt angle in degrees (0 = upright, ~36 = pouring) */
  tiltDeg: number;
  /** Material context established when the pour operation started */
  pourMode?: 'serve_brewed' | 'workshop_brew';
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
  directLight: Record<TableObjectId, number>;
  reflectedLight: Record<TableObjectId, number>;
  totalLight: Record<TableObjectId, number>;
  steamExposure: Record<TableObjectId, number>;
  mirrorLit: boolean;
  reflectedBeam: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    blockedByCloth: boolean;
  } | null;
  candleToMirrorBlocked: boolean;
  blockedFromCandle: Record<TableObjectId, boolean>;
  manifestations: Record<ManifestationId, ManifestationState>;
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

export type EpisodeOutcomeMode = 'realized' | 'observed' | 'reference_reading';

export type ParticipationContext =
  | 'campaign_realized'
  | 'contemplative_observed'
  | 'reference_reading'
  | 'isolated_revisit';

export type EpisodeImplementationStatus = 'playable' | 'reference_only';

export type SmallChairOrientation = 'wall' | 'side';

/** Manipulable apothecary jars on the Bancada for Xícara 003 */
export type JarId = 'cinza_umida' | 'raiz_fria' | 'medo_escuro' | 'cedro_antigo';

/** Persistent narrative objects with identity, provenance, material properties, and event history */
export type NarrativeObjectId =
  | 'xicara_primeira'
  | 'xicara_segunda'
  | 'xicara_rachada'
  | 'colher_prata'
  | 'pano_bordo'
  | 'frasco_medo'
  | 'chave_enferrujada'
  | 'tampa_preta'
  | 'guardanapo_pequeno'
  | 'cadeira_vazia'
  | 'cadeira_pequena'
  | 'espelho_latao'
  | 'planta_helena'
  | 'porta_porao'
  | 'porta_atras_cadeira';

export interface NarrativeObjectHistoryEntry {
  episodeId: EpisodeId;
  event: string;
  timestamp: number;
}

export interface NarrativeObjectState {
  id: NarrativeObjectId;
  name: string;
  origin: string;
  present: boolean;
  status: string;
  properties: string[];
  history: NarrativeObjectHistoryEntry[];
}

export interface SceneActionResult {
  world: WorldState;
  applied: boolean;
  reason?: string;
  sensory?: {
    audio?: SceneAudioCue;
    observation?: string;
    manifestationLabel?: string;
  };
}

export interface ContemplativeBeat {
  actor: 'O Bode' | 'O Gato Preto' | 'A Cafeteria' | 'Helena, a Jardineira';
  text: string;
  audio?: SceneAudioCue;
  /** Performs the real world/object state mutation when this contemplative beat occurs */
  apply?: (world: WorldState) => WorldState;
}

export interface SceneRuntimeState {
  episodeOutcomes: Partial<Record<EpisodeId, EpisodeOutcomeMode>>;
  /** Scene 001 — O Porão da Luz */
  arrivedFromRain: boolean;
  scene001FirstCoffeeServed: boolean;
  scene001SteamStairsObserved: boolean;
  cellarDoorDiscovered: boolean;
  /** Scene 002 — A Máscara da Luz */
  scene002GlareActive: boolean;
  scene002SpoonInspected: boolean;
  scene002GlareFiltered: boolean;
  scene002ReflectionsCompared: boolean;
  clothStained: boolean;
  /** Scene 003 — O Nome no Escuro */
  scene003OpenedJars: JarId[];
  scene003CrackTouched: boolean;
  scene003ChalkMedoVisible: boolean;
  scene003MedoNamed: boolean;
  /** Scene 004 — A Sombra no Outro */
  scene004CatArrived: boolean;
  scene004SecondCupInspected: boolean;
  scene004ReflectionPhase: number; // 0..3 (desprezado -> invejado -> traço próprio)
  scene004CupsCompared: boolean;
  /** Scene 005 — A Bondade como Máscara */
  scene005SugarSpilled: boolean;
  scene005NapkinTorn: boolean;
  scene005ChalkSimsErased: boolean;
  scene005SweetenerChoice: 'none' | 'pure' | 'sweetened';
  /** Scene 006 — A Sombra do Iluminado */
  scene006ContrastCupRotated: boolean;
  scene006MirrorSmudgeAligned: boolean;
  scene006CupHeldBothHands: boolean;
  scene006HairlineCrackHeard: boolean;
  scene006VinylScratchStopped: boolean;
  /** Scene 007 — A Porta do Porão */
  scene007BlackLidRemoved: boolean;
  scene007DarkSteamObserved: boolean;
  scene007RustyKeyTaken: boolean;
  scene007DoorApproached: boolean;
  scene007DoorOutcome: 'none' | 'turned_latch' | 'stepped_back';
  /** Scene 008 — O Café Amargo */
  scene008FirstSipOccurred: boolean;
  scene008SecondSipOccurred: boolean;
  scene008SugarArrived: boolean;
  scene008SweetenerChoice: 'none' | 'pure' | 'sweetened' | 'declined';
  /** Scene 009 — A Cadeira Vazia */
  scene009SilentPourDone: boolean;
  scene009ChairCreaked: boolean;
  scene009ThroneDistinguished: boolean;
  /** Scene 010 — A Voz Atrás da Porta */
  scene010DoorBehindChairNoticed: boolean;
  scene010VoiceEventsHeard: string[];
  scene010DoorCupReductionStage: number; // 0..2 idempotent authorial reduction
  scene010NapkinChoice: 'untouched' | 'read_only' | 'noted';
  /** Scene 014 — A Marca na Xícara */
  scene014MarkExamined: boolean;
  scene014FacingChoice: 'none' | 'mark_toward_self' | 'intact_toward_self';
  /** Entry baselines preventing spurious auto-completion from prior states */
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
  /** Episodes whose full contemplative beat sequence was genuinely presented end-to-end */
  contemplativeVerifiedEpisodes: EpisodeId[];
}

export interface DramaturgiaState {
  activeEpisodeId: EpisodeId;
  completedEpisodes: EpisodeId[];
  episodeVariations: Partial<Record<EpisodeId, string>>;
  /** Portal I lasting material states */
  medoLabeled: boolean;
  sugarSweetenedAfter: boolean;
  adultChairPlaced: boolean;
  /** Ruptura I — O Espelho do Porão (6 explicit persistent stages; never concludes prematurely on object click) */
  ruptura1Uncovered: boolean;
  ruptura1ChosenObject: string | null;
  ruptura1Stage?: 'covered' | 'uncovered' | 'object_approached' | 'manifested' | 'sealed' | 'concluded';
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
  /** Ruptura II — A Cafeteria Fora do Lugar (Cadeira Pequena turns sideways ONLY when enacted) */
  ruptura2Seated: boolean;
  /** Canonical single source of truth for Cadeira Pequena orientation ('wall' until Ruptura II, 'side' only after Ruptura II) */
  smallChairOrientation: SmallChairOrientation;
  /** Mirrored boolean kept strictly synchronized with smallChairOrientation === 'side' for backwards compatibility */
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

export type CameraFraming =
  | 'plano_amplo'
  | 'plano_encontro'
  | 'plano_aproximado'
  | 'plano_detalhe'
  | 'vista_superior';

export type BodePose =
  | 'repouso'
  | 'escuta'
  | 'olhar_xicara'
  | 'olhar_janela'
  | 'sorriso_discreto'
  | 'inclinacao_cabeca'
  | 'servir_cafe'
  | 'empurrar_xicara'
  | 'beber'
  | 'direcionar_porta'
  | 'manipular_objeto'
  | 'respiracao_pesada'
  | 'maos_juntas';

export type AcousticEnvironment = 'desert' | 'street' | 'interior' | 'table' | 'cellar' | 'home';

export type CoffeeOfferStatus = 'unoffered' | 'offered' | 'asked_about' | 'waiting' | 'served';

export type VisitPhase = 'active' | 'lingering' | 'departed';

export type VisitIntervalStage = 'farewell' | 'street' | 'home';

export type HomeReflectionMoment = 'mesa_luminaria' | 'janela_noite' | 'madrugada_mesa';

/** Personal preferences remembered across visits without confusing them with momentary states */
export interface PlayerPreferencesState {
  refusedFirstCoffeeInitially: boolean;
  coffeeHabit: 'indefinido' | 'aceita_logo' | 'espera_antes';
  preferredFraming: CameraFraming;
  freeCompositionCount: number;
}

/** Visit-level lifecycle strictly separating narrative conclusion, lingering, leaving, domestic recollection, and next morning */
export interface VisitLifecycleState {
  visitNumber: number;
  episodeId: EpisodeId;
  phase: VisitPhase;
  lingeredAfterConclusion: boolean;
  /** Available next episode after a voluntary departure — NEVER auto-started until player chooses to return */
  pendingNextEpisodeId: EpisodeId | null;
  /** Whether the brief farewell beat inside the café has been played before stepping out to the interval */
  farewellCompleted: boolean;
  /** Persistent stage during `phase === 'departed'`: farewell inside café -> rainy street passage -> domestic recollection at home */
  intervalStage?: VisitIntervalStage;
  /** Persistent nocturnal progression moment while at home during O Recolhimento */
  homeMoment?: HomeReflectionMoment;
}

export type Encounter001StepId =
  | 'mov1_rua'
  | 'mov2_limiar'
  | 'mov3_contato_preparo'
  | 'mov3_pergunta_diabo'
  | 'mov3_resposta_bode'
  | 'mov3_retruca_enigma'
  | 'mov3_pergunta_lugar'
  | 'mov4_oferta_cafe'
  | 'mov4_que_cafe'
  | 'mov4_aguardar_cafe'
  | 'mov4_mesa_servida'
  | 'mov5_pergunta_humana_1'
  | 'mov5_pergunta_humana_2'
  | 'mov6_raizes'
  | 'mov6_cao_trancado'
  | 'mov6_resistencia_sombra'
  | 'mov6_toque_xicara'
  | 'mov6_aceitar_pergunta'
  | 'mov6_aceitar_riso'
  | 'mov6_escutar_trono'
  | 'mov7_vapor_escada'
  | 'mov7_olhar_porta'
  | 'mov7_luz_desce'
  | 'mov8_empurra_xicara'
  | 'mov8_silencio_livre';

export interface Encounter001State {
  stepId: Encounter001StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  /** Non-intrusive idle behavior while inhabiting silence or resting at the table */
  bodeIdleBehavior: BodePose | null;
  /** True silence state: hides/softens dialogue into peaceful habitation without advancing the script */
  isDwellingInSilence: boolean;
  coffeeOfferStatus: CoffeeOfferStatus;
  earlySteamForeshadowed: boolean;
  devilQuestionAsked: boolean;
  coffeeServedInEncounter: boolean;
  cupTouched: boolean;
  sipsTaken: number;
  cupMovedInEncounter: boolean;
  /** Material porcelain coordinates at the start of the active drag gesture (cleared on settle/release) */
  cupGestureOrigin?: { x: number; y: number } | null;
  bodeRefillCount: number;
  pourEventCount: number;
  sipAnimationNonce: number;
  steamStaircaseActive: boolean;
  steamSource: 'none' | 'player_cup' | 'bode_cup';
  /** Etapa 2: separates narrative readiness from in-scene steam staircase manifestation */
  steamManifestationReady?: boolean;
  steamManifestationPhase?: 'idle' | 'ready' | 'hesitating' | 'formed';
  doorAttentionDirected: boolean;
  doorDiscovered: boolean;
  cupPushedCloser: boolean;
  conversationFinished: boolean;
  goleDeSilencioNote: string;
  /** Optional everyday café/object/host micro-conversations explored during the seated encounter */
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
}

export type Encounter002StepId =
  | 'm002_chegada'
  | 'm002_luz_excessiva'
  | 'm002_explorar_colher'
  | 'm002_filtrar_luz'
  | 'm002_pano_retirado'
  | 'm002_comparacao'
  | 'm002_silencio_livre';

export type ClothPosition002 = 'table' | 'lamp' | 'held';
export type AffectedLightSource002 = 'none' | 'overhead_lamp';
export type ReflectionSmileState002 = 'harsh_tense' | 'softened' | 'settled_true';

export interface Encounter002State {
  stepId: Encounter002StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  /** Live physical intensity of the white overhead lamp (1.0 = harsh white glare; 0.26 = cloth-filtered; 0.56 = post-flicker calm) */
  lampHarshness: number;
  /** Live physical position of the burgundy cloth (strictly separate from historical filtering) */
  clothPosition: ClothPosition002;
  /** Which light source the cloth is currently affecting (candle blocking NEVER sets overhead_lamp) */
  affectedLightSource: AffectedLightSource002;
  clothOnLamp: boolean;
  /** Historical memory: true once the cloth has filtered the white overhead lamp at least once */
  hadFilteredLamp: boolean;
  clothReturnedToTable: boolean;
  spoonObserved: boolean;
  spoonRotationCount: number;
  earlySpoonTouched: boolean;
  earlyClothTouched: boolean;
  coffeeReflectionObserved: boolean;
  bodeAdjustedCloth: boolean;
  lampFlickered: boolean;
  reflectionSmileState: ReflectionSmileState002;
  reflectionsCompared: boolean;
  coffeeServed: boolean;
  sipsTaken: number;
  sipAnimationNonce: number;
  pourEventCount: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
  /** Continuous cloth coverage over overhead white lamp (0 = on table, 1 = fully draping lamp) */
  clothCoverage?: number;
  /** Tracks which optical comparison phases the player has observed ('before' | 'during' | 'after') */
  observedOpticalPhases?: Array<'before' | 'during' | 'after'>;
  /** Direct Bode reply to the player's previous dialogue question, woven inline at the start of the next beat */
  contextualLeadLine?: string | null;
}

export type ChalkBoardStage003 = 'blank' | 'written' | 'erased' | 'reappeared';

export type Encounter003StepId =
  | 'm003_chegada'
  | 'm003_quadro_palavras'
  | 'm003_volta_sozinha'
  | 'm003_frascos_prateleira'
  | 'm003_medo_reaparece'
  | 'm003_resistencia_xicara'
  | 'm003_nome_dito'
  | 'm003_rotulo_medo'
  | 'm003_silencio_livre';

export interface Encounter003State {
  stepId: Encounter003StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  /** Persisted chalkboard visual/narrative stage so save/reload and reduced-motion stay 100% coherent */
  chalkBoardStage: ChalkBoardStage003;
  chalkWord: string;
  /** Canonical six words written on the chalkboard by Bode before erasing */
  chalkWordsWritten: string[];
  chalkWordsErased: boolean;
  chalkErasedWords: string[];
  medoReappeared: boolean;
  jarOfferedOnTable: boolean;
  earlyJarOpened: boolean;
  openedJars: JarId[];
  crackNoticedEarly: boolean;
  crackTouched: boolean;
  resistanceSpoken: boolean;
  /** Visual leak triggered strictly during protagonist's authorial resistance ("cansaço") when lost > 0 */
  cupLeaking: boolean;
  leakDropCreated: boolean;
  /** Exact normalized coffee volume (0..0.08) lost during the resistance leak; 0 for dry porcelain creak */
  leakAmountLost: number;
  /** True ONLY after protagonist explicitly speaks "Medo" before Bode writes the label */
  medoSpokenByProtagonist: boolean;
  cafeBreathed: boolean;
  labelWrittenByBode: boolean;
  playerParticipatedLabel: boolean;
  jarPlacedOnShelf: boolean;
  coffeeServed: boolean;
  sipsTaken: number;
  sipAnimationNonce: number;
  pourEventCount: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
  /** Direct tabletop jar rotation angle (deg) for tactile inspection in Cup 003 */
  jarAngle?: number;
  /** Separate independent observations of the three investigative elements (board, jar, cup) */
  boardObservedIndependently?: boolean;
  jarObservedIndependently?: boolean;
  cupObservedIndependently?: boolean;
  /** Direct Bode reply to the player's previous dialogue question, woven inline at the start of the next beat */
  contextualLeadLine?: string | null;
}

export type Encounter014StepId =
  | 'm014_chegada'
  | 'm014_examinar_porcelana'
  | 'm014_decisao_uso'
  | 'm014_gesto_beber'
  | 'm014_fechamento';

export type Encounter014Decision = 'none' | 'intact_rim' | 'mark_visible' | 'other_cup';

export interface Encounter014State {
  stepId: Encounter014StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  /** 0..359 deg — 0 = chip/stain facing front-right; 130..250 = smooth intact rim oriented toward player */
  cupAngle: number;
  markExamined: boolean;
  intactRimFound: boolean;
  rotationCount: number;
  orientationDecision: Encounter014Decision;
  sipTakenIn014: boolean;
  sipsTaken: number;
  sipAnimationNonce: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
}

export type Encounter011StepId =
  | 'm011_chegada_marcas'
  | 'm011_tigela_pano'
  | 'm011_aproximacao_espaco'
  | 'm011_animal_bebe'
  | 'm011_silencio_livre';

export type WoundedAnimalState011 =
  | 'hidden'
  | 'watching'
  | 'retreated'
  | 'sniffing'
  | 'drinking';

export interface Encounter011State {
  stepId: Encounter011StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  bowlPlacedNearDoor: boolean;
  clothPlacedBesideBowl: boolean;
  abruptApproachCount: number;
  gaveSpace: boolean;
  animalState: WoundedAnimalState011;
  /** True when the camera transitions down to the low door perspective */
  doorPerspectiveActive?: boolean;
  /** Water level in the shallow bowl (1.0 full -> 0.54 after autonomous drinking) */
  waterLevel?: number;
  /** Logical tabletop/floor coordinates (0..100) for bowl and cloth */
  bowlPos?: { x: number; y: number };
  clothPos?: { x: number; y: number };
  /** Separate physical surfaces so objects never float identically on both table and door floor */
  bowlSurface?: 'table' | 'floor';
  clothSurface?: 'table' | 'floor';
  bowlTablePos?: { x: number; y: number };
  clothTablePos?: { x: number; y: number };
  bowlFloorPos?: { x: number; y: number };
  clothFloorPos?: { x: number; y: number };
  /** Spatial proximity of the player relative to the low doorway */
  playerProximity?: 'near_door' | 'mid_room' | 'at_table';
  sipsTaken: number;
  sipAnimationNonce: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
}

export type Encounter012StepId =
  | 'm012_chegada_sal'
  | 'm012_tracar_limite'
  | 'm012_xicara_fronteira'
  | 'm012_chama_firme'
  | 'm012_silencio_livre';

export interface Encounter012State {
  stepId: Encounter012StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  /** Salt boundary is already present on arrival (4); optional reinforcement remains non-mandatory */
  saltSegmentsTraced: number;
  cupStoppedAtBoundary: boolean;
  flameStabilized: boolean;
  matchesLitByBode: boolean;
  voiceSpokeCalmly: boolean;
  /** Physical cup 2D tabletop coordinates relative to the salt line (0..100) & ripple nonce */
  cupPositionX?: number;
  cupPositionY?: number;
  cupOscillationNonce?: number;
  /** Optional free salt sprinkle count after manifestation (never mandatory) */
  optionalSaltSprinkles?: number;
  /** Progressive causal staging of the salt boundary: none -> resistance -> oscillation -> stabilized */
  boundaryStage?: 'none' | 'resistance' | 'oscillation' | 'stabilized';
  sipsTaken: number;
  sipAnimationNonce: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
}

export type Encounter013StepId =
  | 'm013_chegada_acucareiro'
  | 'm013_gesto_interrompido'
  | 'm013_silencio_sineta'
  | 'm013_hoje_nao'
  | 'm013_silencio_livre';

export type SugarAfterNoDecision013 = 'none' | 'set_down' | 'used_later';

export interface Encounter013State {
  stepId: Encounter013StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  sugarActionStarted: boolean;
  bellRung: boolean;
  napkinNoticed: boolean;
  sugarDecision: SugarAfterNoDecision013;
  voiceThanked: boolean;
  /** Spoon/sugar-bowl visual position frozen when brass bell interrupts */
  sugarSpoonLifted?: boolean;
  spoonPos?: { x: number; y: number };
  spoonHasSugar?: boolean;
  sugarInterruptedAtPos?: { x: number; y: number } | null;
  coffeeSweetenedLater?: boolean;
  bellRingNonce?: number;
  sipsTaken: number;
  sipAnimationNonce: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
}

export type Encounter015StepId =
  | 'm015_chegada_corda'
  | 'm015_tensao_corda'
  | 'm015_corte_limpo'
  | 'm015_xicara_livre'
  | 'm015_silencio_livre';

export interface Encounter015State {
  stepId: Encounter015StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  pullTestedAgainstCord: boolean;
  cordCut: boolean;
  cutBy: 'none' | 'player' | 'bode';
  cupMovedFreelyAfterCut: boolean;
  bodePutKnifeAway: boolean;
  /** Physical cup drag coordinates (0..100) constrained by cord length until cut */
  cupX?: number;
  cupY?: number;
  /** Reference cup coordinates recorded when the hemp cord is cut (Part III — Item 13) */
  cutOriginPos?: { x: number; y: number };
  /** Cumulative tabletop travel accumulated after cutting the cord */
  postCutTravel?: number;
  /** Clean knife position, rendered angle & Bode cleanup stage ('on_table' | 'cleaning' | 'put_away') */
  knifePos?: { x: number; y: number };
  knifeAngleDeg?: number;
  knifeAssistedCutting?: boolean;
  bodeKnifeStage?: 'on_table' | 'cleaning' | 'put_away';
  cordStretchIntensity?: number;
  sipsTaken: number;
  sipAnimationNonce: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
}

export type Encounter016StepId =
  | 'm016_chegada_lampiao'
  | 'm016_acender_lampiao'
  | 'm016_descer_degrau'
  | 'm016_prateleira_porao'
  | 'm016_silencio_livre';

export type CellarShelfItemId016 =
  | 'frasco_medo'
  | 'pano_manchado'
  | 'faca_limpa'
  | 'guardanapo_nao';

export type Encounter016DescentView = 'table' | 'door_threshold' | 'cellar_steps';

export interface Encounter016State {
  stepId: Encounter016StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  lanternLit: boolean;
  /** 0..100 normalized 2D coordinates across the cellar scene */
  lanternX: number;
  lanternY: number;
  /** Distinct spatial camera view for Cup 016 (table -> door threshold -> subterranean cellar steps) */
  descentView?: Encounter016DescentView;
  /** 0 = upstairs, 1 = first wet stone step, 2 = two steps down facing cellar shelf */
  stepsDescended?: 0 | 1 | 2;
  stepsIlluminated: boolean;
  shelfIlluminated: boolean;
  inspectedShelfItems: CellarShelfItemId016[];
  sipsTaken: number;
  sipAnimationNonce: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
}

export type Encounter017StepId =
  | 'm017_chegada_fileira'
  | 'm017_reorganizar_mesa'
  | 'm017_xicara_marcada'
  | 'm017_cadeiras_e_voz'
  | 'm017_silencio_livre';

export type Portal1ObjectId017 =
  | 'xicara_marcada'
  | 'faca_limpa'
  | 'guardanapo_nao'
  | 'tigela_agua'
  | 'lampiao'
  | 'sal';

export interface Encounter017State {
  stepId: Encounter017StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  /** Free tabletop coordinates (0..100) for accumulated Portal I objects — ZERO "correct" arrangement */
  objectPositions: Record<Portal1ObjectId017, { x: number; y: number }>;
  reorganizedCount: number;
  leftAsIsChosen: boolean;
  markedCupRotated: boolean;
  bodeShiftedAdultChair: boolean;
  /** One-shot flags ensuring Bode's visual table actions occur once and never replay on re-render */
  bodeCupRotated?: boolean;
  bodeKnifePushedAside?: boolean;
  bodeCupNudgedOutOfLine?: boolean;
  bodeLastAction?: 'none' | 'rotate_cup' | 'push_knife' | 'shift_chair' | 'nudge_cup';
  adultChairOffsetX?: number;
  smallChairNoticedImmobile: boolean;
  voiceHeardNotLocked: boolean;
  sipsTaken: number;
  sipAnimationNonce: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
}

export type Encounter004StepId =
  | 'm004_chegada'
  | 'm004_pires_gato'
  | 'm004_reflexo_desprezo'
  | 'm004_reflexo_inveja'
  | 'm004_reflexo_traco'
  | 'm004_comparacao'
  | 'm004_silencio_livre';

export type CatTrajectoryStage004 =
  | 'absent'
  | 'entering'
  | 'approaching_saucer'
  | 'sniffing_saucer'
  | 'leaving_saucer'
  | 'curled_under_table';

export interface Encounter004State {
  stepId: Encounter004StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  saucerDropsPoured: boolean;
  catState: CatTrajectoryStage004;
  /** Visual autonomous 5-stage feline trajectory (`entering -> approaching_saucer -> sniffing_saucer -> leaving_saucer -> curled_under_table`) */
  catTrajectoryPhase?: CatTrajectoryStage004;
  /** Independent logical tabletop coordinates for the second cup in Cup 004 */
  secondCupPos?: { x: number; y: number } | null;
  /** 0 = calm dark surface, 1 = despised face, 2 = envied face, 3 = protagonist's own trace */
  reflectionPhase: number;
  cupsCompared: boolean;
  chairCreaked: boolean;
  sipsTaken: number;
  sipAnimationNonce: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
  contextualLeadLine?: string | null;
}

export type Encounter005StepId =
  | 'm005_chegada'
  | 'm005_mancha_guardanapo'
  | 'm005_quadro_sim'
  | 'm005_apagar_quadro'
  | 'm005_acucareiro_volta'
  | 'm005_silencio_livre';

export interface Encounter005State {
  stepId: Encounter005StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  sugarMessState: 'spilled' | 'spread_sticky';
  napkinState: 'intact' | 'torn_sticky';
  /** Exact 2-line chalkboard progression: 'full_inscription' -> 'minor_erased' -> 'erased' */
  chalkStage: 'full_inscription' | 'minor_erased' | 'erased';
  sugarBowlPosition: 'withdrawn' | 'returned';
  sweetenerChoice: 'none' | 'pure' | 'sweetened';
  smallNapkinNoticed: boolean;
  sipsTaken: number;
  sipAnimationNonce: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
  /** Continuous sugar-napkin wiping progress (0..1) before tearing on the sticky stain */
  sugarWipeProgress?: number;
  /** Independent logical tabletop coordinates of the paper napkin in Cup 005 */
  napkinPos?: { x: number; y: number } | null;
  /** Last napkin position that scored wiping progress so slow continuous drags accumulate without letting jitter score */
  napkinLastScoredPos?: { x: number; y: number } | null;
  /** Per-region erasure mask (6 segments) for the minor line "DIZER NÃO" in Cup 005 */
  chalkMaskMinor?: boolean[];
  /** Per-region erasure mask (6 segments) for the main line "AQUI DIZEMOS SIM" in Cup 005 */
  chalkMaskMain?: boolean[];
  contextualLeadLine?: string | null;
}

export type Encounter006StepId =
  | 'm006_chegada'
  | 'm006_porcelana_espelho'
  | 'm006_rosto_mandibula'
  | 'm006_estalo_silencio'
  | 'm006_calor_lareira'
  | 'm006_silencio_livre';

export interface Encounter006State {
  stepId: Encounter006StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  cupInspected: boolean;
  cupAngle: number;
  mirrorInspected: boolean;
  mirrorAngle: number;
  mirrorExpression: 'serene_tense_jaw' | 'softened_honest';
  vinylScratchActive: boolean;
  cupHeldBothHands: boolean;
  hairlineCrackHeard: boolean;
  warmthPerceived: boolean;
  sipsTaken: number;
  sipAnimationNonce: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
  /** Complementary porcelain perspectives genuinely observed by rotating the cup in 006 */
  observedCupPerspectives?: Array<'exterior_white' | 'rim_contrast' | 'interior_dark'>;
  /** True once the mirror angle actually revealed the tense jaw beneath the serene forehead */
  mirrorJawObserved?: boolean;
  /** Articulated brass tabletop mirror horizontal base swivel in [-45, +45] deg (initial -24) */
  mirrorYawDeg?: number;
  /** Articulated brass tabletop mirror vertical frame tilt around side pivots in [-25, +25] deg (initial +16) */
  mirrorPitchDeg?: number;
  /** Live 1920×1080 tabletop center coordinates of Cup 006's porcelain teacup (Item 13) */
  cupPos?: { x: number; y: number };
  /** Horizontal azimuthal lean of Cup 006's opening normal in [-180, 180] deg (default +28° toward mirror) */
  cupYawDeg?: number;
  contextualLeadLine?: string | null;
}

export type Encounter007StepId =
  | 'm007_chegada_faca'
  | 'm007_tampa_preta'
  | 'm007_chave_enferrujada'
  | 'm007_limiar_porta'
  | 'm007_decisao_limiar'
  | 'm007_silencio_livre';

export interface Encounter007State {
  stepId: Encounter007StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  spatialZone: 'table' | 'cellar_threshold';
  knifeSharpeningActive: boolean;
  blackLidOnCup: boolean;
  /** Independent logical tabletop coordinates once the black porcelain lid is removed from the cup (§6 & §9) */
  blackLidPos?: { x: number; y: number } | null;
  darkSteamObserved: boolean;
  keyPresented: boolean;
  keyTouched: boolean;
  doorRecognized: boolean;
  handleMoved: boolean;
  latchTested: boolean;
  keyUsed: boolean;
  outcome: 'none' | 'approached_latch' | 'stepped_back';
  sipsTaken: number;
  sipAnimationNonce: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
  /** Three-stage connected spatial framing from table -> hall_mid -> cellar_threshold */
  spatialStage?: 'table' | 'hall_mid' | 'cellar_threshold';
  /** Target spatial zone when an autonomous 3-stage walk is in transit through hall_mid */
  spatialWalkTarget?: 'table' | 'cellar_threshold' | null;
  /** Current physical state of Cup 007's observation instrument (resets cleanly to rest when leaving door) */
  lockKeyEngaged?: boolean;
  /** Key rotation inside the containment disk in [0, 65] degrees */
  lockKeyAngleDeg?: number;
  /** Current effective horizontal slide of the sliding inspection cover in [0, 133] units (never blocked intent) */
  lockCoverSlidePx?: number;
  /** Legacy normalized slide alias kept synced in [0, 1] for backward save compatibility */
  lockLeverIntent?: number;
  /** Lived experience records (monotonic — preserved faithfully even if the player later steps back to the table) */
  lockInstrumentUsed?: boolean;
  lockResistanceFelt?: boolean;
  lockInteriorObserved?: boolean;
  lockStopObserved?: boolean;
  contextualLeadLine?: string | null;
}

export type Encounter008StepId =
  | 'm008_chegada_sem_acucar'
  | 'm008_primeiro_gole'
  | 'm008_conversa_amargo'
  | 'm008_segundo_gole'
  | 'm008_acucareiro_chega'
  | 'm008_silencio_livre';

export interface Encounter008State {
  stepId: Encounter008StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  /** Distinguishes authorial sip stages while allowing observant players never to be forced to drink */
  protagonistSipStage: 'none' | 'first_sip' | 'second_sip';
  observedWithoutDrinking: boolean;
  sugarBowlArrived: boolean;
  sweetenerChoice: 'none' | 'pure' | 'sweetened' | 'declined';
  sipsTaken: number;
  sipAnimationNonce: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
  /** Real sugar scoops transferred by spoon once sugar bowl arrives in Cup 008 */
  sugarScoopsAdded?: number;
  /** Count of gentle coffee stirs performed with the spoon in Cup 008 */
  stirCount?: number;
  contextualLeadLine?: string | null;
}

export type Encounter009StepId =
  | 'm009_chegada_cadeira_lado'
  | 'm009_bule_ferro_silencioso'
  | 'm009_silencio_rangido'
  | 'm009_trono_cadeira'
  | 'm009_silencio_livre';

export interface Encounter009State {
  stepId: Encounter009StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  /** Always the adult empty chair beside the protagonist — NEVER Cadeira Pequena */
  chairPlacement: 'beside_protagonist';
  ironKettleUsed: boolean;
  secondCupServed: boolean;
  silentPourOccurred: boolean;
  chairCreaked: boolean;
  secondCupUntouched: boolean;
  throneDistinguished: boolean;
  sipsTaken: number;
  sipAnimationNonce: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
  contextualLeadLine?: string | null;
}

export type Encounter010VoiceEventId = 'scratch' | 'nao' | 'chega' | 'eu_avisei' | 'final_knock';

export type Encounter010StepId =
  | 'm010_chegada_porta_atras'
  | 'm010_arranhao'
  | 'm010_nao'
  | 'm010_chega'
  | 'm010_eu_avisei'
  | 'm010_ultima_batida'
  | 'm010_guardanapo_escuta'
  | 'm010_silencio_livre';

export interface Encounter010State {
  stepId: Encounter010StepId;
  framing: CameraFraming;
  bodePose: BodePose;
  bodeIdleBehavior: BodePose | null;
  isDwellingInSilence: boolean;
  spatialZone: 'table' | 'behind_chair_door';
  doorBehindChairPresent: boolean;
  doorCupServed: boolean;
  /** Dedicated authorial cup fill in front of the low door behind the chair (0..1); NEVER leaks physically */
  doorCupFill: number;
  /** Idempotent stage guard (0 -> 1 -> 2) ensuring save/reload NEVER duplicates liquid reduction */
  doorCupReductionStage: number;
  heardEvents: Encounter010VoiceEventId[];
  lastHeardCaption: string | null;
  painDistinguishedFromObedience: boolean;
  napkinOption: 'untouched' | 'read_only' | 'noted';
  napkinStartedPhrase: string;
  sipsTaken: number;
  sipAnimationNonce: number;
  conversationFinished: boolean;
  exploredEverydayTopics: string[];
  activeEverydayReply: string | null;
  contextualLeadLine?: string | null;
  /** True while the player is actively listening at the low door so off-stage events unfold organically */
  listeningSessionActive?: boolean;
}

/**
 * Compact, non-recursive historical entry snapshot captured when a campaign genuinely enters
 * an episode for the first time (§15). Enables historically faithful isolated revisits without
 * storing recursive copies of the save file.
 */
export interface VisitEntrySnapshot {
  episodeId: EpisodeId;
  visitNumber: number;
  hasMetBode: boolean;
  jardineiraArrived: boolean;
  preferences: PlayerPreferencesState;
  narrativeObjects: Record<NarrativeObjectId, NarrativeObjectState>;
  tableObjects: Record<TableObjectId, TableObjectState>;
  coffeeRings: CoffeeRingMark[];
  portal1: Portal1State;
  completedEpisodes: EpisodeId[];
  episodeVariations: Partial<Record<EpisodeId, string>>;
  episodeOutcomes: Partial<Record<EpisodeId, EpisodeOutcomeMode>>;
  contemplativeVerifiedEpisodes: EpisodeId[];
  medoLabeled: boolean;
  sugarSweetenedAfter: boolean;
  adultChairPlaced: boolean;
  smallChairOrientation: SmallChairOrientation;
  arrivedFromRain: boolean;
  scene001FirstCoffeeServed: boolean;
  scene001SteamStairsObserved: boolean;
  cellarDoorDiscovered: boolean;
  clothStained: boolean;
  scene004CatArrived: boolean;
  scene005NapkinTorn: boolean;
  scene005SweetenerChoice: 'none' | 'pure' | 'sweetened';
  scene006HairlineCrackHeard: boolean;
  scene007DoorOutcome: 'none' | 'turned_latch' | 'stepped_back';
  scene008SugarArrived: boolean;
  scene008SweetenerChoice: 'none' | 'pure' | 'sweetened' | 'declined';
  scene009SilentPourDone: boolean;
  scene010DoorCupReductionStage: number;
}

export type UltimoGoleEpisodeId =
  | '001'
  | '002'
  | '003'
  | '004'
  | '005'
  | '006'
  | '007'
  | '008'
  | '009'
  | '010';

export type StorageLocationId =
  | 'mesa'
  | 'caderno'
  | 'prateleira'
  | 'gaveta'
  | 'mesa_lateral'
  | 'porta'
  | 'envelope';

export type WaxSealColor = 'bordo' | 'ocre' | 'cinza';

export type PersonalDraftLifecycle =
  | 'rascunho'
  | 'conservada'
  | 'alteracao_nao_gravada'
  | 'excluida';

export interface PersonalDraftPayloadMap {
  '001'?: { prompt001A: string; prompt001B: string; body001: string };
  '002'?: { paper002: PaperSheetState };
  '003'?: { jarLabel003: string; jarNote003: string; jarLoc003: StorageLocationId };
  '004'?: { paper004: PaperSheetState };
  '005'?: { simNao005: SimNaoCardComposition };
  '006'?: { fire006: FireVesselComposition };
  '007'?: { paper007: PaperSheetState; letterLoc007: StorageLocationId };
  '008'?: {
    coffeeName008: string;
    coffeeRoast008: string;
    coffeeTemp008: 'Quente' | 'Morno';
    coffeeSugar008: number;
    coffeeStirred008: boolean;
    coffeeNote008: string;
    coffeeFill008?: number;
    coffeeGrind008?: number;
    coffeeAroma008?: string;
  };
  '009'?: { chair009: ChairPlacement009 };
  '010'?: { paper010: PaperSheetState; doorLoc010: StorageLocationId };
}

export interface PersonalDraftRecord<K extends UltimoGoleEpisodeId = UltimoGoleEpisodeId> {
  episodeId: K;
  status: PersonalDraftLifecycle;
  data: PersonalDraftPayloadMap[K];
  updatedAt: string;
}

export interface SpatialPosition2D {
  /** Normalized horizontal coordinate (0..1) on the surface */
  x: number;
  /** Normalized vertical coordinate (0..1) on the surface */
  y: number;
}

export interface CreativeMicroPiece {
  id: string;
  kind: 'aroma' | 'luz_sombra' | 'esboco' | 'palavras' | 'arranjo_mesa';
  title: string;
  summary: string;
  location: StorageLocationId;
  spatialPos?: SpatialPosition2D;
  notes?: string;
  strokes?: InkStroke[];
  params?: Record<string, string | number | boolean>;
  createdAt: string;
  updatedAt: string;
}

export interface CorrespondenceItem {
  id: string;
  author: 'jogador' | 'bode';
  originEpisodeId?: EpisodeId;
  title: string;
  location: StorageLocationId;
  spatialPos?: SpatialPosition2D;
  paper: PaperSheetState;
  sealed: boolean;
  sealBroken: boolean;
  delivered: boolean;
  openedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InkPoint {
  x: number;
  y: number;
}

export interface InkStroke {
  id: string;
  color: string;
  width: number;
  points: InkPoint[];
}

export interface PaperSheetState {
  frontTitle: string;
  frontPromptValues: string[];
  frontBody: string;
  backPromptValues: string[];
  backBody: string;
  activeSide: 'front' | 'back';
  strokes: InkStroke[];
  foldLevel: 0 | 1 | 2;
  torn: boolean;
  keptHalf: 'both' | 'side_a' | 'side_b';
  inEnvelope: boolean;
  sealed: boolean;
  sealBroken?: boolean;
  waxColor: WaxSealColor;
}

export interface PersonalJarCreation {
  id: string;
  episodeId: '003';
  label: string;
  note: string;
  location: StorageLocationId;
  spatialPos?: SpatialPosition2D;
  createdAt: string;
  updatedAt: string;
}

export interface SimNaoCardComposition {
  simPos: { x: number; y: number };
  naoPos: { x: number; y: number };
  topCard: 'sim' | 'nao';
  phrase: string;
}

export type FireVesselKind = 'aberto' | 'lanterna' | 'tigela_barro' | 'redoma_vidro';

export interface FireVesselComposition {
  vessel: FireVesselKind;
  phrase: string;
  strokes: InkStroke[];
}

export type ChairPlacementKind009 = 'junto_mesa' | 'inclinada_janela' | 'afastada';

export interface ChairPlacement009 {
  position: ChairPlacementKind009;
  secondCupBeforeChair: boolean;
  dwelledInSilence: boolean;
}

export interface PersonalWritingPage {
  id: string;
  title: string;
  episodeId?: UltimoGoleEpisodeId;
  promptLabels?: string[];
  promptValues?: string[];
  body: string;
  strokes?: InkStroke[];
  order: number;
  createdAt: string;
  updatedAt: string;
}

export type PersonalVestigeKind =
  | 'mascara_002'
  | 'frasco_003'
  | 'papel_dobrado_004'
  | 'cartoes_005'
  | 'fogo_006'
  | 'carta_lacrada_007'
  | 'cafe_escolhido_008'
  | 'lugar_009'
  | 'papel_porta_010'
  | 'folha_livre';

export interface PersonalVestigeArtifact {
  id: string;
  kind: PersonalVestigeKind;
  episodeId?: UltimoGoleEpisodeId;
  title: string;
  summary: string;
  location: StorageLocationId;
  spatialPos?: SpatialPosition2D;
  paper?: PaperSheetState;
  jarLabel?: string;
  simNao?: SimNaoCardComposition;
  fire?: FireVesselComposition;
  chair009?: ChairPlacement009;
  drinkId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CorrespondenceDraftState {
  title: string;
  body: string;
  location: StorageLocationId;
  waxColor: WaxSealColor;
  sealed: boolean;
  foldLevel: 0 | 1 | 2;
  inEnvelope: boolean;
  updatedAt: string;
}

export interface TabletopOpticalControlState {
  overheadOn: boolean;
  clothOcclusion: number; // 0..1
}

export interface TabletopGroundBatchState {
  grain: CoffeeGrainId;
  grindFineness: number; // 20..90
  grams: number;
}

export interface TabletopActiveBrewState {
  brewId: string;
  drinkId: string;
  doseConsumed: boolean;
  grain: CoffeeGrainId;
  grindFineness: number; // 20..90
  aroma: CoffeeAromaId;
  aromaInfusion: boolean;
  vessel: 'porcelana_branca' | 'porcelana_trincada' | 'vidro_espesso' | 'barro_escuro';
}

export interface TabletopWorkshopDraftState {
  grain: CoffeeGrainId;
  grindFineness: number; // 20..90
  grindTurns: number;
  /** Amount of freshly ground coffee ready for the next brew (grams) */
  groundCoffeeGrams?: number;
  /** Explicit grain, fineness, and mass of the ground coffee currently resting in the funnel */
  groundBatch?: TabletopGroundBatchState | null;
  /** Active brew session so progressive small pours consume the 8 g dose once */
  activeBrew?: TabletopActiveBrewState | null;
  aroma: CoffeeAromaId;
  aromaInfusion: boolean;
  vessel: 'porcelana_branca' | 'porcelana_trincada' | 'vidro_espesso' | 'barro_escuro';
  recipeName: string;
  tastingNote: string;
  lastGestureNote: string;
}

export type BodeCoffeeServicePhase = 'delivering' | 'drinking' | 'returning';

export interface BodeCoffeeServiceState {
  active: boolean;
  phase: BodeCoffeeServicePhase;
  reaction: string;
  sipConsumed: boolean;
  originCupPos: { x: number; y: number };
  servingCupPos: { x: number; y: number };
  drinkSnapshot: CoffeeDrink;
}

export interface PersonalNotebookState {
  writings: PersonalWritingPage[];
  vestiges: PersonalVestigeArtifact[];
  savedSilenceCards: UltimoGoleEpisodeId[];
  personalJar003: PersonalJarCreation | null;
  sealedLetter007: PersonalVestigeArtifact | null;
  doorPaper010: PersonalVestigeArtifact | null;
  completedClosings: UltimoGoleEpisodeId[];
  openedSealedLetterAtLimiar: boolean;
  /** Prevents legacy encounter001.goleDeSilencioNote from resurrecting a deleted Cup 001 page (§3) */
  legacy001NoteMigrated?: boolean;
  /** Explicit tombstones for permanently deleted personal writing pages (§3) */
  deletedWritingIds?: string[];
  /** Per-slot persisted personal drafts with explicit lifecycle state (§2) */
  draftsByEpisode?: Partial<Record<UltimoGoleEpisodeId, PersonalDraftRecord>>;
  /** Persisted in-progress correspondence draft inside the personal drawer so closing never drops text */
  correspondenceDraft?: CorrespondenceDraftState | null;
  /** Unified silent correspondence records (player + future authorial Bode letters) (§10) */
  correspondence?: CorrespondenceItem[];
  /** Optional non-introspective creative studio pieces (aroma, light/shadow, sketches, words) (§11) */
  creativePieces?: CreativeMicroPiece[];
  /** Completed readings in A Anatomia do Invisível (§14) */
  anatomiaReadIds?: string[];
  /** Saved scroll ratio (0..1) per unveiling ID so O Exílio resumes at the exact passage (Item 27) */
  anatomiaReadingPositions?: Record<string, number>;
  /** Saved block-anchored reading position per unveiling ID so font/spacing/resize changes preserve the exact paragraph (Item 30) */
  anatomiaReadingAnchors?: Record<string, AnatomiaReadingAnchor>;
  /** Reader typography scale preference for A Anatomia do Invisível (Item 27) */
  readerFontScale?: 'normal' | 'comfortable' | 'large';
  /** Reader line spacing preference for A Anatomia do Invisível (Item 27) */
  readerLineSpacing?: 'normal' | 'relaxed';
}

export interface AnatomiaReadingAnchor {
  /** Index of the topmost visible block inside manuscriptBlocks */
  blockIndex: number;
  /** Fractional offset (0..1) scrolled within that active block */
  offsetRatio: number;
  /** Legacy/fallback overall scroll ratio (0..1) */
  scrollRatio: number;
}

export interface CampaignSaveMetadata {
  /** Persistent unique identifier for a single campaign across its lifecycle */
  campaignId: string;
  /** Strictly monotonic integer revision incremented on every verified save */
  revision: number;
  /** Slot ID ('slot_1'..'slot_6') where this campaign record was written */
  slotId?: string;
  /** ISO timestamp of the last verified write */
  savedAt?: string;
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
  limiarResonanceAngle: number;
  cadeiraTurned: boolean;
  currentDrink: CoffeeDrink | null;
  savedDrinks: CoffeeDrink[];
  tableObjects: Record<TableObjectId, TableObjectState>;
  coffeeRings: CoffeeRingMark[];
  journalEntries: JournalEntry[];
  narrativeObjects: Record<NarrativeObjectId, NarrativeObjectState>;
  playerNotes: string;
  lastObservation: string;
  muted: boolean;
  ambienceVolume: number;
  musicVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  textSfxVolume: number;
  textSfxMuted: boolean;
  textSpeed: TextSpeedMode;
  textAnimationEnabled: boolean;
  autoAdvanceDialogue?: boolean;
  largeText: boolean;
  reducedMotion: boolean;
  showCompanionAid: boolean;
  prologueSeen: boolean;
  prologueSkipped: boolean;
  visit: VisitLifecycleState;
  /** Non-recursive historical entry snapshots per episode entered in this campaign (§15) */
  visitEntrySnapshots: Partial<Record<EpisodeId, VisitEntrySnapshot>>;
  preferences: PlayerPreferencesState;
  portal1: Portal1State;
  dramaturgia: DramaturgiaState;
  encounter001: Encounter001State;
  encounter002: Encounter002State;
  encounter003: Encounter003State;
  encounter004: Encounter004State;
  encounter005: Encounter005State;
  encounter006: Encounter006State;
  encounter007: Encounter007State;
  encounter008: Encounter008State;
  encounter009: Encounter009State;
  encounter010: Encounter010State;
  encounter011: Encounter011State;
  encounter012: Encounter012State;
  encounter013: Encounter013State;
  encounter014: Encounter014State;
  encounter015: Encounter015State;
  encounter016: Encounter016State;
  encounter017: Encounter017State;
  /** Optional everyday free kettle pour session state (§11) */
  kettleService?: KettleServiceState;
  /** Shared overhead light & burgundy cloth occlusion synced between live tabletop and Caderno optical study */
  opticalControls?: TabletopOpticalControlState;
  /** Live tabletop artisanal coffee workshop state directly tied to physical gestures (ingredients for next brew) */
  coffeeWorkshopTable?: TabletopWorkshopDraftState;
  /** Shared 3-phase Bode coffee service state (delivering -> drinking -> returning) */
  bodeCoffeeService?: BodeCoffeeServiceState | null;
  /** Personal private notebook, paper compositions, silence cards & persistent creations */
  personalNotebook: PersonalNotebookState;
  /** Persistent campaign identity & revision metadata protecting against stale cross-tab overwrites (V44) */
  saveMeta?: CampaignSaveMetadata;
}
