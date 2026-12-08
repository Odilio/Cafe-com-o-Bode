/**
 * §7: Exact 2D rim opening geometry for the Tabletop Coffee Workshop utensils
 * (silver spoon working tip vs. sugar bowl opening and ceramic cup opening).
 *
 * Shared directly by `TabletopCoffeeWorkshop.tsx` and unit tests so 2D containment
 * rules are single-source-of-truth and strictly reject off-axis X-only overlaps
 * (above or below either vessel).
 */

export interface Rect2D {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export type SpoonUtensilZone = 'sugar_bowl' | 'cup' | 'none';

/**
 * Computes the real 2D position of the silver spoon's working bowl tip in client coordinates,
 * taking into account the spoon's visual tip offset inside `ASSETS.colherSprite` (right-upper
 * bowl where sugar crystals sit) and its current CSS rotation angle.
 */
export function getSpoonTipPoint(params: {
  spoonCenter: Point2D;
  spoonWidthPx: number;
  spoonHeightPx: number;
  rotationDeg: number;
  scale?: number;
}): Point2D {
  const scale = params.scale ?? 1;
  // Sugar crystals & silver bowl sit at right-[18%] (x = +32% from center) and top-[28%] (y = -22% from center)
  const localDx = params.spoonWidthPx * 0.31 * scale;
  const localDy = -params.spoonHeightPx * 0.16 * scale;
  const rad = (params.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: params.spoonCenter.x + localDx * cos - localDy * sin,
    y: params.spoonCenter.y + localDx * sin + localDy * cos,
  };
}

/**
 * Derives the tight 2D rim opening rect of the porcelain sugar bowl inside its graphic box
 * (excluding oak background padding and the bottom text label).
 */
export function getSugarBowlOpeningRect(bowlGraphicRect: Rect2D): Rect2D {
  // SVG viewBox 80x68: rim ellipse cx=40, cy=30, rx=24, ry=8.5, sugar mound top y=19..36
  return {
    left: bowlGraphicRect.left + bowlGraphicRect.width * 0.18,
    top: bowlGraphicRect.top + bowlGraphicRect.height * 0.22,
    width: bowlGraphicRect.width * 0.64,
    height: bowlGraphicRect.height * 0.36,
  };
}

/**
 * Derives the tight 2D rim opening rect of the ceramic cup inside its graphic box
 * (excluding saucer shadow, empty space above the rim, and the bottom text label).
 */
export function getCupRimOpeningRect(cupGraphicRect: Rect2D): Rect2D {
  return {
    left: cupGraphicRect.left + cupGraphicRect.width * 0.18,
    top: cupGraphicRect.top + cupGraphicRect.height * 0.18,
    width: cupGraphicRect.width * 0.64,
    height: cupGraphicRect.height * 0.42,
  };
}

export function isPointInsideRect2D(point: Point2D, rect: Rect2D): boolean {
  if (rect.width <= 0 || rect.height <= 0) return false;
  return (
    point.x >= rect.left &&
    point.x <= rect.left + rect.width &&
    point.y >= rect.top &&
    point.y <= rect.top + rect.height
  );
}

/**
 * Evaluates whether the silver spoon's working tip is currently inside the real 2D
 * opening of either the sugar bowl or the cup. Movements above or below either vessel
 * (even at matching X) strictly return `'none'`.
 */
export function resolveSpoonUtensilContact(params: {
  spoonTip: Point2D;
  sugarBowlGraphicRect: Rect2D | null;
  cupGraphicRect: Rect2D | null;
}): SpoonUtensilZone {
  if (params.sugarBowlGraphicRect) {
    const sugarOpening = getSugarBowlOpeningRect(params.sugarBowlGraphicRect);
    if (isPointInsideRect2D(params.spoonTip, sugarOpening)) {
      return 'sugar_bowl';
    }
  }
  if (params.cupGraphicRect) {
    const cupOpening = getCupRimOpeningRect(params.cupGraphicRect);
    if (isPointInsideRect2D(params.spoonTip, cupOpening)) {
      return 'cup';
    }
  }
  return 'none';
}
