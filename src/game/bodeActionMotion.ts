import { BodePose } from './types';

export type BodePourChoreographyPhase = 'idle' | 'approaching' | 'pouring' | 'retreating';

export interface BodeActionMotionTarget {
  /** Horizontal stage-space choreography offset (px) */
  dx: number;
  /** Vertical stage-space choreography offset (px) */
  dy: number;
  /** Gentle organic torso/shoulder rotation (deg) */
  rotateDeg: number;
  /** Subtle depth/presence scale around 1.0 */
  scale: number;
}

export const NEUTRAL_ACTION_MOTION: BodeActionMotionTarget = {
  dx: 0,
  dy: 0,
  rotateDeg: 0,
  scale: 1,
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOutSine(t: number): number {
  const c = clamp01(t);
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export interface BodeActionMotionInput {
  pose: BodePose;
  /** Elapsed time (seconds) since the current action pose began */
  poseElapsedSec: number;
  /** Active coffee-pour phase when pouring */
  pourPhase: BodePourChoreographyPhase;
  /** Elapsed time (seconds) inside the current pour phase */
  pourPhaseElapsedSec: number;
  /** Duration (seconds) of the current pour phase for normalized pacing */
  pourPhaseDurationSec: number;
  /** True during Cup 009's longer, slower silent cast-iron kettle pour */
  isSilentPour009?: boolean;
  reducedMotion?: boolean;
}

/**
 * Evaluates fluid, physically grounded 2D animation arcs for O Bode's intentional actions:
 * - `servir_cafe` (approaching -> pouring -> retreating):
 *     1. Lift & anticipation rise before tipping the heavy kettle
 *     2. Smooth forward tip into a living pour with gentle liquid-weight drift and spout-lift cut-off
 *     3. Unhurried soft-settle return back to calm seated poise
 * - `direcionar_porta`:
 *     1. Subtle inward gathering anticipation before turning
 *     2. Graceful rightward turn & gentle silent indication nod toward the ajar cellar door
 *     3. Calm poised hold facing the door
 * - `empurrar_xicara`:
 *     1. Soft forward lean as he slides the cup across the oak
 *     2. Calm glide back to grounded seated posture
 * - `beber`:
 *     1. Slow calm lift, serene sip pause, and unhurried lower
 *
 * Pure deterministic evaluator so both live 60fps RAF loops and unit tests share exact physics.
 */
export function computeBodeActionMotion(input: BodeActionMotionInput): BodeActionMotionTarget {
  if (input.reducedMotion) {
    return NEUTRAL_ACTION_MOTION;
  }

  const poseT = Math.max(0, Number.isFinite(input.poseElapsedSec) ? input.poseElapsedSec : 0);
  const phaseT = Math.max(0, Number.isFinite(input.pourPhaseElapsedSec) ? input.pourPhaseElapsedSec : 0);
  const phaseDur = Math.max(0.15, Number.isFinite(input.pourPhaseDurationSec) ? input.pourPhaseDurationSec : 0.6);

  // 1. SERVIR CAFÉ — 3-phase weighted kettle-pouring choreography
  if (input.pourPhase !== 'idle' || input.pose === 'servir_cafe') {
    const slowFactor = input.isSilentPour009 ? 0.85 : 1;

    if (input.pourPhase === 'approaching') {
      const u = clamp01(phaseT / phaseDur);
      const lift = Math.sin(Math.PI * Math.pow(u, 0.85)); // rises softly while lifting kettle
      const reach = easeInOutCubic(u);
      // Anticipation counter-tilt (lifts spout gently up before tipping forward)
      const anticipateTilt = -0.75 * Math.sin(Math.PI * Math.min(1, u * 1.15));
      return {
        dx: Number((-4 * (1 - reach) + 5 * reach).toFixed(2)),
        dy: Number((-5.2 * lift - 1.5 * reach).toFixed(2)),
        rotateDeg: Number((anticipateTilt * slowFactor).toFixed(3)),
        scale: Number((1 + 0.011 * reach).toFixed(4)),
      };
    }

    if (input.pourPhase === 'pouring') {
      const u = clamp01(phaseT / phaseDur);
      // Tip smoothly into pour (0..0.24), hold steady weighted pour (0.24..0.82), lift spout cleanly (0.82..1.0)
      let tipAmount = 1;
      let spoutCutoffLift = 0;
      if (u < 0.24) {
        tipAmount = easeOutCubic(u / 0.24);
      } else if (u > 0.82) {
        const endU = (u - 0.82) / 0.18;
        tipAmount = 1 - easeInOutSine(endU) * 0.72;
        spoutCutoffLift = -2.4 * easeInOutSine(endU);
      }
      // Subtle living liquid-weight hand steadiness (organic micro-drift, never shaky)
      const liquidWeightDriftY = Math.sin(phaseT * 2.6) * 0.45 + u * 2.4;
      const liquidWeightDriftX = Math.sin(phaseT * 1.7) * 0.55;
      return {
        dx: Number((5 + 3.2 * tipAmount + liquidWeightDriftX).toFixed(2)),
        dy: Number((-1.5 + liquidWeightDriftY + spoutCutoffLift).toFixed(2)),
        rotateDeg: Number((1.95 * tipAmount * slowFactor).toFixed(3)),
        scale: Number((1.011 + 0.004 * tipAmount).toFixed(4)),
      };
    }

    if (input.pourPhase === 'retreating') {
      const u = clamp01(phaseT / phaseDur);
      const back = easeInOutCubic(u);
      // Soft settle dip near end of return as kettle rests back down
      const restDip = 1.6 * Math.sin(Math.PI * u);
      return {
        dx: Number((5 * (1 - back)).toFixed(2)),
        dy: Number((-1.5 * (1 - back) + restDip).toFixed(2)),
        rotateDeg: Number((0.45 * (1 - back) * slowFactor).toFixed(3)),
        scale: Number((1 + 0.011 * (1 - back)).toFixed(4)),
      };
    }

    // Static serving pose outside explicit pour sequence (e.g. delivering offered cup)
    const entry = easeOutCubic(Math.min(1, poseT / 0.72));
    return {
      dx: Number((4 * entry).toFixed(2)),
      dy: Number((-1.2 * entry).toFixed(2)),
      rotateDeg: Number((0.75 * entry).toFixed(3)),
      scale: Number((1 + 0.008 * entry).toFixed(4)),
    };
  }

  // 2. DIRECIONAR PORTA — Gathering anticipation -> graceful rightward turn -> silent indication nod -> calm hold
  if (input.pose === 'direcionar_porta') {
    if (poseT < 0.34) {
      // Subtle inward gathering breath before turning shoulders toward the cellar door
      const u = easeInOutSine(poseT / 0.34);
      return {
        dx: Number((-2.8 * u).toFixed(2)),
        dy: Number((-2.2 * u).toFixed(2)),
        rotateDeg: Number((-0.55 * u).toFixed(3)),
        scale: Number((1 + 0.003 * u).toFixed(4)),
      };
    }

    if (poseT < 1.38) {
      // Fluid rightward turn toward the ajar cellar door
      const u = (poseT - 0.34) / 1.04;
      const turn = easeInOutCubic(u);
      // Gentle silent chin/shoulder indication nod peaking around u = 0.74
      const nodWindow = u > 0.48 ? Math.sin(Math.PI * ((u - 0.48) / 0.52)) : 0;
      return {
        dx: Number((-2.8 + 16.3 * turn).toFixed(2)),
        dy: Number((-2.2 + 3.4 * turn + 2.3 * nodWindow).toFixed(2)),
        rotateDeg: Number((-0.55 + 2.15 * turn + 0.32 * nodWindow).toFixed(3)),
        scale: Number((1.003 + 0.008 * turn).toFixed(4)),
      };
    }

    // Soft settle from peak indication into poised rightward gaze toward the door
    const settle = easeInOutSine(Math.min(1, (poseT - 1.38) / 0.75));
    return {
      dx: Number((13.5 - 2.5 * settle).toFixed(2)),
      dy: Number((1.2 - 0.6 * settle).toFixed(2)),
      rotateDeg: Number((1.6 - 0.42 * settle).toFixed(3)),
      scale: Number((1.011 - 0.003 * settle).toFixed(4)),
    };
  }

  // 3. EMPURRAR XÍCARA — Smooth gentle forward push across the oak table, then unhurried settle
  if (input.pose === 'empurrar_xicara') {
    if (poseT < 0.72) {
      const u = easeInOutCubic(poseT / 0.72);
      return {
        dx: Number((8.5 * u).toFixed(2)),
        dy: Number((3.4 * u).toFixed(2)),
        rotateDeg: Number((0.85 * u).toFixed(3)),
        scale: Number((1 + 0.011 * u).toFixed(4)),
      };
    }
    const back = easeInOutSine(Math.min(1, (poseT - 0.72) / 0.9));
    return {
      dx: Number((8.5 - 5.5 * back).toFixed(2)),
      dy: Number((3.4 - 2.4 * back).toFixed(2)),
      rotateDeg: Number((0.85 - 0.6 * back).toFixed(3)),
      scale: Number((1.011 - 0.007 * back).toFixed(4)),
    };
  }

  // 4. BEBER — Slow calm cup lift, serene sip pause, and gentle lower
  if (input.pose === 'beber') {
    if (poseT < 0.85) {
      const u = easeInOutSine(poseT / 0.85);
      return {
        dx: Number((-1.8 * u).toFixed(2)),
        dy: Number((-2.8 * u).toFixed(2)),
        rotateDeg: Number((-0.45 * u).toFixed(3)),
        scale: Number((1 + 0.006 * u).toFixed(4)),
      };
    }
    if (poseT < 2.95) {
      // Quiet steady sip hold with barely perceptible calm swallow cadence
      const holdT = poseT - 0.85;
      const calmSip = Math.sin(holdT * 1.45) * 0.45;
      return {
        dx: -1.8,
        dy: Number((-2.8 + calmSip).toFixed(2)),
        rotateDeg: Number((-0.45 + calmSip * 0.14).toFixed(3)),
        scale: 1.006,
      };
    }
    const lower = easeInOutSine(Math.min(1, (poseT - 2.95) / 0.95));
    return {
      dx: Number((-1.8 * (1 - lower)).toFixed(2)),
      dy: Number((-2.8 * (1 - lower)).toFixed(2)),
      rotateDeg: Number((-0.45 * (1 - lower)).toFixed(3)),
      scale: Number((1 + 0.006 * (1 - lower)).toFixed(4)),
    };
  }

  return NEUTRAL_ACTION_MOTION;
}
