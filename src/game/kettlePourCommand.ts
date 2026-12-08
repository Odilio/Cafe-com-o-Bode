import { stepFreeKettlePour, tiltKettleForPour } from './livingWorld';
import { WorldState } from './types';

export interface KettlePourMaterialContext {
  /**
   * True when the player begins pouring in the tabletop coffee workshop preparation flow.
   * Latched onto `world.kettleService.pourMode` on tilt start so closing the workshop panel
   * mid-pour never silently mutates the active operation's mode.
   */
  workshopBrewMode?: boolean;
}

/**
 * Shared UI command dispatcher for tilting the copper kettle (§1).
 * Invoked directly by `App.tsx` and integration tests so both exercise the exact same path.
 */
export function executeKettleTiltCommand(
  world: WorldState,
  pouring: boolean,
  context?: KettlePourMaterialContext
): ReturnType<typeof tiltKettleForPour> {
  return tiltKettleForPour(world, pouring, {
    workshopBrewMode: Boolean(context?.workshopBrewMode),
  });
}

/**
 * Shared UI command dispatcher for stepping a progressive copper kettle pour (§1).
 * When `context?.workshopBrewMode` is omitted, respects the `pourMode` established when
 * the pour began (preserving manual workshop mode even if the workshop panel closes mid-pour).
 */
export function executeKettlePourStepCommand(
  world: WorldState,
  dtSec = 0.08,
  context?: KettlePourMaterialContext
): ReturnType<typeof stepFreeKettlePour> {
  return stepFreeKettlePour(
    world,
    dtSec,
    context && typeof context.workshopBrewMode === 'boolean'
      ? { workshopBrewMode: context.workshopBrewMode }
      : undefined
  );
}
