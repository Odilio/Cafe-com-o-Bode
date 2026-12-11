import React, { useEffect, useRef } from 'react';
import { ASSETS } from '../../game/assets';
import { experienceClock } from '../../game/experienceClock';
import { canUseFreeKettleService, createRestingKettleService } from '../../game/livingWorld';
import { WorldState } from '../../game/types';
import { KettlePourMaterialContext } from '../../game/kettlePourCommand';
import { mapCupToStageCoords } from './encounterStageAssets';

interface FreeKettleServicePropProps {
  world: WorldState;
  stageScale: number;
  paused: boolean;
  workshopBrewMode?: boolean;
  /** True while O Bode is holding/pouring from the copper kettle so no duplicate kettle appears resting on the table */
  hiddenByBodePour?: boolean;
  onPickUpKettle: () => void;
  onMoveHeldKettle: (logicalX: number, logicalY: number) => void;
  onTiltKettle: (pouring: boolean, context?: KettlePourMaterialContext) => void;
  onStepKettlePour: (amount?: number, context?: KettlePourMaterialContext) => void;
  onSetDownKettle: () => void;
}

const RESTING_STAGE_POS = { x: 406, y: 688 };

export const FreeKettleServiceProp: React.FC<FreeKettleServicePropProps> = ({
  world,
  stageScale,
  paused,
  workshopBrewMode = false,
  hiddenByBodePour = false,
  onPickUpKettle,
  onMoveHeldKettle,
  onTiltKettle,
  onStepKettlePour,
  onSetDownKettle,
}) => {
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origLogicalX: number;
    origLogicalY: number;
    moved: boolean;
  } | null>(null);

  const allowed = canUseFreeKettleService(world);
  const service = world.kettleService ?? createRestingKettleService(world);
  const cup = world.tableObjects.xicara;
  const bule = world.tableObjects.bule;

  // Progressive volume-conserving pour loop while tilted over cup (governed by experienceClock §6 & §8:
  // do NOT put `paused` in deps — experienceClock suspends remaining ms automatically and resumes without reset)
  useEffect(() => {
    if (!allowed || service.phase !== 'pouring') return;
    const activeBrewMode =
      service.pourMode === 'workshop_brew'
        ? true
        : service.pourMode === 'serve_brewed'
          ? false
          : workshopBrewMode;
    return experienceClock.setInterval(() => {
      onStepKettlePour(0.15, { workshopBrewMode: activeBrewMode });
    }, 150);
  }, [allowed, service.phase, service.pourMode, workshopBrewMode, onStepKettlePour]);

  const bodeUsingKettle = hiddenByBodePour || Boolean(world.bodeCoffeeService);
  if (!allowed) return null;
  if (bodeUsingKettle && service.phase === 'resting') return null;

  const cupStage = mapCupToStageCoords(cup.x, cup.y);
  const isHeld = service.phase !== 'resting';
  const isPouring = service.phase === 'pouring';

  // Position visually: resting neatly on open left oak surface; when held over cup, spout aligns directly over meniscus
  const stagePos = !isHeld
    ? RESTING_STAGE_POS
    : service.overCup
      ? { x: cupStage.x + 56, y: cupStage.y - 108 }
      : (() => {
          const mapped = mapCupToStageCoords(service.x, service.y);
          return { x: mapped.x, y: mapped.y - 96 };
        })();

  // Exact spout lip position when tilted -28deg counter-clockwise and target coffee meniscus center
  const spoutStage = { x: stagePos.x - 51, y: stagePos.y + 24 };
  const meniscusStage = { x: cupStage.x - 10, y: cupStage.y - 24 };
  const streamBoxLeft = Math.min(spoutStage.x, meniscusStage.x) - 14;
  const streamBoxTop = spoutStage.y - 2;
  const streamBoxWidth = Math.max(28, Math.abs(meniscusStage.x - spoutStage.x) + 28);
  const streamBoxHeight = Math.max(44, meniscusStage.y - spoutStage.y + 8);
  const streamStartX = spoutStage.x - streamBoxLeft;
  const streamEndX = meniscusStage.x - streamBoxLeft;
  const streamCtrlX = streamStartX - Math.max(3, (streamStartX - streamEndX) * 0.42);
  const streamEndY = streamBoxHeight - 4;

  return (
    <>
      {/* Live pouring stream SVG anchored precisely from tilted copper spout lip into the dark coffee meniscus */}
      {isPouring && bule.fill > 0.01 && cup.fill < 0.99 && (
        <div
          data-testid="free-kettle-pour-stream"
          aria-hidden="true"
          className="pointer-events-none absolute z-[25]"
          style={{
            left: `${streamBoxLeft}px`,
            top: `${streamBoxTop}px`,
            width: `${streamBoxWidth}px`,
            height: `${streamBoxHeight}px`,
          }}
        >
          <svg
            viewBox={`0 0 ${streamBoxWidth} ${streamBoxHeight}`}
            className="w-full h-full overflow-visible"
            fill="none"
          >
            <path
              d={`M ${streamStartX.toFixed(1)} 2 Q ${streamCtrlX.toFixed(1)} ${(streamEndY * 0.46).toFixed(1)} ${streamEndX.toFixed(1)} ${streamEndY.toFixed(1)}`}
              stroke="#2a1308"
              strokeWidth="5.5"
              strokeLinecap="round"
              opacity="0.94"
            />
            <path
              d={`M ${(streamStartX - 0.5).toFixed(1)} 2 Q ${(streamCtrlX - 0.5).toFixed(1)} ${(streamEndY * 0.46).toFixed(1)} ${(streamEndX - 0.5).toFixed(1)} ${streamEndY.toFixed(1)}`}
              stroke="#c48a4e"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.72"
            />
            <ellipse
              cx={streamEndX}
              cy={streamEndY}
              rx="6.5"
              ry="2.2"
              fill="#8f5d32"
              opacity="0.45"
            />
          </svg>
        </div>
      )}

      {/* Interactive Copper Kettle on Oak Table */}
      <div
        data-testid="free-kettle-service"
        data-kettle-phase={service.phase}
        data-kettle-pour-mode={service.pourMode ?? 'none'}
        data-kettle-over-cup={service.overCup ? 'true' : 'false'}
        data-kettle-fill={bule.fill.toFixed(2)}
        onPointerDown={(e) => {
          if (paused || bodeUsingKettle) return;
          if ((e.target as HTMLElement).closest('[data-kettle-controls="true"]')) return;
          e.stopPropagation();
          if (!isHeld) {
            onPickUpKettle();
          }
          dragRef.current = {
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            origLogicalX: isHeld ? service.x : cup.x + 170,
            origLogicalY: isHeld ? service.y : cup.y - 20,
            moved: false,
          };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore
          }
        }}
        onPointerMove={(e) => {
          const drag = dragRef.current;
          if (!drag || drag.pointerId !== e.pointerId) return;
          const dxPx = e.clientX - drag.startX;
          const dyPx = e.clientY - drag.startY;
          if (Math.hypot(dxPx, dyPx) > 7) drag.moved = true;
          if (!drag.moved) return;
          const dxStage = dxPx / Math.max(0.25, stageScale);
          const dyStage = dyPx / Math.max(0.25, stageScale);
          const nextLogicalX = Math.round(drag.origLogicalX + (dxStage / 520) * 1000);
          const nextLogicalY = Math.round(drag.origLogicalY + (dyStage / 165) * 750);
          onMoveHeldKettle(nextLogicalX, nextLogicalY);
        }}
        onPointerUp={(e) => {
          dragRef.current = null;
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            // Ignore
          }
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
        role="button"
        tabIndex={0}
        aria-label={
          isPouring
            ? 'Bule de cobre despejando café na xícara'
            : isHeld
              ? 'Bule de cobre erguido. Aproxime da xícara para despejar ou pouse sobre a madeira.'
              : 'Bule de cobre sobre a mesa. Clique ou arraste para erguer e servir café.'
        }
        onKeyDown={(e) => {
          if (paused || bodeUsingKettle) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (!isHeld) {
              onPickUpKettle();
            } else if (!service.overCup) {
              onMoveHeldKettle(cup.x + 56, cup.y - 36);
            } else {
              onTiltKettle(!isPouring, { workshopBrewMode });
            }
          } else if (e.key === 'Escape' && isHeld) {
            e.preventDefault();
            onSetDownKettle();
          }
        }}
        title={
          isHeld
            ? 'Arraste o bico até a xícara para despejar ou pouse o bule'
            : 'Bule de cobre · segurar para servir café'
        }
        className={`group absolute touch-none select-none focus-visible:outline-2 rounded-sm ${
          isHeld ? 'z-[26] cursor-grabbing' : 'z-[20] cursor-grab'
        }`}
        style={{
          left: `${stagePos.x - 74}px`,
          top: `${stagePos.y - 68}px`,
          width: '148px',
          height: '136px',
          transition: dragRef.current || world.reducedMotion
            ? 'none'
            : 'left 380ms cubic-bezier(0.22, 1, 0.36, 1), top 380ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {/* Tabletop contact shadow — softens & fades when kettle is lifted */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 bottom-[10px] -translate-x-1/2 w-[96px] h-[22px] rounded-full bg-black/70 blur-[5px] transition-opacity duration-300"
          style={{ opacity: isHeld ? 0.16 : 0.85 }}
        />

        <img
          src={ASSETS.buleSprite}
          alt="Bule de cobre escuro"
          draggable={false}
          className="relative w-full h-full object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.86)] transition-transform duration-300"
          style={{
            transform: `rotate(${-service.tiltDeg}deg) ${isHeld ? 'scale(1.04)' : 'scale(0.95)'}`,
          }}
        />

        {/* Quiet resting label on hover only (zero permanent HUD clutter) */}
        {!isHeld && (
          <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 absolute -bottom-3 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 text-[10.5px] text-[#E6D6BC] whitespace-nowrap rounded-sm pointer-events-none">
            {bule.fill <= 0.02 ? 'Bule quase vazio' : 'Segurar bule'}
          </span>
        )}

        {/* Contextual tactile controls shown ONLY while the player is actively holding the kettle */}
        {isHeld && (
          <div
            data-kettle-controls="true"
            data-testid="free-kettle-controls"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className={`absolute ${
              service.overCup ? 'right-full mr-2' : 'left-full ml-2'
            } top-1/2 -translate-y-1/2 flex flex-col gap-1 px-2.5 py-2 bg-[#15171D]/94 border-l border-[#B17D43]/48 rounded-[2px] shadow-[0_12px_28px_rgba(0,0,0,0.88)] whitespace-nowrap`}
          >
            {!service.overCup ? (
              <button
                type="button"
                data-testid="kettle-position-cup-btn"
                onClick={() => onMoveHeldKettle(cup.x + 56, cup.y - 36)}
                className="text-left text-[11px] text-[#E6D6BC] hover:text-[#D8B579] py-0.5 cursor-pointer"
              >
                Levar à xícara
              </button>
            ) : (
              <button
                type="button"
                data-testid="kettle-pour-toggle-btn"
                disabled={bule.fill <= 0.01 || cup.fill >= 0.99}
                onClick={() => onTiltKettle(!isPouring, { workshopBrewMode })}
                className="text-left text-[11px] text-[#E6C994] hover:text-[#FFF1D4] disabled:opacity-45 disabled:cursor-not-allowed py-0.5 cursor-pointer font-medium"
              >
                {isPouring
                  ? 'Parar de servir'
                  : cup.fill >= 0.99
                    ? 'Xícara cheia'
                    : bule.fill <= 0.01
                      ? 'Bule vazio'
                      : 'Despejar café'}
              </button>
            )}
            <button
              type="button"
              data-testid="kettle-set-down-btn"
              onClick={onSetDownKettle}
              className="text-left text-[11px] text-[#B8A890] hover:text-[#E6D6BC] py-0.5 cursor-pointer"
            >
              Pousar bule
            </button>
          </div>
        )}
      </div>
    </>
  );
};
