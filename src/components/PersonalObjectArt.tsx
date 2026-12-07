import React from 'react';
import { WaxSealColor } from '../game/types';

/**
 * Clean, surface-independent transparent SVG art for manipulable personal objects (§12).
 * Renders crisp object silhouettes without opaque rectangular cutout boxes so objects
 * integrate naturally over oak wood, stone thresholds, drawers, shelves, and parchment.
 * Preserves existing editorial illustrations (`ASSETS.cadernoPorao`, `ASSETS.envelopeLacreCera`,
 * `ASSETS.frascoPessoalRotulo`, `ASSETS.mascaraPapel`) for contemplative plates.
 */

const WAX_HEX: Record<WaxSealColor, { base: string; rim: string; highlight: string }> = {
  bordo: { base: '#7E2429', rim: '#4E1418', highlight: '#B54A4F' },
  ocre: { base: '#9A6D32', rim: '#61431C', highlight: '#C99B58' },
  cinza: { base: '#555A63', rim: '#33363C', highlight: '#858B96' },
};

export const NotebookPropArt: React.FC<{
  state?: 'closed' | 'ajar' | 'open';
  className?: string;
}> = ({ state = 'closed', className = 'w-14 h-14' }) => {
  if (state === 'open') {
    return (
      <svg viewBox="0 0 96 68" className={className} fill="none" aria-hidden="true">
        <ellipse cx="48" cy="60" rx="38" ry="5.5" fill="rgba(0,0,0,0.42)" />
        {/* Leather cover base */}
        <path d="M8 15 L48 18 L88 15 L85 57 L48 59 L11 57 Z" fill="#2A1C15" stroke="#5A3C29" strokeWidth="1.3" />
        {/* Left & right open cotton pages */}
        <path d="M12 13 C24 11, 38 12, 48 18 L48 54 C38 50, 24 50, 14 53 Z" fill="#EFE4CC" stroke="#B79E79" strokeWidth="1" />
        <path d="M84 13 C72 11, 58 12, 48 18 L48 54 C58 50, 72 50, 82 53 Z" fill="#F5ECD8" stroke="#B79E79" strokeWidth="1" />
        {/* Delicate ink lines */}
        <g stroke="#7A654B" strokeWidth="0.9" opacity="0.55" strokeLinecap="round">
          <line x1="19" y1="23" x2="40" y2="24" />
          <line x1="19" y1="30" x2="38" y2="31" />
          <line x1="19" y1="37" x2="34" y2="38" />
          <line x1="55" y1="24" x2="76" y2="23" />
          <line x1="55" y1="31" x2="73" y2="30" />
        </g>
        {/* Spine crease + burgundy bookmark ribbon */}
        <line x1="48" y1="18" x2="48" y2="55" stroke="#8C6E4B" strokeWidth="1.2" />
        <path d="M47 54 L44 65 L47.5 62.5 L51 65 L49 54 Z" fill="#7C262B" />
      </svg>
    );
  }
  if (state === 'ajar') {
    return (
      <svg viewBox="0 0 88 70" className={className} fill="none" aria-hidden="true">
        <ellipse cx="44" cy="61" rx="30" ry="5" fill="rgba(0,0,0,0.42)" />
        <rect x="20" y="12" width="48" height="46" rx="2" fill="#2A1C15" stroke="#6B472E" strokeWidth="1.4" />
        <path d="M23 14 L69 10 L65 55 L23 56 Z" fill="#EFE4CC" stroke="#B79E79" strokeWidth="1" />
        <path d="M20 12 L59 15 L56 58 L20 58 Z" fill="#352319" stroke="#8A613E" strokeWidth="1.2" />
        <circle cx="38" cy="34" r="5" stroke="#C89B5B" strokeWidth="1" opacity="0.7" />
        <path d="M44 57 L42 66 L45 64 L48 66 L46 57 Z" fill="#7C262B" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 80 72" className={className} fill="none" aria-hidden="true">
      <ellipse cx="40" cy="63" rx="25" ry="4.5" fill="rgba(0,0,0,0.42)" />
      <rect x="18" y="10" width="44" height="50" rx="2.5" fill="#2F1F16" stroke="#8A613E" strokeWidth="1.4" />
      <rect x="18" y="10" width="7" height="50" rx="1.5" fill="#21140E" />
      <rect x="59" y="13" width="4" height="44" rx="1" fill="#E8DAC0" opacity="0.85" />
      <circle cx="42" cy="33" r="6" stroke="#D8B579" strokeWidth="1.1" opacity="0.78" />
      <circle cx="42" cy="33" r="1.8" fill="#D8B579" opacity="0.78" />
      <path d="M40 59 L38 68 L41 65.5 L44 68 L42 59 Z" fill="#7C262B" />
    </svg>
  );
};

export const EnvelopePropArt: React.FC<{
  state?: 'open' | 'folded' | 'sealed' | 'broken_seal';
  waxColor?: WaxSealColor;
  className?: string;
}> = ({ state = 'sealed', waxColor = 'bordo', className = 'w-14 h-12' }) => {
  const wax = WAX_HEX[waxColor] ?? WAX_HEX.bordo;
  return (
    <svg viewBox="0 0 92 66" className={className} fill="none" aria-hidden="true">
      <ellipse cx="46" cy="59" rx="35" ry="4.5" fill="rgba(0,0,0,0.4)" />
      {/* Open inner sheet peek when open */}
      {state === 'open' && (
        <path d="M16 20 L46 6 L76 20 L76 53 L16 53 Z" fill="#E6D7BC" stroke="#AD9572" strokeWidth="1.1" />
      )}
      {state === 'open' && (
        <rect x="22" y="15" width="48" height="32" rx="1" fill="#F6EEDA" stroke="#C5B08F" strokeWidth="0.9" />
      )}
      {/* Envelope body */}
      <rect x="14" y="19" width="64" height="37" rx="1.5" fill="#EADCC1" stroke="#A68B64" strokeWidth="1.2" />
      {/* Fold crease lines */}
      <path d="M15 55 L38 37 M77 55 L54 37" stroke="#B79E7A" strokeWidth="1" opacity="0.7" />
      {/* Top flap */}
      {state !== 'open' && (
        <path
          d={state === 'folded' ? 'M15 20 L46 39 L77 20' : 'M15 20 L46 41 L77 20'}
          fill="#E0CEAE"
          stroke="#A68B64"
          strokeWidth="1.1"
        />
      )}
      {/* Intact wax seal */}
      {state === 'sealed' && (
        <g>
          <circle cx="46" cy="39" r="7.5" fill={wax.base} stroke={wax.rim} strokeWidth="1.2" />
          <circle cx="46" cy="39" r="4.6" stroke={wax.highlight} strokeWidth="0.8" opacity="0.75" />
          <circle cx="44" cy="37" r="1.4" fill={wax.highlight} opacity="0.55" />
        </g>
      )}
      {/* Broken wax seal halves */}
      {state === 'broken_seal' && (
        <g>
          <path d="M40 34 A6.5 6.5 0 0 0 43 45 L45 39 Z" fill={wax.base} stroke={wax.rim} strokeWidth="1" />
          <path d="M51 34 A6.5 6.5 0 0 1 49 45 L47 39 Z" fill={wax.base} stroke={wax.rim} strokeWidth="1" />
        </g>
      )}
    </svg>
  );
};

export const LabeledJarPropArt: React.FC<{
  label?: string;
  className?: string;
}> = ({ label = '...', className = 'w-12 h-14' }) => {
  const shortLabel = label.trim().slice(0, 10) || '—';
  return (
    <svg viewBox="0 0 64 78" className={className} fill="none" aria-hidden="true">
      <ellipse cx="32" cy="72" rx="19" ry="4" fill="rgba(0,0,0,0.44)" />
      {/* Cork stopper */}
      <path d="M23 9 L41 9 L39 18 L25 18 Z" fill="#9E7347" stroke="#5A3E24" strokeWidth="1.1" />
      {/* Glass neck & shoulder */}
      <path
        d="M24 18 L40 18 L41 24 C47 27, 50 32, 50 39 L50 63 C50 67, 46 70, 41 70 L23 70 C18 70, 14 67, 14 63 L14 39 C14 32, 17 27, 23 24 Z"
        fill="rgba(76, 52, 34, 0.72)"
        stroke="#C7A26F"
        strokeWidth="1.3"
      />
      {/* Glass specular highlight */}
      <path d="M19 35 L19 61" stroke="rgba(255,240,210,0.34)" strokeWidth="2.2" strokeLinecap="round" />
      {/* Hand-cut parchment label */}
      <rect x="17" y="39" width="30" height="17" rx="1" fill="#F0E4CC" stroke="#9B805A" strokeWidth="0.9" />
      <text
        x="32"
        y="50.5"
        textAnchor="middle"
        fill="#2C1D13"
        fontSize="7.5"
        fontFamily="serif"
        fontStyle="italic"
      >
        {shortLabel}
      </text>
    </svg>
  );
};

export const LoosePaperPropArt: React.FC<{
  foldLevel?: 0 | 1 | 2;
  torn?: boolean;
  className?: string;
}> = ({ foldLevel = 0, torn = false, className = 'w-12 h-14' }) => {
  if (foldLevel >= 2) {
    return (
      <svg viewBox="0 0 72 56" className={className} fill="none" aria-hidden="true">
        <ellipse cx="36" cy="50" rx="24" ry="4" fill="rgba(0,0,0,0.38)" />
        <rect x="15" y="14" width="42" height="32" rx="1" fill="#EFE4CC" stroke="#AE9571" strokeWidth="1.2" />
        <line x1="36" y1="14" x2="36" y2="46" stroke="#B79E79" strokeWidth="0.9" strokeDasharray="2 2" />
        <line x1="15" y1="30" x2="57" y2="30" stroke="#B79E79" strokeWidth="0.9" strokeDasharray="2 2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 68 76" className={className} fill="none" aria-hidden="true">
      <ellipse cx="34" cy="70" rx="22" ry="3.8" fill="rgba(0,0,0,0.38)" />
      <path
        d={
          torn
            ? 'M14 10 L54 10 L54 44 L48 48 L43 43 L37 49 L31 44 L24 49 L14 45 Z'
            : 'M14 10 L54 10 L54 66 L14 66 Z'
        }
        fill="#F2E8D2"
        stroke="#B39B76"
        strokeWidth="1.2"
      />
      {foldLevel === 1 && (
        <line x1="14" y1="38" x2="54" y2="38" stroke="#B39B76" strokeWidth="1" strokeDasharray="3 2" />
      )}
      <g stroke="#7A654B" strokeWidth="1" opacity="0.52" strokeLinecap="round">
        <line x1="21" y1="21" x2="47" y2="21" />
        <line x1="21" y1="28" x2="44" y2="28" />
        <line x1="21" y1="35" x2="39" y2="35" />
      </g>
    </svg>
  );
};
