import React from 'react';
import { ASSETS } from '../game/assets';
import { TableObjectState } from '../game/types';

interface TableObjectArtProps {
  obj: TableObjectState;
  selected: boolean;
  steamAmount: number;
  starryActive: boolean;
  inscriptionActive: boolean;
  clothStained?: boolean;
  glareActive?: boolean;
}

const SOFT_ROUND_MASK: React.CSSProperties = {
  maskImage: 'radial-gradient(ellipse 40% 40% at 50% 50%, black 46%, rgba(0,0,0,0.82) 60%, transparent 78%)',
  WebkitMaskImage:
    'radial-gradient(ellipse 40% 40% at 50% 50%, black 46%, rgba(0,0,0,0.82) 60%, transparent 78%)',
  filter: 'brightness(1.07) contrast(1.04)',
};

const SPOON_MASK: React.CSSProperties = {
  maskImage: 'radial-gradient(ellipse 45% 32% at 50% 50%, black 44%, rgba(0,0,0,0.8) 60%, transparent 82%)',
  WebkitMaskImage:
    'radial-gradient(ellipse 45% 32% at 50% 50%, black 44%, rgba(0,0,0,0.8) 60%, transparent 82%)',
  filter: 'brightness(1.08) contrast(1.05)',
};

export const TableObjectArt: React.FC<TableObjectArtProps> = ({
  obj,
  selected,
  steamAmount,
  starryActive,
  inscriptionActive,
  clothStained = false,
  glareActive = false,
}) => {
  const glowRing = selected
    ? 'drop-shadow-[0_0_14px_rgba(218,165,86,0.72)]'
    : 'drop-shadow-[0_10px_18px_rgba(0,0,0,0.76)]';

  switch (obj.id) {
    case 'xicara':
      return (
        <div
          className={`relative w-28 h-28 flex items-center justify-center ${glowRing}`}
          style={{
            transform: `rotate(${obj.angle}deg)`,
            transition: 'transform 180ms ease-out',
          }}
        >
          <img
            src={ASSETS.xicara}
            alt="Xícara rachada de cerâmica com pires"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-contain pointer-events-none select-none"
          />
          {starryActive && obj.fill > 0.3 && (
            <svg
              viewBox="0 0 100 100"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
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
            </svg>
          )}
        </div>
      );

    case 'bule': {
      const isEmpty = obj.fill < 0.08;
      return (
        <div
          className={`relative w-32 h-32 flex items-center justify-center ${glowRing}`}
          style={{ opacity: isEmpty ? 0.8 : 1 }}
        >
          <img
            src={ASSETS.bulePintado}
            alt="Bule de cobre martelado"
            referrerPolicy="no-referrer"
            draggable={false}
            style={SOFT_ROUND_MASK}
            className="w-full h-full object-cover rounded-full pointer-events-none select-none"
          />
          {!isEmpty && obj.heat > 0.5 && (
            <span
              aria-hidden="true"
              className="absolute bottom-3 w-12 h-2 rounded-full pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(235, 168, 86, 0.35), transparent 70%)',
              }}
            />
          )}
        </div>
      );
    }

    case 'vela':
      return (
        <div className={`relative w-28 h-28 flex items-center justify-center ${glowRing}`}>
          <img
            src={ASSETS.velaPintada}
            alt="Vela de cera em castiçal de latão"
            referrerPolicy="no-referrer"
            draggable={false}
            style={SOFT_ROUND_MASK}
            className="w-full h-full object-cover rounded-full pointer-events-none select-none"
          />
          {/* Live flame or quiet cooling wisp overlaid right above the wax wick */}
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="paintedFlameGlow" cx="50%" cy="55%" r="55%">
                <stop offset="0%" stopColor="#fff8d6" />
                <stop offset="48%" stopColor="#f2a944" />
                <stop offset="100%" stopColor="#c4511a" stopOpacity="0" />
              </radialGradient>
            </defs>
            {obj.active ? (
              <g className="animate-flame" style={{ transformOrigin: '50px 30px' }}>
                <circle cx="50" cy="22" r="24" fill="url(#paintedFlameGlow)" opacity="0.86" />
                <path d="M50 7 C56 18, 56 26, 50 32 C44 26, 44 18, 50 7 Z" fill="#f6b347" />
                <path d="M50 15 C53 21, 53 27, 50 31 C47 27, 47 21, 50 15 Z" fill="#fff7da" />
              </g>
            ) : (
              <path
                d="M50 30 C48 22, 53 17, 50 10"
                stroke="#b0a69a"
                strokeWidth="1.4"
                fill="none"
                opacity="0.52"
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
          }}
        >
          <div
            className="relative w-24 h-24 rounded-full overflow-hidden"
            style={{
              maskImage: 'radial-gradient(ellipse 46% 48% at 50% 48%, black 66%, transparent 98%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 46% 48% at 50% 48%, black 66%, transparent 98%)',
            }}
          >
            <img
              src={ASSETS.espelhoPintado}
              alt="Espelho oval de latão envelhecido"
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-cover object-[50%_36%] scale-125 pointer-events-none select-none"
            />
          </div>

          {/* Live directional notch, steam condensation fog & alchemical copper inscription */}
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <polygon points="50,97 44,88 56,88" fill="#d49b4b" opacity="0.88" />
            {steamAmount > 0.15 && (
              <ellipse
                cx="50"
                cy="48"
                rx="22"
                ry="26"
                fill="#dfd8ca"
                opacity={Math.min(0.48, steamAmount * 0.52)}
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
          className={`relative w-32 h-26 flex items-center justify-center ${glowRing}`}
          style={{
            transform: `rotate(${obj.angle}deg) scale(${obj.active ? 1.18 : 1})`,
            transition: 'transform 180ms ease-out',
          }}
        >
          <svg viewBox="0 0 130 96" className="w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id="burgundyCloth" x1="12%" y1="0%" x2="92%" y2="100%">
                <stop offset="0%" stopColor="#6f2830" />
                <stop offset="42%" stopColor="#4c1820" />
                <stop offset="82%" stopColor="#2c0d12" />
                <stop offset="100%" stopColor="#1b070a" />
              </linearGradient>
              <radialGradient id="clothWarmRim" cx="28%" cy="22%" r="65%">
                <stop offset="0%" stopColor="#b85b52" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#240b0f" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="clothStainGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#100608" stopOpacity="0.88" />
                <stop offset="65%" stopColor="#261015" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#261015" stopOpacity="0" />
              </radialGradient>
            </defs>
            <path
              d="M16 24 C34 16, 94 14, 114 26 C118 44, 115 68, 106 78 C78 82, 42 84, 18 74 C12 58, 12 36, 16 24 Z"
              fill="url(#burgundyCloth)"
              stroke="#1b070a"
              strokeWidth="1.2"
            />
            <path
              d="M16 24 C34 16, 94 14, 114 26 C118 44, 115 68, 106 78 C78 82, 42 84, 18 74 C12 58, 12 36, 16 24 Z"
              fill="url(#clothWarmRim)"
            />
            {/* Soft draped fabric folds & woven linen grain */}
            <path d="M22 33 C50 40, 82 34, 108 29" stroke="#9e434d" strokeWidth="1.3" opacity="0.4" fill="none" />
            <path d="M20 47 C52 43, 86 50, 111 45" stroke="#180508" strokeWidth="2.1" opacity="0.58" fill="none" />
            <path d="M24 58 C54 54, 86 60, 106 56" stroke="#85353e" strokeWidth="0.9" opacity="0.32" fill="none" />
            {/* Persistent dark vestige stain from filtering glare in Xícara 002 */}
            {clothStained && (
              <ellipse cx="74" cy="48" rx="22" ry="15" fill="url(#clothStainGrad)" />
            )}
            <path
              d="M22 69 C52 73, 82 73, 102 69"
              stroke="#c9954c"
              strokeWidth="1"
              strokeDasharray="3.5 3"
              opacity="0.62"
              fill="none"
            />
          </svg>
        </div>
      );

    case 'colher':
      return (
        <div
          className={`relative w-32 h-24 flex items-center justify-center ${glowRing}`}
          style={{
            transform: `rotate(${obj.angle}deg)`,
            transition: 'transform 160ms ease-out',
          }}
        >
          <img
            src={ASSETS.colherPintada}
            alt="Colher ornamentada de prata antiga"
            referrerPolicy="no-referrer"
            draggable={false}
            style={SPOON_MASK}
            className="w-full h-full object-cover pointer-events-none select-none"
          />
          {glareActive && (
            <span
              aria-hidden="true"
              className="absolute right-4 top-1/2 -translate-y-1/2 w-8 h-5 rounded-full pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(255, 255, 255, 0.72) 0%, rgba(226, 238, 255, 0.2) 60%, transparent 100%)',
              }}
            />
          )}
        </div>
      );

    case 'papel':
      return (
        <div
          className={`relative w-28 h-24 flex items-center justify-center ${glowRing}`}
          style={{ transform: `rotate(${obj.angle}deg)` }}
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
        <div className={`relative w-30 h-30 flex items-center justify-center ${glowRing}`}>
          <img
            src={ASSETS.plantaPintada}
            alt="Vaso de barro com Espada-de-Cinza"
            referrerPolicy="no-referrer"
            draggable={false}
            style={SOFT_ROUND_MASK}
            className="w-full h-full object-cover rounded-full pointer-events-none select-none"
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
