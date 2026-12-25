import {
  enterEpisode,
  getEpisode,
  getEpisodeImplementationStatus,
  getNextEpisodeId,
  hasEpisodeLegitimateClosure,
  NigredoRuptureId,
} from './dramaturgia';
import { resetEncounter001ForSandbox } from './encounter001';
import { createInitialNarrativeObjects, updateNarrativeObject } from './narrativeObjects';
import { cancelBodeCoffeeService } from './coffeeWorkshop';
import { prepareMorningVisitState, canEnterRuptura1Chamber } from './scenes';
import { getPersistedChair009Position } from './materialObjects';
import { createInitialWorldState } from './storage';
import {
  BodePose,
  CameraFraming,
  ChairPlacementKind009,
  EpisodeId,
  EpisodeOutcomeMode,
  HomeReflectionMoment,
  NarrativeObjectId,
  NarrativeObjectState,
  PortalCupId,
  VisitEntrySnapshot,
  VisitIntervalStage,
  VisitLifecycleState,
  WorldState,
} from './types';

export type EpisodeStagingRegime = 'xicara_cotidiana' | 'ruptura_transformacao';

export interface EpisodeStagingProfile {
  episodeId: EpisodeId | NigredoRuptureId;
  regime: EpisodeStagingRegime;
  requiresVisitDepartureCycle: boolean;
  allowsCustomFraming: boolean;
  allowsEnvironmentProtagonism: boolean;
  allowsAbsentBode: boolean;
  allowsRepurposedObjects: boolean;
  allowsUnconventionalEnding: boolean;
  isCampaignFinale: boolean;
}

const ALL_NIGREDO_RUPTURES: readonly NigredoRuptureId[] = [
  'ruptura_1',
  'ruptura_2',
  'ruptura_3',
  'ruptura_4',
  'ruptura_5',
];

export type ConsolidatedMorningId =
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

export const CONSOLIDATED_MORNING_SEQUENCE: readonly ConsolidatedMorningId[] = [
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
] as const;

export function isConsolidatedMorningId(
  id: EpisodeId | NigredoRuptureId
): id is ConsolidatedMorningId {
  return (CONSOLIDATED_MORNING_SEQUENCE as readonly string[]).includes(id);
}

export function requiresVisitDepartureCycle(episodeId: EpisodeId | NigredoRuptureId): boolean {
  return getEpisodeStagingProfile(episodeId).requiresVisitDepartureCycle;
}

/**
 * Structural distinction between everyday hospitality visits (xícaras) and
 * transformative threshold scenes (all 5 Nigredo rupturas). Never forces the
 * arrival -> shared table -> conversation -> farewell loop onto ruptures, and
 * supports alternate framing, environment protagonism, absent Bode, repurposed
 * objects, and unconventional endings (with Ruptura V as Nigredo's campaign finale).
 */
export function getEpisodeStagingProfile(
  episodeId: EpisodeId | NigredoRuptureId
): EpisodeStagingProfile {
  if (ALL_NIGREDO_RUPTURES.includes(episodeId as NigredoRuptureId)) {
    return {
      episodeId,
      regime: 'ruptura_transformacao',
      requiresVisitDepartureCycle: false,
      allowsCustomFraming: true,
      allowsEnvironmentProtagonism: true,
      allowsAbsentBode: true,
      allowsRepurposedObjects: true,
      allowsUnconventionalEnding: true,
      isCampaignFinale: episodeId === 'ruptura_5',
    };
  }
  return {
    episodeId,
    regime: 'xicara_cotidiana',
    requiresVisitDepartureCycle: isConsolidatedMorningId(episodeId),
    allowsCustomFraming: true,
    allowsEnvironmentProtagonism: false,
    allowsAbsentBode: false,
    allowsRepurposedObjects: true,
    allowsUnconventionalEnding: false,
    isCampaignFinale: false,
  };
}

export interface IsolatedRevisitSession {
  campaignBackup: WorldState;
  revisitWorld: WorldState;
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function filterRecordByAllowedEpisodes<T>(
  record: Partial<Record<EpisodeId, T>>,
  allowed: readonly EpisodeId[]
): Partial<Record<EpisodeId, T>> {
  const next: Partial<Record<EpisodeId, T>> = {};
  for (const epId of allowed) {
    if (record[epId] !== undefined) {
      next[epId] = record[epId];
    }
  }
  return next;
}

function preservePriorHistoryOnly(
  source: Record<NarrativeObjectId, NarrativeObjectState>,
  fresh: Record<NarrativeObjectId, NarrativeObjectState>,
  allowedEpisodes: readonly EpisodeId[],
  keepIds: readonly NarrativeObjectId[]
): Record<NarrativeObjectId, NarrativeObjectState> {
  const next: Record<NarrativeObjectId, NarrativeObjectState> = { ...fresh };
  for (const objId of keepIds) {
    const priorHistory = (source[objId]?.history ?? []).filter((h) =>
      allowedEpisodes.includes(h.episodeId)
    );
    if (priorHistory.length > 0) {
      next[objId] = {
        ...next[objId],
        history: priorHistory,
      };
    }
  }
  return next;
}

/**
 * §4 fix: determines whether the first cup of coffee was actually served during 001,
 * even when the player initially refused (`refusedFirstCoffeeInitially === true`) and later accepted.
 * NEVER treats `refusedFirstCoffeeInitially` alone as proof that coffee was never served.
 */
export function wasFirstCoffeeEventuallyServed(campaignWorking: WorldState): boolean {
  const rt = campaignWorking.dramaturgia.sceneRuntime;
  if (rt.scene001FirstCoffeeServed) return true;
  if (campaignWorking.encounter001.coffeeServedInEncounter) return true;
  const xicara = campaignWorking.narrativeObjects.xicara_primeira;
  const props = xicara?.properties ?? [];
  if (props.includes('servida_pelo_bode') || props.includes('cafe_escuro')) {
    return true;
  }
  if (
    (xicara?.history ?? []).some(
      (h) => h.episodeId === '001' && /servid|aceit|mesa/i.test(h.event)
    )
  ) {
    return true;
  }
  return !campaignWorking.preferences.refusedFirstCoffeeInitially;
}

/**
 * Captures a compact, strictly non-recursive historical entry snapshot (§15)
 * at the moment a campaign enters a morning episode.
 */
export function captureVisitEntrySnapshot(
  world: WorldState,
  episodeId: EpisodeId
): VisitEntrySnapshot {
  const rt = world.dramaturgia.sceneRuntime;
  return deepClone({
    episodeId,
    visitNumber: world.visit.visitNumber,
    hasMetBode: world.hasMetBode,
    jardineiraArrived: world.jardineiraArrived,
    preferences: world.preferences,
    narrativeObjects: world.narrativeObjects,
    tableObjects: world.tableObjects,
    coffeeRings: world.coffeeRings,
    portal1: world.portal1,
    completedEpisodes: world.dramaturgia.completedEpisodes.filter((id) => id !== episodeId),
    episodeVariations: world.dramaturgia.episodeVariations,
    episodeOutcomes: rt.episodeOutcomes,
    contemplativeVerifiedEpisodes: rt.contemplativeVerifiedEpisodes.filter((id) => id !== episodeId),
    medoLabeled: world.dramaturgia.medoLabeled,
    sugarSweetenedAfter: world.dramaturgia.sugarSweetenedAfter,
    adultChairPlaced: world.dramaturgia.adultChairPlaced,
    smallChairOrientation: world.dramaturgia.smallChairOrientation,
    arrivedFromRain: rt.arrivedFromRain,
    scene001FirstCoffeeServed: wasFirstCoffeeEventuallyServed(world),
    scene001SteamStairsObserved: rt.scene001SteamStairsObserved,
    cellarDoorDiscovered: rt.cellarDoorDiscovered,
    clothStained: rt.clothStained,
    scene004CatArrived: rt.scene004CatArrived,
    scene005NapkinTorn: rt.scene005NapkinTorn,
    scene005SweetenerChoice: rt.scene005SweetenerChoice,
    scene006HairlineCrackHeard: rt.scene006HairlineCrackHeard,
    scene007DoorOutcome: rt.scene007DoorOutcome,
    scene008SugarArrived: rt.scene008SugarArrived,
    scene008SweetenerChoice: rt.scene008SweetenerChoice,
    scene009SilentPourDone: rt.scene009SilentPourDone,
    scene010DoorCupReductionStage: rt.scene010DoorCupReductionStage,
  });
}

function buildRevisitFromEntrySnapshot(
  campaignWorking: WorldState,
  snapshot: VisitEntrySnapshot,
  targetEpisodeId: ConsolidatedMorningId
): WorldState {
  const fresh = createInitialWorldState();
  const targetIdx = CONSOLIDATED_MORNING_SEQUENCE.indexOf(targetEpisodeId);
  const priorEpisodes = CONSOLIDATED_MORNING_SEQUENCE.slice(0, Math.max(0, targetIdx));
  const snap = deepClone(snapshot);

  const filteredCompleted = snap.completedEpisodes.filter((id) =>
    (priorEpisodes as readonly EpisodeId[]).includes(id)
  );
  const filteredOutcomes = filterRecordByAllowedEpisodes(snap.episodeOutcomes, priorEpisodes);
  const filteredVariations = filterRecordByAllowedEpisodes(snap.episodeVariations, priorEpisodes);
  const filteredVerified = snap.contemplativeVerifiedEpisodes.filter((id) =>
    (priorEpisodes as readonly EpisodeId[]).includes(id)
  );
  const filteredPortal1Cups = snap.portal1.completedCups.filter((id) =>
    (priorEpisodes as readonly PortalCupId[]).includes(id)
  );

  const preTargetWorld: WorldState = {
    ...fresh,
    encounter001: {
      ...fresh.encounter001,
      coffeeServedInEncounter: snap.scene001FirstCoffeeServed,
      doorDiscovered: snap.cellarDoorDiscovered,
    },
    muted: campaignWorking.muted,
    ambienceVolume: campaignWorking.ambienceVolume,
    musicVolume: campaignWorking.musicVolume,
    sfxVolume: campaignWorking.sfxVolume,
    largeText: campaignWorking.largeText,
    reducedMotion: campaignWorking.reducedMotion,
    showCompanionAid: campaignWorking.showCompanionAid,
    prologueSeen: campaignWorking.prologueSeen,
    prologueSkipped: campaignWorking.prologueSkipped,
    hasMetBode: snap.hasMetBode,
    jardineiraArrived: snap.jardineiraArrived,
    preferences: snap.preferences,
    narrativeObjects: snap.narrativeObjects,
    tableObjects: snap.tableObjects,
    coffeeRings: snap.coffeeRings,
    portal1: {
      ...snap.portal1,
      activeCupId: targetEpisodeId,
      completedCups: filteredPortal1Cups,
      lastCompletedCupId:
        filteredPortal1Cups.length > 0
          ? filteredPortal1Cups[filteredPortal1Cups.length - 1]
          : null,
    },
    dramaturgia: {
      ...fresh.dramaturgia,
      activeEpisodeId: targetEpisodeId,
      completedEpisodes: filteredCompleted,
      episodeVariations: filteredVariations,
      medoLabeled: targetIdx > 2 ? snap.medoLabeled : false,
      sugarSweetenedAfter: targetIdx > 4 ? snap.sugarSweetenedAfter : false,
      adultChairPlaced: targetIdx > 3 ? snap.adultChairPlaced : false,
      smallChairOrientation: snap.smallChairOrientation,
      cadeiraPequenaSideways: snap.smallChairOrientation === 'side',
      sceneRuntime: {
        ...fresh.dramaturgia.sceneRuntime,
        episodeOutcomes: filteredOutcomes,
        arrivedFromRain: snap.arrivedFromRain,
        scene001FirstCoffeeServed: snap.scene001FirstCoffeeServed,
        scene001SteamStairsObserved: snap.scene001SteamStairsObserved,
        cellarDoorDiscovered: snap.cellarDoorDiscovered,
        scene002GlareActive: targetEpisodeId === '002',
        scene002SpoonInspected: targetIdx > 1,
        scene002GlareFiltered: targetIdx > 1,
        scene002ReflectionsCompared: targetIdx > 1,
        clothStained: targetIdx > 1 ? snap.clothStained : false,
        scene004CatArrived: targetIdx > 3 ? snap.scene004CatArrived : false,
        scene005NapkinTorn: targetIdx > 4 ? snap.scene005NapkinTorn : false,
        scene005SweetenerChoice: targetIdx > 4 ? snap.scene005SweetenerChoice : 'none',
        scene006HairlineCrackHeard: targetIdx > 5 ? snap.scene006HairlineCrackHeard : false,
        scene007DoorOutcome: targetIdx > 6 ? snap.scene007DoorOutcome : 'none',
        scene008SugarArrived: targetIdx > 7 ? snap.scene008SugarArrived : false,
        scene008SweetenerChoice: targetIdx > 7 ? snap.scene008SweetenerChoice : 'none',
        scene009SilentPourDone: targetIdx > 8 ? snap.scene009SilentPourDone : false,
        scene010DoorCupReductionStage: 0,
        contemplativeActive: false,
        contemplativeEpisodeId: null,
        contemplativeBeatIndex: 0,
        contemplativeVerifiedEpisodes: filteredVerified,
      },
    },
  };

  if (targetEpisodeId === '001') {
    return resetEncounter001ForSandbox(preTargetWorld);
  }

  const authoredOpening = getAuthoredReturnOpening(targetEpisodeId);
  const prepared = prepareMorningVisitState(
    preTargetWorld,
    targetEpisodeId,
    authoredOpening.initialFraming
  );

  return {
    ...prepared,
    visit: {
      visitNumber: Math.max(1, snap.visitNumber),
      episodeId: targetEpisodeId,
      phase: 'active',
      lingeredAfterConclusion: false,
      pendingNextEpisodeId: null,
      farewellCompleted: false,
    },
  };
}

/**
 * Reconstructs the historically appropriate narrative world for the opening moment of
 * an isolated revisit of any consolidated morning (001–010) when no recorded
 * `visitEntrySnapshots[targetEpisodeId]` exists (e.g., legacy saves).
 * - Never inherits target-or-later episodes' labels, outcomes, or object histories.
 * - Never fabricates personal choices; accurately honors refuse-then-accept coffee in 001 (§4).
 */
function buildHistoricallyCoherentMorningRevisit(
  campaignWorking: WorldState,
  targetEpisodeId: ConsolidatedMorningId
): WorldState {
  const existingSnapshot = campaignWorking.visitEntrySnapshots?.[targetEpisodeId];
  if (existingSnapshot && targetEpisodeId !== '001') {
    return buildRevisitFromEntrySnapshot(campaignWorking, existingSnapshot, targetEpisodeId);
  }

  const fresh = createInitialWorldState();
  const baseSettings: Partial<WorldState> = {
    muted: campaignWorking.muted,
    ambienceVolume: campaignWorking.ambienceVolume,
    musicVolume: campaignWorking.musicVolume,
    sfxVolume: campaignWorking.sfxVolume,
    largeText: campaignWorking.largeText,
    reducedMotion: campaignWorking.reducedMotion,
    showCompanionAid: campaignWorking.showCompanionAid,
    prologueSeen: campaignWorking.prologueSeen,
    prologueSkipped: campaignWorking.prologueSkipped,
  };

  if (targetEpisodeId === '001') {
    const clean001Base: WorldState = {
      ...fresh,
      ...baseSettings,
      narrativeObjects: createInitialNarrativeObjects(),
    };
    return resetEncounter001ForSandbox(clean001Base);
  }

  const targetIdx = CONSOLIDATED_MORNING_SEQUENCE.indexOf(targetEpisodeId);
  const priorEpisodes: PortalCupId[] = CONSOLIDATED_MORNING_SEQUENCE.slice(0, targetIdx);
  const priorCompleted = priorEpisodes.filter((id) =>
    campaignWorking.dramaturgia.completedEpisodes.includes(id)
  );
  const effectiveCompleted: EpisodeId[] =
    priorCompleted.length > 0 ? priorCompleted : [...priorEpisodes];
  const effectiveOutcomes: Partial<Record<EpisodeId, EpisodeOutcomeMode>> =
    filterRecordByAllowedEpisodes(
      campaignWorking.dramaturgia.sceneRuntime.episodeOutcomes,
      priorEpisodes
    );
  for (const id of effectiveCompleted) {
    if (!effectiveOutcomes[id]) {
      effectiveOutcomes[id] = 'realized';
    }
  }
  const effectiveVariations = filterRecordByAllowedEpisodes(
    campaignWorking.dramaturgia.episodeVariations,
    priorEpisodes
  );
  const effectiveVerified =
    campaignWorking.dramaturgia.sceneRuntime.contemplativeVerifiedEpisodes.filter((id) =>
      (priorEpisodes as readonly EpisodeId[]).includes(id)
    );
  const effectivePortal1Cups = effectiveCompleted.filter((id): id is PortalCupId =>
    priorEpisodes.includes(id as PortalCupId)
  );

  // §4 fix: distinguish initial refusal preference from whether coffee was eventually served!
  const firstCoffeeServed = wasFirstCoffeeEventuallyServed(campaignWorking);

  let objs = createInitialNarrativeObjects();
  objs = updateNarrativeObject(objs, 'porta_porao', {
    present: true,
    status: 'Entrevida na penumbra dos fundos através do vapor (001)',
    addProperties: ['avistada_no_vapor'],
  });
  if (firstCoffeeServed) {
    objs = updateNarrativeObject(objs, 'xicara_primeira', {
      present: true,
      status: 'Servida na primeira manhã e guardada à mesa',
      removeProperties: ['vazia'],
      addProperties: ['quente', 'cafe_escuro', 'servida_pelo_bode'],
    });
  }
  if (targetIdx >= 2) {
    objs = updateNarrativeObject(objs, 'pano_bordo', {
      present: true,
      status: 'Conserva uma mancha escura discreta da luminária da segunda manhã',
      addProperties: ['manchado_de_luz'],
    });
  }
  if (targetIdx >= 3) {
    objs = updateNarrativeObject(objs, 'frasco_medo', {
      name: 'Frasco “Medo”',
      present: true,
      status: 'Rotulado à mão como “Medo” e conservado na prateleira',
      removeProperties: ['sem_rotulo'],
      addProperties: ['rotulado_medo'],
    });
  }
  if (targetIdx >= 4) {
    objs = updateNarrativeObject(objs, 'cadeira_vazia', {
      present: true,
      status: 'Cadeira adulta vazia presente na sala desde a quarta manhã',
    });
    objs = updateNarrativeObject(objs, 'xicara_segunda', {
      present: true,
      status: 'Segunda xícara conhecida na quarta manhã',
    });
  }
  if (targetIdx >= 5) {
    objs = updateNarrativeObject(objs, 'guardanapo_pequeno', {
      present: true,
      status: 'Dobrado discretamente numa mesa baixa distante',
    });
  }
  if (targetIdx >= 6) {
    objs = updateNarrativeObject(objs, 'xicara_rachada', {
      present: true,
      status: 'Conserva uma trinca fina estável sem quebrar',
      addProperties: ['fissura_estavel'],
    });
  }
  if (targetIdx >= 7) {
    const prior007Outcome = campaignWorking.dramaturgia.sceneRuntime.scene007DoorOutcome;
    objs = updateNarrativeObject(objs, 'tampa_preta', {
      present: true,
      status: 'Tampa preta de porcelana guardada desde a sétima manhã',
    });
    objs = updateNarrativeObject(objs, 'chave_enferrujada', {
      present: true,
      status: 'Chave enferrujada apresentada na sétima manhã',
    });
    if (prior007Outcome === 'turned_latch') {
      objs = updateNarrativeObject(objs, 'porta_porao', {
        status: 'Trinco testado sem abrir descida (007)',
        addProperties: ['trinco_testado'],
      });
    }
  }

  const keepHistoryIds: NarrativeObjectId[] = [
    'xicara_primeira',
    'porta_porao',
    ...(targetIdx >= 2 ? (['colher_prata', 'pano_bordo'] as const) : []),
    ...(targetIdx >= 3 ? (['frasco_medo', 'xicara_rachada'] as const) : []),
    ...(targetIdx >= 4 ? (['xicara_segunda', 'cadeira_vazia'] as const) : []),
    ...(targetIdx >= 5 ? (['guardanapo_pequeno'] as const) : []),
    ...(targetIdx >= 7 ? (['tampa_preta', 'chave_enferrujada'] as const) : []),
  ];
  objs = preservePriorHistoryOnly(
    campaignWorking.narrativeObjects,
    objs,
    priorEpisodes,
    keepHistoryIds
  );

  const srcRt = campaignWorking.dramaturgia.sceneRuntime;
  const prior007TurnedLatch = targetIdx >= 7 && srcRt.scene007DoorOutcome === 'turned_latch';

  const preTargetWorld: WorldState = {
    ...fresh,
    ...baseSettings,
    hasMetBode: true,
    encounter001: {
      ...fresh.encounter001,
      coffeeServedInEncounter: firstCoffeeServed,
      doorDiscovered: true,
    },
    preferences: {
      ...fresh.preferences,
      refusedFirstCoffeeInitially: campaignWorking.preferences.refusedFirstCoffeeInitially,
      coffeeHabit: campaignWorking.preferences.coffeeHabit,
      preferredFraming: campaignWorking.preferences.preferredFraming,
    },
    narrativeObjects: objs,
    portal1: {
      ...fresh.portal1,
      activeCupId: targetEpisodeId,
      completedCups: effectivePortal1Cups,
      lastCompletedCupId:
        effectivePortal1Cups.length > 0
          ? effectivePortal1Cups[effectivePortal1Cups.length - 1]
          : null,
      observedSteamStairs: true,
      sugarCleaned: false,
      cellarKeyTurned: prior007TurnedLatch,
      tastedBitterCoffee: targetIdx >= 8 ? campaignWorking.portal1.tastedBitterCoffee : false,
      heardDoorVoice: false,
    },
    dramaturgia: {
      ...fresh.dramaturgia,
      activeEpisodeId: targetEpisodeId,
      completedEpisodes: effectiveCompleted,
      episodeVariations: effectiveVariations,
      medoLabeled: targetIdx >= 3,
      sugarSweetenedAfter: targetIdx >= 5 ? campaignWorking.dramaturgia.sugarSweetenedAfter : false,
      adultChairPlaced: targetIdx >= 4,
      sceneRuntime: {
        ...fresh.dramaturgia.sceneRuntime,
        episodeOutcomes: effectiveOutcomes,
        arrivedFromRain: true,
        scene001FirstCoffeeServed: firstCoffeeServed,
        scene001SteamStairsObserved: true,
        cellarDoorDiscovered: true,
        scene002GlareActive: targetEpisodeId === '002',
        scene002SpoonInspected: targetIdx >= 2,
        scene002GlareFiltered: targetIdx >= 2,
        scene002ReflectionsCompared: targetIdx >= 2,
        clothStained: targetIdx >= 2,
        scene003OpenedJars: targetIdx >= 3 ? ['medo_escuro'] : [],
        scene003CrackTouched: targetIdx >= 3,
        scene003ChalkMedoVisible: targetIdx >= 3,
        scene003MedoNamed: targetIdx >= 3,
        scene004CatArrived: targetIdx >= 4,
        scene004SecondCupInspected: targetIdx >= 4,
        scene004ReflectionPhase: targetIdx >= 4 ? 3 : 0,
        scene004CupsCompared: targetIdx >= 4,
        scene005SugarSpilled: targetIdx >= 5,
        scene005NapkinTorn: targetIdx >= 5,
        scene005ChalkSimsErased: targetIdx >= 5,
        scene005SweetenerChoice: targetIdx >= 5 ? srcRt.scene005SweetenerChoice : 'none',
        scene006ContrastCupRotated: targetIdx >= 6,
        scene006MirrorSmudgeAligned: targetIdx >= 6,
        scene006CupHeldBothHands: targetIdx >= 6,
        scene006HairlineCrackHeard: targetIdx >= 6,
        scene006VinylScratchStopped: targetIdx >= 6,
        scene007BlackLidRemoved: targetIdx >= 7,
        scene007DarkSteamObserved: targetIdx >= 7,
        scene007RustyKeyTaken: targetIdx >= 7,
        scene007DoorApproached: targetIdx >= 7,
        scene007DoorOutcome: targetIdx >= 7 ? srcRt.scene007DoorOutcome : 'none',
        scene008FirstSipOccurred: targetIdx >= 8,
        scene008SecondSipOccurred: targetIdx >= 8,
        scene008SugarArrived: targetIdx >= 8,
        scene008SweetenerChoice: targetIdx >= 8 ? srcRt.scene008SweetenerChoice : 'none',
        scene009SilentPourDone: targetIdx >= 9,
        scene009ChairCreaked: targetIdx >= 9,
        scene009ThroneDistinguished: targetIdx >= 9,
        scene010DoorBehindChairNoticed: targetIdx >= 10,
        scene010VoiceEventsHeard: [],
        scene010DoorCupReductionStage: 0,
        scene010NapkinChoice: 'untouched',
        scene014MarkExamined: targetIdx >= 14,
        scene014FacingChoice: targetIdx >= 14 ? 'mark_toward_self' : 'none',
        contemplativeActive: false,
        contemplativeEpisodeId: null,
        contemplativeBeatIndex: 0,
        contemplativeVerifiedEpisodes: effectiveVerified,
      },
    },
  };

  const authoredOpening = getAuthoredReturnOpening(targetEpisodeId);
  const prepared = prepareMorningVisitState(
    preTargetWorld,
    targetEpisodeId,
    authoredOpening.initialFraming
  );

  return {
    ...prepared,
    visit: {
      visitNumber: targetIdx + 1,
      episodeId: targetEpisodeId,
      phase: 'active',
      lingeredAfterConclusion: false,
      pendingNextEpisodeId: null,
      farewellCompleted: false,
    },
  };
}

/**
 * Launches a strictly isolated revisit of any episode (including an already-completed cup
 * during another active morning visit) without modifying the main campaign state or
 * desynchronizing activeEpisodeId and visit.episodeId.
 * For 001–010, restores recorded entry snapshots when available or historically coherent
 * pre-episode narrative conditions.
 */
export function createIsolatedRevisitSession(
  campaignWorld: WorldState,
  targetEpisodeId: EpisodeId
): IsolatedRevisitSession {
  const campaignBackup = deepClone(campaignWorld);
  const working = deepClone(campaignWorld);

  if (isConsolidatedMorningId(targetEpisodeId)) {
    const built = buildHistoricallyCoherentMorningRevisit(working, targetEpisodeId);
    const revisitWorld: WorldState = {
      ...built,
      muted: campaignWorld.muted,
      ambienceVolume: campaignWorld.ambienceVolume,
      musicVolume: campaignWorld.musicVolume,
      sfxVolume: campaignWorld.sfxVolume,
      voiceVolume: campaignWorld.voiceVolume,
      textSfxVolume: campaignWorld.textSfxVolume,
      textSfxMuted: campaignWorld.textSfxMuted,
      textSpeed: campaignWorld.textSpeed,
      textAnimationEnabled: campaignWorld.textAnimationEnabled,
      autoAdvanceDialogue: campaignWorld.autoAdvanceDialogue,
      largeText: campaignWorld.largeText,
      reducedMotion: campaignWorld.reducedMotion,
    };
    return { campaignBackup, revisitWorld };
  }

  const ep = getEpisode(targetEpisodeId);
  let entered = enterEpisode(working, targetEpisodeId);
  if (targetEpisodeId === 'ruptura_1') {
    entered = {
      ...entered,
      dramaturgia: {
        ...entered.dramaturgia,
        completedEpisodes: entered.dramaturgia.completedEpisodes.filter(
          (id) => id !== 'ruptura_1'
        ),
        ruptura1Stage: 'covered',
        ruptura1Uncovered: false,
        ruptura1ChosenObject: null,
      },
    };
  }
  const revisitWorld: WorldState = {
    ...entered,
    playerNotes: '',
    personalNotebook: {
      ...entered.personalNotebook,
      draftsByEpisode: {},
    },
    perspective: ep.perspective,
    visit: {
      ...entered.visit,
      episodeId: targetEpisodeId,
      phase: 'active',
      lingeredAfterConclusion: false,
      pendingNextEpisodeId: null,
      farewellCompleted: false,
    },
    dramaturgia: {
      ...entered.dramaturgia,
      sceneRuntime: {
        ...entered.dramaturgia.sceneRuntime,
        contemplativeActive: false,
        contemplativeEpisodeId: null,
        contemplativeBeatIndex: 0,
      },
    },
    lastObservation: `${ep.codeLabel} — ${ep.title}: ${ep.situation}`,
  };
  return { campaignBackup, revisitWorld };
}

/**
 * Restores the exact main campaign state (including campaign writings, drafts, vestiges,
 * recipes, and notes) after exiting an isolated revisit session, while optionally keeping
 * global audio/accessibility preferences adjusted during the revisit (§2).
 */
export function exitIsolatedRevisitSession(
  campaignBackup: WorldState,
  activePreferencesSource?: Pick<
    WorldState,
    | 'muted'
    | 'ambienceVolume'
    | 'musicVolume'
    | 'sfxVolume'
    | 'voiceVolume'
    | 'textSfxVolume'
    | 'textSfxMuted'
    | 'textSpeed'
    | 'textAnimationEnabled'
    | 'autoAdvanceDialogue'
    | 'largeText'
    | 'reducedMotion'
    | 'showCompanionAid'
  >
): WorldState {
  const restored = deepClone(campaignBackup);
  if (!activePreferencesSource) return restored;
  return {
    ...restored,
    muted: activePreferencesSource.muted,
    ambienceVolume: activePreferencesSource.ambienceVolume,
    musicVolume: activePreferencesSource.musicVolume,
    sfxVolume: activePreferencesSource.sfxVolume,
    voiceVolume: activePreferencesSource.voiceVolume,
    textSfxVolume: activePreferencesSource.textSfxVolume,
    textSfxMuted: activePreferencesSource.textSfxMuted,
    textSpeed: activePreferencesSource.textSpeed,
    textAnimationEnabled: activePreferencesSource.textAnimationEnabled,
    autoAdvanceDialogue: activePreferencesSource.autoAdvanceDialogue,
    largeText: activePreferencesSource.largeText,
    reducedMotion: activePreferencesSource.reducedMotion,
    showCompanionAid: activePreferencesSource.showCompanionAid,
  };
}

export interface CompanionAdvanceRouteResult {
  world: WorldState;
  routedToVisitFlow: boolean;
  enteredDirectly: boolean;
  rejected?: boolean;
  reason?: string;
}

export interface AuthoredOpeningFocusCue {
  /** Target stage coordinate X in 1600×900 coordinates */
  stageX: number;
  /** Target stage coordinate Y in 1600×900 coordinates */
  stageY: number;
  /** Gentle arrival camera zoom (subtle, never jarring) */
  scale: number;
  /** Brief non-blocking duration in ms (1–3s) before smoothly settling to open observation */
  durationMs: number;
  /** Optional subtle environmental sound cue on fresh arrival */
  audioCue?: 'knife_sharpen' | 'vinyl_tick' | 'none';
}

export interface AuthoredReturnOpening {
  episodeId: EpisodeId;
  initialFraming: CameraFraming;
  startsInWideHall: boolean;
  focalMotivation: string;
  openingFocus?: AuthoredOpeningFocusCue;
}

export interface VisitDepartureScript {
  completedEpisodeId: EpisodeId;
  nextEpisodeId: EpisodeId | null;
  farewellHeading: string;
  bodeFarewellLines: string[];
  bodeFarewellObservation: string;
  intervalHeading: string;
  intervalProse: string[];
  continuityTraces: string[];
  returnButtonLabel: string | null;
}

/**
 * Authored contextual return framing per morning visit (never random, never forcing
 * repetition of the entire first arrival sequence on visits 2–10).
 */
export function getAuthoredReturnOpening(episodeId: EpisodeId): AuthoredReturnOpening {
  switch (episodeId) {
    case '001':
      return {
        episodeId: '001',
        initialFraming: 'plano_amplo',
        startsInWideHall: true,
        focalMotivation: 'Estabelecimento arquitetônico do salão inteiro com o Bode ao balcão.',
      };
    case '002':
      return {
        episodeId: '002',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation:
          'A familiaridade da cafeteria transformada pela luminária excessivamente branca enquanto o Bode pole a colher de prata.',
        openingFocus: {
          stageX: 830,
          stageY: 360,
          scale: 1.075,
          durationMs: 2100,
          audioCue: 'none',
        },
      };
    case '003':
      return {
        episodeId: '003',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation:
          'A sala discretamente mais próxima, com o quadro negro fosco e os frascos escuros sem rótulo na prateleira.',
        openingFocus: {
          stageX: 905,
          stageY: 350,
          scale: 1.08,
          durationMs: 2100,
          audioCue: 'none',
        },
      };
    case '004':
      return {
        episodeId: '004',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation:
          'Duas xícaras sobre a mesa compartilhada e uma cadeira adulta vazia junto ao carvalho.',
        openingFocus: {
          stageX: 775,
          stageY: 635,
          scale: 1.085,
          durationMs: 2050,
          audioCue: 'none',
        },
      };
    case '005':
      return {
        episodeId: '005',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation:
          'Açúcar derramado sobre o carvalho, guardanapo intacto e duas linhas em giz no quadro negro.',
      };
    case '006':
      return {
        episodeId: '006',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation:
          'Xícara branca por fora e escura por dentro, espelho de latão manchado e o som repetido de um vinil riscado.',
        openingFocus: {
          stageX: 650,
          stageY: 495,
          scale: 1.08,
          durationMs: 2150,
          audioCue: 'vinyl_tick',
        },
      };
    case '007':
      return {
        episodeId: '007',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation:
          'O Bode afiando uma faca pequena atrás do balcão diante da xícara coberta por tampa preta.',
        openingFocus: {
          stageX: 855,
          stageY: 380,
          scale: 1.07,
          durationMs: 2250,
          audioCue: 'knife_sharpen',
        },
      };
    case '008':
      return {
        episodeId: '008',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation:
          'A mesa simples sem açucareiro, reduzida ao café escuro e à conversa demorada.',
      };
    case '009':
      return {
        episodeId: '009',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation:
          'A cadeira adulta vazia agora puxada ao lado do protagonista diante do bule de ferro.',
        openingFocus: {
          stageX: 525,
          stageY: 515,
          scale: 1.085,
          durationMs: 2150,
          audioCue: 'none',
        },
      };
    case '010':
      return {
        episodeId: '010',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation:
          'A porta baixa delineada atrás da cadeira adulta e a xícara pousada no assoalho diante dela.',
      };
    case '011':
      return {
        episodeId: '011',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation: 'As três marcas secas perto da fresta, a tigela de água e o pano limpo.',
        openingFocus: {
          stageX: 1110,
          stageY: 520,
          scale: 1.08,
          durationMs: 2100,
          audioCue: 'none',
        },
      };
    case '012':
      return {
        episodeId: '012',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation: 'A linha fina de sal entre a xícara e a cadeira vazia diante da chama.',
      };
    case '013':
      return {
        episodeId: '013',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation: 'A sineta de latão, o açucareiro e o guardanapo onde se lê “Não”.',
      };
    case '014':
      return {
        episodeId: '014',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation: 'A xícara marcada com lasca antiga e fissura sobre a madeira.',
      };
    case '015':
      return {
        episodeId: '015',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation: 'A corda áspera ligando a alça da xícara à cadeira vazia e a faca limpa.',
      };
    case '016':
      return {
        episodeId: '016',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation: 'O lampião de latão apagado e o primeiro degrau de pedra atrás da fresta.',
        openingFocus: {
          stageX: 985,
          stageY: 475,
          scale: 1.085,
          durationMs: 2200,
          audioCue: 'none',
        },
      };
    case '017':
      return {
        episodeId: '017',
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation: 'A fileira rígida de vestígios do Portal I e a Cadeira Pequena voltada à parede.',
        openingFocus: {
          stageX: 810,
          stageY: 615,
          scale: 1.08,
          durationMs: 2250,
          audioCue: 'none',
        },
      };
    default:
      return {
        episodeId,
        initialFraming: 'plano_encontro',
        startsInWideHall: false,
        focalMotivation: 'Retorno à mesa conhecida na continuidade da Nigredo.',
      };
  }
}

/**
 * Determines whether the brief authored arrival focus glance should run upon entering
 * a morning encounter. Never replays when resuming a save already past arrival, when
 * the episode is completed, or when reduced motion is active.
 */
export function shouldPlayAuthoredOpeningGlance(params: {
  episodeId: EpisodeId;
  stepId: string;
  reducedMotion: boolean;
  isCompleted: boolean;
  hasPlayerActedInMorning?: boolean;
}): boolean {
  if (params.reducedMotion || params.isCompleted || params.hasPlayerActedInMorning) {
    return false;
  }
  const opening = getAuthoredReturnOpening(params.episodeId);
  if (!opening.openingFocus) return false;
  return params.stepId.includes('_chegada');
}

export type MorningOpeningLifecyclePhase =
  | 'unstarted'
  | 'running'
  | 'paused'
  | 'completed'
  | 'interrupted';

export interface MorningOpeningLifecycleState {
  visitKey: string;
  phase: MorningOpeningLifecyclePhase;
  totalDurationMs: number;
  remainingMs: number;
  audioPlayed: boolean;
}

/**
 * Part VIII (Item 31): Explicit 5-phase state machine governing the brief contextual
 * morning opening glance (`unstarted | running | paused | completed | interrupted`).
 * - Pausing preserves exact remaining duration (`running -> paused`).
 * - Resuming continues smoothly from remaining duration (`paused -> running`).
 * - Voluntary player camera/interaction transitions permanently to `interrupted` and NEVER reactivates.
 * - Resumed mid-morning saves, completed mornings, or `reducedMotion` initialize directly to `completed`.
 */
export function createMorningOpeningLifecycle(params: {
  visitKey: string;
  durationMs: number;
  shouldPlay: boolean;
  paused: boolean;
}): MorningOpeningLifecycleState {
  const safeDuration = Math.max(0, Math.round(params.durationMs));
  if (!params.shouldPlay || safeDuration <= 0) {
    return {
      visitKey: params.visitKey,
      phase: 'completed',
      totalDurationMs: safeDuration,
      remainingMs: 0,
      audioPlayed: false,
    };
  }
  if (params.paused) {
    return {
      visitKey: params.visitKey,
      phase: 'paused',
      totalDurationMs: safeDuration,
      remainingMs: safeDuration,
      audioPlayed: false,
    };
  }
  return {
    visitKey: params.visitKey,
    phase: 'running',
    totalDurationMs: safeDuration,
    remainingMs: safeDuration,
    audioPlayed: false,
  };
}

export function pauseMorningOpening(
  state: MorningOpeningLifecycleState,
  elapsedSinceRunStartMs: number
): MorningOpeningLifecycleState {
  if (state.phase !== 'running') return state;
  const elapsed = Math.max(0, Math.round(elapsedSinceRunStartMs));
  const nextRemaining = Math.max(0, state.remainingMs - elapsed);
  if (nextRemaining <= 0) {
    return {
      ...state,
      phase: 'completed',
      remainingMs: 0,
    };
  }
  return {
    ...state,
    phase: 'paused',
    remainingMs: nextRemaining,
  };
}

export function resumeMorningOpening(
  state: MorningOpeningLifecycleState
): MorningOpeningLifecycleState {
  if (state.phase !== 'paused') return state;
  if (state.remainingMs <= 0) {
    return {
      ...state,
      phase: 'completed',
      remainingMs: 0,
    };
  }
  return {
    ...state,
    phase: 'running',
  };
}

export function markMorningOpeningAudioPlayed(
  state: MorningOpeningLifecycleState
): MorningOpeningLifecycleState {
  if (state.audioPlayed) return state;
  return {
    ...state,
    audioPlayed: true,
  };
}

export function interruptMorningOpening(
  state: MorningOpeningLifecycleState
): MorningOpeningLifecycleState {
  if (state.phase === 'completed' || state.phase === 'interrupted') {
    return state;
  }
  return {
    ...state,
    phase: 'interrupted',
    remainingMs: 0,
  };
}

export function completeMorningOpening(
  state: MorningOpeningLifecycleState
): MorningOpeningLifecycleState {
  if (state.phase === 'completed' || state.phase === 'interrupted') {
    return state;
  }
  return {
    ...state,
    phase: 'completed',
    remainingMs: 0,
  };
}

export function isMorningOpeningVisuallyActive(
  state: MorningOpeningLifecycleState
): boolean {
  return state.phase === 'running' || state.phase === 'paused';
}

/**
 * True ONLY after the active morning's legitimate narrative closure has occurred.
 * Delegates directly to the shared narrative authority (`hasEpisodeLegitimateClosure`) —
 * zero competing condition layers.
 */
export function canDepartCurrentVisit(world: WorldState): boolean {
  const activeId = world.dramaturgia.activeEpisodeId;
  return hasEpisodeLegitimateClosure(world, activeId);
}

/**
 * Resolves the next available morning/episode in continuous campaign order without artificially stopping after 010.
 */
export function resolveNextAvailableMorning(world: WorldState): EpisodeId | null {
  const activeId = world.dramaturgia.activeEpisodeId;
  if (!canDepartCurrentVisit(world)) {
    return null;
  }
  const nextEp = getNextEpisodeId(activeId);
  if (!nextEp) return null;
  if (nextEp === 'ruptura_1' && !canEnterRuptura1Chamber(world)) {
    return null;
  }
  return nextEp;
}

/**
 * Resolves the persistent departed sub-stage with backward compatibility for legacy saves
 * created before `intervalStage` existed.
 */
export function resolveVisitIntervalStage(visit: VisitLifecycleState): VisitIntervalStage {
  if (
    visit.intervalStage === 'farewell' ||
    visit.intervalStage === 'street' ||
    visit.intervalStage === 'home'
  ) {
    return visit.intervalStage;
  }
  return visit.farewellCompleted ? 'street' : 'farewell';
}

/**
 * Resolves the persistent domestic night moment while at home (`mesa_luminaria` -> `janela_noite` -> `madrugada_mesa`).
 */
export function resolveHomeReflectionMoment(visit: VisitLifecycleState): HomeReflectionMoment {
  if (
    visit.homeMoment === 'mesa_luminaria' ||
    visit.homeMoment === 'janela_noite' ||
    visit.homeMoment === 'madrugada_mesa'
  ) {
    return visit.homeMoment;
  }
  return 'mesa_luminaria';
}

export interface HomeNextMorningAvailability {
  available: boolean;
  nextEpisodeId: EpisodeId | null;
  unavailableNotice: string | null;
}

/**
 * Verifies whether a playable, canonically authorized next morning exists from domestic recollection.
 * Checks that `pendingNextEpisodeId` matches `resolveNextAvailableMorning(world)` as well as playable status.
 * When unavailable or unauthorized, keeps the player serenely at home with a discreet notice.
 */
export function getHomeNextMorningAvailability(world: WorldState): HomeNextMorningAvailability {
  const nextEpId = world.visit.pendingNextEpisodeId;
  if (
    world.visit.phase !== 'departed' ||
    !world.visit.farewellCompleted ||
    resolveVisitIntervalStage(world.visit) !== 'home' ||
    !canDepartCurrentVisit(world)
  ) {
    return {
      available: false,
      nextEpisodeId: null,
      unavailableNotice: 'Ainda não há uma nova manhã pronta para começar.',
    };
  }
  if (!nextEpId) {
    return {
      available: false,
      nextEpisodeId: null,
      unavailableNotice:
        'Não há outra manhã disponível além deste ponto da travessia. Você pode permanecer no recolhimento ou reler suas anotações.',
    };
  }
  if (nextEpId === 'ruptura_1' && !canEnterRuptura1Chamber(world)) {
    return {
      available: false,
      nextEpisodeId: nextEpId,
      unavailableNotice:
        'A passagem seguinte ainda não se abriu nesta travessia. Você pode permanecer no recolhimento pelo tempo que desejar.',
    };
  }
  const authorizedNext = resolveNextAvailableMorning(world);
  if (!authorizedNext || nextEpId !== authorizedNext) {
    return {
      available: false,
      nextEpisodeId: nextEpId,
      unavailableNotice:
        'Esta manhã seguinte não corresponde ao passo autorizado da travessia. Você pode permanecer no recolhimento ou revisar suas anotações.',
    };
  }
  if (getEpisodeImplementationStatus(nextEpId) !== 'playable') {
    return {
      available: false,
      nextEpisodeId: nextEpId,
      unavailableNotice:
        'A próxima manhã ainda não está disponível nesta edição da travessia. Você pode permanecer no recolhimento ou revisitar suas anotações.',
    };
  }
  return {
    available: true,
    nextEpisodeId: nextEpId,
    unavailableNotice: null,
  };
}

/**
 * Voluntary departure from the café after a completed morning.
 * Preserves the completed visit, records `phase: 'departed'`, `intervalStage: 'farewell'`,
 * and `pendingNextEpisodeId`, and NEVER auto-starts the next morning!
 */
export function departCurrentVisit(world: WorldState): WorldState {
  if (!canDepartCurrentVisit(world)) {
    return world;
  }
  const normalized = cancelBodeCoffeeService(world);
  const nextEp = resolveNextAvailableMorning(normalized);
  return {
    ...normalized,
    visit: {
      ...normalized.visit,
      episodeId: normalized.dramaturgia.activeEpisodeId,
      phase: 'departed',
      lingeredAfterConclusion: true,
      pendingNextEpisodeId: nextEp,
      farewellCompleted: false,
      intervalStage: 'farewell',
      homeMoment: undefined,
    },
  };
}

/**
 * Completes the brief farewell beat inside the café and steps into the rainy street temporal interval.
 * Strictly requires `intervalStage === 'farewell'` so a visit already in street or home NEVER regresses to street.
 */
export function completeFarewellToInterval(world: WorldState): WorldState {
  if (
    world.visit.phase !== 'departed' ||
    world.visit.farewellCompleted ||
    resolveVisitIntervalStage(world.visit) !== 'farewell'
  ) {
    return world;
  }
  return {
    ...world,
    visit: {
      ...world.visit,
      farewellCompleted: true,
      intervalStage: 'street',
      homeMoment: undefined,
    },
  };
}

/**
 * Concludes the morning visit narratively ("Encerrar xícara") and guides the protagonist
 * into domestic recollection at home (`intervalStage: 'home'`, `homeMoment: 'mesa_luminaria'`).
 * Strictly requires `phase === 'departed'`, `farewellCompleted === true`, and `intervalStage === 'street'`
 * (never jumps directly from farewell to home).
 */
export function enterHomeReflection(world: WorldState): WorldState {
  if (
    world.visit.phase !== 'departed' ||
    !world.visit.farewellCompleted ||
    resolveVisitIntervalStage(world.visit) !== 'street'
  ) {
    return world;
  }
  return {
    ...world,
    visit: {
      ...world.visit,
      farewellCompleted: true,
      intervalStage: 'home',
      homeMoment: 'mesa_luminaria',
    },
  };
}

/**
 * Advances domestic nocturnal contemplation linearly from arrival (`mesa_luminaria`)
 * to late-night window reflection (`janela_noite`).
 * NEVER cycles circularly back to `mesa_luminaria`, and NEVER reverts dawn (`madrugada_mesa`) back to night.
 * Once in `janela_noite`, allows remaining there indefinitely.
 */
export function lingerInHomeReflection(world: WorldState): WorldState {
  if (
    world.visit.phase !== 'departed' ||
    !world.visit.farewellCompleted ||
    resolveVisitIntervalStage(world.visit) !== 'home'
  ) {
    return world;
  }
  const currentMoment = resolveHomeReflectionMoment(world.visit);
  if (currentMoment !== 'mesa_luminaria') {
    return world;
  }
  return {
    ...world,
    visit: {
      ...world.visit,
      homeMoment: 'janela_noite',
    },
  };
}

/**
 * If the player chooses to remain a little longer during the farewell beat (BEFORE farewell completion),
 * returns seamlessly to the exact same visit in `lingering` phase without losing any trace.
 * After farewell completion (inside the street interval or home), returning to the café starts the next authorized visit instead.
 */
export function returnToSameVisitFromFarewell(world: WorldState): WorldState {
  if (world.visit.phase !== 'departed' || world.visit.farewellCompleted) {
    return world;
  }
  return {
    ...world,
    visit: {
      ...world.visit,
      phase: 'lingering',
      pendingNextEpisodeId: null,
      farewellCompleted: false,
      intervalStage: undefined,
      homeMoment: undefined,
    },
  };
}

/**
 * Starts the next morning visit ONCE and ONLY ONCE from the departed temporal interval.
 * - For consolidated mornings (`requiresVisitDepartureCycle`), strictly requires domestic recollection
 *   (`intervalStage === 'home'`) AND full domain availability (`getHomeNextMorningAvailability(world).available`).
 * - Preserves non-consolidated / Ruptura progression regimes untouched.
 * Records a non-recursive VisitEntrySnapshot for `nextEpId` (§15) and applies
 * `getAuthoredReturnOpening(nextEpId)` as the single source of truth for initial camera framing.
 */
export function beginNextVisitFromInterval(world: WorldState): WorldState {
  const nextEpId = world.visit.pendingNextEpisodeId;
  if (
    world.visit.phase !== 'departed' ||
    !world.visit.farewellCompleted ||
    !nextEpId ||
    !canDepartCurrentVisit(world)
  ) {
    return world;
  }
  if (nextEpId === 'ruptura_1' && !canEnterRuptura1Chamber(world)) {
    return world;
  }

  const profile = getEpisodeStagingProfile(world.visit.episodeId);
  if (profile.requiresVisitDepartureCycle) {
    if (resolveVisitIntervalStage(world.visit) !== 'home') {
      return world;
    }
    if (!getHomeNextMorningAvailability(world).available) {
      return world;
    }
  } else {
    const authorizedNext = resolveNextAvailableMorning(world);
    if (!authorizedNext || nextEpId !== authorizedNext) {
      return world;
    }
    if (
      resolveVisitIntervalStage(world.visit) === 'home' &&
      !getHomeNextMorningAvailability(world).available
    ) {
      return world;
    }
  }

  const nextSnapshots = { ...world.visitEntrySnapshots };
  if (isConsolidatedMorningId(nextEpId) && !nextSnapshots[nextEpId]) {
    nextSnapshots[nextEpId] = captureVisitEntrySnapshot(
      {
        ...world,
        visit: { ...world.visit, visitNumber: world.visit.visitNumber + 1 },
      },
      nextEpId
    );
  }

  const authoredOpening = getAuthoredReturnOpening(nextEpId);
  const prepared = prepareMorningVisitState(
    { ...world, visitEntrySnapshots: nextSnapshots },
    nextEpId,
    authoredOpening.initialFraming
  );
  return {
    ...prepared,
    visitEntrySnapshots: nextSnapshots,
    visit: {
      visitNumber: world.visit.visitNumber + 1,
      episodeId: nextEpId,
      phase: 'active',
      lingeredAfterConclusion: false,
      pendingNextEpisodeId: null,
      farewellCompleted: false,
      intervalStage: undefined,
      homeMoment: undefined,
    },
  };
}

/**
 * Optional brisk passage from the outdoor street interval (or home reflection) directly
 * into the next authorized playable morning (Bloco G #28).
 * Strictly preserves all domain departure, availability, and snapshot invariants by
 * traversing `enterHomeReflection` -> `beginNextVisitFromInterval`.
 */
export function briefPassageToNextMorning(world: WorldState): WorldState {
  if (
    world.visit.phase !== 'departed' ||
    !world.visit.farewellCompleted ||
    !world.visit.pendingNextEpisodeId ||
    !canDepartCurrentVisit(world)
  ) {
    return world;
  }
  const stage = resolveVisitIntervalStage(world.visit);
  if (stage === 'farewell') {
    return world;
  }
  const atHome = stage === 'street' ? enterHomeReflection(world) : world;
  if (!getHomeNextMorningAvailability(atHome).available) {
    return world;
  }
  return beginNextVisitFromInterval(atHome);
}

export interface Ruptura1TraversalResult {
  world: WorldState;
  entered: boolean;
  reason?: string;
}

/**
 * Dedicated spatial traversal from a legitimately concluded Xícara 017 straight through
 * the café's cellar door into Ruptura I (O Espelho do Porão).
 * - Uses canonical progression authorities (`canEnterRuptura1Chamber`, `enterEpisode`).
 * - Preserves full visit history, narrative objects, and material traces.
 * - Activates `activeEpisodeId = 'ruptura_1'`, updates `visit`, and positions perspective at `'limiar'`.
 * - Never allows premature access before 017 concludes, and keeps ordinary `navigateToPerspective` untouched.
 */
export function beginRuptura1TraversalFrom017(
  world: WorldState,
  options?: { isSandbox?: boolean }
): Ruptura1TraversalResult {
  if (!canEnterRuptura1Chamber(world, options)) {
    return {
      world,
      entered: false,
      reason: 'A passagem para a câmara do espelho só se abre após concluir legitimamente a Xícara 017.',
    };
  }
  const has017OrR1 =
    world.dramaturgia.completedEpisodes.includes('017') ||
    world.dramaturgia.completedEpisodes.includes('ruptura_1') ||
    Boolean(options?.isSandbox && world.dramaturgia.activeEpisodeId === 'ruptura_1');
  if (!has017OrR1) {
    return {
      world,
      entered: false,
      reason: 'Conclua legitimamente a Xícara 017 antes de atravessar à câmara do espelho.',
    };
  }

  const normalized = cancelBodeCoffeeService(world);
  const entered = enterEpisode(normalized, 'ruptura_1');
  const nextVisitNumber =
    normalized.dramaturgia.activeEpisodeId === 'ruptura_1'
      ? Math.max(1, normalized.visit.visitNumber)
      : Math.max(normalized.visit.visitNumber + 1, 18);

  const traversedWorld: WorldState = {
    ...entered,
    perspective: 'limiar',
    visit: {
      visitNumber: nextVisitNumber,
      episodeId: 'ruptura_1',
      phase: 'active',
      lingeredAfterConclusion: false,
      pendingNextEpisodeId: null,
      farewellCompleted: false,
      intervalStage: undefined,
      homeMoment: undefined,
    },
    dramaturgia: {
      ...entered.dramaturgia,
      activeEpisodeId: 'ruptura_1',
      sceneRuntime: {
        ...entered.dramaturgia.sceneRuntime,
        cellarDoorDiscovered: true,
        contemplativeActive: false,
        contemplativeEpisodeId: null,
        contemplativeBeatIndex: 0,
      },
    },
    lastObservation:
      'Você atravessa a porta antiga do porão e desce até a câmara onde o espelho aguarda sob o pano escuro.',
  };

  return {
    world: traversedWorld,
    entered: true,
  };
}

/**
 * Unified advance router for the optional PortalCupCompanion panel.
 * - For the ten consolidated mornings (001–010), routes into the shared farewell -> interval -> return visit lifecycle.
 * - For all other episodes (011–036, Ruptura I/II), preserves direct episode progression.
 */
export function routeCompanionAdvance(
  world: WorldState,
  targetEpisodeId: EpisodeId
): CompanionAdvanceRouteResult {
  const activeId = world.dramaturgia.activeEpisodeId;
  const profile = getEpisodeStagingProfile(activeId);

  if (profile.requiresVisitDepartureCycle) {
    if (!canDepartCurrentVisit(world)) {
      return {
        world,
        routedToVisitFlow: false,
        enteredDirectly: false,
        rejected: true,
        reason: 'Conclua legitimamente esta manhã à mesa antes de partir da cafeteria.',
      };
    }
    const departed = departCurrentVisit(world);
    return {
      world: departed,
      routedToVisitFlow: true,
      enteredDirectly: false,
    };
  }

  if (targetEpisodeId === 'ruptura_1' && !canEnterRuptura1Chamber(world)) {
    return {
      world,
      routedToVisitFlow: false,
      enteredDirectly: false,
      rejected: true,
      reason: 'A câmara da Ruptura I ainda não foi destravada na campanha.',
    };
  }

  const ep = getEpisode(targetEpisodeId);
  const entered = enterEpisode(world, targetEpisodeId);
  return {
    world: {
      ...entered,
      perspective: targetEpisodeId === '001' ? 'sala' : ep.perspective,
      lastObservation: `${ep.codeLabel} — ${ep.title}: ${ep.situation}`,
    },
    routedToVisitFlow: false,
    enteredDirectly: true,
  };
}

/**
 * Builds understated, everyday farewell cues and a brief purely sensory street interval.
 * Zero philosophical farewell speeches, zero spoilers anticipating the next xícara,
 * zero summary lists of traces (traces are perceived directly inside the café upon returning).
 */
export function getVisitDepartureScript(world: WorldState): VisitDepartureScript {
  const activeId = world.dramaturgia.activeEpisodeId;
  const nextEpisodeId = world.visit.pendingNextEpisodeId;
  const returnLabel = nextEpisodeId ? 'Voltar à cafeteria' : null;

  switch (activeId) {
    case '001': {
      const refusedCoffee =
        world.preferences.refusedFirstCoffeeInitially &&
        !wasFirstCoffeeEventuallyServed(world);
      return {
        completedEpisodeId: '001',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation: refusedCoffee
          ? 'O Bode recolhe o pires ainda seco e apenas acena devagar enquanto você se levanta.'
          : 'O Bode recolhe a xícara devagar e apenas acena com a cabeça enquanto você se levanta.',
        bodeFarewellLines: refusedCoffee ? ['— Vá com cuidado.'] : ['— Até outra manhã.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'A porta de madeira fecha-se devagar. Lá fora, a chuva segue mansa sobre a calçada enquanto a luz da rua muda aos poucos.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    }
    case '002':
      return {
        completedEpisodeId: '002',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation:
          'O Bode dobra o pano junto ao pires e guarda a colher de prata em silêncio.',
        bodeFarewellLines: ['— Até logo.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'A porta bate baixo atrás de você. A garoa limpa o vidro da esquina e o ar frio da rua toma conta da manhã.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    case '003':
      return {
        completedEpisodeId: '003',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation:
          'O Bode ajusta a rolha do frasco, coloca-o na prateleira e inclina a cabeça em silêncio.',
        bodeFarewellLines: ['— A porta continua aqui.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'Você sai outra vez para a calçada úmida. A chuva cai sem pressa diante da porta fechada.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    case '004':
      return {
        completedEpisodeId: '004',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation:
          'O Bode recolhe o pires baixo devagar enquanto o gato preto segue imóvel sob a mesa.',
        bodeFarewellLines: ['— Até amanhã.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'A porta fecha-se com um clique leve. O vento úmido corre pela calçada quieta até outra manhã.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    case '005':
      return {
        completedEpisodeId: '005',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation:
          'O Bode guarda o açucareiro sem comentar nada e acena enquanto você passa pela porta.',
        bodeFarewellLines: ['— Vá em paz.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'Lá fora o ar frio limpa o cheiro doce da mesa. A rua segue quieta sob a garoa fina.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    case '006':
      return {
        completedEpisodeId: '006',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation:
          'Na sala ainda silenciosa sem o disco, o Bode apenas apoia as mãos sobre o balcão e acena.',
        bodeFarewellLines: ['— Até a próxima manhã.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'Você atravessa o batente para a rua calma. As gotas escorrem lentas pelas marquises até o dia virar.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    case '007':
      return {
        completedEpisodeId: '007',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation:
          'O Bode guarda a tampa preta e a chave enferrujada ao lado do pires, acenando devagar.',
        bodeFarewellLines: ['— A casa não sai do lugar.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'A chuva esfria o rosto na saída. O ruído da rua parece mais distante por alguns instantes.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    case '008':
      return {
        completedEpisodeId: '008',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation:
          'O Bode recolhe o açucareiro simples e acompanha sua saída com um aceno sereno.',
        bodeFarewellLines: ['— Até logo.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'O gosto fundo do café ainda acompanha a respiração na calçada molhada enquanto a tarde cai.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    case '009':
      return {
        completedEpisodeId: '009',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation:
          'A segunda xícara permanece intocada ao lado da cadeira vazia. O Bode apenas inclina a cabeça.',
        bodeFarewellLines: ['— Até outra manhã.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'A rua lá fora está quase sem passos. O silêncio da sala parece continuar por alguns metros na chuva.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    case '010':
      return {
        completedEpisodeId: '010',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation:
          'A porta baixa atrás da cadeira segue silenciosa. O Bode recolhe o pires e acena junto ao balcão.',
        bodeFarewellLines: ['— Volte quando quiser.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'A décima manhã fecha-se atrás da porta de madeira. A calçada brilha sob a chuva mansa; quando desejar, a cafeteria continua aberta.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    case '011':
      return {
        completedEpisodeId: '011',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation:
          'A tigela de água fica onde está perto da fresta. O Bode apenas acena sem apressar o passo.',
        bodeFarewellLines: ['— Deixe a água onde está. Até outra manhã.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'Você fecha a porta devagar para não sobressaltar o que respira lá dentro. A garoa segue mansa na calçada.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    case '012':
      return {
        completedEpisodeId: '012',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation:
          'O fio de sal segue nítido na madeira e a chama queima reta enquanto você se levanta.',
        bodeFarewellLines: ['— Até amanhã.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'A calçada úmida parece mais larga quando o contorno dentro da sala não precisa mais gritar.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    case '013':
      return {
        completedEpisodeId: '013',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation:
          'A sineta de latão repousa quieta junto ao guardanapo dobrado. O Bode inclina a cabeça.',
        bodeFarewellLines: ['— Hoje bastou.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'Você sai para o ar frio da rua carregando a leveza rara de um não sem explicação.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    case '014':
      return {
        completedEpisodeId: '014',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation:
          'O Bode pousa a xícara marcada com cuidado na prateleira baixa, sem esconder a lasca.',
        bodeFarewellLines: ['— Até logo.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'As gotas escorrem pela vitrine escura enquanto você retorna devagar para casa.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    case '015':
      return {
        completedEpisodeId: '015',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation:
          'A faca pequena já está limpa e guardada. As duas pontas da corda repousam soltas junto à cadeira.',
        bodeFarewellLines: ['— Caminhe livre.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'O ar da rua parece entrar mais fundo depois que o nó se desfez sem estrondo.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    case '016':
      return {
        completedEpisodeId: '016',
        nextEpisodeId,
        farewellHeading: 'Saída da cafeteria',
        bodeFarewellObservation:
          'O lampião continua em fogo baixo junto ao balcão, iluminando apenas o necessário.',
        bodeFarewellLines: ['— A escada não fecha atrás de você.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'Na rua úmida, a memória do primeiro degrau de pedra acompanha o ritmo calmo dos passos.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    case '017':
      return {
        completedEpisodeId: '017',
        nextEpisodeId,
        farewellHeading: 'Antes da Câmara do Porão',
        bodeFarewellObservation:
          'A porta do porão permanece entreaberta sem tranca. O Bode aguarda junto ao limiar.',
        bodeFarewellLines: ['— Quando estiver pronto, o Espelho do Porão está lá embaixo.'],
        intervalHeading: 'Na soleira do Portal I',
        intervalProse: [
          'Todas as dezessete xícaras de Luz e Sombra ficaram sobre a madeira. O retorno conduz agora ao Espelho do Porão.',
        ],
        continuityTraces: [],
        returnButtonLabel: nextEpisodeId === 'ruptura_1' ? 'Descer ao Espelho do Porão' : returnLabel,
      };
    default: {
      const ep = getEpisode(activeId);
      return {
        completedEpisodeId: activeId,
        nextEpisodeId,
        farewellHeading: `Saída — ${ep.codeLabel}`,
        bodeFarewellObservation:
          'O Bode recolhe o bule e acompanha sua saída com um aceno breve.',
        bodeFarewellLines: ['— Até a próxima.'],
        intervalHeading: 'Lá fora, na chuva',
        intervalProse: [
          'A porta fecha-se com calma atrás de você. A chuva segue pela rua vazia diante da esquina sem placa.',
        ],
        continuityTraces: [],
        returnButtonLabel: returnLabel,
      };
    }
  }
}

export type MorningDepartureSettingKind =
  | 'table_room'
  | 'shelf_counter'
  | 'cellar_threshold'
  | 'doorway_crack'
  | 'cellar_surface';

export type MorningDepartureBackdropKey =
  | 'encontroFundo'
  | 'cenarioManha003'
  | 'porao'
  | 'portaBaixaAnimal011'
  | 'poraoDegraus016';

export interface MorningDepartureStaging {
  episodeId: EpisodeId;
  settingKind: MorningDepartureSettingKind;
  backdropKey: MorningDepartureBackdropKey;
  /** Quiet, concrete closing pose for Bode inside the café (never generic bodePorta) */
  bodePose: BodePose;
  bodeVariant: 'seated' | 'standing';
  bodeVisible: boolean;
  /** Understated concrete gesture Bode performs as the player prepares to leave */
  bodeGestureLabel: string;
  /** Morning-specific physical props visibly resting inside the café room during departure */
  materialElements: string[];
  /** Preserves Cup 006's post-vinyl silence strictly — never starts music to fill the room */
  preserveVinylSilence: boolean;
  /** Preserves Cup 007's closed cellar door & investigated lock architecture briefly before returning */
  doorClosedArchitecturePreserved: boolean;
  /** Persisted adult chair placement carried directly into 009 / 015 departures */
  persistedChairPosition: ChairPlacementKind009;
  /** Label for crossing the café exit door directly into the rain */
  exitDoorLabel: string;
}

/**
 * Resolves morning-specific in-café material departure staging (Portal I Consolidation — Items 11–14).
 * Keeps every farewell anchored inside the lived café space where the morning took place,
 * honoring Bode's quiet concrete actions and allowing exit directly through the café door.
 */
export function resolveMorningDepartureStaging(world: WorldState): MorningDepartureStaging {
  const episodeId = world.dramaturgia.activeEpisodeId;
  const persistedChairPosition = getPersistedChair009Position(world);

  switch (episodeId) {
    case '002':
      return {
        episodeId: '002',
        settingKind: 'table_room',
        backdropKey: 'encontroFundo',
        bodePose: 'repouso',
        bodeVariant: 'seated',
        bodeVisible: true,
        bodeGestureLabel: 'O Bode dobra o pano bordô manchado junto ao pires.',
        materialElements: ['folded_stained_cloth_002', 'resting_silver_spoon_002', 'resting_saucer'],
        preserveVinylSilence: false,
        doorClosedArchitecturePreserved: false,
        persistedChairPosition,
        exitDoorLabel: 'Atravessar a porta',
      };
    case '003':
      return {
        episodeId: '003',
        settingKind: 'shelf_counter',
        backdropKey: 'cenarioManha003',
        bodePose: 'repouso',
        bodeVariant: 'standing',
        bodeVisible: true,
        bodeGestureLabel: 'O Bode firma a rolha do frasco “Medo” e o devolve à estante.',
        materialElements: ['corked_medo_jar_shelf_003', 'cracked_cup_resting'],
        preserveVinylSilence: false,
        doorClosedArchitecturePreserved: false,
        persistedChairPosition,
        exitDoorLabel: 'Atravessar a porta',
      };
    case '006':
      return {
        episodeId: '006',
        settingKind: 'table_room',
        backdropKey: 'encontroFundo',
        bodePose: 'escuta',
        bodeVariant: 'standing',
        bodeVisible: true,
        bodeGestureLabel: 'Na sala em silêncio sem o disco, o Bode apoia as mãos no balcão.',
        materialElements: ['silent_gramophone_006', 'cracked_contrast_cup_006', 'brass_mirror_resting_006'],
        preserveVinylSilence: true,
        doorClosedArchitecturePreserved: false,
        persistedChairPosition,
        exitDoorLabel: 'Atravessar a porta',
      };
    case '007':
      return {
        episodeId: '007',
        settingKind: 'cellar_threshold',
        backdropKey: 'porao',
        bodePose: 'repouso',
        bodeVariant: 'standing',
        bodeVisible: false,
        bodeGestureLabel: 'A porta do porão permanece fechada no limiar enquanto você retorna ao salão.',
        materialElements: ['closed_cellar_door_007', 'black_lid_and_key_resting_007'],
        preserveVinylSilence: false,
        doorClosedArchitecturePreserved: true,
        persistedChairPosition,
        exitDoorLabel: 'Voltar pelo salão e sair',
      };
    case '009':
      return {
        episodeId: '009',
        settingKind: 'table_room',
        backdropKey: 'encontroFundo',
        bodePose: 'repouso',
        bodeVariant: 'seated',
        bodeVisible: true,
        bodeGestureLabel: 'A segunda xícara e a cadeira adulta seguem postas em silêncio.',
        materialElements: ['second_untouched_cup_009', 'persisted_adult_chair_009'],
        preserveVinylSilence: false,
        doorClosedArchitecturePreserved: false,
        persistedChairPosition,
        exitDoorLabel: 'Atravessar a porta',
      };
    case '011':
      return {
        episodeId: '011',
        settingKind: 'doorway_crack',
        backdropKey: 'portaBaixaAnimal011',
        bodePose: 'escuta',
        bodeVariant: 'standing',
        bodeVisible: false,
        bodeGestureLabel: 'A tigela de água permanece intacta perto da fresta, sem pressa.',
        materialElements: ['water_bowl_doorway_011', 'clean_cloth_doorway_011'],
        preserveVinylSilence: false,
        doorClosedArchitecturePreserved: false,
        persistedChairPosition,
        exitDoorLabel: 'Atravessar a porta devagar',
      };
    case '015':
      return {
        episodeId: '015',
        settingKind: 'table_room',
        backdropKey: 'encontroFundo',
        bodePose: 'repouso',
        bodeVariant: 'standing',
        bodeVisible: true,
        bodeGestureLabel: 'O Bode guarda a faca limpa; a xícara repousa livre da corda.',
        materialElements: ['knife_put_away_015', 'cord_free_cup_015', 'persisted_adult_chair_009'],
        preserveVinylSilence: false,
        doorClosedArchitecturePreserved: false,
        persistedChairPosition,
        exitDoorLabel: 'Atravessar a porta',
      };
    case '016':
      return {
        episodeId: '016',
        settingKind: 'cellar_surface',
        backdropKey: 'poraoDegraus016',
        bodePose: 'repouso',
        bodeVariant: 'standing',
        bodeVisible: true,
        bodeGestureLabel: 'O lampião arde baixo junto ao balcão e à passagem do porão.',
        materialElements: ['low_flame_lantern_016', 'cellar_passage_arch_016'],
        preserveVinylSilence: false,
        doorClosedArchitecturePreserved: false,
        persistedChairPosition,
        exitDoorLabel: 'Atravessar a porta',
      };
    case '017':
      return {
        episodeId: '017',
        settingKind: 'cellar_surface',
        backdropKey: 'poraoDegraus016',
        bodePose: 'direcionar_porta',
        bodeVariant: 'standing',
        bodeVisible: true,
        bodeGestureLabel: 'A porta do porão permanece entreaberta junto ao limiar.',
        materialElements: ['cellar_passage_arch_016', 'persisted_adult_chair_009'],
        preserveVinylSilence: false,
        doorClosedArchitecturePreserved: false,
        persistedChairPosition,
        exitDoorLabel: 'Atravessar a porta',
      };
    default:
      return {
        episodeId,
        settingKind: 'table_room',
        backdropKey: 'encontroFundo',
        bodePose: 'repouso',
        bodeVariant: 'seated',
        bodeVisible: true,
        bodeGestureLabel: 'O Bode recolhe o pires devagar e acena em silêncio.',
        materialElements: ['resting_saucer'],
        preserveVinylSilence: false,
        doorClosedArchitecturePreserved: false,
        persistedChairPosition,
        exitDoorLabel: 'Atravessar a porta',
      };
  }
}

