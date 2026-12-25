import React, { useEffect, useRef, useState } from 'react';
import { DoorOpen, Pause } from 'lucide-react';
import { ASSETS, resolveBodePoseAsset } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { getEpisodeImplementationStatus } from '../game/dramaturgia';
import {
  RECURRING_MEDO_JAR_STAGE_LAYOUT,
  resolveRecurringAdultChairStageLayout,
} from '../game/progressiveHintsHelpers';
import {
  getVisitDepartureScript,
  resolveMorningDepartureStaging,
  resolveVisitIntervalStage,
} from '../game/visitLifecycle';
import { WorldState } from '../game/types';
import { SEATED_BODE_STAGE_RECT, TABLE_TOP_Y } from './encounter/encounterStageAssets';
import { HomeReflectionView } from './HomeReflectionView';

interface VisitIntervalViewProps {
  world: WorldState;
  paused?: boolean;
  onOpenPause?: () => void;
  onCompleteFarewell: () => void;
  onStayAtCafe: () => void;
  onEnterHomeReflection: () => void;
  onBriefPassageNextMorning?: () => void;
  onLingerInHome: () => void;
  onOpenDomesticNotebook: () => void;
  onReturnNextMorning: () => void;
}

const DESIGN_WIDTH = 1600;
const DESIGN_HEIGHT = 900;

export const VisitIntervalView: React.FC<VisitIntervalViewProps> = ({
  world,
  paused = false,
  onOpenPause,
  onCompleteFarewell,
  onStayAtCafe,
  onEnterHomeReflection,
  onBriefPassageNextMorning,
  onLingerInHome,
  onOpenDomesticNotebook,
  onReturnNextMorning,
}) => {
  const rainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef<boolean>(paused);
  const exitTimerRef = useRef<number | null>(null);
  const [exitingThroughDoor, setExitingThroughDoor] = useState(false);
  const [doorHovered, setDoorHovered] = useState(false);
  const [stageScale, setStageScale] = useState(() => {
    if (typeof window === 'undefined') return 1;
    return Math.max(window.innerWidth / DESIGN_WIDTH, window.innerHeight / DESIGN_HEIGHT);
  });

  const script = getVisitDepartureScript(world);
  const stage = resolveVisitIntervalStage(world.visit);
  const isFarewell = stage === 'farewell';
  const isHome = stage === 'home';
  const staging = resolveMorningDepartureStaging(world);
  const persistedChairLayout = resolveRecurringAdultChairStageLayout(world);
  const hasUnlockedMedoJar =
    staging.episodeId === '003' ||
    Boolean(world.dramaturgia.medoLabeled || world.encounter003.jarPlacedOnShelf);
  const hasUnlockedAdultChair =
    staging.episodeId === '009' ||
    staging.episodeId === '015' ||
    staging.episodeId === '017' ||
    Boolean(world.dramaturgia.adultChairPlaced);

  const canOfferBriefPassage =
    !isFarewell &&
    !isHome &&
    Boolean(onBriefPassageNextMorning) &&
    Boolean(script.nextEpisodeId) &&
    getEpisodeImplementationStatus(script.nextEpisodeId!) === 'playable';

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const updateScale = () => {
      setStageScale(
        Math.max(window.innerWidth / DESIGN_WIDTH, window.innerHeight / DESIGN_HEIGHT)
      );
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (isHome) return;
    if (isFarewell) {
      // Preserve Cup 006's post-vinyl silence strictly — never reintroduce music to fill the room
      cafeAudio.setMorningVariation(staging.episodeId);
      if (staging.preserveVinylSilence) {
        cafeAudio.setVinylScratchLoop(false);
      }
      cafeAudio.setAcousticEnvironment(exitingThroughDoor ? 'street' : 'interior');
    } else {
      cafeAudio.setAcousticEnvironment('street');
    }
  }, [isFarewell, isHome, staging.episodeId, staging.preserveVinylSilence, exitingThroughDoor]);

  // Soft rain outside during brief street passage
  useEffect(() => {
    if (isFarewell || isHome) return;
    const canvas = rainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const drops = Array.from({ length: 110 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 14 + Math.random() * 24,
      speed: 0.52 + Math.random() * 0.5,
      alpha: 0.08 + Math.random() * 0.18,
    }));

    const drawStatic = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 1;
      for (const d of drops) {
        const px = d.x * canvas.width;
        const py = d.y * canvas.height;
        ctx.strokeStyle = `rgba(176, 204, 222, ${d.alpha * 0.75})`;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - d.len * 0.13, py + d.len);
        ctx.stroke();
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
      drawStatic();
    };
    resize();
    window.addEventListener('resize', resize);

    if (world.reducedMotion) {
      return () => window.removeEventListener('resize', resize);
    }

    let last = performance.now();
    const tick = (now: number) => {
      const dt = pausedRef.current ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!pausedRef.current) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.lineWidth = 1;
        for (const d of drops) {
          d.y += d.speed * dt;
          d.x -= d.speed * 0.12 * dt;
          if (d.y > 1.05) {
            d.y = -0.05;
            d.x = Math.random() * 1.15;
          }
          const px = d.x * canvas.width;
          const py = d.y * canvas.height;
          ctx.strokeStyle = `rgba(176, 204, 222, ${d.alpha})`;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - d.len * 0.13, py + d.len);
          ctx.stroke();
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [isFarewell, isHome, world.reducedMotion]);

  if (isHome) {
    return (
      <HomeReflectionView
        world={world}
        paused={paused}
        onOpenPause={onOpenPause}
        onLingerInHome={onLingerInHome}
        onOpenDomesticNotebook={onOpenDomesticNotebook}
        onReturnNextMorning={onReturnNextMorning}
      />
    );
  }

  const farewellBackdropSrc = ASSETS[staging.backdropKey];
  const backdropSrc = isFarewell ? farewellBackdropSrc : ASSETS.ruaChuvosa;
  const bodeAssetSrc = resolveBodePoseAsset(staging.bodePose, undefined, staging.bodeVariant);
  const medoJarSrc = ASSETS.frascoMedoRotulado003 ?? ASSETS.frascoEscuroAberto003;

  const triggerDoorExit = () => {
    if (paused || exitingThroughDoor) return;
    if (world.reducedMotion) {
      onCompleteFarewell();
      return;
    }
    setExitingThroughDoor(true);
    cafeAudio.playWoodCreak();
    cafeAudio.setAcousticEnvironment('street');
    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      setExitingThroughDoor(false);
      onCompleteFarewell();
    }, 560);
  };

  const handleStepOutside = () => {
    triggerDoorExit();
  };

  // Subtle exterior morning light shift across intervals without spoiling what awaits inside
  const intervalLightFilter =
    script.completedEpisodeId === '001'
      ? 'brightness(0.74) saturate(0.88) hue-rotate(-4deg)'
      : script.completedEpisodeId === '002'
        ? 'brightness(0.8) saturate(0.82) contrast(1.04)'
        : 'brightness(0.72) saturate(0.85) contrast(1.06)';

  const isTableOrShelfRoom =
    staging.settingKind === 'table_room' || staging.settingKind === 'shelf_counter';
  const showOakTableForeground = isFarewell && isTableOrShelfRoom;
  const showShelfMedoJar =
    isFarewell &&
    isTableOrShelfRoom &&
    hasUnlockedMedoJar &&
    (staging.episodeId === '003' || staging.episodeId !== '014');
  const showPersistedChair =
    isFarewell &&
    staging.settingKind === 'table_room' &&
    hasUnlockedAdultChair;

  // Perspective shift toward the street threshold when crossing out of the café
  const doorShiftTransform = exitingThroughDoor
    ? `translate(-50%, -50%) scale(${(stageScale * 1.13).toFixed(4)}) translate(112px, 22px)`
    : `translate(-50%, -50%) scale(${stageScale.toFixed(4)})`;

  const hasMaterialElement = (id: string) => staging.materialElements.includes(id);

  return (
    <main
      data-testid="visit-interval-view"
      data-interval-phase={stage}
      data-completed-episode={script.completedEpisodeId}
      data-pending-next={script.nextEpisodeId ?? 'none'}
      data-departure-setting={isFarewell ? staging.settingKind : 'street'}
      data-preserve-vinyl-silence={isFarewell && staging.preserveVinylSilence ? 'true' : 'false'}
      aria-label={isFarewell ? script.farewellHeading : script.intervalHeading}
      className="relative h-screen w-screen overflow-hidden bg-[#13151A] text-[#E6D6BC] flex flex-col justify-end select-none"
    >
      {isFarewell ? (
        /* In-café material departure stage anchored in the exact 1600×900 architectural room */
        <div
          className="absolute left-1/2 top-1/2 origin-center transition-transform duration-[560ms] ease-out"
          style={{
            width: `${DESIGN_WIDTH}px`,
            height: `${DESIGN_HEIGHT}px`,
            transform: doorShiftTransform,
          }}
        >
          {/* Real lived café interior backdrop for this morning */}
          <img
            src={backdropSrc}
            alt="Interior silencioso da cafeteria no momento da saída"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-center"
            style={{
              filter:
                staging.episodeId === '006'
                  ? 'brightness(0.84) saturate(0.86) contrast(1.04)'
                  : staging.settingKind === 'cellar_threshold'
                    ? 'brightness(0.88) contrast(1.06)'
                    : 'brightness(0.86) saturate(0.95)',
            }}
          />

          {/* Single physical corked Medo jar returned to the shelf (003 & subsequent table mornings) */}
          {showShelfMedoJar && (
            <div
              data-testid="farewell-shelf-medo-jar"
              className="absolute pointer-events-none z-[11]"
              style={{
                left: `${RECURRING_MEDO_JAR_STAGE_LAYOUT.leftPx}px`,
                top: `${RECURRING_MEDO_JAR_STAGE_LAYOUT.topPx}px`,
                width: `${RECURRING_MEDO_JAR_STAGE_LAYOUT.widthPx}px`,
                height: `${RECURRING_MEDO_JAR_STAGE_LAYOUT.heightPx}px`,
              }}
            >
              <img
                src={medoJarSrc}
                alt="Frasco Medo arrolhado na estante"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.72)]"
              />
              <img
                src={ASSETS.rolhaFrasco003}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute left-1/2 -top-1 -translate-x-1/2 w-[26px] h-[18px] object-contain"
              />
            </div>
          )}

          {/* Persisted adult chair positioned exactly where the player left it in Cup 009 */}
          {showPersistedChair && (
            <div
              data-testid="farewell-persisted-chair"
              data-chair-position={staging.persistedChairPosition}
              className="absolute pointer-events-none z-[11]"
              style={{
                left: `${persistedChairLayout.leftPx}px`,
                top: `${persistedChairLayout.topPx}px`,
                width: `${persistedChairLayout.widthPx}px`,
                height: `${persistedChairLayout.heightPx}px`,
                transform: `rotate(${persistedChairLayout.rotateDeg}deg) scale(${persistedChairLayout.scale})`,
              }}
            >
              <img
                src={ASSETS.cadeiraAdulta004}
                alt="Cadeira adulta disposta no salão"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain drop-shadow-[0_22px_28px_rgba(0,0,0,0.78)] opacity-92"
              />
            </div>
          )}

          {/* O Bode anchored at canonical café scale & horizon (never generic bodePorta) */}
          {staging.bodeVisible && (
            <div
              data-testid="farewell-bode-figure"
              data-bode-pose={staging.bodePose}
              data-bode-variant={staging.bodeVariant}
              className="absolute pointer-events-none z-[12]"
              style={
                staging.bodeVariant === 'seated'
                  ? {
                      left: `${SEATED_BODE_STAGE_RECT.left}px`,
                      bottom: `${SEATED_BODE_STAGE_RECT.bottom}px`,
                      width: `${SEATED_BODE_STAGE_RECT.width}px`,
                      height: `${SEATED_BODE_STAGE_RECT.height}px`,
                    }
                  : {
                      left: staging.settingKind === 'cellar_surface' ? '920px' : '900px',
                      bottom: '214px',
                      width: '410px',
                      height: '560px',
                    }
              }
            >
              <img
                src={bodeAssetSrc}
                alt={staging.bodeGestureLabel}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain object-bottom drop-shadow-[0_22px_38px_rgba(0,0,0,0.84)]"
              />
            </div>
          )}

          {/* Grounded Frontal Oak Table Surface matching MorningEncounterView's exact horizon */}
          {showOakTableForeground && (
            <>
              <img
                src={ASSETS.mesaFrontal}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-fill pointer-events-none z-[14]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-[14]"
                style={{
                  left: '440px',
                  top: `${TABLE_TOP_Y - 1}px`,
                  width: '720px',
                  height: '20px',
                  background:
                    'radial-gradient(ellipse 68% 100% at 50% 0%, rgba(7,5,4,0.72) 0%, rgba(7,5,4,0.34) 52%, rgba(7,5,4,0) 100%)',
                }}
              />
            </>
          )}

          {/* Interactive architectural exit threshold integrated unobtrusively into the café exit edge */}
          <button
            type="button"
            data-testid="farewell-exit-door"
            disabled={paused || exitingThroughDoor}
            tabIndex={paused ? -1 : 0}
            onMouseEnter={() => setDoorHovered(true)}
            onMouseLeave={() => setDoorHovered(false)}
            onFocus={() => setDoorHovered(true)}
            onBlur={() => setDoorHovered(false)}
            onClick={triggerDoorExit}
            aria-label={`${staging.exitDoorLabel} — sair da cafeteria para a rua chuvosa`}
            title={staging.exitDoorLabel}
            className="group absolute z-[24] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8B579]/75 disabled:cursor-default text-left"
            style={{
              left: '96px',
              top: '132px',
              width: '218px',
              height: '446px',
            }}
          >
            {/* Soft cool street-rain refraction along the stone exit bay on hover/focus (zero pasted frame) */}
            <div
              className="pointer-events-none absolute inset-0 rounded-[4px] transition-opacity duration-300"
              style={{
                opacity: doorHovered ? 1 : 0,
                background:
                  'radial-gradient(ellipse 80% 72% at 38% 50%, rgba(168, 200, 224, 0.22) 0%, rgba(112, 146, 174, 0.08) 54%, transparent 100%)',
              }}
            />
            {/* Quiet brass-trimmed threshold cue anchored beside the stone sill */}
            <div
              className="absolute left-3 bottom-6 inline-flex items-center gap-2 px-3 py-1.5 rounded-sm border transition-all duration-300"
              style={{
                borderColor: doorHovered
                  ? 'rgba(216, 181, 121, 0.64)'
                  : 'rgba(177, 125, 67, 0.34)',
                background: doorHovered
                  ? 'rgba(21, 23, 29, 0.92)'
                  : 'rgba(21, 23, 29, 0.78)',
                boxShadow: doorHovered
                  ? '0 10px 26px rgba(0,0,0,0.72)'
                  : '0 6px 16px rgba(0,0,0,0.56)',
              }}
            >
              <DoorOpen className="w-3.5 h-3.5 text-[#D8B579] shrink-0" />
              <span className="text-[11px] tracking-[0.14em] uppercase text-[#EADCC4] whitespace-nowrap">
                {staging.exitDoorLabel}
              </span>
            </div>
          </button>

          {/* Morning-specific closing material elements clearly visible on the oak table flanks / threshold */}
          {hasMaterialElement('folded_stained_cloth_002') && (
            <div
              data-testid="farewell-prop-folded-cloth-002"
              className="absolute pointer-events-none z-[16]"
              style={{ left: '348px', top: '610px', width: '162px', height: '88px' }}
            >
              <img
                src={ASSETS.panoSprite}
                alt="Pano bordô dobrado e manchado de café"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain rotate-[-9deg] brightness-90 saturate-95 drop-shadow-[0_14px_18px_rgba(0,0,0,0.78)]"
              />
            </div>
          )}

          {hasMaterialElement('resting_silver_spoon_002') && (
            <img
              data-testid="farewell-prop-spoon-002"
              src={ASSETS.colherSprite}
              alt="Colher de prata em repouso sobre a mesa"
              referrerPolicy="no-referrer"
              className="absolute pointer-events-none z-[16] object-contain rotate-[14deg] drop-shadow-[0_10px_14px_rgba(0,0,0,0.75)]"
              style={{ left: '1088px', top: '626px', width: '142px', height: '62px' }}
            />
          )}

          {hasMaterialElement('silent_gramophone_006') && (
            <div
              data-testid="farewell-prop-silent-gramophone-006"
              className="absolute pointer-events-none z-[16]"
              style={{ left: '1256px', top: '446px', width: '214px', height: '248px' }}
            >
              <img
                src={ASSETS.vitrola006}
                alt="Vitrola parada em silêncio"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain brightness-90 drop-shadow-[0_18px_24px_rgba(0,0,0,0.82)]"
              />
            </div>
          )}

          {hasMaterialElement('brass_mirror_resting_006') && (
            <div
              data-testid="farewell-prop-mirror-006"
              aria-label="Espelho de latão articulado em repouso sobre a mesa"
              className="absolute pointer-events-none z-[16]"
              style={{ left: '1088px', top: '496px', width: '132px', height: '176px' }}
            >
              <svg
                viewBox="0 0 180 220"
                className="h-full w-full drop-shadow-[0_16px_22px_rgba(0,0,0,0.84)]"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="farewellBrass006" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#B89154" />
                    <stop offset="48%" stopColor="#7A5A2B" />
                    <stop offset="100%" stopColor="#463116" />
                  </linearGradient>
                  <radialGradient id="farewellMirrorGlass006" cx="42%" cy="34%" r="68%">
                    <stop offset="0%" stopColor="#3B3E44" />
                    <stop offset="58%" stopColor="#1D1F24" />
                    <stop offset="100%" stopColor="#101115" />
                  </radialGradient>
                </defs>
                {/* Weighted antique brass foot */}
                <ellipse cx="90" cy="204" rx="44" ry="10" fill="rgba(0,0,0,0.52)" />
                <ellipse cx="90" cy="198" rx="38" ry="9" fill="url(#farewellBrass006)" stroke="#3D2A11" strokeWidth="2" />
                <rect x="84" y="166" width="12" height="30" rx="4" fill="url(#farewellBrass006)" />
                {/* Curved arch cradle & side pivots */}
                <path
                  d="M 38 92 C 38 150, 60 172, 90 172 C 120 172, 142 150, 142 92"
                  fill="none"
                  stroke="url(#farewellBrass006)"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <circle cx="38" cy="94" r="6" fill="url(#farewellBrass006)" stroke="#2C1D0B" strokeWidth="1.5" />
                <circle cx="142" cy="94" r="6" fill="url(#farewellBrass006)" stroke="#2C1D0B" strokeWidth="1.5" />
                {/* Oval brass frame & dim tarnished mirror surface */}
                <ellipse cx="90" cy="94" rx="46" ry="62" fill="url(#farewellBrass006)" stroke="#33220E" strokeWidth="2.5" />
                <ellipse cx="90" cy="94" rx="39" ry="54" fill="url(#farewellMirrorGlass006)" />
                {/* Subtle candle-warm diagonal sheen & antique tarnish smudge */}
                <path
                  d="M 64 56 L 106 46 L 76 134 L 56 122 Z"
                  fill="rgba(224, 198, 152, 0.08)"
                />
                <ellipse cx="104" cy="112" rx="14" ry="9" fill="rgba(96, 82, 62, 0.16)" />
              </svg>
            </div>
          )}

          {hasMaterialElement('cracked_contrast_cup_006') && (
            <img
              data-testid="farewell-prop-cup-006"
              src={ASSETS.xicara006Borda}
              alt="Xícara rachada de contraste em repouso"
              referrerPolicy="no-referrer"
              className="absolute pointer-events-none z-[16] object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.78)]"
              style={{ left: '946px', top: '574px', width: '138px', height: '120px' }}
            />
          )}

          {hasMaterialElement('second_untouched_cup_009') && (
            <>
              <img
                data-testid="farewell-prop-second-cup-009"
                src={ASSETS.segundaXicara004 ?? ASSETS.xicara}
                alt="Segunda xícara intacta sobre a mesa"
                referrerPolicy="no-referrer"
                className="absolute pointer-events-none z-[16] object-contain drop-shadow-[0_16px_20px_rgba(0,0,0,0.8)]"
                style={{ left: '1052px', top: '580px', width: '132px', height: '112px' }}
              />
              <img
                src={ASSETS.buleFerro009}
                alt="Bule de ferro sobre a mesa"
                referrerPolicy="no-referrer"
                className="absolute pointer-events-none z-[16] object-contain drop-shadow-[0_16px_22px_rgba(0,0,0,0.8)]"
                style={{ left: '408px', top: '568px', width: '142px', height: '136px' }}
              />
            </>
          )}

          {hasMaterialElement('water_bowl_doorway_011') && (
            <img
              data-testid="farewell-prop-water-bowl-011"
              src={ASSETS.tigelaAgua011}
              alt="Tigela de água junto à fresta da porta"
              referrerPolicy="no-referrer"
              className="absolute pointer-events-none z-[16] object-contain drop-shadow-[0_14px_18px_rgba(0,0,0,0.78)]"
              style={{ left: '688px', top: '566px', width: '176px', height: '112px' }}
            />
          )}

          {hasMaterialElement('clean_cloth_doorway_011') && (
            <img
              src={ASSETS.panoSprite}
              alt="Pano dobrado junto ao limiar"
              referrerPolicy="no-referrer"
              className="absolute pointer-events-none z-[16] object-contain rotate-[6deg] opacity-88 drop-shadow-[0_12px_16px_rgba(0,0,0,0.74)]"
              style={{ left: '496px', top: '586px', width: '132px', height: '74px' }}
            />
          )}

          {hasMaterialElement('cord_free_cup_015') && (
            <>
              <img
                data-testid="farewell-prop-cord-free-cup-015"
                src={ASSETS.xicara}
                alt="Xícara livre da corda em repouso sobre a mesa"
                referrerPolicy="no-referrer"
                className="absolute pointer-events-none z-[16] object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.8)]"
                style={{ left: '416px', top: '576px', width: '136px', height: '116px' }}
              />
              {/* Loose severed cord remnant resting beside the saucer — knife already put away */}
              <svg
                aria-hidden="true"
                viewBox="0 0 180 60"
                className="absolute pointer-events-none z-[16]"
                style={{ left: '1044px', top: '622px', width: '152px', height: '50px' }}
              >
                <path
                  d="M 10 38 C 44 18, 72 48, 108 26 C 126 16, 150 22, 168 32"
                  fill="none"
                  stroke="#A88E69"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  opacity="0.82"
                />
                <path
                  d="M 12 39 C 46 20, 74 49, 109 27"
                  fill="none"
                  stroke="#5E4B32"
                  strokeWidth="1.4"
                  strokeDasharray="4 4"
                  opacity="0.72"
                />
              </svg>
            </>
          )}

          {hasMaterialElement('low_flame_lantern_016') && (
            <div
              data-testid="farewell-prop-lantern-016"
              className="absolute pointer-events-none z-[16]"
              style={{ left: '688px', top: '446px', width: '154px', height: '214px' }}
            >
              <div
                className="absolute inset-0 rounded-full blur-2xl"
                style={{
                  background:
                    'radial-gradient(circle, rgba(226, 166, 84, 0.32) 0%, rgba(226, 166, 84, 0) 70%)',
                }}
              />
              <img
                src={ASSETS.lamparina016}
                alt="Lampião aceso baixo junto à passagem do porão"
                referrerPolicy="no-referrer"
                className="relative h-full w-full object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.82)]"
              />
            </div>
          )}

          {(hasMaterialElement('resting_saucer') ||
            hasMaterialElement('cracked_cup_resting')) && (
            <img
              data-testid="farewell-prop-resting-cup"
              src={ASSETS.xicaraVazia}
              alt="Xícara e pires em repouso sobre a mesa"
              referrerPolicy="no-referrer"
              className="absolute pointer-events-none z-[16] object-contain drop-shadow-[0_14px_18px_rgba(0,0,0,0.78)]"
              style={{ left: '532px', top: '586px', width: '126px', height: '106px' }}
            />
          )}

          {hasMaterialElement('closed_cellar_door_007') && (
            <div
              data-testid="farewell-prop-cellar-lock-007"
              className="absolute pointer-events-none z-[16] rounded-sm border border-[#735A3B]/35 bg-[#121318]/48 px-3 py-1.5"
              style={{ left: '724px', top: '536px' }}
            >
              <span className="text-[11px] tracking-[0.16em] uppercase text-[#C7B18F]/85">
                Porta do porão fechada
              </span>
            </div>
          )}
        </div>
      ) : (
        /* Outdoor rainy street passage backdrop */
        <img
          src={backdropSrc}
          alt="A porta fechada e a rua chuvosa diante da cafeteria"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center transition-all duration-1000"
          style={{ filter: intervalLightFilter }}
        />
      )}

      {/* Subtle rain layer during outdoor sensory street passage */}
      {!isFarewell && (
        <canvas
          ref={rainCanvasRef}
          className="absolute inset-0 h-full w-full pointer-events-none z-10"
          aria-hidden="true"
        />
      )}

      {/* Measured atmospheric scrim — keeps the upper café room, Bode, and table props luminous */}
      <div
        className="absolute inset-0 pointer-events-none z-10"
        style={{
          background: isFarewell
            ? 'linear-gradient(to top, rgba(16, 17, 22, 0.86) 0%, rgba(16, 17, 22, 0.24) 32%, rgba(16, 17, 22, 0.08) 100%)'
            : 'linear-gradient(to top, rgba(14, 16, 21, 0.94) 0%, rgba(14, 16, 21, 0.54) 52%, rgba(14, 16, 21, 0.28) 100%)',
        }}
      />

      {/* Discreet corner pause button */}
      {onOpenPause && (
        <div
          className={`fixed top-4 right-5 z-30 ${paused ? 'pointer-events-none opacity-60' : ''}`}
          aria-hidden={paused}
        >
          <button
            type="button"
            data-testid="open-pause-btn"
            disabled={paused}
            tabIndex={paused ? -1 : 0}
            onClick={() => {
              if (paused) return;
              onOpenPause();
            }}
            aria-label="Menu de pausa (Esc)"
            title="Pausa (Esc)"
            className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#15171D]/76 hover:bg-[#15171D]/92 border border-[#B17D43]/25 rounded-sm transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Compact, understated Farewell or Brief Sensory Street Passage toward Home */}
      <section
        aria-hidden={paused}
        className={`relative z-20 mx-auto w-[92%] px-5 py-4 bg-[#15171D]/84 border border-[#B17D43]/24 rounded-sm shadow-[0_24px_64px_rgba(0,0,0,0.86)] ${
          isFarewell ? 'max-w-lg mb-5' : 'max-w-xl mb-12 px-6 py-6'
        } ${paused ? 'pointer-events-none' : ''}`}
      >
        <p className="text-[11px] tracking-[0.22em] uppercase text-[#C7B18F]/80">
          {isFarewell ? script.farewellHeading : script.intervalHeading}
        </p>

        {isFarewell ? (
          <>
            <p className="mt-1.5 text-sm italic text-[#BFB09B] leading-relaxed">
              {staging.bodeGestureLabel}
            </p>
            {script.bodeFarewellLines.length > 0 && (
              <div className="mt-2 space-y-1 font-display text-lg sm:text-xl text-[#F2E6D2] leading-snug">
                {script.bodeFarewellLines.map((line, idx) => (
                  <p key={idx}>{line}</p>
                ))}
              </div>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                data-testid="farewell-stay-btn"
                disabled={paused || exitingThroughDoor}
                tabIndex={paused ? -1 : 0}
                onClick={() => {
                  if (paused || exitingThroughDoor) return;
                  onStayAtCafe();
                }}
                className="px-4 py-2 text-xs sm:text-sm text-[#D8C9B2] hover:text-[#F4EAD6] bg-[#1D2028] hover:bg-[#272B35] border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap shrink-0"
              >
                Ficar mais um pouco
              </button>
              <button
                type="button"
                data-testid="farewell-step-outside-btn"
                disabled={paused || exitingThroughDoor}
                tabIndex={paused ? -1 : 0}
                onClick={handleStepOutside}
                className="px-6 py-2 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap shrink-0"
              >
                Sair para a rua
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mt-3 space-y-2 font-display text-lg sm:text-xl text-[#EDE0CB] leading-relaxed">
              {script.intervalProse.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              {canOfferBriefPassage ? (
                <button
                  type="button"
                  data-testid="interval-brief-passage-btn"
                  disabled={paused}
                  tabIndex={paused ? -1 : 0}
                  onClick={() => {
                    if (paused) return;
                    onBriefPassageNextMorning?.();
                  }}
                  className="px-4 py-2 text-xs text-[#CFC0A8] hover:text-[#F4EAD6] bg-[#1A1D24]/86 hover:bg-[#242832] border border-[#B17D43]/28 rounded-sm transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap shrink-0"
                >
                  Passagem breve · Próxima manhã
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                data-testid="interval-close-cup-btn"
                disabled={paused}
                tabIndex={paused ? -1 : 0}
                onClick={() => {
                  if (paused) return;
                  onEnterHomeReflection();
                }}
                className="px-6 py-2.5 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap shrink-0"
              >
                Encerrar xícara
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
};
