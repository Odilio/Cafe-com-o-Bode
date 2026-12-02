import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Droplets, Feather, Flame, RotateCcw, RotateCw, Shield } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import {
  clampToTable,
  distanceBetween,
  evaluateTableSimulation,
  MANIFESTATION_CATALOG,
  TABLE_HEIGHT,
  TABLE_OBJECT_IDS,
  TABLE_WIDTH,
} from '../game/simulation';
import { getThermometerTempC } from '../game/dramaturgia';
import {
  CoffeeRingMark,
  DramaturgiaState,
  EpisodeId,
  ManifestationId,
  PerspectiveId,
  Portal1State,
  TableObjectId,
  TableObjectState,
} from '../game/types';
import { TableObjectArt } from './TableObjectArt';

interface MesaVivaViewProps {
  objects: Record<TableObjectId, TableObjectState>;
  coffeeRings: CoffeeRingMark[];
  limiarResonance: number;
  observation: string;
  registeredIds: ManifestationId[];
  portal1: Portal1State;
  dramaturgia: DramaturgiaState;
  paused?: boolean;
  onMoveObject: (id: TableObjectId, x: number, y: number) => void;
  onRotateObject: (id: TableObjectId, deltaDeg: number) => void;
  onToggleActive: (id: TableObjectId) => void;
  onPourTarget: (targetId: 'xicara' | 'planta') => void;
  onRegisterManifestation: (id: ManifestationId) => void;
  onStepSimulation: (dt: number) => void;
  onNoticeManifestation: (id: ManifestationId) => void;
  onPerformEpisodePrimary: (episodeId: EpisodeId) => void;
  onSelectPerspective: (p: PerspectiveId) => void;
  onObserveSteamStairs001: () => void;
  onInspectSpoon002: () => void;
  onFilterGlare002: (method: 'cloth' | 'candle') => void;
  onCompareReflections002: () => void;
}

export const MesaVivaView: React.FC<MesaVivaViewProps> = ({
  objects,
  coffeeRings,
  limiarResonance,
  observation,
  registeredIds,
  portal1,
  dramaturgia,
  paused = false,
  onMoveObject,
  onRotateObject,
  onToggleActive,
  onPourTarget,
  onRegisterManifestation,
  onStepSimulation,
  onNoticeManifestation,
  onPerformEpisodePrimary,
  onSelectPerspective,
  onObserveSteamStairs001,
  onInspectSpoon002,
  onFilterGlare002,
  onCompareReflections002,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedId, setSelectedId] = useState<TableObjectId>('colher');
  const [draggingId, setDraggingId] = useState<TableObjectId | null>(null);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const announcedRef = useRef<Set<ManifestationId>>(new Set(['segunda_sombra']));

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
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const stepCallbackRef = useRef(onStepSimulation);
  stepCallbackRef.current = onStepSimulation;

  // Notify player gently when a new table manifestation emerges
  useEffect(() => {
    const interesting: ManifestationId[] = [
      'inscricao_vapor',
      'ramo_no_papel',
      'sombra_florida',
      'manifestacao_floral',
      'ceu_na_xicara',
    ];
    for (const id of interesting) {
      if (snapshot.manifestations[id].active && !announcedRef.current.has(id)) {
        announcedRef.current.add(id);
        cafeAudio.playManifestationChime();
        onNoticeManifestation(id);
      }
    }
  }, [snapshot, onNoticeManifestation]);

  // Keyboard rotation Q / E for selected object
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'q' || e.key === 'Q') {
        onRotateObject(selectedId, -18);
        if (selectedId === 'colher' && dramRef.current.activeEpisodeId === '002') {
          onInspectSpoon002();
        }
      } else if (e.key === 'e' || e.key === 'E') {
        onRotateObject(selectedId, 18);
        if (selectedId === 'colher' && dramRef.current.activeEpisodeId === '002') {
          onInspectSpoon002();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, onRotateObject, onInspectSpoon002]);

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
      const flicker = 0.96 + 0.04 * Math.sin(now * 0.008) * Math.cos(now * 0.013);

      // 1. Lighting atmosphere (including Xícara 002 harsh white overhead lamp glare!)
      if (runtime.scene002GlareActive && !runtime.scene002GlareFiltered) {
        const glareGrad = ctx.createRadialGradient(
          510 * sx,
          360 * sy,
          25 * sx,
          510 * sx,
          360 * sy,
          460 * sx
        );
        glareGrad.addColorStop(0, 'rgba(246, 250, 255, 0.34)');
        glareGrad.addColorStop(0.55, 'rgba(222, 232, 245, 0.16)');
        glareGrad.addColorStop(1, 'rgba(20, 22, 28, 0.08)');
        ctx.fillStyle = glareGrad;
        ctx.fillRect(0, 0, w, h);
      } else if (!vela.active) {
        ctx.fillStyle = 'rgba(7, 10, 18, 0.44)';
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
        grad.addColorStop(0, 'rgba(255, 194, 96, 0.26)');
        grad.addColorStop(0.45, 'rgba(218, 134, 52, 0.09)');
        grad.addColorStop(1, 'rgba(10, 7, 5, 0.22)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // 2. Real directional shadows cast by lit candle
      if (vela.active) {
        ctx.save();
        for (const id of TABLE_OBJECT_IDS) {
          if (id === 'vela' || id === 'papel') continue;
          if (snap.blockedFromCandle[id]) continue;
          const obj = objs[id];
          const dx = obj.x - vela.x;
          const dy = obj.y - vela.y;
          const dist = Math.hypot(dx, dy) || 1;
          const ux = dx / dist;
          const uy = dy / dist;
          const shadowLen = Math.min(130, 42 + dist * 0.22);

          ctx.save();
          ctx.translate((obj.x + ux * shadowLen * 0.48) * sx, (obj.y + uy * shadowLen * 0.48) * sy);
          ctx.rotate(Math.atan2(uy, ux));
          ctx.fillStyle = `rgba(6, 4, 3, ${0.42 * snap.directLight[id]})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, shadowLen * 0.56 * sx, obj.radius * 0.52 * sy, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 3. SECOND SHADOW OF THE SPOON (Ramo Independente)
      {
        const spoon = objs.colher;
        const branchAlpha = vela.active ? 0.48 : 0.78;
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

      // 4. BLOOMING PHANTOM SHADOW OF THE DRY PLANT (Sombra Florida)
      if (snap.manifestations.sombra_florida.active) {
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

      // 6. RISING COFFEE STEAM WISPS from hot Xícara
      const xicara = objs.xicara;
      if (xicara.fill > 0.2 && xicara.heat > 0.35) {
        const steamPower = xicara.fill * xicara.heat;
        const mirrorPullX =
          snap.steamExposure.espelho > 0.2 ? (objs.espelho.x - xicara.x) * 0.45 : 0;
        const mirrorPullY =
          snap.steamExposure.espelho > 0.2 ? (objs.espelho.y - xicara.y) * 0.45 : -68;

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
          sg.addColorStop(0, `rgba(238, 228, 212, ${alpha})`);
          sg.addColorStop(1, 'rgba(238, 228, 212, 0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 7. LUMINOUS FLORAL POLLEN
      if (objs.planta.maturation > 0.18 || snap.manifestations.manifestacao_floral.active) {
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

      // Xícara 005: Crystalline spilled sugar hiding an engraving on wood until swept by Pano
      if (activeEp === '005' || p1.sugarCleaned) {
        const sx0 = 480 * sx;
        const sy0 = 345 * sy;
        ctx.save();
        if (!p1.sugarCleaned) {
          const sugarGrad = ctx.createRadialGradient(sx0, sy0, 4, sx0, sy0, 56 * sx);
          sugarGrad.addColorStop(0, 'rgba(245, 238, 224, 0.72)');
          sugarGrad.addColorStop(0.55, 'rgba(232, 221, 200, 0.34)');
          sugarGrad.addColorStop(1, 'rgba(232, 221, 200, 0)');
          ctx.fillStyle = sugarGrad;
          ctx.beginPath();
          ctx.ellipse(sx0, sy0, 56 * sx, 34 * sy, -0.18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 250, 238, 0.8)';
          for (let g = 0; g < 18; g++) {
            const gx = sx0 + Math.cos(g * 2.1) * (10 + (g % 5) * 8) * sx;
            const gy = sy0 + Math.sin(g * 1.7) * (6 + (g % 4) * 5) * sy;
            ctx.fillRect(gx, gy, 1.8 * sx, 1.8 * sx);
          }
        } else {
          ctx.font = `italic ${Math.max(10, Math.round(13 * sx))}px Lora, Georgia, serif`;
          ctx.fillStyle = 'rgba(222, 184, 120, 0.62)';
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
      onInspectSpoon002();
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
  };

  const handlePointerUp = () => {
    if (!draggingId) return;
    const dragged = objects[draggingId];

    // Finite transfer gesture: dropping Bule close to Xícara or Planta pours cleanly
    if (draggingId === 'bule') {
      if (distanceBetween(dragged, objects.xicara) < 120) {
        if (objects.bule.fill >= 0.08) cafeAudio.playPour();
        onPourTarget('xicara');
      } else if (distanceBetween(dragged, objects.planta) < 120) {
        if (objects.bule.fill >= 0.08) cafeAudio.playPour();
        onPourTarget('planta');
      }
    }

    // Xícara 002: Dragging Pano Bordô toward candle or center glare filters the harsh light!
    if (
      draggingId === 'pano' &&
      dramaturgia.activeEpisodeId === '002' &&
      !rt.scene002GlareFiltered &&
      (distanceBetween(dragged, objects.vela) < 130 ||
        distanceBetween(dragged, { x: 480, y: 360 }) < 135)
    ) {
      cafeAudio.playMaterialTouch('cloth');
      onFilterGlare002('cloth');
    }

    // Xícara 005: Dragging Pano Bordô across sugar spill cleans it directly
    if (
      draggingId === 'pano' &&
      dramaturgia.activeEpisodeId === '005' &&
      !portal1.sugarCleaned &&
      distanceBetween(dragged, { x: 480, y: 345 }) < 110
    ) {
      cafeAudio.playMaterialTouch('cloth');
      onPerformEpisodePrimary('005');
    }

    setDraggingId(null);
  };

  const handleWheel = (e: React.WheelEvent, id: TableObjectId) => {
    e.preventDefault();
    setSelectedId(id);
    const step = e.deltaY > 0 ? 15 : -15;
    onRotateObject(id, step);
    if (id === 'colher' && dramaturgia.activeEpisodeId === '002') {
      onInspectSpoon002();
    }
  };

  const selectedObj = objects[selectedId];
  const activeManifestations = Object.values(snapshot.manifestations).filter(
    (m) => m.active && m.id !== 'segunda_sombra'
  );
  const registrableId = snapshot.registrableManifestation;

  const show001SteamHotspot =
    dramaturgia.activeEpisodeId === '001' &&
    !rt.scene001SteamStairsObserved &&
    objects.xicara.fill > 0.25 &&
    objects.xicara.heat > 0.4;

  const show001ReturnToSalaCue =
    dramaturgia.activeEpisodeId === '001' &&
    rt.scene001SteamStairsObserved &&
    !rt.cellarDoorDiscovered;

  const show002ReflectionLens =
    dramaturgia.activeEpisodeId === '002' &&
    !dramaturgia.completedEpisodes.includes('002') &&
    (selectedId === 'colher' || rt.scene002SpoonInspected || rt.scene002GlareFiltered);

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

        {/* LAYER 3 — INTERACTIVE TABLE OBJECTS */}
        {TABLE_OBJECT_IDS.map((id) => {
          const obj = objects[id];
          const isSelected = selectedId === id;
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
                  if (dramaturgia.activeEpisodeId === '002' && !rt.scene002GlareFiltered) {
                    onFilterGlare002('candle');
                  } else {
                    onToggleActive('vela');
                  }
                } else if (id === 'pano') {
                  cafeAudio.playMaterialTouch('cloth');
                  if (dramaturgia.activeEpisodeId === '002' && !rt.scene002GlareFiltered) {
                    onFilterGlare002('cloth');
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
                steamAmount={id === 'espelho' ? snapshot.steamExposure.espelho : 0}
                starryActive={id === 'xicara' && snapshot.manifestations.ceu_na_xicara.active}
                inscriptionActive={id === 'espelho' && snapshot.manifestations.inscricao_vapor.active}
                clothStained={id === 'pano' && rt.clothStained}
                glareActive={id === 'colher' && rt.scene002GlareActive && !rt.scene002GlareFiltered}
              />
              {isSelected && (
                <span className="mt-0.5 px-2 py-0.5 text-[11px] font-medium tracking-wide text-[#f4e8d1] bg-[#140c08]/92 border border-[#c9974f]/40 rounded-sm whitespace-nowrap pointer-events-none">
                  {obj.name}
                </span>
              )}
            </button>
          );
        })}

        {/* LAYER 4 — IN-SCENE DIEGETIC OVERLAYS (001 STEAM STAIRS & 002 REFLECTIONS) */}
        {/* Xícara 001: Clickable ethereal steam staircase right above the hot cup */}
        {show001SteamHotspot && (
          <button
            type="button"
            data-testid="mesa-steam-stairs-hotspot"
            onClick={() => {
              cafeAudio.playManifestationChime();
              onObserveSteamStairs001();
            }}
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

        {/* Xícara 002: Diegetic Reflection Comparison Plate (Coffee vs. Polished Spoon) */}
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
              {/* Coffee surface reflection */}
              <div className="p-2.5 bg-[#0e0906] border border-[#c8964e]/25 rounded-sm text-center">
                <svg viewBox="0 0 60 60" className="w-12 h-12 mx-auto" aria-hidden="true">
                  <circle cx="30" cy="30" r="26" fill="#1a110b" stroke="#7d5830" strokeWidth="1.2" />
                  <circle cx="23" cy="26" r="2" fill="#d9c6a6" opacity="0.7" />
                  <circle cx="37" cy="26" r="2" fill="#d9c6a6" opacity="0.7" />
                  <path d="M23 38 Q30 39 37 38" stroke="#d9c6a6" strokeWidth="1.5" fill="none" opacity="0.75" />
                </svg>
                <p className="mt-1 text-[11px] font-medium text-[#ede0c8]">No Café</p>
                <p className="text-[10px] text-[#b4a083]">Rosto sereno</p>
              </div>

              {/* Spoon bowl reflection */}
              <div
                className={`p-2.5 rounded-sm text-center border ${
                  rt.scene002GlareFiltered
                    ? 'bg-[#171412] border-[#c8964e]/35'
                    : 'bg-[#2a2f36] border-[#d6e2f2]/55'
                }`}
              >
                <svg viewBox="0 0 60 60" className="w-12 h-12 mx-auto" aria-hidden="true">
                  <ellipse
                    cx="30"
                    cy="30"
                    rx="20"
                    ry="25"
                    fill={rt.scene002GlareFiltered ? '#2b2722' : '#d6dfe8'}
                    stroke="#a99d8b"
                    strokeWidth="1.2"
                  />
                  <circle cx="24" cy="25" r="2" fill={rt.scene002GlareFiltered ? '#e2d2b7' : '#2a2f36'} />
                  <circle cx="36" cy="25" r="2" fill={rt.scene002GlareFiltered ? '#e2d2b7' : '#2a2f36'} />
                  {rt.scene002GlareFiltered ? (
                    <path d="M23 38 Q30 39 37 38" stroke="#e2d2b7" strokeWidth="1.5" fill="none" />
                  ) : (
                    <path d="M20 35 Q30 45 40 35" stroke="#1f252c" strokeWidth="2.1" fill="none" />
                  )}
                </svg>
                <p className="mt-1 text-[11px] font-medium text-[#ede0c8]">Na Colher</p>
                <p className="text-[10px] text-[#b4a083]">
                  {rt.scene002GlareFiltered ? 'Traço sem máscara' : 'Sorriso tenso'}
                </p>
              </div>
            </div>

            {!rt.scene002GlareFiltered ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs italic text-[#cbb89b] leading-snug">
                  “Máscara também brilha quando está bem polida.” Arraste o Pano Bordô para filtrar o clarão.
                </p>
                <button
                  type="button"
                  data-testid="scene-002-filter-cloth"
                  onClick={() => {
                    cafeAudio.playMaterialTouch('cloth');
                    onFilterGlare002('cloth');
                  }}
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
                  onClick={() => {
                    cafeAudio.playManifestationChime();
                    onCompareReflections002();
                  }}
                  className="w-full px-3 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                >
                  Reconhecer o contraste real
                </button>
              </div>
            )}
          </aside>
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
                      if (selectedObj.id === 'colher' && dramaturgia.activeEpisodeId === '002') {
                        onInspectSpoon002();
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
                      if (selectedObj.id === 'colher' && dramaturgia.activeEpisodeId === '002') {
                        onInspectSpoon002();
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
                      if (dramaturgia.activeEpisodeId === '002' && !rt.scene002GlareFiltered && selectedObj.active) {
                        onFilterGlare002('candle');
                      } else {
                        onToggleActive('vela');
                      }
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    {selectedObj.active ? 'Apagar Vela' : 'Acender Vela'}
                  </button>
                  {selectedObj.active && dramaturgia.activeEpisodeId === '012' && !portal1.saltRingDrawn && (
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

              {selectedObj.id === 'xicara' && dramaturgia.activeEpisodeId === '015' && !portal1.ropeCut && (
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
                    if (dramaturgia.activeEpisodeId === '002' && !rt.scene002GlareFiltered) {
                      onFilterGlare002('cloth');
                    } else {
                      onToggleActive('pano');
                    }
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#ede0c7] bg-[#4a1a21] hover:bg-[#61232c] border border-[#c8964e]/35 rounded-sm cursor-pointer whitespace-nowrap"
                >
                  <Shield className="w-3.5 h-3.5 text-[#e6b972]" />
                  {dramaturgia.activeEpisodeId === '002' && !rt.scene002GlareFiltered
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
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
