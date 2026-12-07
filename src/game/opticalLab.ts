/**
 * Reusable Optical Light & Shadow Lab (§8).
 *
 * Connects overhead lamp, burgundy cloth occlusion, candle flame, brass mirror,
 * silver spoon, and porcelain surfaces into a continuous contemplative light/shadow study.
 * Zero right/wrong puzzle grading, zero timers — pure material observation & free experimentation.
 */

export interface OpticalLabState {
  overheadOn: boolean;
  /** 0 = lamp bright/unfiltered, 1 = burgundy cloth fully draped over lamp */
  clothOcclusion: number;
  candleLit: boolean;
  /** Candle horizontal orbital angle around tabletop center (-180..180 deg) */
  candleAngleDeg: number;
  /** Brass mirror orientation (0..359 deg) */
  mirrorAngleDeg: number;
  /** Silver spoon orientation (0..359 deg) */
  spoonAngleDeg: number;
  /** Porcelain cup distance from candle (0 = close, 1 = far) */
  porcelainProximity: number;
}

export interface OpticalLabEvaluation {
  /** 0..1 harsh overhead glare intensity */
  glareIntensity: number;
  /** 0..1 warm amber candle dominance */
  warmthBalance: number;
  /** Primary cast shadow direction in degrees (opposite dominant light source) */
  shadowDirectionDeg: number;
  /** Shadow stretch multiplier (0.5..2.2) */
  shadowLengthFactor: number;
  /** 0..1 softness of shadow edge (increases under cloth filtering & warm candle) */
  shadowSoftness: number;
  /** 0..1 mirror-to-porcelain grazing reflection coherence */
  reflectionClarity: number;
  /** 0..1 spoon specular highlight strength */
  spoonGlint: number;
  /** Poetic, purely sensory summary of the current light composition */
  atmosphereLabel: string;
  /** Subtle sensory observations of light, shadow, and reflection */
  sensoryObservation: string;
}

export const DEFAULT_OPTICAL_LAB_STATE: OpticalLabState = {
  overheadOn: true,
  clothOcclusion: 0.35,
  candleLit: true,
  candleAngleDeg: -38,
  mirrorAngleDeg: 132,
  spoonAngleDeg: -24,
  porcelainProximity: 0.55,
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function norm360(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function shortestAngularDiff(a: number, b: number): number {
  const diff = Math.abs(norm360(a) - norm360(b));
  return diff > 180 ? 360 - diff : diff;
}

export function evaluateOpticalLab(state: OpticalLabState): OpticalLabEvaluation {
  const occlusion = clamp01(state.clothOcclusion);
  const prox = clamp01(state.porcelainProximity);

  const overheadStrength = state.overheadOn ? Math.max(0.08, 1 - occlusion * 0.86) : 0;
  const candleStrength = state.candleLit ? 0.42 + (1 - prox) * 0.48 : 0;

  const glareIntensity = Number(
    clamp01(overheadStrength * (1 - occlusion * 0.52) * (state.candleLit ? 0.92 : 1)).toFixed(3)
  );
  const totalLight = Math.max(0.05, overheadStrength + candleStrength);
  const warmthBalance = Number(
    clamp01((candleStrength + occlusion * overheadStrength * 0.65) / totalLight).toFixed(3)
  );

  // Dominant cast shadow opposes the candle when candle leads, or leans gently away from overhead
  const shadowDirectionDeg = state.candleLit
    ? Math.round(norm360(state.candleAngleDeg + 180))
    : 155;

  const shadowLengthFactor = Number(
    (state.candleLit ? 0.9 + prox * 1.15 : 0.55 + occlusion * 0.45).toFixed(2)
  );
  const shadowSoftness = Number(
    clamp01(0.2 + occlusion * 0.55 + (state.candleLit ? 0.22 : 0)).toFixed(3)
  );

  // Mirror alignment gently catches either candle or filtered overhead toward porcelain
  const mirrorAngle = norm360(state.mirrorAngleDeg);
  const spoonAngle = norm360(state.spoonAngleDeg);
  const mirrorAlignment = 1 - shortestAngularDiff(mirrorAngle, norm360(state.candleAngleDeg + 165)) / 180;
  const spoonAlignment = 1 - shortestAngularDiff(spoonAngle, norm360(state.candleAngleDeg + 42)) / 180;

  const reflectionClarity = Number(
    clamp01(
      (0.25 + mirrorAlignment * 0.58) *
        (1 - glareIntensity * 0.52) *
        (state.candleLit || state.overheadOn ? 1 : 0.25)
    ).toFixed(3)
  );

  const spoonGlint = Number(
    clamp01(spoonAlignment * (overheadStrength * 0.72 + candleStrength * 0.58)).toFixed(3)
  );

  let atmosphereLabel = 'Penumbra equilibrada';
  let sensoryObservation =
    'Luz e sombra dividem a superfície do carvalho sem pressa, revelando grãos discretos na madeira.';

  if (!state.overheadOn && !state.candleLit) {
    atmosphereLabel = 'Escuro de chuva';
    sensoryObservation =
      'Apenas o cinza úmido da janela toca as bordas da porcelana; as sombras se confundem com a mesa.';
  } else if (glareIntensity > 0.68) {
    atmosphereLabel = 'Clarão branco direto';
    sensoryObservation =
      'A lâmpada descoberta recorta sombras curtas e endurece o brilho sobre a prata da colher.';
  } else if (occlusion >= 0.72 && state.candleLit) {
    atmosphereLabel = 'Âmbar filtrado sob tecido bordô';
    sensoryObservation =
      'O pano filtra o branco frio; a chama da vela alonga sombras suaves que respiram ao redor da xícara.';
  } else if (reflectionClarity >= 0.62) {
    atmosphereLabel = 'Reflexo sereno no latão e na porcelana';
    sensoryObservation =
      'O espelho devolve uma faixa morna de luz rasa que desenha o contorno do café sem ofuscar.';
  } else if (state.candleLit && !state.overheadOn) {
    atmosphereLabel = 'Vigília à luz de vela';
    sensoryObservation =
      'A chama isolada cria um halo íntimo; o resto da sala recua para um azul-ardósia silencioso.';
  }

  return {
    glareIntensity,
    warmthBalance,
    shadowDirectionDeg,
    shadowLengthFactor,
    shadowSoftness,
    reflectionClarity,
    spoonGlint,
    atmosphereLabel,
    sensoryObservation,
  };
}

export const OPTICAL_LAB_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  state: OpticalLabState;
}> = [
  {
    id: 'clarao_cru',
    label: 'Clarão da lâmpada',
    state: {
      overheadOn: true,
      clothOcclusion: 0,
      candleLit: false,
      candleAngleDeg: -35,
      mirrorAngleDeg: 110,
      spoonAngleDeg: 8,
      porcelainProximity: 0.65,
    },
  },
  {
    id: 'pano_bordo',
    label: 'Pano bordô e vela',
    state: {
      overheadOn: true,
      clothOcclusion: 0.88,
      candleLit: true,
      candleAngleDeg: -42,
      mirrorAngleDeg: 128,
      spoonAngleDeg: -22,
      porcelainProximity: 0.42,
    },
  },
  {
    id: 'so_vela',
    label: 'Apenas chama baixa',
    state: {
      overheadOn: false,
      clothOcclusion: 1,
      candleLit: true,
      candleAngleDeg: -58,
      mirrorAngleDeg: 144,
      spoonAngleDeg: -16,
      porcelainProximity: 0.35,
    },
  },
  {
    id: 'penumbra_chuva',
    label: 'Meia-luz da janela',
    state: {
      overheadOn: false,
      clothOcclusion: 0.5,
      candleLit: false,
      candleAngleDeg: 0,
      mirrorAngleDeg: 135,
      spoonAngleDeg: -30,
      porcelainProximity: 0.6,
    },
  },
];

// ---------------------------------------------------------------------------
// Unified Scene <-> Notebook Optical Bridge & Visual Discoveries (§2)
// ---------------------------------------------------------------------------

import type { WorldState } from './types';

export type OpticalVisualDiscoveryId =
  | 'brilho_prata_raso'
  | 'halo_bordo'
  | 'espelho_dupla_chama'
  | 'penumbra_silenciosa';

export interface OpticalVisualDiscovery {
  id: OpticalVisualDiscoveryId;
  title: string;
  poeticCue: string;
  accentHex: string;
}

/**
 * Derives the live OpticalLabState directly from the real physical objects on the café tabletop
 * (`vela`, `pano`, `espelho`, `colher`, `xicara`, and overhead lamp controls), guaranteeing
 * ONE single source of truth shared between the scene and the Caderno (§2).
 */
export function deriveOpticalLabFromTable(world: WorldState): OpticalLabState {
  const vela = world.tableObjects.vela;
  const xicara = world.tableObjects.xicara;
  const espelho = world.tableObjects.espelho;
  const colher = world.tableObjects.colher;
  const pano = world.tableObjects.pano;

  const dx = vela.x - xicara.x;
  const dy = vela.y - xicara.y;
  const dist = Math.hypot(dx, dy);
  const candleAngleDeg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
  const porcelainProximity = Number(
    clamp01((dist - 90) / 360).toFixed(2)
  );

  // Cloth occlusion combines explicit overhead drape with real cloth placement near center/candle
  const clothDistToCandle = Math.hypot(pano.x - vela.x, pano.y - vela.y);
  const clothFromTable =
    pano.active || clothDistToCandle < 140
      ? Number(clamp01(1 - clothDistToCandle / 260).toFixed(2))
      : 0;
  const baseOcclusion =
    typeof world.opticalControls?.clothOcclusion === 'number'
      ? world.opticalControls.clothOcclusion
      : world.dramaturgia.activeEpisodeId === '002'
        ? (world.encounter002.clothCoverage ?? (world.encounter002.clothOnLamp ? 1 : 0))
        : 0.35;
  const clothOcclusion = Number(clamp01(Math.max(baseOcclusion, clothFromTable * 0.85)).toFixed(2));
  const overheadOn =
    typeof world.opticalControls?.overheadOn === 'boolean'
      ? world.opticalControls.overheadOn
      : true;

  return {
    overheadOn,
    clothOcclusion,
    candleLit: Boolean(vela.active),
    candleAngleDeg,
    mirrorAngleDeg: Math.round(norm360(espelho.angle)),
    spoonAngleDeg: Math.round(norm360(colher.angle)),
    porcelainProximity,
  };
}

/**
 * Applies any optical change (from tabletop drag/controls OR from the Caderno study)
 * directly back onto the real tabletop objects (`vela`, `espelho`, `colher`, `pano`)
 * and `world.opticalControls` so scene and notebook stay 100% synchronized (§2).
 */
export function applyOpticalLabToTable(
  world: WorldState,
  patch: Partial<OpticalLabState>
): WorldState {
  const current = deriveOpticalLabFromTable(world);
  const next: OpticalLabState = { ...current, ...patch };
  const xicara = world.tableObjects.xicara;
  const vela = world.tableObjects.vela;
  const espelho = world.tableObjects.espelho;
  const colher = world.tableObjects.colher;
  const pano = world.tableObjects.pano;

  let nextVelaX = vela.x;
  let nextVelaY = vela.y;
  if (
    typeof patch.candleAngleDeg === 'number' ||
    typeof patch.porcelainProximity === 'number'
  ) {
    const rad = (next.candleAngleDeg * Math.PI) / 180;
    const radius = 90 + clamp01(next.porcelainProximity) * 340;
    nextVelaX = Math.max(150, Math.min(850, Math.round(xicara.x + Math.cos(rad) * radius)));
    nextVelaY = Math.max(195, Math.min(600, Math.round(xicara.y + Math.sin(rad) * radius)));
  }

  const clothOcclusion = Number(clamp01(next.clothOcclusion).toFixed(2));
  const nextPanoActive =
    typeof patch.clothOcclusion === 'number' ? clothOcclusion >= 0.55 : pano.active;

  return {
    ...world,
    opticalControls: {
      overheadOn: Boolean(next.overheadOn),
      clothOcclusion,
    },
    tableObjects: {
      ...world.tableObjects,
      vela: {
        ...vela,
        active: Boolean(next.candleLit),
        x: nextVelaX,
        y: nextVelaY,
      },
      espelho: {
        ...espelho,
        angle: Math.round(norm360(next.mirrorAngleDeg)),
      },
      colher: {
        ...colher,
        angle: Math.round(norm360(next.spoonAngleDeg)),
      },
      pano: {
        ...pano,
        active: nextPanoActive,
      },
    },
    encounter002:
      world.dramaturgia.activeEpisodeId === '002' && typeof patch.clothOcclusion === 'number'
        ? {
            ...world.encounter002,
            clothCoverage: clothOcclusion,
            clothOnLamp: clothOcclusion >= 0.78,
          }
        : world.encounter002,
  };
}

/**
 * Purely visual discoveries emerging naturally from real spatial/optical relations
 * between candle, burgundy cloth, brass mirror, silver spoon, and porcelain (§2).
 */
export function detectOpticalVisualDiscoveries(
  state: OpticalLabState,
  evaluation?: OpticalLabEvaluation
): OpticalVisualDiscovery[] {
  const ev = evaluation ?? evaluateOpticalLab(state);
  const discoveries: OpticalVisualDiscovery[] = [];

  if (state.candleLit && state.clothOcclusion >= 0.65) {
    discoveries.push({
      id: 'halo_bordo',
      title: 'Halo bordô na madeira',
      poeticCue:
        'O pano suaviza o branco do teto e a chama desenha uma borda quente sobre o veio escuro da mesa.',
      accentHex: '#b85a4a',
    });
  }

  if (ev.reflectionClarity >= 0.6 && state.candleLit) {
    discoveries.push({
      id: 'espelho_dupla_chama',
      title: 'Dupla chama no latão',
      poeticCue:
        'O ângulo do espelho devolve um segundo brilho tênue sobre a superfície escura do café.',
      accentHex: '#e3b868',
    });
  }

  if (ev.spoonGlint >= 0.52) {
    discoveries.push({
      id: 'brilho_prata_raso',
      title: 'Fio raso na prata',
      poeticCue:
        'Um risco nítido de luz percorre a concha da colher e projeta um reflexo fino sobre a porcelana.',
      accentHex: '#dce4ef',
    });
  }

  if (!state.overheadOn && state.candleLit && state.porcelainProximity <= 0.45) {
    discoveries.push({
      id: 'penumbra_silenciosa',
      title: 'Vigília rasa da vela',
      poeticCue:
        'Sem o clarão do teto, a chama próxima alonga a sombra da xícara até a borda do carvalho.',
      accentHex: '#d59b52',
    });
  }

  return discoveries;
}
