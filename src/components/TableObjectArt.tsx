import React from 'react';
import { ASSETS } from '../game/assets';
import { TableObjectState } from '../game/types';

interface TableObjectArtProps {
  obj: TableObjectState;
  selected: boolean;
  steamAmount: number;
  starryActive: boolean;
  inscriptionActive: boolean;
}

export const TableObjectArt: React.FC<TableObjectArtProps> = ({
  obj,
  selected,
  steamAmount,
  starryActive,
  inscriptionActive,
}) => {
  const glowRing = selected
    ? 'drop-shadow-[0_0_12px_rgba(218,165,86,0.68)]'
    : 'drop-shadow-[0_10px_16px_rgba(0,0,0,0.72)]';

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
          {/* Subtle starry sky reflection inside the coffee rim when O Céu na Xícara is active */}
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

    case 'bule':
      return (
        <svg viewBox="0 0 120 120" className={`w-30 h-30 ${glowRing}`} aria-hidden="true">
          <defs>
            <radialGradient id="copperBody" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#e29a5e" />
              <stop offset="38%" stopColor="#9c5228" />
              <stop offset="80%" stopColor="#46200f" />
              <stop offset="100%" stopColor="#1e0d06" />
            </radialGradient>
            <linearGradient id="copperSpout" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#d88d54" />
              <stop offset="100%" stopColor="#3e1b0d" />
            </linearGradient>
          </defs>
          {/* Curved gooseneck spout */}
          <path
            d="M84 68 C100 66, 108 46, 114 34 C110 34, 103 42, 95 54 C90 60, 84 60, 80 60 Z"
            fill="url(#copperSpout)"
            stroke="#1f0d06"
            strokeWidth="0.9"
          />
          {/* Dark iron handle */}
          <path
            d="M32 48 C14 48, 12 78, 30 82"
            fill="none"
            stroke="#24130c"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M32 48 C15 48, 14 78, 30 82"
            fill="none"
            stroke="#8a532e"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.6"
          />
          {/* Kettle body */}
          <ellipse cx="58" cy="70" rx="32" ry="27" fill="url(#copperBody)" stroke="#1f0d06" strokeWidth="1" />
          {/* Lid rim & finial */}
          <ellipse cx="58" cy="46" rx="18" ry="8" fill="#7c3c1c" stroke="#241007" strokeWidth="0.9" />
          <ellipse cx="58" cy="44" rx="13" ry="5" fill="#bc703e" opacity="0.85" />
          <circle cx="58" cy="36" r="5" fill="#cf854c" stroke="#241007" strokeWidth="0.9" />
          {/* Warm specular highlight */}
          <path d="M40 60 C43 51, 52 49, 57 50" stroke="#f8d2a6" strokeWidth="2.6" strokeLinecap="round" opacity="0.45" fill="none" />
          <ellipse cx="70" cy="78" rx="9" ry="5" fill="#f3b268" opacity="0.14" />
        </svg>
      );

    case 'vela':
      return (
        <svg viewBox="0 0 100 110" className={`w-26 h-28 ${glowRing}`} aria-hidden="true">
          <defs>
            <radialGradient id="brassDish" cx="42%" cy="38%" r="62%">
              <stop offset="0%" stopColor="#d49f52" />
              <stop offset="58%" stopColor="#6c4920" />
              <stop offset="100%" stopColor="#221407" />
            </radialGradient>
            <linearGradient id="waxBody" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#9c8460" />
              <stop offset="42%" stopColor="#e5d3af" />
              <stop offset="100%" stopColor="#725c3f" />
            </linearGradient>
            <radialGradient id="flameGlow" cx="50%" cy="60%" r="55%">
              <stop offset="0%" stopColor="#fff8d6" />
              <stop offset="50%" stopColor="#f2a944" />
              <stop offset="100%" stopColor="#c4511a" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* Brass saucer holder */}
          <ellipse cx="50" cy="84" rx="34" ry="14" fill="url(#brassDish)" stroke="#1e1106" strokeWidth="1" />
          <ellipse cx="50" cy="82" rx="22" ry="8" fill="#3a2510" opacity="0.72" />
          {/* Melted candle cylinder */}
          <path
            d="M36 42 L36 80 C36 85, 64 85, 64 80 L64 44 C59 46, 56 54, 53 45 C49 41, 44 50, 41 44 Z"
            fill="url(#waxBody)"
            stroke="#4c3a25"
            strokeWidth="0.8"
          />
          <ellipse cx="50" cy="43" rx="14" ry="5" fill="#d8c5a0" />
          {/* Wick */}
          <line x1="50" y1="43" x2="50" y2="34" stroke="#241911" strokeWidth="2" strokeLinecap="round" />
          {/* Flame when lit */}
          {obj.active ? (
            <g className="animate-flame" style={{ transformOrigin: '50px 34px' }}>
              <circle cx="50" cy="24" r="23" fill="url(#flameGlow)" opacity="0.82" />
              <path
                d="M50 8 C56 19, 57 28, 50 35 C43 28, 44 19, 50 8 Z"
                fill="#f6b347"
              />
              <path
                d="M50 17 C53 23, 53 29, 50 34 C47 29, 47 23, 50 17 Z"
                fill="#fff6d4"
              />
            </g>
          ) : (
            <path
              d="M50 33 C48 26, 53 22, 50 15"
              stroke="#9e958a"
              strokeWidth="1.3"
              fill="none"
              opacity="0.45"
              strokeLinecap="round"
            />
          )}
        </svg>
      );

    case 'espelho':
      return (
        <div
          className={`relative w-26 h-30 flex items-center justify-center ${glowRing}`}
          style={{ transform: `rotate(${obj.angle - 90}deg)` }}
        >
          <svg viewBox="0 0 100 120" className="w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id="mirrorBrass" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#d4a253" />
                <stop offset="50%" stopColor="#7c5725" />
                <stop offset="100%" stopColor="#2c1b0a" />
              </linearGradient>
              <linearGradient id="mirrorGlass" x1="15%" y1="10%" x2="85%" y2="90%">
                <stop offset="0%" stopColor="#4c5c6b" />
                <stop offset="45%" stopColor="#24313d" />
                <stop offset="100%" stopColor="#121821" />
              </linearGradient>
            </defs>
            {/* Direction notch showing the reflective front */}
            <polygon points="50,113 44,104 56,104" fill="#d49b4b" opacity="0.82" />
            {/* Handle */}
            <rect x="44" y="6" width="12" height="24" rx="5" fill="url(#mirrorBrass)" stroke="#1e1106" strokeWidth="1" />
            {/* Ornate frame */}
            <ellipse cx="50" cy="64" rx="34" ry="38" fill="url(#mirrorBrass)" stroke="#1e1106" strokeWidth="1.1" />
            {/* Glass surface */}
            <ellipse cx="50" cy="64" rx="26" ry="30" fill="url(#mirrorGlass)" stroke="#c7974f" strokeWidth="0.9" />
            {/* Glass diagonal sheen */}
            <path d="M34 45 L58 39 L40 82 L29 74 Z" fill="#a8c3d9" opacity="0.16" />

            {/* Condensation fog when hot cup steam reaches mirror */}
            {steamAmount > 0.15 && (
              <ellipse
                cx="50"
                cy="64"
                rx="25"
                ry="29"
                fill="#d8d4c8"
                opacity={Math.min(0.42, steamAmount * 0.48)}
              />
            )}

            {/* Hidden Alchemical Inscription revealed by steam */}
            {inscriptionActive && (
              <g opacity="0.92">
                <circle cx="50" cy="57" r="9" stroke="#f0be6a" strokeWidth="1.2" fill="none" />
                <path d="M41 68 Q50 76 59 68" stroke="#f0be6a" strokeWidth="1.2" fill="none" />
                <path d="M50 45 L50 78" stroke="#f0be6a" strokeWidth="1" />
                <circle cx="50" cy="57" r="2.2" fill="#fce1a6" />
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
              <linearGradient id="burgundyCloth" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#7a2c35" />
                <stop offset="55%" stopColor="#4a1820" />
                <stop offset="100%" stopColor="#240b0f" />
              </linearGradient>
            </defs>
            <path
              d="M16 24 C34 16, 94 14, 114 26 C118 44, 115 68, 106 78 C78 82, 42 84, 18 74 C12 58, 12 36, 16 24 Z"
              fill="url(#burgundyCloth)"
              stroke="#1e080b"
              strokeWidth="1"
            />
            {/* Soft folds */}
            <path d="M26 32 C50 38, 80 34, 104 30" stroke="#9e434d" strokeWidth="1.2" opacity="0.45" fill="none" />
            <path d="M24 54 C54 49, 86 56, 108 52" stroke="#1e070a" strokeWidth="1.5" opacity="0.55" fill="none" />
            {/* Gold embroidered border */}
            <path
              d="M22 68 C52 72, 82 72, 102 68"
              stroke="#c9954c"
              strokeWidth="1.1"
              strokeDasharray="4 3"
              opacity="0.7"
              fill="none"
            />
          </svg>
        </div>
      );

    case 'colher':
      return (
        <div
          className={`relative w-30 h-16 flex items-center justify-center ${glowRing}`}
          style={{ transform: `rotate(${obj.angle}deg)` }}
        >
          <svg viewBox="0 0 130 56" className="w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id="agedSilver" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#dcd6c8" />
                <stop offset="45%" stopColor="#948c7e" />
                <stop offset="100%" stopColor="#433d35" />
              </linearGradient>
            </defs>
            {/* Ornate handle */}
            <path
              d="M12 28 C12 24, 18 22, 24 25 L82 26 L82 30 L24 31 C18 34, 12 32, 12 28 Z"
              fill="url(#agedSilver)"
              stroke="#1f1b17"
              strokeWidth="0.9"
            />
            {/* Spoon bowl */}
            <ellipse cx="99" cy="28" rx="22" ry="12" fill="url(#agedSilver)" stroke="#1f1b17" strokeWidth="0.9" />
            <ellipse cx="101" cy="28" rx="15" ry="7.5" fill="#595248" opacity="0.55" />
            <path d="M90 24 C97 21, 107 21, 113 25" stroke="#f5f0e6" strokeWidth="1.3" opacity="0.6" fill="none" />
          </svg>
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
                <stop offset="0%" stopColor="#dfd1b4" />
                <stop offset="65%" stopColor="#c4b08c" />
                <stop offset="100%" stopColor="#9c8662" />
              </linearGradient>
            </defs>
            <path
              d="M12 14 L106 10 L110 82 L16 86 Z"
              fill="url(#parchmentGrad)"
              stroke="#52412a"
              strokeWidth="1.5"
            />
            {/* Aged paper crease */}
            <path d="M14 48 L108 44" stroke="#7d6748" strokeWidth="0.7" opacity="0.35" />

            {/* If a manifestation has been traced onto the paper, show the delicate ink sketch */}
            {obj.inscribedId ? (
              <g stroke="#362417" strokeWidth="1.4" fill="none" opacity="0.88">
                <path d="M32 70 C48 58, 66 44, 88 26" strokeLinecap="round" />
                <path d="M48 58 C44 46, 50 38, 56 36 C55 44, 54 52, 48 58 Z" fill="#4f3723" opacity="0.28" />
                <path d="M64 46 C74 44, 82 48, 86 54 C76 54, 68 52, 64 46 Z" fill="#4f3723" opacity="0.28" />
                <path d="M72 38 C70 28, 76 22, 82 20 C82 28, 78 34, 72 38 Z" fill="#4f3723" opacity="0.28" />
                <circle cx="88" cy="26" r="2.2" fill="#8c5a2b" stroke="none" />
              </g>
            ) : (
              <g stroke="#7d6748" strokeWidth="0.9" opacity="0.32">
                <line x1="26" y1="30" x2="72" y2="28" />
                <line x1="26" y1="40" x2="62" y2="38" />
              </g>
            )}
          </svg>
        </div>
      );

    case 'planta': {
      const bloom = obj.maturation;
      const hydrated = obj.fill >= 0.45;
      return (
        <svg viewBox="0 0 110 120" className={`w-28 h-30 ${glowRing}`} aria-hidden="true">
          <defs>
            <linearGradient id="terracottaPot" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#6b3722" />
              <stop offset="45%" stopColor="#945032" />
              <stop offset="100%" stopColor="#422013" />
            </linearGradient>
          </defs>
          {/* Clay pot */}
          <path d="M32 72 L78 72 L70 106 L40 106 Z" fill="url(#terracottaPot)" stroke="#241109" strokeWidth="1.5" />
          <ellipse cx="55" cy="72" rx="24" ry="8" fill="#5e301d" stroke="#241109" strokeWidth="1.4" />
          {/* Soil (darkens when watered) */}
          <ellipse cx="55" cy="72" rx="19" ry="5.5" fill={hydrated ? '#23160e' : '#4a3525'} />

          {/* Twisted dry stems */}
          <path
            d="M55 72 C54 56, 46 44, 37 28"
            stroke="#594534"
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M55 72 C57 52, 66 42, 76 26"
            stroke="#594534"
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M55 60 C55 44, 56 32, 54 18"
            stroke="#634d39"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />

          {/* Dry leaves that turn olive-moss & sprout golden blossoms on Manifestação Floral */}
          <path
            d="M44 46 C34 44, 30 38, 32 34 C38 36, 42 40, 44 46 Z"
            fill={bloom > 0.35 ? '#5b7242' : '#6c5a44'}
          />
          <path
            d="M65 44 C75 40, 82 34, 80 29 C73 32, 68 37, 65 44 Z"
            fill={bloom > 0.35 ? '#5b7242' : '#6c5a44'}
          />

          {/* Luminous blossoms as maturation grows */}
          {bloom > 0.2 && (
            <g opacity={Math.min(1, bloom * 1.15)}>
              {[
                { cx: 37, cy: 27, r: 6.5 },
                { cx: 54, cy: 17, r: 7.5 },
                { cx: 76, cy: 25, r: 6.5 },
                { cx: 48, cy: 36, r: 5 },
                { cx: 64, cy: 34, r: 5 },
              ].map((b, i) => (
                <g key={i}>
                  <circle cx={b.cx} cy={b.cy} r={b.r * 1.75} fill="#e8b860" opacity="0.22" />
                  <circle cx={b.cx} cy={b.cy} r={b.r * 0.72} fill="#f4e6c4" />
                  <circle cx={b.cx} cy={b.cy} r={b.r * 0.32} fill="#d4953b" />
                </g>
              ))}
            </g>
          )}
        </svg>
      );
    }
  }
};
