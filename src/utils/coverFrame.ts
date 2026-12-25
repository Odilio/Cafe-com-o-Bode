import { useEffect, useState } from 'react';
import type { RefObject } from 'react';

export interface CoverFrameRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Computes the exact rendered rectangle (relative to container top-left) of an image
 * displayed with CSS `object-cover object-center` inside `containerWidth x containerHeight`.
 * Placing overlays inside this box keeps normalized painting coordinates `(0..100%, 0..100%)`
 * pixel-locked to the painted artwork across every viewport aspect ratio.
 */
export function computeCoverFrame(
  containerWidth: number,
  containerHeight: number,
  imageAspect = 16 / 9
): CoverFrameRect {
  if (containerWidth <= 0 || containerHeight <= 0 || imageAspect <= 0) {
    return { left: 0, top: 0, width: containerWidth, height: containerHeight };
  }
  const containerAspect = containerWidth / containerHeight;
  if (containerAspect > imageAspect) {
    const width = containerWidth;
    const height = containerWidth / imageAspect;
    return {
      left: 0,
      top: (containerHeight - height) / 2,
      width,
      height,
    };
  }
  const height = containerHeight;
  const width = containerHeight * imageAspect;
  return {
    left: (containerWidth - width) / 2,
    top: 0,
    width,
    height,
  };
}

export interface NormalizedPaintingRect {
  /** Normalized left edge in [0..1] relative to the uncropped painting */
  x: number;
  /** Normalized top edge in [0..1] relative to the uncropped painting */
  y: number;
  /** Normalized width in [0..1] relative to the uncropped painting */
  width: number;
  /** Normalized height in [0..1] relative to the uncropped painting */
  height: number;
}

export interface ProjectedCoverRect extends CoverFrameRect {
  /** Projected center X in container pixels */
  centerX: number;
  /** Projected center Y in container pixels */
  centerY: number;
  /** Projected center X as container percentage (0..100) for CSS transform-origin / radial gradients */
  centerXPercent: number;
  /** Projected center Y as container percentage (0..100) for CSS transform-origin / radial gradients */
  centerYPercent: number;
}

/**
 * Projects a normalized painting region `(x, y, width, height)` in `[0..1]` through the
 * effective `object-cover object-center` transform (natural aspect ratio, cover scale,
 * crop offset, and available container size) into exact container pixels.
 */
export function projectCoverRect(
  norm: NormalizedPaintingRect,
  containerWidth: number,
  containerHeight: number,
  imageAspect = 16 / 9
): ProjectedCoverRect {
  const frame = computeCoverFrame(containerWidth, containerHeight, imageAspect);
  const left = frame.left + norm.x * frame.width;
  const top = frame.top + norm.y * frame.height;
  const width = norm.width * frame.width;
  const height = norm.height * frame.height;
  const centerX = left + width / 2;
  const centerY = top + height / 2;
  const centerXPercent = containerWidth > 0 ? (centerX / containerWidth) * 100 : (norm.x + norm.width / 2) * 100;
  const centerYPercent = containerHeight > 0 ? (centerY / containerHeight) * 100 : (norm.y + norm.height / 2) * 100;
  return {
    left,
    top,
    width,
    height,
    centerX,
    centerY,
    centerXPercent,
    centerYPercent,
  };
}

/**
 * Converts viewport pointer coordinates `(clientX, clientY)` into normalized painting
 * percentages `(0..100, 0..100)` relative to the rendered `object-cover` image rectangle.
 */
export function clientToCoverPercent(
  clientX: number,
  clientY: number,
  containerRect: DOMRect,
  imageAspect = 16 / 9
): { x: number; y: number } {
  const frame = computeCoverFrame(containerRect.width, containerRect.height, imageAspect);
  const relX = clientX - containerRect.left - frame.left;
  const relY = clientY - containerRect.top - frame.top;
  const x = frame.width > 0 ? (relX / frame.width) * 100 : 50;
  const y = frame.height > 0 ? (relY / frame.height) * 100 : 50;
  return { x, y };
}

/**
 * Tracks a container element's size and returns the live `CoverFrameRect` of its
 * `object-cover object-center` backdrop image.
 */
export function useCoverFrame(
  containerRef: RefObject<HTMLElement | null>,
  imageAspect = 16 / 9
): CoverFrameRect | null {
  const [frame, setFrame] = useState<CoverFrameRect | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setFrame(computeCoverFrame(rect.width, rect.height, imageAspect));
      }
    };

    update();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [containerRef, imageAspect]);

  return frame;
}
