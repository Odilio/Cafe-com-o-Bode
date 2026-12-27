import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  Eye,
  Feather,
  KeyRound,
  Lock,
  Mail,
  Pause,
  Sparkles,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { isAnatomiaUnveilingUnlocked } from '../game/anatomiaInvisivel';
import { getEpisode, resolveRuptura1Stage, RUPTURA1_OBJECTS } from '../game/dramaturgia';
import { experienceClock } from '../game/experienceClock';
import { canEnterRuptura1Chamber } from '../game/scenes';
import {
  getPersistentObjectsAtLocation,
  getRecognizableRuptura1Traces,
  isSealedLetter007VisibleAtLimiar,
} from '../game/materialObjects';
import { STORAGE_LOCATION_LABELS } from '../game/ultimoGole';
import {
  ProgressiveHintLevel,
  resolveProgressiveHintForWorld,
} from '../game/progressiveHints';
import { applyGrabOffset, computeGrabOffset } from '../game/progressiveHintsHelpers';
import {
  evaluateRuptura1ClothTimeline,
  evaluateRuptura1ManifestTimeline,
  isVestigeInMirrorObservationZone,
  preserveVestigePositionsOnPauseRelease,
  resolveRuptura1ClothState,
  resolveRuptura1LingerOnConclude,
  resolveRuptura1ManifestRhythm,
  resolveRuptura1VestigeProfile,
  resolveVestigeDragPosition,
  RUPTURA1_ASSISTED_CLOTH_DURATION_MS,
  RUPTURA1_STONE_GROUNDING,
} from '../game/ruptura1Helpers';
import { resolveRuptura1LanternState } from '../game/materialArtSpec';
import { DramaturgiaState, ManifestationId, PerspectiveId, WorldState } from '../game/types';
import { clientToCoverPercent, useCoverFrame } from '../utils/coverFrame';
import { Ruptura1MirrorMemory } from './Ruptura1MirrorMemory';
import { PlayerHandsOverlay } from './encounter/PlayerHandsOverlay';

interface LimiarViewProps {
  world: WorldState;
  isSandbox?: boolean;
  paused?: boolean;
  muted?: boolean;
  registeredIds: ManifestationId[];
  lanternLit: boolean;
  heardVoice: boolean;
  dramaturgia: DramaturgiaState;
  onUncoverRuptura1Mirror: () => void;
  onApproachRuptura1Object?: (objectId: string) => void;
  onConfirmRuptura1Manifest?: () => void;
  onClearRuptura1Object?: () => void;
  onSelectRuptura1Object: (objectId: string) => void;
  onSealRuptura1?: () => void;
  onConcludeRuptura1?: () => void;
  onRegisterCellarMirror: () => void;
  onSelectPerspective: (p: PerspectiveId) => void;
  onSceneAction: (episodeId: '007', actionId: string, payload?: unknown) => void;
  onAdvanceCampaignEpisode?: () => void;
  onReopenSealedLetter007?: () => void;
  onOpenDesvelamento1?: () => void;
  onOpenJournal?: () => void;
  onToggleMute?: () => void;
  onOpenPause?: () => void;
}

const RUPTURA1_SEAL =
  'Ver a sombra não muda a casa. Parar de fingir que não viu, muda.';

function isInsidePaintedMirrorGlass(pos: { x: number; y: number }): boolean {
  return pos.x >= 35.5 && pos.x <= 68.5 && pos.y >= 12 && pos.y <= 81.5;
}

function renderRuptura1VestigeToken(id: string, size: 'floor' | 'small' = 'floor'): React.ReactNode {
  const cls =
    size === 'floor'
      ? 'h-12 w-12 object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.92)]'
      : 'h-7 w-7 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]';

  switch (id) {
    case 'xicara_rachada':
      return <img src={ASSETS.xicara014Marcada} alt="" aria-hidden="true" className={cls} draggable={false} />;
    case 'frasco_medo':
      return <img src={ASSETS.frascoEscuroAberto003} alt="" aria-hidden="true" className={cls} draggable={false} />;
    case 'faca_limpa':
      return (
        <img
          src={ASSETS.facaLimpa015}
          alt=""
          aria-hidden="true"
          className={size === 'floor' ? 'h-9 w-16 object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.92)]' : 'h-6 w-9 object-contain'}
          draggable={false}
        />
      );
    case 'lamparina':
      return (
        <img
          src={ASSETS.lamparina016}
          alt=""
          aria-hidden="true"
          className={
            size === 'floor'
              ? 'h-14 w-auto object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.92)]'
              : 'h-7 w-auto object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]'
          }
          draggable={false}
        />
      );
    case 'pano_escuro':
      return <img src={ASSETS.panoSprite} alt="" aria-hidden="true" className={cls} draggable={false} />;
    case 'cadeira_vazia':
      return <img src={ASSETS.cadeiraAdulta004} alt="" aria-hidden="true" className={cls} draggable={false} />;
    case 'guardanapo_rasgado':
      return (
        <svg viewBox="0 0 42 42" className={size === 'floor' ? 'h-11 w-11 drop-shadow-[0_6px_10px_rgba(0,0,0,0.9)]' : 'h-7 w-7'} aria-hidden="true">
          <path
            d="M7 10 L31 8 L34 26 L24 24 L20 33 L9 30 Z"
            fill="#ded2ba"
            stroke="#8b6f4b"
            strokeWidth="1.2"
          />
          <text x="13" y="22" fontFamily="Georgia, serif" fontStyle="italic" fontSize="8" fill="#3a2a1c">
            Não
          </text>
        </svg>
      );
    case 'sal':
      return (
        <svg viewBox="0 0 48 34" className={size === 'floor' ? 'h-9 w-13 drop-shadow-[0_5px_10px_rgba(0,0,0,0.9)]' : 'h-6 w-8'} aria-hidden="true">
          <path
            d="M5 24 Q24 12 43 23"
            fill="none"
            stroke="#f2eae0"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="1.5 4.2"
          />
          <circle cx="15" cy="19" r="1.6" fill="#fffdf8" />
          <circle cx="24" cy="17" r="1.5" fill="#fffdf8" />
          <circle cx="33" cy="20" r="1.5" fill="#fffdf8" />
        </svg>
      );
    case 'gota_cafe':
      return (
        <svg viewBox="0 0 40 40" className={size === 'floor' ? 'h-10 w-10 drop-shadow-[0_5px_10px_rgba(0,0,0,0.9)]' : 'h-7 w-7'} aria-hidden="true">
          <circle cx="20" cy="21" r="12" fill="none" stroke="#6c4324" strokeWidth="2.4" opacity="0.88" />
          <circle cx="20" cy="21" r="6" fill="#2c170b" opacity="0.92" />
          <circle cx="17" cy="18" r="1.8" fill="#a87444" opacity="0.55" />
        </svg>
      );
    case 'silencio':
    default:
      return (
        <svg viewBox="0 0 36 36" className="h-6 w-6" aria-hidden="true">
          <circle cx="18" cy="18" r="11" fill="none" stroke="#d49b4b" strokeWidth="1.3" strokeDasharray="2 3" />
          <circle cx="18" cy="18" r="2.8" fill="#d49b4b" opacity="0.72" />
        </svg>
      );
  }
}

// Pictorial mirror glass memories are rendered by `./Ruptura1MirrorMemory.tsx` (BLOCO IV #20-#29).

export const LimiarView: React.FC<LimiarViewProps> = ({
  world,
  isSandbox = false,
  paused = false,
  muted = false,
  registeredIds,
  lanternLit,
  heardVoice,
  dramaturgia,
  onUncoverRuptura1Mirror,
  onApproachRuptura1Object,
  onConfirmRuptura1Manifest,
  onClearRuptura1Object,
  onSelectRuptura1Object,
  onSealRuptura1,
  onConcludeRuptura1,
  onRegisterCellarMirror,
  onSelectPerspective,
  onSceneAction,
  onAdvanceCampaignEpisode: _onAdvanceCampaignEpisode,
  onReopenSealedLetter007,
  onOpenDesvelamento1,
  onOpenJournal,
  onToggleMute,
  onOpenPause,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const coverFrame = useCoverFrame(stageRef, 16 / 9);

  // Draggable dark cloth state (5-stage heavy material removal + real surface grab coordinates, Item 22)
  const [clothDrag, setClothDrag] = useState<{
    pointerId: number;
    startX: number;
    startY: number;
    grabStageX: number;
    grabStageY: number;
    dx: number;
    dy: number;
  } | null>(null);
  const [clothPeeling, setClothPeeling] = useState<boolean>(false);
  const [clothPeelElapsedMs, setClothPeelElapsedMs] = useState<number>(0);
  // Part VIII — Item 26: Preserve exact manual drag pull ratio & grab contact point so assisted peel never snaps back to 0
  const [clothPeelStartRatio, setClothPeelStartRatio] = useState<number>(0);
  const [clothPeelGrabStage, setClothPeelGrabStage] = useState<{ x: number; y: number } | null>(null);
  const [postUncoverBeat, setPostUncoverBeat] = useState<boolean>(false);
  // Item 22: Preserve final cloth release coordinate briefly after uncovering so the hand releases & withdraws naturally instead of vanishing instantly
  const [clothReleaseHandPos, setClothReleaseHandPos] = useState<{
    x: number;
    y: number;
    rotateDeg: number;
  } | null>(null);
  const lastClothHandPosRef = useRef<{ x: number; y: number; rotateDeg: number }>({
    x: 854,
    y: 544,
    rotateDeg: 0,
  });

  // Brief architectural arrival veil when descending beyond the cellar staircase into the mirror chamber (Item 20)
  const [chamberArrivalVeil, setChamberArrivalVeil] = useState<boolean>(() => {
    const stage = resolveRuptura1Stage(dramaturgia);
    return !world.reducedMotion && stage === 'covered' && canEnterRuptura1Chamber(world, { isSandbox }) && dramaturgia.activeEpisodeId !== '007';
  });

  // Quietly inspected vestige on the cellar stone (separated cleanly from dragging onto the mirror)
  const [inspectedVestigeId, setInspectedVestigeId] = useState<string | null>(null);
  // Discreet, strictly opt-in 3-level progressive hint state for Ruptura I
  const [r1HintLevel, setR1HintLevel] = useState<ProgressiveHintLevel>(0);
  // Choice-preserving assisted approach: highlights all vestiges so the player chooses WHICH vestige glides to the mirror
  const [assistedVestigeChooserOpen, setAssistedVestigeChooserOpen] = useState<boolean>(false);
  // V43 Part VI (Item 28): Continuous experienceClock-driven assisted glide (pause-safe, never jumps or lets light lead the lantern)
  const [assistedGlideSpec, setAssistedGlideSpec] = useState<{
    objectId: string;
    from: { x: number; y: number };
    to: { x: number; y: number };
    durationMs: number;
  } | null>(null);
  const [assistedGlideProgress, setAssistedGlideProgress] = useState<number>(0);
  // Continuous pause-safe elapsed milliseconds during `object_approached` (Item 19)
  const [manifestElapsedMs, setManifestElapsedMs] = useState<number>(0);
  // BLOCO VI (#29): Allows the player to linger quietly in the resting cellar chamber after Ruptura I concludes
  const [lingeringInChamber, setLingeringInChamber] = useState<boolean>(false);

  // Part VIII — Item 27: Remember free chamber positions for movable vestiges so re-grabbing NEVER jumps back to basePos
  const [vestigePositions, setVestigePositions] = useState<Record<string, { x: number; y: number }>>({});
  const lastChairSlideAudioMsRef = useRef<number>(0);

  // Draggable physical vestige state (floor -> painted mirror glass)
  const [vestigeDrag, setVestigeDrag] = useState<{
    objectId: string;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    offsetX: number;
    offsetY: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);

  const alreadyRegistered = registeredIds.includes('espelho_porao');
  const chosenReflection = dramaturgia.ruptura1ChosenObject
    ? RUPTURA1_OBJECTS.find((o) => o.id === dramaturgia.ruptura1ChosenObject)
    : null;

  const rt = dramaturgia.sceneRuntime;
  const isScene007 = dramaturgia.activeEpisodeId === '007';
  const scene007Done = dramaturgia.completedEpisodes.includes('007');
  const canEnterRuptura1 = canEnterRuptura1Chamber(world, { isSandbox });
  const ruptura1Stage = resolveRuptura1Stage(dramaturgia);
  const mirrorUncovered = ruptura1Stage !== 'covered';
  const ruptura1Concluded = ruptura1Stage === 'concluded';
  const activeEp = getEpisode(dramaturgia.activeEpisodeId);
  const doorLocationObjects = getPersistentObjectsAtLocation(world, 'porta').filter(
    (obj) => obj.sourceKind !== 'letter007'
  );
  const ruptura1Traces = getRecognizableRuptura1Traces(world);
  const useRuptura1ChamberArt = canEnterRuptura1 && !isScene007;

  // Part VII (Item 23) & Part IX (Item 35): Preserve active drag & reached vestige positions across pause/resume
  const releasedDuringPauseRef = useRef<boolean>(false);
  const vestigeDragRef = useRef(vestigeDrag);
  vestigeDragRef.current = vestigeDrag;
  const pendingLingerAfterConcludeRef = useRef<boolean>(false);

  useEffect(() => {
    if (paused) {
      releasedDuringPauseRef.current = false;
      const onUp = () => {
        releasedDuringPauseRef.current = true;
      };
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      return () => {
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };
    }
    if (releasedDuringPauseRef.current) {
      releasedDuringPauseRef.current = false;
      const activeDrag = vestigeDragRef.current;
      if (activeDrag) {
        setVestigePositions((prev) => preserveVestigePositionsOnPauseRelease(prev, activeDrag));
      }
      setClothDrag(null);
      setVestigeDrag(null);
    }
  }, [paused]);

  useEffect(() => {
    const activeDrag = vestigeDragRef.current;
    if (activeDrag) {
      setVestigePositions((prev) => preserveVestigePositionsOnPauseRelease(prev, activeDrag));
    }
    setClothDrag(null);
    setVestigeDrag(null);
  }, [ruptura1Stage]);

  const r1ProgressiveHint =
    useRuptura1ChamberArt ? resolveProgressiveHintForWorld(world) : null;
  const r1HintContextKey = r1ProgressiveHint?.contextKey ?? '';

  // Reset discreet opt-in hint level cleanly when Ruptura I stage advances
  useEffect(() => {
    setR1HintLevel(0);
    setAssistedVestigeChooserOpen(false);
    setAssistedGlideSpec(null);
    setAssistedGlideProgress(0);
  }, [r1HintContextKey, ruptura1Stage]);

  // Clear inspected vestige once stage moves past choosing; trigger smooth hand withdrawal when cloth uncovers (Item 22)
  const prevRuptura1StageRef = useRef(ruptura1Stage);
  useEffect(() => {
    if (ruptura1Stage !== 'uncovered') {
      setInspectedVestigeId(null);
    }
    if (prevRuptura1StageRef.current === 'covered' && ruptura1Stage !== 'covered' && !world.reducedMotion) {
      setClothReleaseHandPos(lastClothHandPosRef.current);
      const cancelWithdraw = experienceClock.setTimeout(() => {
        setClothReleaseHandPos(null);
      }, 720);
      clothTimersRef.current.push(cancelWithdraw);
    }
    prevRuptura1StageRef.current = ruptura1Stage;
    if (ruptura1Stage !== 'covered') {
      setClothPeeling(false);
      setClothPeelElapsedMs(0);
      setChamberArrivalVeil(false);
    }
    if (ruptura1Stage === 'concluded' && pendingLingerAfterConcludeRef.current) {
      pendingLingerAfterConcludeRef.current = false;
      setLingeringInChamber(true);
    } else if (ruptura1Stage !== 'concluded' && !pendingLingerAfterConcludeRef.current) {
      setLingeringInChamber(false);
    }
  }, [ruptura1Stage, world.reducedMotion]);

  // Brief architectural arrival cadence when entering the deeper cellar mirror chamber (Item 20)
  useEffect(() => {
    if (!chamberArrivalVeil) return;
    if (world.reducedMotion) {
      setChamberArrivalVeil(false);
      return;
    }
    const cancelArrival = experienceClock.setTimeout(() => {
      setChamberArrivalVeil(false);
    }, 920);
    return () => cancelArrival();
  }, [chamberArrivalVeil, world.reducedMotion]);

  const onConfirmRuptura1ManifestRef = useRef(onConfirmRuptura1Manifest);
  useEffect(() => {
    onConfirmRuptura1ManifestRef.current = onConfirmRuptura1Manifest;
  }, [onConfirmRuptura1Manifest]);
  const confirmedRupturaKeyRef = useRef<string | null>(null);

  const ruptura1EventKey =
    ruptura1Stage === 'object_approached' && chosenReflection
      ? `${world.dramaturgia.activeEpisodeId}:ruptura1:${chosenReflection.id}`
      : null;

  const activeManifestRhythm = chosenReflection
    ? resolveRuptura1ManifestRhythm(chosenReflection.id, world.reducedMotion)
    : null;

  const confirmManifestOnce = () => {
    if (!ruptura1EventKey || confirmedRupturaKeyRef.current === ruptura1EventKey) return;
    confirmedRupturaKeyRef.current = ruptura1EventKey;
    cafeAudio.playManifestationChime();
    onConfirmRuptura1ManifestRef.current?.();
  };

  // Continuous `experienceClock`-driven manifest timeline (Item 19):
  // freezes cleanly at the exact interpolated frame on pause and resumes without jumping.
  useEffect(() => {
    if (!ruptura1EventKey || !chosenReflection) {
      if (ruptura1Stage === 'manifested' || ruptura1Stage === 'sealed' || ruptura1Stage === 'concluded') {
        const rhythm = chosenReflection
          ? resolveRuptura1ManifestRhythm(chosenReflection.id, false)
          : null;
        setManifestElapsedMs(rhythm?.confirmMs ?? 2400);
      } else {
        setManifestElapsedMs(0);
        confirmedRupturaKeyRef.current = null;
      }
      return;
    }

    const rhythm = resolveRuptura1ManifestRhythm(chosenReflection.id, world.reducedMotion);
    if (world.reducedMotion || rhythm.confirmMs <= 0) {
      setManifestElapsedMs(rhythm.confirmMs);
      confirmManifestOnce();
      return;
    }

    setManifestElapsedMs(0);
    const startClockMs = experienceClock.nowMs();
    const cancelTick = experienceClock.setInterval(() => {
      const elapsed = Math.max(0, experienceClock.nowMs() - startClockMs);
      if (elapsed >= rhythm.confirmMs) {
        setManifestElapsedMs(rhythm.confirmMs);
        cancelTick();
        confirmManifestOnce();
      } else {
        setManifestElapsedMs(elapsed);
      }
    }, 32);

    return () => {
      cancelTick();
    };
  }, [ruptura1EventKey, ruptura1Stage, chosenReflection, world.reducedMotion]);

  // Continuous `experienceClock`-driven heavy cloth peel timeline (Item 19)
  const onUncoverRuptura1MirrorRef = useRef(onUncoverRuptura1Mirror);
  useEffect(() => {
    onUncoverRuptura1MirrorRef.current = onUncoverRuptura1Mirror;
  }, [onUncoverRuptura1Mirror]);

  useEffect(() => {
    if (!clothPeeling || ruptura1Stage !== 'covered') return;
    if (world.reducedMotion) {
      setClothPeelElapsedMs(RUPTURA1_ASSISTED_CLOTH_DURATION_MS);
      setClothPeeling(false);
      setClothPeelStartRatio(0);
      setClothPeelGrabStage(null);
      onUncoverRuptura1MirrorRef.current();
      return;
    }
    const startClockMs = experienceClock.nowMs();
    const cancelTick = experienceClock.setInterval(() => {
      const elapsed = Math.max(0, experienceClock.nowMs() - startClockMs);
      const sample = evaluateRuptura1ClothTimeline(elapsed, false, clothPeelStartRatio);
      if (sample.isUncovered) {
        setClothPeelElapsedMs(sample.totalMs);
        cancelTick();
        onUncoverRuptura1MirrorRef.current();
        setPostUncoverBeat(true);
        const cancelBeat = experienceClock.setTimeout(() => {
          setPostUncoverBeat(false);
        }, 540);
        clothTimersRef.current.push(cancelBeat);
      } else {
        setClothPeelElapsedMs(elapsed);
      }
    }, 24);
    return () => {
      cancelTick();
    };
  }, [clothPeeling, ruptura1Stage, world.reducedMotion, clothPeelStartRatio]);

  const onApproachRuptura1ObjectRef = useRef(onApproachRuptura1Object);
  const onSelectRuptura1ObjectRef = useRef(onSelectRuptura1Object);
  useEffect(() => {
    onApproachRuptura1ObjectRef.current = onApproachRuptura1Object;
    onSelectRuptura1ObjectRef.current = onSelectRuptura1Object;
  }, [onApproachRuptura1Object, onSelectRuptura1Object]);

  // V43 Part VI (Item 28): Continuous pause-safe assisted vestige glide driven by experienceClock
  useEffect(() => {
    if (!assistedGlideSpec) return;
    if (world.reducedMotion || assistedGlideSpec.durationMs <= 0) {
      const targetId = assistedGlideSpec.objectId;
      const targetPos = assistedGlideSpec.to;
      setAssistedGlideProgress(1);
      setAssistedGlideSpec(null);
      setVestigePositions((prev) => ({ ...prev, [targetId]: targetPos }));
      if (onApproachRuptura1ObjectRef.current) {
        onApproachRuptura1ObjectRef.current(targetId);
      } else {
        onSelectRuptura1ObjectRef.current(targetId);
      }
      return;
    }

    setAssistedGlideProgress(0);
    const startClockMs = experienceClock.nowMs();
    const cancelTick = experienceClock.setInterval(() => {
      const elapsed = Math.max(0, experienceClock.nowMs() - startClockMs);
      const progress = Math.min(1, elapsed / assistedGlideSpec.durationMs);
      if (progress >= 1) {
        const targetId = assistedGlideSpec.objectId;
        const targetPos = assistedGlideSpec.to;
        setAssistedGlideProgress(1);
        cancelTick();
        setAssistedGlideSpec(null);
        setVestigePositions((prev) => ({ ...prev, [targetId]: targetPos }));
        if (onApproachRuptura1ObjectRef.current) {
          onApproachRuptura1ObjectRef.current(targetId);
        } else {
          onSelectRuptura1ObjectRef.current(targetId);
        }
      } else {
        setAssistedGlideProgress(progress);
      }
    }, 16);

    return () => {
      cancelTick();
    };
  }, [assistedGlideSpec, world.reducedMotion]);

  const clothTimersRef = useRef<Array<() => void>>([]);
  const cancelAuxTimers = () => {
    for (const cancel of clothTimersRef.current) cancel();
    clothTimersRef.current = [];
  };
  useEffect(() => {
    return () => {
      cancelAuxTimers();
    };
  }, []);

  // =========================================================================
  // RUPTURA I — O ESPELHO DO PORÃO (Full painted mirror staging on espelho_porao_r1.webp)
  // =========================================================================
  if (useRuptura1ChamberArt) {
    const physicalVestiges = RUPTURA1_OBJECTS.filter((item) => item.id !== 'silencio');
    const silenceItem = RUPTURA1_OBJECTS.find((item) => item.id === 'silencio');
    const isHoveringMirror = Boolean(
      vestigeDrag && isVestigeInMirrorObservationZone(vestigeDrag.objectId, { x: vestigeDrag.x, y: vestigeDrag.y })
    );
    const canChooseVestige =
      (ruptura1Stage === 'uncovered' && !postUncoverBeat) ||
      ruptura1Stage === 'manifested';

    const inspectedVestige = inspectedVestigeId
      ? physicalVestiges.find((v) => v.id === inspectedVestigeId) ?? null
      : null;

    const triggerClothUncover = (
      startRatio = 0,
      grabStage?: { x: number; y: number }
    ) => {
      if (paused || clothPeeling || ruptura1Stage !== 'covered') return;
      setChamberArrivalVeil(false);
      cafeAudio.playMaterialTouch('cloth');
      if (world.reducedMotion) {
        onUncoverRuptura1Mirror();
        return;
      }
      setClothPeelStartRatio(Math.max(0, Math.min(0.96, startRatio)));
      setClothPeelGrabStage(grabStage ?? null);
      setClothPeelElapsedMs(0);
      setClothPeeling(true);
    };

    const playVestigeMaterialCue = (objectId: string) => {
      const profile = resolveRuptura1VestigeProfile(objectId);
      if (objectId === 'silencio' || profile.audioKind === 'cloth') {
        cafeAudio.playMaterialTouch('cloth');
      } else if (profile.audioKind === 'wood_slide') {
        cafeAudio.playWoodCreak();
      } else if (profile.audioKind === 'metal' || profile.audioKind === 'brass') {
        cafeAudio.playMaterialTouch('silver');
      } else if (profile.audioKind === 'paper') {
        cafeAudio.playPaperRustle();
      } else if (profile.audioKind === 'glass') {
        cafeAudio.playMaterialTouch('brass_glass');
      } else {
        cafeAudio.playMaterialTouch('ceramic');
      }
    };

    const triggerApproachVestige = (objectId: string) => {
      if (paused) return;
      cancelAuxTimers();
      setAssistedGlideSpec(null);
      setAssistedGlideProgress(0);
      setAssistedVestigeChooserOpen(false);
      setInspectedVestigeId(null);
      playVestigeMaterialCue(objectId);
      if (onApproachRuptura1Object) {
        onApproachRuptura1Object(objectId);
      } else {
        onSelectRuptura1Object(objectId);
      }
    };

    const triggerAssistedVestigeGlide = (objectId: string) => {
      if (paused) return;
      setAssistedVestigeChooserOpen(false);
      setR1HintLevel(0);
      setInspectedVestigeId(null);
      const profile = resolveRuptura1VestigeProfile(objectId);
      if (objectId === 'silencio' || profile.mode === 'surface_observe' || world.reducedMotion) {
        triggerApproachVestige(objectId);
        return;
      }
      const grounding = RUPTURA1_STONE_GROUNDING[objectId] ?? { x: 50, y: 80 };
      const currentFrom = vestigePositions[objectId] ?? { x: grounding.x, y: grounding.y };
      playVestigeMaterialCue(objectId);
      setAssistedGlideProgress(0);
      setAssistedGlideSpec({
        objectId,
        from: currentFrom,
        to: profile.approachTarget,
        durationMs: 480,
      });
    };

    const r1HintTarget = r1HintLevel >= 1 ? r1ProgressiveHint?.level1Target ?? null : null;

    // Normalize screen-space cloth pointer deltas into 1600×900 cover-stage units (Item 26)
    const clothStageRatio = coverFrame ? Math.max(0.25, coverFrame.width / 1600) : 1;

    const handleClothMove = (e: React.PointerEvent<HTMLElement>) => {
      if (paused || clothPeeling || !clothDrag || e.pointerId !== clothDrag.pointerId) return;
      const dxStage = (e.clientX - clothDrag.startX) / clothStageRatio;
      const dyStage = (e.clientY - clothDrag.startY) / clothStageRatio;
      setClothDrag((prev) =>
        prev
          ? {
              ...prev,
              dx: Math.max(-44, Math.min(280, dxStage)),
              dy: Math.max(-24, Math.min(280, dyStage)),
            }
          : null
      );
    };

    const finishClothDrag = (e: React.PointerEvent<HTMLElement>, cancelled = false) => {
      if (!clothDrag || e.pointerId !== clothDrag.pointerId) return;
      const cur = clothDrag;
      setClothDrag(null);
      if (cancelled || paused || clothPeeling) return;
      const pullDistance = Math.hypot(cur.dx, cur.dy);
      if (pullDistance >= 54 || cur.dy >= 42 || cur.dx >= 52) {
        const reachedRatio = Math.min(0.96, pullDistance / 145);
        triggerClothUncover(reachedRatio, { x: cur.grabStageX, y: cur.grabStageY });
      }
    };

    const handleVestigeMove = (e: React.PointerEvent<HTMLElement>) => {
      if (paused || !vestigeDrag || e.pointerId !== vestigeDrag.pointerId || !stageRef.current) return;
      const profile = resolveRuptura1VestigeProfile(vestigeDrag.objectId);
      // Grounded stone marks (sal, gota_cafe) NEVER lift or float off the stone surface (Item 28)
      if (profile.mode === 'surface_observe') return;
      const pos = clientToCoverPercent(
        e.clientX,
        e.clientY,
        stageRef.current.getBoundingClientRect(),
        16 / 9
      );
      setVestigeDrag((prev) => {
        if (!prev) return null;
        const moved = prev.moved || Math.hypot(pos.x - prev.startX, pos.y - prev.startY) > 1.6;
        const nextPos = resolveVestigeDragPosition(
          prev.objectId,
          pos,
          { dx: prev.offsetX, dy: prev.offsetY },
          { x: prev.originX, y: prev.originY }
        );
        if (profile.mode === 'floor_slide' && moved) {
          const now = experienceClock.nowMs();
          if (now - lastChairSlideAudioMsRef.current > 420 && Math.hypot(nextPos.x - prev.x, nextPos.y - prev.y) > 0.6) {
            lastChairSlideAudioMsRef.current = now;
            cafeAudio.playWoodCreak();
          }
        }
        return { ...prev, x: nextPos.x, y: nextPos.y, moved };
      });
    };

    const finishVestigeDrag = (e: React.PointerEvent<HTMLElement>, cancelled = false) => {
      if (!vestigeDrag || e.pointerId !== vestigeDrag.pointerId) return;
      const cur = vestigeDrag;
      setVestigeDrag(null);
      if (cancelled || paused) return;

      const profile = resolveRuptura1VestigeProfile(cur.objectId);
      if (profile.mode === 'surface_observe') {
        playVestigeMaterialCue(cur.objectId);
        // Touching/leaning toward grounded salt or dried coffee stain inspects first, or manifests when tapped again / assisted
        if (assistedVestigeChooserOpen || inspectedVestigeId === cur.objectId) {
          triggerApproachVestige(cur.objectId);
        } else {
          setInspectedVestigeId(cur.objectId);
        }
        return;
      }

      if (cur.moved) {
        // Persist the vestige's new stone/chamber position so re-grabbing starts smoothly from where it rests (Item 27)
        setVestigePositions((prev) => ({
          ...prev,
          [cur.objectId]: { x: cur.x, y: cur.y },
        }));
        if (isVestigeInMirrorObservationZone(cur.objectId, { x: cur.x, y: cur.y })) {
          triggerApproachVestige(cur.objectId);
        } else {
          playVestigeMaterialCue(cur.objectId);
        }
      } else if (assistedVestigeChooserOpen) {
        triggerAssistedVestigeGlide(cur.objectId);
      } else {
        playVestigeMaterialCue(cur.objectId);
        setInspectedVestigeId((prev) => (prev === cur.objectId ? null : cur.objectId));
      }
    };

    const clothTimeline = evaluateRuptura1ClothTimeline(
      clothPeelElapsedMs,
      world.reducedMotion,
      clothPeelStartRatio
    );
    const rawClothPullRatio = clothPeeling
      ? clothTimeline.pullRatio
      : clothDrag
        ? Math.min(0.96, Math.hypot(clothDrag.dx, clothDrag.dy) / 145)
        : 0;
    const clothState = resolveRuptura1ClothState(rawClothPullRatio, mirrorUncovered);

    // V43 Part VI (Item 28): Single authoritative lantern state shared identically by the painted lantern sprite and its flame illumination
    const lanternGrounding = RUPTURA1_STONE_GROUNDING.lamparina ?? {
      x: 75.5,
      y: 73.8,
      plane: 'right_ledge' as const,
      depthScale: 0.96,
      restRotateDeg: 1.5,
      shadowWidthPx: 42,
    };
    const lanternProfile = resolveRuptura1VestigeProfile('lamparina');
    const lanternApproached =
      chosenReflection?.id === 'lamparina' &&
      (ruptura1Stage === 'object_approached' || ruptura1Stage === 'manifested');
    const lanternPersistedPos = vestigePositions.lamparina ?? null;
    const resolvedLantern = resolveRuptura1LanternState({
      basePos: { x: lanternGrounding.x, y: lanternGrounding.y },
      depthScale: lanternGrounding.depthScale,
      dragScale: lanternProfile.dragScale,
      restRotateDeg: lanternGrounding.restRotateDeg,
      approachTarget: lanternProfile.approachTarget,
      mirrorUncovered,
      isDragging: canChooseVestige && vestigeDrag?.objectId === 'lamparina',
      dragPos: vestigeDrag?.objectId === 'lamparina' ? { x: vestigeDrag.x, y: vestigeDrag.y } : null,
      persistedPos: lanternPersistedPos,
      persistedInMirrorZone: lanternPersistedPos
        ? isVestigeInMirrorObservationZone('lamparina', lanternPersistedPos)
        : false,
      isApproachedToMirror: lanternApproached,
      assistedGlide:
        assistedGlideSpec?.objectId === 'lamparina'
          ? {
              from: assistedGlideSpec.from,
              to: assistedGlideSpec.to,
              progress: assistedGlideProgress,
            }
          : null,
      isInMirrorObservationZone: (pos) => isVestigeInMirrorObservationZone('lamparina', pos),
    });
    const isLanternActivelyIlluminating = resolvedLantern.isActivelyIlluminating;
    const mirrorIsResting = ruptura1Stage === 'sealed' || ruptura1Stage === 'concluded';

    const activeManifestTimeline = chosenReflection
      ? evaluateRuptura1ManifestTimeline(
          chosenReflection.id,
          ruptura1Stage === 'object_approached'
            ? manifestElapsedMs
            : (activeManifestRhythm?.confirmMs ?? 2400),
          world.reducedMotion || ruptura1Stage !== 'object_approached'
        )
      : null;

    return (
      <section
        ref={stageRef}
        aria-label="Ruptura I — O Espelho do Porão"
        data-testid="ruptura1-chamber"
        data-ruptura1-stage={ruptura1Stage}
        data-stage-paused={paused ? 'true' : undefined}
        onPointerMove={(e) => {
          handleClothMove(e);
          handleVestigeMove(e);
        }}
        onPointerUp={(e) => {
          finishClothDrag(e, false);
          finishVestigeDrag(e, false);
        }}
        onPointerCancel={(e) => {
          finishClothDrag(e, true);
          finishVestigeDrag(e, true);
        }}
        className="relative h-full w-full overflow-hidden bg-[#080605] select-none"
      >
        {/* Cover-locked 16:9 Painted Cellar Mirror Stage */}
        <div
          className="absolute"
          style={
            coverFrame
              ? {
                  left: `${coverFrame.left}px`,
                  top: `${coverFrame.top}px`,
                  width: `${coverFrame.width}px`,
                  height: `${coverFrame.height}px`,
                }
              : { inset: 0 }
          }
        >
          {/* Full painted chamber with the antique wooden mirror and flickering candle */}
          <img
            src={ASSETS.espelhoPoraoR1}
            alt="Câmara de pedra do porão com espelho antigo escurecido e vela acesa"
            referrerPolicy="no-referrer"
            className="pointer-events-none h-full w-full object-fill"
            draggable={false}
          />

          {/* Soft edge vignette ONLY on far perimeter — never clouds the painted mirror glass */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 56% 64% at 52% 48%, transparent 38%, rgba(6, 5, 4, 0.52) 82%, rgba(4, 3, 3, 0.78) 100%)',
            }}
          />

          {/* V43 Part VI (Item 29): Fixed painted candle glow on the left stone ledge — belongs strictly to the chamber's own candle, never gated on the movable lantern */}
          <div
            aria-hidden="true"
            data-testid="ruptura1-chamber-candle-glow"
            data-light-source="chamber_candle"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 28.2% 58%, rgba(242, 184, 88, 0.16) 0%, rgba(212, 134, 48, 0.05) 26%, transparent 50%)',
            }}
          />

          {/* V43 Part VI (Items 28–29): Dynamic movable lantern flame illumination anchored strictly to resolvedLantern.flameOriginPct */}
          {mirrorUncovered && (
            <div
              aria-hidden="true"
              data-testid="ruptura1-lantern-live-glow"
              data-light-source="lantern_flame"
              data-lantern-active={isLanternActivelyIlluminating ? 'true' : 'false'}
              data-lantern-motion={resolvedLantern.motionState}
              data-lantern-x={resolvedLantern.lanternCenterPct.x.toFixed(2)}
              data-lantern-y={resolvedLantern.lanternCenterPct.y.toFixed(2)}
              data-flame-x={resolvedLantern.flameOriginPct.x.toFixed(2)}
              data-flame-y={resolvedLantern.flameOriginPct.y.toFixed(2)}
              className="pointer-events-none absolute inset-0 z-[15]"
              style={{
                opacity: isLanternActivelyIlluminating ? 1 : 0.44,
                transition:
                  resolvedLantern.motionState === 'dragging' ||
                  resolvedLantern.motionState === 'assisted_glide'
                    ? 'none'
                    : 'opacity 300ms ease',
                background: isLanternActivelyIlluminating
                  ? `radial-gradient(ellipse 30% 42% at ${resolvedLantern.flameOriginPct.x.toFixed(2)}% ${resolvedLantern.flameOriginPct.y.toFixed(2)}%, rgba(248, 200, 114, 0.30) 0%, rgba(218, 146, 56, 0.12) 42%, rgba(8, 6, 5, 0.24) 76%, transparent 100%)`
                  : `radial-gradient(circle at ${resolvedLantern.flameOriginPct.x.toFixed(2)}% ${resolvedLantern.flameOriginPct.y.toFixed(2)}%, rgba(232, 174, 84, 0.16) 0%, rgba(196, 126, 44, 0.05) 20%, transparent 38%)`,
              }}
            />
          )}

          {/* Part IX — Item 35: Gentle chamber dimming veil after recognition & seal as mirror rests before O Exílio */}
          {mirrorIsResting && (
            <div
              aria-hidden="true"
              data-testid="ruptura1-chamber-repose-veil"
              className="pointer-events-none absolute inset-0 z-[19] transition-opacity duration-700"
              style={{
                background:
                  'radial-gradient(ellipse 56% 64% at 52% 48%, rgba(10, 8, 6, 0.14) 0%, rgba(6, 5, 4, 0.56) 72%, rgba(4, 3, 3, 0.80) 100%)',
              }}
            />
          )}

          {/* Interactive Painted Mirror Glass Surface (exact inner glass of espelho_porao_r1.webp) */}
          <div
            data-testid="ruptura1-mirror-glass"
            data-stage={ruptura1Stage}
            data-mirror-resting={mirrorIsResting ? 'true' : 'false'}
            data-drop-active={isHoveringMirror ? 'true' : 'false'}
            style={{
              left: '40.0%',
              top: '16.5%',
              width: '23.8%',
              height: '61.0%',
            }}
            className="pointer-events-none absolute overflow-hidden rounded-[2px] transition-all duration-700"
          >
            {/* Subtle warm highlight when a vestige is held directly in front of the glass or Level 1 hint requested */}
            <div
              className="absolute inset-0 transition-opacity duration-300"
              style={{
                opacity: isHoveringMirror || r1HintTarget === 'mirror_glass_r1' ? 1 : 0,
                boxShadow: isHoveringMirror
                  ? 'inset 0 0 36px rgba(226, 178, 98, 0.42)'
                  : 'inset 0 0 26px rgba(226, 178, 98, 0.28)',
                border: isHoveringMirror
                  ? '1px solid rgba(232, 192, 122, 0.48)'
                  : '1px solid rgba(232, 192, 122, 0.34)',
              }}
            />

            {/* Bespoke continuous multi-moment visual reflection inside the painted glass (Item 1 & Item 23 lockstep pause) */}
            {mirrorUncovered && chosenReflection && activeManifestTimeline && (
              <div
                data-testid="ruptura1-mirror-outer-envelope"
                data-paused-lockstep={paused ? 'true' : 'false'}
                className="relative h-full w-full"
                style={{
                  transition:
                    paused || ruptura1Stage === 'object_approached' || world.reducedMotion
                      ? 'none'
                      : 'opacity 520ms ease, filter 520ms ease',
                  opacity:
                    ruptura1Stage === 'object_approached'
                      ? (0.72 + activeManifestTimeline.progress * 0.28).toFixed(3)
                      : mirrorIsResting
                        ? '0.72'
                        : '1',
                  filter:
                    ruptura1Stage === 'object_approached' && activeManifestTimeline.progress < 0.22
                      ? `blur(${((1 - activeManifestTimeline.progress / 0.22) * 1.1).toFixed(2)}px)`
                      : mirrorIsResting
                        ? 'saturate(0.84) brightness(0.84)'
                        : 'none',
                }}
              >
                <Ruptura1MirrorMemory
                  objectId={chosenReflection.id}
                  sealed={mirrorIsResting}
                  moment={
                    ruptura1Stage === 'object_approached'
                      ? activeManifestTimeline.moment
                      : 2
                  }
                  progress={
                    ruptura1Stage === 'object_approached'
                      ? activeManifestTimeline.progress
                      : 1
                  }
                  moment0To1={
                    ruptura1Stage === 'object_approached'
                      ? activeManifestTimeline.moment0To1
                      : 1
                  }
                  moment1To2={
                    ruptura1Stage === 'object_approached'
                      ? activeManifestTimeline.moment1To2
                      : 1
                  }
                  transitionMs={
                    world.reducedMotion ? 0 : (activeManifestRhythm?.transitionMs ?? 700)
                  }
                  paused={paused}
                />
                {/* Serene dark resting sheen over the glass once recognition & seal settle (Items 33 & 35) */}
                {mirrorIsResting && (
                  <div
                    aria-hidden="true"
                    data-testid="ruptura1-mirror-rest-veil"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'radial-gradient(ellipse 68% 72% at 50% 48%, rgba(18, 14, 10, 0.14) 0%, rgba(10, 8, 6, 0.44) 76%, rgba(6, 5, 4, 0.68) 100%)',
                    }}
                  />
                )}
              </div>
            )}

            {/* Live warm lantern sheen inside the glass when lantern is directed near the mirror before/during observation */}
            {mirrorUncovered && isLanternActivelyIlluminating && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-200"
                style={{
                  background: `radial-gradient(ellipse 84% 72% at ${Math.max(8, Math.min(92, ((resolvedLantern.flameOriginPct.x - 40.0) / 23.8) * 100)).toFixed(1)}% ${Math.max(8, Math.min(92, ((resolvedLantern.flameOriginPct.y - 16.5) / 61.0) * 100)).toFixed(1)}%, rgba(248, 206, 126, 0.26) 0%, rgba(212, 146, 62, 0.08) 54%, transparent 100%)`,
                }}
              />
            )}

            {/* Quiet waiting shimmer once uncovered before choosing a vestige */}
            {mirrorUncovered && !chosenReflection && (
              <div className="flex h-full w-full items-center justify-center p-4 text-center">
                <span className="font-display italic text-xs sm:text-sm text-[#e0cca8]/55">
                  {isHoveringMirror
                    ? vestigeDrag?.objectId === 'cadeira_vazia'
                      ? 'Repousar diante do espelho'
                      : vestigeDrag?.objectId === 'lamparina'
                        ? 'Iluminar o vidro'
                        : 'Solte diante do vidro'
                    : ''}
                </span>
              </div>
            )}
          </div>

          {/* Architectural Arrival Transition Veil — stepping past the damp cellar stairs into the mirror chamber (Item 20) */}
          {chamberArrivalVeil && (
            <button
              type="button"
              data-testid="ruptura1-chamber-arrival"
              onClick={() => setChamberArrivalVeil(false)}
              aria-label="Chegada à câmara do espelho no porão"
              className="pointer-events-auto absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#070504]/86 px-6 text-center transition-opacity duration-700 cursor-pointer"
            >
              <p className="text-[10px] uppercase tracking-[0.26em] text-[#bfa98a]/85">
                Além da escadaria de pedra
              </p>
              <p className="mt-2 font-display italic text-lg sm:text-xl text-[#efe1c8]/95 max-w-md leading-relaxed">
                O ar frio desce mais fundo. No centro da câmara, o espelho antigo aguarda sob o pano escuro.
              </p>
            </button>
          )}

          {/* Progressive Clipped Mirror Glass Reveal Sliver while cloth is being pulled (Item 21) */}
          {ruptura1Stage === 'covered' && clothState.glassRevealFraction > 0.02 && (
            <div
              aria-hidden="true"
              data-testid="ruptura1-cloth-glass-reveal"
              data-reveal-fraction={clothState.glassRevealFraction.toFixed(2)}
              style={{
                left: '40.0%',
                top: '16.5%',
                width: '23.8%',
                height: '61.0%',
                clipPath: `inset(0% 0% ${Math.max(0, 100 - clothState.glassRevealFraction * 100).toFixed(1)}% 0%)`,
                background:
                  'linear-gradient(160deg, rgba(210, 188, 152, 0.16) 0%, rgba(16, 18, 22, 0.34) 55%, rgba(6, 5, 5, 0.22) 100%)',
                boxShadow: 'inset 0 0 24px rgba(214, 178, 122, 0.22)',
              }}
              className="pointer-events-none absolute z-[18] rounded-[2px] transition-[clip-path] duration-200 ease-out"
            />
          )}

          {/* Draggable Heavy Dark Linen Cloth draped directly over the antique mirror — shares exact 1600x900 transformation with the hand (Items 22 & 26) */}
          {(() => {
            const stageRatio = coverFrame ? Math.max(0.25, coverFrame.width / 1600) : 1;
            // clothDrag.dx/dy are already normalized in 1600×900 cover-stage units so manual drag & assisted continuation share identical scale
            const sharedClothTxStage = clothDrag
              ? clothDrag.dx * 0.78
              : clothPeeling
                ? clothState.translateXPx
                : 0;
            const sharedClothTyStage = clothDrag
              ? clothDrag.dy * 0.8
              : clothPeeling
                ? clothState.translateYPx
                : 0;
            const sharedClothRotDeg = clothDrag
              ? clothDrag.dx * 0.042 + clothDrag.dy * 0.018
              : clothState.rotateDeg;
            const sharedClothSkewDeg = clothDrag
              ? Math.max(-9, Math.min(11, clothDrag.dx * 0.045))
              : clothState.pullRatio * 6.5;

            const baseGrabX = clothDrag?.grabStageX ?? clothPeelGrabStage?.x ?? 854;
            const baseGrabY = clothDrag?.grabStageY ?? clothPeelGrabStage?.y ?? 544;
            const liveHandX = Math.round(baseGrabX + sharedClothTxStage);
            const liveHandY = Math.round(baseGrabY + sharedClothTyStage);
            const liveHandRot = Math.max(-16, Math.min(20, Math.round(sharedClothRotDeg * 1.15)));
            if (ruptura1Stage === 'covered' && (clothDrag || clothPeeling)) {
              lastClothHandPosRef.current = { x: liveHandX, y: liveHandY, rotateDeg: liveHandRot };
            }

            const showHandForCloth =
              Boolean(coverFrame) &&
              (ruptura1Stage === 'covered' || Boolean(clothReleaseHandPos));
            const effectiveHandAnchor =
              ruptura1Stage === 'covered'
                ? { x: liveHandX, y: liveHandY, rotateDeg: liveHandRot }
                : (clothReleaseHandPos ?? lastClothHandPosRef.current);

            return (
              <>
                {ruptura1Stage === 'covered' && (
                  <button
                    type="button"
                    data-testid="ruptura1-mirror-cloth"
                    data-cloth-stage={clothState.stage}
                    data-reveal-fraction={clothState.glassRevealFraction.toFixed(2)}
                    aria-label="Pano escuro sobre o espelho do porão — arraste para baixo ou clique para descobrir o vidro"
                    onPointerDown={(e) => {
                      if (paused || clothPeeling) return;
                      setChamberArrivalVeil(false);
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      const pct = stageRef.current
                        ? clientToCoverPercent(
                            e.clientX,
                            e.clientY,
                            stageRef.current.getBoundingClientRect(),
                            16 / 9
                          )
                        : { x: 53.4, y: 60.4 };
                      setClothDrag({
                        pointerId: e.pointerId,
                        startX: e.clientX,
                        startY: e.clientY,
                        grabStageX: Math.max(580, Math.min(1060, Math.round((pct.x / 100) * 1600))),
                        grabStageY: Math.max(140, Math.min(760, Math.round((pct.y / 100) * 900))),
                        dx: 0,
                        dy: 0,
                      });
                    }}
                    onLostPointerCapture={(e) => finishClothDrag(e, true)}
                    onKeyDown={(e) => {
                      if (paused || clothPeeling) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        triggerClothUncover();
                      }
                    }}
                    style={{
                      left: '34.5%',
                      top: '6.0%',
                      width: '34.5%',
                      height: '81.0%',
                      transformOrigin: '20% 10%',
                      transform: `translate(${(sharedClothTxStage * stageRatio).toFixed(1)}px, ${(sharedClothTyStage * stageRatio).toFixed(1)}px) rotate(${sharedClothRotDeg.toFixed(2)}deg) skewX(${sharedClothSkewDeg.toFixed(2)}deg) scaleY(${clothState.scaleY})`,
                      opacity: clothState.stage === 'uncovered' ? 0.32 : 1 - clothState.pullRatio * 0.12,
                      transition:
                        clothDrag || clothPeeling || world.reducedMotion
                          ? 'none'
                          : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease-out',
                    }}
                    className="pointer-events-auto group absolute z-20 cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
                  >
                    {/* Dynamic heavy linen crease & fold shadow along upper edge as the cloth shifts */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-[12%] top-[8%] h-[22%] rounded-sm transition-opacity duration-200"
                      style={{
                        opacity: clothState.foldShadowOpacity,
                        background:
                          'linear-gradient(180deg, rgba(6, 4, 3, 0.74) 0%, rgba(16, 10, 8, 0.24) 60%, transparent 100%)',
                      }}
                    />
                    <img
                      src={ASSETS.espelhoPanoR1}
                      alt="Pano escuro pesado cobrindo o espelho do porão"
                      className={`pointer-events-none h-full w-full object-contain transition-transform duration-300 group-hover:translate-y-1 ${
                        r1HintTarget === 'mirror_cloth_r1'
                          ? 'drop-shadow-[0_0_26px_rgba(226,184,114,0.65)]'
                          : 'drop-shadow-[0_18px_28px_rgba(0,0,0,0.92)]'
                      }`}
                      draggable={false}
                    />
                    {!clothPeeling && clothState.stage === 'full_cover' && (
                      <span className="pointer-events-none absolute bottom-[12%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-sm border border-[#c8964e]/35 bg-[#120d09]/82 px-3 py-1 font-display text-[11px] italic tracking-wide text-[#e8d5b2] opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                        Arrastar o pano escuro
                      </span>
                    )}
                  </button>
                )}

                {/* First-person painted fabric-edge hand (`mao_jogador_direita_tecido.webp`) sharing the exact grab point and withdrawing smoothly after release (Item 22) */}
                {showHandForCloth && coverFrame && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 top-0 h-[900px] w-[1600px] z-[24]"
                    style={{
                      transformOrigin: 'top left',
                      transform: `scale(${(coverFrame.width / 1600).toFixed(4)})`,
                    }}
                  >
                    <PlayerHandsOverlay
                      anchor={{
                        x: effectiveHandAnchor.x,
                        y: effectiveHandAnchor.y,
                        cupWidthPx: 184,
                        objectKind: 'mirror_cloth',
                        contactRegion: 'object_pinch',
                        objectRotateDeg: effectiveHandAnchor.rotateDeg,
                        activeDrag: ruptura1Stage === 'covered' && Boolean(clothDrag || clothPeeling),
                      }}
                      sustainedGesture={
                        ruptura1Stage === 'covered' && (clothDrag || clothPeeling)
                          ? 'pinch_hold'
                          : 'idle'
                      }
                      hidden={false}
                      resetKey="ruptura1-cloth-gesture"
                      reducedMotion={world.reducedMotion}
                      testId="player-hands-overlay-ruptura1"
                    />
                  </div>
                )}
              </>
            );
          })()}

          {/* Removed heavy dark cloth resting draped & folded beside the lower-right mirror frame after uncovering (NEVER vanishes, Item 21) */}
          {mirrorUncovered && (
            <div
              data-testid="ruptura1-draped-cloth"
              data-cloth-stage="uncovered"
              aria-hidden="true"
              style={{
                left: '62.2%',
                top: '64.5%',
                width: '12.5%',
                height: '18.5%',
                transform: 'rotate(24deg) scaleY(0.68)',
              }}
              className="pointer-events-none absolute z-[17] opacity-86 transition-opacity duration-500"
            >
              <span className="absolute -bottom-1 left-1/2 h-3 w-[90%] -translate-x-1/2 rounded-full bg-black/82 blur-[5px]" />
              <img
                src={ASSETS.espelhoPanoR1}
                alt=""
                className="h-full w-full object-contain brightness-[0.68] contrast-[1.08] drop-shadow-[0_10px_18px_rgba(0,0,0,0.94)]"
                draggable={false}
              />
            </div>
          )}

          {/* Physical Portal I Vestiges resting materially on the damp stone ledges & floor (Items 27–30: coherent re-grab, floor-sliding chair, live lantern, grounded stone marks) */}
          {mirrorUncovered &&
            physicalVestiges.map((item) => {
              const grounding = RUPTURA1_STONE_GROUNDING[item.id] ?? {
                x: 50,
                y: 80,
                plane: 'left_floor' as const,
                depthScale: 1,
                restRotateDeg: 0,
                shadowWidthPx: 44,
              };
              const profile = resolveRuptura1VestigeProfile(item.id);
              const basePos = { x: grounding.x, y: grounding.y };
              const isDraggingThis = canChooseVestige && vestigeDrag?.objectId === item.id;
              const isSelected = chosenReflection?.id === item.id;
              const isInspected = inspectedVestigeId === item.id && ruptura1Stage === 'uncovered';
              const isAssistedGliding = assistedGlideSpec?.objectId === item.id;
              const isApproachedToMirror =
                isAssistedGliding ||
                (isSelected &&
                  (ruptura1Stage === 'object_approached' || ruptura1Stage === 'manifested'));
              const persistedPos = vestigePositions[item.id];
              const isFloorSlide = profile.mode === 'floor_slide';
              const isSurfaceObserve = profile.mode === 'surface_observe';
              const glideEased =
                assistedGlideProgress < 0.5
                  ? 2 * assistedGlideProgress * assistedGlideProgress
                  : 1 - Math.pow(-2 * assistedGlideProgress + 2, 2) / 2;

              const renderPos =
                item.id === 'lamparina'
                  ? resolvedLantern.lanternCenterPct
                  : isDraggingThis
                    ? { x: vestigeDrag.x, y: vestigeDrag.y }
                    : isAssistedGliding && assistedGlideSpec
                      ? {
                          x:
                            assistedGlideSpec.from.x +
                            (assistedGlideSpec.to.x - assistedGlideSpec.from.x) * glideEased,
                          y:
                            assistedGlideSpec.from.y +
                            (assistedGlideSpec.to.y - assistedGlideSpec.from.y) * glideEased,
                        }
                      : profile.mode === 'surface_observe'
                        ? basePos
                        : isApproachedToMirror
                          ? persistedPos && isVestigeInMirrorObservationZone(item.id, persistedPos)
                            ? persistedPos
                            : profile.approachTarget
                          : persistedPos ?? basePos;

              const effectiveScale =
                item.id === 'lamparina'
                  ? resolvedLantern.effectiveScale
                  : isDraggingThis
                    ? isFloorSlide
                      ? grounding.depthScale
                      : grounding.depthScale * profile.dragScale
                    : isApproachedToMirror && !isFloorSlide && !isSurfaceObserve
                      ? grounding.depthScale * 1.05
                      : isSelected || isInspected
                        ? grounding.depthScale * 1.04
                        : grounding.depthScale;

              const effectiveRotateDeg =
                item.id === 'lamparina'
                  ? resolvedLantern.rotateDeg
                  : isDraggingThis || isApproachedToMirror
                    ? 0
                    : grounding.restRotateDeg;

              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`ruptura1-obj-${item.id}`}
                  data-interactive={canChooseVestige ? 'true' : 'false'}
                  data-manipulation-mode={profile.mode}
                  data-inspected={isInspected ? 'true' : 'false'}
                  data-pos-x={renderPos.x.toFixed(2)}
                  data-pos-y={renderPos.y.toFixed(2)}
                  disabled={!canChooseVestige}
                  aria-disabled={!canChooseVestige}
                  aria-label={
                    canChooseVestige
                      ? assistedVestigeChooserOpen
                        ? `${item.label} — toque para observar este vestígio diante do espelho`
                        : `${item.label} — ${profile.actionVerb}`
                      : `${item.label} — vestígio pousado sobre a pedra`
                  }
                  onPointerDown={(e) => {
                    if (paused || !canChooseVestige) return;
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const pos = stageRef.current
                      ? clientToCoverPercent(
                          e.clientX,
                          e.clientY,
                          stageRef.current.getBoundingClientRect(),
                          16 / 9
                        )
                      : null;
                    // Part VIII — Item 27: ALWAYS anchor drag to the vestige's CURRENT rendered position (never basePos) so re-grabbing has zero jump
                    const currentPos = { x: renderPos.x, y: renderPos.y };
                    const ptr = pos ?? currentPos;
                    const off = computeGrabOffset(currentPos, ptr);
                    setVestigeDrag({
                      objectId: item.id,
                      pointerId: e.pointerId,
                      startX: ptr.x,
                      startY: ptr.y,
                      originX: currentPos.x,
                      originY: currentPos.y,
                      offsetX: off.dx,
                      offsetY: off.dy,
                      x: currentPos.x,
                      y: currentPos.y,
                      moved: false,
                    });
                  }}
                  onLostPointerCapture={(e) => {
                    if (canChooseVestige) finishVestigeDrag(e, true);
                  }}
                  onKeyDown={(e) => {
                    if (paused || !canChooseVestige) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (assistedVestigeChooserOpen) {
                        triggerAssistedVestigeGlide(item.id);
                      } else {
                        triggerApproachVestige(item.id);
                      }
                    }
                  }}
                  style={{
                    left: `${renderPos.x}%`,
                    top: `${renderPos.y}%`,
                    transform: `translate(-50%, -50%) rotate(${effectiveRotateDeg}deg) scale(${effectiveScale.toFixed(3)})`,
                    zIndex: isDraggingThis ? 45 : isApproachedToMirror ? 26 : 22,
                  }}
                  className={`group absolute flex flex-col items-center bg-transparent border-0 p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/75 ${
                    canChooseVestige
                      ? isSurfaceObserve
                        ? 'pointer-events-auto cursor-pointer'
                        : isFloorSlide
                          ? 'pointer-events-auto cursor-ew-resize active:cursor-grabbing'
                          : 'pointer-events-auto cursor-grab active:cursor-grabbing'
                      : 'pointer-events-none cursor-default'
                  } ${
                    isDraggingThis || isAssistedGliding
                      ? ''
                      : 'transition-[left,top,transform,opacity] duration-500 ease-out'
                  } ${
                    !canChooseVestige && !isSelected ? 'opacity-78' : 'opacity-100'
                  }`}
                >
                  {/* Grounded contact shadow on damp cellar stone — stays anchored beneath the chair while sliding across the stone floor (Item 29) */}
                  {(!isDraggingThis || isFloorSlide || isSurfaceObserve) && (
                    <span
                      aria-hidden="true"
                      style={{ width: `${grounding.shadowWidthPx}px` }}
                      className="pointer-events-none absolute -bottom-1 h-2.5 rounded-full bg-black/86 blur-[4px]"
                    />
                  )}
                  <span
                    className={`relative flex items-center justify-center transition duration-300 ${
                      isSelected || isInspected
                        ? 'drop-shadow-[0_0_16px_rgba(226,180,104,0.62)]'
                        : assistedVestigeChooserOpen && canChooseVestige
                          ? 'drop-shadow-[0_0_14px_rgba(222,178,104,0.48)]'
                          : canChooseVestige
                            ? isFloorSlide || isSurfaceObserve
                              ? 'group-hover:drop-shadow-[0_0_12px_rgba(226,184,116,0.34)]'
                              : 'group-hover:scale-105 group-hover:drop-shadow-[0_0_12px_rgba(226,184,116,0.34)]'
                            : ''
                    }`}
                  >
                    {renderRuptura1VestigeToken(item.id, 'floor')}
                  </span>
                  {canChooseVestige && (
                    <span
                      className={`pointer-events-none absolute top-full left-1/2 -translate-x-1/2 mt-1 whitespace-nowrap rounded-sm bg-[#0f0b08]/88 px-1.5 py-0.5 text-[10px] tracking-wide text-[#e5d4b7] shadow-md transition-opacity duration-200 ${
                        isInspected || assistedVestigeChooserOpen
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
                      }`}
                    >
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}
        </div>

        {/* Soft top & bottom cinematic contrast scrims (same visual language as Encounters & Prologue — zero side cards) */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-28"
          style={{
            background:
              'linear-gradient(to bottom, rgba(10, 8, 7, 0.82) 0%, rgba(10, 8, 7, 0.34) 55%, rgba(10, 8, 7, 0) 100%)',
          }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[28%]"
          style={{
            background:
              'linear-gradient(to top, rgba(9, 7, 6, 0.96) 0%, rgba(9, 7, 6, 0.78) 54%, rgba(9, 7, 6, 0) 100%)',
          }}
        />

        {/* Minimal cinematic top bar: quiet whisper title left + encounter-style icon controls right */}
        <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-4 px-5 pt-4 sm:px-7 sm:pt-5">
          <div className="pointer-events-auto flex flex-col gap-1.5">
            <div>
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#bfa98a]/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                Ruptura I · Câmara do Porão
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#f3e7d1] leading-tight drop-shadow-[0_2px_14px_rgba(0,0,0,0.92)]">
                O Espelho do Porão
              </h1>
            </div>
            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  if (paused) return;
                  onSelectPerspective('mesa');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-[#e8d9be]/90 hover:text-[#f6e8ce] bg-[#140d09]/72 hover:bg-[#241810]/90 border border-[#c8964e]/25 rounded-sm backdrop-blur-[2px] transition-colors cursor-pointer"
              >
                <Compass className="w-3 h-3 text-[#d49b4b]" />
                Subir à Mesa
              </button>
              <button
                type="button"
                onClick={() => {
                  if (paused) return;
                  onSelectPerspective('sala');
                }}
                className="px-2.5 py-1 text-[11px] text-[#cbb99d]/85 hover:text-[#f3e7d1] bg-[#100b08]/68 hover:bg-[#20150e]/88 border border-[#c8964e]/20 rounded-sm backdrop-blur-[2px] transition-colors cursor-pointer"
              >
                Sala
              </button>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            {onOpenJournal && (
              <button
                type="button"
                onClick={onOpenJournal}
                aria-label="Abrir Caderno do Porão (J)"
                title="Caderno (J)"
                className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 border border-[#B17D43]/24 rounded-sm transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
              </button>
            )}
            {onToggleMute && (
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Ativar som (M)' : 'Silenciar som (M)'}
                title={muted ? 'Ativar som (M)' : 'Silenciar (M)'}
                className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 border border-[#B17D43]/24 rounded-sm transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}
            {onOpenPause && (
              <button
                type="button"
                data-testid="open-pause-btn"
                onClick={onOpenPause}
                aria-label="Pausa e configurações (Esc)"
                title="Pausa (Esc)"
                className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/74 hover:bg-[#15171D]/92 border border-[#B17D43]/24 rounded-sm transition-colors cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Bottom centered cinematic literary band (replaces heavy side panels; keeps mirror & floor vestiges clear) */}
        <section
          aria-label="Ritual do Espelho do Porão"
          className="pointer-events-auto absolute bottom-3 left-1/2 z-30 w-[min(94vw,42rem)] -translate-x-1/2 rounded-sm border border-[#c8964e]/22 bg-[#100b08]/82 px-5 py-3.5 text-center backdrop-blur-[4px] shadow-[0_18px_46px_rgba(0,0,0,0.84)]"
        >
          {ruptura1Stage === 'covered' && (
            <div className="space-y-2.5">
              <p className="text-xs sm:text-sm leading-relaxed text-[#dfd0b8]">
                {clothPeeling
                  ? 'O pano escuro desliza devagar pela moldura antiga.'
                  : 'O Bode não serve café nesta câmara. Encostado à pedra, o espelho escurecido aguarda sob um pano escuro pesado.'}
              </p>
              {!clothPeeling && (
                <div className="flex items-center justify-center">
                  <button
                    type="button"
                    data-testid="ruptura1-uncover-btn"
                    onClick={() => triggerClothUncover()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#140c07] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Puxar o pano escuro
                  </button>
                </div>
              )}
            </div>
          )}

          {ruptura1Stage === 'uncovered' && postUncoverBeat && (
            <div className="py-1.5">
              <p className="font-display italic text-sm sm:text-base text-[#dfd0b8]/90">
                O vidro escurecido permanece imóvel na pedra fria.
              </p>
            </div>
          )}

          {ruptura1Stage === 'uncovered' && !postUncoverBeat && (
            <div className="space-y-2.5">
              <p className="font-display italic text-base sm:text-lg text-[#f3e4c6] leading-snug">
                “— Escolha o que ainda olha de volta.”
              </p>
              {inspectedVestige ? (
                <div
                  data-testid="ruptura1-inspected-vestige"
                  className="space-y-2 pt-0.5"
                >
                  <p className="text-xs text-[#e5d2b2] leading-relaxed">
                    <span className="uppercase tracking-[0.16em] text-[10px] text-[#d49b4b] mr-2">
                      {inspectedVestige.label}
                    </span>
                    Pousado sobre a pedra fria, ao alcance da mão.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      data-testid="ruptura1-approach-inspected-btn"
                      onClick={() => triggerApproachVestige(inspectedVestige.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#140c07] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                    >
                      Aproximar do espelho
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectedVestigeId(null)}
                      className="px-3 py-1.5 text-xs text-[#c7b59a] hover:text-[#f0e1c6] bg-[#17110c]/80 border border-[#c8964e]/25 rounded-sm cursor-pointer"
                    >
                      Deixar na pedra
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs leading-relaxed text-[#cbb899]">
                  Arraste até o vidro um dos vestígios pousados sobre a pedra, toque para observar — ou permaneça diante do espelho em silêncio.
                </p>
              )}

              {!inspectedVestige && ruptura1Traces.length > 0 && (
                <div
                  data-testid="ruptura1-recognized-traces"
                  className="flex flex-wrap items-center justify-center gap-1.5"
                >
                  {ruptura1Traces.slice(0, 4).map((tr) => (
                    <span
                      key={tr.id}
                      data-origin={tr.origin}
                      className={`px-2 py-0.5 text-[10px] rounded-sm border ${
                        tr.origin === 'personal'
                          ? 'italic text-[#d8e2c8] bg-[#171813]/80 border-[#9aab76]/30'
                          : 'text-[#e3cfaf] bg-[#18110c]/80 border-[#c8964e]/26'
                      }`}
                    >
                      {tr.label}
                    </span>
                  ))}
                </div>
              )}

              {!inspectedVestige && canChooseVestige && silenceItem && (
                <div className="flex items-center justify-center pt-0.5">
                  <button
                    type="button"
                    data-testid="ruptura1-obj-silencio"
                    onClick={() => triggerApproachVestige('silencio')}
                    className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs italic rounded-sm border transition cursor-pointer bg-[#17110c]/82 hover:bg-[#251a11]/90 border-[#c8964e]/35 text-[#e4cfa6]"
                  >
                    <span className="shrink-0">{renderRuptura1VestigeToken('silencio', 'small')}</span>
                    <span>{silenceItem.label}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Discreet, strictly opt-in 3-level progressive hint strip for Ruptura I */}
          {r1ProgressiveHint &&
            (ruptura1Stage === 'covered' || (ruptura1Stage === 'uncovered' && !postUncoverBeat)) && (
              <div className="mt-2.5 pt-2 border-t border-[#c8964e]/16 flex flex-col items-center gap-1.5">
                {r1HintLevel >= 2 && (
                  <p
                    data-testid="ruptura1-progressive-hint-cue"
                    className="font-serif-editorial italic text-[11.5px] text-[#dfcca9]/90"
                  >
                    {r1ProgressiveHint.level2Cue}
                  </p>
                )}
                {assistedVestigeChooserOpen && ruptura1Stage === 'uncovered' && (
                  <div
                    data-testid="ruptura1-assisted-vestige-chooser"
                    className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5"
                  >
                    {RUPTURA1_OBJECTS.map((obj) => (
                      <button
                        key={obj.id}
                        type="button"
                        data-testid={`ruptura1-assist-pick-${obj.id}`}
                        onClick={() => triggerAssistedVestigeGlide(obj.id)}
                        className="px-2 py-0.5 text-[10.5px] text-[#f1e1c4] bg-[#211710] hover:bg-[#312116] border border-[#c8964e]/34 rounded-sm transition-colors cursor-pointer"
                      >
                        {obj.label}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    data-testid="ruptura1-progressive-hint-btn"
                    onClick={() => {
                      setAssistedVestigeChooserOpen(false);
                      setR1HintLevel((prev) => (prev < 3 ? ((prev + 1) as ProgressiveHintLevel) : 0));
                    }}
                    className="text-[10.5px] tracking-wide text-[#bba788] hover:text-[#ebd4a8] underline-offset-4 hover:underline cursor-pointer"
                  >
                    {r1HintLevel === 0
                      ? 'Auxílio discreto'
                      : r1HintLevel === 1
                        ? 'Sinal na cena · ver direção (2/3)'
                        : r1HintLevel === 2
                          ? 'Ver gesto assistido (3/3)'
                          : 'Ocultar auxílio'}
                  </button>
                  {r1HintLevel === 3 && !assistedVestigeChooserOpen && (
                    <button
                      type="button"
                      data-testid="ruptura1-progressive-hint-assist-btn"
                      onClick={() => {
                        if (r1ProgressiveHint.level3ActionId === 'assist_r1_uncover_mirror') {
                          triggerClothUncover();
                          setR1HintLevel(0);
                        } else {
                          // Preserve player choice: let the player select WHICH vestige (or silence) glides to the mirror
                          setAssistedVestigeChooserOpen(true);
                        }
                      }}
                      className="px-2.5 py-1 text-[11px] text-[#f3e4c6] bg-[#241911] hover:bg-[#322217] border border-[#c8964e]/38 rounded-sm cursor-pointer"
                    >
                      {r1ProgressiveHint.level3Label}
                    </button>
                  )}
                  {(r1HintLevel > 0 || assistedVestigeChooserOpen) && (
                    <button
                      type="button"
                      data-testid="progressive-hint-close-btn"
                      onClick={() => {
                        setR1HintLevel(0);
                        setAssistedVestigeChooserOpen(false);
                      }}
                      className="text-[10px] tracking-wide text-[#9e8c72] hover:text-[#ebd4a8] px-1.5 py-0.5 border border-[#c8964e]/22 rounded-sm cursor-pointer"
                    >
                      Fechar
                    </button>
                  )}
                </div>
              </div>
            )}

          {ruptura1Stage === 'object_approached' && (
            <div
              data-testid="ruptura1-approached-stage"
              data-rhythm-cadence={activeManifestRhythm?.cadence ?? 'filtered_veil'}
              className="space-y-2 py-1"
            >
              {chosenReflection && (
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#d49b4b]">
                  {chosenReflection.label}
                </p>
              )}
              <p className="font-display italic text-sm sm:text-base text-[#e6d6bc]">
                {chosenReflection?.id === 'silencio'
                  ? 'O vidro escuro sustenta o silêncio enquanto os fragmentos surgem e cedem devagar.'
                  : 'A superfície escura recebe o vestígio e forma o reflexo no seu próprio ritmo.'}
              </p>
              {activeManifestRhythm?.abbreviatable && (
                <div className="flex items-center justify-center pt-0.5">
                  <button
                    type="button"
                    data-testid="ruptura1-abbreviate-manifest-btn"
                    onClick={() => {
                      if (paused) return;
                      const finalMs = activeManifestRhythm?.confirmMs ?? 2400;
                      setManifestElapsedMs(finalMs);
                      confirmManifestOnce();
                    }}
                    className="px-2.5 py-1 text-[10.5px] tracking-wide text-[#cbb898] hover:text-[#f5e7cf] bg-[#18110c]/85 hover:bg-[#261a12] border border-[#c8964e]/25 rounded-sm cursor-pointer"
                  >
                    Assentar reflexo agora
                  </button>
                </div>
              )}
            </div>
          )}

          {ruptura1Stage === 'manifested' && (
            <div data-testid="ruptura1-manifested-stage" className="space-y-2.5">
              {chosenReflection && (
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-[#d49b4b]">
                    {chosenReflection.label}
                  </p>
                  <p className="text-xs sm:text-[13px] text-[#efe2cb] leading-relaxed">
                    {chosenReflection.reflection}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                <button
                  type="button"
                  data-testid="ruptura1-seal-btn"
                  onClick={() => {
                    if (paused) return;
                    cafeAudio.playManifestationChime();
                    onSealRuptura1?.();
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#140c07] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Reconhecer “eu vi”
                </button>
                <button
                  type="button"
                  data-testid="ruptura1-change-object-btn"
                  onClick={() => {
                    if (paused) return;
                    cafeAudio.playMaterialTouch('ceramic');
                    onClearRuptura1Object?.();
                  }}
                  className="px-3.5 py-2 text-xs text-[#d9c7a8] bg-[#1a120c]/85 hover:bg-[#281b12] border border-[#c8964e]/28 rounded-sm cursor-pointer"
                >
                  Aproximar outro vestígio
                </button>
                {silenceItem && chosenReflection?.id !== 'silencio' && (
                  <button
                    type="button"
                    data-testid="ruptura1-obj-silencio"
                    onClick={() => triggerApproachVestige('silencio')}
                    className="px-3 py-2 text-xs italic text-[#e4cfa6] bg-[#17110c]/82 hover:bg-[#251a11]/90 border border-[#c8964e]/30 rounded-sm cursor-pointer"
                  >
                    {silenceItem.label}
                  </button>
                )}
              </div>
            </div>
          )}

          {ruptura1Stage === 'sealed' && (
            <div data-testid="ruptura1-sealed-stage" className="space-y-3 py-0.5">
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#d49b4b]">
                O espelho repousa · Selo da Ruptura I
              </p>
              <blockquote
                data-testid="ruptura1-canonical-seal"
                className="font-display italic text-base sm:text-lg text-[#f6e8ce] leading-relaxed"
              >
                “{RUPTURA1_SEAL}”
              </blockquote>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-0.5">
                {!isSandbox && onOpenDesvelamento1 && (
                  <button
                    type="button"
                    data-testid="ruptura1-open-desvelamento-1"
                    onClick={() => {
                      if (paused) return;
                      cafeAudio.playPaperRustle();
                      onConcludeRuptura1?.();
                      onOpenDesvelamento1();
                    }}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-medium text-[#140c07] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Ler O Exílio agora
                  </button>
                )}
                <button
                  type="button"
                  data-testid="ruptura1-conclude-btn"
                  onClick={() => {
                    if (paused) return;
                    cafeAudio.playManifestationChime();
                    const decision = resolveRuptura1LingerOnConclude({
                      isSandbox,
                      hasDesvelamentoHandler: Boolean(onOpenDesvelamento1),
                    });
                    if (decision.enterLingeringImmediately) {
                      pendingLingerAfterConcludeRef.current = true;
                      setLingeringInChamber(true);
                    }
                    onConcludeRuptura1?.();
                  }}
                  className={
                    !isSandbox && onOpenDesvelamento1
                      ? 'inline-flex items-center justify-center gap-2 px-4 py-2 text-xs text-[#e5d4b6] bg-[#1a120c]/88 hover:bg-[#271b12] border border-[#c8964e]/32 rounded-sm cursor-pointer'
                      : 'inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-medium text-[#140c07] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer'
                  }
                >
                  <Eye className="w-3.5 h-3.5" />
                  {!isSandbox && onOpenDesvelamento1 ? 'Permanecer na câmara' : 'Concluir a Ruptura I'}
                </button>
              </div>
            </div>
          )}

          {ruptura1Stage === 'concluded' && lingeringInChamber && (
            <div
              data-testid="ruptura1-chamber-lingering"
              className="flex flex-wrap items-center justify-between gap-2.5"
            >
              <p className="font-display italic text-xs sm:text-sm text-[#e0d0b4]/90">
                O espelho repousa em silêncio na pedra fria.
              </p>
              <div className="flex items-center gap-2">
                {!isSandbox &&
                  isAnatomiaUnveilingUnlocked(world, 'nigredo_1_exilio') &&
                  onOpenDesvelamento1 && (
                    <button
                      type="button"
                      data-testid="ruptura1-open-desvelamento-1"
                      onClick={() => {
                        if (paused) return;
                        cafeAudio.playPaperRustle();
                        onOpenDesvelamento1();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Ler O Exílio
                    </button>
                  )}
                <button
                  type="button"
                  data-testid="ruptura1-show-resolution-btn"
                  onClick={() => {
                    if (paused) return;
                    setLingeringInChamber(false);
                  }}
                  className="px-3 py-1.5 text-xs text-[#d7c6ab] bg-[#17100b]/88 hover:bg-[#241911] border border-[#c8964e]/28 rounded-sm cursor-pointer"
                >
                  Ver selo
                </button>
              </div>
            </div>
          )}

          {ruptura1Stage === 'concluded' && !lingeringInChamber && (
            <div
              data-testid="ruptura1-resolution"
              data-no-vestige-evaluation="true"
              className="space-y-2.5"
            >
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#bfa98a]">
                O espelho repousa · Selo da Ruptura I
              </p>

              <blockquote
                data-testid="ruptura1-canonical-seal"
                className="font-display italic text-sm sm:text-base text-[#f6e8ce] leading-relaxed"
              >
                “{RUPTURA1_SEAL}”
              </blockquote>

              {!isSandbox &&
                ruptura1Concluded &&
                isAnatomiaUnveilingUnlocked(world, 'nigredo_1_exilio') && (
                  <p className="text-[11px] italic text-[#cbb794]">
                    Desvelamento I — O Exílio está aberto para leitura agora ou quando quiser voltar a ele no Caderno.
                  </p>
                )}

              <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                {!isSandbox &&
                  ruptura1Concluded &&
                  isAnatomiaUnveilingUnlocked(world, 'nigredo_1_exilio') &&
                  onOpenDesvelamento1 && (
                    <button
                      type="button"
                      data-testid="ruptura1-open-desvelamento-1"
                      onClick={() => {
                        if (paused) return;
                        cafeAudio.playPaperRustle();
                        onOpenDesvelamento1();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Ler Desvelamento I — O Exílio
                    </button>
                  )}

                <button
                  type="button"
                  data-testid="ruptura1-linger-chamber-btn"
                  onClick={() => {
                    if (paused) return;
                    cafeAudio.playUiTick();
                    setLingeringInChamber(true);
                  }}
                  className="px-3.5 py-2 text-xs text-[#e5d5ba] bg-[#1a120c]/88 hover:bg-[#271b12] border border-[#c8964e]/32 rounded-sm cursor-pointer"
                >
                  Permanecer na câmara
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (paused) return;
                    cafeAudio.playManifestationChime();
                    onRegisterCellarMirror();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs text-[#f1e4cc] bg-[#1e150e]/90 hover:bg-[#2c1e14] border border-[#c8964e]/36 rounded-sm cursor-pointer"
                >
                  <Feather className="w-3.5 h-3.5 text-[#d49b4b]" />
                  {alreadyRegistered ? 'Registrado no Caderno' : 'Registrar no Caderno'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (paused) return;
                    onSelectPerspective('sala');
                  }}
                  className="px-3.5 py-2 text-xs text-[#d7c6ab] bg-[#140d09]/85 hover:bg-[#231710] border border-[#c8964e]/25 rounded-sm cursor-pointer"
                >
                  Retornar à Sala
                </button>
              </div>
            </div>
          )}
        </section>
      </section>
    );
  }

  // =========================================================================
  // CELLAR THRESHOLD (Scene 007 OR Pre-Ruptura I Limiar)
  // =========================================================================
  return (
    <section
      aria-label="Limiar — A Porta do Porão"
      data-stage-paused={paused ? 'true' : undefined}
      className="relative h-full w-full overflow-y-auto pt-14 bg-[#0a0807]"
    >
      <img
        src={ASSETS.porao}
        alt="Porta de madeira úmida revelando uma escadaria de pedra à meia-luz rumo ao porão"
        referrerPolicy="no-referrer"
        className="fixed inset-0 h-full w-full object-cover object-center pointer-events-none"
      />
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(10, 7, 5, 0.90) 0%, rgba(10, 7, 5, 0.56) 48%, rgba(8, 10, 14, 0.84) 100%)',
        }}
      />
      {lanternLit && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 61% 34%, rgba(242, 184, 88, 0.24) 0%, rgba(212, 134, 48, 0.08) 34%, transparent 62%)',
          }}
        />
      )}
      {isScene007 && rt.scene007DarkSteamObserved && rt.scene007RustyKeyTaken && !scene007Done && (
        <button
          type="button"
          data-testid="limiar-door-ring-hotspot"
          aria-label="Aproximar-se da argola de ferro da porta do porão"
          onClick={() => {
            if (!rt.scene007DoorApproached) {
              onSceneAction('007', 'approach_cellar_door_007');
            } else {
              onSceneAction('007', 'resolve_cellar_door_007', 'turned_latch');
            }
          }}
          className="fixed left-[55%] top-[49%] -translate-x-1/2 -translate-y-1/2 z-[12] hidden lg:flex h-24 w-24 items-center justify-center rounded-full cursor-pointer transition-opacity duration-300 opacity-75 hover:opacity-100 focus-visible:outline-2"
          style={{
            background:
              'radial-gradient(circle, rgba(216, 181, 121, 0.24) 0%, rgba(160, 118, 68, 0.06) 56%, transparent 78%)',
          }}
        />
      )}

      <div className="relative z-10 min-h-full w-full max-w-6xl mx-auto px-5 sm:px-10 py-6 sm:py-8 flex flex-col justify-between gap-6">
        <div className="max-w-xl">
          <p className="text-xs tracking-[0.2em] text-[#bfa98a]">
            {isScene007 ? 'Xícara 007 · A Porta do Porão' : `${activeEp.codeLabel} · Limiar da Escadaria`}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#f3e7d1] mt-1">
            A Porta do Porão
          </h1>
          <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#d7c8ae]">
            {isScene007
              ? 'A porta úmida aos fundos guarda um som distante de faca sendo afiada. Aqui não se desce ainda — apenas se reconhece que existe entrada.'
              : 'O ar mineral sobe pelos degraus de pedra. Aqui apenas se escuta o limiar; a câmara do espelho pertence ao fechamento do Portal I.'}
          </p>
          {heardVoice && (
            <p className="mt-2.5 text-xs italic text-[#e3bf7c]">
              Fragmentos atrás da porta: “Não. Chega. Eu avisei.” — Está dizendo onde dói.
            </p>
          )}
        </div>

        <div className="my-auto flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          {isScene007 ? (
            <div
              data-testid="scene-007-limiar-panel"
              className="max-w-lg bg-[#140d08]/94 border border-[#c8964e]/40 rounded-sm p-5 space-y-3 shadow-[0_18px_46px_rgba(0,0,0,0.85)]"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl text-[#ebd8b6]">A Porta Úmida dos Fundos</h2>
                <span className="flex items-center gap-1.5 text-xs text-[#d6be96]">
                  <KeyRound className="w-3.5 h-3.5 text-[#d49b4b]" />
                  {rt.scene007RustyKeyTaken ? 'Chave enferrujada em mãos' : 'Chave ainda na Mesa Viva'}
                </span>
              </div>

              <p className="text-xs italic text-[#e0c8a0]">
                “A sombra não arromba a casa quando encontra uma porta.”
              </p>

              {!rt.scene007DarkSteamObserved || !rt.scene007RustyKeyTaken ? (
                <div className="space-y-2.5">
                  <p className="text-sm text-[#d2c3aa] leading-relaxed">
                    Antes de testar a porta, volte à Mesa Viva para levantar a tampa preta do café escuro e apanhar a chave enferrujada ao lado do pires.
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectPerspective('mesa')}
                    className="px-4 py-2 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                  >
                    Voltar à Mesa Viva (Tampa Preta e Chave)
                  </button>
                </div>
              ) : !rt.scene007DoorApproached ? (
                <div className="space-y-2.5">
                  <p className="text-sm text-[#d2c3aa] leading-relaxed">
                    Com a chave enferrujada fria na palma da mão, o ar úmido da madeira alcança seu rosto. Um som baixo de lâmina repete-se ao fundo.
                  </p>
                  <button
                    type="button"
                    data-testid="scene-007-approach-btn"
                    onClick={() => onSceneAction('007', 'approach_cellar_door_007')}
                    className="px-4 py-2 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                  >
                    Aproximar-se e escutar o rangido da porta
                  </button>
                </div>
              ) : !scene007Done ? (
                <div className="space-y-3">
                  <p className="text-sm text-[#e8d9be] leading-relaxed">
                    A madeira range devagar. Você pode experimentar discretamente o trinco — sem descer ainda à escadaria — ou recuar um passo em silêncio.
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      data-testid="scene-007-try-latch-btn"
                      onClick={() => onSceneAction('007', 'resolve_cellar_door_007', 'turned_latch')}
                      className="px-4 py-2 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                    >
                      Experimentar o trinco (sem descer ainda)
                    </button>
                    <button
                      type="button"
                      data-testid="scene-007-step-back-btn"
                      onClick={() => onSceneAction('007', 'resolve_cellar_door_007', 'stepped_back')}
                      className="px-4 py-2 text-xs text-[#efe1c8] bg-[#241710] hover:bg-[#352317] border border-[#c8964e]/40 rounded-sm cursor-pointer"
                    >
                      Recuar em silêncio
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 border-t border-[#c8964e]/25 pt-2.5">
                  <p className="text-sm text-[#efe2cb] leading-relaxed">
                    {rt.scene007DoorOutcome === 'turned_latch'
                      ? 'A maçaneta cedeu discretamente sem escancarar a escada. O limiar está reconhecido — a descida pertencerá a outra hora da noite.'
                      : 'Você recuou sem forçar a entrada. Saber que a porta existe já transformou a sala.'}
                  </p>
                  <button
                    type="button"
                    data-testid="scene-007-continue-mesa"
                    onClick={() => onSelectPerspective('mesa')}
                    className="px-4 py-2 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                  >
                    Retornar à Mesa Viva (Seguir a Noite)
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div
              data-testid="limiar-threshold-only-panel"
              className="max-w-lg bg-[#140d08]/94 border border-[#c8964e]/35 rounded-sm p-5 space-y-3 shadow-[0_18px_46px_rgba(0,0,0,0.85)]"
            >
              <h2 className="font-display text-2xl text-[#ebd8b6]">O Primeiro Degrau</h2>
              <p className="text-sm text-[#d4c4aa] leading-relaxed">
                A escada de pedra segue imersa em penumbra. A descida completa até a câmara do espelho pertence ao fechamento do Portal I, depois da Xícara 017.
              </p>
              <button
                type="button"
                onClick={() => onSelectPerspective('mesa')}
                className="px-4 py-2 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
              >
                Voltar à Mesa Viva
              </button>
            </div>
          )}
        </div>

        {/* Optional Rediscovery of Player's Cup 007 Sealed Letter — visible at Limiar ONLY when physically left at 'porta' */}
        {isSealedLetter007VisibleAtLimiar(world) &&
          world.personalNotebook?.sealedLetter007 &&
          (!isScene007 || scene007Done) && (
            <div
              data-testid="limiar-sealed-letter-007"
              className="max-w-xl bg-[#15100B]/92 border border-[#B17D43]/42 rounded-sm p-4 shadow-[0_14px_34px_rgba(0,0,0,0.8)] flex flex-col sm:flex-row items-start gap-4"
            >
              <img
                src={ASSETS.envelopeLacreCera}
                alt="Envelope de papel algodão com lacre de cera junto aos degraus do porão"
                className="w-20 h-16 object-cover rounded-sm border border-[#B17D43]/35 shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-[#D8B579]">
                    <Mail className="w-3.5 h-3.5" />
                    Carta da Xícara 007 ·{' '}
                    {STORAGE_LOCATION_LABELS[world.personalNotebook.sealedLetter007.location]}
                  </p>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#C9B79B]">
                    {world.personalNotebook.sealedLetter007.paper?.sealed ? (
                      <>
                        <Lock className="w-3 h-3 text-[#C2864B]" />
                        Lacrada
                      </>
                    ) : (
                      <>
                        <Unlock className="w-3 h-3 text-[#9BB08A]" />
                        Aberta por você
                      </>
                    )}
                  </span>
                </div>

                {world.personalNotebook.sealedLetter007.paper?.sealed ? (
                  <>
                    <p className="font-serif-editorial italic text-xs sm:text-[13px] text-[#DFD0B7] leading-relaxed">
                      O envelope fechado que você deixou na sétima manhã segue intocado perto da pedra. Você pode deixá-lo lacrado ou romper a cera agora, se quiser reler o que escreveu.
                    </p>
                    {onReopenSealedLetter007 && (
                      <button
                        type="button"
                        data-testid="limiar-reopen-letter-007-btn"
                        onClick={() => {
                          cafeAudio.playPaperRustle();
                          onReopenSealedLetter007();
                        }}
                        className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#150E09] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm font-medium transition-colors cursor-pointer"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        Romper o lacre agora
                      </button>
                    )}
                  </>
                ) : (
                  <div
                    data-testid="limiar-opened-letter-007-content"
                    className="pt-1 space-y-1 text-xs sm:text-[13px] font-serif-editorial text-[#EFE1C6] leading-relaxed"
                  >
                    {world.personalNotebook.sealedLetter007.paper?.frontPromptValues?.map(
                      (val, idx) =>
                        val.trim() ? (
                          <p key={idx} className="italic text-[#E5D4B6]">
                            “{val.trim()}”
                          </p>
                        ) : null
                    )}
                    {world.personalNotebook.sealedLetter007.paper?.frontBody?.trim() && (
                      <p className="whitespace-pre-line">
                        {world.personalNotebook.sealedLetter007.paper.frontBody.trim()}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

        {doorLocationObjects.length > 0 && (
          <div data-testid="limiar-threshold-objects" className="max-w-xl flex flex-wrap gap-2">
            {doorLocationObjects.map((obj) => (
              <div
                key={obj.id}
                data-testid={`limiar-porta-obj-${obj.id}`}
                className="px-3 py-2 bg-[#15100B]/90 border border-[#B17D43]/34 rounded-sm text-xs text-[#E4D3B6]"
              >
                <span className="font-medium text-[#EBD6B1]">{obj.title}</span>
                <span className="ml-2 text-[11px] italic text-[#BFA98A]">
                  {obj.materialStateLabel}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pb-2">
          <button
            type="button"
            onClick={() => onSelectPerspective('mesa')}
            className="flex items-center gap-2 px-4 py-2 text-sm text-[#f1e4cc] bg-[#1b120c]/92 hover:bg-[#2c1d13] border border-[#c8964e]/40 rounded-sm cursor-pointer"
          >
            <Compass className="w-4 h-4 text-[#d49b4b]" />
            Subir para a Mesa Viva
          </button>
          <button
            type="button"
            onClick={() => onSelectPerspective('sala')}
            className="px-4 py-2 text-sm text-[#cfbfa5] bg-[#140d08]/90 hover:bg-[#23160e] border border-[#c8964e]/25 rounded-sm cursor-pointer"
          >
            Voltar à Sala
          </button>
        </div>
      </div>
    </section>
  );
};
