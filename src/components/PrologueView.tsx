import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { experienceClock } from '../game/experienceClock';
import {
  advancePrologueCursor,
  getPrologueMovement,
  PROLOGUE_MOVEMENTS,
  PrologueCursor,
  PrologueMovement,
  retreatPrologueCursor,
} from '../game/prologue';
import {
  computeObjectCoverRect,
  computePrologueAutoHoldMs,
  computePrologueEntranceZoom,
  computePrologueLayerTransforms,
  computePrologueSubjectMotion,
  computePrologueWindGust,
  getAllPrologueAssetUrls,
  getPrologueMovementAssetUrls,
  getPrologueShotSpec,
  PROLOGUE_TRANSITION_TIMING,
  projectPaintingPointToStage,
  PrologueFragmentPlateOverride,
  PrologueLayerTransforms,
  PrologueMovementStaging,
  ProloguePlaneName,
  PrologueShotMotionSpec,
  PrologueSubjectMotion,
  resolvePrologueEffectiveStaging,
} from '../game/prologueStaging';
import { getCharacterRevealDelayMs, getTextRevealCadence } from '../game/textSound';
import { TextSpeedMode } from '../game/types';

interface PrologueViewProps {
  reducedMotion?: boolean;
  muted: boolean;
  voiceVolume?: number;
  textSpeed?: TextSpeedMode;
  textAnimationEnabled?: boolean;
  isReplay?: boolean;
  paused?: boolean;
  onToggleMute: () => void;
  onOpenPause?: () => void;
  onComplete: () => void;
  onSkip: () => void;
}

interface MovementLayerContentProps {
  movement: PrologueMovement;
  staging: PrologueMovementStaging;
  shotSpec: PrologueShotMotionSpec;
  fragmentPlate?: PrologueFragmentPlateOverride | null;
  initialTransforms: PrologueLayerTransforms;
  initialSubjectMotion: PrologueSubjectMotion;
  stageSize: { width: number; height: number };
  isActive: boolean;
  bgPlaneRef?: React.RefObject<HTMLDivElement | null>;
  midPlaneRef?: React.RefObject<HTMLDivElement | null>;
  subjectMotionRef?: React.RefObject<HTMLDivElement | null>;
  fgPlaneRef?: React.RefObject<HTMLDivElement | null>;
  cloudBandRef?: React.RefObject<HTMLDivElement | null>;
  lightShaftRef?: React.RefObject<HTMLDivElement | null>;
  midAtmoCanvasRef?: React.RefObject<HTMLCanvasElement | null>;
  windowRainCanvasRef?: React.RefObject<HTMLCanvasElement | null>;
  lightRefs?: React.MutableRefObject<(HTMLDivElement | null)[]>;
}

const preloadedPrologueImages = new Set<string>();

function preloadImageUrls(urls: string[]): void {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return;
  for (const url of urls) {
    if (!url || preloadedPrologueImages.has(url)) continue;
    preloadedPrologueImages.add(url);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  }
}

/**
 * Renders a single prologue movement with true separated depth planes (no blurred duplicate copies):
 * - Single-transform-per-plane architecture: `bgPlaneRef`, `midPlaneRef`, and `fgPlaneRef` each receive
 *   ONE combined parallax + slow camera drift transform from the unified RAF clock.
 * - `subjectMotionRef` drives organic walking gait & subtle stride cadence for the isolated goat (M3)
 *   and canonical Bode (M4) without disturbing outer plane bounds or M4 horn headroom.
 * - `midAtmoCanvasRef` renders depth-sandwiched wind veils, grounded contact shadows, and hoof dust
 *   strictly BEHIND the midground subject and IN FRONT of the distant landscape.
 * - Breathing lights are projected from exact original painting coordinates using `computeObjectCoverRect`
 *   inside the plane they physically belong to (e.g. M4 lantern glow lives inside Bode's moving wrapper).
 * - On M5, gothic window rain & glass beads render on `windowRainCanvasRef` INSIDE the background plane
 *   and are clipped by `prologo_mesa_janelas_mask.webp`, strictly behind the foreground oak table & cup.
 */
const MovementScenePlanes: React.FC<MovementLayerContentProps> = ({
  movement,
  staging,
  shotSpec,
  fragmentPlate = null,
  initialTransforms,
  initialSubjectMotion,
  stageSize,
  isActive,
  bgPlaneRef,
  midPlaneRef,
  subjectMotionRef,
  fgPlaneRef,
  cloudBandRef,
  lightShaftRef,
  midAtmoCanvasRef,
  windowRainCanvasRef,
  lightRefs,
}) => {
  const coverRect = useMemo(
    () => computeObjectCoverRect(staging.paintingSize, stageSize, staging.objectPosition),
    [staging.paintingSize, stageSize, staging.objectPosition]
  );

  const renderVolumetricLightAndGrade = () => {
    const shaft = shotSpec.lightShaft;
    return (
      <>
        {/* Subtle cinematic color-grade wash unifying painting & living atmosphere */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: shotSpec.filmTint }}
        />
        {shaft && (
          <div
            ref={isActive ? lightShaftRef : undefined}
            aria-hidden="true"
            className="pointer-events-none absolute -top-[18%] -bottom-[18%] mix-blend-screen will-change-transform"
            style={{
              left: `${shaft.xPct - shaft.widthPct * 0.5}%`,
              width: `${shaft.widthPct}%`,
              opacity: shaft.opacity * 0.72,
              transform: `rotate(${shaft.angleDeg}deg)`,
              background: `linear-gradient(90deg, rgba(0,0,0,0) 0%, ${shaft.color} 44%, ${shaft.color} 56%, rgba(0,0,0,0) 100%)`,
              maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.62) 55%, rgba(0,0,0,0) 100%)',
              WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.62) 55%, rgba(0,0,0,0) 100%)',
            }}
          />
        )}
      </>
    );
  };

  const renderPlaneLights = (targetPlane: ProloguePlaneName) => {
    const planeLights = staging.lights
      .map((light, idx) => ({ light, idx }))
      .filter(({ light }) => light.plane === targetPlane);
    if (planeLights.length === 0) return null;

    return (
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {planeLights.map(({ light, idx }) => {
          const cx = coverRect.offsetX + (light.xPct / 100) * coverRect.renderWidth;
          const cy = coverRect.offsetY + (light.yPct / 100) * coverRect.renderHeight;
          const rx = (light.radiusXPct / 100) * coverRect.renderWidth;
          const ry = (light.radiusYPct / 100) * coverRect.renderHeight;
          return (
            <div
              key={`${movement.id}-light-${idx}`}
              ref={
                isActive && lightRefs
                  ? (el) => {
                      lightRefs.current[idx] = el;
                    }
                  : undefined
              }
              data-breathing-light="true"
              data-light-plane={light.plane}
              className="absolute inset-0 mix-blend-screen"
              style={{
                opacity: (light.minOpacity + light.maxOpacity) * 0.5,
                background: `radial-gradient(ellipse ${rx.toFixed(1)}px ${ry.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px, ${light.coreColor} 0%, ${light.midColor} 46%, rgba(0, 0, 0, 0) 100%)`,
              }}
            />
          );
        })}
      </div>
    );
  };

  const renderSkyClouds = (tone: 'desert' | 'storm' | 'dusk') => {
    if (staging.atmosphere.cloudDriftStrength <= 0.01) return null;
    const background =
      tone === 'desert'
        ? 'radial-gradient(ellipse 44% 58% at 24% 38%, rgba(226, 172, 102, 0.28) 0%, rgba(42, 46, 56, 0.16) 54%, rgba(0, 0, 0, 0) 100%), radial-gradient(ellipse 48% 64% at 72% 24%, rgba(22, 30, 44, 0.42) 0%, rgba(0, 0, 0, 0) 76%)'
        : tone === 'storm'
          ? 'radial-gradient(ellipse 46% 56% at 28% 30%, rgba(210, 166, 108, 0.20) 0%, rgba(0, 0, 0, 0) 72%), radial-gradient(ellipse 52% 62% at 74% 22%, rgba(34, 48, 62, 0.36) 0%, rgba(0, 0, 0, 0) 78%)'
          : 'radial-gradient(ellipse 42% 54% at 30% 34%, rgba(204, 146, 86, 0.20) 0%, rgba(0, 0, 0, 0) 72%), radial-gradient(ellipse 50% 60% at 76% 24%, rgba(18, 24, 34, 0.42) 0%, rgba(0, 0, 0, 0) 78%)';
    return (
      <div
        ref={isActive ? cloudBandRef : undefined}
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-[14%] top-0 h-[48%] will-change-transform"
        style={{
          opacity: staging.atmosphere.cloudDriftStrength * 0.48,
          background,
        }}
      />
    );
  };

  // Movement 6: Portal I opening title card — rainy street BG, stable typography MID
  if (movement.visualKind === 'portal_title_card') {
    return (
      <div className="relative h-full w-full bg-[#111318]">
        <div
          ref={isActive ? bgPlaneRef : undefined}
          data-parallax-layer={isActive ? 'background' : undefined}
          className="absolute inset-0 overflow-hidden will-change-transform"
          style={{
            transform: initialTransforms.background.cssTransform,
            transformOrigin: initialTransforms.background.transformOrigin,
          }}
        >
          <img
            src={ASSETS.ruaChuvosa}
            alt={movement.imageAlt}
            referrerPolicy="no-referrer"
            data-object-position={staging.objectPosition}
            className="h-full w-full object-cover opacity-52"
            style={{ objectPosition: staging.objectPosition }}
          />
          {renderSkyClouds('storm')}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 50% 42%, rgba(216, 181, 121, 0.14) 0%, rgba(16, 18, 23, 0.84) 62%, rgba(12, 13, 17, 0.96) 100%)',
            }}
          />
          {renderPlaneLights('background')}
          {renderVolumetricLightAndGrade()}
        </div>

        {/* Plane 2: Serene, crisp alchemical emblem & Portal I title card */}
        <div
          ref={isActive ? midPlaneRef : undefined}
          data-parallax-layer={isActive ? 'midground' : undefined}
          className="relative z-10 flex h-full flex-col items-center justify-center text-center px-6 pb-28 sm:pb-24 will-change-transform"
          style={{
            transform: initialTransforms.midground.cssTransform,
            transformOrigin: initialTransforms.midground.transformOrigin,
          }}
        >
          <svg
            viewBox="0 0 120 72"
            className="w-16 h-10 sm:w-20 sm:h-12 mb-4 text-[#D8B579] drop-shadow-[0_6px_22px_rgba(0,0,0,0.8)]"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="60" cy="24" r="11" stroke="currentColor" strokeWidth="1.3" />
            <circle cx="60" cy="24" r="3.2" fill="currentColor" opacity="0.85" />
            <path
              d="M47 47 C51 56, 69 56, 73 47 C67 52, 53 52, 47 47 Z"
              fill="currentColor"
              opacity="0.82"
            />
            <line x1="16" y1="62" x2="104" y2="62" stroke="currentColor" strokeWidth="0.9" opacity="0.45" />
          </svg>
          <h1
            className="font-display text-4xl sm:text-6xl font-semibold tracking-[0.04em] text-[#F4EAD6]"
            style={{ textShadow: '0 4px 28px rgba(0,0,0,0.88)', textWrap: 'balance' }}
          >
            {movement.title}
          </h1>
          {movement.subtitle && (
            <p className="mt-2 text-xs sm:text-sm tracking-[0.24em] uppercase text-[#C7B18F]/90">
              {movement.subtitle}
            </p>
          )}
          {movement.chapterLabel && (
            <p className="mt-4 text-xs sm:text-sm text-[#D8C9B2]/85">{movement.chapterLabel}</p>
          )}
          {movement.portalLabel && (
            <p className="mt-2 font-display italic text-xl sm:text-3xl text-[#D8B579]">
              {movement.portalLabel}
            </p>
          )}
        </div>
      </div>
    );
  }

  const plateSlotTestId =
    movement.visualKind === 'sacred_two_goats'
      ? 'prologue-plate-slot-m1'
      : movement.visualKind === 'hands_burden'
        ? 'prologue-plate-slot-m2'
        : movement.visualKind === 'bode_return'
          ? 'prologue-plate-slot-m4'
          : movement.visualKind === 'cafe_table'
            ? 'prologue-plate-slot-m5'
            : undefined;

  const separated = staging.separatedLayers;

  // Movements III, IV, V: Genuine separated layers produced directly from the approved paintings
  if (separated) {
    const isDesert = movement.visualKind === 'approved_desert';
    const isBodeReturn = movement.visualKind === 'bode_return';
    const isCafeTable = movement.visualKind === 'cafe_table';

    return (
      <div
        data-testid={isActive ? plateSlotTestId : undefined}
        data-separated-depth="true"
        className="relative h-full w-full bg-[#0E0B09]"
      >
        {/* Plane 1: Clean reconstructed background landscape / gothic architecture */}
        <div
          ref={isActive ? bgPlaneRef : undefined}
          data-parallax-layer={isActive ? 'background' : undefined}
          className="absolute inset-0 overflow-hidden will-change-transform"
          style={{
            transform: initialTransforms.background.cssTransform,
            transformOrigin: initialTransforms.background.transformOrigin,
          }}
        >
          <img
            data-testid={isActive ? `prologue-${movement.id}-bg` : undefined}
            src={separated.backgroundSrc}
            alt={separated.midgroundSrc || separated.foregroundSrc ? '' : movement.imageAlt}
            aria-hidden={Boolean(separated.midgroundSrc || separated.foregroundSrc)}
            referrerPolicy="no-referrer"
            data-object-position={staging.objectPosition}
            className="h-full w-full object-cover"
            style={{ objectPosition: staging.objectPosition }}
          />

          {/* Slow-drifting high cloud banks across the desert sunset (M3) or storm threshold (M4) */}
          {isDesert && renderSkyClouds('desert')}
          {isBodeReturn && renderSkyClouds('storm')}

          {/* M5 Rain & glass beads strictly BEHIND the arched gothic window glass panes */}
          {isCafeTable && separated.windowMaskSrc && (
            <canvas
              ref={isActive ? windowRainCanvasRef : undefined}
              data-testid={isActive ? 'prologue-m5-window-rain' : undefined}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
          )}

          {renderPlaneLights('background')}
        </div>

        {/* Mid-Atmosphere Plane: Depth-sandwiched wind veils, grounded hoof shadows & hoof dust BEHIND goat/Bode */}
        {(isDesert || isBodeReturn) && (
          <canvas
            ref={isActive ? midAtmoCanvasRef : undefined}
            data-testid={isActive ? `prologue-${movement.id}-mid-atmo` : undefined}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
        )}

        {/* Plane 2: Isolated transparent midground subject (M3 walking animal goat / M4 approaching canonical Bode) */}
        {separated.midgroundSrc && (
          <div
            ref={isActive ? midPlaneRef : undefined}
            data-parallax-layer={isActive ? 'midground' : undefined}
            className="pointer-events-none absolute inset-0 overflow-hidden will-change-transform"
            style={{
              transform: initialTransforms.midground.cssTransform,
              transformOrigin: initialTransforms.midground.transformOrigin,
            }}
          >
            <div
              ref={isActive ? subjectMotionRef : undefined}
              data-subject-motion={isActive ? movement.id : undefined}
              className="relative h-full w-full will-change-transform"
              style={{
                transform: initialSubjectMotion.cssTransform,
                transformOrigin: initialSubjectMotion.transformOrigin,
              }}
            >
              <img
                data-testid={
                  isActive && isDesert
                    ? 'prologue-desert-artwork'
                    : isActive && isBodeReturn
                      ? 'prologue-bode-return-artwork'
                      : undefined
                }
                src={separated.midgroundSrc}
                alt={movement.imageAlt}
                referrerPolicy="no-referrer"
                data-object-position={staging.objectPosition}
                className="h-full w-full object-cover"
                style={{ objectPosition: staging.objectPosition }}
              />
              {renderPlaneLights('midground')}
            </div>
          </div>
        )}

        {/* Plane 3: Isolated transparent foreground plane (M3 rocky outcrops / M5 oak table, adult chair & cup) */}
        {separated.foregroundSrc && (
          <div
            ref={isActive ? fgPlaneRef : undefined}
            data-parallax-layer={isActive ? 'foreground-art' : undefined}
            className="pointer-events-none absolute inset-0 overflow-hidden will-change-transform"
            style={{
              transform: initialTransforms.foreground.cssTransform,
              transformOrigin: initialTransforms.foreground.transformOrigin,
            }}
          >
            <img
              data-testid={isActive && isCafeTable ? 'prologue-cafe-table-artwork' : undefined}
              src={separated.foregroundSrc}
              alt={isCafeTable ? movement.imageAlt : ''}
              aria-hidden={!isCafeTable}
              referrerPolicy="no-referrer"
              data-object-position={staging.objectPosition}
              className="h-full w-full object-cover"
              style={{ objectPosition: staging.objectPosition }}
            />
            {renderPlaneLights('foreground')}
          </div>
        )}

        {/* Volumetric light shaft & atmospheric film color grade */}
        {renderVolumetricLightAndGrade()}

        {/* Crushing upper storm-sky weight over M3 desert to heighten solitude & gravity */}
        {isDesert && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(to bottom, rgba(7, 9, 14, 0.44) 0%, rgba(7, 9, 14, 0.16) 36%, rgba(0, 0, 0, 0) 68%)',
            }}
          />
        )}

        {/* Restrained framing vignette */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: isBodeReturn
              ? 'radial-gradient(ellipse 84% 88% at 50% 42%, rgba(0, 0, 0, 0) 60%, rgba(8, 7, 8, 0.50) 100%)'
              : isDesert
                ? 'radial-gradient(ellipse 78% 76% at 46% 52%, rgba(0, 0, 0, 0) 48%, rgba(6, 7, 10, 0.68) 100%)'
                : 'radial-gradient(ellipse 82% 80% at 50% 46%, rgba(0, 0, 0, 0) 56%, rgba(8, 7, 7, 0.58) 100%)',
          }}
        />
      </div>
    );
  }

  // Single-plate movements (M1, M2) and per-fragment storyboard companion plates:
  // rendered with tailored object-position, sky cloud drift, breathing fire/candle/lantern lights & slow drift
  const imgSrc = fragmentPlate?.plateSrc ?? movement.plateAssetSrc ?? ASSETS.prologoDeserto;
  const imgAlt = fragmentPlate?.imageAlt ?? movement.imageAlt;
  const cloudTone = fragmentPlate
    ? fragmentPlate.skyCloudTone && fragmentPlate.skyCloudTone !== 'none'
      ? fragmentPlate.skyCloudTone
      : null
    : movement.visualKind === 'sacred_two_goats'
      ? 'dusk'
      : null;

  return (
    <div
      data-testid={isActive ? plateSlotTestId : undefined}
      data-visual-plate={isActive ? (fragmentPlate ? fragmentPlate.id : 'movement_default') : undefined}
      role={
        movement.visualKind === 'sacred_two_goats' || movement.visualKind === 'hands_burden'
          ? 'img'
          : undefined
      }
      aria-label={
        movement.visualKind === 'sacred_two_goats' || movement.visualKind === 'hands_burden'
          ? imgAlt
          : undefined
      }
      className="relative h-full w-full bg-[#0E0B09]"
    >
      <div
        ref={isActive ? midPlaneRef : undefined}
        data-parallax-layer={isActive ? 'midground' : undefined}
        className="absolute inset-0 overflow-hidden will-change-transform"
        style={{
          transform: initialTransforms.midground.cssTransform,
          transformOrigin: initialTransforms.midground.transformOrigin,
        }}
      >
        <img
          src={imgSrc}
          alt={imgAlt}
          referrerPolicy="no-referrer"
          data-object-position={staging.objectPosition}
          className="h-full w-full object-cover"
          style={{ objectPosition: staging.objectPosition }}
        />
        {cloudTone && renderSkyClouds(cloudTone)}
        {renderPlaneLights('midground')}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              staging.topScrimStyle === 'gentle'
                ? 'radial-gradient(ellipse 84% 86% at 50% 42%, rgba(0, 0, 0, 0) 58%, rgba(8, 7, 7, 0.52) 100%)'
                : 'radial-gradient(ellipse 80% 78% at 50% 46%, rgba(0, 0, 0, 0) 54%, rgba(8, 7, 7, 0.62) 100%)',
          }}
        />
      </div>
      {renderVolumetricLightAndGrade()}
    </div>
  );
};

interface ParticleStore {
  farDrops: Array<{ x: number; y: number; len: number; speed: number; alpha: number; width: number }>;
  nearDrops: Array<{ x: number; y: number; len: number; speed: number; alpha: number; width: number }>;
  windowDrops: Array<{ x: number; y: number; len: number; speed: number; alpha: number; width: number }>;
  windowBeads: Array<{ x: number; y: number; r: number; speed: number; wobblePhase: number; alpha: number }>;
  dustGrains: Array<{ x: number; y: number; r: number; speed: number; alpha: number; phase: number }>;
  groundSand: Array<{ x: number; y: number; len: number; speed: number; alpha: number; phase: number }>;
  windStreaks: Array<{ x: number; y: number; len: number; speed: number; alpha: number; curve: number; phase: number; depth: number }>;
  embers: Array<{ age: number; offsetSeed: number; driftSeed: number; size: number; speed: number; alpha: number }>;
  hoofDust: Array<{ age: number; active: boolean; originX: number; originY: number; vx: number; vy: number; size: number; alpha: number }>;
  steamPuffs: Array<{ age: number; driftSeed: number; size: number; speed: number; alpha: number }>;
  smokeWisps: Array<{ age: number; offsetSeed: number; driftSeed: number; size: number; speed: number; alpha: number }>;
  streetRipples: Array<{ x: number; y: number; age: number; maxR: number; speed: number; alpha: number }>;
  bokehOrbs: Array<{ x: number; y: number; r: number; vx: number; vy: number; alpha: number; phase: number }>;
}

function createPersistentParticles(): ParticleStore {
  return {
    farDrops: Array.from({ length: 82 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 10 + Math.random() * 14,
      speed: 0.42 + Math.random() * 0.34,
      alpha: 0.08 + Math.random() * 0.14,
      width: 0.85,
    })),
    nearDrops: Array.from({ length: 74 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 18 + Math.random() * 28,
      speed: 0.72 + Math.random() * 0.56,
      alpha: 0.14 + Math.random() * 0.24,
      width: 1.25,
    })),
    windowDrops: Array.from({ length: 78 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 16 + Math.random() * 24,
      speed: 0.68 + Math.random() * 0.48,
      alpha: 0.18 + Math.random() * 0.24,
      width: 1.15,
    })),
    windowBeads: Array.from({ length: 18 }, () => ({
      x: 0.08 + Math.random() * 0.84,
      y: Math.random(),
      r: 1.4 + Math.random() * 1.9,
      speed: 0.032 + Math.random() * 0.055,
      wobblePhase: Math.random() * Math.PI * 2,
      alpha: 0.24 + Math.random() * 0.24,
    })),
    dustGrains: Array.from({ length: 58 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.8 + Math.random() * 1.9,
      speed: 0.038 + Math.random() * 0.058,
      alpha: 0.12 + Math.random() * 0.22,
      phase: Math.random() * Math.PI * 2,
    })),
    groundSand: Array.from({ length: 44 }, () => ({
      x: Math.random(),
      y: 0.58 + Math.random() * 0.38,
      len: 28 + Math.random() * 68,
      speed: 0.12 + Math.random() * 0.14,
      alpha: 0.09 + Math.random() * 0.16,
      phase: Math.random() * Math.PI * 2,
    })),
    windStreaks: Array.from({ length: 32 }, (_, idx) => ({
      x: Math.random(),
      y: 0.16 + Math.random() * 0.76,
      len: 90 + Math.random() * 190,
      speed: 0.18 + Math.random() * 0.2,
      alpha: 0.068 + Math.random() * 0.112,
      curve: (Math.random() - 0.5) * 30,
      phase: Math.random() * Math.PI * 2,
      depth: idx % 2 === 0 ? 0 : 1, // 0 = mid-atmosphere behind subject, 1 = foreground
    })),
    embers: Array.from({ length: 24 }, (_, idx) => ({
      age: idx / 24,
      offsetSeed: (Math.random() - 0.5) * 1.5,
      driftSeed: Math.random() * Math.PI * 2,
      size: 1.2 + Math.random() * 2.1,
      speed: 0.18 + Math.random() * 0.18,
      alpha: 0.55 + Math.random() * 0.4,
    })),
    hoofDust: Array.from({ length: 14 }, () => ({
      age: 1,
      active: false,
      originX: 0,
      originY: 0,
      vx: 0,
      vy: 0,
      size: 10,
      alpha: 0,
    })),
    steamPuffs: Array.from({ length: 22 }, (_, idx) => ({
      age: idx / 22,
      driftSeed: (Math.random() - 0.5) * 1.3,
      size: 16 + Math.random() * 26,
      speed: 0.135 + Math.random() * 0.08,
      alpha: 0.17 + Math.random() * 0.14,
    })),
    smokeWisps: Array.from({ length: 18 }, (_, idx) => ({
      age: idx / 18,
      offsetSeed: (Math.random() - 0.5) * 1.4,
      driftSeed: (Math.random() - 0.5) * 1.2,
      size: 28 + Math.random() * 38,
      speed: 0.095 + Math.random() * 0.065,
      alpha: 0.075 + Math.random() * 0.085,
    })),
    streetRipples: Array.from({ length: 20 }, (_, idx) => ({
      x: 0.12 + Math.random() * 0.76,
      y: 0.62 + Math.random() * 0.34,
      age: idx / 20,
      maxR: 10 + Math.random() * 19,
      speed: 0.38 + Math.random() * 0.28,
      alpha: 0.14 + Math.random() * 0.16,
    })),
    bokehOrbs: Array.from({ length: 16 }, () => ({
      x: Math.random(),
      y: 0.08 + Math.random() * 0.82,
      r: 8 + Math.random() * 20,
      vx: (Math.random() - 0.35) * 0.018,
      vy: -(0.006 + Math.random() * 0.014),
      alpha: 0.025 + Math.random() * 0.045,
      phase: Math.random() * Math.PI * 2,
    })),
  };
}

export const PrologueView: React.FC<PrologueViewProps> = ({
  reducedMotion = false,
  muted,
  voiceVolume = 0.78,
  textSpeed = 'normal',
  textAnimationEnabled = true,
  isReplay = false,
  paused = false,
  onToggleMute,
  onOpenPause,
  onComplete,
  onSkip,
}) => {
  const [cursor, setCursor] = useState<PrologueCursor>({
    movementIndex: 0,
    fragmentIndex: 0,
  });
  const [outgoingSnapshot, setOutgoingSnapshot] = useState<{
    movement: PrologueMovement;
    fragmentIndex: number;
    visualKey: string;
    crossfadeMs: number;
    beatElapsedSec: number;
    driftSeconds: number;
    fragmentProgress: number;
    pointer: { nx: number; ny: number };
    movementElapsedSec: number;
  } | null>(null);
  const [activeCrossfadeMs, setActiveCrossfadeMs] = useState<number>(
    PROLOGUE_TRANSITION_TIMING.crossfadeMs
  );
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);
  const [textHoldActive, setTextHoldActive] = useState<boolean>(false);
  const [narrationEnabled, setNarrationEnabled] = useState<boolean>(false);
  const [revealedChars, setRevealedChars] = useState<number>(0);
  const [readingPaused, setReadingPaused] = useState<boolean>(false);
  const [autoAdvanceMode, setAutoAdvanceMode] = useState<boolean>(true);
  const [entranceObservationActive, setEntranceObservationActive] = useState<boolean>(false);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  const stageRef = useRef<HTMLElement | null>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const midAtmoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const windowRainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const windowMaskImgRef = useRef<HTMLImageElement | null>(null);
  const bgPlaneRef = useRef<HTMLDivElement | null>(null);
  const midPlaneRef = useRef<HTMLDivElement | null>(null);
  const subjectMotionRef = useRef<HTMLDivElement | null>(null);
  const fgPlaneRef = useRef<HTMLDivElement | null>(null);
  const cloudBandRef = useRef<HTMLDivElement | null>(null);
  const lightShaftRef = useRef<HTMLDivElement | null>(null);
  const mistVeilRef = useRef<HTMLDivElement | null>(null);
  const beatProgressFillRef = useRef<HTMLSpanElement | null>(null);
  const lightRefs = useRef<(HTMLDivElement | null)[]>([]);
  const entranceZoomPlaneRef = useRef<HTMLDivElement | null>(null);
  const entranceDoorGlowRef = useRef<HTMLDivElement | null>(null);
  const entranceLanternGlowRef = useRef<HTMLDivElement | null>(null);
  const entranceClosingVeilRef = useRef<HTMLDivElement | null>(null);

  // Persistent animation clock & particle store — NEVER recreated on pause/resume
  const particlesRef = useRef<ParticleStore | null>(null);
  if (!particlesRef.current) {
    particlesRef.current = createPersistentParticles();
  }
  const elapsedSecRef = useRef<number>(0);
  const movementElapsedSecRef = useRef<number>(0);
  const beatElapsedSecRef = useRef<number>(0);
  const beatDurationEstSecRef = useRef<number>(7.5);
  const lastStepIndexRef = useRef<number>(0);
  const hoofSpawnCooldownRef = useRef<number>(0);
  const entranceObservationRef = useRef<boolean>(false);
  const entranceElapsedSecRef = useRef<number>(0);
  const entranceCompletedRef = useRef<boolean>(false);
  const entranceLastAudioRainRef = useRef<number>(-1);
  const onCompleteRef = useRef<() => void>(onComplete);
  const lastClockMsRef = useRef<number>(experienceClock.nowMs());
  const liveAtmoRef = useRef({
    dustStrength: 0.46,
    groundSandStrength: 0.14,
    windStreaksStrength: 0.36,
    cloudDriftStrength: 0.44,
    emberStrength: 0.82,
    rainStrength: 0,
    mistStrength: 0.24,
    smokeStrength: 0.68,
    streetReflectionStrength: 0,
  });

  // Smoothly eased pointer & fragment-dolly state (single source of truth; returns smoothly to 0 on pointer leave)
  const targetPointerRef = useRef<{ nx: number; ny: number }>({ nx: 0, ny: 0 });
  const currentPointerRef = useRef<{ nx: number; ny: number }>({ nx: 0, ny: 0 });
  const targetFragProgRef = useRef<number>(0);
  const currentFragProgRef = useRef<number>(0);
  const fragmentIndexRef = useRef<number>(cursor.fragmentIndex);

  const movement = getPrologueMovement(cursor.movementIndex);
  const resolvedVisual = useMemo(
    () => resolvePrologueEffectiveStaging(movement.id, cursor.fragmentIndex),
    [movement.id, cursor.fragmentIndex]
  );
  const staging = resolvedVisual.staging;
  const activeFragmentPlate = resolvedVisual.fragmentPlate;
  const visualKey = resolvedVisual.visualKey;
  const activeShotSpec = useMemo(() => getPrologueShotSpec(visualKey), [visualKey]);

  const outgoingResolved = useMemo(
    () =>
      outgoingSnapshot
        ? resolvePrologueEffectiveStaging(outgoingSnapshot.movement.id, outgoingSnapshot.fragmentIndex)
        : null,
    [outgoingSnapshot]
  );
  const outgoingShotSpec = useMemo(
    () => (outgoingSnapshot ? getPrologueShotSpec(outgoingSnapshot.visualKey) : null),
    [outgoingSnapshot]
  );

  // Live reactive refs so animation & transition effects never reset unnecessarily
  const pausedRef = useRef<boolean>(paused);
  const reducedMotionRef = useRef<boolean>(reducedMotion);
  const visualKeyRef = useRef<string>(visualKey);
  const activeShotSpecRef = useRef<PrologueShotMotionSpec>(activeShotSpec);
  const prevVisualRef = useRef<{ movementIndex: number; fragmentIndex: number; visualKey: string }>({
    movementIndex: cursor.movementIndex,
    fragmentIndex: cursor.fragmentIndex,
    visualKey,
  });
  const cancelFadeRef = useRef<(() => void) | null>(null);
  const cancelTextHoldRef = useRef<(() => void) | null>(null);
  const stagingRef = useRef<PrologueMovementStaging>(staging);
  const stageSizeRef = useRef<{ width: number; height: number }>(stageSize);

  const activeFragment =
    movement.fragments[cursor.fragmentIndex] ?? movement.fragments[0] ?? movement.lines;
  const fullFragmentText = useMemo(() => activeFragment.join('\n'), [activeFragment]);
  const cadence = useMemo(
    () => getTextRevealCadence(textSpeed, textAnimationEnabled, reducedMotion),
    [textSpeed, textAnimationEnabled, reducedMotion]
  );
  const cadenceImmediateRef = useRef<boolean>(cadence.immediate);

  useEffect(() => {
    fragmentIndexRef.current = cursor.fragmentIndex;
    targetFragProgRef.current =
      movement.fragments.length > 1
        ? cursor.fragmentIndex / (movement.fragments.length - 1)
        : 0;
  }, [cursor.fragmentIndex, movement.fragments.length]);

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) {
      lastClockMsRef.current = experienceClock.nowMs();
    }
  }, [paused]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    stagingRef.current = staging;
    visualKeyRef.current = visualKey;
    activeShotSpecRef.current = activeShotSpec;
    if (lightRefs.current.length > staging.lights.length) {
      lightRefs.current.length = staging.lights.length;
    }
  }, [staging, visualKey, activeShotSpec]);

  // Estimate live beat total duration (reveal + contemplative auto-hold) for smooth continuous hairline scrub
  useEffect(() => {
    const revealMs = cadence.immediate
      ? 0
      : (fullFragmentText.length / Math.max(1, cadence.stepChars)) * cadence.intervalMs * 1.15;
    const holdMs = computePrologueAutoHoldMs({
      movementId: movement.id,
      fragmentIndex: cursor.fragmentIndex,
      textLength: fullFragmentText.length,
      textSpeed,
      immediate: cadence.immediate,
    });
    beatDurationEstSecRef.current = Math.max(3.5, (revealMs + holdMs) / 1000);
  }, [movement.id, cursor.fragmentIndex, fullFragmentText.length, textSpeed, cadence]);

  useEffect(() => {
    stageSizeRef.current = stageSize;
  }, [stageSize]);

  useEffect(() => {
    cadenceImmediateRef.current = cadence.immediate;
  }, [cadence.immediate]);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    entranceObservationRef.current = entranceObservationActive;
  }, [entranceObservationActive]);

  // Measure real stage size so painting-to-stage projections stay exact across any viewport/resize
  useEffect(() => {
    const updateSize = () => {
      const rect = stageRef.current?.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect?.width || window.innerWidth || 1280));
      const h = Math.max(1, Math.round(rect?.height || window.innerHeight || 720));
      stageSizeRef.current = { width: w, height: h };
      setStageSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Eagerly preload ALL 12 prologue beats on mount so every optical lap-dissolve is instant with zero decode stutter
  useEffect(() => {
    preloadImageUrls(getAllPrologueAssetUrls());
  }, []);

  // Also ensure current + next movement's separated layers stay warm
  useEffect(() => {
    const currentUrls = getPrologueMovementAssetUrls(movement.id, movement.plateAssetSrc);
    preloadImageUrls(currentUrls);
    const nextIdx = cursor.movementIndex + 1;
    if (nextIdx < PROLOGUE_MOVEMENTS.length) {
      const nextMov = getPrologueMovement(nextIdx);
      preloadImageUrls(getPrologueMovementAssetUrls(nextMov.id, nextMov.plateAssetSrc));
    }
  }, [cursor.movementIndex, movement.id, movement.plateAssetSrc]);

  // Load M5 architectural window mask image once for exact gothic mullion masking
  useEffect(() => {
    const maskUrl = staging.separatedLayers?.windowMaskSrc;
    if (!maskUrl || typeof Image === 'undefined') {
      windowMaskImgRef.current = null;
      return;
    }
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      windowMaskImgRef.current = img;
    };
    img.src = maskUrl;
    if (img.complete && img.naturalWidth > 0) {
      windowMaskImgRef.current = img;
    }
  }, [staging.separatedLayers?.windowMaskSrc]);

  const initialTransforms = useMemo(
    () =>
      computePrologueLayerTransforms(movement.id, reducedMotion ? { nx: 0, ny: 0 } : currentPointerRef.current, {
        reducedMotion,
        driftSeconds: reducedMotion ? 0 : elapsedSecRef.current,
        fragmentProgress: reducedMotion ? 0 : currentFragProgRef.current,
        stagingOverride: staging,
        visualKey,
        beatElapsedSec: reducedMotion ? 0 : 0,
      }),
    [movement.id, staging, visualKey, reducedMotion]
  );

  const initialSubjectMotion = useMemo(
    () =>
      computePrologueSubjectMotion(movement.id, {
        elapsedSec: reducedMotion ? 0 : movementElapsedSecRef.current,
        fragmentIndex: cursor.fragmentIndex,
        reducedMotion: reducedMotion || Boolean(activeFragmentPlate),
      }),
    [movement.id, cursor.fragmentIndex, activeFragmentPlate, reducedMotion]
  );

  const outgoingTransforms = useMemo(
    () =>
      outgoingSnapshot && outgoingResolved
        ? computePrologueLayerTransforms(
            outgoingSnapshot.movement.id,
            reducedMotion ? { nx: 0, ny: 0 } : outgoingSnapshot.pointer,
            {
              reducedMotion,
              driftSeconds: reducedMotion ? 0 : outgoingSnapshot.driftSeconds,
              fragmentProgress: reducedMotion ? 0 : outgoingSnapshot.fragmentProgress,
              stagingOverride: outgoingResolved.staging,
              visualKey: outgoingSnapshot.visualKey,
              beatElapsedSec: reducedMotion ? 0 : outgoingSnapshot.beatElapsedSec,
            }
          )
        : null,
    [outgoingSnapshot, outgoingResolved, reducedMotion]
  );

  const outgoingSubjectMotion = useMemo(
    () =>
      outgoingSnapshot && outgoingResolved
        ? computePrologueSubjectMotion(outgoingSnapshot.movement.id, {
            elapsedSec: reducedMotion ? 0 : outgoingSnapshot.movementElapsedSec,
            fragmentIndex: outgoingSnapshot.fragmentIndex,
            reducedMotion: reducedMotion || Boolean(outgoingResolved.fragmentPlate),
          })
        : null,
    [outgoingSnapshot, outgoingResolved, reducedMotion]
  );

  const fragmentFullyRevealed =
    cadence.immediate || (!textHoldActive && revealedChars >= fullFragmentText.length);

  // Sync acoustic crossfade (desert wind -> morning rain) and arrival musical mood across the 6 movements
  useEffect(() => {
    cafeAudio.setMusicalMood('chegada');
    cafeAudio.startAmbience(movement.acousticEnv);
    cafeAudio.setPrologueRainBlend(movement.rainBlend);
  }, [movement.acousticEnv, movement.rainBlend]);

  // Clean up any active transition timers only on unmount
  useEffect(() => {
    return () => {
      cancelFadeRef.current?.();
      cancelTextHoldRef.current?.();
      cancelFadeRef.current = null;
      cancelTextHoldRef.current = null;
    };
  }, []);

  // Ritual transition across BOTH movements AND intra-movement companion storyboard frames.
  // Depends strictly on cursor visual indices so changing textSpeed or reducedMotion mid-transition
  // can NEVER cancel callbacks and strand isTransitioning/outgoingSnapshot!
  useEffect(() => {
    const prev = prevVisualRef.current;
    const movementChanged = prev.movementIndex !== cursor.movementIndex;
    const visualChanged = prev.visualKey !== visualKey;
    if (!movementChanged && !visualChanged) return;

    const prevMov = getPrologueMovement(prev.movementIndex);
    const nextMov = getPrologueMovement(cursor.movementIndex);
    const prevFragmentIndex = prev.fragmentIndex;
    const prevVisualKey = prev.visualKey;
    prevVisualRef.current = {
      movementIndex: cursor.movementIndex,
      fragmentIndex: cursor.fragmentIndex,
      visualKey,
    };

    // Capture exact live camera state of the outgoing beat BEFORE resetting beatElapsedSecRef,
    // so the outgoing layer dissolves out seamlessly from its real moving frame with zero snap-back!
    const snapshotBeatElapsed = beatElapsedSecRef.current;
    const snapshotDriftSeconds = elapsedSecRef.current;
    const snapshotFragProg = currentFragProgRef.current;
    const snapshotPointer = { ...currentPointerRef.current };
    const snapshotMovementElapsed = movementElapsedSecRef.current;

    beatElapsedSecRef.current = 0;

    if (movementChanged) {
      // Reset per-movement walking journey clock, footstep counter & hoof dust cleanly on movement change (never on pause!)
      movementElapsedSecRef.current = 0;
      lastStepIndexRef.current = 0;
      currentFragProgRef.current = 0;
      hoofSpawnCooldownRef.current = 0;
      if (particlesRef.current) {
        for (const puff of particlesRef.current.hoofDust) {
          puff.active = false;
          puff.age = 1;
        }
      }

      cafeAudio.playPrologueMovementTransition(
        prevMov.acousticEnv,
        nextMov.acousticEnv,
        nextMov.rainBlend
      );
    }

    cancelFadeRef.current?.();
    cancelTextHoldRef.current?.();
    cancelFadeRef.current = null;
    cancelTextHoldRef.current = null;

    if (reducedMotionRef.current) {
      setOutgoingSnapshot(null);
      setIsTransitioning(false);
      setTextHoldActive(false);
      return;
    }

    const durationMs = movementChanged
      ? PROLOGUE_TRANSITION_TIMING.crossfadeMs
      : PROLOGUE_TRANSITION_TIMING.fragmentCrossfadeMs;

    setActiveCrossfadeMs(durationMs);
    setOutgoingSnapshot({
      movement: prevMov,
      fragmentIndex: prevFragmentIndex,
      visualKey: prevVisualKey,
      crossfadeMs: durationMs,
      beatElapsedSec: snapshotBeatElapsed,
      driftSeconds: snapshotDriftSeconds,
      fragmentProgress: snapshotFragProg,
      pointer: snapshotPointer,
      movementElapsedSec: snapshotMovementElapsed,
    });
    setIsTransitioning(true);

    // Preserve the full ritual text pause on movement transitions; intra-movement fragment
    // crossfades keep reading fluid while the companion painting smoothly dissolves in.
    const shouldHoldText = movementChanged && !cadenceImmediateRef.current;
    setTextHoldActive(shouldHoldText);

    cancelFadeRef.current = experienceClock.setTimeout(() => {
      cancelFadeRef.current = null;
      setIsTransitioning(false);
      setOutgoingSnapshot(null);
    }, durationMs);

    if (shouldHoldText) {
      cancelTextHoldRef.current = experienceClock.setTimeout(() => {
        cancelTextHoldRef.current = null;
        setTextHoldActive(false);
      }, PROLOGUE_TRANSITION_TIMING.textRevealPauseMs);
    }
  }, [cursor.movementIndex, cursor.fragmentIndex, visualKey]);

  // Safety recovery: if reducedMotion turns ON mid-transition or while pointer was offset,
  // immediately clear outgoing transition state, cancel residual pointer offsets, and stabilize all layers.
  useEffect(() => {
    if (!reducedMotion) return;
    cancelFadeRef.current?.();
    cancelTextHoldRef.current?.();
    cancelFadeRef.current = null;
    cancelTextHoldRef.current = null;
    setOutgoingSnapshot(null);
    setIsTransitioning(false);
    setTextHoldActive(false);
    targetPointerRef.current = { nx: 0, ny: 0 };
    currentPointerRef.current = { nx: 0, ny: 0 };

    const neutral = computePrologueLayerTransforms(stagingRef.current.movementId, { nx: 0, ny: 0 }, {
      reducedMotion: true,
      driftSeconds: 0,
      fragmentProgress: 0,
      stagingOverride: stagingRef.current,
    });
    const neutralSubject = computePrologueSubjectMotion(stagingRef.current.movementId, {
      elapsedSec: 0,
      fragmentIndex: 0,
      reducedMotion: true,
    });
    if (bgPlaneRef.current) bgPlaneRef.current.style.transform = neutral.background.cssTransform;
    if (midPlaneRef.current) midPlaneRef.current.style.transform = neutral.midground.cssTransform;
    if (subjectMotionRef.current) {
      subjectMotionRef.current.style.transform = neutralSubject.cssTransform;
      subjectMotionRef.current.style.transformOrigin = neutralSubject.transformOrigin;
    }
    if (fgPlaneRef.current) fgPlaneRef.current.style.transform = neutral.foreground.cssTransform;
    if (cloudBandRef.current) cloudBandRef.current.style.transform = 'translate3d(0, 0, 0)';
    if (mistVeilRef.current) mistVeilRef.current.style.transform = 'translate3d(0, 0, 0)';
  }, [reducedMotion]);

  // Safety recovery: if cadence becomes immediate mid-transition, release textHoldActive & reveal text cleanly
  useEffect(() => {
    if (!cadence.immediate) return;
    cancelTextHoldRef.current?.();
    cancelTextHoldRef.current = null;
    setTextHoldActive(false);
    setRevealedChars(fullFragmentText.length);
  }, [cadence.immediate, fullFragmentText.length]);

  // Reset reveal progress cleanly on fragment change
  useEffect(() => {
    if (cadence.immediate) {
      setRevealedChars(fullFragmentText.length);
      setTextHoldActive(false);
      return;
    }
    setRevealedChars(0);
  }, [movement.id, cursor.fragmentIndex, fullFragmentText.length, cadence.immediate]);

  // Progressive fragment reveal governed strictly by experienceClock (pausing reading halts reveal only; world stays alive)
  useEffect(() => {
    if (
      cadence.immediate ||
      textHoldActive ||
      readingPaused ||
      revealedChars >= fullFragmentText.length
    ) {
      return;
    }
    const prevChar = revealedChars > 0 ? fullFragmentText[revealedChars - 1] ?? '' : '';
    const delayMs = getCharacterRevealDelayMs(prevChar, cadence.intervalMs);
    return experienceClock.setTimeout(() => {
      const nextCount = Math.min(fullFragmentText.length, revealedChars + cadence.stepChars);
      const revealedChar = fullFragmentText[revealedChars] ?? '';
      if (revealedChar) {
        cafeAudio.playTextBlip('narrator', revealedChar, revealedChars, false);
      }
      setRevealedChars(nextCount);
    }, delayMs);
  }, [cadence, textHoldActive, readingPaused, revealedChars, fullFragmentText]);

  // Optional browser speech narration routed centrally through cafeAudio
  useEffect(() => {
    cafeAudio.stopNarration();
    if (!narrationEnabled || muted || voiceVolume <= 0.01) return;

    const spoken =
      movement.visualKind === 'portal_title_card'
        ? `${movement.title}. ${movement.subtitle ?? ''}. ${movement.portalLabel ?? ''}. ${activeFragment.join(' ')}`
        : activeFragment.join(' ');
    cafeAudio.speakNarration(spoken, { lang: 'pt-BR', rate: 0.88, pitch: 0.86 });

    return () => {
      cafeAudio.stopNarration();
    };
  }, [
    narrationEnabled,
    muted,
    voiceVolume,
    movement.id,
    movement.visualKind,
    movement.title,
    movement.subtitle,
    movement.portalLabel,
    cursor.fragmentIndex,
    activeFragment,
  ]);

  // Unified zero-React-re-render single-clock loop for layered parallax, walking gait, drift,
  // wind gusts, sky clouds, depth-sandwiched dust/shadows, altar embers, window rain & glass beads,
  // fire/candle smoke, and cup-anchored coffee steam.
  // Deliberately omits `paused` from dependencies so pausing NEVER recreates or resets particles/elapsed time!
  useEffect(() => {
    const fgCanvas = fgCanvasRef.current;
    if (!fgCanvas) return;
    const fgCtx = fgCanvas.getContext('2d');
    if (!fgCtx) return;

    const particles = particlesRef.current!;

    const syncCanvasSizes = () => {
      const fgRect = fgCanvas.getBoundingClientRect();
      const fw = Math.max(1, Math.floor(fgRect.width || stageSizeRef.current.width));
      const fh = Math.max(1, Math.floor(fgRect.height || stageSizeRef.current.height));
      if (fgCanvas.width !== fw || fgCanvas.height !== fh) {
        fgCanvas.width = fw;
        fgCanvas.height = fh;
      }
      const midCanvas = midAtmoCanvasRef.current;
      if (midCanvas) {
        const mr = midCanvas.getBoundingClientRect();
        const mw = Math.max(1, Math.floor(mr.width || fw));
        const mh = Math.max(1, Math.floor(mr.height || fh));
        if (midCanvas.width !== mw || midCanvas.height !== mh) {
          midCanvas.width = mw;
          midCanvas.height = mh;
        }
      }
      const winCanvas = windowRainCanvasRef.current;
      if (winCanvas) {
        const wr = winCanvas.getBoundingClientRect();
        const ww = Math.max(1, Math.floor(wr.width || fw));
        const wh = Math.max(1, Math.floor(wr.height || fh));
        if (winCanvas.width !== ww || winCanvas.height !== wh) {
          winCanvas.width = ww;
          winCanvas.height = wh;
        }
      }
    };

    syncCanvasSizes();
    window.addEventListener('resize', syncCanvasSizes);

    const drawWindStreaks = (
      ctx: CanvasRenderingContext2D,
      targetDepth: 0 | 1,
      w: number,
      h: number,
      dt: number,
      isReduced: boolean,
      strength: number,
      wind: ReturnType<typeof computePrologueWindGust>,
      shiftX: number,
      shiftY: number,
      isSplitDesert: boolean,
      warmTone: boolean,
      elapsedSec: number
    ) => {
      if (strength <= 0.02) return;
      const isSlowDesert = stagingRef.current.movementId === 'm3_deserto';
      const speedMul = isSlowDesert
        ? 0.34 + wind.intensity * 0.42
        : 0.65 + wind.intensity * 1.15;
      ctx.save();
      ctx.lineCap = 'round';
      for (const st of particles.windStreaks) {
        if (st.depth !== targetDepth) continue;
        if (!isReduced && dt > 0) {
          st.x += st.speed * speedMul * wind.directionX * dt;
          if (wind.directionX > 0 && st.x > 1.24) {
            st.x = -0.22;
            st.y = 0.16 + Math.random() * 0.74;
          } else if (wind.directionX < 0 && st.x < -0.24) {
            st.x = 1.22;
            st.y = 0.16 + Math.random() * 0.74;
          }
        }
        const sideMask = isSplitDesert
          ? Math.max(0, Math.min(1, (0.64 - st.x) / 0.28))
          : 1;
        const gustBoost = 0.65 + wind.gustPulse * 0.95;
        const alpha = st.alpha * strength * gustBoost * sideMask;
        if (alpha <= 0.008) continue;

        const px = st.x * w + shiftX;
        const py = st.y * h + Math.sin(elapsedSec * 1.15 + st.phase) * 7 + shiftY;
        const halfLen = st.len * (0.82 + wind.gustPulse * 0.42) * 0.5;
        const x0 = px - halfLen * wind.directionX;
        const x1 = px + halfLen * wind.directionX;
        const y0 = py + st.curve * 0.28;
        const y1 = py - st.curve * 0.22;
        const ctrlY = py + Math.sin(elapsedSec * 1.6 + st.phase) * 10 - st.curve * 0.45;

        const rgb = warmTone ? '234, 192, 134' : '192, 214, 232';
        const grad = ctx.createLinearGradient(x0, y0, x1, y1);
        grad.addColorStop(0, `rgba(${rgb}, 0)`);
        grad.addColorStop(0.4, `rgba(${rgb}, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.72, `rgba(${rgb}, ${(alpha * 0.68).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = targetDepth === 0 ? 1.45 : 2.05;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(px, ctrlY, x1, y1);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawFrame = (dt: number) => {
      const currentStaging = stagingRef.current;
      const targetAtmo = currentStaging.atmosphere;
      const lights = currentStaging.lights;
      const isReduced = reducedMotionRef.current;

      // Smoothly cross-blend atmospheric intensities across cuts so dust, embers, smoke,
      // wind streaks, and rain organically swell & recede instead of popping in 1 frame
      const liveAtmo = liveAtmoRef.current;
      if (isReduced || dt <= 0) {
        liveAtmo.dustStrength = targetAtmo.dustStrength;
        liveAtmo.groundSandStrength = targetAtmo.groundSandStrength;
        liveAtmo.windStreaksStrength = targetAtmo.windStreaksStrength;
        liveAtmo.cloudDriftStrength = targetAtmo.cloudDriftStrength;
        liveAtmo.emberStrength = targetAtmo.emberStrength;
        liveAtmo.rainStrength = targetAtmo.rainStrength;
        liveAtmo.mistStrength = targetAtmo.mistStrength;
        liveAtmo.smokeStrength = targetAtmo.smokeStrength;
        liveAtmo.streetReflectionStrength = targetAtmo.streetReflectionStrength;
      } else {
        const atmoLerp = 1 - Math.exp(-dt * 2.2);
        liveAtmo.dustStrength += (targetAtmo.dustStrength - liveAtmo.dustStrength) * atmoLerp;
        liveAtmo.groundSandStrength += (targetAtmo.groundSandStrength - liveAtmo.groundSandStrength) * atmoLerp;
        liveAtmo.windStreaksStrength += (targetAtmo.windStreaksStrength - liveAtmo.windStreaksStrength) * atmoLerp;
        liveAtmo.cloudDriftStrength += (targetAtmo.cloudDriftStrength - liveAtmo.cloudDriftStrength) * atmoLerp;
        liveAtmo.emberStrength += (targetAtmo.emberStrength - liveAtmo.emberStrength) * atmoLerp;
        liveAtmo.rainStrength += (targetAtmo.rainStrength - liveAtmo.rainStrength) * atmoLerp;
        liveAtmo.mistStrength += (targetAtmo.mistStrength - liveAtmo.mistStrength) * atmoLerp;
        liveAtmo.smokeStrength += (targetAtmo.smokeStrength - liveAtmo.smokeStrength) * atmoLerp;
        liveAtmo.streetReflectionStrength +=
          (targetAtmo.streetReflectionStrength - liveAtmo.streetReflectionStrength) * atmoLerp;
      }
      const atmo = {
        ...targetAtmo,
        dustStrength: liveAtmo.dustStrength,
        groundSandStrength: liveAtmo.groundSandStrength,
        windStreaksStrength: liveAtmo.windStreaksStrength,
        cloudDriftStrength: liveAtmo.cloudDriftStrength,
        emberStrength: liveAtmo.emberStrength,
        rainStrength: liveAtmo.rainStrength,
        mistStrength: liveAtmo.mistStrength,
        smokeStrength: liveAtmo.smokeStrength,
        streetReflectionStrength: liveAtmo.streetReflectionStrength,
      };

      const isEntranceObs = entranceObservationRef.current;

      if (dt > 0) {
        if (isEntranceObs) {
          entranceElapsedSecRef.current += dt;
        }
        if (!isReduced) {
          elapsedSecRef.current += dt;
          if (!isEntranceObs) {
            movementElapsedSecRef.current += dt;
            beatElapsedSecRef.current += dt;
          }
          hoofSpawnCooldownRef.current = Math.max(0, hoofSpawnCooldownRef.current - dt);
          // Smooth exponential ease toward targetPointerRef & targetFragProgRef
          const lerpAlpha = 1 - Math.exp(-dt * 5.6);
          const cur = currentPointerRef.current;
          const tgt = targetPointerRef.current;
          cur.nx += (tgt.nx - cur.nx) * lerpAlpha;
          cur.ny += (tgt.ny - cur.ny) * lerpAlpha;
          if (Math.abs(cur.nx) < 0.0005 && tgt.nx === 0) cur.nx = 0;
          if (Math.abs(cur.ny) < 0.0005 && tgt.ny === 0) cur.ny = 0;

          const fragAlpha = 1 - Math.exp(-dt * 1.85);
          currentFragProgRef.current += (targetFragProgRef.current - currentFragProgRef.current) * fragAlpha;
        }
      }

      const elapsedSec = elapsedSecRef.current;
      const movementElapsedSec = movementElapsedSecRef.current;
      const beatElapsedSec = beatElapsedSecRef.current;
      const ptr = isReduced || isEntranceObs ? { nx: 0, ny: 0 } : currentPointerRef.current;
      const wind = computePrologueWindGust(elapsedSec, currentStaging.movementId, isReduced);

      // Wordless café entrance observation scene: slow zoom into the doorway + swelling rain sound + zero text
      if (isEntranceObs) {
        const zoom = computePrologueEntranceZoom(entranceElapsedSecRef.current, isReduced);
        if (entranceZoomPlaneRef.current) {
          entranceZoomPlaneRef.current.style.transform = zoom.cssTransform;
          entranceZoomPlaneRef.current.style.transformOrigin = zoom.transformOrigin;
        }
        if (entranceDoorGlowRef.current) {
          const glowPulse = isReduced ? 0.72 : 0.62 + zoom.progress * 0.34 + Math.sin(elapsedSec * 2.1) * 0.05;
          entranceDoorGlowRef.current.style.opacity = Math.min(1, glowPulse).toFixed(3);
        }
        if (entranceLanternGlowRef.current) {
          const lanternPulse = isReduced
            ? 0.78
            : 0.68 + 0.22 * Math.sin(elapsedSec * 3.4) + 0.08 * Math.sin(elapsedSec * 8.1);
          entranceLanternGlowRef.current.style.opacity = Math.min(1, lanternPulse).toFixed(3);
        }
        if (entranceClosingVeilRef.current) {
          entranceClosingVeilRef.current.style.opacity = zoom.closingVeilOpacity.toFixed(3);
        }
        if (Math.abs(zoom.rainBlend - entranceLastAudioRainRef.current) >= 0.025) {
          entranceLastAudioRainRef.current = zoom.rainBlend;
          cafeAudio.setPrologueRainBlend(zoom.rainBlend, 0.28);
        }

        // Draw rising rain intensity & glistening wet cobblestone ripples over the approaching doorway
        syncCanvasSizes();
        const ew = fgCanvas.width;
        const eh = fgCanvas.height;
        fgCtx.clearRect(0, 0, ew, eh);
        const rainBoost = 0.85 + zoom.progress * 0.45;
        const rainSlant = 0.15 + zoom.progress * 0.05;
        const rainSpeedMul = 0.92 + zoom.progress * 0.28;
        const drawEntranceRain = (
          drops: typeof particles.farDrops,
          colorRgb: string
        ) => {
          fgCtx.lineCap = 'round';
          for (const d of drops) {
            if (!isReduced && dt > 0) {
              d.y += d.speed * rainSpeedMul * dt;
              d.x -= d.speed * rainSlant * dt;
              if (d.y > 1.08) {
                d.y = -0.06;
                d.x = Math.random();
              }
              if (d.x < -0.08) d.x += 1.12;
            }
            const alpha = Math.min(0.48, d.alpha * rainBoost);
            if (alpha <= 0.01) continue;
            const px = d.x * ew;
            const py = d.y * eh;
            fgCtx.lineWidth = d.width;
            fgCtx.strokeStyle = `rgba(${colorRgb}, ${alpha.toFixed(3)})`;
            fgCtx.beginPath();
            fgCtx.moveTo(px, py);
            fgCtx.lineTo(px - d.len * rainSlant, py + d.len);
            fgCtx.stroke();
          }
        };
        drawEntranceRain(particles.farDrops, '172, 200, 222');
        drawEntranceRain(particles.nearDrops, '204, 224, 240');

        for (const r of particles.streetRipples) {
          if (!isReduced && dt > 0) {
            r.age += r.speed * (1 + zoom.progress * 0.25) * dt;
            if (r.age >= 1) {
              r.age = 0;
              r.x = Math.random();
              r.y = 0.62 + Math.random() * 0.34;
            }
          }
          const rxNorm = 0.28 + Math.max(0, Math.min(1, r.x)) * 0.68;
          const ryFrac = Math.max(0, Math.min(1, (r.y - 0.62) / 0.34));
          const ryNorm = 0.80 + ryFrac * 0.18;
          const env = Math.sin(r.age * Math.PI);
          const alpha = r.alpha * (0.72 + zoom.progress * 0.36) * env;
          if (alpha <= 0.008) continue;
          const rx = r.maxR * (0.28 + r.age * 1.05);
          const ry = rx * 0.28;
          fgCtx.strokeStyle = `rgba(222, 190, 136, ${alpha.toFixed(3)})`;
          fgCtx.lineWidth = 0.95;
          fgCtx.beginPath();
          fgCtx.ellipse(rxNorm * ew, ryNorm * eh, rx, ry, 0, 0, Math.PI * 2);
          fgCtx.stroke();
        }

        if (zoom.completed && !entranceCompletedRef.current) {
          entranceCompletedRef.current = true;
          onCompleteRef.current();
        }
        return;
      }

      const liveTransforms = computePrologueLayerTransforms(currentStaging.movementId, ptr, {
        reducedMotion: isReduced,
        driftSeconds: isReduced ? 0 : elapsedSec,
        fragmentProgress: isReduced ? 0 : currentFragProgRef.current,
        stagingOverride: currentStaging,
        visualKey: visualKeyRef.current,
        beatElapsedSec: isReduced ? 0 : beatElapsedSec,
      });
      const hasSeparatedSubject = Boolean(currentStaging.separatedLayers?.midgroundSrc);
      const subjectMotion = computePrologueSubjectMotion(currentStaging.movementId, {
        elapsedSec: isReduced ? 0 : movementElapsedSec,
        fragmentIndex: fragmentIndexRef.current,
        reducedMotion: isReduced || !hasSeparatedSubject,
      });

      // Update continuous cinema timeline scrub bar without React re-renders
      if (beatProgressFillRef.current) {
        const beatRatio = isReduced
          ? 1
          : Math.max(0.06, Math.min(1, beatElapsedSec / Math.max(2.5, beatDurationEstSecRef.current)));
        beatProgressFillRef.current.style.transform = `scaleX(${beatRatio.toFixed(4)})`;
      }

      // Trigger subtle, authentic footstep sound strictly once per discrete planted step (1.3s on M3, 1.65s on M4)
      // strictly when the separated walking subject plane is on screen (never on companion still plates)
      if (!isReduced && hasSeparatedSubject && dt > 0 && subjectMotion.stepIndex > lastStepIndexRef.current) {
        lastStepIndexRef.current = subjectMotion.stepIndex;
        if (currentStaging.movementId === 'm3_deserto') {
          const proximity = 0.95 - subjectMotion.walkProgress * 0.42;
          cafeAudio.playPrologueFootstep('desert_sand', proximity);
        } else if (currentStaging.movementId === 'm4_retorno') {
          const proximity = 0.58 + subjectMotion.walkProgress * 0.36;
          cafeAudio.playPrologueFootstep('wet_cobble', proximity);
        }
      }

      // 1. Apply ONE single transform per separated depth plane + solemn discrete-step motion on isolated subject
      if (bgPlaneRef.current) {
        bgPlaneRef.current.style.transform = liveTransforms.background.cssTransform;
        bgPlaneRef.current.style.transformOrigin = liveTransforms.background.transformOrigin;
      }
      if (midPlaneRef.current) {
        midPlaneRef.current.style.transform = liveTransforms.midground.cssTransform;
        midPlaneRef.current.style.transformOrigin = liveTransforms.midground.transformOrigin;
      }
      if (subjectMotionRef.current) {
        subjectMotionRef.current.style.transform = subjectMotion.cssTransform;
        subjectMotionRef.current.style.transformOrigin = subjectMotion.transformOrigin;
      }
      if (fgPlaneRef.current) {
        fgPlaneRef.current.style.transform = liveTransforms.foreground.cssTransform;
        fgPlaneRef.current.style.transformOrigin = liveTransforms.foreground.transformOrigin;
      }

      // Drifting volumetric light shaft gliding across painted surfaces for cinema lighting life
      const activeShaft = activeShotSpecRef.current.lightShaft;
      if (lightShaftRef.current && activeShaft) {
        const shaftWave = isReduced
          ? 0
          : Math.sin((elapsedSec * Math.PI * 2) / activeShaft.periodSec);
        const shaftDx = shaftWave * activeShaft.driftPx + liveTransforms.midground.x * 0.42;
        const shaftOpacity = isReduced
          ? activeShaft.opacity * 0.65
          : activeShaft.opacity * (0.64 + 0.36 * (0.5 + 0.5 * Math.sin(elapsedSec * 0.72 + 0.6)));
        lightShaftRef.current.style.transform = `translate3d(${shaftDx.toFixed(1)}px, 0, 0) rotate(${activeShaft.angleDeg}deg)`;
        lightShaftRef.current.style.opacity = shaftOpacity.toFixed(3);
      }

      // Drifting sky cloud bank (M1 dusk clouds, M3 desert storm sky, M4 threshold clouds, M6 dawn clouds)
      if (cloudBandRef.current && atmo.cloudDriftStrength > 0.01) {
        const cloudShiftX = isReduced
          ? 0
          : Math.sin(elapsedSec * 0.16) * 52 + wind.gustPulse * 14 * wind.directionX;
        const cloudShiftY = isReduced ? 0 : Math.cos(elapsedSec * 0.11) * 6;
        cloudBandRef.current.style.transform = `translate3d(${cloudShiftX.toFixed(1)}px, ${cloudShiftY.toFixed(1)}px, 0)`;
      }

      // Soft foreground mist ribbon (single foreground parallax offset + wind gust breathe)
      if (mistVeilRef.current && atmo.mistStrength > 0.01) {
        const mistShiftX = isReduced
          ? 0
          : Math.sin(elapsedSec * 0.28) * 26 + wind.gustPulse * 18 * wind.directionX + liveTransforms.foreground.x * 0.72;
        const mistShiftY = isReduced ? 0 : liveTransforms.foreground.y * 0.5;
        const mistOpacity = isReduced
          ? atmo.mistStrength * 0.78
          : atmo.mistStrength * (0.72 + 0.28 * Math.sin(elapsedSec * 0.45) + wind.gustPulse * 0.12);
        mistVeilRef.current.style.transform = `translate3d(${mistShiftX.toFixed(1)}px, ${mistShiftY.toFixed(1)}px, 0)`;
        mistVeilRef.current.style.opacity = Math.min(0.95, mistOpacity).toFixed(3);
      }

      // 2. Update organic breathing/flickering light overlays anchored to their real physical planes
      for (let i = 0; i < lights.length; i++) {
        const el = lightRefs.current[i];
        const spec = lights[i];
        if (!el || !spec) continue;
        if (isReduced) {
          el.style.opacity = ((spec.minOpacity + spec.maxOpacity) * 0.5).toFixed(3);
        } else {
          const wave =
            0.5 +
            0.32 * Math.sin((elapsedSec * Math.PI * 2) / spec.periodSec + i * 1.4) +
            0.14 * Math.sin((elapsedSec * Math.PI * 2) / (spec.periodSec * 0.43) + i * 0.8) +
            0.06 * Math.sin(elapsedSec * 7.4 + i * 2.1);
          const opacity = spec.minOpacity + (spec.maxOpacity - spec.minOpacity) * Math.max(0, Math.min(1, wave));
          el.style.opacity = opacity.toFixed(3);
        }
      }

      syncCanvasSizes();
      const w = fgCanvas.width;
      const h = fgCanvas.height;
      const stageDims = { width: w, height: h };
      fgCtx.clearRect(0, 0, w, h);

      // Single foreground & midground atmospheric parallax offsets (canvases themselves stay un-transformed)
      const fgShiftX = isReduced ? 0 : liveTransforms.foreground.x;
      const fgShiftY = isReduced ? 0 : liveTransforms.foreground.y;
      const midShiftX = isReduced ? 0 : liveTransforms.midground.x;
      const midShiftY = isReduced ? 0 : liveTransforms.midground.y;

      // 2b. Mid-Atmosphere Canvas (M3 desert valley wind, grounded goat hoof shadow & hoof dust;
      //     M4 threshold wind veil behind Bode & warm wet-cobblestone lantern reflection beneath hooves)
      const midCanvas = midAtmoCanvasRef.current;
      if (midCanvas) {
        const mCtx = midCanvas.getContext('2d');
        if (mCtx) {
          const mw = midCanvas.width;
          const mh = midCanvas.height;
          mCtx.clearRect(0, 0, mw, mh);

          // Depth-sandwiched wind streaks sweeping BEHIND the goat / Bode
          drawWindStreaks(
            mCtx,
            0,
            mw,
            mh,
            dt,
            isReduced,
            atmo.windStreaksStrength * 0.9,
            wind,
            midShiftX * 0.65,
            midShiftY * 0.65,
            atmo.rainZone === 'right_half',
            true,
            elapsedSec
          );

          // Grounded contact shadow & hoof-kick desert dust following the walking subject
          if (subjectMotion.groundAnchorPct) {
            const anchorStage = projectPaintingPointToStage(
              subjectMotion.groundAnchorPct,
              currentStaging.paintingSize,
              { width: mw, height: mh },
              currentStaging.objectPosition,
              liveTransforms.midground
            );
            const sx = anchorStage.x + subjectMotion.dxPx * liveTransforms.midground.scale;
            const sy = anchorStage.y + subjectMotion.dyPx * liveTransforms.midground.scale;

            if (currentStaging.movementId === 'm3_deserto') {
              // Grounded soft shadow on rocky desert path (moves & shrinks with walking goat)
              const shadowRx = Math.max(24, 62 * anchorStage.pixelScale * subjectMotion.scaleFactor);
              const shadowRy = shadowRx * 0.24;
              const sGrad = mCtx.createRadialGradient(sx, sy + 4, shadowRx * 0.1, sx, sy + 4, shadowRx);
              sGrad.addColorStop(0, 'rgba(10, 7, 5, 0.56)');
              sGrad.addColorStop(0.55, 'rgba(10, 7, 5, 0.26)');
              sGrad.addColorStop(1, 'rgba(10, 7, 5, 0)');
              mCtx.save();
              mCtx.translate(sx, sy + 4);
              mCtx.scale(1, shadowRy / shadowRx);
              mCtx.fillStyle = sGrad;
              mCtx.beginPath();
              mCtx.arc(0, 0, shadowRx, 0, Math.PI * 2);
              mCtx.fill();
              mCtx.restore();

              // Spawn subtle ochre dust puff behind goat's hooves on each hoof strike
              if (!isReduced && dt > 0 && subjectMotion.hoofStrikePulse > 0.68 && hoofSpawnCooldownRef.current <= 0) {
                const slot = particles.hoofDust.find((p) => !p.active);
                if (slot) {
                  slot.active = true;
                  slot.age = 0;
                  slot.originX = sx - 12 * subjectMotion.scaleFactor + (Math.random() - 0.5) * 26;
                  slot.originY = sy + 2 + (Math.random() - 0.5) * 6;
                  slot.vx = (18 + Math.random() * 24) * wind.intensity;
                  slot.vy = -(8 + Math.random() * 14);
                  slot.size = (10 + Math.random() * 11) * subjectMotion.scaleFactor;
                  slot.alpha = 0.18 + Math.random() * 0.12;
                  hoofSpawnCooldownRef.current = 0.34;
                }
              }

              // Render active hoof-kick dust puffs drifting downwind
              for (const puff of particles.hoofDust) {
                if (!puff.active) continue;
                if (!isReduced && dt > 0) {
                  puff.age += dt * 0.72;
                  if (puff.age >= 1) {
                    puff.active = false;
                    continue;
                  }
                }
                const env = Math.sin(puff.age * Math.PI) * (1 - puff.age * 0.3);
                const px = puff.originX + puff.vx * puff.age;
                const py = puff.originY + puff.vy * puff.age;
                const rad = puff.size * (0.65 + puff.age * 1.45);
                const alpha = puff.alpha * env;
                if (alpha <= 0.006) continue;
                const dGrad = mCtx.createRadialGradient(px, py, rad * 0.1, px, py, rad);
                dGrad.addColorStop(0, `rgba(218, 172, 114, ${alpha.toFixed(3)})`);
                dGrad.addColorStop(1, 'rgba(218, 172, 114, 0)');
                mCtx.fillStyle = dGrad;
                mCtx.beginPath();
                mCtx.arc(px, py, rad, 0, Math.PI * 2);
                mCtx.fill();
              }
            } else if (currentStaging.movementId === 'm4_retorno') {
              // Grounded hoof shadow + warm amber lantern reflection pool on wet cobblestones
              const shadowRx = Math.max(38, 92 * anchorStage.pixelScale * subjectMotion.scaleFactor);
              const shadowRy = shadowRx * 0.22;
              const sGrad = mCtx.createRadialGradient(sx, sy, shadowRx * 0.12, sx, sy, shadowRx);
              sGrad.addColorStop(0, 'rgba(8, 7, 8, 0.54)');
              sGrad.addColorStop(0.6, 'rgba(8, 7, 8, 0.22)');
              sGrad.addColorStop(1, 'rgba(8, 7, 8, 0)');
              mCtx.save();
              mCtx.translate(sx, sy);
              mCtx.scale(1, shadowRy / shadowRx);
              mCtx.fillStyle = sGrad;
              mCtx.beginPath();
              mCtx.arc(0, 0, shadowRx, 0, Math.PI * 2);
              mCtx.fill();
              mCtx.restore();

              // Warm flickering lantern reflection pool on wet cobblestones right of hooves
              const lanternShimmer = isReduced ? 0.8 : 0.72 + 0.28 * Math.sin(elapsedSec * 3.1);
              const lx = sx + shadowRx * 1.15;
              const ly = sy - 4;
              const lRx = shadowRx * 1.25;
              const lGrad = mCtx.createRadialGradient(lx, ly, lRx * 0.08, lx, ly, lRx);
              lGrad.addColorStop(0, `rgba(246, 178, 82, ${(0.18 * lanternShimmer).toFixed(3)})`);
              lGrad.addColorStop(0.55, `rgba(196, 122, 46, ${(0.07 * lanternShimmer).toFixed(3)})`);
              lGrad.addColorStop(1, 'rgba(196, 122, 46, 0)');
              mCtx.save();
              mCtx.translate(lx, ly);
              mCtx.scale(1, 0.26);
              mCtx.fillStyle = lGrad;
              mCtx.beginPath();
              mCtx.arc(0, 0, lRx, 0, Math.PI * 2);
              mCtx.fill();
              mCtx.restore();
            }
          }
        }
      }

      // 3. M5 Architectural Window Rain & Glass Beads — drawn inside background plane & masked by gothic mullions
      const winCanvas = windowRainCanvasRef.current;
      if (winCanvas && atmo.rainZone === 'window_masked' && atmo.rainStrength > 0.02) {
        const wCtx = winCanvas.getContext('2d');
        if (wCtx) {
          const ww = winCanvas.width;
          const wh = winCanvas.height;
          wCtx.clearRect(0, 0, ww, wh);
          const cover = computeObjectCoverRect(
            currentStaging.paintingSize,
            { width: ww, height: wh },
            currentStaging.objectPosition
          );
          const winLeft = cover.offsetX + cover.renderWidth * 0.015;
          const winWidth = cover.renderWidth * 0.27;
          const winTop = cover.offsetY + cover.renderHeight * 0.01;
          const winHeight = cover.renderHeight * 0.76;

          wCtx.save();
          wCtx.globalCompositeOperation = 'source-over';
          wCtx.lineCap = 'round';
          const winSlant = wind.slantRatio * 0.95;
          for (const d of particles.windowDrops) {
            if (!isReduced && dt > 0) {
              d.y += d.speed * (0.9 + wind.intensity * 0.35) * dt;
              d.x -= d.speed * winSlant * dt;
              if (d.y > 1.08) {
                d.y = -0.06;
                d.x = Math.random();
              }
              if (d.x < -0.08) d.x += 1.12;
            }
            const px = winLeft + d.x * winWidth;
            const py = winTop + d.y * winHeight;
            const alpha = d.alpha * atmo.rainStrength;
            wCtx.lineWidth = d.width;
            wCtx.strokeStyle = `rgba(186, 212, 232, ${alpha.toFixed(3)})`;
            wCtx.beginPath();
            wCtx.moveTo(px, py);
            wCtx.lineTo(px - d.len * winSlant, py + d.len);
            wCtx.stroke();
          }

          // Slow translucent raindrops trickling down the leaded glass panes
          for (const b of particles.windowBeads) {
            if (!isReduced && dt > 0) {
              const surge = 0.55 + 0.45 * Math.sin(elapsedSec * 1.4 + b.wobblePhase);
              b.y += b.speed * surge * dt;
              if (b.y > 1.04) {
                b.y = -0.04;
                b.x = 0.08 + Math.random() * 0.84;
              }
            }
            const bx = winLeft + b.x * winWidth + Math.sin(b.y * 22 + b.wobblePhase) * 1.8;
            const by = winTop + b.y * winHeight;
            const bAlpha = b.alpha * atmo.rainStrength;
            // Faint wet trail above bead
            wCtx.strokeStyle = `rgba(196, 222, 240, ${(bAlpha * 0.35).toFixed(3)})`;
            wCtx.lineWidth = b.r * 0.55;
            wCtx.beginPath();
            wCtx.moveTo(bx, by - 12);
            wCtx.lineTo(bx, by);
            wCtx.stroke();
            // Bright tiny water bead catchlight
            wCtx.fillStyle = `rgba(218, 236, 248, ${bAlpha.toFixed(3)})`;
            wCtx.beginPath();
            wCtx.arc(bx, by, b.r, 0, Math.PI * 2);
            wCtx.fill();
          }

          // Clip strictly to the gothic leaded glass panes using the architectural alpha mask
          const maskImg = windowMaskImgRef.current;
          if (maskImg && maskImg.complete && maskImg.naturalWidth > 0) {
            wCtx.globalCompositeOperation = 'destination-in';
            wCtx.drawImage(maskImg, cover.offsetX, cover.offsetY, cover.renderWidth, cover.renderHeight);
          }
          wCtx.restore();
        }
      }

      // 4. Desert dust / cliff grit / indoor warm motes modulated by live wind gusts
      //    On M3, desert sand drifts slowly and steadily across the goat's silhouette
      if (atmo.dustStrength > 0.02) {
        const isSplitDesert = atmo.rainZone === 'right_half';
        const isSlowDesert = currentStaging.movementId === 'm3_deserto';
        const dustSpeedMul = isSlowDesert
          ? 0.36 + wind.intensity * 0.46
          : 0.7 + wind.intensity * 1.15;
        for (const g of particles.dustGrains) {
          if (!isReduced && dt > 0) {
            g.x += g.speed * dustSpeedMul * dt;
            g.y -= g.speed * (isSlowDesert ? 0.06 : 0.14) * dt + Math.sin(elapsedSec * 0.9 + g.phase) * 0.003 * dt;
            if (g.x > 1.05) g.x = -0.05;
            if (g.y < -0.05) g.y = 1.05;
            if (g.y > 1.05) g.y = -0.05;
          }
          const sideMask = isSplitDesert ? Math.max(0, Math.min(1, (0.60 - g.x) / 0.25)) : 1;
          const alpha = g.alpha * atmo.dustStrength * (0.85 + wind.gustPulse * 0.34) * sideMask;
          if (alpha <= 0.01) continue;
          fgCtx.fillStyle = `rgba(228, 176, 116, ${alpha.toFixed(3)})`;
          fgCtx.beginPath();
          fgCtx.arc(g.x * w + midShiftX * 0.7, g.y * h + midShiftY * 0.7, g.r, 0, Math.PI * 2);
          fgCtx.fill();
        }
      }

      // 5. Sand ribbons hugging the desert ground & drifting slowly past the walking goat
      if (atmo.groundSandStrength > 0.02) {
        const isSplitDesert = atmo.rainZone === 'right_half';
        const isSlowDesert = currentStaging.movementId === 'm3_deserto';
        const sandSpeedMul = isSlowDesert
          ? 0.34 + wind.intensity * 0.5
          : 0.65 + wind.intensity * 1.25;
        fgCtx.lineCap = 'round';
        for (const s of particles.groundSand) {
          if (!isReduced && dt > 0) {
            s.x += s.speed * sandSpeedMul * dt;
            if (s.x > 1.12) {
              s.x = -0.12;
              s.y = isSlowDesert ? 0.36 + Math.random() * 0.56 : 0.58 + Math.random() * 0.38;
            }
          }
          const sideMask = isSplitDesert ? Math.max(0, Math.min(1, (0.58 - s.x) / 0.24)) : 1;
          const alpha = s.alpha * atmo.groundSandStrength * (0.84 + wind.gustPulse * 0.52) * sideMask;
          if (alpha <= 0.008) continue;
          const px = s.x * w + fgShiftX * 0.95;
          const py = s.y * h + Math.sin(elapsedSec * 1.1 + s.phase) * 3.4 + fgShiftY * 0.7;
          const dynLen = s.len * (isSlowDesert ? 1.15 : 0.85) * (0.88 + wind.gustPulse * 0.38);
          const grad = fgCtx.createLinearGradient(px - dynLen, py, px + dynLen * 0.45, py);
          grad.addColorStop(0, 'rgba(222, 176, 118, 0)');
          grad.addColorStop(0.55, `rgba(222, 176, 118, ${alpha.toFixed(3)})`);
          grad.addColorStop(1, 'rgba(222, 176, 118, 0)');
          fgCtx.strokeStyle = grad;
          fgCtx.lineWidth = isSlowDesert ? 2.1 : 1.65;
          fgCtx.beginPath();
          fgCtx.moveTo(px - dynLen, py + 1.8);
          fgCtx.lineTo(px + dynLen * 0.45, py - 1.4);
          fgCtx.stroke();
        }
      }

      // 5b. Sweeping foreground translucent wind current streaks (visible gusts across M1, M3, M4, M6)
      drawWindStreaks(
        fgCtx,
        1,
        w,
        h,
        dt,
        isReduced,
        atmo.windStreaksStrength,
        wind,
        fgShiftX * 0.92,
        fgShiftY * 0.7,
        atmo.rainZone === 'right_half',
        currentStaging.movementId !== 'm6_portal_abertura',
        elapsedSec
      );

      // 6. Open-air gothic rain streaks slanted dynamically by live wind gusts (M4 right half & M6 full)
      if (atmo.rainStrength > 0.02 && (atmo.rainZone === 'full' || atmo.rainZone === 'right_half')) {
        const minX = atmo.rainZone === 'right_half' ? 0.46 : -0.04;
        const maxX = 1.08;
        const spanX = maxX - minX;
        const rainSlant = wind.slantRatio;
        const rainSpeedMul = 0.88 + wind.intensity * 0.34;
        const drawRainPass = (
          drops: typeof particles.farDrops,
          shiftX: number,
          shiftY: number,
          colorRgb: string
        ) => {
          fgCtx.lineCap = 'round';
          for (const d of drops) {
            if (!isReduced && dt > 0) {
              d.y += d.speed * rainSpeedMul * dt;
              d.x -= d.speed * rainSlant * dt;
              if (d.y > 1.08) {
                d.y = -0.06;
                d.x = Math.random();
              }
              if (d.x < -0.08) d.x += 1.12;
            }
            const normX = minX + d.x * spanX;
            const edgeFade =
              atmo.rainZone === 'right_half'
                ? Math.max(0, Math.min(1, (normX - 0.46) / 0.16))
                : 1;
            const alpha = d.alpha * atmo.rainStrength * edgeFade;
            if (alpha <= 0.01) continue;
            const px = normX * w + shiftX;
            const py = d.y * h + shiftY;
            fgCtx.lineWidth = d.width;
            fgCtx.strokeStyle = `rgba(${colorRgb}, ${alpha.toFixed(3)})`;
            fgCtx.beginPath();
            fgCtx.moveTo(px, py);
            fgCtx.lineTo(px - d.len * rainSlant, py + d.len);
            fgCtx.stroke();
          }
        };

        drawRainPass(particles.farDrops, midShiftX * 0.55, midShiftY * 0.55, '168, 198, 220');
        drawRainPass(particles.nearDrops, fgShiftX * 1.0, fgShiftY * 1.0, '196, 218, 236');
      }

      // 7. Wet cobblestone rain-ripple reflections (M4 right rainy street & M6 Portal I rainy street)
      if (atmo.streetReflectionStrength > 0.02) {
        const isRightStreetOnly = atmo.rainZone === 'right_half';
        for (const r of particles.streetRipples) {
          if (!isReduced && dt > 0) {
            r.age += r.speed * dt;
            if (r.age >= 1) {
              r.age = 0;
              r.x = isRightStreetOnly ? 0.48 + Math.random() * 0.44 : 0.12 + Math.random() * 0.76;
              r.y = 0.64 + Math.random() * 0.32;
            }
          }
          const rxNorm = isRightStreetOnly ? 0.48 + (r.x * 0.44) : r.x;
          const env = Math.sin(r.age * Math.PI);
          const alpha = r.alpha * atmo.streetReflectionStrength * env;
          if (alpha <= 0.008) continue;
          const rx = r.maxR * (0.25 + r.age * 0.95);
          const ry = rx * 0.28;
          const px = rxNorm * w + liveTransforms.background.x;
          const py = r.y * h + liveTransforms.background.y;
          fgCtx.strokeStyle = `rgba(216, 186, 134, ${alpha.toFixed(3)})`;
          fgCtx.lineWidth = 0.9;
          fgCtx.beginPath();
          fgCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
          fgCtx.stroke();
        }
      }

      // 7b. Rising crackling fire/candle embers carried sideways by the cliff wind (M1 brazier & M2 candle)
      if (atmo.emberStrength > 0.02 && atmo.emberOrigin) {
        const originPlane = liveTransforms[atmo.emberOrigin.plane];
        const projected = projectPaintingPointToStage(
          { xPct: atmo.emberOrigin.xPct, yPct: atmo.emberOrigin.yPct },
          currentStaging.paintingSize,
          stageDims,
          currentStaging.objectPosition,
          originPlane
        );
        const spreadPx =
          (atmo.emberOrigin.widthPct / 100) * currentStaging.paintingSize.width * projected.pixelScale;

        for (const em of particles.embers) {
          if (!isReduced && dt > 0) {
            em.age += em.speed * (0.85 + wind.intensity * 0.45) * dt;
            if (em.age >= 1) {
              em.age = 0;
              em.offsetSeed = (Math.random() - 0.5) * 1.5;
              em.driftSeed = Math.random() * Math.PI * 2;
            }
          }
          const env = Math.sin(em.age * Math.PI) * (1 - em.age * 0.35);
          const flicker = 0.7 + 0.3 * Math.sin(elapsedSec * 14 + em.driftSeed * 5);
          const alpha = em.alpha * atmo.emberStrength * env * flicker;
          if (alpha <= 0.02) continue;

          const risePx = em.age * Math.min(260, h * 0.34);
          const windPushPx = em.age * em.age * (85 * wind.intensity) * wind.directionX;
          const px =
            projected.x +
            em.offsetSeed * spreadPx * 0.55 +
            windPushPx +
            Math.sin(em.age * 7.5 + em.driftSeed) * 14;
          const py = projected.y - risePx;
          const r = em.size * (1.15 - em.age * 0.55);

          const eGrad = fgCtx.createRadialGradient(px, py, 0, px, py, r * 3.2);
          eGrad.addColorStop(0, `rgba(255, 224, 152, ${alpha.toFixed(3)})`);
          eGrad.addColorStop(0.42, `rgba(244, 146, 56, ${(alpha * 0.72).toFixed(3)})`);
          eGrad.addColorStop(1, 'rgba(214, 92, 24, 0)');
          fgCtx.fillStyle = eGrad;
          fgCtx.beginPath();
          fgCtx.arc(px, py, r * 3.2, 0, Math.PI * 2);
          fgCtx.fill();
        }
      }

      // 8. Painting-projected fire/candle smoke wisps leaning with live wind drafts (M1 altar & M2 incense)
      if (atmo.smokeStrength > 0.02 && atmo.smokeOrigin) {
        const originPlane = liveTransforms[atmo.smokeOrigin.plane];
        const projected = projectPaintingPointToStage(
          { xPct: atmo.smokeOrigin.xPct, yPct: atmo.smokeOrigin.yPct },
          currentStaging.paintingSize,
          stageDims,
          currentStaging.objectPosition,
          originPlane
        );
        const spreadPx =
          (atmo.smokeOrigin.widthPct / 100) * currentStaging.paintingSize.width * projected.pixelScale;

        for (const s of particles.smokeWisps) {
          if (!isReduced && dt > 0) {
            s.age += s.speed * dt;
            if (s.age >= 1) {
              s.age = 0;
              s.offsetSeed = (Math.random() - 0.5) * 1.4;
              s.driftSeed = (Math.random() - 0.5) * 1.2;
            }
          }
          const env = Math.sin(s.age * Math.PI) * (1 - s.age * 0.24);
          const risePx = s.age * Math.min(250, h * 0.32);
          const windLean = s.age * s.age * 42 * wind.intensity * (atmo.windStreaksStrength > 0.25 ? wind.directionX : -0.35);
          const px =
            projected.x +
            s.offsetSeed * spreadPx * 0.45 +
            windLean +
            Math.sin(s.age * 5.2 + s.driftSeed * 4) * (14 + s.age * 28);
          const py = projected.y - risePx;
          const rad = s.size * (0.65 + s.age * 1.25) * Math.min(1.3, Math.max(0.7, projected.pixelScale));
          const alpha = s.alpha * atmo.smokeStrength * env;
          if (alpha <= 0.005) continue;
          const grad = fgCtx.createRadialGradient(px, py, rad * 0.1, px, py, rad);
          grad.addColorStop(0, `rgba(218, 204, 184, ${alpha.toFixed(3)})`);
          grad.addColorStop(1, 'rgba(218, 204, 184, 0)');
          fgCtx.fillStyle = grad;
          fgCtx.beginPath();
          fgCtx.arc(px, py, rad, 0, Math.PI * 2);
          fgCtx.fill();
        }
      }

      // 9. Painting-projected rising coffee steam strictly from M5 cup rim (follows foreground oak table!)
      if (atmo.steamOrigin) {
        const originPlane = liveTransforms[atmo.steamOrigin.plane];
        const projected = projectPaintingPointToStage(
          { xPct: atmo.steamOrigin.xPct, yPct: atmo.steamOrigin.yPct },
          currentStaging.paintingSize,
          stageDims,
          currentStaging.objectPosition,
          originPlane
        );
        const spreadPx =
          (atmo.steamOrigin.widthPct / 100) * currentStaging.paintingSize.width * projected.pixelScale;

        for (const p of particles.steamPuffs) {
          if (!isReduced && dt > 0) {
            p.age += p.speed * dt;
            if (p.age >= 1) {
              p.age = 0;
              p.driftSeed = (Math.random() - 0.5) * 1.3;
            }
          }
          const envelope = Math.sin(p.age * Math.PI) * (1 - p.age * 0.2);
          const risePx = p.age * Math.min(230, h * 0.27);
          const swayPx =
            Math.sin(p.age * 6.2 + p.driftSeed * 3.1) * (7 + p.age * 22) +
            p.driftSeed * spreadPx * 0.24;
          const px = projected.x + swayPx;
          const py = projected.y - risePx;
          const rad = p.size * (0.48 + p.age * 1.32) * Math.min(1.25, Math.max(0.7, projected.pixelScale));
          const alpha = p.alpha * envelope;
          if (alpha <= 0.005) continue;
          const grad = fgCtx.createRadialGradient(px, py, rad * 0.08, px, py, rad);
          grad.addColorStop(0, `rgba(236, 228, 216, ${alpha.toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(216, 208, 198, ${(alpha * 0.45).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(216, 208, 198, 0)');
          fgCtx.fillStyle = grad;
          fgCtx.beginPath();
          fgCtx.arc(px, py, rad, 0, Math.PI * 2);
          fgCtx.fill();
        }
      }

      // 10. Soft foreground out-of-focus cinematic bokeh/light motes (gives unmistakable 2.5D film depth
      //     across all 12 beats, especially single-plate ritual paintings)
      if (!isReduced) {
        const bokehTone = activeShotSpecRef.current.bokehTone;
        const bokehRgb =
          bokehTone === 'amber'
            ? '244, 186, 108'
            : bokehTone === 'ochre'
              ? '234, 178, 114'
              : bokehTone === 'hearth'
                ? '242, 198, 134'
                : '188, 212, 232';
        for (const orb of particles.bokehOrbs) {
          if (dt > 0) {
            orb.x += (orb.vx + wind.directionX * 0.006 * wind.intensity) * dt;
            orb.y += orb.vy * dt;
            if (orb.x > 1.08) orb.x = -0.08;
            if (orb.x < -0.08) orb.x = 1.08;
            if (orb.y < -0.08) {
              orb.y = 1.06;
              orb.x = Math.random();
            }
          }
          const pulse = 0.55 + 0.45 * Math.sin(elapsedSec * 0.9 + orb.phase);
          const alpha = orb.alpha * pulse;
          if (alpha <= 0.008) continue;
          const bx = orb.x * w + fgShiftX * 1.18;
          const by = orb.y * h + fgShiftY * 0.9;
          const bGrad = fgCtx.createRadialGradient(bx, by, 0, bx, by, orb.r);
          bGrad.addColorStop(0, `rgba(${bokehRgb}, ${alpha.toFixed(3)})`);
          bGrad.addColorStop(0.5, `rgba(${bokehRgb}, ${(alpha * 0.42).toFixed(3)})`);
          bGrad.addColorStop(1, `rgba(${bokehRgb}, 0)`);
          fgCtx.fillStyle = bGrad;
          fgCtx.beginPath();
          fgCtx.arc(bx, by, orb.r, 0, Math.PI * 2);
          fgCtx.fill();
        }
      }
    };

    // Paint initial settled frame immediately
    drawFrame(0);
    lastClockMsRef.current = experienceClock.nowMs();

    let rafId = 0;
    const tick = () => {
      const nowMs = experienceClock.nowMs();
      const shouldTick = !pausedRef.current && (!reducedMotionRef.current || entranceObservationRef.current);
      if (shouldTick) {
        const dt = Math.max(0, Math.min(0.05, (nowMs - lastClockMsRef.current) / 1000));
        lastClockMsRef.current = nowMs;
        drawFrame(dt);
      } else {
        // Keep clock baseline synced so resuming continues from the exact frozen point with zero jump
        lastClockMsRef.current = nowMs;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncCanvasSizes);
    };
  }, [reducedMotion]);

  const advanceAutomatically = useCallback(() => {
    if (entranceObservationRef.current) return;
    const result = advancePrologueCursor(cursor);
    if (result.completed) {
      cafeAudio.stopNarration();
      if (isReplay) {
        onComplete();
        return;
      }
      // Transition seamlessly into the wordless café entrance observation zoom
      entranceElapsedSecRef.current = 0;
      entranceCompletedRef.current = false;
      entranceLastAudioRainRef.current = -1;
      entranceObservationRef.current = true;
      setOutgoingSnapshot(null);
      setIsTransitioning(false);
      setEntranceObservationActive(true);
      cafeAudio.startAmbience('street');
      cafeAudio.setPrologueRainBlend(0.85, 0.45);
      return;
    }
    setCursor(result.cursor);
  }, [cursor, isReplay, onComplete]);

  const canRetreatFragment = cursor.movementIndex > 0 || cursor.fragmentIndex > 0;

  const handleManualNext = useCallback(() => {
    if (entranceObservationRef.current) return;
    if (textHoldActive || !fragmentFullyRevealed) {
      cancelTextHoldRef.current?.();
      cancelTextHoldRef.current = null;
      setTextHoldActive(false);
      setRevealedChars(fullFragmentText.length);
      return;
    }
    advanceAutomatically();
  }, [textHoldActive, fragmentFullyRevealed, fullFragmentText.length, advanceAutomatically]);

  const handleManualPrevious = useCallback(() => {
    if (entranceObservationRef.current) return;
    if (!canRetreatFragment) return;
    cancelTextHoldRef.current?.();
    cancelTextHoldRef.current = null;
    setTextHoldActive(false);
    setCursor((prev) => retreatPrologueCursor(prev));
  }, [canRetreatFragment]);

  const handleToggleReadingPause = useCallback(() => {
    setReadingPaused((prev) => !prev);
  }, []);

  const handleToggleAutoAdvance = useCallback(() => {
    setAutoAdvanceMode((prev) => {
      const next = !prev;
      if (next) {
        setReadingPaused(false);
      }
      return next;
    });
  }, []);

  // Hands-free automatic narrative pacing governed strictly by experienceClock
  // (pausing reading or switching to Manual stops auto-advance without freezing rain, wind, smoke, or gait)
  useEffect(() => {
    if (entranceObservationActive || !autoAdvanceMode || readingPaused || !fragmentFullyRevealed) {
      return;
    }
    const holdMs = computePrologueAutoHoldMs({
      movementId: movement.id,
      fragmentIndex: cursor.fragmentIndex,
      textLength: fullFragmentText.length,
      textSpeed,
      immediate: cadence.immediate,
    });
    return experienceClock.setTimeout(() => {
      advanceAutomatically();
    }, holdMs);
  }, [
    entranceObservationActive,
    autoAdvanceMode,
    readingPaused,
    fragmentFullyRevealed,
    movement.id,
    cursor.fragmentIndex,
    fullFragmentText.length,
    textSpeed,
    cadence.immediate,
    advanceAutomatically,
  ]);

  // Discreet keyboard reading controls during literary prologue
  useEffect(() => {
    if (entranceObservationActive || paused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleManualNext();
      } else if (e.key === 'ArrowLeft') {
        if (canRetreatFragment) {
          e.preventDefault();
          handleManualPrevious();
        }
      } else if (e.key === ' ') {
        if (e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        handleToggleReadingPause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    entranceObservationActive,
    paused,
    canRetreatFragment,
    handleManualNext,
    handleManualPrevious,
    handleToggleReadingPause,
  ]);

  const handleSkipClick = useCallback(() => {
    cafeAudio.stopNarration();
    onSkip();
  }, [onSkip]);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reducedMotion || paused) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Number((((e.clientX - rect.left) / rect.width - 0.5) * 2).toFixed(3));
    const ny = Number((((e.clientY - rect.top) / rect.height - 0.5) * 2).toFixed(3));
    targetPointerRef.current = { nx, ny };
  };

  // Smoothly return parallax toward neutral center when pointer exits the prologue viewport
  const handlePointerLeave = () => {
    targetPointerRef.current = { nx: 0, ny: 0 };
  };

  const visibleFragmentLines = useMemo(() => {
    if (textHoldActive && !cadence.immediate) return [''];
    const slice = cadence.immediate ? fullFragmentText : fullFragmentText.slice(0, revealedChars);
    return slice.split('\n');
  }, [cadence.immediate, textHoldActive, fullFragmentText, revealedChars]);

  const speechAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const crossfadeDuration = `${activeCrossfadeMs}ms`;
  const outgoingCrossfadeDuration = `${outgoingSnapshot?.crossfadeMs ?? activeCrossfadeMs}ms`;
  const animationPlayState = paused ? 'paused' : 'running';

  return (
    <main
      ref={stageRef}
      data-testid="prologue-view"
      data-prologue-phase={entranceObservationActive ? 'entrance_observation' : 'literary_prologue'}
      data-autoplay={autoAdvanceMode ? 'true' : 'false'}
      data-reading-paused={readingPaused ? 'true' : 'false'}
      data-movement-index={cursor.movementIndex}
      data-movement-id={entranceObservationActive ? 'entrance_observation' : movement.id}
      data-fragment-index={cursor.fragmentIndex}
      data-fragment-count={movement.fragments.length}
      data-visual-plate={
        entranceObservationActive
          ? 'entrance_observation'
          : activeFragmentPlate
            ? activeFragmentPlate.id
            : 'movement_default'
      }
      data-transition-state={isTransitioning ? 'transitioning' : 'settled'}
      data-paused={paused ? 'true' : 'false'}
      data-uses-small-chair="false"
      aria-label={
        entranceObservationActive
          ? 'Chegada silenciosa diante da entrada da cafeteria sob a chuva'
          : 'Prólogo da Nigredo — O Bode no Deserto'
      }
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative h-screen w-screen overflow-hidden bg-[#0E0B09] text-[#E6D6BC] select-none flex flex-col justify-between"
    >
      {/* Visual Stage: Wordless Café Entrance Zoom OR Layered Literary Prologue */}
      {entranceObservationActive ? (
        <div
          data-testid="prologue-entrance-observation"
          className="absolute inset-0 overflow-hidden"
          style={{
            animationName: reducedMotion ? 'none' : 'prologueFadeIn',
            animationDuration: '1100ms',
            animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
            animationFillMode: 'forwards',
            animationPlayState,
          }}
        >
          <div
            ref={entranceZoomPlaneRef}
            data-entrance-zoom-plane="true"
            className="absolute inset-0 will-change-transform"
            style={{
              transform: 'scale(1)',
              transformOrigin: '26.5% 52.5%',
            }}
          >
            <img
              src={ASSETS.ruaChuvosa}
              alt="Fachada da cafeteria sob a chuva da manhã com a porta de madeira entreaberta iluminada por dentro"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center"
            />
            {/* Warm amber light spilling out of the half-open wooden door (locked onto the zooming facade) */}
            <div
              ref={entranceDoorGlowRef}
              aria-hidden="true"
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              style={{
                left: '26.5%',
                top: '52.5%',
                width: '32%',
                height: '58%',
                opacity: 0.62,
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(248, 184, 88, 0.28) 0%, rgba(196, 122, 46, 0.12) 48%, rgba(0, 0, 0, 0) 78%)',
                mixBlendMode: 'screen',
              }}
            />
            {/* Hanging brass wall lantern above the doorway */}
            <div
              ref={entranceLanternGlowRef}
              aria-hidden="true"
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              style={{
                left: '33.8%',
                top: '14.5%',
                width: '20%',
                height: '28%',
                opacity: 0.76,
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(255, 202, 108, 0.36) 0%, rgba(214, 136, 48, 0.14) 46%, rgba(0, 0, 0, 0) 76%)',
                mixBlendMode: 'screen',
              }}
            />
          </div>
          {/* Soft atmospheric vignette keeping the eye drawn into the warm doorway */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 76% 74% at 32% 50%, rgba(0, 0, 0, 0) 44%, rgba(9, 10, 13, 0.62) 100%)',
            }}
          />
          {/* Smooth closing dark veil right at the doorway threshold */}
          <div
            ref={entranceClosingVeilRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 bg-[#0c0a09]"
            style={{ opacity: 0 }}
          />
        </div>
      ) : (
        <div className="absolute inset-0 overflow-hidden">
          {outgoingSnapshot &&
            outgoingResolved &&
            outgoingShotSpec &&
            outgoingTransforms &&
            outgoingSubjectMotion &&
            !reducedMotion && (
              <div
                key={`out-${outgoingSnapshot.visualKey}`}
                aria-hidden="true"
                className="prologue-fade-out pointer-events-none absolute inset-0 overflow-hidden"
                style={{
                  animationName: 'prologueFadeOut',
                  animationDuration: outgoingCrossfadeDuration,
                  animationTimingFunction: 'cubic-bezier(0.32, 0.02, 0.24, 1)',
                  animationFillMode: 'forwards',
                  animationPlayState,
                  transformOrigin: outgoingResolved.staging.subjectSafety ? '50% 0%' : '50% 50%',
                  zIndex: 1,
                }}
              >
                <MovementScenePlanes
                  movement={outgoingSnapshot.movement}
                  staging={outgoingResolved.staging}
                  shotSpec={outgoingShotSpec}
                  fragmentPlate={outgoingResolved.fragmentPlate}
                  initialTransforms={outgoingTransforms}
                  initialSubjectMotion={outgoingSubjectMotion}
                  stageSize={stageSize}
                  isActive={false}
                />
              </div>
            )}

          <div
            key={`in-${visualKey}`}
            className="prologue-fade-in absolute inset-0 overflow-hidden"
            style={{
              animationName:
                isTransitioning && !reducedMotion
                  ? staging.subjectSafety
                    ? 'prologueFadeInTopSafe'
                    : 'prologueFadeIn'
                  : 'none',
              animationDuration: crossfadeDuration,
              animationTimingFunction: 'cubic-bezier(0.24, 0.08, 0.22, 1)',
              animationFillMode: 'forwards',
              animationPlayState,
              transformOrigin: staging.subjectSafety ? '50% 0%' : '50% 50%',
              zIndex: 2,
            }}
          >
            <MovementScenePlanes
              movement={movement}
              staging={staging}
              shotSpec={activeShotSpec}
              fragmentPlate={activeFragmentPlate}
              initialTransforms={initialTransforms}
              initialSubjectMotion={initialSubjectMotion}
              stageSize={stageSize}
              isActive={true}
              bgPlaneRef={bgPlaneRef}
              midPlaneRef={midPlaneRef}
              subjectMotionRef={subjectMotionRef}
              fgPlaneRef={fgPlaneRef}
              cloudBandRef={cloudBandRef}
              lightShaftRef={lightShaftRef}
              midAtmoCanvasRef={midAtmoCanvasRef}
              windowRainCanvasRef={windowRainCanvasRef}
              lightRefs={lightRefs}
            />
          </div>
        </div>
      )}

      {/* Atmospheric overlay in un-transformed stage coordinates (zero duplicated parallax) */}
      <div
        data-parallax-layer="atmosphere"
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      >
        {!entranceObservationActive && staging.atmosphere.mistStrength > 0.02 && (
          <div
            ref={mistVeilRef}
            aria-hidden="true"
            className="absolute -inset-x-10 bottom-[18%] h-[42%] will-change-transform"
            style={{
              opacity: staging.atmosphere.mistStrength * 0.82,
              background:
                movement.visualKind === 'bode_return'
                  ? 'radial-gradient(ellipse 64% 55% at 68% 68%, rgba(164, 186, 204, 0.14) 0%, rgba(120, 138, 154, 0.05) 48%, rgba(0, 0, 0, 0) 100%)'
                  : movement.visualKind === 'portal_title_card'
                    ? 'radial-gradient(ellipse 76% 58% at 50% 72%, rgba(172, 194, 212, 0.15) 0%, rgba(118, 136, 152, 0.05) 54%, rgba(0, 0, 0, 0) 100%)'
                    : 'radial-gradient(ellipse 68% 52% at 50% 76%, rgba(208, 178, 142, 0.11) 0%, rgba(0, 0, 0, 0) 100%)',
            }}
          />
        )}
        <canvas
          ref={fgCanvasRef}
          className="absolute inset-0 h-full w-full pointer-events-none"
          aria-hidden="true"
        />
        {/* Subtle GPU cinema atmosphere breath unifying painted artwork & animated atmospheric canvas */}
        {!reducedMotion && (
          <div
            aria-hidden="true"
            className="prologue-film-grain pointer-events-none absolute inset-0"
            style={{ animationPlayState }}
          />
        )}
        {/* Sleek understated cinema letterbox bars (softened on horn-critical top-safe scenes; retracting on entrance zoom) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 transition-opacity duration-700"
          style={{
            height: staging.subjectSafety ? '10px' : '14px',
            opacity: entranceObservationActive ? 0 : staging.subjectSafety ? 0.55 : 0.88,
            background: 'linear-gradient(to bottom, rgba(7, 6, 5, 0.96) 0%, rgba(7, 6, 5, 0) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-3.5 transition-opacity duration-700"
          style={{
            opacity: entranceObservationActive ? 0 : 0.9,
            background: 'linear-gradient(to top, rgba(7, 6, 5, 0.98) 0%, rgba(7, 6, 5, 0) 100%)',
          }}
        />
      </div>

      {/* Subtle corner skip & pause controls during wordless entrance observation */}
      {entranceObservationActive && (
        <div
          className="fixed top-5 right-6 z-20 flex items-center gap-2.5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            data-testid="prologue-skip-btn"
            onClick={handleSkipClick}
            className="px-3 py-1.5 text-xs text-[#C7B18F]/70 hover:text-[#F4EAD6] bg-[#141210]/40 hover:bg-[#171513]/80 border border-[#B17D43]/20 hover:border-[#B17D43]/40 rounded-sm transition-all duration-300 cursor-pointer whitespace-nowrap"
          >
            {isReplay ? 'Fechar prólogo' : 'Pular introdução'}
          </button>
          {onOpenPause && (
            <button
              type="button"
              data-testid="open-pause-btn"
              onClick={onOpenPause}
              aria-label="Menu de pausa (Esc)"
              title="Pausa (Esc)"
              className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/40 hover:text-[#D8B579] bg-[#141210]/35 hover:bg-[#171513]/75 border border-[#B17D43]/15 hover:border-[#B17D43]/35 rounded-sm transition-all duration-300 cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Literary UI (scrims, header, prose, controls) — COMPLETELY ABSENT during wordless entrance observation */}
      {!entranceObservationActive && (
        <>
          {/* Measured contrast scrim for reading legibility — gentle top scrim on m4_retorno so Bode's horns stay clear */}
          <div
            className={`absolute inset-x-0 top-0 pointer-events-none z-10 ${
              staging.topScrimStyle === 'gentle' ? 'h-20' : 'h-28'
            }`}
            style={{
              background:
                staging.topScrimStyle === 'gentle'
                  ? 'linear-gradient(to bottom, rgba(12, 10, 9, 0.50) 0%, rgba(12, 10, 9, 0) 100%)'
                  : 'linear-gradient(to bottom, rgba(12, 10, 9, 0.82) 0%, rgba(12, 10, 9, 0) 100%)',
            }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-[50%] pointer-events-none z-10"
            style={{
              background:
                'linear-gradient(to top, rgba(12, 10, 9, 0.96) 0%, rgba(12, 10, 9, 0.78) 54%, rgba(12, 10, 9, 0) 100%)',
            }}
          />

          {/* Top minimal bar: gently recedes during autoplay so the viewport reads like a gothic film */}
          <header
            className={`relative z-20 flex items-center justify-between gap-3 px-4 sm:px-10 pt-5 sm:pt-6 transition-opacity duration-500 ${
              autoAdvanceMode && !readingPaused
                ? 'opacity-65 hover:opacity-100 focus-within:opacity-100'
                : 'opacity-100'
            }`}
          >
            <div className="flex items-center gap-2.5 text-xs text-[#C7B18F]/90 min-w-0">
              <span className="tracking-[0.18em] uppercase truncate">{movement.orderLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-[#A99B88] shrink-0">
                {cursor.movementIndex + 1} / {PROLOGUE_MOVEMENTS.length}
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {speechAvailable && (
                <button
                  type="button"
                  data-testid="prologue-narration-btn"
                  onClick={() => setNarrationEnabled((v) => !v)}
                  className="px-2.5 sm:px-3 py-1.5 text-xs text-[#D8C9B2] hover:text-[#F4EAD6] bg-[#171513]/75 border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {narrationEnabled ? 'Narração: Ligada' : 'Narração: Opcional'}
                </button>
              )}
              <button
                type="button"
                data-testid="prologue-mute-btn"
                onClick={onToggleMute}
                aria-label={muted ? 'Reativar som' : 'Silenciar som'}
                className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#171513]/75 border border-[#B17D43]/25 rounded-sm transition-colors cursor-pointer shrink-0"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                data-testid="prologue-skip-btn"
                onClick={handleSkipClick}
                className="px-3 sm:px-3.5 py-1.5 text-xs text-[#C7B18F] hover:text-[#F4EAD6] bg-[#171513]/75 hover:bg-[#221D19] border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isReplay ? 'Fechar prólogo' : 'Pular introdução'}
              </button>
              {onOpenPause && (
                <button
                  type="button"
                  data-testid="open-pause-btn"
                  onClick={onOpenPause}
                  aria-label="Menu de pausa (Esc)"
                  title="Pausa (Esc)"
                  className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#171513]/75 border border-[#B17D43]/25 rounded-sm transition-colors cursor-pointer shrink-0"
                >
                  <Pause className="w-4 h-4" />
                </button>
              )}
            </div>
          </header>

          {/* Bottom literary text — unfolds automatically without clicks or buttons */}
          <section
            className="relative z-20 max-w-2xl mx-auto w-[92%] pb-10 sm:pb-14 text-center"
            style={{
              opacity: textHoldActive && !cadence.immediate ? 0.72 : 1,
              transform: 'translateY(0)',
              transition: reducedMotion || paused ? 'none' : 'opacity 360ms ease',
            }}
          >
            {movement.visualKind !== 'portal_title_card' && (
              <h2 className="font-display text-xl sm:text-3xl text-[#F2E6D2] tracking-[0.02em] mb-3 drop-shadow-[0_2px_16px_rgba(0,0,0,0.9)]">
                {movement.title}
              </h2>
            )}

            <div
              data-testid="prologue-fragment-text"
              className="min-h-[4.5rem] space-y-2 text-[15px] sm:text-[17px] leading-relaxed text-[#E3D5BF] drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]"
            >
              {visibleFragmentLines.map((line, i) => (
                <p key={`${movement.id}-${cursor.fragmentIndex}-${i}`}>{line}</p>
              ))}
            </div>

            {/* Quiet live film timeline hairlines (active segment smoothly fills in real time via RAF) */}
            <div className="mt-5 flex flex-col items-center gap-2" aria-hidden="true">
              {movement.fragments.length > 1 && (
                <div className="flex items-center gap-1.5">
                  {movement.fragments.map((_, fi) => (
                    <span
                      key={fi}
                      className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
                        fi === cursor.fragmentIndex ? 'bg-[#D8B579]' : 'bg-[#E0CCAC]/25'
                      }`}
                    />
                  ))}
                </div>
              )}
              <div className="flex items-center justify-center gap-2">
                {PROLOGUE_MOVEMENTS.map((m, i) =>
                  i === cursor.movementIndex ? (
                    <span
                      key={m.id}
                      className="relative h-[2px] w-12 overflow-hidden bg-[#E0CCAC]/22"
                    >
                      <span
                        ref={beatProgressFillRef}
                        data-testid="prologue-live-timeline-fill"
                        className="absolute inset-0 origin-left bg-[#D8B579] will-change-transform"
                        style={{ transform: 'scaleX(0.06)' }}
                      />
                    </span>
                  ) : (
                    <span
                      key={m.id}
                      className={`h-[2px] transition-all duration-300 ${
                        i < cursor.movementIndex ? 'w-5 bg-[#B17D43]/65' : 'w-4 bg-[#E0CCAC]/20'
                      }`}
                    />
                  )
                )}
              </div>
            </div>

            {/* Discreet optional reading controls — gently recede while film plays automatically, crisp on hover/pause/manual */}
            <div
              data-testid="prologue-reading-controls"
              className={`mt-4 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 text-[11px] text-[#BFB09A]/85 transition-opacity duration-500 ${
                autoAdvanceMode && !readingPaused
                  ? 'opacity-30 hover:opacity-100 focus-within:opacity-100'
                  : 'opacity-100'
              }`}
            >
              <button
                type="button"
                data-testid="prologue-prev-btn"
                onClick={handleManualPrevious}
                disabled={!canRetreatFragment}
                aria-label="Trecho anterior (Seta esquerda)"
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#141210]/55 hover:bg-[#1E1A16]/85 border border-[#B17D43]/22 hover:border-[#B17D43]/45 rounded-sm transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-default"
              >
                <ChevronLeft className="w-3 h-3" />
                Anterior
              </button>
              <button
                type="button"
                data-testid="prologue-pause-reading-btn"
                onClick={handleToggleReadingPause}
                aria-label={readingPaused ? 'Retomar leitura (Espaço)' : 'Pausar leitura (Espaço)'}
                className={`inline-flex items-center gap-1 px-2.5 py-1 border rounded-sm transition-colors cursor-pointer ${
                  readingPaused
                    ? 'text-[#E7C992] bg-[#211A14]/80 border-[#C69553]/48'
                    : 'bg-[#141210]/55 hover:bg-[#1E1A16]/85 border-[#B17D43]/22 hover:border-[#B17D43]/45'
                }`}
              >
                {readingPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                {readingPaused ? 'Retomar' : 'Pausar leitura'}
              </button>
              <button
                type="button"
                data-testid="prologue-next-btn"
                onClick={handleManualNext}
                aria-label="Próximo trecho (Seta direita)"
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#141210]/55 hover:bg-[#1E1A16]/85 border border-[#B17D43]/22 hover:border-[#B17D43]/45 rounded-sm transition-colors cursor-pointer"
              >
                Avançar
                <ChevronRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                data-testid="prologue-auto-toggle-btn"
                onClick={handleToggleAutoAdvance}
                aria-pressed={autoAdvanceMode}
                className={`px-2.5 py-1 border rounded-sm transition-colors cursor-pointer ${
                  autoAdvanceMode
                    ? 'bg-[#141210]/55 hover:bg-[#1E1A16]/85 border-[#B17D43]/22 hover:border-[#B17D43]/45 text-[#C7B18F]/85'
                    : 'bg-[#1F1A15]/80 border-[#C69553]/45 text-[#E7C992]'
                }`}
              >
                {autoAdvanceMode ? 'Automático' : 'Manual'}
              </button>
            </div>
          </section>
        </>
      )}
    </main>
  );
};
