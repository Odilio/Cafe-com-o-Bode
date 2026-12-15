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
import { DramaturgiaState, ManifestationId, PerspectiveId, WorldState } from '../game/types';
import { clientToCoverPercent, useCoverFrame } from '../utils/coverFrame';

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

/**
 * Physical resting coordinates (% of the 16:9 espelho_porao_r1.webp painting) for the 9 Portal I vestiges
 * distributed along the left and right stone ledges & damp cellar floor, strictly outside the painted
 * mirror glass (x: 36–68%) and above the bottom cinematic literary overlay.
 */
const RUPTURA1_FLOOR_POSITIONS: Record<string, { x: number; y: number }> = {
  xicara_rachada: { x: 14.5, y: 74.5 },
  frasco_medo: { x: 21.5, y: 76.5 },
  guardanapo_rasgado: { x: 12.5, y: 82.5 },
  faca_limpa: { x: 24.5, y: 83.5 },
  lamparina: { x: 75.5, y: 74.5 },
  pano_escuro: { x: 83.5, y: 75.5 },
  cadeira_vazia: { x: 91.0, y: 72.5 },
  sal: { x: 76.5, y: 83.0 },
  gota_cafe: { x: 86.5, y: 83.5 },
};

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
      return <img src={ASSETS.lamparina016} alt="" aria-hidden="true" className={cls} draggable={false} />;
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

type MirrorVisualMoment = 0 | 1 | 2;

/**
 * Bespoke multi-moment visual reflection manifested strictly INSIDE the painted antique mirror glass
 * of espelho_porao_r1.webp for every RUPTURA1_OBJECTS vestige.
 * Moment 0 -> 1 -> 2 unfolds purely visually (clips, masks, dissolves, shadows, reflections, assets)
 * during `object_approached`, settling at moment 2 when `manifested` / `sealed` / `concluded`.
 */
function renderMirrorGlassManifestation(
  objectId: string,
  sealed: boolean,
  moment: MirrorVisualMoment = 2
): React.ReactNode {
  const glowColor = sealed ? 'rgba(220, 174, 96, 0.30)' : 'rgba(186, 152, 102, 0.20)';
  const m1 = moment >= 1;
  const m2 = moment >= 2;

  switch (objectId) {
    case 'xicara_rachada':
      return (
        <div
          data-testid="ruptura1-mirror-manifestation"
          data-manifest-id={objectId}
          data-mirror-moment={moment}
          data-relational-composition="mark_and_warm_function"
          className="relative flex h-full w-full items-center justify-center overflow-hidden"
        >
          {/* Moment 0: cool shadow on fracture -> Moment 1: warm coffee ember -> Moment 2: calm rising steam */}
          <div
            className="absolute inset-0 transition-opacity duration-700 ease-out"
            style={{
              opacity: m2 ? 1 : m1 ? 0.68 : 0.28,
              background: `radial-gradient(ellipse 68% 58% at 50% 54%, ${glowColor} 0%, rgba(28, 18, 12, 0.25) 56%, transparent 80%)`,
            }}
          />
          <svg viewBox="0 0 120 200" className="pointer-events-none absolute inset-0 h-full w-full">
            {/* Moment 0: hairline fracture trace clearly etched in cool porcelain light */}
            <path
              d="M74 104 L69 116 L75 127 L71 135"
              fill="none"
              stroke={m2 ? '#f0d39a' : 'rgba(226,214,196,0.78)'}
              strokeWidth={m1 ? '1.3' : '1.7'}
              strokeLinecap="round"
              className="transition-all duration-700"
              style={{ opacity: m1 ? 0.78 : 0.96 }}
            />
            {/* Moment 1: dark coffee ellipse filling warmth inside the cup */}
            <ellipse
              cx="60"
              cy="104"
              rx="22"
              ry="6.2"
              fill="rgba(42, 22, 11, 0.78)"
              stroke="rgba(218, 172, 106, 0.42)"
              strokeWidth="0.9"
              className="transition-all duration-700"
              style={{
                opacity: m1 ? 0.9 : 0,
                transformOrigin: '60px 104px',
                transform: m1 ? 'scale(1)' : 'scale(0.65)',
              }}
            />
            {/* Moment 2: calm rising steam proving preserved heat and function */}
            <g className="transition-all duration-700" style={{ opacity: m2 ? 0.74 : 0 }}>
              <path
                d="M52 86 C45 66, 62 52, 50 30"
                fill="none"
                stroke="rgba(244,226,192,0.52)"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M68 84 C75 64, 58 48, 70 26"
                fill="none"
                stroke="rgba(232,208,166,0.38)"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
          </svg>
          <img
            src={ASSETS.xicara014Marcada}
            alt="Reflexo da xícara marcada com café e vapor quente preservando a função"
            className="relative mt-[18%] h-[42%] w-[72%] object-contain mix-blend-screen transition-all duration-700 ease-out"
            style={{
              opacity: m2 ? 0.92 : m1 ? 0.74 : 0.46,
              filter: m2
                ? 'brightness(0.98) contrast(1.1) drop-shadow(0 0 24px rgba(224,180,108,0.36))'
                : m1
                  ? 'brightness(0.86) contrast(1.14) drop-shadow(0 0 14px rgba(186,136,72,0.22))'
                  : 'grayscale(0.55) brightness(0.72) contrast(1.2)',
              transform: m2 ? 'scale(1)' : m1 ? 'scale(0.97)' : 'scale(0.93)',
            }}
            draggable={false}
          />
        </div>
      );
    case 'frasco_medo':
      return (
        <div
          data-testid="ruptura1-mirror-manifestation"
          data-manifest-id={objectId}
          data-mirror-moment={moment}
          data-relational-composition="name_and_recognition"
          className="relative flex h-full w-full items-center justify-center overflow-hidden"
        >
          {/* Moment 0: unnamed dark bottle in shadow -> Moment 1: cork lifts & cold mist rises -> Moment 2: recognition & label */}
          <div
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              opacity: m2 ? 1 : m1 ? 0.78 : 0.48,
              background:
                'radial-gradient(ellipse 72% 70% at 50% 44%, rgba(164, 154, 146, 0.26) 0%, rgba(18, 16, 18, 0.46) 55%, transparent 82%)',
            }}
          />
          <svg viewBox="0 0 120 200" className="pointer-events-none absolute inset-0 h-full w-full">
            {/* Moment 0 -> 1: cork lifting off bottle neck */}
            <rect
              x="54"
              y={m1 ? '88' : '102'}
              width="12"
              height="9"
              rx="1.8"
              fill="rgba(164, 126, 86, 0.72)"
              className="transition-all duration-700"
              style={{
                opacity: m2 ? 0.24 : m1 ? 0.56 : 0.85,
                transform: m1 ? 'translate(10px, -8px) rotate(14deg)' : 'translate(0px, 0px)',
                transformOrigin: '60px 102px',
              }}
            />
            {/* Moment 1 -> 2: cold mist curling upward */}
            <g className="transition-all duration-700" style={{ opacity: m1 ? 0.86 : 0 }}>
              <path
                d="M60 116 C48 88, 74 72, 56 44"
                fill="none"
                stroke="rgba(225,216,204,0.40)"
                strokeWidth="5.5"
                strokeLinecap="round"
              />
              <path
                d="M63 120 C75 94, 46 76, 65 40"
                fill="none"
                stroke="rgba(205,194,182,0.28)"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </g>
            {/* Moment 2: quiet chalk word & calm kraft label silhouette */}
            <g className="transition-all duration-700" style={{ opacity: m2 ? 0.92 : 0 }}>
              <text
                x="60"
                y="46"
                textAnchor="middle"
                fontFamily="Georgia, serif"
                fontStyle="italic"
                fontSize="18"
                letterSpacing="1.6"
                fill="rgba(244,234,214,0.86)"
              >
                Medo
              </text>
              <line
                x1="34"
                y1="53"
                x2="86"
                y2="53"
                stroke="rgba(224,206,178,0.42)"
                strokeWidth="0.9"
                strokeDasharray="2 3"
              />
              <rect
                x="47"
                y="138"
                width="26"
                height="11"
                rx="1"
                fill="rgba(218, 198, 162, 0.28)"
                stroke="rgba(228, 206, 168, 0.56)"
                strokeWidth="0.8"
              />
            </g>
          </svg>
          <img
            src={ASSETS.frascoEscuroAberto003}
            alt="Reflexo do frasco aberto do Medo com a palavra nomeada em giz"
            className="relative mt-[26%] h-[36%] w-[54%] object-contain transition-all duration-700 ease-out"
            style={{
              opacity: m2 ? 0.86 : m1 ? 0.72 : 0.54,
              filter: m2
                ? 'brightness(0.96) drop-shadow(0 0 22px rgba(195,186,174,0.28))'
                : m1
                  ? 'brightness(0.8) contrast(1.1)'
                  : 'brightness(0.58) contrast(1.22)',
            }}
            draggable={false}
          />
        </div>
      );
    case 'guardanapo_rasgado':
      return (
        <div
          data-testid="ruptura1-mirror-manifestation"
          data-manifest-id={objectId}
          data-mirror-moment={moment}
          data-relational-composition="word_and_boundary_bell"
          className="relative flex h-full w-full items-center justify-center overflow-hidden"
        >
          <div
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              opacity: m2 ? 1 : m1 ? 0.65 : 0.3,
              background: `radial-gradient(ellipse 65% 58% at 50% 48%, ${glowColor} 0%, transparent 76%)`,
            }}
          />
          <svg viewBox="0 0 140 200" className="h-[78%] w-[82%] drop-shadow-[0_0_20px_rgba(225,204,168,0.24)]">
            <path
              d="M26 60 L108 52 L114 116 L76 110 L68 144 L32 134 Z"
              fill={m1 ? 'rgba(226, 214, 192, 0.22)' : 'rgba(186, 174, 152, 0.12)'}
              stroke="rgba(232, 214, 184, 0.56)"
              strokeWidth="1.2"
              className="transition-all duration-700"
            />
            <path
              d="M68 110 L76 142"
              stroke="rgba(232, 214, 184, 0.52)"
              strokeWidth="1.1"
              strokeDasharray="3 3"
              className="transition-opacity duration-700"
              style={{ opacity: m1 ? 1 : 0.25 }}
            />
            <text
              x="46"
              y="96"
              fontFamily="Georgia, serif"
              fontStyle="italic"
              fontSize="22"
              fill="rgba(242, 228, 202, 0.86)"
              className="transition-opacity duration-700"
              style={{ opacity: m1 ? 1 : 0.12 }}
            >
              Não
            </text>
            <g className="transition-opacity duration-700" style={{ opacity: m2 ? 1 : 0 }}>
              <line
                x1="22"
                y1="164"
                x2="118"
                y2="164"
                stroke="rgba(232, 214, 184, 0.44)"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <circle cx="96" cy="154" r="6" fill="none" stroke="rgba(228, 186, 114, 0.58)" strokeWidth="1.2" />
            </g>
          </svg>
        </div>
      );
    case 'faca_limpa':
      return (
        <div
          data-testid="ruptura1-mirror-manifestation"
          data-manifest-id={objectId}
          data-mirror-moment={moment}
          data-relational-composition="parted_rope_and_freed_cup"
          className="relative flex h-full w-full items-center justify-center overflow-hidden"
        >
          {/* Moment 0: tethered cup bound by continuous cord -> Moment 1: clean blade glints across fiber -> Moment 2: parted ends & freed passage */}
          <div
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              opacity: m2 ? 1 : m1 ? 0.72 : 0.36,
              background:
                'radial-gradient(ellipse 68% 62% at 50% 50%, rgba(212, 216, 220, 0.20) 0%, transparent 76%)',
            }}
          />
          <svg viewBox="0 0 120 200" className="pointer-events-none absolute inset-0 h-full w-full">
            {/* Moment 0: continuous taut tether cord binding cup */}
            <path
              d="M14 144 Q60 118 104 72"
              fill="none"
              stroke="rgba(208,184,144,0.72)"
              strokeWidth="2.4"
              strokeLinecap="round"
              className="transition-opacity duration-500"
              style={{ opacity: m2 ? 0 : m1 ? 0.35 : 0.85 }}
            />
            {/* Moment 1 -> 2: clean blade gleam separating the cord */}
            <line
              x1="44"
              y1="120"
              x2="75"
              y2="94"
              stroke="rgba(242,246,252,0.68)"
              strokeWidth={m1 && !m2 ? '1.8' : '0.9'}
              strokeDasharray={m2 ? '2 4' : 'none'}
              className="transition-all duration-700"
              style={{ opacity: m1 ? (m2 ? 0.42 : 0.9) : 0 }}
            />
            {/* Moment 2: two relaxed severed ends parting into open space */}
            <g className="transition-all duration-700" style={{ opacity: m2 ? 0.78 : 0 }}>
              <path
                d="M14 146 Q30 144 42 132"
                fill="none"
                stroke="rgba(208,184,144,0.68)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M78 88 Q92 78 106 68"
                fill="none"
                stroke="rgba(208,184,144,0.68)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </g>
          </svg>
          {/* Cup shifts slightly upward & free once the fiber parts at Moment 2 */}
          <img
            src={ASSETS.xicara014Marcada}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute right-[10%] top-[18%] h-[24%] w-[42%] object-contain mix-blend-screen transition-all duration-700 ease-out"
            style={{
              opacity: m2 ? 0.58 : m1 ? 0.44 : 0.56,
              transform: m2 ? 'translate(4px, -10px)' : m1 ? 'translate(0px, -2px)' : 'translate(-12px, 14px)',
            }}
            draggable={false}
          />
          <img
            src={ASSETS.facaLimpa015}
            alt="Reflexo da faca limpa entre a corda partida e a xícara solta"
            className="relative mt-[12%] h-[26%] w-[78%] object-contain transition-all duration-700 ease-out"
            style={{
              opacity: m2 ? 0.9 : m1 ? 0.88 : 0.14,
              filter: m1
                ? 'brightness(1.12) drop-shadow(0 0 24px rgba(224,228,236,0.34))'
                : 'brightness(0.75)',
              transform: m2
                ? 'rotate(-18deg) translate(0px, 2px)'
                : m1
                  ? 'rotate(-24deg) translate(-2px, -6px) scale(1.04)'
                  : 'rotate(-12deg) translate(-22px, 18px) scale(0.9)',
            }}
            draggable={false}
          />
        </div>
      );
    case 'lamparina':
      return (
        <div
          data-testid="ruptura1-mirror-manifestation"
          data-manifest-id={objectId}
          data-mirror-moment={moment}
          data-relational-composition="lantern_revealing_cellar_objects"
          className="relative flex h-full w-full items-center justify-center overflow-hidden"
        >
          {/* Moment 0: deep cellar darkness -> Moment 1: warm brass halo revealing damp stone contours -> Moment 2: shelf vestiges revealed */}
          <div
            className="absolute inset-0 transition-all duration-700 ease-out"
            style={{
              background: m2
                ? 'radial-gradient(ellipse 84% 74% at 44% 52%, rgba(242, 186, 94, 0.38) 0%, rgba(196, 126, 48, 0.16) 48%, rgba(8, 6, 5, 0.18) 84%)'
                : m1
                  ? 'radial-gradient(ellipse 52% 48% at 42% 54%, rgba(232, 174, 84, 0.28) 0%, rgba(14, 10, 8, 0.62) 62%, rgba(6, 5, 4, 0.84) 100%)'
                  : 'radial-gradient(ellipse 26% 24% at 42% 56%, rgba(196, 138, 62, 0.12) 0%, rgba(6, 5, 4, 0.90) 64%, rgba(4, 3, 3, 0.96) 100%)',
            }}
          />
          {/* Moment 1: damp stone step & cellar shelf contours emerging from dark */}
          <svg
            viewBox="0 0 120 200"
            className="pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-700"
            style={{ opacity: m1 ? (m2 ? 0.34 : 0.62) : 0.12 }}
          >
            <line x1="14" y1="68" x2="108" y2="68" stroke="rgba(222,184,128,0.34)" strokeWidth="1.2" />
            <line x1="18" y1="126" x2="106" y2="126" stroke="rgba(212,174,122,0.28)" strokeWidth="1.2" />
            <path d="M12 162 L44 162 L44 176 L76 176 L76 190 L108 190" fill="none" stroke="rgba(198,162,114,0.32)" strokeWidth="1.2" />
          </svg>
          {/* Moment 2: recognizable cellar vestiges stepping out of darkness inside lantern radius */}
          <img
            src={ASSETS.frascoEscuroAberto003}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute right-[10%] top-[20%] h-[24%] w-[32%] object-contain mix-blend-screen transition-opacity duration-700"
            style={{ opacity: m2 ? 0.58 : m1 ? 0.14 : 0 }}
            draggable={false}
          />
          <img
            src={ASSETS.panoSprite}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute right-[12%] bottom-[20%] h-[18%] w-[36%] object-contain sepia-[0.25] mix-blend-screen transition-opacity duration-700"
            style={{ opacity: m2 ? 0.48 : m1 ? 0.1 : 0 }}
            draggable={false}
          />
          <img
            src={ASSETS.facaLimpa015}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute left-[10%] bottom-[16%] h-[14%] w-[38%] -rotate-10 object-contain mix-blend-screen transition-opacity duration-700"
            style={{ opacity: m2 ? 0.46 : 0 }}
            draggable={false}
          />
          <img
            src={ASSETS.lamparina016}
            alt="Reflexo da lamparina em chama baixa revelando os vestígios guardados no porão"
            className="relative -ml-[12%] h-[46%] w-[56%] object-contain transition-all duration-700 ease-out"
            style={{
              opacity: m2 ? 0.94 : m1 ? 0.8 : 0.44,
              filter: m2
                ? 'drop-shadow(0 0 34px rgba(244,186,92,0.52))'
                : m1
                  ? 'drop-shadow(0 0 18px rgba(232,168,74,0.34))'
                  : 'brightness(0.62)',
            }}
            draggable={false}
          />
        </div>
      );
    case 'pano_escuro':
      return (
        <div
          data-testid="ruptura1-mirror-manifestation"
          data-manifest-id={objectId}
          data-mirror-moment={moment}
          data-relational-composition="concealment_and_revelation"
          className="relative flex h-full w-full items-center justify-center overflow-hidden"
        >
          {/* Moment 0: covered by dark cloth veil -> Moment 1: diagonal clip lifts cloth fold -> Moment 2: revealed contrast & soft reflection */}
          <div
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              opacity: m1 ? 1 : 0.25,
              background:
                'linear-gradient(112deg, rgba(242, 240, 232, 0.26) 0%, rgba(235, 224, 200, 0.08) 45%, rgba(92, 42, 34, 0.28) 54%, rgba(20, 14, 11, 0.45) 100%)',
            }}
          />
          <svg
            viewBox="0 0 120 200"
            className="pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-700"
            style={{ opacity: m2 ? 0.68 : m1 ? 0.36 : 0.06 }}
          >
            <line x1="22" y1="22" x2="54" y2="112" stroke="rgba(250,248,240,0.44)" strokeWidth="2.2" />
            <line x1="36" y1="18" x2="64" y2="108" stroke="rgba(250,248,240,0.30)" strokeWidth="1.4" />
            <ellipse cx="60" cy="148" rx="22" ry="7" fill="none" stroke="rgba(232,196,136,0.50)" strokeWidth="1.1" />
          </svg>
          {/* Clipped dark cloth veil parting diagonally from Moment 0 -> 1 -> 2 */}
          <div
            className="pointer-events-none absolute inset-0 transition-all duration-700 ease-out"
            style={{
              background: 'linear-gradient(145deg, rgba(58, 22, 18, 0.88) 0%, rgba(18, 10, 8, 0.92) 100%)',
              clipPath: m2
                ? 'polygon(78% 0%, 100% 0%, 100% 100%, 92% 100%)'
                : m1
                  ? 'polygon(36% 0%, 100% 0%, 100% 100%, 54% 100%)'
                  : 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)',
              opacity: m2 ? 0.26 : m1 ? 0.62 : 0.86,
            }}
          />
          <img
            src={ASSETS.panoSprite}
            alt="Reflexo do pano escuro entre ocultação e revelação da luz"
            className="relative mt-[6%] h-[40%] w-[72%] object-contain sepia-[0.22] brightness-95 transition-all duration-700 ease-out"
            style={{
              opacity: m2 ? 0.84 : m1 ? 0.72 : 0.92,
              transform: m2 ? 'translate(8px, 6px) scale(0.96)' : m1 ? 'translate(2px, 2px) scale(1)' : 'translate(0px, -6px) scale(1.08)',
              filter: 'drop-shadow(0 0 24px rgba(218,188,142,0.26))',
            }}
            draggable={false}
          />
        </div>
      );
    case 'cadeira_vazia':
      return (
        <div
          data-testid="ruptura1-mirror-manifestation"
          data-manifest-id={objectId}
          data-mirror-moment={moment}
          data-relational-composition="absence_and_open_place"
          className="relative flex h-full w-full items-center justify-center overflow-hidden"
        >
          {/* Moment 0: lone dark chair silhouette -> Moment 1: table rim & warm light opens beside it -> Moment 2: served cup relation */}
          <div
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              opacity: m2 ? 1 : m1 ? 0.66 : 0.26,
              background:
                'radial-gradient(ellipse 70% 72% at 54% 52%, rgba(188, 160, 118, 0.24) 0%, transparent 78%)',
            }}
          />
          <svg
            viewBox="0 0 120 200"
            className="pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-700"
            style={{ opacity: m1 ? 0.56 : 0 }}
          >
            <line x1="12" y1="156" x2="108" y2="156" stroke="rgba(218,186,138,0.34)" strokeWidth="1.2" />
            <ellipse cx="86" cy="146" rx="18" ry="5" fill="none" stroke="rgba(226,192,138,0.42)" strokeWidth="1" />
          </svg>
          <img
            src={ASSETS.cadeiraAdulta004}
            alt="Reflexo da cadeira vazia preservando o lugar aberto à mesa"
            className="relative h-[58%] w-[68%] object-contain brightness-90 transition-all duration-700 ease-out"
            style={{
              opacity: m2 ? 0.76 : m1 ? 0.66 : 0.52,
              transform: m1 ? 'translateX(-10%)' : 'translateX(0%)',
              filter: 'drop-shadow(0 0 26px rgba(208,176,128,0.24))',
            }}
            draggable={false}
          />
          <img
            src={ASSETS.xicara014Marcada}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[22%] right-[12%] h-[20%] w-[34%] object-contain mix-blend-screen transition-all duration-700 ease-out"
            style={{
              opacity: m2 ? 0.56 : m1 ? 0.2 : 0,
              transform: m2 ? 'translateY(0px)' : 'translateY(8px)',
            }}
            draggable={false}
          />
        </div>
      );
    case 'sal':
      return (
        <div
          data-testid="ruptura1-mirror-manifestation"
          data-manifest-id={objectId}
          data-mirror-moment={moment}
          data-relational-composition="boundary_and_steady_flame"
          className="relative flex h-full w-full items-center justify-center overflow-hidden"
        >
          <div
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              opacity: m2 ? 1 : m1 ? 0.62 : 0.28,
              background:
                'radial-gradient(ellipse 66% 56% at 50% 52%, rgba(235, 224, 198, 0.22) 0%, transparent 74%)',
            }}
          />
          <svg viewBox="0 0 120 200" className="h-[82%] w-[86%]">
            {/* Flame straightens from tilted draft (Moment 0) -> calm upright (Moment 2) */}
            <path
              d="M60 44 C66 56, 65 68, 60 72 C55 68, 54 56, 60 44 Z"
              fill="rgba(248, 214, 138, 0.82)"
              className="transition-transform duration-700"
              style={{
                transformOrigin: '60px 72px',
                transform: m2 ? 'rotate(0deg)' : m1 ? 'rotate(-7deg)' : 'rotate(-16deg)',
              }}
            />
            <line x1="60" y1="72" x2="60" y2="96" stroke="rgba(226, 206, 174, 0.55)" strokeWidth="2.2" />
            <g className="transition-opacity duration-700" style={{ opacity: m1 ? 1 : 0.14 }}>
              <path
                d="M16 126 Q60 112 104 124"
                fill="none"
                stroke="rgba(244,238,228,0.42)"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <path
                d="M20 125 Q60 114 100 123"
                fill="none"
                stroke="#fcf9f2"
                strokeWidth="1.5"
                strokeDasharray="2 5"
                strokeLinecap="round"
              />
            </g>
            <g className="transition-opacity duration-700" style={{ opacity: m2 ? 0.92 : 0 }}>
              {[28, 42, 54, 66, 78, 92].map((cx, i) => (
                <circle key={cx} cx={cx} cy={123 - Math.sin((i / 5) * Math.PI) * 8} r={1.6} fill="#fffdf8" opacity={0.85} />
              ))}
            </g>
          </svg>
        </div>
      );
    case 'gota_cafe':
      return (
        <div
          data-testid="ruptura1-mirror-manifestation"
          data-manifest-id={objectId}
          data-mirror-moment={moment}
          data-relational-composition="coffee_ring_and_calm_ripple"
          className="relative flex h-full w-full items-center justify-center overflow-hidden"
        >
          <div
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              opacity: m2 ? 1 : m1 ? 0.65 : 0.3,
              background:
                'radial-gradient(ellipse 68% 58% at 50% 50%, rgba(168, 108, 52, 0.24) 0%, transparent 74%)',
            }}
          />
          <svg viewBox="0 0 120 200" className="h-[74%] w-[80%]">
            <circle
              cx="60"
              cy="100"
              r="36"
              fill="none"
              stroke="rgba(202, 146, 84, 0.42)"
              strokeWidth="1.6"
              className="transition-all duration-700"
              style={{
                opacity: m2 ? 1 : 0,
                transformOrigin: '60px 100px',
                transform: m2 ? 'scale(1)' : 'scale(0.5)',
              }}
            />
            <circle
              cx="60"
              cy="100"
              r="24"
              fill="none"
              stroke="rgba(218, 164, 96, 0.56)"
              strokeWidth="2.2"
              className="transition-all duration-700"
              style={{
                opacity: m1 ? 1 : 0,
                transformOrigin: '60px 100px',
                transform: m1 ? 'scale(1)' : 'scale(0.6)',
              }}
            />
            <circle
              cx="60"
              cy="100"
              r="11"
              fill="rgba(54, 28, 12, 0.78)"
              stroke="rgba(222, 174, 110, 0.46)"
              strokeWidth="1.2"
            />
          </svg>
        </div>
      );
    case 'silencio':
    default:
      return (
        <div
          data-testid="ruptura1-mirror-manifestation"
          data-manifest-id="silencio"
          data-mirror-moment={moment}
          data-pictorial-silence="true"
          className="relative flex h-full w-full items-center justify-center overflow-hidden"
        >
          {/* Moment 0: still tarnished glass ripples -> Moment 1: soft layered echoes of café -> Moment 2: quiet unified warmth */}
          <div
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              opacity: m2 ? 1 : m1 ? 0.72 : 0.44,
              background: sealed
                ? 'radial-gradient(ellipse 76% 70% at 50% 48%, rgba(226, 182, 108, 0.26) 0%, rgba(44, 34, 26, 0.34) 48%, rgba(10, 8, 7, 0.48) 100%)'
                : 'radial-gradient(ellipse 72% 66% at 50% 48%, rgba(206, 174, 126, 0.18) 0%, rgba(28, 22, 18, 0.32) 52%, transparent 86%)',
            }}
          />
          {/* Subtle glass stillness ripples on Moment 0 -> dissolve as layered echoes appear */}
          <svg
            viewBox="0 0 120 200"
            className="pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-700"
            style={{ opacity: m2 ? 0.14 : m1 ? 0.36 : 0.56 }}
          >
            <ellipse cx="60" cy="100" rx="28" ry="44" fill="none" stroke="rgba(218,194,152,0.28)" strokeWidth="0.9" />
            <ellipse cx="60" cy="100" rx="42" ry="66" fill="none" stroke="rgba(218,194,152,0.16)" strokeWidth="0.8" />
          </svg>
          <img
            src={ASSETS.cadeiraAdulta004}
            alt="Silhueta serena da cadeira vazia refletida no vidro em silêncio"
            className="pointer-events-none absolute bottom-[12%] left-1/2 h-[54%] w-[64%] -translate-x-1/2 object-contain brightness-90 contrast-110 blur-[0.4px] mix-blend-screen transition-opacity duration-700"
            style={{ opacity: m2 ? 0.26 : m1 ? 0.16 : 0 }}
            draggable={false}
          />
          <img
            src={ASSETS.lamparina016}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute left-[12%] top-[18%] h-[28%] w-[34%] object-contain mix-blend-screen drop-shadow-[0_0_18px_rgba(244,186,92,0.4)] transition-opacity duration-700"
            style={{ opacity: m2 ? 0.34 : m1 ? 0.18 : 0 }}
            draggable={false}
          />
          <img
            src={ASSETS.frascoEscuroAberto003}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute right-[12%] top-[24%] h-[24%] w-[32%] object-contain mix-blend-screen transition-opacity duration-700"
            style={{ opacity: m2 ? 0.28 : m1 ? 0.14 : 0 }}
            draggable={false}
          />
          <img
            src={ASSETS.panoSprite}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[14%] left-[12%] h-[22%] w-[40%] object-contain sepia-[0.3] mix-blend-screen transition-opacity duration-700"
            style={{ opacity: m2 ? 0.24 : 0 }}
            draggable={false}
          />
          <img
            src={ASSETS.xicara014Marcada}
            alt="Reflexo silencioso dos vestígios das dezessete manhãs no vidro escurecido"
            className="pointer-events-none relative mt-[10%] h-[30%] w-[52%] object-contain brightness-95 contrast-115 mix-blend-screen drop-shadow-[0_0_24px_rgba(226,184,116,0.34)] transition-opacity duration-700"
            style={{ opacity: m2 ? 0.54 : m1 ? 0.24 : 0 }}
            draggable={false}
          />
          <img
            src={ASSETS.facaLimpa015}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[18%] right-[10%] h-[16%] w-[44%] -rotate-12 object-contain brightness-110 mix-blend-screen transition-opacity duration-700"
            style={{ opacity: m2 ? 0.28 : 0 }}
            draggable={false}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(155deg, rgba(242, 224, 188, 0.11) 0%, rgba(20, 16, 13, 0.04) 44%, rgba(218, 184, 126, 0.08) 100%)',
            }}
          />
        </div>
      );
  }
}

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

  // Draggable dark cloth state (covered -> peeling -> uncovered)
  const [clothDrag, setClothDrag] = useState<{
    pointerId: number;
    startX: number;
    startY: number;
    dx: number;
    dy: number;
  } | null>(null);
  const [clothPeeling, setClothPeeling] = useState<boolean>(false);
  const [postUncoverBeat, setPostUncoverBeat] = useState<boolean>(false);

  // Quietly inspected vestige on the cellar stone (separated cleanly from dragging onto the mirror)
  const [inspectedVestigeId, setInspectedVestigeId] = useState<string | null>(null);
  // Discreet, strictly opt-in 3-level progressive hint state for Ruptura I
  const [r1HintLevel, setR1HintLevel] = useState<ProgressiveHintLevel>(0);
  // Choice-preserving assisted approach: highlights all vestiges so the player chooses WHICH vestige glides to the mirror
  const [assistedVestigeChooserOpen, setAssistedVestigeChooserOpen] = useState<boolean>(false);
  const [assistedGlidingVestigeId, setAssistedGlidingVestigeId] = useState<string | null>(null);
  // Multi-moment visual transformation sub-stage (0 -> 1 -> 2) during `object_approached`
  const [mirrorVisualMoment, setMirrorVisualMoment] = useState<MirrorVisualMoment>(0);

  // Draggable physical vestige state (floor -> painted mirror glass)
  const [vestigeDrag, setVestigeDrag] = useState<{
    objectId: string;
    pointerId: number;
    startX: number;
    startY: number;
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

  // Pause & stage safety: clear active drags cleanly without committing
  useEffect(() => {
    if (paused) {
      setClothDrag(null);
      setVestigeDrag(null);
    }
  }, [paused, ruptura1Stage]);

  const r1ProgressiveHint =
    useRuptura1ChamberArt ? resolveProgressiveHintForWorld(world) : null;
  const r1HintContextKey = r1ProgressiveHint?.contextKey ?? '';

  // Reset discreet opt-in hint level cleanly when Ruptura I stage advances
  useEffect(() => {
    setR1HintLevel(0);
    setAssistedVestigeChooserOpen(false);
    setAssistedGlidingVestigeId(null);
  }, [r1HintContextKey, ruptura1Stage]);

  // Clear inspected vestige once stage moves past choosing
  useEffect(() => {
    if (ruptura1Stage !== 'uncovered') {
      setInspectedVestigeId(null);
    }
    if (ruptura1Stage !== 'covered') {
      setClothPeeling(false);
    }
  }, [ruptura1Stage]);

  // Genuine `object_approached` multi-moment visual sequence (0 -> 1 -> 2) using pause-safe experienceClock
  useEffect(() => {
    if (ruptura1Stage !== 'object_approached' || !chosenReflection || !onConfirmRuptura1Manifest) {
      if (ruptura1Stage === 'manifested' || ruptura1Stage === 'sealed' || ruptura1Stage === 'concluded') {
        setMirrorVisualMoment(2);
      } else {
        setMirrorVisualMoment(0);
      }
      return;
    }
    if (world.reducedMotion) {
      setMirrorVisualMoment(2);
      cafeAudio.playManifestationChime();
      onConfirmRuptura1Manifest();
      return;
    }
    setMirrorVisualMoment(0);
    const cancelMoment1 = experienceClock.setTimeout(() => {
      setMirrorVisualMoment(1);
    }, 620);
    const cancelMoment2 = experienceClock.setTimeout(() => {
      setMirrorVisualMoment(2);
    }, 1360);
    const cancelConfirm = experienceClock.setTimeout(() => {
      cafeAudio.playManifestationChime();
      onConfirmRuptura1Manifest();
    }, 2050);
    return () => {
      cancelMoment1();
      cancelMoment2();
      cancelConfirm();
    };
  }, [
    ruptura1Stage,
    chosenReflection?.id,
    world.reducedMotion,
    onConfirmRuptura1Manifest,
  ]);

  const clothTimersRef = useRef<Array<() => void>>([]);
  useEffect(() => {
    return () => {
      for (const cancel of clothTimersRef.current) cancel();
      clothTimersRef.current = [];
    };
  }, []);

  // =========================================================================
  // RUPTURA I — O ESPELHO DO PORÃO (Full painted mirror staging on espelho_porao_r1.webp)
  // =========================================================================
  if (useRuptura1ChamberArt) {
    const physicalVestiges = RUPTURA1_OBJECTS.filter((item) => item.id !== 'silencio');
    const silenceItem = RUPTURA1_OBJECTS.find((item) => item.id === 'silencio');
    const isHoveringMirror = Boolean(
      vestigeDrag && isInsidePaintedMirrorGlass({ x: vestigeDrag.x, y: vestigeDrag.y })
    );
    const canChooseVestige =
      (ruptura1Stage === 'uncovered' && !postUncoverBeat) ||
      ruptura1Stage === 'manifested';

    const inspectedVestige = inspectedVestigeId
      ? physicalVestiges.find((v) => v.id === inspectedVestigeId) ?? null
      : null;

    const triggerClothUncover = () => {
      if (paused || clothPeeling || ruptura1Stage !== 'covered') return;
      cafeAudio.playMaterialTouch('cloth');
      if (world.reducedMotion) {
        onUncoverRuptura1Mirror();
        return;
      }
      setClothPeeling(true);
      const cancelPeel = experienceClock.setTimeout(() => {
        onUncoverRuptura1Mirror();
        setPostUncoverBeat(true);
        const cancelBeat = experienceClock.setTimeout(() => {
          setPostUncoverBeat(false);
        }, 580);
        clothTimersRef.current.push(cancelBeat);
      }, 620);
      clothTimersRef.current.push(cancelPeel);
    };

    const triggerApproachVestige = (objectId: string) => {
      if (paused) return;
      setInspectedVestigeId(null);
      if (objectId === 'silencio') {
        cafeAudio.playMaterialTouch('cloth');
      } else if (objectId === 'faca_limpa' || objectId === 'lamparina') {
        cafeAudio.playMaterialTouch('silver');
      } else {
        cafeAudio.playMaterialTouch('ceramic');
      }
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
      if (objectId === 'silencio' || world.reducedMotion) {
        triggerApproachVestige(objectId);
        return;
      }
      cafeAudio.playMaterialTouch(objectId === 'faca_limpa' || objectId === 'lamparina' ? 'silver' : 'ceramic');
      setAssistedGlidingVestigeId(objectId);
      const cancelGlide = experienceClock.setTimeout(() => {
        setAssistedGlidingVestigeId(null);
        triggerApproachVestige(objectId);
      }, 480);
      clothTimersRef.current.push(cancelGlide);
    };

    const r1HintTarget = r1HintLevel >= 1 ? r1ProgressiveHint?.level1Target ?? null : null;

    const handleClothMove = (e: React.PointerEvent<HTMLElement>) => {
      if (paused || clothPeeling || !clothDrag || e.pointerId !== clothDrag.pointerId) return;
      setClothDrag((prev) =>
        prev
          ? {
              ...prev,
              dx: Math.max(-40, Math.min(260, e.clientX - prev.startX)),
              dy: Math.max(-20, Math.min(260, e.clientY - prev.startY)),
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
        triggerClothUncover();
      }
    };

    const handleVestigeMove = (e: React.PointerEvent<HTMLElement>) => {
      if (paused || !vestigeDrag || e.pointerId !== vestigeDrag.pointerId || !stageRef.current) return;
      const pos = clientToCoverPercent(
        e.clientX,
        e.clientY,
        stageRef.current.getBoundingClientRect(),
        16 / 9
      );
      setVestigeDrag((prev) => {
        if (!prev) return null;
        const moved = prev.moved || Math.hypot(pos.x - prev.startX, pos.y - prev.startY) > 1.6;
        const nextPos = applyGrabOffset(pos, { dx: prev.offsetX, dy: prev.offsetY }, {
          xMin: 6,
          xMax: 94,
          yMin: 8,
          yMax: 94,
        });
        return { ...prev, x: nextPos.x, y: nextPos.y, moved };
      });
    };

    const finishVestigeDrag = (e: React.PointerEvent<HTMLElement>, cancelled = false) => {
      if (!vestigeDrag || e.pointerId !== vestigeDrag.pointerId) return;
      const cur = vestigeDrag;
      setVestigeDrag(null);
      if (cancelled || paused) return;

      // Physically dragging onto the painted mirror glass approaches & manifests the vestige;
      // when the player opened the choice-preserving assisted approach, tapping any vestige glides THAT chosen vestige gently to the mirror.
      if (cur.moved) {
        if (isInsidePaintedMirrorGlass({ x: cur.x, y: cur.y })) {
          triggerApproachVestige(cur.objectId);
        }
      } else if (assistedVestigeChooserOpen) {
        triggerAssistedVestigeGlide(cur.objectId);
      } else {
        cafeAudio.playMaterialTouch('ceramic');
        setInspectedVestigeId((prev) => (prev === cur.objectId ? null : cur.objectId));
      }
    };

    const clothPullRatio = clothPeeling
      ? 1
      : clothDrag
        ? Math.min(1, Math.hypot(clothDrag.dx, clothDrag.dy) / 140)
        : 0;

    return (
      <section
        ref={stageRef}
        aria-label="Ruptura I — O Espelho do Porão"
        data-testid="ruptura1-chamber"
        data-ruptura1-stage={ruptura1Stage}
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

          {lanternLit && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 28% 66%, rgba(242, 184, 88, 0.16) 0%, rgba(212, 134, 48, 0.05) 28%, transparent 54%)',
              }}
            />
          )}

          {/* Interactive Painted Mirror Glass Surface (exact inner glass of espelho_porao_r1.webp) */}
          <div
            data-testid="ruptura1-mirror-glass"
            data-stage={ruptura1Stage}
            data-drop-active={isHoveringMirror ? 'true' : 'false'}
            style={{
              left: '40.0%',
              top: '16.5%',
              width: '23.8%',
              height: '61.0%',
            }}
            className="pointer-events-none absolute overflow-hidden rounded-[2px] transition-all duration-500"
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

            {/* Bespoke multi-moment visual reflection inside the painted glass — unfolds smoothly during object_approached */}
            {mirrorUncovered && chosenReflection && (
              <div
                className="h-full w-full transition-all duration-700 ease-out"
                style={{
                  opacity:
                    ruptura1Stage === 'object_approached'
                      ? mirrorVisualMoment === 0
                        ? 0.64
                        : mirrorVisualMoment === 1
                          ? 0.86
                          : 0.98
                      : 1,
                  filter:
                    ruptura1Stage === 'object_approached' && mirrorVisualMoment === 0
                      ? 'blur(1.2px) brightness(0.86)'
                      : 'blur(0px) brightness(1)',
                  transform:
                    ruptura1Stage === 'object_approached' && mirrorVisualMoment === 0
                      ? 'scale(0.975)'
                      : 'scale(1)',
                }}
              >
                {renderMirrorGlassManifestation(
                  chosenReflection.id,
                  ruptura1Stage === 'sealed' || ruptura1Stage === 'concluded',
                  ruptura1Stage === 'object_approached' ? mirrorVisualMoment : 2
                )}
              </div>
            )}

            {/* Quiet waiting shimmer once uncovered before choosing a vestige */}
            {mirrorUncovered && !chosenReflection && (
              <div className="flex h-full w-full items-center justify-center p-4 text-center">
                <span className="font-display italic text-xs sm:text-sm text-[#e0cca8]/55">
                  {isHoveringMirror ? 'Solte diante do vidro' : ''}
                </span>
              </div>
            )}
          </div>

          {/* Draggable Painted Dark Linen Cloth draped directly over the antique mirror while covered */}
          {ruptura1Stage === 'covered' && (
            <button
              type="button"
              data-testid="ruptura1-mirror-cloth"
              aria-label="Pano escuro sobre o espelho do porão — arraste para baixo ou clique para descobrir o vidro"
              onPointerDown={(e) => {
                if (paused || clothPeeling) return;
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setClothDrag({
                  pointerId: e.pointerId,
                  startX: e.clientX,
                  startY: e.clientY,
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
                transform: clothPeeling
                  ? 'translate(42px, 165px) rotate(6deg) scale(0.96)'
                  : clothDrag
                    ? `translate(${clothDrag.dx}px, ${clothDrag.dy}px) rotate(${clothDrag.dx * 0.04}deg)`
                    : 'translate(0px, 0px)',
                opacity: clothPeeling ? 0 : 1 - clothPullRatio * 0.45,
                transition:
                  clothDrag || world.reducedMotion
                    ? 'none'
                    : 'transform 620ms cubic-bezier(0.22, 1, 0.36, 1), opacity 580ms ease-out',
              }}
              className="pointer-events-auto group absolute z-20 cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70"
            >
              <img
                src={ASSETS.espelhoPanoR1}
                alt="Pano escuro cobrindo o espelho do porão"
                className={`pointer-events-none h-full w-full object-contain transition-transform duration-300 group-hover:translate-y-1 ${
                  r1HintTarget === 'mirror_cloth_r1'
                    ? 'drop-shadow-[0_0_26px_rgba(226,184,114,0.65)]'
                    : 'drop-shadow-[0_18px_28px_rgba(0,0,0,0.92)]'
                }`}
                draggable={false}
              />
              {!clothPeeling && (
                <span className="pointer-events-none absolute bottom-[12%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-sm border border-[#c8964e]/35 bg-[#120d09]/82 px-3 py-1 font-display text-[11px] italic tracking-wide text-[#e8d5b2] opacity-85 transition group-hover:opacity-100">
                  Puxar o pano escuro
                </span>
              )}
            </button>
          )}

          {/* Physical Portal I Vestiges resting on the stone ledges & floor — remain visible after seal & conclusion, interactive only while choosing */}
          {mirrorUncovered &&
            physicalVestiges.map((item) => {
              const basePos = RUPTURA1_FLOOR_POSITIONS[item.id] ?? { x: 50, y: 80 };
              const isDraggingThis = canChooseVestige && vestigeDrag?.objectId === item.id;
              const isSelected = chosenReflection?.id === item.id;
              const isInspected = inspectedVestigeId === item.id && ruptura1Stage === 'uncovered';
              const isAssistedGliding = assistedGlidingVestigeId === item.id;
              const isApproachedToMirror =
                isAssistedGliding ||
                (isSelected &&
                  (ruptura1Stage === 'object_approached' || ruptura1Stage === 'manifested'));
              const renderPos = isDraggingThis
                ? { x: vestigeDrag.x, y: vestigeDrag.y }
                : isApproachedToMirror
                  ? { x: 51.8, y: 74.5 }
                  : basePos;

              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`ruptura1-obj-${item.id}`}
                  data-interactive={canChooseVestige ? 'true' : 'false'}
                  data-inspected={isInspected ? 'true' : 'false'}
                  disabled={!canChooseVestige}
                  aria-disabled={!canChooseVestige}
                  aria-label={
                    canChooseVestige
                      ? assistedVestigeChooserOpen
                        ? `${item.label} — toque para aproximar este vestígio do espelho`
                        : `${item.label} — clique para observar ou arraste até o espelho`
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
                    const ptr = pos ?? basePos;
                    const off = computeGrabOffset(basePos, ptr);
                    setVestigeDrag({
                      objectId: item.id,
                      pointerId: e.pointerId,
                      startX: ptr.x,
                      startY: ptr.y,
                      offsetX: off.dx,
                      offsetY: off.dy,
                      x: basePos.x,
                      y: basePos.y,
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
                    transform: `translate(-50%, -50%) scale(${
                      isDraggingThis ? 1.18 : isApproachedToMirror ? 1.1 : isSelected || isInspected ? 1.07 : 1
                    })`,
                    zIndex: isDraggingThis ? 45 : isApproachedToMirror ? 26 : 22,
                  }}
                  className={`group absolute flex flex-col items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/75 ${
                    canChooseVestige
                      ? 'pointer-events-auto cursor-grab active:cursor-grabbing'
                      : 'pointer-events-none cursor-default'
                  } ${isDraggingThis ? '' : 'transition-[left,top,transform,opacity] duration-500 ease-out'} ${
                    !canChooseVestige && !isSelected ? 'opacity-78' : 'opacity-100'
                  }`}
                >
                  {/* Contact shadow on stone ledge/floor */}
                  {!isDraggingThis && (
                    <span className="pointer-events-none absolute -bottom-1 h-2.5 w-11 rounded-full bg-black/80 blur-[4px]" />
                  )}
                  <span
                    className={`relative flex items-center justify-center rounded-full p-1 transition ${
                      isSelected || isInspected
                        ? 'ring-1 ring-[#e2b468]/75 bg-[#1a130c]/60'
                        : assistedVestigeChooserOpen && canChooseVestige
                          ? 'ring-1 ring-[#d8b579]/55 bg-[#1b130b]/55 shadow-[0_0_16px_rgba(222,178,104,0.34)]'
                          : canChooseVestige
                            ? 'group-hover:scale-105'
                            : ''
                    }`}
                  >
                    {renderRuptura1VestigeToken(item.id, 'floor')}
                  </span>
                  {canChooseVestige && (
                    <span
                      className={`pointer-events-none mt-0.5 whitespace-nowrap rounded-sm bg-[#0f0b08]/88 px-1.5 py-0.5 text-[10px] tracking-wide text-[#e5d4b7] shadow-md transition-opacity duration-200 ${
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
                    onClick={triggerClothUncover}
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
            <div data-testid="ruptura1-approached-stage" className="space-y-1.5 py-1">
              {chosenReflection && (
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#d49b4b]">
                  {chosenReflection.label}
                </p>
              )}
              <p className="font-display italic text-sm sm:text-base text-[#e6d6bc]">
                {chosenReflection?.id === 'silencio'
                  ? 'O vidro escuro sustenta o silêncio antes de devolver a imagem.'
                  : 'A superfície escura recebe o vestígio e forma o reflexo devagar.'}
              </p>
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
            <div data-testid="ruptura1-sealed-stage" className="space-y-2.5">
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#d49b4b]">
                Selo da Ruptura I
              </p>
              <blockquote
                data-testid="ruptura1-canonical-seal"
                className="font-display italic text-sm sm:text-base text-[#f6e8ce] leading-relaxed"
              >
                “{RUPTURA1_SEAL}”
              </blockquote>
              <div className="flex items-center justify-center pt-0.5">
                <button
                  type="button"
                  data-testid="ruptura1-conclude-btn"
                  onClick={() => {
                    if (paused) return;
                    cafeAudio.playManifestationChime();
                    onConcludeRuptura1?.();
                  }}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-medium text-[#140c07] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Concluir a Ruptura I
                </button>
              </div>
            </div>
          )}

          {ruptura1Stage === 'concluded' && (
            <div data-testid="ruptura1-resolution" className="space-y-2.5">
              {chosenReflection && (
                <p className="text-[11px] text-[#d7c6ab] leading-relaxed">
                  <span className="uppercase tracking-[0.18em] text-[#d49b4b] mr-2">
                    {chosenReflection.label}:
                  </span>
                  {chosenReflection.reflection}
                </p>
              )}

              <blockquote
                data-testid="ruptura1-canonical-seal"
                className="font-display italic text-sm sm:text-base text-[#f6e8ce] leading-relaxed"
              >
                “{RUPTURA1_SEAL}”
              </blockquote>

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
                  onClick={() => {
                    if (paused) return;
                    cafeAudio.playManifestationChime();
                    onRegisterCellarMirror();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs text-[#f1e4cc] bg-[#1e150e]/90 hover:bg-[#2c1e14] border border-[#c8964e]/40 rounded-sm cursor-pointer"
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
