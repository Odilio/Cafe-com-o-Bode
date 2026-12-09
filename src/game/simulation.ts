import {
  BrewMethodId,
  CoffeeAromaId,
  CoffeeDrink,
  CoffeeGrainId,
  KettleLiquidContent,
  ManifestationId,
  ManifestationState,
  TableObjectId,
  TableObjectState,
  TableSimulationSnapshot,
} from './types';

export const TABLE_WIDTH = 1000;
export const TABLE_HEIGHT = 750;
export const TABLE_CENTER_X = 500;
export const TABLE_CENTER_Y = 415;
export const TABLE_RX = 365;
export const TABLE_RY = 250;

export const TABLE_OBJECT_IDS: TableObjectId[] = [
  'xicara',
  'bule',
  'vela',
  'espelho',
  'pano',
  'colher',
  'papel',
  'planta',
];

/** Flat objects can slide underneath or alongside vessels without solid collision blocking */
const FLAT_TABLE_OBJECTS = new Set<TableObjectId>(['papel', 'pano']);

export const MANIFESTATION_CATALOG: Record<
  ManifestationId,
  { title: string; family: string; hint: string; journalNote: string }
> = {
  segunda_sombra: {
    title: 'A Segunda Sombra da Colher',
    family: 'Sombras independentes',
    hint: 'A colher projeta duas sombras: uma obedece à vela; a outra desenha um ramo imóvel.',
    journalNote:
      'Mesmo quando a chama se move ou se apaga, a prata antiga conserva a sombra de um ramo que não está aqui.',
  },
  inscricao_vapor: {
    title: 'A Inscrição no Vapor',
    family: 'Reflexos independentes',
    hint: 'O vapor quente do café embaça o espelho e revela traços ocultos no vidro.',
    journalNote:
      'Sob o hálito quente da xícara, o espelho revelou uma inscrição em cobre: "O que a luz esconde, a segunda sombra lembra."',
  },
  ramo_no_papel: {
    title: 'O Ramo sobre o Papel',
    family: 'Correspondências',
    hint: 'O papel pousado sob a sombra independente da colher permite registrar o desenho do ramo.',
    journalNote:
      'Deslizei a folha de pergaminho sob a sombra impossível da colher e fixei o contorno do ramo no Caderno do Porão.',
  },
  sombra_florida: {
    title: 'A Sombra Florida',
    family: 'Sombras independentes',
    hint: 'Os galhos estão quase secos, mas a sombra da planta abre folhas e pétalas sobre a madeira.',
    journalNote:
      'A planta trazida pela jardineira parece adormecida na matéria, mas sua sombra guarda a lembrança de um jardim inteiro.',
  },
  manifestacao_floral: {
    title: 'Manifestação Floral',
    family: 'Metamorfoses',
    hint: 'Água, luz sustentada e a presença do ramo despertam pequenos brotos luminosos na planta seca.',
    journalNote:
      'Quando a água do bule, a luz guiada e a memória do ramo permaneceram juntas, pequenas flores douradas abriram-se no galho seco.',
  },
  ceu_na_xicara: {
    title: 'O Céu na Xícara',
    family: 'Reflexos independentes',
    hint: 'Na penumbra, perto do espelho, a superfície escura do café reflete um céu estrelado impossível.',
    journalNote:
      'Com a chama interrompida e o espelho voltado à xícara, o café escuro refletiu constelações que não existem atrás das nuvens de chuva.',
  },
  espelho_porao: {
    title: 'O Espelho do Porão',
    family: 'Passagens',
    hint: 'No limiar do porão, o vidro mostra outra configuração desta mesma cafeteria sob luz prateada.',
    journalNote:
      'O espelho na escadaria de pedra não reflete apenas esta sala: ele traz consigo um silêncio prateado que atravessa até a mesa.',
  },
};

export function createInitialTableObjects(): Record<TableObjectId, TableObjectState> {
  return {
    vela: {
      id: 'vela',
      name: 'Vela de Cera',
      subtitle: 'Fonte de luz e calor',
      material: 'wax',
      x: 265,
      y: 335,
      angle: 0,
      radius: 42,
      active: true,
      fill: 1,
      heat: 1,
      maturation: 0,
    },
    bule: {
      id: 'bule',
      name: 'Bule de Cobre',
      subtitle: 'Reservatório quente',
      material: 'copper',
      x: 245,
      y: 485,
      angle: 0,
      radius: 50,
      active: true,
      fill: 0.9,
      heat: 0.95,
      maturation: 0,
      kettleContent: { kind: 'narrative_bode' },
    },
    xicara: {
      id: 'xicara',
      name: 'Primeira Xícara',
      subtitle: 'Vazia, à espera do primeiro café',
      material: 'ceramic',
      x: 415,
      y: 455,
      angle: 0,
      radius: 50,
      active: false,
      fill: 0,
      heat: 0,
      maturation: 0,
    },
    colher: {
      id: 'colher',
      name: 'Colher de Prata',
      subtitle: 'Duas sombras',
      material: 'silver',
      x: 545,
      y: 425,
      angle: -24,
      radius: 40,
      active: false,
      fill: 0,
      heat: 0,
      maturation: 0,
    },
    papel: {
      id: 'papel',
      name: 'Folha de Pergaminho',
      subtitle: 'Registra formas e marcas',
      material: 'paper',
      x: 650,
      y: 500,
      angle: 8,
      radius: 46,
      active: false,
      fill: 0,
      heat: 0,
      maturation: 0,
      inscribedId: null,
    },
    espelho: {
      id: 'espelho',
      name: 'Espelho de Latão',
      subtitle: 'Redireciona luz e reflexos',
      material: 'brass_glass',
      x: 550,
      y: 265,
      angle: 135,
      radius: 46,
      active: false,
      fill: 0,
      heat: 0,
      maturation: 0,
    },
    pano: {
      id: 'pano',
      name: 'Pano Bordô',
      subtitle: 'Barreira de luz e vapor',
      material: 'cloth',
      x: 375,
      y: 255,
      angle: -12,
      radius: 48,
      active: false,
      fill: 0,
      heat: 0,
      maturation: 0,
    },
    planta: {
      id: 'planta',
      name: 'Espada-de-Cinza',
      subtitle: 'Planta seca de sombra viva',
      material: 'botanical',
      x: 725,
      y: 355,
      angle: 0,
      radius: 48,
      active: false,
      fill: 0.15,
      heat: 0,
      maturation: 0,
    },
  };
}

export function clampToTable(x: number, y: number): { x: number; y: number } {
  const dx = (x - TABLE_CENTER_X) / TABLE_RX;
  const dy = (y - TABLE_CENTER_Y) / TABLE_RY;
  const distSq = dx * dx + dy * dy;
  if (distSq <= 1) {
    return { x: Math.round(x), y: Math.round(y) };
  }
  const scale = 1 / Math.sqrt(distSq);
  return {
    x: Math.round(TABLE_CENTER_X + dx * scale * TABLE_RX),
    y: Math.round(TABLE_CENTER_Y + dy * scale * TABLE_RY),
  };
}

export function distanceBetween(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Resolves solid-vessel overlaps on the tabletop while allowing flat sheets
 * (papel, pano) to glide underneath/alongside objects naturally.
 */
export function resolveTableOverlap(
  objects: Record<TableObjectId, TableObjectState>,
  movedId: TableObjectId,
  rawX: number,
  rawY: number
): { x: number; y: number } {
  let pos = clampToTable(rawX, rawY);
  if (FLAT_TABLE_OBJECTS.has(movedId)) {
    return pos;
  }

  const moved = objects[movedId];
  const maxIterations = 8;

  for (let iter = 0; iter < maxIterations; iter++) {
    let pushed = false;
    for (const otherId of TABLE_OBJECT_IDS) {
      if (otherId === movedId || FLAT_TABLE_OBJECTS.has(otherId)) continue;
      const other = objects[otherId];
      const minDist = (moved.radius + other.radius) * 0.86;
      const dx = pos.x - other.x;
      const dy = pos.y - other.y;
      const dist = Math.hypot(dx, dy);

      if (dist < minDist) {
        const angle = dist > 0.5 ? Math.atan2(dy, dx) : (iter * 0.9 + 0.4);
        const pushDist = minDist - dist + 1.5;
        pos = clampToTable(pos.x + Math.cos(angle) * pushDist, pos.y + Math.sin(angle) * pushDist);
        pushed = true;
      }
    }
    if (!pushed) break;
  }

  return pos;
}

export function moveTableObject(
  objects: Record<TableObjectId, TableObjectState>,
  id: TableObjectId,
  rawX: number,
  rawY: number
): Record<TableObjectId, TableObjectState> {
  const pos = resolveTableOverlap(objects, id, rawX, rawY);
  const current = objects[id];
  if (current.x === pos.x && current.y === pos.y) return objects;
  return {
    ...objects,
    [id]: {
      ...current,
      x: pos.x,
      y: pos.y,
    },
  };
}

/**
 * Checks whether line segment AB passes within radius `r` of circle center `C`
 * (strictly between endpoints with small epsilon so an object doesn't occlude itself).
 */
export function segmentIntersectsCircle(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  r: number
): boolean {
  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq < 1e-6) return false;
  let t = ((cx - ax) * abx + (cy - ay) * aby) / abLenSq;
  if (t <= 0.05 || t >= 0.95) return false;
  t = Math.max(0, Math.min(1, t));
  const closestX = ax + t * abx;
  const closestY = ay + t * aby;
  const distSq = (cx - closestX) ** 2 + (cy - closestY) ** 2;
  return distSq <= r * r;
}

/**
 * Shortest distance from point P to segment AB, and projection parameter t in [0, 1].
 */
export function pointToSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { dist: number; t: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;
  if (abLenSq < 1e-6) {
    return { dist: Math.hypot(px - ax, py - ay), t: 0 };
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / abLenSq));
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  return { dist: Math.hypot(px - cx, py - cy), t };
}

export function normalizeAngle(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

/**
 * Evaluates all systemic physical & symbolic relationships on A Mesa Viva:
 * Incidência, Proximidade, Passagem (bloqueio pelo pano), Ressonância, Transformação e Manifestações.
 */
export function evaluateTableSimulation(
  objects: Record<TableObjectId, TableObjectState>,
  limiarResonance = 0
): TableSimulationSnapshot {
  const vela = objects.vela;
  const espelho = objects.espelho;
  const pano = objects.pano;
  const xicara = objects.xicara;
  const colher = objects.colher;
  const papel = objects.papel;
  const planta = objects.planta;

  const clothBlockRadius = pano.active ? 54 : 38;
  const directLight = {} as Record<TableObjectId, number>;
  const reflectedLight = {} as Record<TableObjectId, number>;
  const totalLight = {} as Record<TableObjectId, number>;
  const steamExposure = {} as Record<TableObjectId, number>;
  const blockedFromCandle = {} as Record<TableObjectId, boolean>;

  const candleLit = vela.active;
  const maxLightRange = 640;

  // 1. Direct candle incidence & cloth occlusion
  for (const id of TABLE_OBJECT_IDS) {
    const obj = objects[id];
    reflectedLight[id] = 0;

    if (!candleLit) {
      directLight[id] = 0;
      blockedFromCandle[id] = false;
      continue;
    }

    if (id === 'vela') {
      directLight[id] = 1;
      blockedFromCandle[id] = false;
      continue;
    }

    // If cloth is directly over the candle (very close), it dampens all rays
    const clothOverCandle = distanceBetween(pano, vela) < 55;
    const isBlocked =
      id !== 'pano' &&
      (clothOverCandle ||
        segmentIntersectsCircle(vela.x, vela.y, obj.x, obj.y, pano.x, pano.y, clothBlockRadius));

    blockedFromCandle[id] = isBlocked;

    if (isBlocked) {
      directLight[id] = 0;
    } else {
      const d = distanceBetween(vela, obj);
      directLight[id] = Math.max(0, Math.min(1, 1 - d / maxLightRange));
    }
  }

  // 2. Mirror reflection geometry (Condutor de luz)
  const candleToMirrorBlocked = blockedFromCandle.espelho;
  let mirrorLit = false;
  let reflectedBeam: TableSimulationSnapshot['reflectedBeam'] = null;

  if (candleLit && !candleToMirrorBlocked && directLight.espelho > 0.08) {
    const rad = (normalizeAngle(espelho.angle) * Math.PI) / 180;
    const nx = Math.cos(rad);
    const ny = Math.sin(rad);

    const toCandleX = vela.x - espelho.x;
    const toCandleY = vela.y - espelho.y;
    const toCandleLen = Math.hypot(toCandleX, toCandleY) || 1;
    const lx = toCandleX / toCandleLen;
    const ly = toCandleY / toCandleLen;

    const dotLN = lx * nx + ly * ny;
    if (dotLN > 0.12) {
      mirrorLit = true;
      // Reflect incident vector L across normal N: R = 2(L·N)N - L
      const rx = 2 * dotLN * nx - lx;
      const ry = 2 * dotLN * ny - ly;

      let beamLength = 470;
      let blockedByCloth = false;

      // Check if cloth blocks the reflected beam
      const endRawX = espelho.x + rx * beamLength;
      const endRawY = espelho.y + ry * beamLength;
      const clothProj = pointToSegmentDistance(
        pano.x,
        pano.y,
        espelho.x,
        espelho.y,
        endRawX,
        endRawY
      );
      if (clothProj.t > 0.06 && clothProj.dist < clothBlockRadius) {
        beamLength = Math.max(40, clothProj.t * beamLength - clothBlockRadius * 0.4);
        blockedByCloth = true;
      }

      const bx = espelho.x + rx * beamLength;
      const by = espelho.y + ry * beamLength;
      reflectedBeam = {
        x1: espelho.x,
        y1: espelho.y,
        x2: bx,
        y2: by,
        blockedByCloth,
      };

      // Evaluate reflected illumination on every other object
      for (const id of TABLE_OBJECT_IDS) {
        if (id === 'espelho' || id === 'vela') continue;
        const obj = objects[id];
        const proj = pointToSegmentDistance(obj.x, obj.y, espelho.x, espelho.y, bx, by);
        const beamHitRadius = obj.radius + 32;
        if (proj.t > 0.05 && proj.dist <= beamHitRadius) {
          const proximityFactor = 1 - proj.dist / beamHitRadius;
          const strength = Math.min(1, directLight.espelho * 1.15 * (0.45 + 0.55 * proximityFactor));
          reflectedLight[id] = Math.max(reflectedLight[id], strength);
        }
      }
    }
  }

  // 3. Steam / heat field from hot coffee in xicara (Proximidade & Passagem)
  const cupSteamPower = xicara.fill > 0.2 && xicara.heat > 0.35 ? xicara.fill * xicara.heat : 0;
  const steamRange = 210;

  for (const id of TABLE_OBJECT_IDS) {
    const obj = objects[id];
    totalLight[id] = Math.min(1, directLight[id] + reflectedLight[id] + limiarResonance * 0.12);

    if (id === 'xicara') {
      steamExposure[id] = cupSteamPower;
      continue;
    }

    if (cupSteamPower <= 0.05) {
      steamExposure[id] = 0;
      continue;
    }

    const d = distanceBetween(xicara, obj);
    if (d > steamRange) {
      steamExposure[id] = 0;
      continue;
    }

    const steamBlocked =
      id !== 'pano' &&
      segmentIntersectsCircle(xicara.x, xicara.y, obj.x, obj.y, pano.x, pano.y, clothBlockRadius * 0.85);
    if (steamBlocked) {
      steamExposure[id] = 0;
    } else {
      steamExposure[id] = Math.min(1, cupSteamPower * (1 - d / steamRange) * 1.35);
    }
  }

  // 4. Evaluate the 6 Table Manifestations + Cellar Mirror Resonance
  const spoonLight = totalLight.colher;
  const segundaSombraIntensity = candleLit ? Math.max(0.45, spoonLight) : 0.92;
  const segundaSombraActive = true;

  // Inscrição no Vapor: warm coffee steam reaching mirror
  const inscricaoIntensity = Math.min(1, steamExposure.espelho * 1.35);
  const inscricaoActive = inscricaoIntensity >= 0.35;

  // O Ramo no Papel: paper near spoon (catching its independent branch shadow)
  const distPaperSpoon = distanceBetween(papel, colher);
  const ramoPapelIntensity =
    distPaperSpoon < 165 ? Math.min(1, (1 - distPaperSpoon / 165) * 1.45) : 0;
  const ramoPapelActive = ramoPapelIntensity >= 0.35;

  // A Sombra Florida: light reaching dry plant casts blooming phantom shadow
  const plantLight = totalLight.planta;
  const sombraFloridaIntensity = plantLight;
  const sombraFloridaActive = plantLight >= 0.25;

  // Manifestação Floral: water in plant + light (direct or reflected) + resonance
  const spoonNearPlant = distanceBetween(colher, planta) < 195;
  const paperNearPlant = distanceBetween(papel, planta) < 195 && papel.inscribedId === 'ramo_no_papel';
  const hasBotanicalResonance = spoonNearPlant || paperNearPlant || limiarResonance > 0.45;
  const plantWatered = planta.fill >= 0.45;
  const floralConditionsMet = plantWatered && plantLight >= 0.28 && hasBotanicalResonance;
  const floralIntensity = Math.max(
    planta.maturation,
    floralConditionsMet ? Math.max(0.45, planta.maturation) : 0
  );
  const floralActive = planta.maturation >= 0.65 || floralConditionsMet;

  // O Céu na Xícara: filled cup near mirror when cup is in shadow / low direct light
  const distCupMirror = distanceBetween(xicara, espelho);
  const cupInPenumbra = directLight.xicara < 0.22;
  const ceuIntensity =
    xicara.fill >= 0.4 && distCupMirror < 210 && (cupInPenumbra || limiarResonance > 0.4)
      ? Math.min(1, (1 - distCupMirror / 210) * 1.5)
      : 0;
  const ceuActive = ceuIntensity >= 0.35;

  const espelhoPoraoActive = limiarResonance > 0.25;

  const buildManifestation = (
    id: ManifestationId,
    intensity: number,
    active: boolean
  ): ManifestationState => ({
    id,
    title: MANIFESTATION_CATALOG[id].title,
    family: MANIFESTATION_CATALOG[id].family,
    intensity: Math.max(0, Math.min(1, intensity)),
    active,
    hint: MANIFESTATION_CATALOG[id].hint,
  });

  const manifestations: Record<ManifestationId, ManifestationState> = {
    segunda_sombra: buildManifestation('segunda_sombra', segundaSombraIntensity, segundaSombraActive),
    inscricao_vapor: buildManifestation('inscricao_vapor', inscricaoIntensity, inscricaoActive),
    ramo_no_papel: buildManifestation('ramo_no_papel', ramoPapelIntensity, ramoPapelActive),
    sombra_florida: buildManifestation('sombra_florida', sombraFloridaIntensity, sombraFloridaActive),
    manifestacao_floral: buildManifestation('manifestacao_floral', floralIntensity, floralActive),
    ceu_na_xicara: buildManifestation('ceu_na_xicara', ceuIntensity, ceuActive),
    espelho_porao: buildManifestation('espelho_porao', limiarResonance, espelhoPoraoActive),
  };

  let registrableManifestation: ManifestationId | null = null;
  if (ramoPapelActive) {
    registrableManifestation = 'ramo_no_papel';
  } else if (inscricaoActive && distanceBetween(papel, espelho) < 220) {
    registrableManifestation = 'inscricao_vapor';
  } else if (floralActive && distanceBetween(papel, planta) < 210) {
    registrableManifestation = 'manifestacao_floral';
  } else if (sombraFloridaActive && distanceBetween(papel, planta) < 210) {
    registrableManifestation = 'sombra_florida';
  } else if (ceuActive && distanceBetween(papel, xicara) < 210) {
    registrableManifestation = 'ceu_na_xicara';
  } else if (inscricaoActive) {
    registrableManifestation = 'inscricao_vapor';
  } else if (ceuActive) {
    registrableManifestation = 'ceu_na_xicara';
  }

  return {
    directLight,
    reflectedLight,
    totalLight,
    steamExposure,
    mirrorLit,
    reflectedBeam,
    candleToMirrorBlocked,
    blockedFromCandle,
    manifestations,
    registrableManifestation,
  };
}

function stepTableSubstep(
  objects: Record<TableObjectId, TableObjectState>,
  dt: number,
  limiarResonance: number
): Record<TableObjectId, TableObjectState> {
  const snap = evaluateTableSimulation(objects, limiarResonance);
  const planta = objects.planta;
  const xicara = objects.xicara;
  const bule = objects.bule;
  const vela = objects.vela;

  let nextPlanta = planta;
  const spoonNearPlant = distanceBetween(objects.colher, planta) < 195;
  const paperNearPlant =
    distanceBetween(objects.papel, planta) < 195 && objects.papel.inscribedId === 'ramo_no_papel';
  const resonance = spoonNearPlant || paperNearPlant || limiarResonance > 0.45;

  if (planta.fill >= 0.45 && snap.totalLight.planta >= 0.28 && resonance) {
    const nextMat = Math.min(1, planta.maturation + dt * 0.24);
    if (nextMat !== planta.maturation) {
      nextPlanta = { ...planta, maturation: nextMat };
    }
  }

  // Consistent thermal integration for Xícara (ambient cooling + candle proximity warming)
  let nextXicara = xicara;
  if (xicara.fill > 0.05) {
    const nearCandle =
      vela.active && distanceBetween(xicara, vela) < 185 && !snap.blockedFromCandle.xicara;
    const rate = nearCandle ? 0.075 : -0.0055;
    const targetHeat = Math.max(0.24, Math.min(1, xicara.heat + dt * rate));
    if (Math.abs(targetHeat - xicara.heat) > 0.0002) {
      nextXicara = { ...xicara, heat: targetHeat };
    }
  }

  // Consistent thermal integration for Bule de Cobre (copper retains heat longer than ceramic)
  let nextBule = bule;
  if (bule.fill > 0.05) {
    const nearCandle =
      vela.active && distanceBetween(bule, vela) < 195 && !snap.blockedFromCandle.bule;
    const rate = nearCandle ? 0.06 : -0.0028;
    const targetHeat = Math.max(0.32, Math.min(1, bule.heat + dt * rate));
    if (Math.abs(targetHeat - bule.heat) > 0.0002) {
      nextBule = { ...bule, heat: targetHeat };
    }
  }

  if (nextPlanta === planta && nextXicara === xicara && nextBule === bule) {
    return objects;
  }

  return {
    ...objects,
    planta: nextPlanta,
    xicara: nextXicara,
    bule: nextBule,
  };
}

/**
 * Advances continuous state using fixed-size bounded substeps so larger tick intervals
 * (e.g., 0.5s UI ticks) do not silently lose simulated time.
 */
export function stepTableSimulation(
  objects: Record<TableObjectId, TableObjectState>,
  dtSeconds: number,
  limiarResonance = 0
): Record<TableObjectId, TableObjectState> {
  let remaining = Math.max(0, Math.min(dtSeconds, 2.0));
  if (remaining <= 0) return objects;

  const MAX_SUBSTEP = 0.2;
  let current = objects;
  while (remaining > 1e-6) {
    const step = Math.min(remaining, MAX_SUBSTEP);
    current = stepTableSubstep(current, step, limiarResonance);
    remaining -= step;
  }
  return current;
}

/**
 * Transfers finite warm liquid from Bule to Xícara or Planta (Verb: Transferir).
 * Conserves volume, mixes heat realistically, refuses empty kettle or full vessel,
 * and separates the kettle cleanly so objects never remain stacked on top of each other.
 */
export function pourFromBule(
  objects: Record<TableObjectId, TableObjectState>,
  targetId: 'xicara' | 'planta'
): { objects: Record<TableObjectId, TableObjectState>; poured: boolean; message: string } {
  const bule = objects.bule;
  const target = objects[targetId];

  if (bule.fill < 0.08) {
    return {
      objects,
      poured: false,
      message: 'O bule de cobre está vazio. Encha-o novamente com água quente na Bancada.',
    };
  }

  if (target.fill >= 0.96) {
    return {
      objects,
      poured: false,
      message:
        targetId === 'xicara'
          ? 'A xícara já está cheia até a borda.'
          : 'A terra da Espada-de-Cinza já está úmida.',
    };
  }

  const desiredTransfer = targetId === 'xicara' ? 0.38 : 0.45;
  const availableSpace = Math.max(0, 1 - target.fill);
  const transferAmount = Math.min(desiredTransfer, bule.fill, availableSpace);
  const nextBuleFill = Math.max(0, Number((bule.fill - transferAmount).toFixed(3)));

  // Separate bule slightly from target after pouring so vessels never remain stacked
  const separatedBulePos = resolveTableOverlap(objects, 'bule', bule.x, bule.y);

  if (targetId === 'xicara') {
    const newFill = Math.min(1, Number((target.fill + transferAmount).toFixed(3)));
    const blendedHeat =
      newFill > 0
        ? (target.fill * target.heat + transferAmount * bule.heat) / newFill
        : bule.heat;
    const nextXicara: TableObjectState = {
      ...target,
      fill: newFill,
      heat: Math.max(0.25, Math.min(1, Number(blendedHeat.toFixed(3)))),
      active: true,
    };
    const nextBule: TableObjectState = {
      ...bule,
      x: separatedBulePos.x,
      y: separatedBulePos.y,
      fill: nextBuleFill,
      active: nextBuleFill >= 0.08,
      kettleContent: nextBuleFill <= 0.001 ? null : bule.kettleContent,
    };
    return {
      objects: { ...objects, xicara: nextXicara, bule: nextBule },
      poured: true,
      message:
        nextBuleFill < 0.08
          ? 'O último fio escuro do bule preenche a xícara rachada. O cobre agora está leve e vazio.'
          : 'Um fio escuro e fumegante preenche a xícara rachada.',
    };
  }

  const nextPlanta: TableObjectState = {
    ...target,
    fill: Math.min(1, Number((target.fill + transferAmount).toFixed(3))),
    active: true,
  };
  const nextBule: TableObjectState = {
    ...bule,
    x: separatedBulePos.x,
    y: separatedBulePos.y,
    fill: nextBuleFill,
    active: nextBuleFill >= 0.08,
    kettleContent: nextBuleFill <= 0.001 ? null : bule.kettleContent,
  };
  return {
    objects: { ...objects, planta: nextPlanta, bule: nextBule },
    poured: true,
    message:
      nextBuleFill < 0.08
        ? 'A terra seca absorve as últimas gotas mornas do bule. Será preciso reabastecê-lo na Bancada.'
        : 'A terra seca absorve a água morna com um murmúrio quase inaudível.',
  };
}

export function refillBule(
  objects: Record<TableObjectId, TableObjectState>,
  heat = 0.98,
  content: KettleLiquidContent = { kind: 'water' }
): Record<TableObjectId, TableObjectState> {
  return {
    ...objects,
    bule: {
      ...objects.bule,
      fill: 1,
      heat: Math.max(0.5, Math.min(1, heat)),
      active: true,
      kettleContent: content,
    },
  };
}

export const COFFEE_GRAINS: Record<
  CoffeeGrainId,
  { label: string; note: string; colorHex: string; resonance: CoffeeDrink['resonanceTag'] }
> = {
  meia_noite: {
    label: 'Torra da Meia-Noite',
    note: 'Profundo, amargo sereno, cor de obsidiana quente.',
    colorHex: '#22130c',
    resonance: 'sombra',
  },
  cinza_antiga: {
    label: 'Grão de Cinza',
    note: 'Aveludado e mineral, evoca paredes de pedra após a chuva.',
    colorHex: '#331d12',
    resonance: 'vapor',
  },
  raiz_funda: {
    label: 'Infusão de Raiz',
    note: 'Terroso e dourado nas bordas, desperta memórias botânicas.',
    colorHex: '#422512',
    resonance: 'botanica',
  },
  orvalho_vidro: {
    label: 'Orvalho de Vidro',
    note: 'Translúcido e calmo, reflete o brilho distante das constelações.',
    colorHex: '#1b1d28',
    resonance: 'estrela',
  },
};

export const COFFEE_AROMAS: Record<CoffeeAromaId, { label: string; note: string }> = {
  cardamomo: { label: 'Cardamomo Moído', note: 'Calor especiado que abre o silêncio.' },
  laranja_queimada: { label: 'Casca de Laranja Queimada', note: 'Âmbar cítrico de lareira antiga.' },
  musgo_doce: { label: 'Musgo Doce', note: 'Umidade de jardim sob garoa noturna.' },
  cedro_fumaca: { label: 'Fumaça de Cedro', note: 'Madeira envelhecida e livros fechados.' },
};

export const BREW_METHODS: Record<BrewMethodId, { label: string; note: string; steamStrength: number }> = {
  sifao: {
    label: 'Sifão Alquímico',
    note: 'Extração límpida por chama e vidro, vapor denso e persistente.',
    steamStrength: 1.0,
  },
  prensa: {
    label: 'Prensa Francesa',
    note: 'Corpo espesso e escuro, conserva óleos e calor demorado.',
    steamStrength: 0.85,
  },
  bule_cobre: {
    label: 'Bule de Cobre',
    note: 'Hospitalidade simples, despejo direto e aroma imediato.',
    steamStrength: 0.92,
  },
};

export function createCoffeeDrink(params: {
  grain: CoffeeGrainId;
  aroma: CoffeeAromaId;
  method: BrewMethodId;
  customName?: string;
  prepMode?: 'artesanal' | 'rapido';
  grindFineness?: number; // 0..100
  pourRhythm?: number; // 0..100
  aromaInfusion?: boolean;
  origin?: CoffeeDrink['origin'];
}): CoffeeDrink {
  const g = COFFEE_GRAINS[params.grain];
  const a = COFFEE_AROMAS[params.aroma];
  const m = BREW_METHODS[params.method];
  const trimmed = (params.customName ?? '').trim();
  const defaultName = `${g.label.split(' ')[0]} com ${a.label.split(' ')[0]}`;

  const prepMode = params.prepMode ?? 'rapido';
  const grindFineness = Math.max(0, Math.min(100, Math.round(params.grindFineness ?? 62)));
  const pourRhythm = Math.max(0, Math.min(100, Math.round(params.pourRhythm ?? 65)));
  const aromaInfusion = params.aromaInfusion ?? true;

  // Artisanal parameters meaningfully shape steam, cup fill, initial heat, and sensory body
  const pourBonus = prepMode === 'artesanal' ? (pourRhythm - 50) * 0.0022 : 0;
  const grindHeatBonus = prepMode === 'artesanal' ? (grindFineness - 50) * 0.0016 : 0;
  const aromaSteamBonus = aromaInfusion ? 0.04 : -0.05;

  const steamStrength = Number(
    Math.max(0.45, Math.min(1, m.steamStrength + pourBonus + aromaSteamBonus)).toFixed(2)
  );
  const initialFill = Number(
    (prepMode === 'artesanal'
      ? Math.max(0.68, Math.min(0.96, 0.72 + (pourRhythm / 100) * 0.24))
      : 0.85
    ).toFixed(2)
  );
  const initialHeat = Number(
    (prepMode === 'artesanal'
      ? Math.max(0.74, Math.min(0.98, 0.82 + grindHeatBonus + (pourRhythm / 100) * 0.1))
      : 0.88
    ).toFixed(2)
  );

  const grindLabel =
    grindFineness >= 75
      ? 'moagem fina e densa'
      : grindFineness >= 40
        ? 'moagem média equilibrada'
        : 'moagem grossa e limpa';
  const pourLabel =
    pourRhythm >= 75
      ? 'despejo lento em espiral'
      : pourRhythm >= 40
        ? 'despejo sereno'
        : 'despejo breve';
  const aromaLabel = aromaInfusion ? `infusão de ${a.label.toLowerCase()}` : 'extrato puro sem aditivo';
  const bodyNote =
    prepMode === 'artesanal'
      ? `Preparo artesanal: ${grindLabel}, ${pourLabel}, ${aromaLabel}.`
      : `Preparo direto equilibrado com ${a.label.toLowerCase()}.`;

  return {
    id: `drink_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    name: trimmed.length > 0 ? trimmed : defaultName,
    grain: params.grain,
    aroma: params.aroma,
    method: params.method,
    colorHex: g.colorHex,
    steamStrength,
    resonanceTag: g.resonance,
    description: `${g.note} ${a.note} ${bodyNote}`,
    createdAt: Date.now(),
    prepMode,
    grindFineness,
    pourRhythm,
    aromaInfusion,
    initialFill,
    initialHeat,
    bodyNote,
    ...(params.origin ? { origin: params.origin } : {}),
  };
}
