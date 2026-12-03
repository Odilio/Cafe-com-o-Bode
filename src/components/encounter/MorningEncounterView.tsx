import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Coffee,
  Eye,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ASSETS } from '../../game/assets';
import { cafeAudio } from '../../game/audio';
import {
  EVERYDAY_TOPICS_002,
  EVERYDAY_TOPICS_003,
  EVERYDAY_TOPICS_014,
  getEncounter002Step,
  getEncounter003Step,
  getEncounter014Step,
  isIntactRimOriented,
} from '../../game/mornings';
import { APOTHECARY_JARS_003 } from '../../game/scenes';
import { CameraFraming, JarId, WorldState } from '../../game/types';
import {
  BODE_CUP_STAGE_POS,
  DOOR_STAGE_RECT,
  getSharedCameraTransform,
  SHARED_BODE_POSE_MAP,
  STAGE_H,
  STAGE_W,
} from './encounterStageAssets';

interface MorningEncounterViewProps {
  world: WorldState;
  episodeId: '002' | '003' | '014';
  paused: boolean;
  isSandbox?: boolean;
  onAdvance: (choiceId: string) => void;
  onEnterSilence: () => void;
  onExitSilence: () => void;
  onCycleBodeIdle: () => void;
  onChangeFraming: (framing: CameraFraming) => void;
  onSipCup: () => void;
  onRefillCup: () => void;
  onRotateSpoon002: (delta?: number) => void;
  onToggleClothFilter002: () => void;
  onOpenJar003: (jarId: JarId) => void;
  onTouchCrack003: () => void;
  onRotateCup014: (deltaDeg: number) => void;
  onAskEverydayTopic: (topicId: string) => void;
  onOpenCaderno: () => void;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onExploreCafe: () => void;
  onStartNextMorning: () => void;
}

export const MorningEncounterView: React.FC<MorningEncounterViewProps> = ({
  world,
  episodeId,
  paused,
  isSandbox = false,
  onAdvance,
  onEnterSilence,
  onExitSilence,
  onCycleBodeIdle,
  onChangeFraming,
  onSipCup,
  onRefillCup,
  onRotateSpoon002,
  onToggleClothFilter002,
  onOpenJar003,
  onTouchCrack003,
  onRotateCup014,
  onAskEverydayTopic,
  onOpenCaderno,
  onToggleMute,
  onOpenPause,
  onExploreCafe,
  onStartNextMorning,
}) => {
  const step = useMemo(() => {
    if (episodeId === '002') return getEncounter002Step(world);
    if (episodeId === '003') return getEncounter003Step(world);
    return getEncounter014Step(world);
  }, [world, episodeId]);

  const encState =
    episodeId === '002'
      ? world.encounter002
      : episodeId === '003'
        ? world.encounter003
        : world.encounter014;

  const everydayTopics =
    episodeId === '002'
      ? EVERYDAY_TOPICS_002
      : episodeId === '003'
        ? EVERYDAY_TOPICS_003
        : EVERYDAY_TOPICS_014;

  const cup = world.tableObjects.xicara;
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  });
  const [revealedChars, setRevealedChars] = useState(0);
  const [everydayMenuOpen, setEverydayMenuOpen] = useState(false);
  const [isSippingAnim, setIsSippingAnim] = useState(false);

  const rootRef = useRef<HTMLElement | null>(null);
  const rainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const steamCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevSipNonceRef = useRef<number>(encState.sipAnimationNonce);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ w: rect.width, h: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const stageScale = useMemo(
    () => Math.max(viewportSize.w / STAGE_W, viewportSize.h / STAGE_H),
    [viewportSize.w, viewportSize.h]
  );

  const fullText = useMemo(() => step.lines.join('\n'), [step.lines]);
  const textFullyRevealed = world.reducedMotion || revealedChars >= fullText.length;

  useEffect(() => {
    cafeAudio.setAcousticEnvironment('table');
    cafeAudio.setMorningVariation(episodeId);
  }, [episodeId]);

  useEffect(() => {
    if (world.reducedMotion) {
      setRevealedChars(fullText.length);
      return;
    }
    setRevealedChars(0);
  }, [step.stepId, fullText.length, world.reducedMotion]);

  useEffect(() => {
    if (paused || world.reducedMotion || encState.isDwellingInSilence) return;
    if (revealedChars >= fullText.length) return;
    const handle = window.setTimeout(() => {
      setRevealedChars((c) => Math.min(fullText.length, c + 2));
    }, 18);
    return () => window.clearTimeout(handle);
  }, [paused, encState.isDwellingInSilence, revealedChars, fullText.length, world.reducedMotion]);

  useEffect(() => {
    if (encState.sipAnimationNonce > prevSipNonceRef.current) {
      prevSipNonceRef.current = encState.sipAnimationNonce;
      if (!world.reducedMotion) {
        setIsSippingAnim(true);
        const t = window.setTimeout(() => setIsSippingAnim(false), 1100);
        return () => window.clearTimeout(t);
      }
    }
  }, [encState.sipAnimationNonce, world.reducedMotion]);

  useEffect(() => {
    if (paused) return;
    if (!encState.isDwellingInSilence && !step.isFreeLingering) return;
    const handle = window.setInterval(() => onCycleBodeIdle(), 6800);
    return () => window.clearInterval(handle);
  }, [paused, encState.isDwellingInSilence, step.isFreeLingering, onCycleBodeIdle]);

  // Rain streaks strictly over the left arched window
  useEffect(() => {
    const canvas = rainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = STAGE_W;
    canvas.height = STAGE_H;

    const drops = Array.from({ length: 50 }, () => ({
      x: 24 + Math.random() * 420,
      y: Math.random() * 680,
      len: 14 + Math.random() * 22,
      speed: 210 + Math.random() * 240,
      alpha: 0.08 + Math.random() * 0.16,
    }));

    let rafId = 0;
    let last = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);
      if (!world.reducedMotion && !paused) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, 440, 740);
        ctx.clip();
        ctx.lineCap = 'round';
        for (const d of drops) {
          d.y += d.speed * dt;
          d.x -= d.speed * 0.08 * dt;
          if (d.y > 740) {
            d.y = -24;
            d.x = 24 + Math.random() * 420;
          }
          ctx.strokeStyle = `rgba(182, 198, 214, ${d.alpha})`;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - 2.2, d.y + d.len);
          ctx.stroke();
        }
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(render);
    };
    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [paused, world.reducedMotion]);

  // Gentle organic steam rising from warm cups
  useEffect(() => {
    const canvas = steamCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = STAGE_W;
    canvas.height = STAGE_H;

    const cupX = episodeId === '014' ? 840 : 1030;
    const cupY = episodeId === '014' ? 625 : 642;
    let rafId = 0;
    const start = performance.now();
    const render = (now: number) => {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);
      if (!paused && !world.reducedMotion && cup.fill > 0.08 && cup.heat > 0.22) {
        const drawWisps = (ox: number, oy: number, strength: number) => {
          for (let i = 0; i < 4; i++) {
            const phase = (t * 0.42 + i * 0.25) % 1;
            const y = oy - phase * 110;
            const x = ox + Math.sin(t * 1.1 + i * 1.9 + phase * 3.8) * (7 + phase * 14);
            const alpha = Math.sin(phase * Math.PI) * 0.16 * strength;
            const radius = 8 + phase * 18;
            const grad = ctx.createRadialGradient(x, y, 1, x, y, radius);
            grad.addColorStop(0, `rgba(224, 206, 178, ${alpha})`);
            grad.addColorStop(1, 'rgba(224, 206, 178, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        };
        drawWisps(cupX, cupY - 46, Math.min(1, cup.heat));
        if (episodeId !== '014') {
          drawWisps(BODE_CUP_STAGE_POS.x, BODE_CUP_STAGE_POS.y - 34, 0.55);
        }
      }
      rafId = window.requestAnimationFrame(render);
    };
    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [paused, world.reducedMotion, cup.fill, cup.heat, episodeId]);

  const activePose =
    encState.isDwellingInSilence || step.isFreeLingering
      ? encState.bodeIdleBehavior ?? step.bodePose
      : encState.bodePose ?? step.bodePose;
  const poseMeta = SHARED_BODE_POSE_MAP[activePose] ?? SHARED_BODE_POSE_MAP.repouso;

  const backdropSrc =
    episodeId === '003' ? ASSETS.cenarioManha003 : ASSETS.cafeteriaHabitada;
  // Morning 003 feels subtly closer/more intimate while keeping exact architecture
  const intimateOffset = episodeId === '003' ? 0.045 : 0;
  const cameraTransform = getSharedCameraTransform(encState.framing, intimateOffset);

  const visibleText = fullText.slice(0, revealedChars);
  const visibleParagraphs = visibleText.split('\n').filter((p) => p.length > 0);
  const showChoices =
    !encState.isDwellingInSilence && textFullyRevealed && step.choices.length > 0;

  const enc002 = world.encounter002;
  const enc003 = world.encounter003;
  const enc014 = world.encounter014;
  const intact014 = isIntactRimOriented(enc014.cupAngle);

  const episodeHeaderLabel =
    episodeId === '002'
      ? 'Xícara 002 — A Máscara da Luz'
      : episodeId === '003'
        ? 'Xícara 003 — O Nome no Escuro'
        : 'Xícara 014 — A Marca na Xícara';

  const nextMorningLabel =
    episodeId === '002'
      ? 'Sair e voltar na Terceira Manhã (003)'
      : episodeId === '003'
        ? 'Encerrar a terceira manhã · Seguir no Portal I'
        : null;

  const isCompleted = world.dramaturgia.completedEpisodes.includes(episodeId);

  // Subtle horizontal drag to rotate porcelain in 014
  const drag014Ref = useRef<{ lastX: number } | null>(null);

  return (
    <section
      ref={rootRef}
      aria-label={episodeHeaderLabel}
      data-testid={`morning-encounter-${episodeId}`}
      className="relative h-screen w-screen overflow-hidden bg-[#121317] select-none"
    >
      {/* Unified 1600x900 World-Space Stage */}
      <div
        className="absolute left-1/2 top-1/2 origin-center"
        style={{
          width: `${STAGE_W}px`,
          height: `${STAGE_H}px`,
          transform: `translate(-50%, -50%) scale(${stageScale})`,
        }}
      >
        <div
          className="relative h-full w-full transition-transform duration-[1100ms] ease-out"
          style={{ transform: cameraTransform }}
        >
          {/* Architectural Café Backdrop */}
          <img
            src={backdropSrc}
            alt="Interior da Cafeteria do Limiar sob a chuva da manhã"
            className="absolute inset-0 h-full w-full object-cover pointer-events-none"
          />

          {/* 002: Harsh White Overhead Lamp Fixture & Glare Wash (NOT replaced by candle!) */}
          {episodeId === '002' && (
            <div className="absolute inset-0 pointer-events-none">
              <div
                data-testid="lamp-glare-002"
                data-harshness={enc002.lampHarshness.toFixed(2)}
                className="absolute inset-0 transition-opacity duration-700"
                style={{
                  opacity: enc002.lampHarshness,
                  background:
                    'radial-gradient(ellipse 46% 58% at 52% 16%, rgba(242,248,255,0.48) 0%, rgba(226,238,252,0.22) 38%, rgba(210,224,242,0.04) 68%, transparent 100%)',
                }}
              />
              {/* Crisp overhead lamp bulb glow */}
              <div
                className="absolute left-[778px] top-[210px] w-[58px] h-[58px] rounded-full transition-all duration-700"
                style={{
                  background: enc002.clothOnLamp
                    ? 'radial-gradient(circle, rgba(228,196,142,0.75) 0%, rgba(177,125,67,0.18) 65%, transparent 100%)'
                    : 'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(225,240,255,0.58) 55%, transparent 100%)',
                  boxShadow: enc002.clothOnLamp
                    ? '0 0 36px rgba(177,125,67,0.45)'
                    : '0 0 72px rgba(240,248,255,0.88)',
                }}
              />
              {/* Burgundy cloth draped cleanly as a soft shade near the lamp when filtering */}
              {enc002.clothOnLamp && (
                <div
                  data-testid="cloth-lamp-filter-002"
                  className="absolute left-[720px] top-[198px] w-[176px] h-[94px] rounded-b-[40px] border border-[#6E2D32]/60 shadow-[0_14px_26px_rgba(0,0,0,0.65)]"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(110,36,42,0.92) 0%, rgba(74,23,28,0.88) 72%, rgba(56,18,22,0.65) 100%)',
                  }}
                >
                  <div
                    className="absolute left-1/2 top-5 -translate-x-1/2 w-12 h-7 rounded-full opacity-45"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(26,12,10,0.9) 0%, transparent 72%)',
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* 003: Live Slate Chalkboard & Interactive Unlabeled Apothecary Jars */}
          {episodeId === '003' && (
            <>
              {/* Chalkboard overlay mapped precisely to the blank slate frame in cenario_manha_003.webp */}
              <div
                data-testid="chalkboard-003"
                className="absolute left-[1006px] top-[200px] w-[166px] h-[238px] flex flex-col items-center justify-center px-3 text-center pointer-events-none"
              >
                {enc003.chalkErasedWords.length > 0 && (
                  <span className="font-serif-editorial italic text-[13px] tracking-[0.16em] text-[#B8C0C8]/25 line-through mb-2">
                    {enc003.chalkErasedWords[enc003.chalkErasedWords.length - 1]}
                  </span>
                )}
                <span
                  className={`font-serif-editorial tracking-[0.14em] transition-all duration-700 ${
                    enc003.medoReappeared
                      ? 'text-[30px] text-[#E9E1D2] drop-shadow-[0_0_8px_rgba(233,225,210,0.35)]'
                      : 'text-[22px] text-[#C8C2B4]/65'
                  }`}
                >
                  {enc003.chalkWord}
                </span>
                {enc003.medoReappeared && (
                  <span className="mt-2 text-[10px] uppercase tracking-[0.2em] text-[#B8A992]/55">
                    giz úmido
                  </span>
                )}
              </div>

              {/* Interactive Jar Hotspots aligned over the apothecary shelf in cenario_manha_003.webp */}
              <div
                data-testid="shelf-jars-003"
                className="absolute left-[636px] top-[274px] w-[320px] h-[184px] grid grid-cols-2 gap-x-28 gap-y-2 z-10"
              >
                {APOTHECARY_JARS_003.map((jar) => {
                  const opened = enc003.openedJars.includes(jar.id);
                  const isMedoJar = jar.id === 'medo_escuro';
                  const showLabel = isMedoJar && (enc003.jarPlacedOnShelf || world.dramaturgia.medoLabeled);
                  return (
                    <button
                      key={jar.id}
                      type="button"
                      data-testid={`jar-003-${jar.id}`}
                      onClick={() => onOpenJar003(jar.id)}
                      title={showLabel ? 'Frasco rotulado “Medo”' : jar.initialLabel}
                      className="group relative flex flex-col items-center justify-end pb-1.5 rounded-sm cursor-pointer focus:outline-none hover:bg-[#D8B579]/10 transition-colors"
                    >
                      {showLabel ? (
                        <span className="px-2 py-0.5 bg-[#E6D5B6] text-[#221A14] font-serif-editorial text-[11px] font-semibold tracking-wide rounded-[2px] shadow-[0_2px_8px_rgba(0,0,0,0.85)] border border-[#8E7452]">
                          Medo
                        </span>
                      ) : (
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity px-1.5 py-0.5 bg-[#16171C]/90 border border-[#B17D43]/45 text-[10px] text-[#E8DAC2] rounded-sm whitespace-nowrap">
                          {opened ? jar.finalLabel : 'Destampar vidro'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Back cellar door clarity — subtly sharper after 003 labels "Medo" (arched radial light, zero square seam) */}
          <div
            data-testid="cellar-door-clarity"
            data-sharpened={
              episodeId === '003' && (enc003.jarPlacedOnShelf || world.dramaturgia.medoLabeled)
                ? 'true'
                : 'false'
            }
            className="absolute pointer-events-none rounded-t-[130px] transition-opacity duration-700"
            style={{
              left: `${DOOR_STAGE_RECT.left}px`,
              top: `${DOOR_STAGE_RECT.top}px`,
              width: `${DOOR_STAGE_RECT.width}px`,
              height: `${DOOR_STAGE_RECT.height}px`,
              opacity:
                episodeId === '003' && (enc003.jarPlacedOnShelf || world.dramaturgia.medoLabeled)
                  ? 0.85
                  : 0,
              background:
                'radial-gradient(ellipse at 50% 52%, rgba(216,181,121,0.16) 0%, rgba(216,181,121,0.04) 55%, transparent 76%)',
            }}
          />

          {/* Animated rain over left arched window */}
          <canvas ref={rainCanvasRef} className="absolute inset-0 pointer-events-none" />

          {/* Everyday Dark-Apron Bode Seated Across the Oak Table (behind mesaFrontal z-[15]) */}
          <div
            data-testid="bode-stage-actor"
            data-pose={activePose}
            className="absolute left-1/2 top-[96px] -translate-x-1/2 w-[540px] h-[580px] flex items-end justify-center pointer-events-none z-[12]"
          >
            <img
              src={poseMeta.src}
              alt={`O Bode ${poseMeta.altPose}`}
              className="max-h-full w-auto object-contain transition-all duration-700 ease-out"
              style={{
                transform: poseMeta.transformStyle,
                filter:
                  episodeId === '002' && !enc002.clothOnLamp
                    ? 'brightness(1.08) contrast(1.06) drop-shadow(0 18px 28px rgba(0,0,0,0.85))'
                    : 'brightness(0.95) drop-shadow(0 18px 28px rgba(0,0,0,0.88))',
              }}
            />
          </div>

          {/* Grounded Frontal Aged Oak Tabletop Surface (full 1600x900 alpha-composited layer matching Encounter001View) */}
          <img
            src={ASSETS.mesaFrontal}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-fill pointer-events-none z-[15]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[440px] pointer-events-none z-[16]"
            style={{
              background:
                episodeId === '002' && !enc002.clothOnLamp
                  ? 'radial-gradient(ellipse at 54% 28%, rgba(235, 243, 255, 0.16) 0%, rgba(180, 194, 212, 0.05) 45%, rgba(18, 20, 26, 0.56) 100%)'
                  : 'radial-gradient(ellipse at 56% 35%, rgba(216, 181, 121, 0.11) 0%, rgba(89, 67, 49, 0.03) 48%, rgba(23, 25, 30, 0.56) 100%)',
            }}
          />

          {/* Bode's own cup on the left side of the oak table */}
          {episodeId !== '014' && (
            <div
              className="absolute pointer-events-none z-[18]"
              style={{
                left: `${BODE_CUP_STAGE_POS.x - 54}px`,
                top: `${BODE_CUP_STAGE_POS.y - 44}px`,
                width: '108px',
                height: '88px',
              }}
            >
              <div className="absolute left-1/2 bottom-1 w-24 h-6 -translate-x-1/2 rounded-full bg-black/62 blur-md" />
              <img
                src={ASSETS.xicara}
                alt="Xícara do Bode"
                className="relative w-full h-full object-contain brightness-[0.78] contrast-[1.05]"
              />
            </div>
          )}

          {/* 002 INTERACTIVE TABLETOP OBJECTS: Polished Silver Spoon + Burgundy Cloth + Pictorial Reflection Study */}
          {episodeId === '002' && (
            <>
              {/* Burgundy Cloth on open right-center oak tabletop (clear of bottom-left dialogue) */}
              <button
                type="button"
                data-testid="filter-cloth-002"
                onClick={onToggleClothFilter002}
                className="group absolute left-[765px] top-[562px] w-[154px] h-[94px] cursor-pointer focus:outline-none z-[22]"
                title={
                  enc002.clothOnLamp
                    ? 'Devolver o pano bordô manchado à mesa'
                    : 'Erguer o pano bordô junto à luminária para filtrar o clarão branco'
                }
              >
                {!enc002.clothOnLamp && (
                  <img
                    src={ASSETS.panoSprite}
                    alt="Pano bordô de linho"
                    className="w-full h-full object-contain drop-shadow-[0_14px_18px_rgba(0,0,0,0.82)] transition-transform duration-300 group-hover:scale-105"
                  />
                )}
                {world.dramaturgia.sceneRuntime.clothStained && !enc002.clothOnLamp && (
                  <span
                    data-testid="cloth-stain-vestige-002"
                    className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-6 rounded-full bg-[#1C120D]/72 blur-[2px] pointer-events-none"
                  />
                )}
                <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 border border-[#B17D43]/45 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm">
                  {enc002.clothOnLamp ? 'Recolher pano da luz' : 'Filtrar luz com o pano'}
                </span>
              </button>

              {/* Polished Silver Spoon (rotatable directly during conversation, clear on right oak tabletop) */}
              <button
                type="button"
                data-testid="rotate-spoon-002"
                onClick={() => onRotateSpoon002(32)}
                className="group absolute left-[1185px] top-[590px] w-[142px] h-[88px] cursor-pointer focus:outline-none z-[22]"
                title="Girar a colher de prata polida sob a luz"
              >
                <img
                  src={ASSETS.colherSprite}
                  alt="Colher de prata polida"
                  className="w-full h-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.85)] transition-transform duration-500"
                  style={{
                    transform: `rotate(${world.tableObjects.colher.angle}deg)`,
                    filter: enc002.clothOnLamp
                      ? 'brightness(0.92) contrast(1.02)'
                      : 'brightness(1.28) contrast(1.22)',
                  }}
                />
                <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#15171D]/92 border border-[#B17D43]/45 text-[11px] text-[#E6D6BC] whitespace-nowrap rounded-sm">
                  Girar colher ({Math.round(world.tableObjects.colher.angle)}°)
                </span>
              </button>

              {/* Pictorial Optical Reflection Study (ZERO cartoon or schematic faces — pure chiaroscuro meniscus vs silver glare) */}
              <div
                data-testid="optical-reflection-study-002"
                data-filtered={enc002.clothOnLamp ? 'true' : 'false'}
                className="absolute right-[78px] top-[342px] w-[264px] p-3.5 bg-[#15171D]/90 border border-[#B17D43]/35 rounded-sm shadow-[0_18px_40px_rgba(0,0,0,0.85)] z-[22]"
              >
                <div className="text-[10px] uppercase tracking-[0.22em] text-[#B8A58B] mb-2.5">
                  Reflexos na mesa · {enc002.clothOnLamp ? 'Luz filtrada' : 'Clarão branco direto'}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {/* Coffee surface meniscus reflection (pure light & chiaroscuro contours) */}
                  <div className="flex flex-col items-center gap-1.5">
                    <svg viewBox="0 0 96 76" className="w-[96px] h-[76px] rounded-sm bg-[#0D0A09] border border-[#6E563B]/35">
                      <defs>
                        <radialGradient id="coffeeSurf002" cx="46%" cy="42%" r="56%">
                          <stop offset="0%" stopColor={enc002.clothOnLamp ? '#3B2517' : '#5E5348'} />
                          <stop offset="65%" stopColor="#18100A" />
                          <stop offset="100%" stopColor="#0A0705" />
                        </radialGradient>
                      </defs>
                      <ellipse cx="48" cy="38" rx="40" ry="27" fill="url(#coffeeSurf002)" stroke="#7F6344" strokeWidth="1.2" />
                      {enc002.clothOnLamp ? (
                        <>
                          <path d="M22 30 A30 20 0 0 1 64 20" stroke="#D8B579" strokeWidth="1.2" fill="none" opacity="0.62" strokeLinecap="round" />
                          <ellipse cx="48" cy="40" rx="22" ry="12" fill="none" stroke="#B68B4E" strokeWidth="0.8" opacity="0.38" />
                          <path d="M30 48 C38 44, 58 44, 66 48" stroke="#9B8263" strokeWidth="0.9" fill="none" opacity="0.45" />
                        </>
                      ) : (
                        <>
                          <ellipse cx="44" cy="28" rx="23" ry="9" fill="rgba(246,250,255,0.44)" />
                          <path d="M26 42 C38 39, 58 39, 70 42" stroke="#DCE5F2" strokeWidth="0.9" fill="none" opacity="0.35" />
                        </>
                      )}
                    </svg>
                    <span className="text-[11px] text-[#D8C9B2] text-center leading-tight">
                      {enc002.clothOnLamp ? 'Café: superfície serena' : 'Café: clarão opaco'}
                    </span>
                  </div>

                  {/* Polished silver spoon convex specular reflection */}
                  <div className="flex flex-col items-center gap-1.5">
                    <svg viewBox="0 0 96 76" className="w-[96px] h-[76px] rounded-sm bg-[#121418] border border-[#8E96A4]/35">
                      <defs>
                        <linearGradient id="silverBowl002" x1="12%" y1="10%" x2="88%" y2="90%">
                          <stop offset="0%" stopColor={enc002.clothOnLamp ? '#696259' : '#F4F8FF'} />
                          <stop offset="50%" stopColor={enc002.clothOnLamp ? '#3D3832' : '#A6B4C4'} />
                          <stop offset="100%" stopColor="#1D2026" />
                        </linearGradient>
                      </defs>
                      <ellipse cx="48" cy="38" rx="34" ry="22" fill="url(#silverBowl002)" stroke={enc002.clothOnLamp ? '#8B7A63' : '#C8D6E6'} strokeWidth="1.2" />
                      {enc002.clothOnLamp ? (
                        <>
                          <path d="M28 30 A24 14 0 0 1 66 28" stroke="#D8BE92" strokeWidth="1.0" fill="none" opacity="0.52" strokeLinecap="round" />
                          <ellipse cx="48" cy="40" rx="18" ry="10" fill="none" stroke="#9F8B70" strokeWidth="0.8" opacity="0.36" />
                        </>
                      ) : (
                        <>
                          <path d="M24 26 L68 48" stroke="#FFFFFF" strokeWidth="2.8" fill="none" opacity="0.86" strokeLinecap="round" />
                          <path d="M32 20 L72 40" stroke="#E6F0FA" strokeWidth="1.2" fill="none" opacity="0.58" strokeLinecap="round" />
                          <path d="M26 44 C36 53, 60 53, 70 44" stroke="#1E242E" strokeWidth="1.4" fill="none" opacity="0.65" />
                        </>
                      )}
                    </svg>
                    <span className="text-[11px] text-[#D8C9B2] text-center leading-tight">
                      {enc002.clothOnLamp ? 'Prata: metal sem disfarce' : 'Prata: brilho tenso'}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* MAIN PLAYER TEACUP ON OAK TABLE (002, 003, OR 014 MARKED PORCELAIN) */}
          {episodeId === '014' ? (
            /* XÍCARA 014: Close-up interactive marked porcelain (chip + stain + hairline crack) */
            <div
              data-testid="marked-cup-014"
              data-angle={Math.round(enc014.cupAngle)}
              data-intact-facing={intact014 ? 'true' : 'false'}
              onPointerDown={(e) => {
                drag014Ref.current = { lastX: e.clientX };
              }}
              onPointerMove={(e) => {
                if (!drag014Ref.current) return;
                const dx = e.clientX - drag014Ref.current.lastX;
                if (Math.abs(dx) >= 18) {
                  drag014Ref.current.lastX = e.clientX;
                  onRotateCup014(dx > 0 ? 22 : -22);
                }
              }}
              onPointerUp={() => {
                drag014Ref.current = null;
              }}
              onPointerLeave={() => {
                drag014Ref.current = null;
              }}
              className="absolute left-[1060px] top-[515px] -translate-x-1/2 flex flex-col items-center z-[22] cursor-grab active:cursor-grabbing"
            >
              <div
                className={`relative w-[224px] h-[182px] transition-transform duration-500 ${
                  isSippingAnim ? '-translate-y-8 -rotate-6 scale-105' : ''
                }`}
              >
                <img
                  src={cup.fill <= 0.08 ? ASSETS.xicaraVazia : ASSETS.xicara014Marcada}
                  alt="Xícara marcada de porcelana com lasca, mancha e rachadura"
                  className="w-full h-full object-contain drop-shadow-[0_22px_26px_rgba(0,0,0,0.88)] transition-transform duration-500"
                  style={{
                    transform: intact014 ? 'scaleX(-1) rotate(-2deg)' : 'scaleX(1) rotate(0deg)',
                  }}
                />
                {/* Subtle orbital rim orientation & liquid fill indicator (cleanly below saucer, never occluding painted porcelain) */}
                <div
                  data-testid="cup-fill-indicator-014"
                  data-fill={cup.fill.toFixed(2)}
                  className="absolute -bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-[#14161B]/92 border border-[#B17D43]/40 rounded-sm text-[11px] text-[#E6D5BA] whitespace-nowrap"
                >
                  {intact014
                    ? `Borda intacta (${Math.round(enc014.cupAngle)}°) · Marca atrás · Café ${Math.round(cup.fill * 100)}%`
                    : `Lasca, mancha e fissura à vista (${Math.round(enc014.cupAngle)}°) · Café ${Math.round(cup.fill * 100)}%`}
                </div>
              </div>

              {/* Direct free rotation controls (never auto-conclude!) */}
              <div className="mt-5 flex items-center gap-2.5">
                <button
                  type="button"
                  data-testid="rotate-cup-left-014"
                  onClick={() => onRotateCup014(-36)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#17191E]/92 hover:bg-[#23262E] border border-[#B17D43]/45 text-[12px] text-[#EADBC2] rounded-sm cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#D8B579]" />
                  Girar à esquerda
                </button>
                <button
                  type="button"
                  data-testid="rotate-cup-right-014"
                  onClick={() => onRotateCup014(36)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#17191E]/92 hover:bg-[#23262E] border border-[#B17D43]/45 text-[12px] text-[#EADBC2] rounded-sm cursor-pointer"
                >
                  Girar à direita
                  <RotateCw className="w-3.5 h-3.5 text-[#D8B579]" />
                </button>
                {(enc014.stepId === 'm014_gesto_beber' || enc014.stepId === 'm014_fechamento') && (
                  <button
                    type="button"
                    data-testid="sip-cup-014"
                    onClick={onSipCup}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#8E5B2D]/90 hover:bg-[#A66E3A] border border-[#E6C58D]/55 text-[12px] text-[#FAF3E6] rounded-sm cursor-pointer"
                  >
                    <Coffee className="w-3.5 h-3.5" />
                    Beber um gole
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* XÍCARA 002 & 003: Layered teacup grounded solidly on open right oak tabletop */
            <div
              data-testid={`player-cup-${episodeId}`}
              className="absolute left-[985px] top-[562px] w-[166px] h-[136px] z-[22]"
            >
              <button
                type="button"
                onClick={() => {
                  if (episodeId === '003' && enc003.stepId === 'm003_resistencia_xicara') {
                    onTouchCrack003();
                  } else {
                    onSipCup();
                  }
                }}
                className={`relative w-full h-full cursor-pointer focus:outline-none transition-transform duration-500 ${
                  isSippingAnim ? '-translate-y-7 -rotate-6 scale-105' : 'hover:scale-[1.03]'
                }`}
                title={
                  episodeId === '003' && enc003.cupLeaking
                    ? 'Tocar a fissura quente da xícara ou beber um gole'
                    : 'Beber um gole devagar'
                }
              >
                <img
                  src={
                    episodeId === '003'
                      ? ASSETS.xicara014Marcada
                      : cup.fill <= 0.08
                        ? ASSETS.xicaraVazia
                        : ASSETS.xicara
                  }
                  alt="Sua xícara de café sobre a madeira"
                  className="w-full h-full object-contain drop-shadow-[0_16px_22px_rgba(0,0,0,0.88)]"
                />
                {/* 003 Visual Dark Coffee Leak trailing down the crack strictly during protagonist's resistance */}
                {episodeId === '003' && enc003.cupLeaking && (
                  <svg
                    data-testid="cup-leak-003"
                    viewBox="0 0 160 132"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  >
                    <path
                      d="M99 44 C101 58, 97 72, 95 88"
                      stroke="#2A140A"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      fill="none"
                      opacity="0.88"
                    />
                    <ellipse cx="95" cy="94" rx="5.5" ry="2.6" fill="#221008" opacity="0.85" />
                  </svg>
                )}
              </button>
              <div className="mt-1 flex items-center justify-center gap-1.5">
                <button
                  type="button"
                  data-testid={`sip-btn-${episodeId}`}
                  onClick={onSipCup}
                  className="px-2 py-0.5 text-[10px] bg-[#16181E]/90 hover:bg-[#232630] border border-[#B17D43]/40 text-[#E5D5BA] rounded-sm cursor-pointer"
                >
                  Gole
                </button>
                {cup.fill < 0.45 && (
                  <button
                    type="button"
                    onClick={onRefillCup}
                    className="px-2 py-0.5 text-[10px] bg-[#16181E]/90 hover:bg-[#232630] border border-[#B17D43]/40 text-[#D8B579] rounded-sm cursor-pointer"
                  >
                    Mais café
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Organic Steam Layer */}
          <canvas ref={steamCanvasRef} className="absolute inset-0 pointer-events-none z-20" />
        </div>
      </div>

      {/* Subtle Vignette framing */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 42%, transparent 45%, rgba(10,11,15,0.68) 100%)',
        }}
      />

      {/* Minimal Top-Left Episode Whisper & Framing Switcher */}
      <div className="fixed top-4 left-4 z-30 flex items-center gap-2">
        <div className="px-3 py-1.5 bg-[#14161B]/82 border border-[#B17D43]/30 rounded-sm">
          <span className="font-serif-editorial text-xs tracking-[0.06em] text-[#E6D6BC]">
            {episodeHeaderLabel}
          </span>
          <span className="mx-2 text-[#B17D43]/45">·</span>
          <span className="text-[11px] text-[#B8A890]">{step.movementTitle}</span>
        </div>
        {!encState.isDwellingInSilence && (
          <div className="hidden md:flex items-center gap-1 px-1.5 py-1 bg-[#14161B]/80 border border-[#B17D43]/25 rounded-sm">
            {(
              [
                ['plano_amplo', 'Sala'],
                ['plano_encontro', 'Encontro'],
                ['plano_detalhe', 'Mesa'],
              ] as Array<[CameraFraming, string]>
            ).map(([fr, lbl]) => (
              <button
                key={fr}
                type="button"
                onClick={() => onChangeFraming(fr)}
                className={`px-2 py-0.5 text-[11px] rounded-sm cursor-pointer transition-colors ${
                  encState.framing === fr
                    ? 'bg-[#B17D43]/28 text-[#F2E3C9]'
                    : 'text-[#A89A84] hover:text-[#E6D6BC]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Compact Top-Right Utility Controls */}
      <div className="fixed top-4 right-4 z-30 flex items-center gap-1.5">
        {!isSandbox && (
          <button
            type="button"
            data-testid="explore-mesa-from-morning"
            onClick={onExploreCafe}
            className="px-2.5 py-1.5 text-[11px] text-[#E0CCAC] hover:text-[#F5E7CE] bg-[#14161B]/85 border border-[#B17D43]/35 rounded-sm cursor-pointer"
          >
            Mesa Viva
          </button>
        )}
        <button
          type="button"
          onClick={onOpenCaderno}
          aria-label="Abrir Caderno do Porão"
          className="p-2 text-[#D8C9B2] hover:text-[#F2E3C9] bg-[#14161B]/85 border border-[#B17D43]/30 rounded-sm cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={world.muted ? 'Ativar som' : 'Silenciar som'}
          className="p-2 text-[#D8C9B2] hover:text-[#F2E3C9] bg-[#14161B]/85 border border-[#B17D43]/30 rounded-sm cursor-pointer"
        >
          {world.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onOpenPause}
          aria-label="Pausar"
          className="p-2 text-[#D8C9B2] hover:text-[#F2E3C9] bg-[#14161B]/85 border border-[#B17D43]/30 rounded-sm cursor-pointer"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom Literary Dialogue Band OR True Dwelling Silence Strip */}
      {encState.isDwellingInSilence ? (
        <div
          data-testid="dwelling-silence-strip"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-4 px-5 py-2.5 bg-[#121419]/82 border border-[#B17D43]/30 rounded-sm shadow-[0_14px_34px_rgba(0,0,0,0.75)]"
        >
          <span className="font-serif-editorial italic text-sm text-[#D8C8AE]">
            A chuva segue nos vidros altos. O café esfria no seu ritmo.
          </span>
          <button
            type="button"
            data-testid="resume-from-silence-btn"
            onClick={onExitSilence}
            className="px-3 py-1 text-xs text-[#16171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm font-medium cursor-pointer"
          >
            Retomar conversa
          </button>
        </div>
      ) : (
        <div
          data-testid="morning-dialogue-card"
          onClick={() => {
            if (!textFullyRevealed) setRevealedChars(fullText.length);
          }}
          className="fixed bottom-4 left-5 z-30 w-[min(92vw,540px)] bg-[#13151A]/88 border border-[#B17D43]/35 rounded-sm shadow-[0_22px_54px_rgba(0,0,0,0.88)] px-5 py-3.5"
        >
          {/* Speaker + Quiet Controls Row */}
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2.5">
              {step.speaker ? (
                <span className="font-serif-editorial text-xs uppercase tracking-[0.22em] text-[#D8B579]">
                  {step.speaker}
                </span>
              ) : (
                <span className="font-serif-editorial italic text-xs text-[#B6A58B]">
                  Na mesa
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {everydayTopics.length > 0 && (
                <button
                  type="button"
                  data-testid={`everyday-toggle-${episodeId}`}
                  onClick={() => setEverydayMenuOpen((v) => !v)}
                  className="px-2.5 py-1 text-[11px] text-[#CBBBA0] hover:text-[#F0E2C8] border border-[#B17D43]/30 rounded-sm cursor-pointer"
                >
                  {everydayMenuOpen ? 'Fechar assunto' : 'Conversa cotidiana'}
                </button>
              )}
              {step.allowDwellingSilence && (
                <button
                  type="button"
                  data-testid="enter-silence-btn"
                  onClick={onEnterSilence}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] text-[#CBBBA0] hover:text-[#F0E2C8] border border-[#B17D43]/25 rounded-sm cursor-pointer"
                >
                  <Eye className="w-3 h-3" />
                  Ficar em silêncio
                </button>
              )}
            </div>
          </div>

          {/* Sensory Prose & Spoken Lines */}
          {step.sensoryProse && (
            <p className="font-serif-editorial italic text-[13px] leading-relaxed text-[#B9A991] mb-2">
              {step.sensoryProse}
            </p>
          )}
          <div
            onClick={() => {
              if (!textFullyRevealed) setRevealedChars(fullText.length);
            }}
            className="space-y-1.5 cursor-pointer"
          >
            {visibleParagraphs.map((para, idx) => (
              <p
                key={idx}
                className="font-serif-editorial text-[16px] leading-[1.6] text-[#F1E6D2]"
              >
                {para}
              </p>
            ))}
          </div>

          {/* Optional Everyday Bode Micro-Reply */}
          {encState.activeEverydayReply && (
            <div className="mt-3 px-3.5 py-2 bg-[#1B1E25]/90 border-l-2 border-[#D8B579]/70 text-[13px] font-serif-editorial text-[#E4D4B9]">
              <span className="text-[10px] uppercase tracking-[0.18em] text-[#D8B579] block mb-0.5">
                O Bode
              </span>
              {encState.activeEverydayReply}
            </div>
          )}

          {/* Everyday Topics Drawer */}
          {everydayMenuOpen && (
            <div className="mt-3 pt-2.5 border-t border-[#B17D43]/20 flex flex-wrap gap-2">
              {everydayTopics.map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => {
                    onAskEverydayTopic(topic.id);
                    setEverydayMenuOpen(false);
                  }}
                  className="px-3 py-1.5 text-left text-[12px] text-[#E2D2B8] hover:text-[#FAF1DF] bg-[#1B1E25] hover:bg-[#242832] border border-[#B17D43]/30 rounded-sm cursor-pointer"
                >
                  {topic.question}
                </button>
              ))}
            </div>
          )}

          {/* Choices */}
          {showChoices && (
            <div className="mt-3.5 pt-3 border-t border-[#B17D43]/20 flex flex-col gap-2">
              {step.choices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  data-testid={`choice-${choice.id}`}
                  onClick={() => onAdvance(choice.id)}
                  className="w-full text-left px-4 py-2.5 bg-[#1B1E26]/90 hover:bg-[#272B36] border border-[#B17D43]/38 hover:border-[#D8B579]/70 rounded-sm text-[14px] text-[#F1E6D2] transition-colors cursor-pointer"
                >
                  {choice.label}
                </button>
              ))}
            </div>
          )}

          {/* Post-Conclusion Visit Lingering Bar: Free stay, free Mesa Viva, OR explicit Next Morning */}
          {step.isFreeLingering && (
            <div className="mt-3.5 pt-3 border-t border-[#B17D43]/25 flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-[12px] font-serif-editorial italic text-[#BFA98B]">
                {isCompleted
                  ? 'Esta manhã foi vivida. Você pode permanecer no café o quanto quiser.'
                  : 'Você pode descansar à mesa no seu ritmo.'}
              </span>
              <div className="flex items-center gap-2">
                {!isSandbox && (
                  <button
                    type="button"
                    onClick={onExploreCafe}
                    className="px-3 py-1.5 text-[12px] text-[#E6D6BC] bg-[#1E2129] hover:bg-[#292D38] border border-[#B17D43]/40 rounded-sm cursor-pointer"
                  >
                    Explorar Mesa Viva
                  </button>
                )}
                {!isSandbox && isCompleted && nextMorningLabel && (
                  <button
                    type="button"
                    data-testid="start-next-morning-btn"
                    onClick={onStartNextMorning}
                    className="px-4 py-1.5 text-[12px] font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm cursor-pointer"
                  >
                    {nextMorningLabel}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
