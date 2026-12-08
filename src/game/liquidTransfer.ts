/**
 * Shared physical liquid transfer engine (§1).
 *
 * Single source of truth used by BOTH progressive free kettle pouring (`stepFreeKettlePour`)
 * and tabletop coffee workshop pouring (`pourKettleIntoWorkshopCup`).
 *
 * Strictly enforces:
 * - Conservation of liquid volume across explicit physical capacities (mL).
 * - Clamping to available kettle liquid AND remaining cup capacity.
 * - Proportional temperature blending based on real existing vs. incoming liquid.
 * - Zero artificial minimums (no forced fill floor, no forced heat floor).
 * - Zero mutation when desired amount <= 0, kettle is empty, or cup is full.
 */

export const DEFAULT_KETTLE_CAPACITY_ML = 240;
export const DEFAULT_CUP_CAPACITY_ML = 240;

export type LiquidTransferStopReason = 'none' | 'cup_full' | 'kettle_empty';

export interface LiquidTransferInput {
  /** Normalized kettle fill (0..1) */
  buleFill: number;
  /** Normalized kettle temperature (0..1) */
  buleHeat: number;
  /** Normalized cup fill (0..1) */
  cupFill: number;
  /** Normalized cup temperature (0..1) */
  cupHeat: number;
  /** Desired transferred volume expressed as cup-capacity fraction (0..1) */
  desiredCupFraction: number;
  /** Optional physical capacity of the kettle in mL (defaults to 240 mL) */
  kettleCapacityMl?: number;
  /** Optional physical capacity of the cup in mL (defaults to 240 mL) */
  cupCapacityMl?: number;
}

export interface LiquidTransferResult {
  nextBuleFill: number;
  nextCupFill: number;
  nextCupHeat: number;
  /** Volume actually transferred into the cup, expressed as fraction of cup capacity (0..1) */
  transferredCupFraction: number;
  /** Volume actually removed from the kettle, expressed as fraction of kettle capacity (0..1) */
  transferredKettleFraction: number;
  /** Volume actually transferred in mL */
  transferredMl: number;
  /** Remaining kettle volume in mL */
  remainingBuleMl: number;
  /** Resulting cup volume in mL */
  resultingCupMl: number;
  stoppedReason: LiquidTransferStopReason;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function transferKettleLiquidToCup(input: LiquidTransferInput): LiquidTransferResult {
  const kettleCapacityMl = Math.max(1, input.kettleCapacityMl ?? DEFAULT_KETTLE_CAPACITY_ML);
  const cupCapacityMl = Math.max(1, input.cupCapacityMl ?? DEFAULT_CUP_CAPACITY_ML);

  const safeBuleFill = clamp01(input.buleFill);
  const safeBuleHeat = clamp01(input.buleHeat);
  const safeCupFill = clamp01(input.cupFill);
  const safeCupHeat = clamp01(input.cupHeat);

  const buleMl = safeBuleFill * kettleCapacityMl;
  const cupMl = safeCupFill * cupCapacityMl;
  const cupFreeMl = Math.max(0, cupCapacityMl - cupMl);

  // Zero or invalid desired transfer produces zero change.
  if (!Number.isFinite(input.desiredCupFraction) || input.desiredCupFraction <= 0) {
    return {
      nextBuleFill: safeBuleFill,
      nextCupFill: safeCupFill,
      nextCupHeat: safeCupHeat,
      transferredCupFraction: 0,
      transferredKettleFraction: 0,
      transferredMl: 0,
      remainingBuleMl: buleMl,
      resultingCupMl: cupMl,
      stoppedReason: 'none',
    };
  }

  if (buleMl <= 0.0001) {
    return {
      nextBuleFill: safeBuleFill,
      nextCupFill: safeCupFill,
      nextCupHeat: safeCupHeat,
      transferredCupFraction: 0,
      transferredKettleFraction: 0,
      transferredMl: 0,
      remainingBuleMl: buleMl,
      resultingCupMl: cupMl,
      stoppedReason: 'kettle_empty',
    };
  }

  if (cupFreeMl <= 0.0001) {
    return {
      nextBuleFill: safeBuleFill,
      nextCupFill: safeCupFill,
      nextCupHeat: safeCupHeat,
      transferredCupFraction: 0,
      transferredKettleFraction: 0,
      transferredMl: 0,
      remainingBuleMl: buleMl,
      resultingCupMl: cupMl,
      stoppedReason: 'cup_full',
    };
  }

  const desiredMl = input.desiredCupFraction * cupCapacityMl;
  const transferredMl = Math.min(desiredMl, buleMl, cupFreeMl);

  if (transferredMl <= 0.0001) {
    return {
      nextBuleFill: safeBuleFill,
      nextCupFill: safeCupFill,
      nextCupHeat: safeCupHeat,
      transferredCupFraction: 0,
      transferredKettleFraction: 0,
      transferredMl: 0,
      remainingBuleMl: buleMl,
      resultingCupMl: cupMl,
      stoppedReason: cupFreeMl <= 0.0001 ? 'cup_full' : 'kettle_empty',
    };
  }

  const remainingBuleMl = Math.max(0, buleMl - transferredMl);
  const resultingCupMl = Math.min(cupCapacityMl, cupMl + transferredMl);

  const nextBuleFill = Number((remainingBuleMl / kettleCapacityMl).toFixed(4));
  const nextCupFill = Number((resultingCupMl / cupCapacityMl).toFixed(4));
  const transferredCupFraction = Number((transferredMl / cupCapacityMl).toFixed(4));
  const transferredKettleFraction = Number((transferredMl / kettleCapacityMl).toFixed(4));

  // Pure proportional temperature blend — preserves cold water without artificial floor.
  const blendedHeat =
    resultingCupMl > 0
      ? (cupMl * safeCupHeat + transferredMl * safeBuleHeat) / resultingCupMl
      : safeCupHeat;
  const nextCupHeat = Number(clamp01(blendedHeat).toFixed(4));

  const reachedFull = nextCupFill >= 0.999;
  const reachedEmpty = nextBuleFill <= 0.001;
  const stoppedReason: LiquidTransferStopReason = reachedFull
    ? 'cup_full'
    : reachedEmpty
      ? 'kettle_empty'
      : 'none';

  return {
    nextBuleFill,
    nextCupFill,
    nextCupHeat,
    transferredCupFraction,
    transferredKettleFraction,
    transferredMl: Number(transferredMl.toFixed(4)),
    remainingBuleMl: Number(remainingBuleMl.toFixed(4)),
    resultingCupMl: Number(resultingCupMl.toFixed(4)),
    stoppedReason,
  };
}
