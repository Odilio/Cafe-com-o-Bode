import React from 'react';
import { ASSETS } from '../game/assets';
import {
  resolveRuptura1MirrorMemorySpec,
  resolveSilenceMirrorSequence,
} from '../game/ruptura1Helpers';

export type MirrorVisualMoment = 0 | 1 | 2;

export interface Ruptura1MirrorMemoryProps {
  objectId: string;
  sealed: boolean;
  moment: MirrorVisualMoment;
  transitionMs: number;
  paused: boolean;
}

/**
 * BLOCO IV (Items 20–29): Pictorial multi-moment memory compositions rendered strictly INSIDE
 * the painted antique mirror glass of `espelho_porao_r1.webp`.
 *
 * Every path unfolds across 3 visual moments (0 -> 1 -> 2) with painted chiaroscuro depth,
 * localized candle lighting, discreet surface glass reflections, residual perimeter darkness,
 * smooth cross-dissolves, and preserved post-confirmation contemplation.
 */
export const Ruptura1MirrorMemory: React.FC<Ruptura1MirrorMemoryProps> = ({
  objectId,
  sealed,
  moment,
  transitionMs,
  paused,
}) => {
  const spec = resolveRuptura1MirrorMemorySpec(objectId);
  const m1 = moment >= 1;
  const m2 = moment >= 2;
  const effectiveMs = paused ? 0 : Math.max(0, transitionMs);
  const dur = `${effectiveMs}ms`;
  const durStyle: React.CSSProperties = { transitionDuration: dur };
  const activeMomentStage = spec.momentStages[moment];

  const renderScene = (): React.ReactNode => {
    switch (objectId) {
      // =====================================================================
      // ITEM 21 — A FACA LIMPA (Cup 015): Tethered cup -> blade meets cord -> freed cup in open space
      // =====================================================================
      case 'faca_limpa':
        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria015CordaMesa"
            className="relative h-full w-full overflow-hidden bg-[#0a0806]"
          >
            {/* Base painted dark oak table, candle, adult chair & tethered cup */}
            <img
              src={ASSETS.memoria015CordaMesa}
              alt="Memória da mesa de carvalho com xícara presa à cadeira pela corda"
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover transition-all ease-out"
              style={{
                ...durStyle,
                opacity: m2 ? 0.84 : m1 ? 0.92 : 0.96,
                transform: m2
                  ? 'scale(1.04) translate(4%, 0%)'
                  : m1
                    ? 'scale(1.07) translate(-2%, -1%)'
                    : 'scale(1.02) translate(0%, 0%)',
                filter: m2
                  ? 'brightness(0.86) contrast(1.06) sepia(0.14)'
                  : m1
                    ? 'brightness(0.78) contrast(1.12)'
                    : 'brightness(0.68) contrast(1.14) saturate(0.82)',
              }}
            />

            {/* Moment 2: Warm dark veil softens the previously taut center-right cord region while opening the freed left oak plane */}
            <div
              className="pointer-events-none absolute inset-0 transition-opacity ease-out"
              style={{
                ...durStyle,
                opacity: m2 ? 0.92 : 0,
                background:
                  'radial-gradient(ellipse 68% 48% at 32% 62%, rgba(226, 178, 102, 0.24) 0%, rgba(16, 12, 8, 0.34) 55%, rgba(8, 6, 5, 0.62) 100%)',
              }}
            />

            {/* Moment 1 -> 2: Subtle steel glint at Moment 1 and painted dark shadow releasing cord tension at Moment 2 */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity ease-out"
              style={{
                ...durStyle,
                opacity: m2 ? 0.82 : 0,
                background:
                  'radial-gradient(ellipse 26% 18% at 54% 46%, rgba(10, 7, 5, 0.72) 0%, rgba(12, 9, 6, 0.28) 58%, transparent 100%)',
              }}
            />
            <svg
              viewBox="0 0 120 160"
              className="pointer-events-none absolute inset-0 h-full w-full"
              style={{ filter: 'blur(0.5px)' }}
            >
              {/* Steel glint across the cord fiber at Moment 1 */}
              <line
                x1="44"
                y1="82"
                x2="66"
                y2="68"
                stroke="rgba(244, 246, 250, 0.72)"
                strokeWidth={m1 && !m2 ? '1.3' : '0.5'}
                strokeLinecap="round"
                className="transition-all ease-out"
                style={{
                  ...durStyle,
                  opacity: m1 && !m2 ? 0.88 : 0,
                }}
              />
            </svg>

            {/* Moment 1: Clean steel knife enters smoothly (blade pointing left to meet the cord), then recedes at Moment 2 so recovered possibility is the center */}
            <img
              src={ASSETS.facaLimpa015}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute left-[52%] top-[48%] w-[56%] object-contain transition-all ease-out"
              style={{
                ...durStyle,
                opacity: m2 ? 0.14 : m1 ? 0.92 : 0,
                transform: m2
                  ? 'translate(-22%, -26%) scaleX(-1) rotate(12deg) scale(0.84)'
                  : m1
                    ? 'translate(-56%, -52%) scaleX(-1) rotate(22deg) scale(1.04)'
                    : 'translate(14%, -18%) scaleX(-1) rotate(10deg) scale(0.9)',
                filter: m1 && !m2
                  ? 'brightness(1.06) drop-shadow(0 8px 18px rgba(0,0,0,0.92))'
                  : 'brightness(0.62) blur(0.6px)',
              }}
            />

            {/* Moment 2: The freed porcelain teacup rests peacefully inside the previously blocked left oak region with clean margin from the frame */}
            <div
              className="pointer-events-none absolute left-[34%] top-[61%] w-[36%] transition-all ease-out"
              style={{
                ...durStyle,
                opacity: m2 ? 0.92 : 0,
                transform: m2 ? 'translate(-50%, -50%) scale(1)' : 'translate(-12%, -48%) scale(0.92)',
              }}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[10%] bottom-[4%] h-4 rounded-full bg-black/80 blur-[6px]"
              />
              <img
                src={ASSETS.xicara}
                alt="Xícara solta repousando na região antes inacessível da mesa"
                draggable={false}
                className="relative w-full object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.9)]"
                style={{ filter: 'brightness(0.84) contrast(1.04) sepia(0.18)' }}
              />
            </div>
          </div>
        );

      // =====================================================================
      // ITEM 22 — FRASCO MEDO (Cup 003): Unlabeled jar + chalkboard + porcelain -> "Medo" emerges -> settled porcelain
      // =====================================================================
      case 'frasco_medo':
        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria003FrascoLousa"
            className="relative h-full w-full overflow-hidden bg-[#0a0807]"
          >
            {/* Base oil painting: dark amber unlabeled bottle, chalkboard, candle, and foreground porcelain cup */}
            <img
              src={ASSETS.memoria003FrascoLousa}
              alt="Memória da estante com o frasco escuro, a lousa e a xícara em primeiro plano"
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover transition-all ease-out"
              style={{
                ...durStyle,
                transform: m2
                  ? 'scale(1.01)'
                  : m1
                    ? 'scale(1.04) translate(0%, -1%)'
                    : 'scale(1.08) translate(3%, 2%)',
                filter: m2
                  ? 'brightness(0.94) contrast(1.06) sepia(0.12)'
                  : m1
                    ? 'brightness(0.84) contrast(1.1)'
                    : 'brightness(0.64) contrast(1.16) saturate(0.76)',
              }}
            />

            {/* Moment 0 -> 1 -> 2: Chalk writing on the painted chalkboard & kraft label settling onto the jar body */}
            <svg viewBox="0 0 120 160" className="pointer-events-none absolute inset-0 h-full w-full">
              {/* Moment 0: cool nervous mist & faint vibration lines around foreground porcelain cup */}
              <g
                className="transition-opacity ease-out"
                style={{ ...durStyle, opacity: m1 ? (m2 ? 0.12 : 0.35) : 0.78 }}
              >
                <ellipse
                  cx="84"
                  cy="128"
                  rx="20"
                  ry="5.5"
                  fill="none"
                  stroke="rgba(210, 218, 226, 0.34)"
                  strokeWidth="0.9"
                  strokeDasharray="2 3"
                />
              </g>

              {/* Moment 1 -> 2: Handwritten chalk "Medo" integrated directly onto the painted dark slate chalkboard (x: 58..96, y: 54..92) */}
              <g
                className="transition-all ease-out"
                style={{
                  ...durStyle,
                  opacity: m1 ? (m2 ? 0.76 : 0.92) : 0,
                  filter: 'blur(0.2px)',
                }}
              >
                <text
                  x="79"
                  y="75"
                  textAnchor="middle"
                  fontFamily="Georgia, serif"
                  fontStyle="italic"
                  fontSize="11.5"
                  letterSpacing="0.9"
                  fill="rgba(236, 232, 222, 0.84)"
                >
                  Medo
                </text>
                <path
                  d="M64 81 Q79 80 94 82"
                  fill="none"
                  stroke="rgba(224, 218, 206, 0.38)"
                  strokeWidth="0.8"
                  strokeLinecap="round"
                />
              </g>

              {/* Moment 1 -> 2: Handwritten parchment label appearing directly on the painted amber bottle body (x: 41..52, y: 80..89) */}
              <g
                className="transition-all ease-out"
                style={{
                  ...durStyle,
                  opacity: m1 ? (m2 ? 0.96 : 0.72) : 0,
                }}
              >
                <rect
                  x="41"
                  y="80"
                  width="12.5"
                  height="6.2"
                  rx="0.8"
                  fill="rgba(232, 214, 180, 0.88)"
                  stroke="rgba(116, 86, 52, 0.78)"
                  strokeWidth="0.45"
                />
                <text
                  x="47.2"
                  y="84.5"
                  textAnchor="middle"
                  fontFamily="Georgia, serif"
                  fontStyle="italic"
                  fontSize="3.8"
                  fill="#26190f"
                >
                  Medo
                </text>
              </g>

              {/* Moment 2: Warm calm glow settling over the foreground porcelain cup */}
              <ellipse
                cx="84"
                cy="126"
                rx="22"
                ry="8"
                fill="rgba(236, 188, 110, 0.18)"
                className="transition-opacity ease-out"
                style={{ ...durStyle, opacity: m2 ? 0.88 : 0 }}
              />
            </svg>
          </div>
        );

      // =====================================================================
      // ITEM 23 — PANO ESCURO (Cup 002): Blinding glare -> cloth filters light -> reflection emerges & stain remains
      // =====================================================================
      case 'pano_escuro':
        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria002LuzColher"
            className="relative h-full w-full overflow-hidden bg-[#0a0807]"
          >
            {/* Base oil painting: stark pale overhead light beam over dark coffee cup and polished silver spoon */}
            <img
              src={ASSETS.memoria002LuzColher}
              alt="Memória da luz intensa sobre a xícara escura e a colher de prata"
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover transition-all ease-out"
              style={{
                ...durStyle,
                transform: m2 ? 'scale(1.02)' : m1 ? 'scale(1.05)' : 'scale(1.07)',
                filter: m2
                  ? 'brightness(0.84) contrast(1.06) sepia(0.24)'
                  : m1
                    ? 'brightness(0.82) contrast(1.08) sepia(0.14)'
                    : 'brightness(1.16) contrast(1.18) saturate(0.75)',
              }}
            />

            {/* Moment 0: Blinding pale cold glare washing the upper diagonal beam & silver spoon */}
            <div
              className="pointer-events-none absolute inset-0 transition-opacity ease-out"
              style={{
                ...durStyle,
                opacity: m2 ? 0.08 : m1 ? 0.24 : 0.88,
                background:
                  'linear-gradient(128deg, rgba(252,250,246,0.58) 0%, rgba(232,238,244,0.28) 38%, rgba(255,254,250,0.22) 56%, transparent 78%)',
              }}
            />

            {/* Moment 1 -> 2: Deep burgundy cloth drape filtering the harsh overhead beam */}
            <div
              className="pointer-events-none absolute inset-0 transition-all ease-out"
              style={{
                ...durStyle,
                background:
                  'linear-gradient(146deg, rgba(84, 24, 22, 0.84) 0%, rgba(42, 13, 12, 0.78) 54%, rgba(16, 8, 7, 0.22) 100%)',
                clipPath: m2
                  ? 'polygon(0% 0%, 100% 0%, 100% 34%, 0% 44%)'
                  : m1
                    ? 'polygon(0% 0%, 100% 0%, 100% 56%, 0% 68%)'
                    : 'polygon(0% 0%, 100% 0%, 100% 2%, 0% 4%)',
                opacity: m2 ? 0.56 : m1 ? 0.82 : 0,
              }}
            />

            {/* Moment 1 -> 2: Previously hidden calm reflection emerging inside the dark coffee meniscus */}
            <div
              className="pointer-events-none absolute left-[53%] top-[47%] h-[11%] w-[24%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full transition-all ease-out"
              style={{
                ...durStyle,
                opacity: m2 ? 0.86 : m1 ? 0.62 : 0,
                boxShadow: 'inset 0 0 10px rgba(10, 6, 4, 0.92)',
              }}
            >
              <img
                src={ASSETS.reflexoAssentado002}
                alt="Reflexo sereno revelado na superfície do café após filtrar o clarão"
                draggable={false}
                className="h-full w-full object-cover opacity-82 sepia-[0.22]"
              />
            </div>

            {/* Moment 2: Folded dark burgundy cloth resting at lower left visibly keeping the dark coffee stain */}
            <div
              className="pointer-events-none absolute bottom-[4%] left-[4%] w-[46%] transition-all ease-out"
              style={{
                ...durStyle,
                opacity: m2 ? 0.9 : m1 ? 0.42 : 0,
                transform: m2 ? 'translate(0%, 0%) rotate(-4deg)' : 'translate(-12%, -34%) rotate(-10deg)',
              }}
            >
              <img
                src={ASSETS.panoSprite}
                alt="Pano escuro conservando a mancha de café"
                draggable={false}
                className="w-full object-contain brightness-[0.78] sepia-[0.26] drop-shadow-[0_8px_16px_rgba(0,0,0,0.92)]"
              />
              <svg viewBox="0 0 80 54" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
                <ellipse cx="44" cy="29" rx="14" ry="8" fill="rgba(68, 32, 14, 0.72)" />
                <ellipse cx="40" cy="27" rx="8" ry="4.5" fill="rgba(40, 18, 8, 0.62)" />
              </svg>
            </div>
          </div>
        );

      // =====================================================================
      // ITEM 24 — CADEIRA VAZIA (Cup 009): Empty chair + second cup served + steam (STRICTLY NO human apparition)
      // =====================================================================
      case 'cadeira_vazia':
        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria009CadeiraVapor"
            data-human-apparition="none"
            className="relative h-full w-full overflow-hidden bg-[#0a0806]"
          >
            {/* Base oil painting: empty wooden adult chair, served steaming cup, glowing candles — strictly empty chair */}
            <img
              src={ASSETS.memoria009CadeiraVapor}
              alt="Memória da cadeira adulta vazia diante da segunda xícara servida com vapor"
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover transition-all ease-out"
              style={{
                ...durStyle,
                transform: m2
                  ? 'scale(1.0)'
                  : m1
                    ? 'scale(1.04) translate(0%, 0%)'
                    : 'scale(1.16) translate(10%, -2%)',
                filter: m2
                  ? 'brightness(0.96) contrast(1.04)'
                  : m1
                    ? 'brightness(0.84) contrast(1.08)'
                    : 'brightness(0.58) contrast(1.16) saturate(0.76)',
              }}
            />

            {/* Moment 0: Right table side veiled in shadow so focus begins on the quiet empty chair before revealing the served cup */}
            <div
              className="pointer-events-none absolute inset-0 transition-opacity ease-out"
              style={{
                ...durStyle,
                opacity: m1 ? 0 : 0.78,
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(7,5,4,0.22) 48%, rgba(6,4,3,0.92) 78%, rgba(5,4,3,0.98) 100%)',
              }}
            />

            {/* Moment 2: Soft painted-veil rising steam enhancing the oil-painted cup without hard vector strokes */}
            <svg
              viewBox="0 0 120 160"
              className="pointer-events-none absolute inset-0 h-full w-full transition-opacity ease-out"
              style={{ ...durStyle, opacity: m2 ? 0.34 : m1 ? 0.14 : 0, filter: 'blur(1.8px)' }}
            >
              <path
                d="M84 86 C78 68, 92 56, 82 36"
                fill="none"
                stroke="rgba(246, 224, 186, 0.44)"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path
                d="M90 85 C96 68, 82 54, 92 32"
                fill="none"
                stroke="rgba(236, 206, 158, 0.3)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        );

      // =====================================================================
      // ITEM 25 — XÍCARA MARCADA (Cup 014): Close view of mark -> reframing reveals intact vessel still holding coffee (NEVER repaired)
      // =====================================================================
      case 'xicara_rachada':
        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria014PorcelanaMarca"
            data-mark-preserved="true"
            className="relative h-full w-full overflow-hidden bg-[#0a0806]"
          >
            {/* Base oil painting: chipped & hairline-cracked porcelain cup filled with warm steaming coffee — mark NEVER erased */}
            <img
              src={ASSETS.memoria014PorcelanaMarca}
              alt="Memória da xícara marcada conservando a lasca e a fissura enquanto continua servindo café"
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover transition-all ease-out"
              style={{
                ...durStyle,
                transformOrigin: '42% 54%',
                transform: m2
                  ? 'scale(1.0) translate(0%, 0%)'
                  : m1
                    ? 'scale(1.12) translate(2%, -1%)'
                    : 'scale(1.52) translate(8%, -4%)',
                filter: m2
                  ? 'brightness(0.98) contrast(1.05)'
                  : m1
                    ? 'brightness(0.86) contrast(1.08)'
                    : 'brightness(0.76) contrast(1.18) saturate(0.72)',
              }}
            />

            {/* Moment 2: Warm amber candlelight halo highlighting continuity of the whole vessel without hiding the mark */}
            <div
              className="pointer-events-none absolute inset-0 transition-opacity ease-out"
              style={{
                ...durStyle,
                opacity: m2 ? 0.85 : m1 ? 0.36 : 0,
                background:
                  'radial-gradient(ellipse 72% 62% at 54% 52%, rgba(238, 190, 108, 0.22) 0%, rgba(44, 24, 12, 0.08) 54%, transparent 82%)',
              }}
            />
          </div>
        );

      // =====================================================================
      // ITEM 26 — LAMPARINA (Cup 016): Dark subterranean stone -> lantern reveals stone & wood -> known objects resting physically on shelf
      // =====================================================================
      case 'lamparina':
        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria016PoraoPedra"
            className="relative h-full w-full overflow-hidden bg-[#050403]"
          >
            {/* Base oil painting: damp subterranean stone steps & heavy wooden cellar shelf with hanging brass lantern */}
            <img
              src={ASSETS.memoria016PoraoPedra}
              alt="Memória da escadaria de pedra úmida e da prateleira do porão reveladas pela lamparina"
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover transition-all ease-out"
              style={{
                ...durStyle,
                transform: m2 ? 'scale(1.0)' : m1 ? 'scale(1.03)' : 'scale(1.06)',
                filter: m2
                  ? 'brightness(0.98) contrast(1.06)'
                  : m1
                    ? 'brightness(0.66) contrast(1.12)'
                    : 'brightness(0.20) contrast(1.22)',
              }}
            />

            {/* Moment 2: Familiar Portal I vestiges resting physically inside the wooden cellar shelf recesses (anchored on planks with real shadows) */}
            <div
              className="pointer-events-none absolute inset-0 transition-opacity ease-out"
              style={{ ...durStyle, opacity: m2 ? 0.92 : m1 ? 0.24 : 0 }}
            >
              {/* Labeled Medo jar grounded on middle shelf */}
              <div className="absolute left-[69%] top-[53%] flex w-[13%] flex-col items-center">
                <img
                  src={ASSETS.frascoEscuroAberto003}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-full object-contain brightness-[0.86] drop-shadow-[0_4px_6px_rgba(0,0,0,0.95)]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none -mt-3 rounded-[1px] bg-[#e4d2b2]/88 px-0.5 font-serif text-[5px] font-semibold text-[#231910]"
                >
                  Medo
                </span>
              </div>
              {/* Folded stained cloth grounded on upper shelf */}
              <img
                src={ASSETS.panoSprite}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="absolute left-[60%] top-[41%] w-[18%] object-contain brightness-[0.72] sepia-[0.3] drop-shadow-[0_4px_6px_rgba(0,0,0,0.95)]"
              />
              {/* Clean knife resting flat on lower shelf plank */}
              <img
                src={ASSETS.facaLimpa015}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="absolute left-[63%] top-[67%] w-[24%] -rotate-6 object-contain brightness-[0.84] drop-shadow-[0_4px_6px_rgba(0,0,0,0.95)]"
              />
            </div>

            {/* Dynamic radial chiaroscuro lantern aperture expanding smoothly across the stone and shelf */}
            <div
              className="pointer-events-none absolute inset-0 transition-all ease-out"
              style={{
                ...durStyle,
                background: m2
                  ? 'radial-gradient(ellipse 84% 78% at 64% 34%, rgba(246, 190, 96, 0.16) 0%, rgba(16, 11, 7, 0.18) 58%, rgba(5, 4, 3, 0.62) 100%)'
                  : m1
                    ? 'radial-gradient(ellipse 56% 52% at 64% 26%, rgba(242, 184, 88, 0.18) 0%, rgba(10, 7, 5, 0.56) 54%, rgba(4, 3, 2, 0.90) 100%)'
                    : 'radial-gradient(ellipse 22% 18% at 64% 22%, rgba(232, 168, 72, 0.24) 0%, rgba(5, 4, 3, 0.94) 55%, rgba(3, 2, 2, 0.98) 100%)',
              }}
            />
          </div>
        );

      // =====================================================================
      // ITEM 28a — GUARDANAPO RASGADO: Matter, soaked fibers & "Não" boundary on dark candlelit oak
      // =====================================================================
      case 'guardanapo_rasgado':
        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria015CordaMesa"
            className="relative h-full w-full overflow-hidden bg-[#0a0806]"
          >
            {/* Grounded dark oak tabletop backdrop */}
            <img
              src={ASSETS.memoria015CordaMesa}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover transition-all ease-out"
              style={{
                ...durStyle,
                transform: 'scale(1.36) translate(12%, -12%)',
                filter: 'brightness(0.42) contrast(1.12) blur(1px)',
              }}
            />
            <div
              className="pointer-events-none absolute inset-0 transition-opacity ease-out"
              style={{
                ...durStyle,
                opacity: m2 ? 0.92 : 0.72,
                background:
                  'radial-gradient(ellipse 68% 58% at 50% 52%, rgba(218, 174, 108, 0.20) 0%, rgba(12, 9, 7, 0.62) 68%, rgba(6, 5, 4, 0.88) 100%)',
              }}
            />
            {/* Tactile paper napkin transformation: folded dry -> soaked creasing & torn fibers with "Não" -> settled torn edge + brass bell silhouette */}
            <svg viewBox="0 0 140 190" className="relative h-full w-full drop-shadow-[0_10px_22px_rgba(0,0,0,0.88)]">
              {/* Subtle sticky sugar sheen on the oak wood beneath */}
              <ellipse
                cx="66"
                cy="112"
                rx="38"
                ry="16"
                fill="rgba(222, 204, 174, 0.14)"
                className="transition-opacity ease-out"
                style={{ ...durStyle, opacity: m1 ? 0.8 : 0.35 }}
              />
              {/* Main napkin body transforming from folded square into damp torn fibers */}
              <path
                d={
                  m1
                    ? 'M28 66 L104 58 L112 114 L82 108 L74 128 L66 112 L52 136 L34 126 Z'
                    : 'M32 64 L106 60 L108 124 L34 128 Z'
                }
                fill={m1 ? 'rgba(214, 198, 170, 0.86)' : 'rgba(228, 218, 198, 0.82)'}
                stroke="rgba(138, 112, 82, 0.72)"
                strokeWidth="1.2"
                className="transition-all ease-out"
                style={durStyle}
              />
              {/* Damp coffee & sugar stain soaking through the fold */}
              <ellipse
                cx="76"
                cy="104"
                rx="18"
                ry="11"
                fill="rgba(96, 62, 34, 0.42)"
                className="transition-opacity ease-out"
                style={{ ...durStyle, opacity: m1 ? 0.92 : 0.18 }}
              />
              {/* Handwritten "Não" emerging in ink across the torn paper */}
              <text
                x="62"
                y="94"
                textAnchor="middle"
                fontFamily="Georgia, serif"
                fontStyle="italic"
                fontSize="19"
                fill="rgba(42, 28, 18, 0.88)"
                className="transition-opacity ease-out"
                style={{ ...durStyle, opacity: m1 ? 0.95 : 0.08 }}
              >
                Não
              </text>
              {/* Moment 2: Quiet brass counter bell resting behind the torn napkin */}
              <g className="transition-opacity ease-out" style={{ ...durStyle, opacity: m2 ? 0.88 : 0 }}>
                <path
                  d="M84 156 Q96 138 108 156 Z"
                  fill="rgba(186, 144, 78, 0.72)"
                  stroke="rgba(232, 196, 126, 0.65)"
                  strokeWidth="1"
                />
                <circle cx="96" cy="144" r="2.2" fill="rgba(236, 202, 134, 0.85)" />
                <line x1="80" y1="158" x2="112" y2="158" stroke="rgba(218, 180, 112, 0.56)" strokeWidth="1.4" />
              </g>
            </svg>
          </div>
        );

      // =====================================================================
      // ITEM 28b — SAL (Cup 012): Disturbed coffee & tilted flame -> matte mineral salt boundary -> still surface & upright flame
      // =====================================================================
      case 'sal':
        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria002LuzColher"
            className="relative h-full w-full overflow-hidden bg-[#0a0806]"
          >
            {/* Grounded dark oak table surface */}
            <img
              src={ASSETS.memoria002LuzColher}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover transition-all ease-out"
              style={{
                ...durStyle,
                transform: 'scale(1.24) translate(-4%, 6%)',
                filter: m2
                  ? 'brightness(0.46) contrast(1.08) sepia(0.28)'
                  : 'brightness(0.36) contrast(1.16) saturate(0.74)',
              }}
            />
            <div
              className="pointer-events-none absolute inset-0 transition-opacity ease-out"
              style={{
                ...durStyle,
                opacity: m2 ? 0.92 : 0.68,
                background:
                  'radial-gradient(ellipse 66% 52% at 50% 42%, rgba(240, 198, 122, 0.22) 0%, rgba(12, 9, 7, 0.62) 64%, rgba(6, 5, 4, 0.92) 100%)',
              }}
            />
            <svg viewBox="0 0 120 160" className="relative h-full w-full">
              {/* Candle & flame straightening from draft tilt (M0) -> calm upright (M2) */}
              <rect x="57" y="58" width="6" height="22" rx="1" fill="rgba(226, 206, 174, 0.78)" />
              <ellipse
                cx="60"
                cy="48"
                rx="16"
                ry="16"
                fill="rgba(244, 196, 112, 0.16)"
                className="transition-opacity ease-out"
                style={{ ...durStyle, opacity: m2 ? 0.95 : 0.45 }}
              />
              <path
                d="M60 32 C65 43, 64 53, 60 57 C56 53, 55 43, 60 32 Z"
                fill="rgba(250, 218, 146, 0.9)"
                className="transition-transform ease-out"
                style={{
                  ...durStyle,
                  transformOrigin: '60px 57px',
                  transform: m2 ? 'rotate(0deg) scale(1)' : m1 ? 'rotate(-7deg) scale(0.98)' : 'rotate(-18deg) scale(0.92)',
                }}
              />

              {/* Dark coffee cup rim & surface: trembling concentric rings at M0 -> calm still dark pool at M2 */}
              <ellipse cx="40" cy="118" rx="18" ry="6.2" fill="rgba(34, 19, 10, 0.92)" stroke="rgba(196, 168, 134, 0.56)" strokeWidth="1" />
              <ellipse
                cx="40"
                cy="118"
                rx="13"
                ry="4"
                fill="none"
                stroke="rgba(224, 184, 126, 0.48)"
                strokeWidth="0.9"
                strokeDasharray="3 2"
                className="transition-opacity ease-out"
                style={{ ...durStyle, opacity: m2 ? 0.12 : m1 ? 0.42 : 0.88 }}
              />

              {/* Matte irregular mineral salt ridge across oak wood (M1 -> M2) */}
              <g className="transition-opacity ease-out" style={{ ...durStyle, opacity: m1 ? 0.96 : 0.12 }}>
                <path
                  d="M14 98 Q44 90 66 95 T108 92"
                  fill="none"
                  stroke="rgba(232, 224, 212, 0.44)"
                  strokeWidth="4.6"
                  strokeLinecap="round"
                />
                <path
                  d="M16 97 Q46 91 68 95 T106 92"
                  fill="none"
                  stroke="#f4eee4"
                  strokeWidth="1.6"
                  strokeDasharray="1.8 3.6"
                  strokeLinecap="round"
                />
                {[22, 33, 45, 58, 70, 82, 95].map((cx, idx) => (
                  <polygon
                    key={cx}
                    points={`${cx},${94 + (idx % 2) * 2} ${cx + 1.8},${92.5} ${cx + 2.8},${95.2} ${cx + 0.6},${96}`}
                    fill="#f8f3eb"
                    opacity={m2 ? 0.9 : 0.6}
                  />
                ))}
              </g>
            </svg>
          </div>
        );

      // =====================================================================
      // ITEM 28c — GOTA DE CAFÉ (Cup 004): Paired dark coffee cups drawing closer -> shared recognizable trace
      // =====================================================================
      case 'gota_cafe':
        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria014PorcelanaMarca"
            className="relative h-full w-full overflow-hidden bg-[#0a0806]"
          >
            {/* Warm oak tabletop surface */}
            <img
              src={ASSETS.memoria014PorcelanaMarca}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover transition-all ease-out"
              style={{
                ...durStyle,
                transform: 'scale(1.45) translate(0%, -18%)',
                filter: 'brightness(0.32) contrast(1.12) blur(1.4px)',
              }}
            />
            <div
              className="pointer-events-none absolute inset-0 transition-opacity ease-out"
              style={{
                ...durStyle,
                opacity: m2 ? 0.95 : 0.68,
                background:
                  'radial-gradient(ellipse 72% 60% at 50% 54%, rgba(196, 134, 68, 0.24) 0%, rgba(12, 8, 6, 0.66) 66%, rgba(5, 4, 3, 0.92) 100%)',
              }}
            />

            {/* Paired dark cups drawing smoothly closer in shared amber light */}
            <div
              className="pointer-events-none absolute top-[48%] w-[44%] -translate-y-1/2 transition-all ease-out"
              style={{
                ...durStyle,
                left: m1 ? '16%' : '4%',
                opacity: m2 ? 0.95 : 0.82,
              }}
            >
              <img
                src={ASSETS.xicara}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="w-full object-contain brightness-[0.86] drop-shadow-[0_10px_16px_rgba(0,0,0,0.92)]"
              />
            </div>
            <div
              className="pointer-events-none absolute top-[52%] w-[44%] -translate-y-1/2 transition-all ease-out"
              style={{
                ...durStyle,
                right: m1 ? '14%' : '4%',
                opacity: m2 ? 0.95 : 0.82,
              }}
            >
              <img
                src={ASSETS.xicara}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="w-full object-contain brightness-[0.82] drop-shadow-[0_10px_16px_rgba(0,0,0,0.92)]"
              />
            </div>

            {/* Moment 1 -> 2: Shared coffee drop ring & quiet mirrored recognition arc linking both surfaces */}
            <svg viewBox="0 0 120 160" className="pointer-events-none absolute inset-0 h-full w-full">
              <circle
                cx="60"
                cy="116"
                r="22"
                fill="none"
                stroke="rgba(218, 162, 96, 0.56)"
                strokeWidth="1.5"
                className="transition-all ease-out"
                style={{
                  ...durStyle,
                  opacity: m2 ? 0.88 : m1 ? 0.42 : 0.14,
                  transformOrigin: '60px 116px',
                  transform: m2 ? 'scale(1)' : 'scale(0.74)',
                }}
              />
              <circle
                cx="60"
                cy="116"
                r="11"
                fill="rgba(48, 24, 11, 0.82)"
                stroke="rgba(226, 178, 114, 0.52)"
                strokeWidth="1"
              />
              <path
                d="M38 78 Q60 68 82 82"
                fill="none"
                stroke="rgba(236, 198, 138, 0.44)"
                strokeWidth="1"
                strokeDasharray="2 3"
                className="transition-opacity ease-out"
                style={{ ...durStyle, opacity: m2 ? 0.86 : 0 }}
              />
            </svg>
          </div>
        );

      // =====================================================================
      // ITEM 27 — PERMANECER EM SILÊNCIO: Own contemplative sequence using the painted memory scenes as material
      // =====================================================================
      case 'silencio':
      default: {
        const seq = resolveSilenceMirrorSequence(moment);
        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id="silencio"
            data-mirror-moment={moment}
            data-mirror-stage={activeMomentStage}
            data-silence-stage={seq.stageName}
            data-relational-composition={spec.compositionId}
            data-pictorial-silence="true"
            className="relative h-full w-full overflow-hidden bg-[#060504]"
          >
            {/* Moment 0: Deep velvet darkness with a single small warm light point */}
            <div
              className="pointer-events-none absolute inset-0 transition-all ease-out"
              style={{
                ...durStyle,
                background: m2
                  ? 'radial-gradient(ellipse 78% 72% at 50% 50%, rgba(226, 178, 102, 0.24) 0%, rgba(30, 22, 16, 0.42) 55%, rgba(6, 5, 4, 0.86) 100%)'
                  : m1
                    ? 'radial-gradient(ellipse 62% 56% at 50% 48%, rgba(212, 168, 104, 0.16) 0%, rgba(16, 12, 10, 0.64) 58%, rgba(5, 4, 4, 0.94) 100%)'
                    : 'radial-gradient(circle at 50% 46%, rgba(242, 198, 120, 0.30) 0%, rgba(164, 114, 52, 0.10) 14%, rgba(5, 4, 4, 0.96) 46%, rgba(3, 2, 2, 0.99) 100%)',
              }}
            />

            {/* Moment 0 lead echo: cellar lantern warmth breathing softly out of darkness */}
            <img
              src={ASSETS.memoria016PoraoPedra}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover mix-blend-screen transition-all ease-out"
              style={{
                ...durStyle,
                opacity: moment === 0 ? 0.24 : moment === 1 ? 0.18 : 0.14,
                filter: 'brightness(0.75) blur(0.6px)',
              }}
            />

            {/* Moment 1: Lived memory fragments (cord, jar/chalkboard, filtered light) emerging and softly yielding */}
            <img
              src={ASSETS.memoria015CordaMesa}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover mix-blend-lighten transition-all ease-out"
              style={{
                ...durStyle,
                opacity: moment === 1 ? 0.42 : 0,
                transform: moment === 1 ? 'scale(1.02)' : 'scale(1.06)',
                filter: 'brightness(0.74) sepia(0.24)',
              }}
            />
            <img
              src={ASSETS.memoria003FrascoLousa}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover mix-blend-screen transition-all ease-out"
              style={{
                ...durStyle,
                opacity: moment === 1 ? 0.34 : moment === 2 ? 0.12 : 0,
                filter: 'brightness(0.72) contrast(1.08)',
              }}
            />
            <img
              src={ASSETS.memoria002LuzColher}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover mix-blend-lighten transition-all ease-out"
              style={{
                ...durStyle,
                opacity: moment === 1 ? 0.22 : 0,
                filter: 'brightness(0.68) sepia(0.32)',
              }}
            />

            {/* Moment 2: Shared contemplative stillness uniting the empty chair, warm steaming coffee, and marked porcelain */}
            <img
              src={ASSETS.memoria009CadeiraVapor}
              alt="Composição contemplativa serena em silêncio diante da cadeira vazia e do café quente"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-all ease-out"
              style={{
                ...durStyle,
                opacity: m2 ? 0.78 : moment === 1 ? 0.16 : 0,
                transform: m2 ? 'scale(1.0)' : 'scale(1.05)',
                filter: sealed ? 'brightness(0.92) sepia(0.16)' : 'brightness(0.84) sepia(0.20)',
              }}
            />
            <img
              src={ASSETS.memoria014PorcelanaMarca}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover mix-blend-screen transition-all ease-out"
              style={{
                ...durStyle,
                opacity: m2 ? 0.36 : 0,
                transform: m2 ? 'scale(1.02)' : 'scale(1.08)',
                filter: 'brightness(0.78) contrast(1.06)',
              }}
            />

            {/* Quiet concentric stillness ripples fading as the final shared composition settles */}
            <svg
              viewBox="0 0 120 160"
              className="pointer-events-none absolute inset-0 h-full w-full transition-opacity ease-out"
              style={{ ...durStyle, opacity: seq.stillnessRipples }}
            >
              <circle cx="60" cy="74" r="2.2" fill="rgba(248, 214, 146, 0.85)" />
              <ellipse cx="60" cy="78" rx="22" ry="34" fill="none" stroke="rgba(222, 196, 152, 0.28)" strokeWidth="0.8" />
              <ellipse cx="60" cy="78" rx="36" ry="54" fill="none" stroke="rgba(222, 196, 152, 0.14)" strokeWidth="0.7" />
            </svg>
          </div>
        );
      }
    }
  };

  return (
    <div
      data-transition-ms={effectiveMs}
      data-mirror-glass-integrated="true"
      className="relative h-full w-full overflow-hidden"
    >
      {/* Underlying pictorial memory composition */}
      <div className="h-full w-full">{renderScene()}</div>

      {/* ITEM 29 — Authentic antique mirror glass integration layer: depth, residual darkness, discreet oblique glass reflections, and localized candle catchlight */}
      <div
        aria-hidden="true"
        data-testid="ruptura1-mirror-glass-optics"
        className="pointer-events-none absolute inset-0 transition-opacity ease-out"
        style={{
          ...durStyle,
          boxShadow: sealed
            ? 'inset 0 0 28px rgba(4, 3, 2, 0.86), inset 0 0 8px rgba(0, 0, 0, 0.92), inset 0 0 42px rgba(226, 178, 98, 0.12)'
            : 'inset 0 0 30px rgba(4, 3, 2, 0.90), inset 0 0 9px rgba(0, 0, 0, 0.94)',
        }}
      >
        {/* Discreet oblique silvered-glass reflection streaks */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(126deg, rgba(244, 228, 198, 0.09) 0%, rgba(244, 228, 198, 0.02) 22%, transparent 34%, rgba(232, 216, 188, 0.05) 52%, transparent 64%, rgba(10, 8, 7, 0.22) 100%)',
          }}
        />
        {/* Residual antique edge tarnish & subtle localized candle warmth from the left cellar candle */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 66% at 50% 48%, transparent 48%, rgba(8, 6, 5, 0.48) 84%, rgba(4, 3, 3, 0.78) 100%), radial-gradient(circle at 12% 78%, rgba(238, 184, 96, 0.14) 0%, transparent 46%)',
          }}
        />
      </div>
    </div>
  );
};
