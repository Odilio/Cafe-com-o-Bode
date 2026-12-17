import React from 'react';
import { ASSETS } from '../game/assets';
import {
  evaluateSilenceMontageTimeline,
  resolveRuptura1MirrorMemorySpec,
  resolveSilenceMirrorSequence,
  SILENCE_MONTAGE_FRAGMENTS,
  SilenceFragmentId,
} from '../game/ruptura1Helpers';

export type MirrorVisualMoment = 0 | 1 | 2;

export interface Ruptura1MirrorMemoryProps {
  objectId: string;
  sealed: boolean;
  moment: MirrorVisualMoment;
  /** Continuous [0..1] timeline progress driven strictly by experienceClock (Item 19) */
  progress?: number;
  /** Continuous [0..1] Moment 0 -> Moment 1 blend */
  moment0To1?: number;
  /** Continuous [0..1] Moment 1 -> Moment 2 blend */
  moment1To2?: number;
  transitionMs: number;
  paused: boolean;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

const SILENCE_FRAGMENT_IMAGES: Record<SilenceFragmentId, string> = {
  escada: ASSETS.memoria016PrateleiraLimpa,
  contencao: ASSETS.memoria015CordaMesa,
  nome: ASSETS.memoria003FrascoLousa,
  marca: ASSETS.memoria014PorcelanaMarca,
  ausencia: ASSETS.memoria009FundoLimpo,
  possibilidade: ASSETS.memoria015FundoLimpo,
  luz: ASSETS.memoria002FundoLimpo,
};

/**
 * BLOCO III (Items 8–16) & BLOCO IV (Item 19):
 * Decomposed, shared-coordinate pictorial memory compositions rendered strictly INSIDE
 * the painted antique mirror glass of `espelho_porao_r1.webp`.
 *
 * - Clean base plates ensure no background ever retains an object's initial state while
 *   an independent layer depicts its transformed state (zero duplicate cups, zero fixed cords).
 * - Shared 600x800 transformed coordinate containers guarantee 1:1 registration during zoom/pan.
 * - Continuous `progress`, `moment0To1`, and `moment1To2` driven by `experienceClock` freeze
 *   cleanly on pause and resume from the exact interpolated frame (no CSS transition hacks).
 */
export const Ruptura1MirrorMemory: React.FC<Ruptura1MirrorMemoryProps> = ({
  objectId,
  sealed,
  moment,
  progress,
  moment0To1,
  moment1To2,
  transitionMs,
  paused,
}) => {
  const spec = resolveRuptura1MirrorMemorySpec(objectId);
  const p = clamp01(progress ?? (moment === 2 ? 1 : moment === 1 ? 0.5 : 0));
  const t1 = clamp01(moment0To1 ?? (moment >= 1 ? 1 : 0));
  const t2 = clamp01(moment1To2 ?? (moment >= 2 ? 1 : 0));
  const activeMomentStage = spec.momentStages[moment];

  const renderScene = (): React.ReactNode => {
    switch (objectId) {
      // =====================================================================
      // ITEM 9 — A FACA LIMPA (Cup 015):
      // Clean oak table + carved chair (`memoria015FundoLimpo`) + SINGLE porcelain cup
      // + dynamic taut hemp cord -> steel blade meets fibers -> TWO severed cord segments
      // + the SAME single cup glides into the freed left oak plane with grounded shadow.
      // =====================================================================
      case 'faca_limpa': {
        const camScale = lerp(1.02, 1.06, t1 * (1 - t2 * 0.6));
        const camTx = lerp(0, -1.5, t1) + lerp(0, 3.2, t2);
        const camTy = lerp(0, -0.8, t1) + lerp(0, 0.8, t2);

        // Single cup identity moving smoothly from tethered right spot (69.3%, 58.3%) to freed left spot (36.5%, 64.8%)
        const cupX = lerp(69.3, 36.5, t2);
        const cupY = lerp(58.3, 64.8, t2);
        const cupScale = lerp(1.0, 1.05, t2);

        // Knife approaches the taut cord across t1, meets fibers cleanly, then recedes softly across t2
        const knifePresence = t1 * (1 - t2 * 0.86);
        const knifeX = lerp(82, 54, t1) + lerp(0, 14, t2);
        const knifeY = lerp(34, 45, t1) + lerp(0, -8, t2);
        const knifeRot = lerp(8, 22, t1) - lerp(0, 12, t2);

        // Cord switches from intact taut strand (t2 < 0.16) to TWO genuinely severed slack segments (t2 >= 0.16)
        const cordIntactOpacity = 1 - clamp01((t2 - 0.04) / 0.18);
        const cordSeveredOpacity = clamp01((t2 - 0.06) / 0.22);
        const glintOpacity = t1 * (1 - clamp01(t2 * 2.4)) * 0.88;

        // Moving lower severed segment trails loosely from the moving cup handle
        const cupHandleX = cupX * 6 - 38;
        const cupHandleY = cupY * 8 + 12;

        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-progress={p.toFixed(3)}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria015FundoLimpo"
            data-decomposed-layers="true"
            data-single-cup-identity="true"
            className="relative h-full w-full overflow-hidden bg-[#0a0806]"
          >
            {/* Shared 600x800 transformed layer container so table, chair, cord, knife, and cup stay locked in 1:1 registration */}
            <div
              className="relative h-full w-full"
              style={{
                transform: `scale(${camScale.toFixed(4)}) translate(${camTx.toFixed(2)}%, ${camTy.toFixed(2)}%)`,
                transformOrigin: '50% 54%',
              }}
            >
              {/* Clean base plate: dark oak table, carved chair, burning candle — ZERO background cup or cord */}
              <img
                src={ASSETS.memoria015FundoLimpo}
                alt="Memória da mesa de carvalho e cadeira sob luz de vela"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
                style={{
                  filter: `brightness(${lerp(0.76, 0.94, t2).toFixed(3)}) contrast(${lerp(1.12, 1.04, t2).toFixed(3)}) sepia(${lerp(0.06, 0.14, t2).toFixed(3)})`,
                }}
              />

              {/* Warm amber opening over the previously unreachable left oak plane as the cup frees itself */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  opacity: t2 * 0.88,
                  background:
                    'radial-gradient(ellipse 60% 44% at 34% 65%, rgba(232, 184, 108, 0.24) 0%, rgba(24, 16, 10, 0.14) 55%, rgba(7, 5, 4, 0.42) 100%)',
                }}
              />

              {/* Shared-coordinate 600x800 SVG for taut hemp cord -> severed upper & lower cord segments + contact shadows */}
              <svg viewBox="0 0 600 800" className="pointer-events-none absolute inset-0 h-full w-full">
                {/* Moment 0 -> 1: Taut braided hemp cord from carved chair post (364, 232) to tethered cup (394, 468) */}
                <g opacity={cordIntactOpacity.toFixed(3)}>
                  {/* Cast cord shadow on oak & chair */}
                  <path
                    d="M366 238 Q378 358 398 474"
                    fill="none"
                    stroke="rgba(6, 4, 3, 0.68)"
                    strokeWidth="9"
                    strokeLinecap="round"
                  />
                  {/* Main braided hemp fiber */}
                  <path
                    d="M364 232 Q374 352 394 468"
                    fill="none"
                    stroke="#8e714c"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M364 232 Q374 352 394 468"
                    fill="none"
                    stroke="#c6a575"
                    strokeWidth="2.4"
                    strokeDasharray="6 5"
                    strokeLinecap="round"
                  />
                  {/* Anchor knot on chair post */}
                  <ellipse cx="364" cy="233" rx="10" ry="6.5" fill="#7c603e" stroke="#b99869" strokeWidth="1.6" />
                </g>

                {/* Moment 1: Subtle metallic catchlight where knife edge bites the hemp fibers */}
                <g opacity={glintOpacity.toFixed(3)}>
                  <line
                    x1="342"
                    y1="372"
                    x2="404"
                    y2="342"
                    stroke="rgba(248, 246, 240, 0.86)"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                  <circle cx="373" cy="357" r="7" fill="rgba(246, 228, 192, 0.36)" />
                </g>

                {/* Moment 2: TWO severed cord segments — upper slack end hanging from chair post, lower frayed end resting on wood */}
                <g opacity={cordSeveredOpacity.toFixed(3)} data-testid="ruptura1-faca-severed-cord">
                  {/* Upper severed segment hanging limp from carved chair post */}
                  <path
                    d={`M364 232 Q${lerp(371, 355, t2).toFixed(1)} 286 ${lerp(373, 358, t2).toFixed(1)} ${lerp(348, 336, t2).toFixed(1)}`}
                    fill="none"
                    stroke="rgba(6, 4, 3, 0.62)"
                    strokeWidth="8"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M364 232 Q${lerp(371, 355, t2).toFixed(1)} 284 ${lerp(373, 358, t2).toFixed(1)} ${lerp(346, 334, t2).toFixed(1)}`}
                    fill="none"
                    stroke="#8e714c"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M364 232 Q${lerp(371, 355, t2).toFixed(1)} 284 ${lerp(373, 358, t2).toFixed(1)} ${lerp(346, 334, t2).toFixed(1)}`}
                    fill="none"
                    stroke="#c2a171"
                    strokeWidth="2.2"
                    strokeDasharray="5 5"
                    strokeLinecap="round"
                  />
                  <ellipse cx="364" cy="233" rx="10" ry="6.5" fill="#7c603e" stroke="#b99869" strokeWidth="1.6" />

                  {/* Lower severed segment curled loosely on oak beside the freed cup */}
                  <path
                    d={`M${(cupHandleX + 26).toFixed(1)} ${(cupHandleY + 8).toFixed(1)} Q${(cupHandleX + 88).toFixed(1)} ${(cupHandleY + 34).toFixed(1)} ${(cupHandleX + 132).toFixed(1)} ${(cupHandleY + 10).toFixed(1)}`}
                    fill="none"
                    stroke="rgba(6, 4, 3, 0.64)"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M${(cupHandleX + 26).toFixed(1)} ${(cupHandleY + 6).toFixed(1)} Q${(cupHandleX + 88).toFixed(1)} ${(cupHandleY + 32).toFixed(1)} ${(cupHandleX + 132).toFixed(1)} ${(cupHandleY + 8).toFixed(1)}`}
                    fill="none"
                    stroke="#8a6d49"
                    strokeWidth="5.4"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M${(cupHandleX + 26).toFixed(1)} ${(cupHandleY + 6).toFixed(1)} Q${(cupHandleX + 88).toFixed(1)} ${(cupHandleY + 32).toFixed(1)} ${(cupHandleX + 132).toFixed(1)} ${(cupHandleY + 8).toFixed(1)}`}
                    fill="none"
                    stroke="#c2a171"
                    strokeWidth="2"
                    strokeDasharray="5 5"
                    strokeLinecap="round"
                  />
                </g>
              </svg>

              {/* SINGLE isolated porcelain teacup + grounded contact shadow moving across the oak */}
              <div
                data-testid="ruptura1-faca-single-cup"
                className="pointer-events-none absolute w-[38%]"
                style={{
                  left: `${cupX.toFixed(2)}%`,
                  top: `${cupY.toFixed(2)}%`,
                  transform: `translate(-50%, -50%) scale(${cupScale.toFixed(4)})`,
                }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-[6%] bottom-[2%] h-5 rounded-full bg-black/85 blur-[7px]"
                />
                <img
                  src={ASSETS.xicara006Exterior}
                  alt="Xícara solta repousando sobre a mesa de carvalho"
                  draggable={false}
                  className="relative w-full object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.92)]"
                  style={{
                    filter: `brightness(${lerp(0.76, 0.90, t2).toFixed(3)}) contrast(1.06) sepia(0.18)`,
                  }}
                />
              </div>

              {/* Clean steel knife entering smoothly to meet the cord fibers at Moment 1, then receding at Moment 2 */}
              <img
                src={ASSETS.facaLimpa015}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="pointer-events-none absolute w-[54%] object-contain"
                style={{
                  left: `${knifeX.toFixed(2)}%`,
                  top: `${knifeY.toFixed(2)}%`,
                  opacity: knifePresence.toFixed(3),
                  transform: `translate(-50%, -50%) scaleX(-1) rotate(${knifeRot.toFixed(2)}deg) scale(${lerp(0.92, 1.04, t1 * (1 - t2 * 0.5)).toFixed(3)})`,
                  filter: `brightness(${lerp(0.86, 1.06, t1 * (1 - t2)).toFixed(3)}) drop-shadow(0 10px 18px rgba(0,0,0,0.92))`,
                }}
              />
            </div>
          </div>
        );
      }

      // =====================================================================
      // ITEM 10 — FRASCO MEDO (Cup 003):
      // Preserves `memoria003FrascoLousa` inside a SINGLE shared 600x800 transformed container
      // so chalk "Medo", bottle belly kraft label, and porcelain crack + single coffee drop
      // NEVER drift during zoom/pan. Drop stops leaking at Moment 2 while preserving the crack.
      // =====================================================================
      case 'frasco_medo': {
        const camScale = lerp(1.07, 1.01, t2);
        const camTx = lerp(2.6, 0, t1 * 0.7 + t2 * 0.3);
        const camTy = lerp(1.8, 0, t1 * 0.7 + t2 * 0.3);
        const chalkOpacity = t1 * lerp(0.94, 0.82, t2);
        const labelOpacity = clamp01((t1 - 0.15) / 0.85) * lerp(0.82, 0.98, t2);
        // Single dark coffee droplet descends during M0->M1 and ceases cleanly at M2 without erasing the hairline crack
        const dropY = lerp(642, 676, clamp01(t1 * 1.15));
        const dropOpacity = (1 - t2) * (0.45 + t1 * 0.52);

        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-progress={p.toFixed(3)}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria003FrascoLousa"
            data-decomposed-layers="true"
            data-shared-coordinate-lock="true"
            className="relative h-full w-full overflow-hidden bg-[#0a0807]"
          >
            {/* Shared 600x800 transformed container locks oil painting and SVG coordinates 1:1 */}
            <div
              className="relative h-full w-full"
              style={{
                transform: `scale(${camScale.toFixed(4)}) translate(${camTx.toFixed(2)}%, ${camTy.toFixed(2)}%)`,
                transformOrigin: '50% 52%',
              }}
            >
              <img
                src={ASSETS.memoria003FrascoLousa}
                alt="Memória da estante com o frasco escuro, a lousa e a xícara em primeiro plano"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
                style={{
                  filter: `brightness(${lerp(0.68, 0.94, t1 * 0.5 + t2 * 0.5).toFixed(3)}) contrast(${lerp(1.16, 1.05, t2).toFixed(3)}) sepia(${lerp(0.04, 0.12, t2).toFixed(3)})`,
                }}
              />

              <svg viewBox="0 0 600 800" className="pointer-events-none absolute inset-0 h-full w-full">
                {/* Moment 0: cool nervous mist & faint unrest around foreground porcelain cup (x: 348..475, y: 602..695) */}
                <g opacity={lerp(0.76, 0.1, t1 * 0.55 + t2 * 0.45).toFixed(3)}>
                  <ellipse
                    cx="412"
                    cy="622"
                    rx="74"
                    ry="18"
                    fill="none"
                    stroke="rgba(210, 218, 228, 0.36)"
                    strokeWidth="2.4"
                    strokeDasharray="7 9"
                  />
                </g>

                {/* Chalkboard inner slate area: x 312..502, y 282..434 — handwritten chalk "Medo" */}
                <g opacity={chalkOpacity.toFixed(3)} data-testid="ruptura1-frasco-chalk-medo">
                  <text
                    x="408"
                    y="368"
                    textAnchor="middle"
                    fontFamily="Georgia, serif"
                    fontStyle="italic"
                    fontSize="44"
                    letterSpacing="2.4"
                    fill="rgba(238, 232, 218, 0.88)"
                    style={{ filter: 'blur(0.45px)' }}
                  >
                    Medo
                  </text>
                  <path
                    d="M352 388 Q408 382 464 390"
                    fill="none"
                    stroke="rgba(226, 218, 204, 0.42)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </g>

                {/* Amber bottle belly: x 205..261, y 390..446 — curved parchment label wrapped physically onto glass */}
                <g opacity={labelOpacity.toFixed(3)} data-testid="ruptura1-frasco-bottle-label">
                  <defs>
                    <linearGradient id="kraftWrap003" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="rgba(164, 134, 96, 0.90)" />
                      <stop offset="46%" stopColor="rgba(232, 212, 174, 0.94)" />
                      <stop offset="100%" stopColor="rgba(148, 118, 82, 0.88)" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M206 404 Q233 412 260 404 L260 432 Q233 440 206 432 Z"
                    fill="url(#kraftWrap003)"
                    stroke="rgba(94, 68, 40, 0.72)"
                    strokeWidth="1.6"
                  />
                  <text
                    x="233"
                    y="424"
                    textAnchor="middle"
                    fontFamily="Georgia, serif"
                    fontStyle="italic"
                    fontSize="16"
                    fill="#26180d"
                  >
                    Medo
                  </text>
                </g>

                {/* Foreground porcelain cup hairline crack (ALWAYS preserved, never erased) + single coffee drop (ceases at M2) */}
                <g data-testid="ruptura1-frasco-crack">
                  <path
                    d="M393 626 L396 640 L392 652 L396 668"
                    fill="none"
                    stroke="rgba(42, 24, 14, 0.82)"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={lerp(0.88, 0.72, t2).toFixed(3)}
                  />
                  {/* Single dark coffee droplet along the crack — stops leaking cleanly at Moment 2 */}
                  <path
                    d={`M394 ${(dropY - 7).toFixed(1)} C398 ${dropY.toFixed(1)}, 399 ${(dropY + 6).toFixed(1)}, 394 ${(dropY + 8).toFixed(1)} C389 ${(dropY + 6).toFixed(1)}, 390 ${dropY.toFixed(1)}, 394 ${(dropY - 7).toFixed(1)} Z`}
                    fill="rgba(54, 26, 11, 0.92)"
                    opacity={dropOpacity.toFixed(3)}
                  />
                </g>

                {/* Moment 2: Calm warm amber settle over the foreground porcelain cup */}
                <ellipse
                  cx="412"
                  cy="642"
                  rx="92"
                  ry="36"
                  fill="rgba(238, 190, 112, 0.18)"
                  opacity={t2.toFixed(3)}
                />
              </svg>
            </div>
          </div>
        );
      }

      // =====================================================================
      // ITEM 11 — PANO ESCURO (Cup 002):
      // Clean warm candlelit base (`memoria002FundoLimpo`) + independent harsh overhead glare
      // layer (`memoria002LuzColher`) that genuinely VANISHES as the dark burgundy cloth drapes
      // across the light path -> calm reflection emerges inside the coffee meniscus -> folded
      // cloth settles keeping the dark coffee stain.
      // =====================================================================
      case 'pano_escuro': {
        const camScale = lerp(1.06, 1.01, t1 * 0.5 + t2 * 0.5);
        const glareOpacity = 1 - clamp01(t1 * 1.05);
        const drapeOpacity = t1 * lerp(0.88, 0.42, t2);
        const drapeBottomLeftPct = lerp(4, 62, t1) - lerp(0, 26, t2);
        const drapeBottomRightPct = lerp(2, 50, t1) - lerp(0, 22, t2);
        const reflectionOpacity = clamp01(t1 * 0.72 + t2 * 0.22);
        const foldedClothOpacity = clamp01((t1 - 0.55) / 0.45) * 0.38 + t2 * 0.58;
        const foldedTx = lerp(-16, 0, t2);
        const foldedTy = lerp(-32, 0, t2);

        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-progress={p.toFixed(3)}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria002FundoLimpo"
            data-decomposed-layers="true"
            className="relative h-full w-full overflow-hidden bg-[#0a0807]"
          >
            <div
              className="relative h-full w-full"
              style={{
                transform: `scale(${camScale.toFixed(4)})`,
                transformOrigin: '52% 48%',
              }}
            >
              {/* Clean candlelit base plate (glare beam removed, cup & silver spoon preserved identically) */}
              <img
                src={ASSETS.memoria002FundoLimpo}
                alt="Memória da xícara escura e da colher de prata sob luz filtrada"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
                style={{
                  filter: `brightness(${lerp(0.92, 0.96, t2).toFixed(3)}) contrast(1.05)`,
                }}
              />

              {/* Independent harsh overhead white glare layer (Moment 0) that physically vanishes when filtered by the cloth */}
              <img
                src={ASSETS.memoria002LuzColher}
                alt=""
                aria-hidden="true"
                draggable={false}
                data-testid="ruptura1-pano-glare-layer"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                style={{
                  opacity: glareOpacity.toFixed(3),
                  filter: 'brightness(1.12) contrast(1.12)',
                }}
              />

              {/* Physical dark burgundy cloth filtering the upper light shaft across Moment 1 */}
              <div
                aria-hidden="true"
                data-testid="ruptura1-pano-filter-drape"
                className="pointer-events-none absolute inset-0"
                style={{
                  opacity: drapeOpacity.toFixed(3),
                  clipPath: `polygon(0% 0%, 100% 0%, 100% ${drapeBottomRightPct.toFixed(1)}%, 0% ${drapeBottomLeftPct.toFixed(1)}%)`,
                  background:
                    'linear-gradient(150deg, rgba(78, 21, 19, 0.92) 0%, rgba(44, 12, 11, 0.84) 56%, rgba(16, 8, 7, 0.28) 100%)',
                }}
              />

              {/* Calm previously concealed reflection emerging directly inside the dark coffee meniscus */}
              <div
                data-testid="ruptura1-pano-coffee-reflection"
                className="pointer-events-none absolute left-[52.7%] top-[47.3%] h-[8.2%] w-[24.2%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full"
                style={{
                  opacity: reflectionOpacity.toFixed(3),
                  boxShadow: 'inset 0 0 12px rgba(10, 6, 4, 0.94)',
                }}
              >
                <img
                  src={ASSETS.reflexoAssentado002}
                  alt="Reflexo sereno revelado na superfície do café após filtrar o clarão"
                  draggable={false}
                  className="h-full w-full object-cover opacity-86 sepia-[0.22]"
                />
              </div>

              {/* Folded burgundy cloth resting at lower-left oak keeping the dark coffee stain */}
              <div
                data-testid="ruptura1-pano-stained-cloth"
                className="pointer-events-none absolute bottom-[4%] left-[4%] w-[45%]"
                style={{
                  opacity: foldedClothOpacity.toFixed(3),
                  transform: `translate(${foldedTx.toFixed(1)}%, ${foldedTy.toFixed(1)}%) rotate(${lerp(-10, -4, t2).toFixed(1)}deg)`,
                }}
              >
                <img
                  src={ASSETS.panoSprite}
                  alt="Pano escuro conservando a mancha de café"
                  draggable={false}
                  className="w-full object-contain brightness-[0.80] sepia-[0.26] drop-shadow-[0_8px_16px_rgba(0,0,0,0.92)]"
                />
                <svg viewBox="0 0 80 54" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
                  <ellipse cx="44" cy="29" rx="14" ry="8" fill="rgba(68, 32, 14, 0.74)" />
                  <ellipse cx="40" cy="27" rx="8" ry="4.5" fill="rgba(40, 18, 8, 0.66)" />
                </svg>
              </div>
            </div>
          </div>
        );
      }

      // =====================================================================
      // ITEM 12 — CADEIRA VAZIA (Cup 009):
      // Clean empty chair & bare oak tabletop (`memoria009FundoLimpo`) -> independent served
      // cup layer arrives on the prepared spot -> discreet organic warm steam rises.
      // STRICTLY NO human figure or apparition.
      // =====================================================================
      case 'cadeira_vazia': {
        const camScale = lerp(1.12, 1.0, t1 * 0.65 + t2 * 0.35);
        const camTx = lerp(7.5, 0, t1 * 0.7 + t2 * 0.3);
        const cupArriveOpacity = t1;
        const cupDropTy = lerp(-3.5, 0, t1);
        const steamOpacity = t2 * 0.92;
        const steamFloatTy = lerp(4, -2, t2);

        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-progress={p.toFixed(3)}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria009FundoLimpo"
            data-decomposed-layers="true"
            data-human-apparition="none"
            className="relative h-full w-full overflow-hidden bg-[#0a0806]"
          >
            <div
              className="relative h-full w-full"
              style={{
                transform: `scale(${camScale.toFixed(4)}) translate(${camTx.toFixed(2)}%, 0%)`,
                transformOrigin: '42% 52%',
              }}
            >
              {/* Clean base plate: empty carved adult chair, bare dark oak table, two candles — strictly empty */}
              <img
                src={ASSETS.memoria009FundoLimpo}
                alt="Memória da cadeira adulta vazia diante da mesa preparada"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
                style={{
                  filter: `brightness(${lerp(0.68, 0.96, t1 * 0.55 + t2 * 0.45).toFixed(3)}) contrast(${lerp(1.14, 1.04, t2).toFixed(3)})`,
                }}
              />

              {/* Moment 1: Independent served cup & saucer arriving onto the bare oak spot beside the empty chair */}
              <img
                src={ASSETS.memoria009CadeiraVapor}
                alt="Segunda xícara servida diante da cadeira vazia"
                draggable={false}
                data-testid="ruptura1-cadeira-served-cup"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                style={{
                  opacity: cupArriveOpacity.toFixed(3),
                  transform: `translateY(${cupDropTy.toFixed(2)}%)`,
                  WebkitMaskImage:
                    'radial-gradient(ellipse 24% 14% at 72% 60%, rgba(0,0,0,1) 54%, rgba(0,0,0,0.65) 76%, transparent 100%)',
                  maskImage:
                    'radial-gradient(ellipse 24% 14% at 72% 60%, rgba(0,0,0,1) 54%, rgba(0,0,0,0.65) 76%, transparent 100%)',
                }}
              />

              {/* Moment 2: Discreet organic rising steam above the served cup */}
              <img
                src={ASSETS.memoria009CadeiraVapor}
                alt=""
                aria-hidden="true"
                draggable={false}
                data-testid="ruptura1-cadeira-steam"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                style={{
                  opacity: steamOpacity.toFixed(3),
                  transform: `translateY(${steamFloatTy.toFixed(2)}%)`,
                  WebkitMaskImage:
                    'radial-gradient(ellipse 16% 24% at 71% 37%, rgba(0,0,0,0.92) 25%, rgba(0,0,0,0.45) 62%, transparent 100%)',
                  maskImage:
                    'radial-gradient(ellipse 16% 24% at 71% 37%, rgba(0,0,0,0.92) 25%, rgba(0,0,0,0.45) 62%, transparent 100%)',
                }}
              />
            </div>
          </div>
        );
      }

      // =====================================================================
      // ITEM 13 — XÍCARA MARCADA (Cup 014):
      // Clean warm candlelit oak table (`memoria014FundoLimpo`) staging the ACTUAL canonical
      // Cup 014 normalized turnaround (`xicara014Marcada` -> `xicara014Obliqua` -> `xicara014Intacta`)
      // preserving exact chip identity & perspective shift without EVER repairing the porcelain.
      // =====================================================================
      case 'xicara_rachada': {
        // Close perspective on the rim mark (M0) -> pulls back gently while turning (M1 -> M2)
        const stageScale = lerp(1.42, 1.0, t1 * 0.65 + t2 * 0.35);
        const stageTx = lerp(9, 0, t1 * 0.7 + t2 * 0.3);
        const stageTy = lerp(-5, 0, t1 * 0.7 + t2 * 0.3);

        // Seamless turnaround cross-dissolve across the 3 canonical Cup 014 views
        const marcadaOpacity = 1 - clamp01(t1 * 1.15);
        const obliquaOpacity = t1 * (1 - clamp01(t2 * 1.15));
        const intactaOpacity = clamp01(t2 * 1.1);

        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-progress={p.toFixed(3)}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria014FundoLimpo"
            data-decomposed-layers="true"
            data-canonical-cup014="true"
            data-mark-preserved="true"
            className="relative h-full w-full overflow-hidden bg-[#0a0806]"
          >
            <div
              className="relative h-full w-full"
              style={{
                transform: `scale(${stageScale.toFixed(4)}) translate(${stageTx.toFixed(2)}%, ${stageTy.toFixed(2)}%)`,
                transformOrigin: '44% 56%',
              }}
            >
              {/* Clean candlelit oak tabletop & dark tavern wall */}
              <img
                src={ASSETS.memoria014FundoLimpo}
                alt="Mesa de carvalho à luz de vela"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
                style={{
                  filter: `brightness(${lerp(0.76, 0.96, t1 * 0.45 + t2 * 0.55).toFixed(3)}) contrast(1.06)`,
                }}
              />

              {/* Grounded elliptical contact shadow beneath the canonical Cup 014 */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[48%] top-[69%] h-[8%] w-[52%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/82 blur-[10px]"
              />

              {/* Actual canonical Cup 014 normalized turnaround sprites */}
              <div
                data-testid="ruptura1-xicara014-turnaround"
                className="pointer-events-none absolute left-[48%] top-[56%] aspect-square w-[58%] -translate-x-1/2 -translate-y-1/2"
              >
                <img
                  src={ASSETS.xicara014Marcada}
                  alt="Xícara 014 evidenciando a lasca e a fissura na porcelana"
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.88)]"
                  style={{ opacity: marcadaOpacity.toFixed(3), filter: 'brightness(0.88) contrast(1.06)' }}
                />
                <img
                  src={ASSETS.xicara014Obliqua}
                  alt="Xícara 014 girando em ângulo oblíquo mantendo a marca"
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.88)]"
                  style={{ opacity: obliquaOpacity.toFixed(3), filter: 'brightness(0.92) contrast(1.04)' }}
                />
                <img
                  src={ASSETS.xicara014Intacta}
                  alt="Xícara 014 inteira continuando a servir café quente sem apagar sua marca"
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.88)]"
                  style={{ opacity: intactaOpacity.toFixed(3), filter: 'brightness(0.96) contrast(1.04)' }}
                />
              </div>

              {/* Subtle warm rising coffee steam & amber candlelight continuity at Moment 2 */}
              <svg
                viewBox="0 0 600 800"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full"
                style={{ opacity: (t1 * 0.25 + t2 * 0.55).toFixed(3), filter: 'blur(4px)' }}
              >
                <path
                  d="M276 356 C252 290, 308 242, 272 174"
                  fill="none"
                  stroke="rgba(246, 224, 184, 0.36)"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d="M310 352 C332 292, 286 244, 318 168"
                  fill="none"
                  stroke="rgba(236, 206, 158, 0.26)"
                  strokeWidth="9"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
        );
      }

      // =====================================================================
      // ITEM 14 — LAMPARINA (Cup 016):
      // Harmonized with the player's actual cellar staircase & clean empty 2-tier wooden shelf
      // (`memoria016PrateleiraLimpa`). All 4 known Portal I objects already rest physically on the
      // wooden planks at FULL opacity UNDER the expanding radial lantern darkness mask so light
      // genuinely REVEALS them rather than conjuring them!
      // =====================================================================
      case 'lamparina': {
        const camScale = lerp(1.05, 1.0, t1 * 0.55 + t2 * 0.45);
        // Expanding lantern beam radius (centered near upper-left lantern sweep toward right shelves)
        const lightCenterX = lerp(34, 56, t1 * 0.6 + t2 * 0.4);
        const lightCenterY = lerp(52, 42, t1 * 0.6 + t2 * 0.4);
        const innerRx = lerp(18, 92, t1 * 0.46 + t2 * 0.54);
        const innerRy = lerp(16, 86, t1 * 0.46 + t2 * 0.54);
        const midDarkAlpha = lerp(0.95, 0.16, t1 * 0.48 + t2 * 0.52);
        const edgeDarkAlpha = lerp(0.99, 0.56, t1 * 0.42 + t2 * 0.58);

        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-progress={p.toFixed(3)}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria016PrateleiraLimpa"
            data-decomposed-layers="true"
            data-lantern-reveals-existing="true"
            className="relative h-full w-full overflow-hidden bg-[#050403]"
          >
            <div
              className="relative h-full w-full"
              style={{
                transform: `scale(${camScale.toFixed(4)})`,
                transformOrigin: '54% 46%',
              }}
            >
              {/* Actual cellar stone steps & clean wooden shelf (zero unrelated ceramic pots) */}
              <img
                src={ASSETS.memoria016PrateleiraLimpa}
                alt="Memória da escadaria de pedra úmida e prateleira de madeira do porão"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
              />

              {/* 4 known Portal I objects physically resting on the wooden shelves at FULL opacity — genuinely revealed by the expanding lantern mask above */}
              <div
                data-testid="ruptura1-lamparina-shelf-vestiges"
                className="pointer-events-none absolute inset-0"
              >
                {/* Upper plank left: Frasco Medo */}
                <div className="absolute left-[54%] top-[12.5%] flex w-[14%] flex-col items-center">
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1 h-2.5 w-[92%] rounded-full bg-black/90 blur-[3px]"
                  />
                  <img
                    src={ASSETS.frascoEscuroAberto003}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="relative w-full object-contain brightness-[0.86] drop-shadow-[0_4px_6px_rgba(0,0,0,0.95)]"
                  />
                  <span
                    aria-hidden="true"
                    className="relative -mt-3.5 rounded-[1px] bg-[#e4d2b2]/90 px-1 font-serif text-[6px] italic font-semibold text-[#231910]"
                  >
                    Medo
                  </span>
                </div>

                {/* Upper plank right: Guardanapo com "Não" */}
                <div
                  className="absolute left-[74%] top-[20.5%] w-[15%]"
                  style={{ transform: 'rotate(11deg) skewY(6deg) scaleY(0.84)' }}
                >
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 inset-x-[8%] h-2 rounded-full bg-black/88 blur-[3px]"
                  />
                  <svg viewBox="0 0 60 44" aria-hidden="true" className="relative w-full drop-shadow-[0_4px_6px_rgba(0,0,0,0.92)]">
                    <path
                      d="M6 12 L48 8 L54 32 L38 30 L32 39 L12 36 Z"
                      fill="#d8cab0"
                      stroke="#7e6344"
                      strokeWidth="1.6"
                    />
                    <text x="27" y="26" textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize="12" fill="#322215">
                      Não
                    </text>
                  </svg>
                </div>

                {/* Lower plank left: Pano escuro dobrado */}
                <div
                  className="absolute left-[49%] top-[47%] w-[20%]"
                  style={{ transform: 'rotate(14deg) skewY(8deg) scaleY(0.7)' }}
                >
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 inset-x-[6%] h-2.5 rounded-full bg-black/92 blur-[4px]"
                  />
                  <img
                    src={ASSETS.panoSprite}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="relative w-full object-contain brightness-[0.74] sepia-[0.28] drop-shadow-[0_4px_8px_rgba(0,0,0,0.95)]"
                  />
                </div>

                {/* Lower plank right: Faca limpa pousada na madeira */}
                <div
                  className="absolute left-[69%] top-[55.5%] w-[24%]"
                  style={{ transform: 'rotate(14deg)' }}
                >
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 inset-x-[8%] h-2 rounded-full bg-black/92 blur-[4px]"
                  />
                  <img
                    src={ASSETS.facaLimpa015}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="relative w-full object-contain brightness-[0.86] drop-shadow-[0_4px_6px_rgba(0,0,0,0.95)]"
                  />
                </div>
              </div>

              {/* Expanding chiaroscuro lantern darkness mask ABOVE both the room AND the 4 objects */}
              <div
                aria-hidden="true"
                data-testid="ruptura1-lamparina-light-mask"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `radial-gradient(ellipse ${innerRx.toFixed(1)}% ${innerRy.toFixed(1)}% at ${lightCenterX.toFixed(1)}% ${lightCenterY.toFixed(1)}%, rgba(246, 194, 102, ${(0.18 + t2 * 0.06).toFixed(3)}) 0%, rgba(12, 8, 5, ${midDarkAlpha.toFixed(3)}) 52%, rgba(4, 3, 2, ${edgeDarkAlpha.toFixed(3)}) 100%)`,
                }}
              />
            </div>
          </div>
        );
      }

      // =====================================================================
      // ITEM 15a — GUARDANAPO RASGADO (Cup 005):
      // Dedicated chiaroscuro oil painting `memoria005GuardanapoRasgado` with 3-moment
      // optical focus progression (sticky spilled coffee/sugar -> damp tear & "Não" -> settled matter beside bell).
      // =====================================================================
      case 'guardanapo_rasgado': {
        const camScale = lerp(1.24, 1.0, t1 * 0.55 + t2 * 0.45);
        const camTx = lerp(-6, 0, t1 * 0.6 + t2 * 0.4);
        const camTy = lerp(-6, 0, t1 * 0.6 + t2 * 0.4);

        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-progress={p.toFixed(3)}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria005GuardanapoRasgado"
            data-decomposed-layers="true"
            className="relative h-full w-full overflow-hidden bg-[#0a0806]"
          >
            <div
              className="relative h-full w-full"
              style={{
                transform: `scale(${camScale.toFixed(4)}) translate(${camTx.toFixed(2)}%, ${camTy.toFixed(2)}%)`,
                transformOrigin: '48% 58%',
              }}
            >
              <img
                src={ASSETS.memoria005GuardanapoRasgado}
                alt="Memória do guardanapo rasgado com a palavra Não sobre o açúcar derramado junto à campainha de latão"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
                style={{
                  filter: `brightness(${lerp(0.66, 0.96, t1 * 0.5 + t2 * 0.5).toFixed(3)}) contrast(${lerp(1.16, 1.04, t2).toFixed(3)})`,
                }}
              />
              {/* Moment 0 shadow veil keeping the rear bell & torn paper edge recessed until Moment 1->2 */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  opacity: (1 - t1 * 0.72 - t2 * 0.28).toFixed(3),
                  background:
                    'radial-gradient(ellipse 48% 36% at 54% 66%, transparent 25%, rgba(8, 6, 4, 0.86) 82%, rgba(5, 4, 3, 0.96) 100%)',
                }}
              />
              {/* Moment 2 warm amber pool holding torn paper & quiet brass bell together */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  opacity: (t2 * 0.85).toFixed(3),
                  background:
                    'radial-gradient(ellipse 74% 62% at 52% 52%, rgba(232, 184, 108, 0.16) 0%, transparent 72%)',
                }}
              />
            </div>
          </div>
        );
      }

      // =====================================================================
      // ITEM 15b — SAL (Cup 012):
      // Dedicated chiaroscuro oil painting `memoria012SalFronteira` with 3-moment causal sequence:
      // trembling dark coffee & tilted flame -> matte mineral salt line -> calm surface & upright flame.
      // =====================================================================
      case 'sal': {
        const camScale = lerp(1.12, 1.0, t1 * 0.5 + t2 * 0.5);
        const rippleOpacity = (1 - t2) * lerp(0.84, 0.36, t1);
        const flameTiltDeg = lerp(-14, 0, t1 * 0.45 + t2 * 0.55);
        const saltClarity = lerp(0.22, 1.0, t1 * 0.75 + t2 * 0.25);

        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-progress={p.toFixed(3)}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria012SalFronteira"
            data-decomposed-layers="true"
            className="relative h-full w-full overflow-hidden bg-[#0a0806]"
          >
            <div
              className="relative h-full w-full"
              style={{
                transform: `scale(${camScale.toFixed(4)})`,
                transformOrigin: '50% 54%',
              }}
            >
              <img
                src={ASSETS.memoria012SalFronteira}
                alt="Memória da linha de sal mineral sobre a mesa diante da vela e da xícara escura"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
                style={{
                  filter: `brightness(${lerp(0.72, 0.98, t1 * 0.45 + t2 * 0.55).toFixed(3)}) contrast(${lerp(1.14, 1.04, t2).toFixed(3)})`,
                }}
              />

              <svg viewBox="0 0 600 800" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
                {/* Trembling coffee ripples subsiding cleanly at Moment 2 */}
                <g opacity={rippleOpacity.toFixed(3)}>
                  <ellipse
                    cx="306"
                    cy="598"
                    rx="72"
                    ry="20"
                    fill="none"
                    stroke="rgba(228, 192, 134, 0.44)"
                    strokeWidth="2.4"
                    strokeDasharray="10 7"
                  />
                </g>

                {/* Subtle warm candle flame orientation glow straightening from tilted draft to upright calm */}
                <g
                  style={{
                    transformOrigin: '306px 262px',
                    transform: `rotate(${flameTiltDeg.toFixed(2)}deg)`,
                  }}
                >
                  <ellipse
                    cx="306"
                    cy="218"
                    rx="58"
                    ry="86"
                    fill="rgba(246, 196, 108, 0.20)"
                    opacity={lerp(0.45, 0.92, t2).toFixed(3)}
                  />
                </g>

                {/* Soft grazing highlight revealing the matte salt ridge across oak */}
                <ellipse
                  cx="300"
                  cy="516"
                  rx="240"
                  ry="28"
                  fill="rgba(244, 236, 224, 0.12)"
                  opacity={saltClarity.toFixed(3)}
                />
              </svg>
            </div>
          </div>
        );
      }

      // =====================================================================
      // ITEM 15c — GOTA DE CAFÉ (Cup 004):
      // Dedicated chiaroscuro oil painting `memoria004GotaCafe` with 3-moment progression:
      // two dark cups & gleaming drop -> warm comparative draw -> quiet shared recognizable trace.
      // =====================================================================
      case 'gota_cafe': {
        const camScale = lerp(1.08, 1.0, t1 * 0.5 + t2 * 0.5);
        const traceOpacity = clamp01((t1 - 0.25) / 0.75) * 0.36 + t2 * 0.32;

        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id={objectId}
            data-mirror-moment={moment}
            data-mirror-progress={p.toFixed(3)}
            data-mirror-stage={activeMomentStage}
            data-relational-composition={spec.compositionId}
            data-pictorial-plate="memoria004GotaCafe"
            data-decomposed-layers="true"
            className="relative h-full w-full overflow-hidden bg-[#0a0806]"
          >
            <div
              className="relative h-full w-full"
              style={{
                transform: `scale(${camScale.toFixed(4)})`,
                transformOrigin: '50% 56%',
              }}
            >
              <img
                src={ASSETS.memoria004GotaCafe}
                alt="Memória das duas xícaras escuras e da gota de café brilhando sobre a madeira"
                draggable={false}
                className="absolute inset-0 h-full w-full object-cover"
                style={{
                  filter: `brightness(${lerp(0.72, 0.96, t1 * 0.45 + t2 * 0.55).toFixed(3)}) contrast(${lerp(1.14, 1.05, t2).toFixed(3)})`,
                }}
              />

              {/* Subtle shared familiar reflection trace emerging calmly inside both coffee surfaces at Moment 2 */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[34%] top-[44%] h-[9%] w-[20%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full"
                style={{ opacity: (traceOpacity * 0.85).toFixed(3) }}
              >
                <img
                  src={ASSETS.reflexo004Rosto2}
                  alt=""
                  draggable={false}
                  className="h-full w-full object-cover sepia-[0.35] brightness-[0.82]"
                />
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[65%] top-[43%] h-[9%] w-[20%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full"
                style={{ opacity: traceOpacity.toFixed(3) }}
              >
                <img
                  src={ASSETS.reflexo004Rosto2}
                  alt=""
                  draggable={false}
                  className="h-full w-full object-cover sepia-[0.35] brightness-[0.86]"
                />
              </div>

              {/* Subtle warm amber gleam linking both cups & the foreground coffee drop */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  opacity: (t1 * 0.35 + t2 * 0.55).toFixed(3),
                  background:
                    'radial-gradient(ellipse 68% 54% at 50% 54%, rgba(226, 174, 102, 0.16) 0%, transparent 74%)',
                }}
              />
            </div>
          </div>
        );
      }

      // =====================================================================
      // ITEM 16 — PERMANECER EM SILÊNCIO:
      // Dedicated 7-fragment sequential contemplative montage (escada -> contencao -> nome
      // -> marca -> ausencia -> possibilidade -> luz) using localized radial dissolves so each
      // fragment is clearly seen before yielding — NEVER a simultaneous 6-painting collage!
      // =====================================================================
      case 'silencio':
      default: {
        const seq = resolveSilenceMirrorSequence(moment);
        const montage = evaluateSilenceMontageTimeline(p);
        return (
          <div
            data-testid="ruptura1-mirror-manifestation"
            data-manifest-id="silencio"
            data-mirror-moment={moment}
            data-mirror-progress={p.toFixed(3)}
            data-mirror-stage={activeMomentStage}
            data-silence-stage={seq.stageName}
            data-silence-fragment={montage.activeFragmentId}
            data-silence-visible-count={montage.simultaneousVisibleCount}
            data-relational-composition={spec.compositionId}
            data-decomposed-layers="true"
            data-pictorial-silence="true"
            className="relative h-full w-full overflow-hidden bg-[#060504]"
          >
            {/* Deep velvet quiet base warming gently as the 7 fragments yield to calm light */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(ellipse 76% 70% at 50% 48%, rgba(226, 178, 102, ${(0.08 + p * 0.18).toFixed(3)}) 0%, rgba(18, 13, 9, 0.62) 56%, rgba(5, 4, 3, 0.95) 100%)`,
              }}
            />

            {/* 7 sequential fragments with localized circular-aperture dissolves (at most 2 softly crossing at handoff) */}
            {SILENCE_MONTAGE_FRAGMENTS.map((frag) => {
              const frame = montage.fragments[frag.id];
              if (!frame || frame.opacity <= 0.005) return null;
              const innerStop = Math.max(12, frame.aperturePct * 0.56);
              const outerStop = Math.min(100, frame.aperturePct);
              const mask = `radial-gradient(circle at ${frag.focusX}% ${frag.focusY}%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.88) ${innerStop.toFixed(1)}%, rgba(0,0,0,0) ${outerStop.toFixed(1)}%)`;

              return (
                <img
                  key={frag.id}
                  src={SILENCE_FRAGMENT_IMAGES[frag.id]}
                  alt={frag.id === montage.activeFragmentId ? frag.label : ''}
                  aria-hidden={frag.id !== montage.activeFragmentId}
                  draggable={false}
                  data-silence-layer={frag.id}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                  style={{
                    opacity: (frame.opacity * (frag.id === 'luz' ? 0.92 : 0.86)).toFixed(3),
                    transform: `scale(${frame.scale.toFixed(4)})`,
                    WebkitMaskImage: mask,
                    maskImage: mask,
                    filter:
                      frag.id === 'luz'
                        ? `brightness(${sealed ? 0.95 : 0.88}) sepia(0.16)`
                        : 'brightness(0.84) contrast(1.06) sepia(0.14)',
                  }}
                />
              );
            })}

            {/* Subtle stillness breathing ring only at the very opening spark before yielding to the 7 fragments */}
            {p < 0.25 && (
              <svg
                viewBox="0 0 120 160"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full"
                style={{ opacity: ((1 - p / 0.25) * 0.52).toFixed(3) }}
              >
                <circle cx="60" cy="74" r="2.2" fill="rgba(248, 214, 146, 0.85)" />
                <ellipse cx="60" cy="78" rx="22" ry="34" fill="none" stroke="rgba(222, 196, 152, 0.28)" strokeWidth="0.8" />
              </svg>
            )}
          </div>
        );
      }
    }
  };

  return (
    <div
      data-transition-ms={paused ? 0 : Math.max(0, transitionMs)}
      data-mirror-progress={p.toFixed(3)}
      data-mirror-glass-integrated="true"
      className="relative h-full w-full overflow-hidden"
    >
      {/* Underlying pictorial memory composition */}
      <div className="h-full w-full">{renderScene()}</div>

      {/* Authentic antique mirror glass integration layer: depth, residual darkness, discreet oblique glass reflections, and localized candle catchlight */}
      <div
        aria-hidden="true"
        data-testid="ruptura1-mirror-glass-optics"
        className="pointer-events-none absolute inset-0"
        style={{
          boxShadow: sealed
            ? 'inset 0 0 28px rgba(4, 3, 2, 0.86), inset 0 0 8px rgba(0, 0, 0, 0.92), inset 0 0 42px rgba(226, 178, 98, 0.12)'
            : 'inset 0 0 30px rgba(4, 3, 2, 0.90), inset 0 0 9px rgba(0, 0, 0, 0.94)',
        }}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(126deg, rgba(244, 228, 198, 0.09) 0%, rgba(244, 228, 198, 0.02) 22%, transparent 34%, rgba(232, 216, 188, 0.05) 52%, transparent 64%, rgba(10, 8, 7, 0.22) 100%)',
          }}
        />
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
