import React, { useEffect, useRef, useState } from 'react';
import {
  computeKeyTipPos007,
  evaluateContainmentLock007,
  evaluateKeyTipEngagement007,
  LOCK007_KEY_MAX_DEG,
  LOCK007_KEY_REST_BOW_POS,
  LOCK007_KEYHOLE_POS,
  LOCK007_LEVER_PIVOT,
  LOCK007_SVG_HEIGHT,
  LOCK007_SVG_WIDTH,
  Point2D,
} from '../../game/lockMechanism007';
import { ContainmentLock007Action } from '../../game/morningsPortal1';
import { PlayerHandAnchorPoint } from '../../game/playerHandsChoreography';
import { Encounter007State } from '../../game/types';

interface CellarContainmentLock007Props {
  enc007: Encounter007State;
  paused?: boolean;
  stageScale: number;
  hintHighlight: boolean;
  onUpdateLock: (action: ContainmentLock007Action) => void;
  onInterruptAssistedHint?: () => void;
  onHandTargetChange?: (target: PlayerHandAnchorPoint | null) => void;
}

/** Mounted directly onto the wrought-iron lock zone of porta_porao.webp in 1920×1080 logical stage space */
const LOCK_STAGE_LEFT = 676;
const LOCK_STAGE_TOP = 368;

type ActiveLockDrag =
  | {
      kind: 'key_free';
      pointerId: number;
      startClientX: number;
      startClientY: number;
      originBow: Point2D;
    }
  | {
      kind: 'key_turn';
      pointerId: number;
      startClientX: number;
      startClientY: number;
      startAngleDeg: number;
      moved: boolean;
    }
  | {
      kind: 'lever';
      pointerId: number;
      startClientY: number;
      startIntent: number;
      moved: boolean;
    };

export const CellarContainmentLock007: React.FC<CellarContainmentLock007Props> = ({
  enc007,
  paused = false,
  stageScale,
  hintHighlight,
  onUpdateLock,
  onInterruptAssistedHint,
  onHandTargetChange,
}) => {
  const lockState = evaluateContainmentLock007({
    keyEngaged: Boolean(enc007.lockKeyEngaged),
    keyAngleDeg: typeof enc007.lockKeyAngleDeg === 'number' ? enc007.lockKeyAngleDeg : 0,
    leverIntent: typeof enc007.lockLeverIntent === 'number' ? enc007.lockLeverIntent : 0,
  });

  const [freeKeyBow, setFreeKeyBow] = useState<Point2D>(LOCK007_KEY_REST_BOW_POS);
  const [activeDragKind, setActiveDragKind] = useState<'none' | 'key_free' | 'key_turn' | 'lever'>('none');
  const [resistanceNudge, setResistanceNudge] = useState<{ leverDy: number; keyDeg: number }>({
    leverDy: 0,
    keyDeg: 0,
  });

  const dragRef = useRef<ActiveLockDrag | null>(null);
  const liveLockRef = useRef(lockState);
  liveLockRef.current = lockState;

  // Reset free key rest position whenever key is disengaged
  useEffect(() => {
    if (!lockState.keyEngaged && activeDragKind !== 'key_free') {
      setFreeKeyBow(LOCK007_KEY_REST_BOW_POS);
    }
  }, [lockState.keyEngaged, activeDragKind]);

  // Compute key bow coordinates in unified 360×300 SVG space
  const engagedKeyRad = (lockState.keyAngleDeg * Math.PI) / 180;
  const engagedBowX = Number((LOCK007_KEYHOLE_POS.x + Math.cos(engagedKeyRad) * 66).toFixed(1));
  const engagedBowY = Number((LOCK007_KEYHOLE_POS.y + Math.sin(engagedKeyRad) * 66).toFixed(1));
  const currentBowPos: Point2D = lockState.keyEngaged
    ? { x: engagedBowX, y: engagedBowY }
    : freeKeyBow;

  const freeTipCheck = !lockState.keyEngaged
    ? evaluateKeyTipEngagement007(freeKeyBow, activeDragKind === 'key_free' ? -8 : 0)
    : null;

  // Lever handle grip position in unified SVG coordinates
  const leverRad = (lockState.leverAngleDeg * Math.PI) / 180;
  const leverGripX = Number((LOCK007_LEVER_PIVOT.x + Math.cos(leverRad) * 72).toFixed(1));
  const leverGripY = Number((LOCK007_LEVER_PIVOT.y + Math.sin(leverRad) * 72).toFixed(1));

  // Report live first-person pinch hand anchor tracking whichever part the player is manipulating
  useEffect(() => {
    if (!onHandTargetChange) return;
    if (activeDragKind === 'key_free' || activeDragKind === 'key_turn') {
      onHandTargetChange({
        x: LOCK_STAGE_LEFT + currentBowPos.x,
        y: LOCK_STAGE_TOP + currentBowPos.y,
        cupWidthPx: 158,
        objectKind: 'key',
        contactRegion: 'object_pinch',
        activeDrag: true,
        objectRotateDeg: lockState.keyEngaged
          ? Number((-14 + lockState.keyAngleDeg * 0.45).toFixed(1))
          : freeTipCheck?.withinEngageRadius
            ? -18
            : -10,
      });
      return;
    }
    if (activeDragKind === 'lever') {
      onHandTargetChange({
        x: LOCK_STAGE_LEFT + leverGripX,
        y: LOCK_STAGE_TOP + leverGripY,
        cupWidthPx: 156,
        objectKind: 'key',
        contactRegion: 'object_pinch',
        activeDrag: true,
        objectRotateDeg: Number((lockState.leverAngleDeg * 0.55).toFixed(1)),
        strainDx: 0,
        strainDy: resistanceNudge.leverDy,
      });
      return;
    }
    onHandTargetChange(null);
  }, [
    activeDragKind,
    currentBowPos.x,
    currentBowPos.y,
    leverGripX,
    leverGripY,
    lockState.keyEngaged,
    lockState.keyAngleDeg,
    lockState.leverAngleDeg,
    freeTipCheck?.withinEngageRadius,
    resistanceNudge.leverDy,
    onHandTargetChange,
  ]);

  useEffect(() => {
    return () => {
      onHandTargetChange?.(null);
    };
  }, [onHandTargetChange]);

  const handleKeyPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (paused) return;
    e.stopPropagation();
    onInterruptAssistedHint?.();
    if (lockState.keyEngaged) {
      dragRef.current = {
        kind: 'key_turn',
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startAngleDeg: lockState.keyAngleDeg,
        moved: false,
      };
      setActiveDragKind('key_turn');
    } else {
      dragRef.current = {
        kind: 'key_free',
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        originBow: { ...freeKeyBow },
      };
      setActiveDragKind('key_free');
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
  };

  const handleKeyPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (paused || !drag || e.pointerId !== drag.pointerId || e.buttons === 0) return;
    e.stopPropagation();
    const scale = Math.max(0.25, stageScale);

    if (drag.kind === 'key_free') {
      const dx = (e.clientX - drag.startClientX) / scale;
      const dy = (e.clientY - drag.startClientY) / scale;
      const nextBow: Point2D = {
        x: Math.max(96, Math.min(344, drag.originBow.x + dx)),
        y: Math.max(66, Math.min(276, drag.originBow.y + dy)),
      };
      setFreeKeyBow(nextBow);
      const check = evaluateKeyTipEngagement007(nextBow, -8);
      if (check.withinEngageRadius) {
        // Real key tip has entered the keyhole: seat smoothly and transition seamlessly into rotational turning!
        onUpdateLock({ type: 'engage_key' });
        dragRef.current = {
          kind: 'key_turn',
          pointerId: drag.pointerId,
          startClientX: e.clientX,
          startClientY: e.clientY,
          startAngleDeg: 0,
          moved: true,
        };
        setActiveDragKind('key_turn');
      }
      return;
    }

    if (drag.kind === 'key_turn') {
      const dx = (e.clientX - drag.startClientX) / scale;
      const dy = (e.clientY - drag.startClientY) / scale;
      if (Math.hypot(dx, dy) > 4) {
        drag.moved = true;
      }
      // Pulling far outward to the right while key is near 0° cleanly withdraws the key
      if (drag.startAngleDeg <= 12 && dx > 58 && Math.abs(dy) < 38) {
        dragRef.current = null;
        setActiveDragKind('none');
        setResistanceNudge({ leverDy: 0, keyDeg: 0 });
        onUpdateLock({ type: 'withdraw_key' });
        return;
      }
      // Clockwise rotational gesture: pulling downward or slightly left turns key smoothly from 0° to 65°
      const rotationalDrive = dy * 0.68 - dx * 0.22;
      const proposedDeg = drag.startAngleDeg + rotationalDrive;
      const clampedDeg = Math.max(0, Math.min(LOCK007_KEY_MAX_DEG, proposedDeg));
      if (proposedDeg > LOCK007_KEY_MAX_DEG) {
        setResistanceNudge({ leverDy: 0, keyDeg: 1.8 });
      } else if (proposedDeg < 0) {
        setResistanceNudge({ leverDy: 0, keyDeg: -1.4 });
      } else {
        setResistanceNudge({ leverDy: 0, keyDeg: 0 });
      }
      if (Math.abs(clampedDeg - liveLockRef.current.keyAngleDeg) >= 0.8) {
        onUpdateLock({ type: 'turn_key', angleDeg: Number(clampedDeg.toFixed(1)) });
      }
    }
  };

  const handleKeyPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
    if (drag.kind === 'key_free') {
      const check = evaluateKeyTipEngagement007(freeKeyBow, -8);
      if (check.withinEngageRadius) {
        onUpdateLock({ type: 'engage_key' });
      } else {
        setFreeKeyBow(LOCK007_KEY_REST_BOW_POS);
      }
    }
    // Note: when `drag.kind === 'key_turn'`, we intentionally KEEP the key seated at its turned angle
    // so single-pointer players can freely release the key and pull the external lever!
    dragRef.current = null;
    setActiveDragKind('none');
    setResistanceNudge({ leverDy: 0, keyDeg: 0 });
  };

  const handleLeverPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (paused) return;
    e.stopPropagation();
    onInterruptAssistedHint?.();
    dragRef.current = {
      kind: 'lever',
      pointerId: e.pointerId,
      startClientY: e.clientY,
      startIntent: lockState.leverIntent,
      moved: false,
    };
    setActiveDragKind('lever');
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
  };

  const handleLeverPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (paused || !drag || drag.kind !== 'lever' || e.pointerId !== drag.pointerId || e.buttons === 0) {
      return;
    }
    e.stopPropagation();
    const scale = Math.max(0.25, stageScale);
    const dy = (e.clientY - drag.startClientY) / scale;
    if (Math.abs(dy) > 3) drag.moved = true;

    // Pulling lever handle UPWARD increases intent `0 -> 1`
    const rawIntent = drag.startIntent - dy / 76;
    const clampedIntent = Number(Math.max(0, Math.min(1, rawIntent)).toFixed(3));
    const currentLimit = liveLockRef.current.leverLimit;

    if (clampedIntent > currentLimit + 0.015) {
      setResistanceNudge({ leverDy: -2.4, keyDeg: 0 });
    } else {
      setResistanceNudge({ leverDy: 0, keyDeg: 0 });
    }

    if (Math.abs(clampedIntent - liveLockRef.current.leverIntent) >= 0.015) {
      onUpdateLock({ type: 'move_lever', intent: clampedIntent });
    }
  };

  const handleLeverPointerUp = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.kind !== 'lever' || e.pointerId !== drag.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
    // Single-click nudge for accessibility / quick physical feel
    if (!drag.moved) {
      const nextIntent = lockState.leverIntent < 0.25 ? Math.min(1, lockState.leverLimit + 0.08) : 0;
      onUpdateLock({ type: 'move_lever', intent: Number(nextIntent.toFixed(2)) });
    }
    dragRef.current = null;
    setActiveDragKind('none');
    setResistanceNudge({ leverDy: 0, keyDeg: 0 });
  };

  // Internal piece positions inside the unified 360×300 coordinate space
  // 1. Rotary disk cam pin at radius 22 from keyhole center (112, 152)
  const diskCamAngleRad = ((-42 + lockState.diskAngleDeg) * Math.PI) / 180;
  const camPinX = Number((LOCK007_KEYHOLE_POS.x + Math.cos(diskCamAngleRad) * 24).toFixed(1));
  const camPinY = Number((LOCK007_KEYHOLE_POS.y + Math.sin(diskCamAngleRad) * 24).toFixed(1));

  // 2. Heavy iron bolt inside the recess (`x = 186 - boltTravelPx .. 236 - boltTravelPx`, `y = 104..132`)
  // Fixed `batente` sits at `x = 152..170, y = 92..144`.
  // At `boltTravelPx = 16`, bolt nose reaches `x = 170` — pressing flush against the `batente`'s right face (`x = 170`)!
  const boltLeftX = Number((186 - lockState.boltTravelPx).toFixed(1));
  const boltLugX = Number((boltLeftX + 14).toFixed(1));
  const boltLugY = 128;

  // 3. Free key tip for subtle engagement highlight
  const freeKeyTip = computeKeyTipPos007(freeKeyBow, activeDragKind === 'key_free' ? -8 : 0);

  return (
    <div
      data-testid="cellar-door-lock-007"
      data-key-engaged={lockState.keyEngaged ? 'true' : 'false'}
      data-key-angle={lockState.keyAngleDeg.toFixed(1)}
      data-lock-k={lockState.K.toFixed(3)}
      data-lock-limit={lockState.leverLimit.toFixed(3)}
      data-lock-a-effective={lockState.Aefetivo.toFixed(3)}
      data-lock-r={lockState.R.toFixed(3)}
      data-stop-revealed={lockState.stopRevealed ? 'true' : 'false'}
      data-key-contact={
        lockState.keyEngaged || freeTipCheck?.withinEngageRadius ? 'true' : 'false'
      }
      style={{
        left: `${LOCK_STAGE_LEFT}px`,
        top: `${LOCK_STAGE_TOP}px`,
        width: `${LOCK007_SVG_WIDTH}px`,
        height: `${LOCK007_SVG_HEIGHT}px`,
      }}
      className="pointer-events-auto absolute z-[24] touch-none select-none"
    >
      <svg
        viewBox={`0 0 ${LOCK007_SVG_WIDTH} ${LOCK007_SVG_HEIGHT}`}
        className="w-full h-full overflow-visible drop-shadow-[0_14px_24px_rgba(0,0,0,0.88)]"
      >
        <defs>
          {/* Forged hammered iron plate gradient harmonizing with dark cellar door timber */}
          <linearGradient id="ironPlateGrad007" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#35312d" />
            <stop offset="48%" stopColor="#221e1b" />
            <stop offset="100%" stopColor="#12100e" />
          </linearGradient>
          <linearGradient id="ironCoverGrad007" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#3c3732" />
            <stop offset="55%" stopColor="#26221e" />
            <stop offset="100%" stopColor="#171412" />
          </linearGradient>
          <linearGradient id="agedBronzeDiskGrad007" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#776143" />
            <stop offset="52%" stopColor="#4f3e29" />
            <stop offset="100%" stopColor="#2b2116" />
          </linearGradient>
          <linearGradient id="forgedBoltGrad007" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#686058" />
            <stop offset="50%" stopColor="#423c36" />
            <stop offset="100%" stopColor="#24201c" />
          </linearGradient>
          <linearGradient id="batenteIronGrad007" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#84684d" />
            <stop offset="50%" stopColor="#523e2d" />
            <stop offset="100%" stopColor="#291f17" />
          </linearGradient>
          <linearGradient id="rustyKeyGrad007" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ad734d" />
            <stop offset="52%" stopColor="#74462c" />
            <stop offset="100%" stopColor="#3d2316" />
          </linearGradient>
          <clipPath id="inspectionCavityClip007">
            <rect x="148" y="84" width="84" height="68" rx="4" />
          </clipPath>
        </defs>

        {/* Subtle warm-amber hint halo ONLY when player explicitly requests progressive hint */}
        {hintHighlight && (
          <rect
            x="48"
            y="64"
            width="200"
            height="176"
            rx="12"
            fill="none"
            stroke="#D8B579"
            strokeOpacity="0.62"
            strokeWidth="1.6"
          />
        )}

        {/* ================================================================ */}
        {/* 1. PLACA FIXA (bolted wrought-iron escutcheon on the oak door)   */}
        {/* ================================================================ */}
        <g data-part="placa-fixa">
          {/* Deep cast shadow against cellar oak planks */}
          <rect x="55" y="72" width="194" height="168" rx="10" fill="rgba(4,4,6,0.72)" />
          {/* Main forged wrought-iron body */}
          <rect
            x="52"
            y="68"
            width="192"
            height="168"
            rx="9"
            fill="url(#ironPlateGrad007)"
            stroke="#594d40"
            strokeOpacity="0.52"
            strokeWidth="1.5"
          />
          {/* Inner forged chamfer line */}
          <rect
            x="58"
            y="74"
            width="180"
            height="156"
            rx="6"
            fill="none"
            stroke="#100e0d"
            strokeWidth="1.3"
          />
          {/* Four corner iron mounting bolts anchoring plate immovably to the cellar door */}
          {[
            [68, 84],
            [228, 84],
            [68, 220],
            [228, 220],
          ].map(([rx, ry], idx) => (
            <g key={idx}>
              <circle cx={rx} cy={ry} r="4.6" fill="#171412" stroke="#625445" strokeWidth="0.9" />
              <line x1={rx - 2.6} y1={ry - 1.2} x2={rx + 2.6} y2={ry + 1.2} stroke="#0a0908" strokeWidth="1.2" />
            </g>
          ))}

          {/* Recessed dark internal inspection housing */}
          <rect
            x="148"
            y="84"
            width="84"
            height="68"
            rx="4"
            fill="#0b0908"
            stroke="#4c4136"
            strokeWidth="1.2"
          />
          {/* Upper & lower dovetail rails guiding the sliding inspection cover */}
          <rect x="146" y="80" width="88" height="4.5" rx="1.5" fill="#3a332d" stroke="#120f0d" strokeWidth="0.7" />
          <rect x="146" y="151.5" width="88" height="4.5" rx="1.5" fill="#3a332d" stroke="#120f0d" strokeWidth="0.7" />

          {/* Circular recessed housing for the rotary disk around keyhole (112, 152) */}
          <circle
            cx={LOCK007_KEYHOLE_POS.x}
            cy={LOCK007_KEYHOLE_POS.y}
            r="34"
            fill="#0d0b0a"
            stroke="#594c3e"
            strokeWidth="1.5"
          />
        </g>

        {/* ================================================================ */}
        {/* 3. DISCO (rotary disk driven directly by key angle 0..65°)       */}
        {/* ================================================================ */}
        <g
          data-part="disco"
          transform={`rotate(${lockState.diskAngleDeg + resistanceNudge.keyDeg} ${LOCK007_KEYHOLE_POS.x} ${LOCK007_KEYHOLE_POS.y})`}
        >
          <circle
            cx={LOCK007_KEYHOLE_POS.x}
            cy={LOCK007_KEYHOLE_POS.y}
            r="30.5"
            fill="url(#agedBronzeDiskGrad007)"
            stroke="#8e7552"
            strokeOpacity="0.48"
            strokeWidth="1.2"
          />
          {/* Subtle machined perimeter notches showing real angular travel */}
          <circle
            cx={LOCK007_KEYHOLE_POS.x}
            cy={LOCK007_KEYHOLE_POS.y}
            r="24"
            fill="none"
            stroke="#241b12"
            strokeWidth="1.1"
            strokeDasharray="6 6"
          />
          {/* Keyhole aperture cut into the rotary disk */}
          <circle
            cx={LOCK007_KEYHOLE_POS.x}
            cy={LOCK007_KEYHOLE_POS.y - 4}
            r="6.2"
            fill="#070605"
            stroke="#947a55"
            strokeOpacity="0.42"
            strokeWidth="0.9"
          />
          <path
            d={`M ${LOCK007_KEYHOLE_POS.x - 3.6} ${LOCK007_KEYHOLE_POS.y - 1} L ${LOCK007_KEYHOLE_POS.x + 3.6} ${LOCK007_KEYHOLE_POS.y - 1} L ${LOCK007_KEYHOLE_POS.x + 5.2} ${LOCK007_KEYHOLE_POS.y + 15} L ${LOCK007_KEYHOLE_POS.x - 5.2} ${LOCK007_KEYHOLE_POS.y + 15} Z`}
            fill="#070605"
          />
        </g>

        {/* ================================================================ */}
        {/* INTERNAL MECHANISM INSIDE RECESS (clipped cleanly to cavity)     */}
        {/* 7. BATENTE (immovable iron stop), 5. FERROLHO, 4. ARTICULAÇÃO   */}
        {/* ================================================================ */}
        <g clipPath="url(#inspectionCavityClip007)">
          {/* Subtle internal iron channel ribs */}
          <line x1="150" y1="103" x2="230" y2="103" stroke="#241f1b" strokeWidth="1.2" />
          <line x1="150" y1="133" x2="230" y2="133" stroke="#241f1b" strokeWidth="1.2" />

          {/* 7. BATENTE — fixed, heavy, riveted iron stop block directly blocking the bolt */}
          <g data-part="batente" data-testid="lock-007-batente">
            <rect
              x="152"
              y="92"
              width="18"
              height="52"
              rx="2"
              fill="url(#batenteIronGrad007)"
              stroke="#b79670"
              strokeOpacity={lockState.stopRevealed ? 0.72 : 0.34}
              strokeWidth="1.3"
            />
            {/* Two solid iron rivets proving the batente is permanently forged to the frame */}
            <circle cx="161" cy="103" r="3" fill="#231a13" stroke="#9e7f5d" strokeWidth="0.8" />
            <circle cx="161" cy="133" r="3" fill="#231a13" stroke="#9e7f5d" strokeWidth="0.8" />
            {/* Wear-burnished vertical impact face where the bolt nose repeatedly arrests */}
            <line
              x1="170"
              y1="95"
              x2="170"
              y2="141"
              stroke={lockState.boltPressedAgainstStop ? '#d9bc8e' : '#856e54'}
              strokeWidth="1.6"
              opacity={lockState.boltPressedAgainstStop ? 0.85 : 0.45}
            />
          </g>

          {/* 5. FERROLHO — heavy iron sliding bolt arrested squarely against the fixed batente */}
          <g data-part="ferrolho" data-testid="lock-007-bolt">
            <rect
              x={boltLeftX}
              y="105"
              width="58"
              height="26"
              rx="2"
              fill="url(#forgedBoltGrad007)"
              stroke="#8c8073"
              strokeOpacity="0.48"
              strokeWidth="1.1"
            />
            {/* Chamfered bolt nose */}
            <line x1={boltLeftX + 2} y1="107" x2={boltLeftX + 2} y2="129" stroke="#a69887" strokeOpacity="0.4" strokeWidth="1.1" />
            {/* Bolt drive lug receiving the internal linkage pin */}
            <circle cx={boltLugX} cy={boltLugY} r="4.2" fill="#26201a" stroke="#9c8a72" strokeWidth="1" />
          </g>

          {/* 4. ARTICULAÇÃO — pivoting iron linkage bar coupling rotary disk cam to bolt lug */}
          <g data-part="articulacao" data-testid="lock-007-linkage">
            <line
              x1={camPinX}
              y1={camPinY}
              x2={boltLugX}
              y2={boltLugY}
              stroke="#14110f"
              strokeWidth="8.5"
              strokeLinecap="round"
            />
            <line
              x1={camPinX}
              y1={camPinY}
              x2={boltLugX}
              y2={boltLugY}
              stroke="#7e6c56"
              strokeWidth="5.2"
              strokeLinecap="round"
            />
            <circle cx={boltLugX} cy={boltLugY} r="2.4" fill="#c7b08e" />
          </g>
        </g>

        {/* Visible disk cam pin connecting rotary disk into the linkage slot */}
        <circle
          cx={camPinX}
          cy={camPinY}
          r="3.8"
          fill="#9d835d"
          stroke="#1f1811"
          strokeWidth="1"
        />

        {/* ================================================================ */}
        {/* 2. TAMPA DE INSPEÇÃO (sliding cover governed smoothly by R)      */}
        {/* ================================================================ */}
        <g
          data-part="tampa-inspecao"
          data-testid="lock-007-inspection-cover"
          transform={`translate(${lockState.inspectionCoverSlidePx} 0)`}
        >
          <rect
            x="148"
            y="84"
            width="84"
            height="68"
            rx="3"
            fill="url(#ironCoverGrad007)"
            stroke="#6a5c4c"
            strokeOpacity="0.58"
            strokeWidth="1.2"
          />
          {/* Subtle vertical grip flutes on the sliding iron shutter */}
          <line x1="214" y1="94" x2="214" y2="142" stroke="#12100e" strokeWidth="1.5" />
          <line x1="220" y1="94" x2="220" y2="142" stroke="#12100e" strokeWidth="1.5" />
          <line x1="226" y1="94" x2="226" y2="142" stroke="#12100e" strokeWidth="1.5" />
          {/* Tiny center dust seam */}
          <rect x="155" y="92" width="50" height="52" rx="2" fill="none" stroke="#191613" strokeWidth="0.9" />
        </g>

        {/* ================================================================ */}
        {/* 6. ALAVANCA (external lever constrained by Limite = 0.20 + 0.8K) */}
        {/* ================================================================ */}
        <g
          data-part="alavanca"
          data-testid="lock-007-lever"
          role="slider"
          tabIndex={0}
          aria-label="Alavanca externa da fechadura do porão"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(lockState.Aefetivo * 100)}
          onPointerDown={handleLeverPointerDown}
          onPointerMove={handleLeverPointerMove}
          onPointerUp={handleLeverPointerUp}
          onPointerCancel={handleLeverPointerUp}
          onKeyDown={(e) => {
            if (paused) return;
            if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
              e.preventDefault();
              onInterruptAssistedHint?.();
              onUpdateLock({
                type: 'move_lever',
                intent: Math.min(1, Number((lockState.leverIntent + 0.22).toFixed(2))),
              });
            } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
              e.preventDefault();
              onInterruptAssistedHint?.();
              onUpdateLock({
                type: 'move_lever',
                intent: Math.max(0, Number((lockState.leverIntent - 0.22).toFixed(2))),
              });
            }
          }}
          transform={`translate(0 ${resistanceNudge.leverDy}) rotate(${lockState.leverAngleDeg} ${LOCK007_LEVER_PIVOT.x} ${LOCK007_LEVER_PIVOT.y})`}
          className={`${activeDragKind === 'lever' ? 'cursor-grabbing' : 'cursor-grab'} outline-none focus:outline-none focus-visible:outline-none`}
        >
          <title>Puxar a alavanca da fechadura</title>
          {/* Generous invisible hit area along lever arm */}
          <rect
            x={LOCK007_LEVER_PIVOT.x - 14}
            y={LOCK007_LEVER_PIVOT.y - 22}
            width="102"
            height="44"
            rx="16"
            fill="transparent"
          />
          {/* Lever pivot boss bolted to plate */}
          <circle
            cx={LOCK007_LEVER_PIVOT.x}
            cy={LOCK007_LEVER_PIVOT.y}
            r="12"
            fill="#2b2520"
            stroke="#71614e"
            strokeWidth="1.3"
          />
          {/* Forged wrought-iron arm */}
          <path
            d={`M ${LOCK007_LEVER_PIVOT.x} ${LOCK007_LEVER_PIVOT.y - 5.5} L ${LOCK007_LEVER_PIVOT.x + 68} ${LOCK007_LEVER_PIVOT.y - 4.2} C ${LOCK007_LEVER_PIVOT.x + 79} ${LOCK007_LEVER_PIVOT.y - 6.8}, ${LOCK007_LEVER_PIVOT.x + 84} ${LOCK007_LEVER_PIVOT.y + 6.8}, ${LOCK007_LEVER_PIVOT.x + 68} ${LOCK007_LEVER_PIVOT.y + 4.2} L ${LOCK007_LEVER_PIVOT.x} ${LOCK007_LEVER_PIVOT.y + 5.5} Z`}
            fill="url(#forgedBoltGrad007)"
            stroke="#8d7a64"
            strokeOpacity="0.52"
            strokeWidth="1.1"
          />
          <circle
            cx={LOCK007_LEVER_PIVOT.x}
            cy={LOCK007_LEVER_PIVOT.y}
            r="5"
            fill="#14110f"
            stroke="#8a7760"
            strokeWidth="0.9"
          />
        </g>

        {/* Subtle keyhole iron alignment cue when the REAL key tip enters engagement reach */}
        {!lockState.keyEngaged && freeTipCheck?.withinEngageRadius && (
          <circle
            cx={LOCK007_KEYHOLE_POS.x}
            cy={LOCK007_KEYHOLE_POS.y}
            r="17"
            fill="rgba(216,181,121,0.14)"
            stroke="rgba(216,181,121,0.58)"
            strokeWidth="1.2"
          />
        )}

        {/* ================================================================ */}
        {/* 8. CHAVE (rusty key in the SAME unified SVG coordinate space)    */}
        {/* ================================================================ */}
        {enc007.keyPresented && (
          <g
            data-part="chave"
            data-testid="threshold-rusty-key-007"
            data-key-tip-x={freeKeyTip.x}
            data-key-tip-y={freeKeyTip.y}
            role="button"
            tabIndex={0}
            aria-label={
              lockState.keyEngaged
                ? 'Chave enferrujada encaixada na fechadura — arraste para girar ou pressione Backspace para retirar'
                : 'Arraste a ponta da chave enferrujada até o orifício da fechadura'
            }
            onPointerDown={handleKeyPointerDown}
            onPointerMove={handleKeyPointerMove}
            onPointerUp={handleKeyPointerUp}
            onPointerCancel={handleKeyPointerUp}
            onKeyDown={(e) => {
              if (paused) return;
              if (!lockState.keyEngaged && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onInterruptAssistedHint?.();
                onUpdateLock({ type: 'engage_key' });
              } else if (lockState.keyEngaged && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) {
                e.preventDefault();
                onInterruptAssistedHint?.();
                onUpdateLock({
                  type: 'turn_key',
                  angleDeg: Math.min(LOCK007_KEY_MAX_DEG, lockState.keyAngleDeg + 16),
                });
              } else if (lockState.keyEngaged && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) {
                e.preventDefault();
                onInterruptAssistedHint?.();
                onUpdateLock({
                  type: 'turn_key',
                  angleDeg: Math.max(0, lockState.keyAngleDeg - 16),
                });
              } else if (lockState.keyEngaged && (e.key === 'Backspace' || e.key === 'Escape')) {
                e.preventDefault();
                onInterruptAssistedHint?.();
                onUpdateLock({ type: 'withdraw_key' });
              }
            }}
            transform={
              lockState.keyEngaged
                ? `translate(${LOCK007_KEYHOLE_POS.x} ${LOCK007_KEYHOLE_POS.y}) rotate(${
                    lockState.keyAngleDeg + resistanceNudge.keyDeg
                  })`
                : `translate(${freeKeyBow.x} ${freeKeyBow.y}) rotate(${
                    activeDragKind === 'key_free' ? -8 : 0
                  })`
            }
            className={`${
              activeDragKind === 'key_free' || activeDragKind === 'key_turn'
                ? 'cursor-grabbing'
                : 'cursor-grab'
            } outline-none focus:outline-none focus-visible:outline-none`}
          >
            <title>
              {lockState.keyEngaged
                ? 'Girar a chave encaixada (puxe para fora na posição inicial para retirar)'
                : 'Arrastar a ponta da chave enferrujada até a fechadura'}
            </title>

            {lockState.keyEngaged ? (
              /* Seated in keyhole: shaft emerges cleanly out of (0,0) keyhole pivot to the right bow at (+66, 0) */
              <g>
                <rect x="-12" y="-26" width="106" height="52" rx="18" fill="transparent" />
                {/* Shaft entering the keyhole collar */}
                <circle cx="0" cy="0" r="6" fill="#2b1910" stroke="#996444" strokeWidth="1" />
                <rect x="0" y="-3.4" width="54" height="6.8" rx="2.4" fill="url(#rustyKeyGrad007)" stroke="#2c1910" strokeWidth="0.9" />
                {/* Collar ring */}
                <rect x="12" y="-5.2" width="4.5" height="10.4" rx="1.2" fill="#8b593a" />
                {/* Antique forged bow held in position so single-pointer player can release and pull the lever */}
                <circle cx="66" cy="0" r="14.5" fill="none" stroke="#2c1910" strokeWidth="7.2" />
                <circle cx="66" cy="0" r="14.5" fill="none" stroke="url(#rustyKeyGrad007)" strokeWidth="4.8" />
                <circle cx="66" cy="0" r="14.5" fill="none" stroke="#c88d64" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="5 4" />
              </g>
            ) : (
              /* Unengaged rusty key: bow centered at (0,0), shaft & real bit/tip extending to (-76, +4) */
              <g>
                <rect x="-86" y="-24" width="110" height="48" rx="16" fill="transparent" />
                {/* Key shaft extending left from bow (0,0) to tip (-76, 0) */}
                <rect x="-76" y="-3.2" width="64" height="6.4" rx="2.2" fill="url(#rustyKeyGrad007)" stroke="#2b180f" strokeWidth="0.9" />
                {/* Real forged key bit/teeth at the tip (-76..-56, +3..+14) */}
                <rect x="-74" y="3" width="6" height="12" rx="1" fill="#6b3f28" stroke="#2b180f" strokeWidth="0.8" />
                <rect x="-64" y="3" width="5.5" height="9.5" rx="1" fill="#6b3f28" stroke="#2b180f" strokeWidth="0.8" />
                <rect x="-56" y="3" width="4" height="6.5" rx="0.8" fill="#6b3f28" stroke="#2b180f" strokeWidth="0.7" />
                {/* Antique forged bow centered at (0,0) */}
                <circle cx="0" cy="0" r="14.5" fill="none" stroke="#2b180f" strokeWidth="7.2" />
                <circle cx="0" cy="0" r="14.5" fill="none" stroke="url(#rustyKeyGrad007)" strokeWidth="4.8" />
                <circle cx="0" cy="0" r="14.5" fill="none" stroke="#c88d64" strokeOpacity="0.38" strokeWidth="1" strokeDasharray="5 4" />
              </g>
            )}
          </g>
        )}
      </svg>

      {/* Quiet secondary action to withdraw key cleanly if seated (no labels explaining solution) */}
      {lockState.keyEngaged && (
        <button
          type="button"
          data-testid="lock-007-withdraw-key"
          onClick={() => {
            onInterruptAssistedHint?.();
            onUpdateLock({ type: 'withdraw_key' });
          }}
          className="absolute left-[118px] top-[244px] px-2.5 py-1 text-[11px] text-[#D8C6AB] bg-[#15171D]/88 hover:bg-[#232630] border border-[#B17D43]/34 rounded-sm shadow-[0_6px_14px_rgba(0,0,0,0.68)] cursor-pointer transition-colors"
        >
          Retirar chave
        </button>
      )}
    </div>
  );
};
