import {
  Encounter006State,
  Encounter010VoiceEventId,
  EpisodeId,
  PerspectiveId,
  VisitPhase,
  WorldState,
} from './types';

/**
 * Stage transform ratios matching `mapCupToStageCoords` (1000x750 logical -> 1600x900 stage):
 * dx_stage = 0.51 * dx_logical, dy_stage = 0.152 * dy_logical.
 * Effective porcelain saucer clearances prevent visual overlap of both cups (166x136 & 152x124 plates).
 */
export const CUP004_STAGE_SCALE_X = 0.51;
export const CUP004_STAGE_SCALE_Y = 0.152;
export const CUP004_MIN_STAGE_RX = 104;
export const CUP004_MIN_STAGE_RY = 40;
/** Horizontal equivalent logical separation (~204 logical units = 104 stage px saucer clearance) */
export const CUP004_MIN_SEPARATION_DIST = Math.ceil(CUP004_MIN_STAGE_RX / CUP004_STAGE_SCALE_X);
/** Clear visual correspondence threshold (~0.72+ clarity, never ambiguous while comfortably outside saucer overlap >= 1.0) */
export const CUP004_COMPARISON_MAX_STAGE_RATIO = 1.38;

export function computeCup004StageSeparationRatio(
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  const dxStage = (a.x - b.x) * CUP004_STAGE_SCALE_X;
  const dyStage = (a.y - b.y) * CUP004_STAGE_SCALE_Y;
  return Math.hypot(dxStage / CUP004_MIN_STAGE_RX, dyStage / CUP004_MIN_STAGE_RY);
}

/**
 * Resolves a non-overlapping tabletop position for either cup in Cup 004 against the other cup,
 * strictly preserving the stage-space saucer ellipse clearance even when near table boundaries.
 */
export function resolveNonOverlappingCupPosition004(
  desired: { x: number; y: number },
  anchor: { x: number; y: number },
  bounds: { xMin: number; xMax: number; yMin: number; yMax: number }
): { x: number; y: number } {
  const clamped = {
    x: Math.max(bounds.xMin, Math.min(bounds.xMax, Math.round(desired.x))),
    y: Math.max(bounds.yMin, Math.min(bounds.yMax, Math.round(desired.y))),
  };
  if (computeCup004StageSeparationRatio(clamped, anchor) >= 1) {
    return clamped;
  }

  const dxStage = (clamped.x - anchor.x) * CUP004_STAGE_SCALE_X;
  const dyStage = (clamped.y - anchor.y) * CUP004_STAGE_SCALE_Y;
  const baseAngle =
    Math.hypot(dxStage, dyStage) > 0.001
      ? Math.atan2(dyStage / CUP004_MIN_STAGE_RY, dxStage / CUP004_MIN_STAGE_RX)
      : 0;

  // Search perimeter points on the non-overlap ellipse (preferring closest angle to user intent)
  // so table clamping NEVER collapses the two saucers back into overlap.
  const margin = 1.02;
  let bestCandidate: { x: number; y: number } | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let step = 0; step < 72; step += 1) {
    const offset = step === 0 ? 0 : (step % 2 === 1 ? 1 : -1) * Math.ceil(step / 2) * (Math.PI / 36);
    const theta = baseAngle + offset;
    const candX = Math.round(anchor.x + (Math.cos(theta) * CUP004_MIN_STAGE_RX * margin) / CUP004_STAGE_SCALE_X);
    const candY = Math.round(anchor.y + (Math.sin(theta) * CUP004_MIN_STAGE_RY * margin) / CUP004_STAGE_SCALE_Y);
    if (
      candX < bounds.xMin ||
      candX > bounds.xMax ||
      candY < bounds.yMin ||
      candY > bounds.yMax
    ) {
      continue;
    }
    if (computeCup004StageSeparationRatio({ x: candX, y: candY }, anchor) < 1) {
      continue;
    }
    const distToDesired = Math.hypot(candX - clamped.x, candY - clamped.y);
    if (distToDesired < bestScore) {
      bestScore = distToDesired;
      bestCandidate = { x: candX, y: candY };
    }
  }

  if (bestCandidate) {
    return bestCandidate;
  }

  // Absolute fallback: push to whichever horizontal side of anchor has more room inside bounds
  const roomRight = bounds.xMax - anchor.x;
  const roomLeft = anchor.x - bounds.xMin;
  const fallbackX =
    roomRight >= roomLeft
      ? Math.min(bounds.xMax, Math.round(anchor.x + CUP004_MIN_SEPARATION_DIST + 4))
      : Math.max(bounds.xMin, Math.round(anchor.x - CUP004_MIN_SEPARATION_DIST - 4));
  return { x: fallbackX, y: clamped.y };
}

/**
 * Evaluates Cup 004's live visual reflection correspondence in stage space.
 * Strictly separates narrative discovery memory (`enc.cupsCompared`) from the live
 * visual condition (`correspondenceStrength`): pulling the cups apart reduces visual
 * correspondence naturally even if the discovery was already recorded.
 * Never anticipates the familiar trace during disdain (phase 1) or envy (phase 2).
 */
export function evaluateCup004Correspondence(world: WorldState): {
  canRevealFamiliarTrace: boolean;
  distanceBetweenCups: number;
  stageSeparationRatio: number;
  inComparisonRange: boolean;
  /** 0..1 live continuous visual clarity of the shared reflection correspondence */
  correspondenceStrength: number;
} {
  const enc = world.encounter004;
  const playerCup = world.tableObjects.xicara;
  const secondCup = enc.secondCupPos ?? { x: 645, y: 455 };
  const distanceBetweenCups = Math.hypot(secondCup.x - playerCup.x, secondCup.y - playerCup.y);
  const stageSeparationRatio = Number(
    computeCup004StageSeparationRatio(secondCup, playerCup).toFixed(3)
  );

  // Never anticipate the familiar trace during disdain (phase 1) or envy (phase 2)
  const canRevealFamiliarTrace =
    enc.reflectionPhase >= 3 ||
    enc.stepId === 'm004_reflexo_traco' ||
    enc.stepId === 'm004_comparacao' ||
    enc.stepId === 'm004_silencio_livre';

  // Side-by-side comparison range: within 1.38x saucer clearance so reflection match is visually clear (>= 0.72) before registering
  const inComparisonRange = stageSeparationRatio <= CUP004_COMPARISON_MAX_STAGE_RATIO;
  if (!canRevealFamiliarTrace) {
    return {
      canRevealFamiliarTrace: false,
      distanceBetweenCups,
      stageSeparationRatio,
      inComparisonRange,
      correspondenceStrength: 0,
    };
  }

  // Smooth live ramp from ratio 2.25 (far apart -> 0) down to 1.05 (flush side-by-side -> 1.0)
  const raw = (2.25 - stageSeparationRatio) / (2.25 - 1.05);
  const clamped = Math.max(0, Math.min(1, raw));
  return {
    canRevealFamiliarTrace: true,
    distanceBetweenCups,
    stageSeparationRatio,
    inComparisonRange,
    correspondenceStrength: Number(clamped.toFixed(2)),
  };
}

export function isCup004CorrespondenceReady(world: WorldState): boolean {
  return Boolean(world.encounter004.cupsCompared);
}

/**
 * Determines which porcelain perspective of Cup 006 is currently visible for a given rotation angle:
 * - 'exterior_white': smooth white outer glaze facing front (315..45 or 0..55 / 305..360)
 * - 'rim_contrast': oblique view showing both white outer rim and dark inner rim (55..135 or 225..305)
 * - 'interior_dark': tilted/rotated angle revealing the dark interior depth (135..225)
 */
export type ContrastCupPerspective006 = 'exterior_white' | 'rim_contrast' | 'interior_dark';

export function resolveContrastCupPerspective006(angleDeg: number): ContrastCupPerspective006 {
  const norm = ((angleDeg % 360) + 360) % 360;
  if (norm >= 125 && norm <= 235) return 'interior_dark';
  if (norm >= 55 && norm <= 305) return 'rim_contrast';
  return 'exterior_white';
}

export type MirrorPerspective006 = 'serene_forehead' | 'tense_jaw' | 'softened_whole';

export function resolveMirrorPerspective006(
  angleDeg: number,
  expression: Encounter006State['mirrorExpression']
): MirrorPerspective006 {
  if (expression === 'softened_honest') return 'softened_whole';
  const norm = ((angleDeg % 360) + 360) % 360;
  // Tilting mirror into the candid angle (roughly 55..175 or 210..320) exposes the tense jaw beneath the serene forehead
  if ((norm >= 55 && norm <= 175) || (norm >= 210 && norm <= 320)) {
    return 'tense_jaw';
  }
  return 'serene_forehead';
}

/**
 * Checks whether the player has genuinely observed complementary surfaces in Cup 006
 * (both exterior and dark interior + mirror jaw reflection), rather than a single arbitrary click.
 * Preserves legacy save compatibility when `observedCupPerspectives` / `mirrorJawObserved` are undefined,
 * while strictly refusing to auto-mark `interior_dark` as seen in fresh games.
 */
export function isCup006FullInspectionReady(enc: Encounter006State): {
  exteriorSeen: boolean;
  rimSeen: boolean;
  interiorSeen: boolean;
  exteriorAndInteriorSeen: boolean;
  mirrorSeen: boolean;
  cupPerspectivesSeen: number;
  allComplementarySurfacesSeen: boolean;
} {
  const isLegacyCupSave = enc.observedCupPerspectives === undefined;
  const seen = enc.observedCupPerspectives ?? [];
  const exteriorSeen = isLegacyCupSave
    ? enc.cupInspected
    : seen.includes('exterior_white') || seen.includes('rim_contrast');
  const rimSeen = isLegacyCupSave ? enc.cupInspected : seen.includes('rim_contrast');
  const interiorSeen = isLegacyCupSave ? enc.cupInspected : seen.includes('interior_dark');

  const isLegacyMirrorSave = enc.mirrorJawObserved === undefined;
  const mirrorSeen = isLegacyMirrorSave ? enc.mirrorInspected : Boolean(enc.mirrorJawObserved);

  const cupPerspectivesSeen = isLegacyCupSave
    ? enc.cupInspected
      ? 2
      : 0
    : seen.length;

  return {
    exteriorSeen,
    rimSeen,
    interiorSeen,
    exteriorAndInteriorSeen: exteriorSeen && interiorSeen,
    mirrorSeen,
    cupPerspectivesSeen,
    allComplementarySurfacesSeen: exteriorSeen && interiorSeen && mirrorSeen,
  };
}

/**
 * Computes a positive rotation delta guiding Cup 006 smoothly to the next UNOBSERVED porcelain perspective
 * (`rim_contrast` -> `interior_dark` -> `exterior_white`) instead of applying a blind fixed increment.
 */
export function getNextUnobservedCupAngleDelta006(enc: Encounter006State): number {
  const seen = enc.observedCupPerspectives ?? [];
  const currentNorm = ((enc.cupAngle % 360) + 360) % 360;
  const currentPerspective = resolveContrastCupPerspective006(currentNorm);

  let targetAngle: number;
  if (!seen.includes('rim_contrast') && currentPerspective !== 'rim_contrast') {
    targetAngle = 92;
  } else if (!seen.includes('interior_dark') && currentPerspective !== 'interior_dark') {
    targetAngle = 180;
  } else if (!seen.includes('exterior_white') && currentPerspective !== 'exterior_white') {
    targetAngle = 16;
  } else {
    // All perspectives observed: gently rotate into the next distinct perspective for inspection
    targetAngle =
      currentPerspective === 'exterior_white'
        ? 92
        : currentPerspective === 'rim_contrast'
          ? 180
          : 16;
  }

  const rawDelta = (targetAngle - currentNorm + 360) % 360;
  return rawDelta < 18 ? rawDelta + 90 : rawDelta;
}

/**
 * Computes a gentle tilt delta guiding Cup 006's smudged mirror into the unobserved jaw-revealing angle.
 */
export function getNextUnobservedMirrorAngleDelta006(enc: Encounter006State): number {
  const currentNorm = ((enc.mirrorAngle % 360) + 360) % 360;
  const currentPerspective = resolveMirrorPerspective006(currentNorm, enc.mirrorExpression);
  if (currentPerspective !== 'tense_jaw' && !enc.mirrorJawObserved) {
    const rawDelta = (108 - currentNorm + 360) % 360;
    return rawDelta < 15 ? 48 : rawDelta;
  }
  return 34;
}

/**
 * Origin snapshot for an active progressive-help assisted sequence.
 * Checked before every scheduled step so manual manipulation, episode transitions,
 * visit phase changes, or incompatible perspective switches cancel stale steps cleanly.
 */
export interface AssistedSequenceOrigin {
  runId: number;
  episodeId: EpisodeId;
  perspective: PerspectiveId;
  visitPhase: VisitPhase;
}

export function shouldApplyAssistedStep(
  origin: AssistedSequenceOrigin,
  currentRunId: number,
  world: WorldState,
  options?: { allowPerspectiveChange?: boolean }
): boolean {
  if (origin.runId !== currentRunId) return false;
  if (world.dramaturgia.activeEpisodeId !== origin.episodeId) return false;
  if (world.visit.phase !== origin.visitPhase) return false;
  if (!options?.allowPerspectiveChange && world.perspective !== origin.perspective) {
    return false;
  }
  return true;
}

/**
 * Grab-offset preservation for direct pointer manipulation (§2):
 * Records the offset between the object's anchor position and the pointer down coordinate,
 * so dragging starts smoothly from where the player actually touched the object without jumping.
 */
export function computeGrabOffset(
  objectPos: { x: number; y: number },
  pointerPos: { x: number; y: number }
): { dx: number; dy: number } {
  return {
    dx: objectPos.x - pointerPos.x,
    dy: objectPos.y - pointerPos.y,
  };
}

export function applyGrabOffset(
  pointerPos: { x: number; y: number },
  offset: { dx: number; dy: number },
  bounds?: { xMin: number; xMax: number; yMin: number; yMax: number }
): { x: number; y: number } {
  const rawX = pointerPos.x + offset.dx;
  const rawY = pointerPos.y + offset.dy;
  if (!bounds) {
    return { x: rawX, y: rawY };
  }
  return {
    x: Math.max(bounds.xMin, Math.min(bounds.xMax, rawX)),
    y: Math.max(bounds.yMin, Math.min(bounds.yMax, rawY)),
  };
}

/**
 * Progressive material wear stage for Cup 005's fine paper napkin (§26):
 * Guarantees the napkin visibly stains, creases, and frays during wiping before tearing.
 */
export type Cup005NapkinWearStage = 'dry' | 'stained' | 'creased' | 'fraying' | 'torn';

export function resolveCup005NapkinWearStage(
  wipeProgress: number,
  napkinState: 'intact' | 'torn_sticky'
): Cup005NapkinWearStage {
  if (napkinState === 'torn_sticky' || wipeProgress >= 0.88) return 'torn';
  if (wipeProgress >= 0.6) return 'fraying';
  if (wipeProgress >= 0.32) return 'creased';
  if (wipeProgress >= 0.08) return 'stained';
  return 'dry';
}

/**
 * Accessible spatial & acoustic quality descriptor for Cup 010's 5 off-stage sound events (§31).
 * Enables following origin, proximity, timbre, and sequence order without audio or stereo.
 */
export interface Cup010AccessibleSoundDescriptor {
  originLabel: string;
  qualityLabel: string;
  sequenceLabel: string;
  stepNumber: number;
  totalSteps: 5;
}

const CUP010_EVENT_DESCRIPTORS: Record<
  Encounter010VoiceEventId,
  { stepNumber: number; qualityFar: string; qualityNear: string }
> = {
  scratch: {
    stepNumber: 1,
    qualityFar: 'Atrito seco e lento na madeira, abafado à distância',
    qualityNear: 'Atrito lento de unha ou madeira rente ao painel baixo',
  },
  nao: {
    stepNumber: 2,
    qualityFar: 'Voz baixa e cansada atravessando a porta fechada',
    qualityNear: 'Voz seca e exausta logo atrás da madeira',
  },
  chega: {
    stepNumber: 3,
    qualityFar: 'Sussurro contido e fatigado, vindo da soleira',
    qualityNear: 'Fala breve e pesada, quase sem ar, atrás do batente',
  },
  eu_avisei: {
    stepNumber: 4,
    qualityFar: 'Timbre antigo e abafado, sem pressa nem grito',
    qualityNear: 'Voz antiga e cansada encostada à porta baixa',
  },
  final_knock: {
    stepNumber: 5,
    qualityFar: 'Uma única batida surda na madeira, seguida de silêncio',
    qualityNear: 'Impacto seco e único no painel baixo; depois, silêncio completo',
  },
};

export function describeCup010SoundEvent(
  eventId: Encounter010VoiceEventId | null,
  spatialZone: 'table' | 'behind_chair_door'
): Cup010AccessibleSoundDescriptor {
  const isNear = spatialZone === 'behind_chair_door';
  const originLabel = isNear
    ? 'Próximo à madeira · atrás da porta baixa'
    : 'Abafado à distância · atrás da porta baixa';
  if (!eventId) {
    return {
      originLabel,
      qualityLabel: isNear
        ? 'Silêncio atento rente à porta fechada'
        : 'Som contido atrás da cadeira vazia',
      sequenceLabel: 'Escuta na soleira',
      stepNumber: 0,
      totalSteps: 5,
    };
  }
  const meta = CUP010_EVENT_DESCRIPTORS[eventId];
  return {
    originLabel,
    qualityLabel: isNear ? meta.qualityNear : meta.qualityFar,
    sequenceLabel: `Sinal ${meta.stepNumber} de 5`,
    stepNumber: meta.stepNumber,
    totalSteps: 5,
  };
}

export type MarkedCupPerspective014 = 'marked_front' | 'oblique_transition' | 'intact_front';

/**
 * Coherent cylindrical projection of Cup 014's marked porcelain (BLOCO B #9).
 * The chip, hairline crack, and old stain stay physically fixed at 0° on the cup rim,
 * while the handle stays physically fixed at +90° — smoothly orbiting as the player turns the cup.
 */
export function resolveMarkedCupPerspective014(angleDeg: number): {
  perspective: MarkedCupPerspective014;
  normAngle: number;
  /** -1 (far left rim) .. 0 (center) .. +1 (far right rim) */
  chipSin: number;
  /** +1 (directly facing viewer) .. -1 (opposite far rim) */
  chipCos: number;
  /** True when the chip sits on the front-facing arc of the rim */
  chipOnFrontArc: boolean;
  /** 0..1 visual prominence of the chip/crack on the visible porcelain face */
  chipFrontOpacity: number;
  /** 0..1 subtle visibility of the chip on the opposite far rim when intact side faces viewer */
  chipBackRimHint: number;
  /** Handle horizontal side (-1 left .. +1 right) and whether it passes behind the cup body */
  handleSin: number;
  handleBehindBody: boolean;
} {
  const normAngle = ((angleDeg % 360) + 360) % 360;
  const rad = (normAngle * Math.PI) / 180;
  const chipSin = Number(Math.sin(rad).toFixed(3));
  const chipCos = Number(Math.cos(rad).toFixed(3));
  const handleRad = ((normAngle + 90) * Math.PI) / 180;
  const handleSin = Number(Math.sin(handleRad).toFixed(3));
  const handleBehindBody = Math.cos(handleRad) < -0.15;

  const perspective: MarkedCupPerspective014 =
    normAngle >= 120 && normAngle <= 240
      ? 'intact_front'
      : normAngle <= 60 || normAngle >= 300
        ? 'marked_front'
        : 'oblique_transition';

  const chipOnFrontArc = chipCos > -0.12;
  const chipFrontOpacity = chipOnFrontArc
    ? Number(Math.max(0, Math.min(1, (chipCos + 0.12) / 1.12)).toFixed(2))
    : 0;
  const chipBackRimHint =
    !chipOnFrontArc ? Number(Math.max(0.18, Math.min(0.68, Math.abs(chipCos) * 0.65)).toFixed(2)) : 0;

  return {
    perspective,
    normAngle,
    chipSin,
    chipCos,
    chipOnFrontArc,
    chipFrontOpacity,
    chipBackRimHint,
    handleSin,
    handleBehindBody,
  };
}

export type PerspectiveTransitionDirection = 'forward' | 'back' | 'left' | 'right' | 'down' | 'up';

export type ArchitecturalAnchorKey =
  | 'ruaChuvosa'
  | 'sala'
  | 'cafeteriaHabitada'
  | 'bancada'
  | 'porao'
  | 'poraoDegraus016'
  | 'espelhoPoraoR1';

export interface PerspectiveTransitionSpec {
  from: string;
  to: string;
  direction: PerspectiveTransitionDirection;
  /** CSS linear-gradient sweep direction echoing physical architectural movement */
  gradientAngle: string;
  /** Subtle parallax offset applied briefly during displacement */
  shiftTransform: string;
  /** Painted architectural room plate being departed so the transition conveys real spatial displacement */
  sourceAnchorAsset: ArchitecturalAnchorKey;
  /** Shared architectural focal point (doorway, table, counter, cellar steps) used as CSS transform-origin */
  focalOrigin: string;
  /** Directional camera travel transform on the departing architectural layer */
  departTransform: string;
  /** Architectural corridor descriptor connecting the two views */
  architecturalBridge: string;
  /** Duration in ms */
  durationMs: number;
}

function resolveAnchorAssetForPerspective(perspective: string): ArchitecturalAnchorKey {
  switch (perspective) {
    case 'rua':
      return 'ruaChuvosa';
    case 'sala':
      return 'sala';
    case 'bancada':
      return 'bancada';
    case 'limiar':
      return 'porao';
    case 'porao':
      return 'poraoDegraus016';
    case 'camara':
      return 'espelhoPoraoR1';
    case 'mesa':
    default:
      return 'cafeteriaHabitada';
  }
}

/**
 * Maps architectural transitions between café perspectives to real spatial displacement
 * anchored on shared architectural landmarks (doorway, table, counter, cellar door, steps),
 * never collapsing into a generic flat dark fade (BLOCO III #16).
 */
export function resolvePerspectiveTransition(
  from: string,
  to: string
): PerspectiveTransitionSpec {
  let direction: PerspectiveTransitionDirection = 'forward';
  let focalOrigin = '50% 50%';
  let departTransform = 'scale(1.06) translate3d(0, -4px, 0)';
  let architecturalBridge = 'salao_mesa';

  if (from === 'rua' && to !== 'rua') {
    direction = 'forward';
    focalOrigin = '54% 56%';
    departTransform = 'scale(1.09) translate3d(-10px, -4px, 0)';
    architecturalBridge = 'entrada_salao';
  } else if (to === 'rua' && from !== 'rua') {
    direction = 'back';
    focalOrigin = '52% 54%';
    departTransform = 'scale(0.95) translate3d(8px, 4px, 0)';
    architecturalBridge = 'salao_entrada';
  } else if (from === 'limiar' && to === 'porao') {
    direction = 'down';
    focalOrigin = '62% 68%';
    departTransform = 'scale(1.08) translate3d(-8px, -24px, 0)';
    architecturalBridge = 'soleira_escadaria';
  } else if (from === 'porao' && to === 'camara') {
    direction = 'down';
    focalOrigin = '50% 54%';
    departTransform = 'scale(1.08) translate3d(0, -22px, 0)';
    architecturalBridge = 'escadaria_camara';
  } else if (to === 'limiar' || to === 'porao') {
    direction = 'forward';
    focalOrigin = '82% 54%';
    departTransform = 'scale(1.09) translate3d(-26px, -6px, 0)';
    architecturalBridge = 'salao_porta_porao';
  } else if (from === 'limiar' || from === 'porao') {
    direction = 'back';
    focalOrigin = '50% 42%';
    departTransform = 'scale(0.95) translate3d(18px, 12px, 0)';
    architecturalBridge = 'porta_porao_salao';
  } else if (from === 'mesa' && to === 'bancada') {
    direction = 'left';
    focalOrigin = '18% 50%';
    departTransform = 'translate3d(44px, 0, 0) scale(1.02)';
    architecturalBridge = 'mesa_bancada';
  } else if (from === 'bancada' && to === 'mesa') {
    direction = 'right';
    focalOrigin = '82% 52%';
    departTransform = 'translate3d(-44px, 0, 0) scale(1.02)';
    architecturalBridge = 'bancada_mesa';
  } else if (from === 'sala' && to === 'bancada') {
    direction = 'left';
    focalOrigin = '24% 48%';
    departTransform = 'translate3d(38px, 0, 0) scale(1.03)';
    architecturalBridge = 'salao_bancada';
  } else if (from === 'bancada' && to === 'sala') {
    direction = 'right';
    focalOrigin = '78% 48%';
    departTransform = 'translate3d(-38px, 0, 0) scale(1.03)';
    architecturalBridge = 'bancada_salao';
  } else if (from === 'sala' && to === 'mesa') {
    direction = 'forward';
    focalOrigin = '48% 58%';
    departTransform = 'scale(1.08) translate3d(0, -8px, 0)';
    architecturalBridge = 'salao_mesa';
  } else if (from === 'mesa' && to === 'sala') {
    direction = 'back';
    focalOrigin = '50% 56%';
    departTransform = 'scale(0.95) translate3d(0, 8px, 0)';
    architecturalBridge = 'mesa_salao';
  }

  const map: Record<
    PerspectiveTransitionDirection,
    { gradientAngle: string; shiftTransform: string; durationMs: number }
  > = {
    forward: {
      gradientAngle: '180deg',
      shiftTransform: 'scale(1.018)',
      durationMs: 300,
    },
    back: {
      gradientAngle: '0deg',
      shiftTransform: 'scale(0.986)',
      durationMs: 280,
    },
    left: {
      gradientAngle: '90deg',
      shiftTransform: 'translateX(14px)',
      durationMs: 270,
    },
    right: {
      gradientAngle: '270deg',
      shiftTransform: 'translateX(-14px)',
      durationMs: 270,
    },
    down: {
      gradientAngle: '180deg',
      shiftTransform: 'translateY(-12px) scale(1.015)',
      durationMs: 320,
    },
    up: {
      gradientAngle: '0deg',
      shiftTransform: 'translateY(12px) scale(0.99)',
      durationMs: 290,
    },
  };

  return {
    from,
    to,
    direction,
    sourceAnchorAsset: resolveAnchorAssetForPerspective(from),
    focalOrigin,
    departTransform,
    architecturalBridge,
    ...map[direction],
  };
}

export interface PersistentCafePOIState {
  showMedoShelfJar: boolean;
  medoShelfWhisper: string;
  showAdultChair: boolean;
  adultChairWhisper: string;
  showCellarDoorRegion: boolean;
  cellarDoorWhisper: string;
}

/**
 * Resolves optional, non-blocking persistent environmental Points of Interest (BLOCO III #17)
 * so previously encountered objects and regions remain quietly observable inside the café
 * without mutating progression or creating secondary quests.
 */
export function resolvePersistentCafePOIs(
  world: WorldState,
  episodeId: EpisodeId
): PersistentCafePOIState {
  const completed = new Set(world.dramaturgia.completedEpisodes);

  const showMedoShelfJar =
    episodeId !== '003' && Boolean(world.dramaturgia.medoLabeled);

  const medoShelfWhisper =
    completed.has('016')
      ? 'Na estante ao fundo, o frasco escuro conserva o rótulo manuscrito “Medo” — o mesmo gesto guardado também lá embaixo.'
      : 'Na estante ao fundo, o frasco escuro conserva o rótulo manuscrito “Medo” em seu lugar.';

  // Adult chair is narratively authorized once Cup 004 or Cup 009 has established it;
  // omitted on mornings where a scripted interactive adult chair already occupies the scene (004, 009, 010, 015, 017)
  const scriptedChairEpisodes = new Set<EpisodeId>(['004', '009', '010', '015', '017']);
  const showAdultChair =
    !scriptedChairEpisodes.has(episodeId) &&
    (completed.has('004') || completed.has('009'));

  const adultChairWhisper = completed.has('009')
    ? 'A cadeira adulta permanece posta junto à mesa, com o lugar aberto e sem pressa de ser ocupado.'
    : 'A cadeira adulta vazia continua encostada junto à mesa, intacta desde a manhã das duas xícaras.';

  // Cellar door region becomes quietly observable once noticed (after 001/003 or medoLabeled);
  // omitted on mornings whose own interactive door stage controls occupy DOOR_STAGE_RECT (007, 016, 017)
  const scriptedDoorEpisodes = new Set<EpisodeId>(['007', '016', '017']);
  const showCellarDoorRegion =
    !scriptedDoorEpisodes.has(episodeId) &&
    (completed.has('001') || completed.has('003') || Boolean(world.dramaturgia.medoLabeled));

  const cellarDoorWhisper = completed.has('016')
    ? 'A porta arqueada do porão permanece fechada no fundo do salão; atrás dela, os degraus de pedra ainda guardam o cheiro de umidade.'
    : completed.has('007')
      ? 'A porta arqueada do porão continua ali, imóvel no fundo da sala, com a fechadura silenciosa desde a manhã da chave.'
      : world.dramaturgia.medoLabeled
        ? 'A porta arqueada ao fundo parece mais nítida na penumbra desde que o nome “Medo” foi escrito.'
        : 'Ao fundo do salão, uma porta arqueada de madeira escura permanece fechada na sombra.';

  return {
    showMedoShelfJar,
    medoShelfWhisper,
    showAdultChair,
    adultChairWhisper,
    showCellarDoorRegion,
    cellarDoorWhisper,
  };
}




