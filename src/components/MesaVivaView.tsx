import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Coffee,
  Droplets,
  Feather,
  Flame,
  HandPlatter,
  Lamp,
  RotateCcw,
  RotateCw,
  Shield,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { ASSETS, resolveBodePoseAsset } from '../game/assets';
import { cafeAudio } from '../game/audio';
import {
  BodeCupOfferingResult,
  COFFEE_AROMA_LABELS,
  COFFEE_GRAIN_LABELS,
  COFFEE_VESSEL_LABELS,
  CoffeeVesselChoice,
  describeGrindLevel,
  describeHeatLevel,
  getTabletopWorkshopState,
} from '../game/coffeeWorkshop';
import { experienceClock } from '../game/experienceClock';
import {
  evaluateLivingCafeMoment,
  getAvailableLivingCafeMoments,
  LivingCafeMomentOutcome,
} from '../game/livingWorld';
import { getPersistentObjectsAtLocation } from '../game/materialObjects';
import { NEXT_STAGE_ASSETS } from '../game/nextStageAssets';
import {
  deriveOpticalLabFromTable,
  detectOpticalVisualDiscoveries,
  evaluateOpticalLab,
  OPTICAL_LAB_PRESETS,
  OpticalLabState,
} from '../game/opticalLab';
import {
  clampToTable,
  distanceBetween,
  evaluateTableSimulation,
  MANIFESTATION_CATALOG,
  TABLE_HEIGHT,
  TABLE_OBJECT_IDS,
  TABLE_WIDTH,
} from '../game/simulation';
import { getEpisode, getNextEpisodeId, getThermometerTempC } from '../game/dramaturgia';
import {
  BodePose,
  CoffeeAromaId,
  CoffeeDrink,
  CoffeeGrainId,
  CoffeeRingMark,
  DramaturgiaState,
  EpisodeId,
  ManifestationId,
  PerspectiveId,
  Portal1State,
  TableObjectId,
  TableObjectState,
  WorldState,
} from '../game/types';
import { EnvelopePropArt, LabeledJarPropArt, LoosePaperPropArt } from './PersonalObjectArt';
import { TableObjectArt } from './TableObjectArt';

const WORKSHOP_GRAINS: readonly CoffeeGrainId[] = [
  'cinza_antiga',
  'meia_noite',
  'orvalho_vidro',
  'raiz_funda',
];

const WORKSHOP_VESSELS: readonly CoffeeVesselChoice[] = [
  'porcelana_branca',
  'porcelana_trincada',
  'vidro_espesso',
  'barro_escuro',
];

const WORKSHOP_AROMAS: readonly CoffeeAromaId[] = [
  'cedro_fumaca',
  'cardamomo',
  'laranja_queimada',
  'musgo_doce',
];

interface MesaVivaViewProps {
  world: WorldState;
  objects: Record<TableObjectId, TableObjectState>;
  coffeeRings: CoffeeRingMark[];
  limiarResonance: number;
  jardineiraArrived: boolean;
  observation: string;
  registeredIds: ManifestationId[];
  portal1: Portal1State;
  dramaturgia: DramaturgiaState;
  paused?: boolean;
  isSandbox?: boolean;
  onMoveObject: (id: TableObjectId, x: number, y: number) => void;
  onRotateObject: (id: TableObjectId, deltaDeg: number) => void;
  onToggleActive: (id: TableObjectId) => void;
  onPourTarget: (targetId: 'xicara' | 'planta') => void;
  onRegisterManifestation: (id: ManifestationId) => void;
  onStepSimulation: (dt: number) => void;
  onNoticeManifestation: (id: ManifestationId) => void;
  onPerformEpisodePrimary: (episodeId: EpisodeId) => void;
  onSelectPerspective: (p: PerspectiveId) => void;
  onSceneAction: (episodeId: EpisodeId, actionId: string, payload?: unknown) => void;
  onAdvanceCampaignEpisode: () => void;
  onUpdateOpticalTable?: (patch: Partial<OpticalLabState>) => void;
  onSelectWorkshopGrain?: (grain: CoffeeGrainId) => void;
  onCrankGrinder?: (mode?: 'finer' | 'coarser' | 'turn') => void;
  onSelectWorkshopVessel?: (vessel: CoffeeVesselChoice) => void;
  onSetWorkshopAroma?: (aroma: CoffeeAromaId, infused: boolean) => void;
  onPourWorkshopCup?: () => void;
  onAddWorkshopSugar?: () => void;
  onStirWorkshopCup?: () => void;
  onConserveWorkshopRecipe?: (name?: string, note?: string) => CoffeeDrink | null;
  onOfferWorkshopCupToBode?: () => BodeCupOfferingResult;
  onOpenPersonalStorage?: (initialView?: 'gaveta' | 'prateleira' | 'correspondencia') => void;
}

export const MesaVivaView: React.FC<MesaVivaViewProps> = ({
  world,
  objects,
  coffeeRings,
  limiarResonance,
  jardineiraArrived,
  observation,
  registeredIds,
  portal1,
  dramaturgia,
  paused = false,
  isSandbox = false,
  onMoveObject,
  onRotateObject,
  onToggleActive,
  onPourTarget,
  onRegisterManifestation,
  onStepSimulation,
  onNoticeManifestation,
  onPerformEpisodePrimary,
  onSelectPerspective,
  onSceneAction,
  onAdvanceCampaignEpisode,
  onUpdateOpticalTable,
  onSelectWorkshopGrain,
  onCrankGrinder,
  onSelectWorkshopVessel,
  onSetWorkshopAroma,
  onPourWorkshopCup,
  onAddWorkshopSugar,
  onStirWorkshopCup,
  onConserveWorkshopRecipe,
  onOfferWorkshopCupToBode,
  onOpenPersonalStorage,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [opticalLabOpen, setOpticalLabOpen] = useState(false);
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [livingPresenceOpen, setLivingPresenceOpen] = useState(false);
  const [recipeNameInput, setRecipeNameInput] = useState('');
  const [recipeNoteInput, setRecipeNoteInput] = useState('');
  const [workshopSavedBanner, setWorkshopSavedBanner] = useState<string | null>(null);
  const [bodeServingStage, setBodeServingStage] = useState<{
    pose: BodePose;
    stageLabel: string;
    reaction: string;
  } | null>(null);
  const [activeLivingMoment, setActiveLivingMoment] = useState<LivingCafeMomentOutcome | null>(
    null
  );

  // Unified optical state derived directly from the live café tabletop (§2)
  const opticalState = useMemo(() => deriveOpticalLabFromTable(world), [world]);
  const opticalEval = useMemo(() => evaluateOpticalLab(opticalState), [opticalState]);
  const opticalDiscoveries = useMemo(
    () => detectOpticalVisualDiscoveries(opticalState, opticalEval),
    [opticalState, opticalEval]
  );

  const workshopState = useMemo(() => getTabletopWorkshopState(world), [world]);
  const livingMoments = useMemo(() => getAvailableLivingCafeMoments(world), [world]);
  const tabletopPersonalObjects = useMemo(() => {
    const onMesa = getPersistentObjectsAtLocation(world, 'mesa');
    const onSide = getPersistentObjectsAtLocation(world, 'mesa_lateral');
    return [...onMesa, ...onSide].slice(0, 4);
  }, [world]);

  const [selectedId, setSelectedId] = useState<TableObjectId>('colher');
  const [draggingId, setDraggingId] = useState<TableObjectId | null>(null);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const announcedRef = useRef<Set<ManifestationId>>(new Set(['segunda_sombra']));
  const bodeTimersRef = useRef<Array<() => void>>([]);

  useEffect(() => {
    return () => {
      for (const cancel of bodeTimersRef.current) {
        cancel();
      }
      bodeTimersRef.current = [];
    };
  }, []);

  const triggerBodeOfferingSequence = () => {
    if (!onOfferWorkshopCupToBode) return;
    for (const cancel of bodeTimersRef.current) {
      cancel();
    }
    bodeTimersRef.current = [];

    const result = onOfferWorkshopCupToBode();
    if (!result.accepted) {
      cafeAudio.playMaterialTouch('ceramic');
      setBodeServingStage({
        pose: 'olhar_xicara',
        stageLabel: 'O Bode olha a porcelana',
        reaction: result.reaction,
      });
      return;
    }

    cafeAudio.playCupSlide();
    setBodeServingStage({
      pose: 'servir_cafe',
      stageLabel: 'Recebendo a xícara com as duas mãos',
      reaction: 'O Bode segura a porcelana morna e inspira o vapor antes do primeiro gole.',
    });

    const t1 = experienceClock.setTimeout(() => {
      cafeAudio.playSip();
      setBodeServingStage({
        pose: 'beber',
        stageLabel: 'Provando o café',
        reaction: 'Ele prova um gole lento, deixando o sabor assentar sem pressa.',
      });
    }, 1150);

    const t2 = experienceClock.setTimeout(() => {
      cafeAudio.playMaterialTouch('ceramic');
      setBodeServingStage({
        pose: 'sorriso_discreto',
        stageLabel: 'Devolvendo a xícara ao carvalho',
        reaction: result.reaction,
      });
    }, 2650);

    bodeTimersRef.current = [t1, t2];
  };

  const triggerLivingMoment = (momentId: Parameters<typeof evaluateLivingCafeMoment>[1]) => {
    const outcome = evaluateLivingCafeMoment(world, momentId);
    if (outcome.audioCue === 'ceramic') cafeAudio.playMaterialTouch('ceramic');
    else if (outcome.audioCue === 'paper') cafeAudio.playPaperRustle();
    else if (outcome.audioCue === 'flame') cafeAudio.playMaterialTouch('wax');
    setActiveLivingMoment(outcome);
  };

  // Voluntary Free Composition (Sec. 8): records arrival layout so player may freely rearrange
  // light, mirror, cloth, kettle, and cup — and undo or leave as is without any goal or reward.
  const [baselineLayout, setBaselineLayout] = useState<
    Record<TableObjectId, { x: number; y: number; angle: number; active: boolean }>
  >(() =>
    TABLE_OBJECT_IDS.reduce(
      (acc, id) => {
        acc[id] = {
          x: objects[id].x,
          y: objects[id].y,
          angle: objects[id].angle,
          active: objects[id].active,
        };
        return acc;
      },
      {} as Record<TableObjectId, { x: number; y: number; angle: number; active: boolean }>
    )
  );
  const [freeArrangementDirty, setFreeArrangementDirty] = useState(false);

  const handleUndoFreeArrangement = () => {
    for (const id of TABLE_OBJECT_IDS) {
      const saved = baselineLayout[id];
      const cur = objects[id];
      if (!saved || !cur) continue;
      if (Math.hypot(cur.x - saved.x, cur.y - saved.y) > 1) {
        onMoveObject(id, saved.x, saved.y);
      }
      const deltaAngle = saved.angle - cur.angle;
      if (Math.abs(deltaAngle) > 0.5) {
        onRotateObject(id, deltaAngle);
      }
      if (cur.active !== saved.active && (id === 'vela' || id === 'pano')) {
        onToggleActive(id);
      }
    }
    cafeAudio.playMaterialTouch('ceramic');
    setFreeArrangementDirty(false);
  };

  const handleKeepFreeArrangement = () => {
    setBaselineLayout(
      TABLE_OBJECT_IDS.reduce(
        (acc, id) => {
          acc[id] = {
            x: objects[id].x,
            y: objects[id].y,
            angle: objects[id].angle,
            active: objects[id].active,
          };
          return acc;
        },
        {} as Record<TableObjectId, { x: number; y: number; angle: number; active: boolean }>
      )
    );
    setFreeArrangementDirty(false);
  };

  useEffect(() => {
    const ep = dramaturgia.activeEpisodeId;
    if (ep === '002') {
      setSelectedId('colher');
    } else if (ep === '005') {
      setSelectedId('pano');
    } else if (ep === '006' || ep === '007' || ep === '014') {
      setSelectedId('xicara');
    }
  }, [dramaturgia.activeEpisodeId]);

  const snapshot = useMemo(
    () => evaluateTableSimulation(objects, limiarResonance),
    [objects, limiarResonance]
  );

  const rt = dramaturgia.sceneRuntime;

  // Refs so 60fps canvas never tears down on React state updates
  const objectsRef = useRef(objects);
  objectsRef.current = objects;
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const ringsRef = useRef(coffeeRings);
  ringsRef.current = coffeeRings;
  const portalRef = useRef(portal1);
  portalRef.current = portal1;
  const dramRef = useRef(dramaturgia);
  dramRef.current = dramaturgia;
  const jardineiraRef = useRef(jardineiraArrived);
  jardineiraRef.current = jardineiraArrived;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const opticalStateRef = useRef(opticalState);
  opticalStateRef.current = opticalState;
  const opticalEvalRef = useRef(opticalEval);
  opticalEvalRef.current = opticalEval;
  const stepCallbackRef = useRef(onStepSimulation);
  stepCallbackRef.current = onStepSimulation;

  // Notify player gently when a new table manifestation emerges (never before first coffee or without Helena's plant)
  useEffect(() => {
    if (!rt.scene001FirstCoffeeServed && dramaturgia.activeEpisodeId === '001') return;
    const interesting: ManifestationId[] = jardineiraArrived
      ? ['inscricao_vapor', 'ramo_no_papel', 'sombra_florida', 'manifestacao_floral', 'ceu_na_xicara']
      : ['inscricao_vapor', 'ramo_no_papel', 'ceu_na_xicara'];
    for (const id of interesting) {
      if (snapshot.manifestations[id].active && !announcedRef.current.has(id)) {
        announcedRef.current.add(id);
        cafeAudio.playManifestationChime();
        onNoticeManifestation(id);
      }
    }
  }, [snapshot, onNoticeManifestation, jardineiraArrived, rt.scene001FirstCoffeeServed, dramaturgia.activeEpisodeId]);

  // Keyboard rotation Q / E for selected object
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'q' || e.key === 'Q' || e.key === 'e' || e.key === 'E') {
        const delta = e.key === 'q' || e.key === 'Q' ? -18 : 18;
        onRotateObject(selectedId, delta);
        const activeEp = dramRef.current.activeEpisodeId;
        if (selectedId === 'colher' && activeEp === '002') {
          onSceneAction('002', 'inspect_spoon_002');
        } else if (selectedId === 'xicara' && activeEp === '006') {
          onSceneAction('006', 'rotate_contrast_cup_006');
        } else if (selectedId === 'espelho' && activeEp === '006') {
          onSceneAction('006', 'align_smudged_mirror_006');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, onRotateObject, onSceneAction]);

  // 60 FPS atmospheric canvas: real directional shadows, independent spoon branch shadow,
  // blooming plant shadow, reflected mirror beam, harsh overhead glare (002), steam wisps & stairs (001)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let simAccum = 0;

    const steamPool = Array.from({ length: 26 }, (_, i) => ({
      offsetX: (Math.random() - 0.5) * 32,
      life: i / 26,
      drift: (Math.random() - 0.5) * 18,
      radius: 10 + Math.random() * 14,
    }));

    const pollenPool = Array.from({ length: 18 }, (_, i) => ({
      angle: (i / 18) * Math.PI * 2,
      life: Math.random(),
      speed: 0.25 + Math.random() * 0.35,
      radius: 1.5 + Math.random() * 2.2,
    }));

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (pausedRef.current) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      simAccum += dt;
      if (simAccum >= 0.5) {
        stepCallbackRef.current(simAccum);
        simAccum = 0;
      }

      const objs = objectsRef.current;
      const snap = snapshotRef.current;
      const rings = ringsRef.current;
      const p1 = portalRef.current;
      const dr = dramRef.current;
      const runtime = dr.sceneRuntime;
      const activeEp = dr.activeEpisodeId;
      const w = canvas.width;
      const h = canvas.height;
      const sx = w / TABLE_WIDTH;
      const sy = h / TABLE_HEIGHT;

      ctx.clearRect(0, 0, w, h);

      // 0. Persistent coffee ring memories on wooden tabletop
      ctx.save();
      for (const ring of rings) {
        ctx.strokeStyle = `rgba(34, 16, 8, ${ring.opacity})`;
        ctx.lineWidth = 2.2 * sx;
        ctx.beginPath();
        ctx.ellipse(ring.x * sx, ring.y * sy, 34 * sx, 26 * sy, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      const vela = objs.vela;
      const optState = opticalStateRef.current;
      const optEval = opticalEvalRef.current;
      const flicker = 0.96 + 0.04 * Math.sin(now * 0.008) * Math.cos(now * 0.013);

      // 1. Unified Lighting Atmosphere (overhead lamp, burgundy cloth filter, candle warmth, rain dusk) (§2)
      const isHard002Glare = runtime.scene002GlareActive && !runtime.scene002GlareFiltered;
      const effectiveGlare = isHard002Glare ? Math.max(0.82, optEval.glareIntensity) : optEval.glareIntensity;

      if (optState.overheadOn && effectiveGlare > 0.14) {
        const glareGrad = ctx.createRadialGradient(
          510 * sx,
          360 * sy,
          25 * sx,
          510 * sx,
          360 * sy,
          460 * sx
        );
        glareGrad.addColorStop(0, `rgba(246, 250, 255, ${(0.34 * effectiveGlare).toFixed(3)})`);
        glareGrad.addColorStop(0.55, `rgba(222, 232, 245, ${(0.16 * effectiveGlare).toFixed(3)})`);
        glareGrad.addColorStop(1, 'rgba(20, 22, 28, 0.06)');
        ctx.fillStyle = glareGrad;
        ctx.fillRect(0, 0, w, h);
      }

      // Burgundy cloth filter softens white glare into a warm translucent crimson-amber veil
      if (optState.clothOcclusion >= 0.45 && (optState.overheadOn || vela.active)) {
        const clothAlpha = Math.min(0.24, (optState.clothOcclusion - 0.35) * 0.34);
        const clothGrad = ctx.createRadialGradient(
          objs.pano.x * sx,
          objs.pano.y * sy,
          18 * sx,
          500 * sx,
          390 * sy,
          460 * sx
        );
        clothGrad.addColorStop(0, `rgba(132, 34, 42, ${(clothAlpha * 1.15).toFixed(3)})`);
        clothGrad.addColorStop(0.55, `rgba(116, 48, 36, ${(clothAlpha * 0.65).toFixed(3)})`);
        clothGrad.addColorStop(1, 'rgba(18, 10, 8, 0.08)');
        ctx.fillStyle = clothGrad;
        ctx.fillRect(0, 0, w, h);
      }

      if (!vela.active) {
        const darkAlpha = optState.overheadOn ? 0.24 : 0.48;
        ctx.fillStyle = `rgba(7, 10, 18, ${darkAlpha})`;
        ctx.fillRect(0, 0, w, h);
      } else {
        const grad = ctx.createRadialGradient(
          vela.x * sx,
          vela.y * sy,
          14 * sx,
          vela.x * sx,
          vela.y * sy,
          470 * sx * flicker
        );
        const warmBoost = optState.overheadOn ? 1 : 1.18;
        grad.addColorStop(0, `rgba(255, 194, 96, ${Math.min(0.36, 0.26 * warmBoost).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(218, 134, 52, ${(0.09 * warmBoost).toFixed(3)})`);
        grad.addColorStop(1, optState.overheadOn ? 'rgba(10, 7, 5, 0.22)' : 'rgba(6, 5, 8, 0.38)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // 2. Real directional shadows cast by lit candle (modulated by unified optical shadow length & softness)
      if (vela.active) {
        ctx.save();
        for (const id of TABLE_OBJECT_IDS) {
          if (id === 'vela' || id === 'papel') continue;
          if (id === 'planta' && !jardineiraRef.current) continue;
          if (snap.blockedFromCandle[id]) continue;
          const obj = objs[id];
          const dx = obj.x - vela.x;
          const dy = obj.y - vela.y;
          const dist = Math.hypot(dx, dy) || 1;
          const ux = dx / dist;
          const uy = dy / dist;
          const shadowLen = Math.min(165, (42 + dist * 0.22) * (0.78 + optEval.shadowLengthFactor * 0.42));

          ctx.save();
          ctx.translate((obj.x + ux * shadowLen * 0.48) * sx, (obj.y + uy * shadowLen * 0.48) * sy);
          ctx.rotate(Math.atan2(uy, ux));
          const shadowAlpha = Math.min(0.55, (0.34 + (1 - optEval.shadowSoftness) * 0.16) * snap.directLight[id]);
          ctx.fillStyle = `rgba(6, 4, 3, ${shadowAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(
            0,
            0,
            shadowLen * 0.56 * sx,
            obj.radius * (0.48 + optEval.shadowSoftness * 0.24) * sy,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 2b. Unified optical visual discoveries directly on tabletop (silver spoon glint & twin-flame mirror gleam)
      if (optEval.spoonGlint >= 0.46) {
        const sp = objs.colher;
        const glintAlpha = Math.min(0.68, (optEval.spoonGlint - 0.3) * 0.9);
        ctx.save();
        ctx.translate(sp.x * sx, sp.y * sy);
        ctx.rotate((sp.angle * Math.PI) / 180);
        const glintGrad = ctx.createLinearGradient(-22 * sx, 0, 62 * sx, 0);
        glintGrad.addColorStop(0, `rgba(232, 240, 250, ${glintAlpha.toFixed(3)})`);
        glintGrad.addColorStop(0.5, `rgba(218, 228, 242, ${(glintAlpha * 0.45).toFixed(3)})`);
        glintGrad.addColorStop(1, 'rgba(218, 228, 242, 0)');
        ctx.strokeStyle = glintGrad;
        ctx.lineWidth = 4.5 * sx;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-16 * sx, -2 * sy);
        ctx.lineTo(58 * sx, -4 * sy);
        ctx.stroke();
        ctx.restore();
      }

      if (optEval.reflectionClarity >= 0.58 && vela.active) {
        const cup = objs.xicara;
        const gleamAlpha = Math.min(0.45, (optEval.reflectionClarity - 0.45) * 0.85) * flicker;
        ctx.save();
        const twinGrad = ctx.createRadialGradient(
          (cup.x + 8) * sx,
          (cup.y - 4) * sy,
          2 * sx,
          (cup.x + 8) * sx,
          (cup.y - 4) * sy,
          26 * sx
        );
        twinGrad.addColorStop(0, `rgba(255, 222, 148, ${gleamAlpha.toFixed(3)})`);
        twinGrad.addColorStop(1, 'rgba(255, 222, 148, 0)');
        ctx.fillStyle = twinGrad;
        ctx.beginPath();
        ctx.arc((cup.x + 8) * sx, (cup.y - 4) * sy, 26 * sx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. SECOND SHADOW OF THE SPOON (Ramo Independente — emerges gently once coffee has arrived)
      if (runtime.scene001FirstCoffeeServed || activeEp !== '001') {
        const spoon = objs.colher;
        const branchAlpha = vela.active ? 0.42 : 0.76;
        ctx.save();
        ctx.translate(spoon.x * sx, spoon.y * sy);
        ctx.rotate((32 * Math.PI) / 180);
        ctx.strokeStyle = `rgba(12, 16, 26, ${branchAlpha})`;
        ctx.fillStyle = `rgba(12, 16, 26, ${branchAlpha * 0.85})`;
        ctx.lineWidth = 3.2 * sx;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(10 * sx, 4 * sy);
        ctx.quadraticCurveTo(54 * sx, -6 * sy, 108 * sx, 8 * sy);
        ctx.stroke();
        const leaves = [
          { x: 42, y: -2, rot: -0.65, rx: 14, ry: 5 },
          { x: 66, y: 2, rot: 0.55, rx: 15, ry: 5.2 },
          { x: 86, y: 4, rot: -0.5, rx: 13, ry: 4.6 },
          { x: 105, y: 8, rot: 0.15, rx: 10, ry: 4 },
        ];
        for (const lf of leaves) {
          ctx.save();
          ctx.translate(lf.x * sx, lf.y * sy);
          ctx.rotate(lf.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, lf.rx * sx, lf.ry * sy, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (!vela.active || snap.manifestations.ramo_no_papel.active) {
          ctx.strokeStyle = 'rgba(206, 178, 126, 0.36)';
          ctx.lineWidth = 1.2 * sx;
          ctx.beginPath();
          ctx.moveTo(10 * sx, 4 * sy);
          ctx.quadraticCurveTo(54 * sx, -6 * sy, 108 * sx, 8 * sy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. BLOOMING PHANTOM SHADOW OF THE DRY PLANT (only once Helena's plant is in the café)
      if (jardineiraRef.current && snap.manifestations.sombra_florida.active) {
        const planta = objs.planta;
        const lightSource = snap.reflectedLight.planta > snap.directLight.planta ? objs.espelho : vela;
        const dx = planta.x - lightSource.x;
        const dy = planta.y - lightSource.y;
        const ang = Math.atan2(dy, dx);
        const intensity = snap.manifestations.sombra_florida.intensity;

        ctx.save();
        ctx.translate(planta.x * sx, planta.y * sy);
        ctx.rotate(ang);
        ctx.fillStyle = `rgba(14, 22, 16, ${0.42 * intensity})`;
        ctx.strokeStyle = `rgba(176, 198, 146, ${0.26 * intensity})`;
        ctx.lineWidth = 1.4 * sx;

        ctx.beginPath();
        ctx.moveTo(18 * sx, 0);
        ctx.quadraticCurveTo(68 * sx, -18 * sy, 122 * sx, -4 * sy);
        ctx.moveTo(28 * sx, 4 * sy);
        ctx.quadraticCurveTo(74 * sx, 22 * sy, 118 * sx, 16 * sy);
        ctx.stroke();

        const shadowPetals = [
          { x: 64, y: -14, r: 10 },
          { x: 96, y: -12, r: 12 },
          { x: 120, y: -2, r: 11 },
          { x: 84, y: 18, r: 11 },
          { x: 114, y: 16, r: 10 },
        ];
        for (const p of shadowPetals) {
          ctx.beginPath();
          ctx.arc(p.x * sx, p.y * sy, p.r * sx, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5. MIRROR REFLECTED LIGHT BEAM (clipped cleanly inside tabletop ellipse)
      if (snap.mirrorLit && snap.reflectedBeam) {
        const { x1, y1, x2, y2 } = snap.reflectedBeam;
        const beamGrad = ctx.createLinearGradient(x1 * sx, y1 * sy, x2 * sx, y2 * sy);
        beamGrad.addColorStop(0, 'rgba(246, 212, 140, 0.34)');
        beamGrad.addColorStop(0.55, 'rgba(232, 190, 114, 0.16)');
        beamGrad.addColorStop(1, 'rgba(232, 190, 114, 0)');

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(500 * sx, 415 * sy, 392 * sx, 276 * sy, 0, 0, Math.PI * 2);
        ctx.clip();

        ctx.strokeStyle = beamGrad;
        ctx.lineWidth = 44 * sx;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1 * sx, y1 * sy);
        ctx.lineTo(x2 * sx, y2 * sy);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 236, 186, 0.24)';
        ctx.lineWidth = 8 * sx;
        ctx.beginPath();
        ctx.moveTo(x1 * sx, y1 * sy);
        ctx.lineTo(x2 * sx, y2 * sy);
        ctx.stroke();
        ctx.restore();
      }

      // 6. RISING COFFEE STEAM WISPS from hot Xícara (suppressed when Scene 007 black lid is closed)
      const xicara = objs.xicara;
      const lidClosed007 = activeEp === '007' && !runtime.scene007BlackLidRemoved;
      if (xicara.fill > 0.2 && xicara.heat > 0.35 && !lidClosed007) {
        const steamPower = xicara.fill * xicara.heat;
        const mirrorPullX =
          activeEp === '007'
            ? 85
            : snap.steamExposure.espelho > 0.2
              ? (objs.espelho.x - xicara.x) * 0.45
              : 0;
        const mirrorPullY =
          activeEp === '007'
            ? -82
            : snap.steamExposure.espelho > 0.2
              ? (objs.espelho.y - xicara.y) * 0.45
              : -68;

        for (const p of steamPool) {
          p.life += dt * 0.28;
          if (p.life > 1) p.life -= 1;
          const px =
            (xicara.x + p.offsetX + mirrorPullX * p.life + Math.sin(p.life * 6 + p.drift) * 10) *
            sx;
          const py = (xicara.y - 24 + mirrorPullY * p.life - p.life * 32) * sy;
          const alpha = Math.sin(p.life * Math.PI) * 0.16 * steamPower;
          const rad = (p.radius + p.life * 16) * sx;

          const sg = ctx.createRadialGradient(px, py, 0, px, py, rad);
          if (activeEp === '007') {
            sg.addColorStop(0, `rgba(165, 174, 188, ${alpha * 1.15})`);
            sg.addColorStop(1, 'rgba(60, 68, 80, 0)');
          } else {
            sg.addColorStop(0, `rgba(238, 228, 212, ${alpha})`);
            sg.addColorStop(1, 'rgba(238, 228, 212, 0)');
          }
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 7. LUMINOUS FLORAL POLLEN
      if (
        jardineiraRef.current &&
        (objs.planta.maturation > 0.18 || snap.manifestations.manifestacao_floral.active)
      ) {
        const pObj = objs.planta;
        const strength = Math.max(0.35, pObj.maturation);
        for (const pt of pollenPool) {
          pt.life += dt * pt.speed;
          if (pt.life > 1) pt.life -= 1;
          const px = (pObj.x + Math.cos(pt.angle + pt.life * 2.5) * (20 + pt.life * 34)) * sx;
          const py = (pObj.y - 24 - pt.life * 68) * sy;
          const alpha = Math.sin(pt.life * Math.PI) * 0.72 * strength;
          ctx.fillStyle = `rgba(246, 219, 146, ${alpha})`;
          ctx.beginPath();
          ctx.arc(px, py, pt.radius * sx, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 8. DIEGETIC TABLETOP MANIFESTATIONS
      // Xícara 001: Ethereal ascending staircase drawn inside rising coffee steam
      if ((activeEp === '001' || runtime.scene001SteamStairsObserved) && xicara.fill > 0.25 && xicara.heat > 0.4) {
        ctx.save();
        const stepPulse = 0.36 + 0.18 * Math.sin(now * 0.0024);
        ctx.strokeStyle = `rgba(244, 232, 206, ${stepPulse})`;
        ctx.lineWidth = 2.0 * sx;
        for (let s = 0; s < 5; s++) {
          const bx = (xicara.x - 18 + s * 10) * sx;
          const by = (xicara.y - 46 - s * 15) * sy;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + 20 * sx, by);
          ctx.lineTo(bx + 20 * sx, by - 11 * sy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Xícara 005: Sticky spilled sugar & spread stain after napkin tears
      if (activeEp === '005' || runtime.scene005NapkinTorn) {
        const sx0 = 480 * sx;
        const sy0 = 345 * sy;
        ctx.save();
        if (!runtime.scene005NapkinTorn) {
          const sugarGrad = ctx.createRadialGradient(sx0, sy0, 4, sx0, sy0, 56 * sx);
          sugarGrad.addColorStop(0, 'rgba(245, 238, 224, 0.72)');
          sugarGrad.addColorStop(0.55, 'rgba(232, 221, 200, 0.34)');
          sugarGrad.addColorStop(1, 'rgba(232, 221, 200, 0)');
          ctx.fillStyle = sugarGrad;
          ctx.beginPath();
          ctx.ellipse(sx0, sy0, 56 * sx, 34 * sy, -0.18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 250, 238, 0.85)';
          for (let g = 0; g < 18; g++) {
            const gx = sx0 + Math.cos(g * 2.1) * (10 + (g % 5) * 8) * sx;
            const gy = sy0 + Math.sin(g * 1.7) * (6 + (g % 4) * 5) * sy;
            ctx.fillRect(gx, gy, 1.8 * sx, 1.8 * sx);
          }
        } else {
          // Spread sticky gloss stain + quiet quote
          const spreadGrad = ctx.createRadialGradient(sx0, sy0, 8, sx0, sy0, 74 * sx);
          spreadGrad.addColorStop(0, 'rgba(182, 146, 98, 0.24)');
          spreadGrad.addColorStop(1, 'rgba(182, 146, 98, 0)');
          ctx.fillStyle = spreadGrad;
          ctx.beginPath();
          ctx.ellipse(sx0, sy0, 74 * sx, 40 * sy, -0.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = `italic ${Math.max(10, Math.round(13 * sx))}px Lora, Georgia, serif`;
          ctx.fillStyle = 'rgba(222, 184, 120, 0.68)';
          ctx.textAlign = 'center';
          ctx.fillText('“Açúcar depois da verdade é tempero.”', sx0, sy0);
        }
        ctx.restore();
      }

      // Xícara 011: Watchful eyes
      if (activeEp === '011' && !dr.completedEpisodes.includes('011')) {
        ctx.save();
        const blink = Math.sin(now * 0.0025) > -0.88 ? 0.65 : 0.12;
        ctx.fillStyle = `rgba(226, 178, 96, ${blink})`;
        ctx.beginPath();
        ctx.ellipse(765 * sx, 510 * sy, 4 * sx, 2.2 * sy, 0, 0, Math.PI * 2);
        ctx.ellipse(782 * sx, 512 * sy, 4 * sx, 2.2 * sy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Xícara 012: Salt boundary ring
      if (p1.saltRingDrawn) {
        ctx.save();
        ctx.strokeStyle = 'rgba(242, 235, 222, 0.78)';
        ctx.lineWidth = 2.6 * sx;
        ctx.setLineDash([4 * sx, 4 * sx]);
        ctx.beginPath();
        ctx.ellipse(vela.x * sx, (vela.y + 10) * sy, 74 * sx, 56 * sy, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(232, 180, 96, 0.25)';
        ctx.lineWidth = 8 * sx;
        ctx.beginPath();
        ctx.ellipse(vela.x * sx, (vela.y + 10) * sy, 74 * sx, 56 * sy, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Xícara 015: Cord around teacup
      if (activeEp === '015' && !p1.ropeCut) {
        ctx.save();
        ctx.strokeStyle = 'rgba(182, 142, 92, 0.9)';
        ctx.lineWidth = 4.2 * sx;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(xicara.x * sx, (xicara.y + 6) * sy, 52 * sx, 38 * sy, 0.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(72, 46, 22, 0.8)';
        ctx.lineWidth = 1.6 * sx;
        ctx.setLineDash([5 * sx, 4 * sx]);
        ctx.beginPath();
        ctx.ellipse(xicara.x * sx, (xicara.y + 6) * sy, 52 * sx, 38 * sy, 0.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Xícara 021: Agenda
      if (activeEp === '021') {
        ctx.save();
        const ax = 680 * sx;
        const ay = 290 * sy;
        ctx.fillStyle = 'rgba(222, 206, 174, 0.86)';
        ctx.fillRect(ax - 58 * sx, ay - 36 * sy, 116 * sx, 72 * sy);
        ctx.strokeStyle = 'rgba(92, 64, 34, 0.55)';
        ctx.lineWidth = 1.5 * sx;
        ctx.strokeRect(ax - 58 * sx, ay - 36 * sy, 116 * sx, 72 * sy);
        ctx.fillStyle = 'rgba(46, 31, 18, 0.82)';
        ctx.font = `italic ${Math.max(9, Math.round(10 * sx))}px Lora, Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.fillText(
          dr.agendaStained ? 'Horário reservado' : 'Adiar o que dói',
          ax,
          ay - 4 * sy
        );
        if (dr.agendaStained) {
          ctx.fillText('para não fugir', ax, ay + 12 * sy);
          ctx.strokeStyle = 'rgba(54, 28, 12, 0.45)';
          ctx.lineWidth = 4 * sx;
          ctx.beginPath();
          ctx.arc(ax - 12 * sx, ay, 24 * sx, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Xícara 023: Shards
      if (activeEp === '023' && !dr.shardsGathered) {
        ctx.save();
        const shards = [
          [610, 445],
          [634, 468],
          [588, 474],
          [648, 442],
        ];
        ctx.fillStyle = 'rgba(236, 229, 214, 0.88)';
        for (const [cx, cy] of shards) {
          ctx.beginPath();
          ctx.moveTo(cx * sx, cy * sy);
          ctx.lineTo((cx + 15) * sx, (cy + 5) * sy);
          ctx.lineTo((cx + 5) * sx, (cy + 14) * sy);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Xícara 024: Breeze arcs
      if (dr.windowOpen) {
        ctx.save();
        const drift = (now * 0.04) % 160;
        ctx.strokeStyle = 'rgba(196, 216, 232, 0.16)';
        ctx.lineWidth = 1.6 * sx;
        for (let b = 0; b < 3; b++) {
          const y0 = (260 + b * 95) * sy;
          ctx.beginPath();
          ctx.moveTo((180 + drift) * sx, y0);
          ctx.quadraticCurveTo((340 + drift) * sx, y0 - 18 * sy, (500 + drift) * sx, y0 + 6 * sy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Xícara 029: Blue rim
      if (activeEp === '029') {
        ctx.save();
        ctx.strokeStyle = 'rgba(116, 158, 206, 0.58)';
        ctx.lineWidth = 4.5 * sx;
        ctx.beginPath();
        ctx.ellipse(xicara.x * sx, (xicara.y + 4) * sy, 46 * sx, 34 * sy, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Xícara 032: Clock
      if (activeEp === '032') {
        ctx.save();
        const kx = 720 * sx;
        const ky = 285 * sy;
        ctx.fillStyle = 'rgba(226, 210, 178, 0.9)';
        ctx.strokeStyle = 'rgba(166, 122, 58, 0.9)';
        ctx.lineWidth = 3 * sx;
        ctx.beginPath();
        ctx.arc(kx, ky, 30 * sx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const minAng = dr.clockAdjusted ? -Math.PI * 0.45 : -Math.PI * 0.22;
        ctx.strokeStyle = 'rgba(34, 22, 12, 0.9)';
        ctx.lineWidth = 2 * sx;
        ctx.beginPath();
        ctx.moveTo(kx, ky);
        ctx.lineTo(kx + Math.cos(minAng) * 20 * sx, ky + Math.sin(minAng) * 20 * sy);
        ctx.moveTo(kx, ky);
        ctx.lineTo(kx + 12 * sx, ky + 6 * sy);
        ctx.stroke();
        ctx.restore();
      }

      // Xícara 033: Map
      if (activeEp === '033') {
        ctx.save();
        const mx = 690 * sx;
        const my = 315 * sy;
        ctx.fillStyle = 'rgba(218, 198, 162, 0.85)';
        ctx.fillRect(mx - 64 * sx, my - 42 * sy, 128 * sx, 84 * sy);
        ctx.strokeStyle = 'rgba(78, 56, 34, 0.55)';
        ctx.strokeRect(mx - 54 * sx, my - 32 * sy, 108 * sx, 64 * sy);
        const blurGrad = ctx.createRadialGradient(mx + 14 * sx, my + 4 * sy, 2, mx + 14 * sx, my + 4 * sy, 28 * sx);
        blurGrad.addColorStop(0, 'rgba(66, 84, 108, 0.52)');
        blurGrad.addColorStop(1, 'rgba(66, 84, 108, 0)');
        ctx.fillStyle = blurGrad;
        ctx.beginPath();
        ctx.arc(mx + 14 * sx, my + 4 * sy, 28 * sx, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(42, 28, 16, 0.75)';
        ctx.beginPath();
        ctx.arc(mx + 16 * sx, my + 6 * sy, 7 * sx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Xícara 035: Pre-touch acoustic ripple
      if (activeEp === '035') {
        ctx.save();
        const sp = objs.colher;
        const wave = (now * 0.0014) % 1;
        const rad = (18 + wave * 54) * sx;
        const alpha = (1 - wave) * 0.65;
        ctx.strokeStyle = `rgba(214, 224, 238, ${alpha})`;
        ctx.lineWidth = 2 * sx;
        ctx.beginPath();
        ctx.arc(sp.x * sx, sp.y * sy, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = `italic ${Math.max(10, Math.round(12 * sx))}px Lora, Georgia, serif`;
        ctx.fillStyle = 'rgba(232, 220, 198, 0.82)';
        ctx.textAlign = 'center';
        ctx.fillText('tinido antes do toque', sp.x * sx, (sp.y - 38) * sy);
        ctx.restore();
      }

      // Xícara 036: Thermometer
      if (activeEp === '036') {
        ctx.save();
        const tx = (xicara.x - 68) * sx;
        const ty = (xicara.y - 38) * sy;
        const tempC = getThermometerTempC(dr.thermometerReadings, xicara.heat);
        ctx.fillStyle = 'rgba(22, 14, 9, 0.88)';
        ctx.strokeStyle = 'rgba(212, 155, 75, 0.65)';
        ctx.lineWidth = 1.6 * sx;
        ctx.fillRect(tx - 28 * sx, ty - 14 * sy, 56 * sx, 28 * sy);
        ctx.strokeRect(tx - 28 * sx, ty - 14 * sy, 56 * sx, 28 * sy);
        ctx.fillStyle = '#f2d394';
        ctx.font = `600 ${Math.max(11, Math.round(13 * sx))}px Lora, Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.fillText(`${tempC}°C`, tx, ty + 4 * sy);
        ctx.restore();
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const screenToTable = (clientX: number, clientY: number) => {
    const stage = stageRef.current;
    if (!stage) return { x: 500, y: 400 };
    const rect = stage.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * TABLE_WIDTH;
    const y = ((clientY - rect.top) / rect.height) * TABLE_HEIGHT;
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent, id: TableObjectId) => {
    e.stopPropagation();
    const obj = objects[id];
    setSelectedId(id);
    cafeAudio.playMaterialTouch(obj.material);

    if (id === 'colher' && dramaturgia.activeEpisodeId === '002' && !rt.scene002SpoonInspected) {
      onSceneAction('002', 'inspect_spoon_002');
    }

    const pt = screenToTable(e.clientX, e.clientY);
    dragOffsetRef.current = { dx: obj.x - pt.x, dy: obj.y - pt.y };
    setDraggingId(id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingId) return;
    const pt = screenToTable(e.clientX, e.clientY);
    const clamped = clampToTable(pt.x + dragOffsetRef.current.dx, pt.y + dragOffsetRef.current.dy);
    onMoveObject(draggingId, clamped.x, clamped.y);
    if (!freeArrangementDirty) setFreeArrangementDirty(true);
  };

  const handlePointerUp = () => {
    if (!draggingId) return;
    const dragged = objects[draggingId];

    // Finite transfer gesture: dropping Bule close to Xícara or Planta pours cleanly
    if (draggingId === 'bule') {
      if (distanceBetween(dragged, objects.xicara) < 120) {
        if (objects.bule.fill >= 0.08) cafeAudio.playPour();
        onPourTarget('xicara');
      } else if (jardineiraArrived && distanceBetween(dragged, objects.planta) < 120) {
        if (objects.bule.fill >= 0.08) cafeAudio.playPour();
        onPourTarget('planta');
      }
    }

    // Xícara 002: Dragging Pano Bordô toward candle or center glare filters harsh light
    if (
      draggingId === 'pano' &&
      dramaturgia.activeEpisodeId === '002' &&
      !rt.scene002GlareFiltered &&
      (distanceBetween(dragged, objects.vela) < 130 ||
        distanceBetween(dragged, { x: 480, y: 360 }) < 135)
    ) {
      onSceneAction('002', 'filter_glare_002');
    }

    // Xícara 005: Dragging Pano Bordô over sticky sugar spreads stain & tears napkin
    if (
      draggingId === 'pano' &&
      dramaturgia.activeEpisodeId === '005' &&
      !rt.scene005NapkinTorn &&
      distanceBetween(dragged, { x: 480, y: 345 }) < 115
    ) {
      onSceneAction('005', 'wipe_sugar_005');
    }

    setDraggingId(null);
  };

  const handleWheel = (e: React.WheelEvent, id: TableObjectId) => {
    e.preventDefault();
    setSelectedId(id);
    const step = e.deltaY > 0 ? 15 : -15;
    onRotateObject(id, step);
    if (id === 'colher' && dramaturgia.activeEpisodeId === '002') {
      onSceneAction('002', 'inspect_spoon_002');
    } else if (id === 'xicara' && dramaturgia.activeEpisodeId === '006') {
      onSceneAction('006', 'rotate_contrast_cup_006');
    } else if (id === 'espelho' && dramaturgia.activeEpisodeId === '006') {
      onSceneAction('006', 'align_smudged_mirror_006');
    }
  };

  const selectedObj = objects[selectedId === 'planta' && !jardineiraArrived ? 'xicara' : selectedId];
  const activeManifestations = Object.values(snapshot.manifestations).filter(
    (m) =>
      m.active &&
      m.id !== 'segunda_sombra' &&
      (jardineiraArrived || (m.id !== 'sombra_florida' && m.id !== 'manifestacao_floral'))
  );
  const registrableId =
    !jardineiraArrived &&
    (snapshot.registrableManifestation === 'sombra_florida' ||
      snapshot.registrableManifestation === 'manifestacao_floral')
      ? null
      : snapshot.registrableManifestation;

  const activeEp = dramaturgia.activeEpisodeId;
  const activeEpCompleted = dramaturgia.completedEpisodes.includes(activeEp);
  const nextEpId = getNextEpisodeId(activeEp);
  const nextEp = nextEpId ? getEpisode(nextEpId) : null;

  const show001EmptyCupPrompt =
    activeEp === '001' && !rt.scene001FirstCoffeeServed && objects.xicara.fill < 0.25;

  const show001SteamHotspot =
    activeEp === '001' &&
    rt.scene001FirstCoffeeServed &&
    !rt.scene001SteamStairsObserved &&
    objects.xicara.fill > 0.25 &&
    objects.xicara.heat > 0.35;

  const show001ReturnToSalaCue =
    activeEp === '001' && rt.scene001SteamStairsObserved && !rt.cellarDoorDiscovered;

  const show002ReflectionLens =
    activeEp === '002' &&
    !activeEpCompleted &&
    (selectedId === 'colher' || rt.scene002SpoonInspected || rt.scene002GlareFiltered);

  const show004SecondCupPanel = activeEp === '004' && !activeEpCompleted;
  const show005MaskPanel = activeEp === '005' && !activeEpCompleted;
  const show006ContrastPanel = activeEp === '006' && !activeEpCompleted;
  const show007TablePanel = activeEp === '007' && !activeEpCompleted;
  const show014MarkPanel = activeEp === '014' && !activeEpCompleted;

  const showSameRoomNextPrompt =
    !isSandbox &&
    activeEpCompleted &&
    Boolean(nextEp) &&
    activeEp !== '001' &&
    activeEp !== '002' &&
    activeEp !== '003' &&
    activeEp !== '014';

  const freeCompositionObservation = useMemo(() => {
    if (snapshot.mirrorLit && snapshot.totalLight.xicara > 0.35) {
      return 'O feixe do espelho atravessa a mesa e encontra a borda da xícara.';
    }
    if (!objects.vela.active) {
      return 'Sem a chama da vela, a segunda sombra da colher aparece mais nítida na madeira.';
    }
    if (objects.pano.active) {
      return 'O pano estendido amortece a luz sobre a mesa e cria uma zona de sombra calma.';
    }
    return 'Os objetos repousam onde você os deixou. Nada aqui exige conclusão.';
  }, [snapshot.mirrorLit, snapshot.totalLight.xicara, objects.vela.active, objects.pano.active]);

  const visibleTableIds = TABLE_OBJECT_IDS.filter((id) => id !== 'planta' || jardineiraArrived);

  const bulePct = Math.round(objects.bule.fill * 100);

  return (
    <section
      aria-label="A Mesa Viva"
      className="relative h-full w-full overflow-hidden bg-[#0c0806] flex items-center justify-center pt-14"
    >
      {/* Full-bleed atmospheric surround */}
      <img
        src={ASSETS.mesa}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover opacity-22 scale-105 pointer-events-none select-none"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 52%, rgba(12, 8, 5, 0.2) 45%, rgba(8, 5, 3, 0.92) 100%)',
        }}
      />

      {/* Centered aspect-locked 4:3 tabletop stage */}
      <div
        ref={stageRef}
        data-testid="mesa-stage"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative w-full h-full max-w-[1320px] max-h-[990px] aspect-[4/3] overflow-hidden select-none shadow-[0_0_90px_rgba(0,0,0,0.9)]"
      >
        {/* LAYER 1 — TABLETOP BACKDROP */}
        <img
          src={ASSETS.mesa}
          alt="Mesa de madeira envelhecida junto à janela chuvosa da cafeteria"
          referrerPolicy="no-referrer"
          draggable={false}
          data-layer="table-backdrop"
          className="absolute inset-0 h-full w-full object-cover pointer-events-none"
        />

        {/* LAYER 2 — LIVE LIGHTING, SHADOWS & STEAM EFFECTS CANVAS */}
        <canvas
          ref={canvasRef}
          width={TABLE_WIDTH}
          height={TABLE_HEIGHT}
          data-layer="table-effects"
          className="absolute inset-0 h-full w-full pointer-events-none"
          aria-hidden="true"
        />

        {/* LAYER 3 — INTERACTIVE TABLE OBJECTS (true transparent RGBA sprites!) */}
        {visibleTableIds.map((id) => {
          const obj = objects[id];
          const isSelected = selectedObj.id === id;
          const isDragging = draggingId === id;
          const leftPct = (obj.x / TABLE_WIDTH) * 100;
          const topPct = (obj.y / TABLE_HEIGHT) * 100;

          return (
            <button
              key={id}
              type="button"
              data-testid={`table-obj-${id}`}
              aria-label={`${obj.name} — ${obj.subtitle}`}
              onPointerDown={(e) => handlePointerDown(e, id)}
              onWheel={(e) => handleWheel(e, id)}
              onDoubleClick={() => {
                if (id === 'vela') {
                  cafeAudio.playMaterialTouch('wax');
                  if (activeEp === '002' && !rt.scene002GlareFiltered) {
                    onToggleActive('vela');
                    onSceneAction('002', 'filter_glare_002');
                  } else {
                    onToggleActive('vela');
                  }
                } else if (id === 'pano') {
                  cafeAudio.playMaterialTouch('cloth');
                  if (activeEp === '002' && !rt.scene002GlareFiltered) {
                    onSceneAction('002', 'filter_glare_002');
                  } else {
                    onToggleActive('pano');
                  }
                } else if (id === 'papel' && registrableId) {
                  onRegisterManifestation(registrableId);
                }
              }}
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                transform: `translate(-50%, -50%) scale(${isDragging ? 1.07 : 1})`,
                zIndex: isDragging ? 30 : isSelected ? 20 : id === 'papel' || id === 'pano' ? 8 : 12,
              }}
              className={`absolute flex flex-col items-center justify-center rounded-full bg-transparent border-0 p-0 transition-transform duration-100 touch-none ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              <TableObjectArt
                obj={obj}
                selected={isSelected}
                lightLevel={snapshot.totalLight[id]}
                steamAmount={id === 'espelho' ? snapshot.steamExposure.espelho : 0}
                starryActive={id === 'xicara' && snapshot.manifestations.ceu_na_xicara.active}
                inscriptionActive={id === 'espelho' && snapshot.manifestations.inscricao_vapor.active}
                clothStained={id === 'pano' && rt.clothStained}
                clothTorn={id === 'pano' && rt.scene005NapkinTorn}
                glareActive={id === 'colher' && rt.scene002GlareActive && !rt.scene002GlareFiltered}
                contrastCupMode={id === 'xicara' && activeEp === '006'}
                hairlineCrack={id === 'xicara' && (rt.scene006HairlineCrackHeard || activeEp === '014')}
                mirrorSmudged={id === 'espelho' && activeEp === '006' && !rt.scene006MirrorSmudgeAligned}
                blackLidOn={id === 'xicara' && activeEp === '007' && !rt.scene007BlackLidRemoved}
              />
              {isSelected && (
                <span className="mt-0.5 px-2 py-0.5 text-[11px] font-medium tracking-wide text-[#f4e8d1] bg-[#140c08]/92 border border-[#c9974f]/40 rounded-sm whitespace-nowrap pointer-events-none">
                  {obj.name}
                </span>
              )}
            </button>
          );
        })}

        {/* LAYER 3B — RETURNING PERSONAL OBJECTS PHYSICALLY PLACED ON THE TABLETOP / SIDE TABLE (§3) */}
        {tabletopPersonalObjects.length > 0 && (
          <div
            data-testid="mesa-returning-objects"
            aria-label="Objetos pessoais dispostos sobre a mesa"
            className="absolute right-3 bottom-24 z-15 flex flex-col items-end gap-1.5 pointer-events-auto"
          >
            {tabletopPersonalObjects.map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`mesa-personal-obj-${item.id}`}
                onClick={() => {
                  cafeAudio.playPaperRustle();
                  onOpenPersonalStorage?.('gaveta');
                }}
                title={`${item.title} (${item.materialStateLabel}) — clique para examinar ou mudar de lugar`}
                className="flex items-center gap-2 px-2.5 py-1.5 bg-[#150e0a]/90 hover:bg-[#231710] border border-[#c8964e]/35 rounded-sm shadow-[0_8px_20px_rgba(0,0,0,0.72)] cursor-pointer text-left max-w-[220px]"
              >
                <span className="shrink-0">
                  {item.category === 'frasco' ? (
                    <LabeledJarPropArt label={item.title} className="w-8 h-9" />
                  ) : item.category === 'carta' ? (
                    <EnvelopePropArt
                      state={
                        item.sealBroken
                          ? 'broken_seal'
                          : item.sealed
                            ? 'sealed'
                            : item.visualState === 'folded'
                              ? 'folded'
                              : 'open'
                      }
                      className="w-9 h-7"
                    />
                  ) : (
                    <LoosePaperPropArt
                      foldLevel={item.visualState === 'folded' ? 1 : 0}
                      className="w-7 h-8"
                    />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-medium text-[#efe0c4] truncate">
                    {item.title}
                  </span>
                  <span className="block text-[10px] text-[#b49d7d] truncate">
                    {item.materialStateLabel}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}

        {/* LAYER 3C — SUBTLE OPTICAL DISCOVERY CUES EMERGING NATURALLY ON THE TABLETOP (§2) */}
        {opticalDiscoveries.length > 0 && !workshopOpen && (
          <div
            data-testid="mesa-optical-discoveries"
            className="absolute left-3 top-16 z-15 flex flex-col gap-1.5 max-w-[260px] pointer-events-none"
          >
            {opticalDiscoveries.slice(0, 2).map((disc) => (
              <div
                key={disc.id}
                className="px-3 py-2 bg-[#130c08]/86 border rounded-sm shadow-[0_8px_22px_rgba(0,0,0,0.7)]"
                style={{ borderColor: `${disc.accentHex}66` }}
              >
                <p
                  className="text-[10px] uppercase tracking-[0.18em] font-medium"
                  style={{ color: disc.accentHex }}
                >
                  {disc.title}
                </p>
                <p className="mt-0.5 text-[11px] italic text-[#dfcfb4] leading-snug">
                  {disc.poeticCue}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* LAYER 4 — LIVED IN-SCENE DIEGETIC STATIONS (001, 002, 004, 005, 006, 007) */}
        {/* Scene 001: Empty first cup awaits O Bode */}
        {show001EmptyCupPrompt && (
          <div className="absolute top-16 left-4 z-25 max-w-xs px-4 py-3 bg-[#140d09]/92 border border-[#c8964e]/40 rounded-sm shadow-[0_14px_34px_rgba(0,0,0,0.82)]">
            <p className="text-xs text-[#efe2c8] leading-relaxed">
              A primeira xícara está vazia sobre a madeira. Converse com O Bode na Sala para aceitar o primeiro café.
            </p>
            <button
              type="button"
              onClick={() => onSelectPerspective('sala')}
              className="mt-2.5 px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
            >
              Voltar à Sala e encontrar O Bode
            </button>
          </div>
        )}

        {/* Scene 001: Clickable ethereal steam staircase right above hot cup */}
        {show001SteamHotspot && (
          <button
            type="button"
            data-testid="mesa-steam-stairs-hotspot"
            onClick={() => onSceneAction('001', 'observe_steam_stairs')}
            style={{
              left: `${((objects.xicara.x + 18) / TABLE_WIDTH) * 100}%`,
              top: `${((objects.xicara.y - 92) / TABLE_HEIGHT) * 100}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-25 px-3 py-1.5 text-xs italic text-[#f5ead4] bg-[#140d09]/88 hover:bg-[#241810] border border-[#e2c288]/55 rounded-sm shadow-[0_8px_24px_rgba(0,0,0,0.75)] cursor-pointer whitespace-nowrap"
          >
            Observar degraus no vapor
          </button>
        )}

        {show001ReturnToSalaCue && (
          <div className="absolute top-16 right-4 z-25 max-w-xs px-4 py-3 bg-[#140d09]/92 border border-[#d49b4b]/45 rounded-sm shadow-[0_14px_34px_rgba(0,0,0,0.82)]">
            <p className="text-xs text-[#efe2c8] leading-relaxed">
              O vapor desenhou degraus estreitos apontando para o fundo da Sala.
            </p>
            <button
              type="button"
              onClick={() => onSelectPerspective('sala')}
              className="mt-2.5 px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
            >
              Olhar o fundo da Sala
            </button>
          </div>
        )}

        {/* Scene 002: Diegetic Reflection Comparison Plate (Coffee vs. Polished Spoon) */}
        {show002ReflectionLens && (
          <aside
            data-testid="scene-002-reflection-lens"
            aria-label="Comparação de reflexos entre café e colher"
            className="absolute left-3 top-16 z-25 w-72 bg-[#140d09]/94 border border-[#c8964e]/45 rounded-sm p-4 shadow-[0_16px_42px_rgba(0,0,0,0.86)]"
          >
            <p className="text-[11px] tracking-widest text-[#d49b4b] uppercase">
              {rt.scene002GlareFiltered ? 'Luz Filtrada · Contraste Real' : 'Lâmpada Branca Excessiva'}
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <div className="p-2.5 bg-[#0e0906] border border-[#c8964e]/25 rounded-sm text-center">
                <svg viewBox="0 0 64 64" className="w-12 h-12 mx-auto" aria-hidden="true">
                  <defs>
                    <radialGradient id="coffeeMeniscus002" cx="46%" cy="42%" r="54%">
                      <stop offset="0%" stopColor="#2c1d13" />
                      <stop offset="68%" stopColor="#140c07" />
                      <stop offset="100%" stopColor="#090604" />
                    </radialGradient>
                  </defs>
                  <circle cx="32" cy="32" r="26" fill="url(#coffeeMeniscus002)" stroke="#7d5830" strokeWidth="1.2" />
                  <path d="M16 24 A18 18 0 0 1 40 15" stroke="#d8b579" strokeWidth="1.1" fill="none" opacity="0.55" strokeLinecap="round" />
                  <ellipse cx="32" cy="34" rx="13" ry="6" fill="none" stroke="#c89b56" strokeWidth="0.7" opacity="0.32" />
                  <path d="M22 40 C26 37, 38 37, 42 40" stroke="#9e8564" strokeWidth="0.8" fill="none" opacity="0.45" />
                </svg>
                <p className="mt-1 text-[11px] font-medium text-[#ede0c8]">No Café</p>
                <p className="text-[10px] text-[#b4a083]">Superfície serena</p>
              </div>

              <div
                className={`p-2.5 rounded-sm text-center border ${
                  rt.scene002GlareFiltered
                    ? 'bg-[#171412] border-[#c8964e]/35'
                    : 'bg-[#1d2228] border-[#c5d3e3]/45'
                }`}
              >
                <svg viewBox="0 0 64 64" className="w-12 h-12 mx-auto" aria-hidden="true">
                  <defs>
                    <linearGradient id="spoonSpecular002" x1="18%" y1="12%" x2="82%" y2="88%">
                      <stop offset="0%" stopColor={rt.scene002GlareFiltered ? '#4a433a' : '#eef4fa'} />
                      <stop offset="48%" stopColor={rt.scene002GlareFiltered ? '#2a241e' : '#9aa7b5'} />
                      <stop offset="100%" stopColor={rt.scene002GlareFiltered ? '#181410' : '#4a5562'} />
                    </linearGradient>
                  </defs>
                  <ellipse
                    cx="32"
                    cy="32"
                    rx="19"
                    ry="25"
                    fill="url(#spoonSpecular002)"
                    stroke={rt.scene002GlareFiltered ? '#8c765a' : '#cfdbe8'}
                    strokeWidth="1.2"
                  />
                  {rt.scene002GlareFiltered ? (
                    <>
                      <path d="M22 24 C26 19, 38 19, 42 24" stroke="#d8be92" strokeWidth="0.9" fill="none" opacity="0.48" />
                      <ellipse cx="32" cy="34" rx="10" ry="13" fill="none" stroke="#a69074" strokeWidth="0.7" opacity="0.38" />
                    </>
                  ) : (
                    <>
                      <path d="M20 20 L44 38" stroke="#ffffff" strokeWidth="2.4" opacity="0.78" strokeLinecap="round" />
                      <path d="M24 14 L46 30" stroke="#e4effa" strokeWidth="1.1" opacity="0.55" strokeLinecap="round" />
                      <path d="M18 36 C25 44, 39 44, 46 36" stroke="#242c35" strokeWidth="1.4" fill="none" opacity="0.65" />
                    </>
                  )}
                </svg>
                <p className="mt-1 text-[11px] font-medium text-[#ede0c8]">Na Colher</p>
                <p className="text-[10px] text-[#b4a083]">
                  {rt.scene002GlareFiltered ? 'Metal sem disfarce' : 'Brilho tenso'}
                </p>
              </div>
            </div>

            {!rt.scene002SpoonInspected ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs italic text-[#cbb89b] leading-snug">
                  “Máscara também brilha quando está bem polida.” Toque ou gire a Colher de Prata na
                  mesa para examinar o sorriso tenso.
                </p>
                <button
                  type="button"
                  data-testid="scene-002-inspect-spoon"
                  onClick={() => onSceneAction('002', 'inspect_spoon_002')}
                  className="w-full px-3 py-1.5 text-xs font-medium text-[#f4e7cf] bg-[#2a1d13] hover:bg-[#3a2819] border border-[#c8964e]/45 rounded-sm cursor-pointer"
                >
                  Inspecionar o reflexo na Colher de Prata
                </button>
              </div>
            ) : !rt.scene002GlareFiltered ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs italic text-[#cbb89b] leading-snug">
                  O reflexo na colher sorri tenso sob a lâmpada fria. Arraste o Pano Bordô ou filtre
                  o clarão para ver o contraste real.
                </p>
                <button
                  type="button"
                  data-testid="scene-002-filter-cloth"
                  onClick={() => onSceneAction('002', 'filter_glare_002')}
                  className="w-full px-3 py-1.5 text-xs font-medium text-[#f4e7cf] bg-[#4a1a21] hover:bg-[#61232c] border border-[#c8964e]/45 rounded-sm cursor-pointer"
                >
                  Filtrar clarão com o Pano Bordô
                </button>
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                <p className="text-xs italic text-[#e5d2b2] leading-snug">
                  O brilho excessivo cedeu. O pano conserva a mancha escura e os dois reflexos se aproximam.
                </p>
                <button
                  type="button"
                  data-testid="scene-002-compare-confirm"
                  onClick={() => onSceneAction('002', 'compare_reflections_002')}
                  className="w-full px-3 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                >
                  Reconhecer o contraste real
                </button>
              </div>
            )}
          </aside>
        )}

        {/* Scene 004: A Sombra no Outro — Second Cup Alternating Faces + Black Cat */}
        {show004SecondCupPanel && (
          <aside
            data-testid="scene-004-second-cup-panel"
            aria-label="Segunda Xícara e Cadeira Vazia"
            className="absolute right-3 top-16 z-25 w-76 bg-[#140d09]/95 border border-[#c8964e]/45 rounded-sm p-4 shadow-[0_16px_42px_rgba(0,0,0,0.88)] space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] tracking-widest text-[#d49b4b] uppercase">
                004 · Segunda Xícara
              </p>
              <span className="text-[10px] italic text-[#bfa98a]">Gato preto sob a mesa</span>
            </div>
            <p className="text-xs italic text-[#e0c8a0]">
              “Culpa é palavra fácil. Espelho dá mais trabalho.”
            </p>
            <div className="p-2.5 bg-[#0e0906] border border-[#c8964e]/25 rounded-sm text-xs text-[#e8dcc5] leading-relaxed">
              {rt.scene004ReflectionPhase === 0 &&
                'Diante da cadeira vazia, a segunda xícara não reflete o teto. Incline-se para olhar a superfície escura.'}
              {rt.scene004ReflectionPhase === 1 &&
                'Reflexo 1/3: A cadeira range. Na superfície escura surge o rosto de alguém que você desprezou.'}
              {rt.scene004ReflectionPhase === 2 &&
                'Reflexo 2/3: O líquido alterna devagar e devolve o semblante de alguém que você invejou.'}
              {rt.scene004ReflectionPhase >= 3 &&
                'Reflexo 3/3: Entre as imagens alheias, emerge um traço inconfundivelmente seu.'}
            </div>
            {rt.scene004ReflectionPhase < 3 ? (
              <button
                type="button"
                data-testid="scene-004-inspect-cup"
                onClick={() => onSceneAction('004', 'inspect_second_cup_004')}
                className="w-full px-3 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
              >
                {rt.scene004ReflectionPhase === 0
                  ? 'Olhar o reflexo da Segunda Xícara'
                  : `Observar próximo reflexo (${rt.scene004ReflectionPhase}/3)`}
              </button>
            ) : (
              <button
                type="button"
                data-testid="scene-004-compare-cups"
                onClick={() => onSceneAction('004', 'compare_two_cups_004')}
                className="w-full px-3 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
              >
                Comparar as duas xícaras
              </button>
            )}
          </aside>
        )}

        {/* Scene 005: A Bondade como Máscara — Sugar Stain, "Sim" Slate, Free Sweetening Choice */}
        {show005MaskPanel && (
          <aside
            data-testid="scene-005-mask-panel"
            aria-label="Açúcar derramado e lousa"
            className="absolute right-3 top-16 z-25 w-76 bg-[#140d09]/95 border border-[#c8964e]/45 rounded-sm p-4 shadow-[0_16px_42px_rgba(0,0,0,0.88)] space-y-2.5"
          >
            <p className="text-[11px] tracking-widest text-[#d49b4b] uppercase">
              005 · A Bondade como Máscara
            </p>
            <p className="text-xs italic text-[#e0c8a0]">
              “Açúcar depois da verdade é tempero. Antes dela, é esconderijo.”
            </p>

            {/* Miniature Chalkboard of "Sim" */}
            <div className="p-2.5 bg-[#101213] border border-[#544029] rounded-sm text-center">
              <p className="text-[10px] uppercase tracking-widest text-[#888b8d]">Lousa da Mesa</p>
              {!rt.scene005ChalkSimsErased ? (
                <p className="mt-1 font-display text-sm tracking-widest text-[#dfd8c7]">
                  Sim · Sim · Sim · Sim
                </p>
              ) : (
                <p className="mt-1 text-xs italic text-[#9da2a5]">
                  Pó de giz apagado. Espaço limpo para responder de verdade.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              {!rt.scene005NapkinTorn && (
                <button
                  type="button"
                  data-testid="scene-005-wipe-sugar"
                  onClick={() => onSceneAction('005', 'wipe_sugar_005')}
                  className="w-full px-3 py-1.5 text-xs text-[#f2e4cc] bg-[#2a1b11] hover:bg-[#3a2618] border border-[#c8964e]/40 rounded-sm cursor-pointer"
                >
                  Passar guardanapo no açúcar grudento
                </button>
              )}
              {!rt.scene005ChalkSimsErased && (
                <button
                  type="button"
                  data-testid="scene-005-erase-sims"
                  onClick={() => onSceneAction('005', 'erase_sims_005')}
                  className="w-full px-3 py-1.5 text-xs text-[#f2e4cc] bg-[#2a1b11] hover:bg-[#3a2618] border border-[#c8964e]/40 rounded-sm cursor-pointer"
                >
                  Apagar os “Sim” com o apagador
                </button>
              )}
              {rt.scene005NapkinTorn && rt.scene005ChalkSimsErased && (
                <div className="pt-1 space-y-1.5">
                  <p className="text-[11px] text-[#cbb694]">
                    Ao longe, numa mesa baixa, um guardanapo pequeno segue dobrado. Como prefere seu café agora?
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="scene-005-drink-pure"
                      onClick={() => onSceneAction('005', 'choose_sweetener_005', 'pure')}
                      className="px-2.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                    >
                      Beber puro
                    </button>
                    <button
                      type="button"
                      data-testid="scene-005-drink-sweetened"
                      onClick={() => onSceneAction('005', 'choose_sweetener_005', 'sweetened')}
                      className="px-2.5 py-1.5 text-xs font-medium text-[#f2e4cc] bg-[#2c1c12] hover:bg-[#3e281a] border border-[#c8964e]/45 rounded-sm cursor-pointer"
                    >
                      Adoçar agora
                    </button>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Scene 006: A Sombra do Iluminado — Contrast Cup, Smudged Mirror, Vinyl Scratch & Hairline Crack */}
        {show006ContrastPanel && (
          <aside
            data-testid="scene-006-contrast-panel"
            aria-label="Xícara branca por fora e escura por dentro"
            className="absolute right-3 top-16 z-25 w-76 bg-[#140d09]/95 border border-[#c8964e]/45 rounded-sm p-4 shadow-[0_16px_42px_rgba(0,0,0,0.88)] space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] tracking-widest text-[#d49b4b] uppercase">
                006 · Sombra do Iluminado
              </p>
              <span className="text-[10px] italic text-[#bfa98a]">
                {rt.scene006VinylScratchStopped ? 'Vinil em silêncio' : 'Vinil arranhando…'}
              </span>
            </div>
            <p className="text-xs italic text-[#e0c8a0]">
              “Disciplina não é mutilar o fogo. É construir uma lareira.”
            </p>
            <div className="space-y-1.5">
              {!rt.scene006ContrastCupRotated && (
                <button
                  type="button"
                  data-testid="scene-006-rotate-cup"
                  onClick={() => onSceneAction('006', 'rotate_contrast_cup_006')}
                  className="w-full px-3 py-1.5 text-xs text-[#f2e4cc] bg-[#2a1b11] hover:bg-[#3a2618] border border-[#c8964e]/40 rounded-sm cursor-pointer"
                >
                  Girar a xícara branca por fora / escura por dentro
                </button>
              )}
              {!rt.scene006MirrorSmudgeAligned && (
                <button
                  type="button"
                  data-testid="scene-006-align-mirror"
                  onClick={() => onSceneAction('006', 'align_smudged_mirror_006')}
                  className="w-full px-3 py-1.5 text-xs text-[#f2e4cc] bg-[#2a1b11] hover:bg-[#3a2618] border border-[#c8964e]/40 rounded-sm cursor-pointer"
                >
                  Alinhar o espelho manchado
                </button>
              )}
              {rt.scene006ContrastCupRotated && rt.scene006MirrorSmudgeAligned && (
                <button
                  type="button"
                  data-testid="scene-006-hold-cup"
                  onClick={() => onSceneAction('006', 'hold_cup_both_hands_006')}
                  className="w-full px-3 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                >
                  Segurar a xícara quente com as duas mãos
                </button>
              )}
            </div>
          </aside>
        )}

        {/* Scene 007: A Porta do Porão — Black Lid & Rusty Key on Tabletop */}
        {show007TablePanel && (
          <aside
            data-testid="scene-007-table-panel"
            aria-label="Tampa preta e chave enferrujada"
            className="absolute right-3 top-16 z-25 w-76 bg-[#140d09]/95 border border-[#c8964e]/45 rounded-sm p-4 shadow-[0_16px_42px_rgba(0,0,0,0.88)] space-y-2.5"
          >
            <p className="text-[11px] tracking-widest text-[#d49b4b] uppercase">
              007 · A Porta do Porão
            </p>
            <p className="text-xs italic text-[#e0c8a0]">
              “A sombra não arromba a casa quando encontra uma porta.”
            </p>
            <div className="space-y-1.5">
              <button
                type="button"
                data-testid="scene-007-toggle-lid"
                onClick={() => onSceneAction('007', 'toggle_black_lid_007')}
                className="w-full px-3 py-1.5 text-xs text-[#f2e4cc] bg-[#2a1b11] hover:bg-[#3a2618] border border-[#c8964e]/40 rounded-sm cursor-pointer"
              >
                {rt.scene007BlackLidRemoved
                  ? 'Recolocar tampa preta sobre o café'
                  : 'Levantar tampa preta e observar o vapor'}
              </button>
              {!rt.scene007RustyKeyTaken ? (
                <button
                  type="button"
                  data-testid="scene-007-pickup-key"
                  onClick={() => onSceneAction('007', 'pickup_rusty_key_007')}
                  className="w-full px-3 py-1.5 text-xs text-[#f2e4cc] bg-[#2a1b11] hover:bg-[#3a2618] border border-[#c8964e]/40 rounded-sm cursor-pointer"
                >
                  Apanhar a chave enferrujada ao lado do pires
                </button>
              ) : (
                rt.scene007DarkSteamObserved && (
                  <button
                    type="button"
                    data-testid="scene-007-go-limiar"
                    onClick={() => onSelectPerspective('limiar')}
                    className="w-full px-3 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                  >
                    Ir até a Porta do Porão (Limiar)
                  </button>
                )
              )}
            </div>
          </aside>
        )}

        {/* Scene 014: A Marca na Xícara — Ceramic Chip & Honest Orientation Choice */}
        {show014MarkPanel && (
          <aside
            data-testid="scene-014-mark-panel"
            aria-label="Xícara 014 — A Marca na Xícara"
            className="absolute right-3 top-16 z-25 w-76 bg-[#140d09]/95 border border-[#c8964e]/45 rounded-sm p-4 shadow-[0_16px_42px_rgba(0,0,0,0.88)] space-y-2.5"
          >
            <p className="text-[11px] tracking-widest text-[#d49b4b] uppercase">
              014 · A Marca na Xícara
            </p>
            <p className="text-xs italic text-[#e0c8a0]">
              “A cicatriz tem memória. Não tem coroa.”
            </p>
            <p className="text-xs text-[#d7c8ae] leading-relaxed">
              {!rt.scene014MarkExamined
                ? 'A cerâmica tem uma pequena lasca na borda e uma linha fina descendo pelo esmalte. Ainda segura o café quente sem vazar.'
                : 'Você pode girar a xícara (também pelos botões Girar − / + ou teclas Q / E) para beber pelo lado intacto ou manter a marca diante dos olhos.'}
            </p>

            {!rt.scene014MarkExamined ? (
              <button
                type="button"
                data-testid="scene-014-examine-btn"
                onClick={() => onSceneAction('014', 'examine_mark_014')}
                className="w-full px-3 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
              >
                Observar a lasca e a fissura na borda
              </button>
            ) : (
              <div className="space-y-1.5 pt-0.5">
                <button
                  type="button"
                  data-testid="scene-014-intact-btn"
                  onClick={() => onSceneAction('014', 'choose_cup_facing_014', 'intact_toward_self')}
                  className="w-full px-3 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                >
                  Girar para beber pelo lado intacto
                </button>
                <button
                  type="button"
                  data-testid="scene-014-mark-btn"
                  onClick={() => onSceneAction('014', 'choose_cup_facing_014', 'mark_toward_self')}
                  className="w-full px-3 py-1.5 text-xs font-medium text-[#f2e4cc] bg-[#2a1b11] hover:bg-[#3a2618] border border-[#c8964e]/45 rounded-sm cursor-pointer"
                >
                  Manter a marca à vista
                </button>
              </div>
            )}
          </aside>
        )}

        {/* Calm Continuation Prompt after completing a Mesa Viva episode */}
        {showSameRoomNextPrompt && nextEp && (
          <div
            data-testid="mesa-continue-night-cue"
            className="absolute top-16 right-4 z-25 max-w-xs px-4 py-3 bg-[#140d09]/94 border border-[#d49b4b]/50 rounded-sm shadow-[0_14px_34px_rgba(0,0,0,0.85)]"
          >
            {dramaturgia.activeEpisodeId === '001' ||
            dramaturgia.activeEpisodeId === '002' ||
            dramaturgia.activeEpisodeId === '003' ? (
              <>
                <p className="text-[11px] uppercase tracking-wider text-[#c99b56]">
                  Visita concluída
                </p>
                <p className="mt-1 text-xs text-[#efe2c8] leading-relaxed">
                  Você pode permanecer à mesa ou partir da cafeteria quando desejar.
                </p>
                <button
                  type="button"
                  data-testid="mesa-advance-campaign-btn"
                  onClick={onAdvanceCampaignEpisode}
                  className="mt-2.5 px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                >
                  Partir da cafeteria
                </button>
              </>
            ) : (
              <>
                <p className="text-[11px] uppercase tracking-wider text-[#c99b56]">
                  A noite prossegue na mesa
                </p>
                <p className="mt-1 text-xs text-[#efe2c8] leading-relaxed">
                  Próxima xícara: {nextEp.codeLabel} — {nextEp.title}
                </p>
                <button
                  type="button"
                  data-testid="mesa-advance-campaign-btn"
                  onClick={onAdvanceCampaignEpisode}
                  className="mt-2.5 px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                >
                  Seguir para {nextEp.codeLabel}
                </button>
              </>
            )}
          </div>
        )}

        {/* Quiet poetic observation line at top edge */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-2xl w-[92%] pointer-events-none text-center">
          <div className="inline-block px-5 py-2 bg-[#120b07]/88 border border-[#c8964e]/25 rounded-sm shadow-[0_8px_24px_rgba(0,0,0,0.6)]">
            <p className="text-xs sm:text-sm italic text-[#e4d5bc] leading-snug">
              {activeManifestations.length > 0
                ? activeManifestations[activeManifestations.length - 1].hint
                : observation}
            </p>
          </div>
        </div>

        {/* Voluntary Free Composition bar (Sec. 8 — non-goal tabletop experimentation with undo / leave-as-is) */}
        {freeArrangementDirty && (
          <div
            data-testid="mesa-free-composition-bar"
            className="absolute bottom-[92px] left-1/2 -translate-x-1/2 z-20 max-w-2xl w-[94%] flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2 bg-[#140c08]/90 border border-[#c8964e]/30 rounded-sm shadow-[0_8px_22px_rgba(0,0,0,0.68)]"
          >
            <p className="text-[11px] italic text-[#d8c7a8] leading-snug">
              <span className="not-italic uppercase tracking-widest text-[10px] text-[#c79a58] mr-2">
                Composição livre
              </span>
              {freeCompositionObservation}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="mesa-undo-composition-btn"
                onClick={handleUndoFreeArrangement}
                className="px-2.5 py-1 text-[11px] text-[#e7d8bc] bg-[#24170f] hover:bg-[#332116] border border-[#c8964e]/35 rounded-sm cursor-pointer whitespace-nowrap"
              >
                Desfazer arranjo
              </button>
              <button
                type="button"
                data-testid="mesa-keep-composition-btn"
                onClick={handleKeepFreeArrangement}
                className="px-2.5 py-1 text-[11px] text-[#d5c3a3] bg-transparent hover:bg-[#24170f] border border-[#c8964e]/25 rounded-sm cursor-pointer whitespace-nowrap"
              >
                Deixar como está
              </button>
            </div>
          </div>
        )}

        {/* Contextual Diegetic Verb Dock at bottom edge */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 max-w-3xl w-[95%] pointer-events-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#150d08]/94 border border-[#c8964e]/35 rounded-sm shadow-[0_12px_32px_rgba(0,0,0,0.75)]">
            <div className="flex flex-col min-w-[160px]">
              <span className="font-display text-base font-semibold text-[#f3e5cb] leading-tight">
                {selectedObj.name}
              </span>
              <span className="text-xs text-[#bfa98a]">
                {selectedObj.id === 'vela' &&
                  (selectedObj.active ? 'Chama acesa · emite luz e calor' : 'Chama apagada · penumbra')}
                {selectedObj.id === 'xicara' &&
                  `${Math.round(selectedObj.fill * 100)}% cheia · ${
                    selectedObj.heat > 0.55 ? 'Fumegante' : 'Morna'
                  }${snapshot.manifestations.ceu_na_xicara.active ? ' · Reflete estrelas' : ''}`}
                {selectedObj.id === 'bule' &&
                  (bulePct < 8
                    ? 'Vazio · encha novamente na Bancada'
                    : `${bulePct}% de líquido quente · arraste sobre a xícara ou planta`)}
                {selectedObj.id === 'espelho' &&
                  `Ângulo ${Math.round(selectedObj.angle)}° · ${
                    snapshot.manifestations.inscricao_vapor.active
                      ? 'Inscrição revelada no vapor'
                      : snapshot.mirrorLit
                        ? 'Refletindo feixe de luz'
                        : 'Aguardando luz ou vapor'
                  }`}
                {selectedObj.id === 'pano' &&
                  `${selectedObj.active ? 'Estendido · bloqueia luz e vapor' : 'Dobrado · barreira direta'}${
                    rt.clothStained ? ' · guarda mancha escura' : ''
                  }`}
                {selectedObj.id === 'colher' &&
                  (dramaturgia.activeEpisodeId === '002' && !rt.scene002GlareFiltered
                    ? 'Brilho forte · gira para comparar o reflexo com o café'
                    : 'Sombra dupla · conserva a forma de um ramo')}
                {selectedObj.id === 'papel' &&
                  (selectedObj.inscribedId
                    ? `Registrado: ${MANIFESTATION_CATALOG[selectedObj.inscribedId].title}`
                    : registrableId
                      ? `Pronto para registrar: ${MANIFESTATION_CATALOG[registrableId].title}`
                      : 'Aproxime de uma sombra ou reflexo para registrar')}
                {selectedObj.id === 'planta' &&
                  `${selectedObj.fill >= 0.45 ? 'Terra úmida' : 'Terra seca'} · ${
                    selectedObj.maturation >= 0.65
                      ? 'Floresceu em ouro e marfim'
                      : snapshot.manifestations.sombra_florida.active
                        ? 'Sombra florida visível'
                        : 'Aguardando água, luz e correspondência'
                  }`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(selectedObj.id === 'xicara' ||
                selectedObj.id === 'espelho' ||
                selectedObj.id === 'colher' ||
                selectedObj.id === 'pano' ||
                selectedObj.id === 'papel') && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      cafeAudio.playMaterialTouch(selectedObj.material);
                      onRotateObject(selectedObj.id, -30);
                      if (selectedObj.id === 'colher' && activeEp === '002') {
                        onSceneAction('002', 'inspect_spoon_002');
                      } else if (selectedObj.id === 'xicara' && activeEp === '006') {
                        onSceneAction('006', 'rotate_contrast_cup_006');
                      } else if (selectedObj.id === 'espelho' && activeEp === '006') {
                        onSceneAction('006', 'align_smudged_mirror_006');
                      }
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#ede0c7] bg-[#251810] hover:bg-[#352317] border border-[#c8964e]/35 rounded-sm cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#d49b4b]" />
                    Girar −
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      cafeAudio.playMaterialTouch(selectedObj.material);
                      onRotateObject(selectedObj.id, 30);
                      if (selectedObj.id === 'colher' && activeEp === '002') {
                        onSceneAction('002', 'inspect_spoon_002');
                      } else if (selectedObj.id === 'xicara' && activeEp === '006') {
                        onSceneAction('006', 'rotate_contrast_cup_006');
                      } else if (selectedObj.id === 'espelho' && activeEp === '006') {
                        onSceneAction('006', 'align_smudged_mirror_006');
                      }
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#ede0c7] bg-[#251810] hover:bg-[#352317] border border-[#c8964e]/35 rounded-sm cursor-pointer whitespace-nowrap"
                  >
                    <RotateCw className="w-3.5 h-3.5 text-[#d49b4b]" />
                    Girar +
                  </button>
                </>
              )}

              {selectedObj.id === 'vela' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      cafeAudio.playMaterialTouch('wax');
                      if (activeEp === '002' && !rt.scene002GlareFiltered && selectedObj.active) {
                        onToggleActive('vela');
                        onSceneAction('002', 'filter_glare_002');
                      } else {
                        onToggleActive('vela');
                      }
                      setFreeArrangementDirty(true);
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    {selectedObj.active ? 'Apagar Vela' : 'Acender Vela'}
                  </button>
                  {selectedObj.active && activeEp === '012' && !portal1.saltRingDrawn && (
                    <button
                      type="button"
                      onClick={() => onPerformEpisodePrimary('012')}
                      className="px-3.5 py-1.5 text-xs font-medium text-[#f2e5cd] bg-[#2c1e14] hover:bg-[#3d291a] border border-[#d49b4b]/55 rounded-sm cursor-pointer whitespace-nowrap"
                    >
                      Traçar linha de sal e fogo
                    </button>
                  )}
                </>
              )}

              {selectedObj.id === 'xicara' && activeEp === '015' && !portal1.ropeCut && (
                <button
                  type="button"
                  onClick={() => onPerformEpisodePrimary('015')}
                  className="px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                >
                  Cortar corda com faca limpa
                </button>
              )}

              {selectedObj.id === 'pano' && (
                <button
                  type="button"
                  onClick={() => {
                    cafeAudio.playMaterialTouch('cloth');
                    if (activeEp === '002' && !rt.scene002GlareFiltered) {
                      onSceneAction('002', 'filter_glare_002');
                    } else {
                      onToggleActive('pano');
                    }
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#ede0c7] bg-[#4a1a21] hover:bg-[#61232c] border border-[#c8964e]/35 rounded-sm cursor-pointer whitespace-nowrap"
                >
                  <Shield className="w-3.5 h-3.5 text-[#e6b972]" />
                  {activeEp === '002' && !rt.scene002GlareFiltered
                    ? 'Filtrar Luz Excessiva'
                    : selectedObj.active
                      ? 'Dobrar Pano'
                      : 'Estender Pano'}
                </button>
              )}

              {selectedObj.id === 'bule' && (
                <>
                  {bulePct < 8 ? (
                    <button
                      type="button"
                      onClick={() => onSelectPerspective('bancada')}
                      className="px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                    >
                      Encher Bule na Bancada
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          cafeAudio.playPour();
                          onPourTarget('xicara');
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                      >
                        <Droplets className="w-3.5 h-3.5" />
                        Despejar na Xícara
                      </button>
                      {jardineiraArrived && (
                        <button
                          type="button"
                          onClick={() => {
                            cafeAudio.playPour();
                            onPourTarget('planta');
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#ede0c7] bg-[#2a3420] hover:bg-[#3a472c] border border-[#96ae78]/40 rounded-sm cursor-pointer whitespace-nowrap"
                        >
                          <Droplets className="w-3.5 h-3.5 text-[#a9c28b]" />
                          Regar Planta
                        </button>
                      )}
                    </>
                  )}
                </>
              )}

              {registrableId && (
                <button
                  type="button"
                  onClick={() => {
                    cafeAudio.playManifestationChime();
                    onRegisterManifestation(registrableId);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                >
                  <Feather className="w-3.5 h-3.5" />
                  {registeredIds.includes(registrableId)
                    ? 'Atualizar Registro'
                    : `Registrar: ${MANIFESTATION_CATALOG[registrableId].title}`}
                </button>
              )}

              <button
                type="button"
                data-testid="mesa-coffee-workshop-toggle"
                onClick={() => {
                  cafeAudio.playMaterialTouch('ceramic');
                  setWorkshopOpen((v) => !v);
                  setLivingPresenceOpen(false);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-sm border cursor-pointer whitespace-nowrap ${
                  workshopOpen
                    ? 'bg-[#d49b4b] text-[#150d08] border-[#d49b4b] font-medium'
                    : 'text-[#e3d2b6] bg-[#1e1712] hover:bg-[#2b2119] border-[#c8964e]/35'
                }`}
              >
                <Coffee className="w-3.5 h-3.5" />
                Oficina de Café
              </button>

              <button
                type="button"
                data-testid="mesa-overhead-lamp-toggle"
                onClick={() => {
                  cafeAudio.playLampFlicker();
                  onUpdateOpticalTable?.({ overheadOn: !opticalState.overheadOn });
                }}
                title="Alternar a lâmpada superior sobre o tampo"
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-sm border cursor-pointer whitespace-nowrap ${
                  opticalState.overheadOn
                    ? 'text-[#f0dfc0] bg-[#2a2117] hover:bg-[#3a2d1f] border-[#d49b4b]/45'
                    : 'text-[#b5a389] bg-[#16110d] hover:bg-[#241b14] border-[#c8964e]/25'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                {opticalState.overheadOn ? 'Lâmpada acesa' : 'Só vela/chuva'}
              </button>

              <button
                type="button"
                data-testid="mesa-optical-lab-toggle"
                onClick={() => {
                  cafeAudio.playUiTick();
                  setOpticalLabOpen((v) => !v);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-sm border cursor-pointer whitespace-nowrap ${
                  opticalLabOpen
                    ? 'bg-[#d49b4b] text-[#150d08] border-[#d49b4b] font-medium'
                    : 'text-[#e3d2b6] bg-[#1e1712] hover:bg-[#2b2119] border-[#c8964e]/35'
                }`}
              >
                <Lamp className="w-3.5 h-3.5" />
                Luz &amp; Sombra
              </button>

              <button
                type="button"
                data-testid="mesa-living-presence-toggle"
                onClick={() => {
                  cafeAudio.playUiTick();
                  setLivingPresenceOpen((v) => !v);
                  setWorkshopOpen(false);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-sm border cursor-pointer whitespace-nowrap ${
                  livingPresenceOpen
                    ? 'bg-[#d49b4b] text-[#150d08] border-[#d49b4b] font-medium'
                    : 'text-[#e3d2b6] bg-[#1e1712] hover:bg-[#2b2119] border-[#c8964e]/35'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Presença
              </button>

              {onOpenPersonalStorage && (
                <button
                  type="button"
                  data-testid="mesa-open-storage-btn"
                  onClick={() => {
                    cafeAudio.playPaperRustle();
                    onOpenPersonalStorage('gaveta');
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#e3d2b6] bg-[#1e1712] hover:bg-[#2b2119] border border-[#c8964e]/35 rounded-sm cursor-pointer whitespace-nowrap"
                >
                  <Archive className="w-3.5 h-3.5 text-[#d49b4b]" />
                  Gaveta
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* §1 — Direct Tabletop Artisanal Coffee Workshop Overlay */}
      {workshopOpen && (
        <aside
          data-testid="mesa-coffee-workshop-panel"
          aria-label="Oficina material de café sobre a mesa"
          className="fixed right-4 bottom-24 z-30 w-[min(94vw,430px)] max-h-[76vh] overflow-y-auto bg-[#140e0a]/97 border border-[#c8964e]/50 rounded-sm shadow-[0_22px_56px_rgba(0,0,0,0.92)] text-[#ead9bc]"
        >
          {/* Painterly tabletop coffee workshop header */}
          <div className="relative h-28 overflow-hidden border-b border-[#c8964e]/35">
            <img
              src={NEXT_STAGE_ASSETS.coffeeWorkshopTable}
              alt="Grãos, moedor de latão, água quente e porcelana sobre o carvalho"
              className="absolute inset-0 h-full w-full object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#140e0a] via-[#140e0a]/55 to-transparent" />
            <div className="relative z-10 h-full px-4 py-3 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.22em] text-[#d49b4b]">
                    Preparo artesanal sobre o carvalho
                  </p>
                  <h3 className="font-display text-lg font-semibold text-[#f5e8d0]">
                    Oficina de Café da Mesa
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Fechar oficina de café"
                  onClick={() => setWorkshopOpen(false)}
                  className="p-1 text-[#cbb694] hover:text-[#f5e9d4] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[11px] italic text-[#dfceb0] line-clamp-2">
                {workshopState.lastGestureNote}
              </p>
            </div>
          </div>

          <div className="p-4 space-y-3.5">
            {/* Step 1: Beans */}
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#c89a58] mb-1.5">
                1. Grãos na mesa
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {WORKSHOP_GRAINS.map((grain) => (
                  <button
                    key={grain}
                    type="button"
                    data-testid={`mesa-grain-${grain}`}
                    onClick={() => {
                      cafeAudio.playMaterialTouch('ceramic');
                      onSelectWorkshopGrain?.(grain);
                    }}
                    className={`px-2.5 py-1.5 text-[11px] text-left rounded-sm border cursor-pointer ${
                      workshopState.grain === grain
                        ? 'bg-[#362415] border-[#d49b4b] text-[#f6e8cf] font-medium'
                        : 'bg-[#1a120d] border-[#c8964e]/25 text-[#ccb99a] hover:bg-[#241911]'
                    }`}
                  >
                    {COFFEE_GRAIN_LABELS[grain].split(' (')[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2: Brass grinder */}
            <div className="p-2.5 bg-[#100a07] border border-[#c8964e]/25 rounded-sm flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.18em] text-[#c89a58]">
                  2. Moedor de latão
                </p>
                <p className="text-xs text-[#efe1c7] mt-0.5">
                  {describeGrindLevel(workshopState.grindFineness)} ({workshopState.grindFineness}%)
                  <span className="text-[#9e8b6f] ml-1.5">· {workshopState.grindTurns} voltas</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="mesa-grinder-coarser"
                  onClick={() => {
                    cafeAudio.playMaterialTouch('copper');
                    onCrankGrinder?.('coarser');
                  }}
                  className="px-2 py-1 text-[11px] text-[#e3d2b6] bg-[#241810] hover:bg-[#332217] border border-[#c8964e]/35 rounded-sm cursor-pointer"
                >
                  −
                </button>
                <button
                  type="button"
                  data-testid="mesa-grinder-turn"
                  onClick={() => {
                    cafeAudio.playMaterialTouch('copper');
                    onCrankGrinder?.('turn');
                  }}
                  className="px-2.5 py-1 text-[11px] font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                >
                  Girar manivela
                </button>
                <button
                  type="button"
                  data-testid="mesa-grinder-finer"
                  onClick={() => {
                    cafeAudio.playMaterialTouch('copper');
                    onCrankGrinder?.('finer');
                  }}
                  className="px-2 py-1 text-[11px] text-[#e3d2b6] bg-[#241810] hover:bg-[#332217] border border-[#c8964e]/35 rounded-sm cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* Step 3: Vessel & optional aroma */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.18em] text-[#c89a58] mb-1">
                  3. Recipiente
                </p>
                <div className="space-y-1">
                  {WORKSHOP_VESSELS.map((v) => (
                    <button
                      key={v}
                      type="button"
                      data-testid={`mesa-vessel-${v}`}
                      onClick={() => {
                        cafeAudio.playMaterialTouch('ceramic');
                        onSelectWorkshopVessel?.(v);
                      }}
                      className={`w-full px-2 py-1 text-[11px] text-left rounded-sm border cursor-pointer ${
                        workshopState.vessel === v
                          ? 'bg-[#362415] border-[#d49b4b] text-[#f6e8cf]'
                          : 'bg-[#1a120d] border-[#c8964e]/25 text-[#c8b596] hover:bg-[#241911]'
                      }`}
                    >
                      {COFFEE_VESSEL_LABELS[v]}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#c89a58]">
                    4. Aroma
                  </p>
                  <button
                    type="button"
                    data-testid="mesa-aroma-toggle"
                    onClick={() => {
                      cafeAudio.playUiTick();
                      onSetWorkshopAroma?.(workshopState.aroma, !workshopState.aromaInfusion);
                    }}
                    className="text-[10px] text-[#d8b579] underline cursor-pointer"
                  >
                    {workshopState.aromaInfusion ? 'Com infusão' : 'Puro'}
                  </button>
                </div>
                <div className="space-y-1">
                  {WORKSHOP_AROMAS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      data-testid={`mesa-aroma-${a}`}
                      onClick={() => {
                        cafeAudio.playUiTick();
                        onSetWorkshopAroma?.(a, true);
                      }}
                      className={`w-full px-2 py-1 text-[11px] text-left rounded-sm border cursor-pointer ${
                        workshopState.aromaInfusion && workshopState.aroma === a
                          ? 'bg-[#362415] border-[#d49b4b] text-[#f6e8cf]'
                          : 'bg-[#1a120d] border-[#c8964e]/25 text-[#c8b596] hover:bg-[#241911]'
                      }`}
                    >
                      {COFFEE_AROMA_LABELS[a]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Step 4: Direct physical gestures on the cup */}
            <div className="p-3 bg-[#100a07] border border-[#c8964e]/30 rounded-sm space-y-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#c89a58] uppercase tracking-[0.16em] text-[10px]">
                  5. Na xícara agora
                </span>
                <span className="text-[#ead9bc] tabular-nums">
                  {Math.round(objects.xicara.fill * 100)}% · {describeHeatLevel(objects.xicara.heat)} ·{' '}
                  {(objects.xicara.sugarScoops ?? 0) === 0
                    ? 'sem açúcar'
                    : `${objects.xicara.sugarScoops} colh. (${objects.xicara.stirred ? 'mexido' : 'no fundo'})`}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  data-testid="mesa-workshop-pour-btn"
                  onClick={() => {
                    cafeAudio.playPour();
                    onPourWorkshopCup?.();
                  }}
                  className="px-2 py-1.5 text-[11px] font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                >
                  Despejar água
                </button>
                <button
                  type="button"
                  data-testid="mesa-workshop-sugar-btn"
                  onClick={() => {
                    cafeAudio.playMaterialTouch('ceramic');
                    onAddWorkshopSugar?.();
                  }}
                  className="px-2 py-1.5 text-[11px] text-[#efe0c4] bg-[#241810] hover:bg-[#342317] border border-[#c8964e]/35 rounded-sm cursor-pointer"
                >
                  + Açúcar
                </button>
                <button
                  type="button"
                  data-testid="mesa-workshop-stir-btn"
                  onClick={() => {
                    cafeAudio.playMaterialTouch('silver');
                    onStirWorkshopCup?.();
                  }}
                  className="px-2 py-1.5 text-[11px] text-[#efe0c4] bg-[#241810] hover:bg-[#342317] border border-[#c8964e]/35 rounded-sm cursor-pointer"
                >
                  Mexer colher
                </button>
              </div>
            </div>

            {/* Step 5: Generate recipe from performed prep & Physically offer cup to O Bode */}
            <div className="space-y-2 border-t border-[#c8964e]/25 pt-3">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  data-testid="mesa-workshop-recipe-name"
                  value={recipeNameInput}
                  onChange={(e) => setRecipeNameInput(e.target.value)}
                  placeholder="Nome da receita (opcional)"
                  className="px-2.5 py-1.5 text-xs bg-[#0e0906] border border-[#c8964e]/30 rounded-sm text-[#f2e5ce] placeholder:text-[#7f6d55]"
                />
                <input
                  type="text"
                  data-testid="mesa-workshop-recipe-note"
                  value={recipeNoteInput}
                  onChange={(e) => setRecipeNoteInput(e.target.value)}
                  placeholder="Nota breve do sabor..."
                  className="px-2.5 py-1.5 text-xs bg-[#0e0906] border border-[#c8964e]/30 rounded-sm text-[#f2e5ce] placeholder:text-[#7f6d55]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="mesa-workshop-conserve-btn"
                  onClick={() => {
                    cafeAudio.playPaperRustle();
                    const saved = onConserveWorkshopRecipe?.(recipeNameInput, recipeNoteInput);
                    if (saved) {
                      setWorkshopSavedBanner(`Receita “${saved.name}” registrada no caderno.`);
                      setRecipeNameInput('');
                      setRecipeNoteInput('');
                    }
                  }}
                  className="px-3 py-2 text-xs font-medium text-[#efe0c4] bg-[#281b11] hover:bg-[#382618] border border-[#c8964e]/45 rounded-sm cursor-pointer"
                >
                  Guardar receita
                </button>
                <button
                  type="button"
                  data-testid="mesa-workshop-offer-bode-btn"
                  onClick={triggerBodeOfferingSequence}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                >
                  <HandPlatter className="w-3.5 h-3.5" />
                  Entregar ao Bode
                </button>
              </div>

              {workshopSavedBanner && (
                <p
                  data-testid="mesa-workshop-saved-banner"
                  className="text-[11px] italic text-[#d8b579]"
                >
                  {workshopSavedBanner}
                </p>
              )}

              {/* Staged Physical Bode Receive -> Drink -> Serene Smile Vignette */}
              {bodeServingStage && (
                <div
                  data-testid="mesa-bode-coffee-reaction"
                  className="mt-2 p-3 bg-[#0f0a07] border border-[#d49b4b]/45 rounded-sm flex items-start gap-3"
                >
                  <img
                    src={resolveBodePoseAsset(bodeServingStage.pose)}
                    alt="O Bode provando o café servido"
                    className="w-16 h-20 object-cover object-top rounded-sm border border-[#c8964e]/35 shrink-0 bg-[#1a130e]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#d49b4b]">
                      {bodeServingStage.stageLabel}
                    </p>
                    <p className="mt-1 text-xs italic text-[#efe1c7] leading-relaxed">
                      {bodeServingStage.reaction}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* §5 — Spontaneous Living Café Presence Panel (zero score, zero mandatory progression) */}
      {livingPresenceOpen && (
        <aside
          data-testid="mesa-living-presence-panel"
          aria-label="Presença viva da cafeteria"
          className="fixed right-4 bottom-24 z-30 w-[min(92vw,390px)] bg-[#140e0a]/96 border border-[#c8964e]/45 rounded-sm p-4 shadow-[0_20px_48px_rgba(0,0,0,0.9)] text-[#ead9bc] space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#c89a58]">
                Sem tarefa · Apenas companhia
              </p>
              <h3 className="font-display text-base font-semibold text-[#f3e6cf]">
                Presença viva da sala
              </h3>
            </div>
            <button
              type="button"
              aria-label="Fechar presença da sala"
              onClick={() => setLivingPresenceOpen(false)}
              className="p-1 text-[#cbb694] hover:text-[#f5e9d4] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-1.5">
            {livingMoments.map((m) => (
              <button
                key={m.id}
                type="button"
                data-testid={`mesa-living-moment-${m.id}`}
                onClick={() => triggerLivingMoment(m.id)}
                className={`px-3 py-2 text-left rounded-sm border cursor-pointer transition-colors ${
                  activeLivingMoment?.id === m.id
                    ? 'bg-[#2c1e13] border-[#d49b4b] text-[#f5e7ce]'
                    : 'bg-[#1a120c] border-[#c8964e]/25 text-[#dfceb2] hover:bg-[#241911]'
                }`}
              >
                <span className="block text-xs font-medium">{m.label}</span>
                <span className="block text-[11px] italic text-[#b29c7d]">{m.subtleCue}</span>
              </button>
            ))}
          </div>

          {activeLivingMoment && (
            <div
              data-testid="mesa-living-moment-outcome"
              className="p-3 bg-[#0f0a07] border border-[#c8964e]/40 rounded-sm flex items-start gap-3"
            >
              <img
                src={resolveBodePoseAsset(activeLivingMoment.bodePose)}
                alt="O Bode na cafeteria"
                className="w-14 h-18 object-cover object-top rounded-sm border border-[#c8964e]/30 shrink-0"
              />
              <div className="space-y-1.5">
                <p className="text-xs italic text-[#efe1c7] leading-relaxed">
                  {activeLivingMoment.impression}
                </p>
                {activeLivingMoment.catNote && (
                  <p className="text-[11px] text-[#c8b290] border-t border-[#c8964e]/20 pt-1">
                    {activeLivingMoment.catNote}
                  </p>
                )}
              </div>
            </div>
          )}
        </aside>
      )}

      {/* §2 — Unified Optical Light & Shadow Studio (synchronized bidirectionally with tabletop & Caderno) */}
      {opticalLabOpen && (
        <aside
          data-testid="mesa-optical-lab-panel"
          aria-label="Estudo de Luz e Sombra"
          className="fixed left-4 bottom-24 z-30 w-80 bg-[#140e0a]/96 border border-[#c8964e]/45 rounded-sm p-4 shadow-[0_18px_46px_rgba(0,0,0,0.88)] text-[#ead9bc] space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#c89a58]">
                Sincronizado com a mesa e o caderno
              </p>
              <h3 className="font-display text-base font-semibold text-[#f3e6cf]">
                Luz e Sombra na Sala
              </h3>
            </div>
            <button
              type="button"
              aria-label="Fechar estudo de luz"
              onClick={() => setOpticalLabOpen(false)}
              className="p-1 text-[#cbb694] hover:text-[#f5e9d4] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs italic text-[#cbb694] leading-relaxed">
            <strong className="not-italic text-[#f0dec0]">{opticalEval.atmosphereLabel}:</strong>{' '}
            {opticalEval.sensoryObservation}
          </p>
          <div className="grid grid-cols-2 gap-2.5 text-[11px]">
            <label className="space-y-1">
              <span>Chama ({opticalState.candleAngleDeg}°)</span>
              <input
                type="range"
                min={-180}
                max={180}
                value={opticalState.candleAngleDeg}
                onChange={(e) =>
                  onUpdateOpticalTable?.({ candleAngleDeg: Number(e.target.value) })
                }
                className="w-full accent-[#d49b4b]"
              />
            </label>
            <label className="space-y-1">
              <span>Pano bordô ({Math.round(opticalState.clothOcclusion * 100)}%)</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(opticalState.clothOcclusion * 100)}
                onChange={(e) =>
                  onUpdateOpticalTable?.({ clothOcclusion: Number(e.target.value) / 100 })
                }
                className="w-full accent-[#d49b4b]"
              />
            </label>
            <label className="space-y-1">
              <span>Espelho ({opticalState.mirrorAngleDeg}°)</span>
              <input
                type="range"
                min={0}
                max={359}
                value={((opticalState.mirrorAngleDeg % 360) + 360) % 360}
                onChange={(e) =>
                  onUpdateOpticalTable?.({ mirrorAngleDeg: Number(e.target.value) })
                }
                className="w-full accent-[#d49b4b]"
              />
            </label>
            <label className="space-y-1">
              <span>Colher ({opticalState.spoonAngleDeg}°)</span>
              <input
                type="range"
                min={0}
                max={359}
                value={((opticalState.spoonAngleDeg % 360) + 360) % 360}
                onChange={(e) =>
                  onUpdateOpticalTable?.({ spoonAngleDeg: Number(e.target.value) })
                }
                className="w-full accent-[#d49b4b]"
              />
            </label>
            <label className="flex items-center gap-2 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={opticalState.candleLit}
                onChange={(e) => onUpdateOpticalTable?.({ candleLit: e.target.checked })}
              />
              Vela acesa
            </label>
            <label className="flex items-center gap-2 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={opticalState.overheadOn}
                onChange={(e) => onUpdateOpticalTable?.({ overheadOn: e.target.checked })}
              />
              Lâmpada superior
            </label>
          </div>
          {opticalDiscoveries.length > 0 && (
            <div className="pt-2 border-t border-[#c8964e]/25 space-y-1">
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#c89a58]">
                Descobertas visuais ativas
              </p>
              {opticalDiscoveries.map((d) => (
                <p key={d.id} className="text-[11px] text-[#e5d4b7]">
                  • <span className="font-medium text-[#f4e4c7]">{d.title}:</span> {d.poeticCue}
                </p>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#c8964e]/25">
            {OPTICAL_LAB_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-testid={`mesa-optical-preset-${preset.id}`}
                onClick={() => onUpdateOpticalTable?.(preset.state)}
                className="px-2 py-1 text-[11px] text-[#e3d2b6] bg-[#241a12] hover:bg-[#342519] rounded-sm cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </aside>
      )}
    </section>
  );
};
