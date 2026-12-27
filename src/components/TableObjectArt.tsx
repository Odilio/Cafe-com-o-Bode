import React from 'react';
import { ASSETS } from '../game/assets';
import { resolveSpoonBowlGeometry } from '../game/materialArtSpec';
import { TableObjectState } from '../game/types';

interface TableObjectArtProps {
  obj: TableObjectState;
  selected: boolean;
  lightLevel?: number;
  steamAmount: number;
  starryActive: boolean;
  inscriptionActive: boolean;
  clothStained?: boolean;
  clothTorn?: boolean;
  glareActive?: boolean;
  contrastCupMode?: boolean;
  hairlineCrack?: boolean;
  mirrorSmudged?: boolean;
  blackLidOn?: boolean;
}

export const TableObjectArt: React.FC<TableObjectArtProps> = ({
  obj,
  selected,
  lightLevel = 0.7,
  steamAmount,
  starryActive,
  inscriptionActive,
  clothStained = false,
  clothTorn = false,
  glareActive = false,
  contrastCupMode = false,
  hairlineCrack = false,
  mirrorSmudged = false,
  blackLidOn = false,
}) => {
  const glowRing = selected
    ? 'drop-shadow-[0_0_14px_rgba(218,165,86,0.72)]'
    : 'drop-shadow-[0_10px_16px_rgba(0,0,0,0.72)]';

  const lightBrightness = glareActive
    ? 1.18
    : 0.78 + Math.max(0, Math.min(1, lightLevel)) * 0.28;

  switch (obj.id) {
    case 'xicara': {
      const isEmpty = obj.fill < 0.08;
      return (
        <div
          className={`relative w-28 h-28 flex items-center justify-center ${glowRing}`}
          style={{
            transform: `rotate(${obj.angle}deg)`,
            transition: 'transform 180ms ease-out',
            filter: contrastCupMode
              ? `brightness(${Math.min(1.16, lightBrightness + 0.1)}) contrast(1.08)`
              : `brightness(${lightBrightness})`,
          }}
        >
          <img
            src={ASSETS.xicara}
            alt={isEmpty ? 'Primeira xícara vazia sobre o pires' : 'Xícara de cerâmica com café quente'}
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-contain pointer-events-none select-none"
          />

          {/* Visual cues over teacup: empty state, 006 contrast/crack, 007 black lid, starry surface */}
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            {isEmpty && (
              <ellipse cx="47" cy="31" rx="20" ry="8" fill="#d8cbb4" opacity="0.58" />
            )}

            {contrastCupMode && (
              <ellipse
                cx="47"
                cy="31"
                rx="22"
                ry="9"
                fill="#0b0908"
                stroke="#f4efe5"
                strokeWidth="1.8"
                opacity="0.92"
              />
            )}

            {hairlineCrack && (
              <g data-testid="xicara-hairline-crack">
                {/* Small ceramic rim chip */}
                <path
                  d="M62 32 L67 35 L64 38 L59 35 Z"
                  fill="#24150c"
                  stroke="#e3cfa8"
                  strokeWidth="0.9"
                  opacity="0.92"
                />
                {/* Fine hairline fissure descending the ceramic body */}
                <path
                  d="M61 36 L64 46 L59 56 L63 66"
                  stroke="#24150c"
                  strokeWidth="1.5"
                  fill="none"
                  opacity="0.94"
                  strokeLinecap="round"
                />
                <path
                  d="M61.8 36.5 L64.8 46.2 L59.8 56.2 L63.6 66"
                  stroke="#e7d4b3"
                  strokeWidth="0.6"
                  fill="none"
                  opacity="0.6"
                  strokeLinecap="round"
                />
              </g>
            )}

            {starryActive && obj.fill > 0.3 && !blackLidOn && (
              <g>
                <defs>
                  <radialGradient id="starCupGrad" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#14233c" stopOpacity="0.82" />
                    <stop offset="75%" stopColor="#0b1322" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="#090d16" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <ellipse cx="47" cy="31" rx="22" ry="9" fill="url(#starCupGrad)" />
                <circle cx="38" cy="30" r="1.3" fill="#f6e7bd" />
                <circle cx="45" cy="27" r="1.7" fill="#fff6da" />
                <circle cx="53" cy="32" r="1.2" fill="#d9e7ff" />
                <circle cx="58" cy="28" r="1.0" fill="#f6e7bd" />
                <circle cx="42" cy="34" r="0.9" fill="#cfe2ff" />
                <path
                  d="M38 30 L45 27 L53 32 L58 28"
                  stroke="#f0d9a1"
                  strokeWidth="0.45"
                  opacity="0.55"
                  fill="none"
                />
              </g>
            )}

            {/* Scene 007: Black ceramic lid resting on top of cup */}
            {blackLidOn && (
              <g>
                <ellipse cx="47" cy="30" rx="26" ry="11" fill="#141315" stroke="#3c3a3e" strokeWidth="1.4" />
                <ellipse cx="47" cy="27" rx="19" ry="7" fill="#1e1c20" />
                <ellipse cx="47" cy="22" rx="5.5" ry="3.2" fill="#2b282e" stroke="#4f4a52" strokeWidth="1" />
              </g>
            )}
          </svg>
        </div>
      );
    }

    case 'bule': {
      const isEmpty = obj.fill < 0.08;
      return (
        <div
          className={`relative w-32 h-32 flex items-center justify-center ${glowRing}`}
          style={{
            opacity: isEmpty ? 0.78 : 1,
            filter: `brightness(${lightBrightness})`,
          }}
        >
          <img
            src={ASSETS.buleSprite}
            alt="Bule de cobre martelado"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-contain pointer-events-none select-none"
          />
          {!isEmpty && obj.heat > 0.5 && (
            <span
              aria-hidden="true"
              className="absolute bottom-3 w-12 h-2 rounded-full pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(235, 168, 86, 0.32), transparent 70%)',
              }}
            />
          )}
        </div>
      );
    }

    case 'vela':
      return (
        <div
          className={`relative w-28 h-28 flex items-center justify-center ${glowRing}`}
          style={{ filter: `brightness(${obj.active ? 1.06 : 0.76})` }}
        >
          {/* True unlit transparent sprite — flame only exists dynamically when obj.active === true */}
          <img
            src={ASSETS.velaSprite}
            alt={obj.active ? 'Vela acesa em castiçal de latão' : 'Vela apagada em castiçal de latão'}
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-contain pointer-events-none select-none"
          />
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="liveCandleFlameGlow" cx="50%" cy="55%" r="55%">
                <stop offset="0%" stopColor="#fff8d6" />
                <stop offset="48%" stopColor="#f2a944" />
                <stop offset="100%" stopColor="#c4511a" stopOpacity="0" />
              </radialGradient>
            </defs>
            {obj.active ? (
              <g className="animate-flame" style={{ transformOrigin: '50px 26px' }}>
                <circle cx="50" cy="19" r="24" fill="url(#liveCandleFlameGlow)" opacity="0.88" />
                <path d="M50 4 C56 15, 56 23, 50 28 C44 23, 44 15, 50 4 Z" fill="#f6b347" />
                <path d="M50 11 C53 18, 53 23, 50 27 C47 23, 47 18, 50 11 Z" fill="#fff8de" />
              </g>
            ) : (
              <path
                d="M50 24 C48 17, 53 12, 50 6"
                stroke="#b0a69a"
                strokeWidth="1.3"
                fill="none"
                opacity="0.48"
                strokeLinecap="round"
              />
            )}
          </svg>
        </div>
      );

    case 'espelho':
      return (
        <div
          className={`relative w-28 h-28 flex items-center justify-center ${glowRing}`}
          style={{
            transform: `rotate(${obj.angle - 90}deg)`,
            transition: 'transform 160ms ease-out',
            filter: `brightness(${lightBrightness})`,
          }}
        >
          <img
            src={ASSETS.espelhoSprite}
            alt="Espelho oval de latão envelhecido"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-contain pointer-events-none select-none"
          />

          {/* Live directional notch, steam fog, 006 smudge, & copper inscription */}
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <polygon points="50,97 44,88 56,88" fill="#d49b4b" opacity="0.9" />
            {mirrorSmudged && (
              <ellipse cx="52" cy="48" rx="14" ry="18" fill="#2a2420" opacity="0.46" />
            )}
            {steamAmount > 0.15 && (
              <ellipse
                cx="50"
                cy="48"
                rx="22"
                ry="26"
                fill="#dfd8ca"
                opacity={Math.min(0.5, steamAmount * 0.54)}
              />
            )}
            {inscriptionActive && (
              <g opacity="0.95">
                <circle cx="50" cy="45" r="9" stroke="#f2c16d" strokeWidth="1.3" fill="none" />
                <path d="M41 56 Q50 64 59 56" stroke="#f2c16d" strokeWidth="1.3" fill="none" />
                <path d="M50 33 L50 66" stroke="#f2c16d" strokeWidth="1.1" />
                <circle cx="50" cy="45" r="2.3" fill="#fff0c2" />
              </g>
            )}
          </svg>
        </div>
      );

    case 'pano':
      return (
        <div
          className={`relative w-32 h-28 flex items-center justify-center ${glowRing}`}
          style={{
            transform: `rotate(${obj.angle}deg) scale(${obj.active ? 1.16 : 1})`,
            transition: 'transform 180ms ease-out',
            filter: `brightness(${lightBrightness})`,
          }}
        >
          <img
            src={ASSETS.panoSprite}
            alt={obj.active ? 'Pano bordô estendido' : 'Pano bordô dobrado'}
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-contain pointer-events-none select-none"
          />
          {(clothStained || clothTorn) && (
            <svg
              viewBox="0 0 120 100"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              {clothStained && (
                <ellipse cx="68" cy="52" rx="18" ry="12" fill="#120608" opacity="0.56" />
              )}
              {clothTorn && (
                <path
                  d="M84 30 L76 42 L83 49 L74 60"
                  stroke="#e3d2b4"
                  strokeWidth="1.3"
                  strokeDasharray="2 2"
                  fill="none"
                  opacity="0.72"
                />
              )}
            </svg>
          )}
        </div>
      );

    case 'colher': {
      const bowlGeo = resolveSpoonBowlGeometry({
        boxLeft: 0,
        boxTop: 0,
        boxWidth: 128,
        boxHeight: 96,
        fit: 'contain',
        flipX: false,
      });
      return (
        <div
          className={`relative w-32 h-24 flex items-center justify-center ${glowRing}`}
          style={{
            transform: `rotate(${obj.angle}deg)`,
            transition: 'transform 160ms ease-out',
            filter: `brightness(${lightBrightness})`,
          }}
        >
          <img
            src={ASSETS.colherSprite}
            alt="Colher ornamentada de prata antiga"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-contain pointer-events-none select-none"
          />
          {glareActive && (
            <div
              data-testid="table-object-spoon-glint"
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                WebkitMaskImage: `url(${ASSETS.colherConchaMask})`,
                maskImage: `url(${ASSETS.colherConchaMask})`,
                WebkitMaskSize: 'contain',
                maskSize: 'contain',
                WebkitMaskPosition: 'center',
                maskPosition: 'center',
                WebkitMaskRepeat: 'no-repeat',
                maskRepeat: 'no-repeat',
              }}
            >
              <span
                className="absolute rounded-full pointer-events-none"
                style={{
                  left: `${bowlGeo.bowlCenterLocal.x}px`,
                  top: `${bowlGeo.bowlCenterLocal.y}px`,
                  width: `${Math.round(bowlGeo.bowlRectInBox.width * 1.08)}px`,
                  height: `${Math.round(bowlGeo.bowlRectInBox.height * 1.08)}px`,
                  transform: 'translate(-50%, -50%)',
                  background:
                    'radial-gradient(ellipse at 44% 46%, rgba(255, 255, 255, 0.86) 0%, rgba(226, 238, 255, 0.34) 58%, transparent 100%)',
                }}
              />
            </div>
          )}
        </div>
      );
    }

    case 'papel':
      return (
        <div
          className={`relative w-28 h-24 flex items-center justify-center ${glowRing}`}
          style={{
            transform: `rotate(${obj.angle}deg)`,
            filter: `brightness(${lightBrightness})`,
          }}
        >
          <svg viewBox="0 0 120 96" className="w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id="parchmentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#cab792" />
                <stop offset="55%" stopColor="#a7906c" />
                <stop offset="100%" stopColor="#776143" />
              </linearGradient>
              <radialGradient id="parchmentEdgeShadow" cx="50%" cy="50%" r="60%">
                <stop offset="55%" stopColor="#2c1d10" stopOpacity="0" />
                <stop offset="100%" stopColor="#2c1d10" stopOpacity="0.42" />
              </radialGradient>
            </defs>
            <path
              d="M12 14 L106 10 L110 82 L16 86 Z"
              fill="url(#parchmentGrad)"
              stroke="#45331e"
              strokeWidth="1.4"
            />
            <path d="M12 14 L106 10 L110 82 L16 86 Z" fill="url(#parchmentEdgeShadow)" />
            <path d="M14 48 L108 44" stroke="#5b462b" strokeWidth="0.7" opacity="0.35" />

            {obj.inscribedId ? (
              <g stroke="#2c1c10" strokeWidth="1.4" fill="none" opacity="0.9">
                <path d="M32 70 C48 58, 66 44, 88 26" strokeLinecap="round" />
                <path d="M48 58 C44 46, 50 38, 56 36 C55 44, 54 52, 48 58 Z" fill="#4f3723" opacity="0.32" />
                <path d="M64 46 C74 44, 82 48, 86 54 C76 54, 68 52, 64 46 Z" fill="#4f3723" opacity="0.32" />
                <path d="M72 38 C70 28, 76 22, 82 20 C82 28, 78 34, 72 38 Z" fill="#4f3723" opacity="0.32" />
                <circle cx="88" cy="26" r="2.2" fill="#8c5a2b" stroke="none" />
              </g>
            ) : (
              <g stroke="#5c472d" strokeWidth="0.85" opacity="0.34">
                <line x1="26" y1="30" x2="74" y2="28" />
                <line x1="26" y1="40" x2="64" y2="38" />
                <line x1="26" y1="58" x2="54" y2="56" />
              </g>
            )}
          </svg>
        </div>
      );

    case 'planta': {
      const bloom = obj.maturation;
      return (
        <div
          className={`relative w-30 h-30 flex items-center justify-center ${glowRing}`}
          style={{ filter: `brightness(${lightBrightness})` }}
        >
          <img
            src={ASSETS.plantaSprite}
            alt="Vaso de barro com Espada-de-Cinza"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-contain pointer-events-none select-none"
          />
          {bloom > 0.2 && (
            <svg
              viewBox="0 0 110 120"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <g opacity={Math.min(1, bloom * 1.15)}>
                {[
                  { cx: 36, cy: 28, r: 6.5 },
                  { cx: 55, cy: 19, r: 7.5 },
                  { cx: 74, cy: 27, r: 6.5 },
                  { cx: 47, cy: 38, r: 5 },
                  { cx: 64, cy: 36, r: 5 },
                ].map((b, i) => (
                  <g key={i}>
                    <circle cx={b.cx} cy={b.cy} r={b.r * 1.8} fill="#e8b860" opacity="0.26" />
                    <circle cx={b.cx} cy={b.cy} r={b.r * 0.75} fill="#f6ebd0" />
                    <circle cx={b.cx} cy={b.cy} r={b.r * 0.34} fill="#d4953b" />
                  </g>
                ))}
              </g>
            </svg>
          )}
        </div>
      );
    }
  }
};
