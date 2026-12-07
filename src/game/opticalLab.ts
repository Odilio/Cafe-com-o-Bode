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
