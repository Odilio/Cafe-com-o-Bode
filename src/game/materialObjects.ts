import {
  ChairPlacementKind009,
  EpisodeId,
  PersonalVestigeArtifact,
  SpatialPosition2D,
  StorageLocationId,
  UltimoGoleEpisodeId,
  WorldState,
} from './types';
import {
  canOpenUltimoGoleForEpisode,
  createInitialPersonalNotebookState,
  STORAGE_LOCATION_LABELS,
} from './ultimoGole';

/**
 * Shared Material Object Grammar (§4, §5, §6).
 *
 * Every persistent object in Café com o Bode has ONE identity, ONE physical location,
 * coherent visual & material state, manipulation affordances, relations, and history.
 * Moving an object (e.g., Cup 007's sealed letter from `porta` to `gaveta`) updates
 * its visible presence across the entire café consistently.
 */

export type MaterialObjectVisualState =
  | 'closed'
  | 'ajar'
  | 'open'
  | 'folded'
  | 'sealed'
  | 'broken_seal'
  | 'labeled'
  | 'upright'
  | 'warm_cup'
  | 'arranged';

export type MaterialObjectCategory =
  | 'caderno'
  | 'carta'
  | 'papel'
  | 'frasco'
  | 'recipiente'
  | 'mobiliario'
  | 'bebida'
  | 'criacao';

export type MaterialAffordance =
  | 'examinar'
  | 'abrir'
  | 'mover_local'
  | 'escrever'
  | 'dobrar'
  | 'lacrar'
  | 'romper_lacre'
  | 'repreparar'
  | 'oferecer_bode';

export interface PersistentMaterialObject {
  id: string;
  sourceKind: 'vestige' | 'jar003' | 'letter007' | 'door010' | 'correspondence' | 'creative' | 'notebook';
  category: MaterialObjectCategory;
  episodeId?: EpisodeId;
  title: string;
  subtitle: string;
  location: StorageLocationId;
  locationLabel: string;
  /** Optional persisted normalized (0..1, 0..1) placement coordinates on the surface (§7) */
  spatialPos: SpatialPosition2D;
  visualState: MaterialObjectVisualState;
  materialStateLabel: string;
  sealed: boolean;
  sealBroken: boolean;
  canRelocate: boolean;
  allowedLocations: readonly StorageLocationId[];
  affordances: readonly MaterialAffordance[];
  relations: readonly string[];
  updatedAt: string;
}

function clampSpatialPos(pos?: SpatialPosition2D | null): SpatialPosition2D | undefined {
  if (!pos || typeof pos.x !== 'number' || typeof pos.y !== 'number') return undefined;
  if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return undefined;
  return {
    x: Number(Math.max(0.06, Math.min(0.94, pos.x)).toFixed(3)),
    y: Number(Math.max(0.08, Math.min(0.92, pos.y)).toFixed(3)),
  };
}

/**
 * Deterministic fallback coordinates so saves created prior to spatialPos remain coherent (§7).
 */
export function computeDefaultSpatialPos(objectId: string, indexHint: number): SpatialPosition2D {
  let hash = 0;
  for (let i = 0; i < objectId.length; i++) {
    hash = (hash * 31 + objectId.charCodeAt(i)) >>> 0;
  }
  const col = (indexHint + (hash % 4)) % 4;
  const row = Math.floor((indexHint % 8) / 4);
  const x = 0.16 + col * 0.22;
  const y = row === 0 ? 0.22 : 0.78;
  return { x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) };
}

export const RELOCATABLE_CAFE_LOCATIONS: readonly StorageLocationId[] = [
  'mesa',
  'mesa_lateral',
  'gaveta',
  'prateleira',
  'porta',
  'caderno',
] as const;

export const DRAWER_AND_SHELF_LOCATIONS: readonly StorageLocationId[] = [
  'gaveta',
  'prateleira',
  'mesa',
  'mesa_lateral',
  'porta',
  'caderno',
] as const;

function resolvePaperVisualState(paper?: {
  sealed?: boolean;
  sealBroken?: boolean;
  foldLevel?: number;
  inEnvelope?: boolean;
}): { visualState: MaterialObjectVisualState; label: string } {
  if (!paper) return { visualState: 'open', label: 'Folha aberta' };
  if (paper.sealed) return { visualState: 'sealed', label: 'Lacrada sob cera' };
  if (paper.sealBroken) return { visualState: 'broken_seal', label: 'Lacre rompido' };
  if (paper.inEnvelope) return { visualState: 'closed', label: 'No envelope sem lacre' };
  if ((paper.foldLevel ?? 0) > 0) return { visualState: 'folded', label: `Dobrada (${paper.foldLevel}x)` };
  return { visualState: 'open', label: 'Folha aberta' };
}

/**
 * Single authoritative predicate for Cup 007's sealed letter visibility at the Cellar Threshold (§6).
 * Renders at Limiar ONLY when the letter physically resides at `location === 'porta'`.
 */
export function isSealedLetter007VisibleAtLimiar(world: WorldState): boolean {
  const letter = world.personalNotebook?.sealedLetter007;
  if (!letter) return false;
  return letter.location === 'porta';
}

/**
 * Single authoritative predicate for Cup 010's silent witness paper at the low door (§6 & §10).
 */
export function isDoorPaper010VisibleAtDoor(world: WorldState): boolean {
  const paper = world.personalNotebook?.doorPaper010;
  if (!paper) return false;
  return paper.location === 'porta';
}

/**
 * Single authoritative read of Cup 009's adult chair placement in the café (§6).
 */
export function getPersistedChair009Position(world: WorldState): ChairPlacementKind009 {
  const vestige = world.personalNotebook?.vestiges?.find((v) => v.id === 'vestigio_lugar_009');
  return vestige?.chair009?.position ?? 'junto_mesa';
}

/**
 * Projects all persistent personal & café objects into a single coherent catalog (§5 & §6).
 * Guarantees one identity and one physical location per object across table, drawer, shelf, door, and notebook.
 */
export function buildPersistentMaterialCatalog(world: WorldState): PersistentMaterialObject[] {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const items: PersistentMaterialObject[] = [];
  const seenIds = new Set<string>();

  // 1. Personal Jar (Cup 003)
  if (nb.personalJar003) {
    const jar = nb.personalJar003;
    seenIds.add('vestigio_frasco_003');
    seenIds.add('vestigio_frasco_pessoal_003');
    seenIds.add(jar.id);
    items.push({
      id: 'vestigio_frasco_003',
      sourceKind: 'jar003',
      category: 'frasco',
      episodeId: '003',
      title: `Frasco “${jar.label}”`,
      subtitle: jar.note.trim() || 'Vidro âmbar com rótulo pessoal escrito à mão.',
      location: jar.location,
      locationLabel: STORAGE_LOCATION_LABELS[jar.location],
      spatialPos: clampSpatialPos(jar.spatialPos) ?? computeDefaultSpatialPos('vestigio_frasco_003', items.length),
      visualState: 'labeled',
      materialStateLabel: `Rotulado: ${jar.label}`,
      sealed: false,
      sealBroken: false,
      canRelocate: true,
      allowedLocations: ['prateleira', 'gaveta', 'mesa', 'mesa_lateral', 'caderno'],
      affordances: ['examinar', 'mover_local'],
      relations: ['prateleira_da_cafeteria', 'frasco_medo'],
      updatedAt: jar.updatedAt,
    });
  }

  // 2. Sealed Letter (Cup 007)
  if (nb.sealedLetter007) {
    const letter = nb.sealedLetter007;
    seenIds.add(letter.id);
    const vis = resolvePaperVisualState(letter.paper);
    const isSealed = Boolean(letter.paper?.sealed);
    const isBroken = Boolean(letter.paper?.sealBroken);
    items.push({
      id: letter.id,
      sourceKind: 'letter007',
      category: 'carta',
      episodeId: '007',
      title: letter.title,
      subtitle: isSealed
        ? 'Envelope lacrado em cera. Conteúdo permanece privado até você decidir romper o lacre.'
        : letter.summary,
      location: letter.location,
      locationLabel: STORAGE_LOCATION_LABELS[letter.location],
      spatialPos: clampSpatialPos(letter.spatialPos) ?? computeDefaultSpatialPos(letter.id, items.length),
      visualState: vis.visualState,
      materialStateLabel: vis.label,
      sealed: isSealed,
      sealBroken: isBroken,
      canRelocate: true,
      allowedLocations: ['porta', 'gaveta', 'prateleira', 'mesa_lateral', 'caderno', 'mesa'],
      affordances: isSealed
        ? ['examinar', 'mover_local', 'romper_lacre']
        : ['examinar', 'abrir', 'mover_local'],
      relations: ['limiar_porao', 'gaveta_pessoal'],
      updatedAt: letter.updatedAt,
    });
  }

  // 3. Silent Witness Paper (Cup 010)
  if (nb.doorPaper010) {
    const doc = nb.doorPaper010;
    seenIds.add(doc.id);
    const vis = resolvePaperVisualState(doc.paper);
    items.push({
      id: doc.id,
      sourceKind: 'door010',
      category: 'papel',
      episodeId: '010',
      title: doc.title,
      subtitle: 'Folha silenciosa conservada sem resposta automática.',
      location: doc.location,
      locationLabel: STORAGE_LOCATION_LABELS[doc.location],
      spatialPos: clampSpatialPos(doc.spatialPos) ?? computeDefaultSpatialPos(doc.id, items.length),
      visualState: vis.visualState,
      materialStateLabel: vis.label,
      sealed: Boolean(doc.paper?.sealed),
      sealBroken: Boolean(doc.paper?.sealBroken),
      canRelocate: true,
      allowedLocations: ['porta', 'gaveta', 'caderno', 'mesa_lateral', 'prateleira'],
      affordances: ['examinar', 'abrir', 'mover_local'],
      relations: ['porta_baixa_010', 'gaveta_pessoal'],
      updatedAt: doc.updatedAt,
    });
  }

  // 4. Other vestiges (002 mask, 004 folded paper, 005 Sim/Não cards, 006 fire vessel, 008 coffee, 009 chair)
  for (const v of nb.vestiges) {
    if (seenIds.has(v.id)) continue;
    seenIds.add(v.id);

    let category: MaterialObjectCategory = 'papel';
    let visualState: MaterialObjectVisualState = 'open';
    let materialStateLabel = v.summary;
    let canRelocate = true;
    let allowedLocations: readonly StorageLocationId[] = [
      'gaveta',
      'prateleira',
      'caderno',
      'mesa_lateral',
      'mesa',
    ];
    const affordances: MaterialAffordance[] = ['examinar'];

    if (v.kind === 'mascara_002' || v.kind === 'papel_dobrado_004' || v.kind === 'folha_livre') {
      const vis = resolvePaperVisualState(v.paper);
      category = 'papel';
      visualState = vis.visualState;
      materialStateLabel = vis.label;
      affordances.push('abrir', 'mover_local');
    } else if (v.kind === 'cartoes_005') {
      category = 'papel';
      visualState = 'arranged';
      materialStateLabel = 'Cartões “Sim” e “Não” compostos';
      affordances.push('mover_local');
    } else if (v.kind === 'fogo_006') {
      category = 'recipiente';
      visualState = 'upright';
      materialStateLabel = v.fire ? `Recipiente: ${v.fire.vessel.replace('_', ' ')}` : 'Fogo e recipiente';
      affordances.push('mover_local');
    } else if (v.kind === 'cafe_escolhido_008') {
      category = 'bebida';
      visualState = 'warm_cup';
      materialStateLabel = v.summary;
      affordances.push('repreparar', 'oferecer_bode', 'mover_local');
    } else if (v.kind === 'lugar_009') {
      category = 'mobiliario';
      visualState = 'arranged';
      canRelocate = false;
      allowedLocations = ['mesa'];
      const posMap: Record<ChairPlacementKind009, string> = {
        junto_mesa: 'Junto à mesa',
        inclinada_janela: 'Inclinada para a janela',
        afastada: 'Discreta ao lado',
      };
      materialStateLabel = `Cadeira adulta · ${posMap[v.chair009?.position ?? 'junto_mesa']}`;
    }

    items.push({
      id: v.id,
      sourceKind: 'vestige',
      category,
      episodeId: v.episodeId,
      title: v.title,
      subtitle: v.summary,
      location: v.location,
      locationLabel: STORAGE_LOCATION_LABELS[v.location],
      spatialPos: clampSpatialPos(v.spatialPos) ?? computeDefaultSpatialPos(v.id, items.length),
      visualState,
      materialStateLabel,
      sealed: Boolean(v.paper?.sealed),
      sealBroken: Boolean(v.paper?.sealBroken),
      canRelocate,
      allowedLocations,
      affordances,
      relations: v.episodeId ? [`xicara_${v.episodeId}`] : ['caderno_porao'],
      updatedAt: v.updatedAt,
    });
  }

  // 5. Additional unified correspondence letters (free letters + future authorial Bode letters)
  for (const letter of nb.correspondence ?? []) {
    if (seenIds.has(letter.id)) continue;
    seenIds.add(letter.id);
    const vis = resolvePaperVisualState({
      sealed: letter.sealed,
      sealBroken: letter.sealBroken,
      foldLevel: letter.paper.foldLevel,
      inEnvelope: letter.paper.inEnvelope,
    });
    items.push({
      id: letter.id,
      sourceKind: 'correspondence',
      category: 'carta',
      episodeId: letter.originEpisodeId,
      title: letter.title,
      subtitle:
        letter.author === 'bode'
          ? 'Carta deixada pelo Bode na cafeteria.'
          : letter.sealed
            ? 'Carta pessoal lacrada em cera.'
            : 'Carta pessoal conservada.',
      location: letter.location,
      locationLabel: STORAGE_LOCATION_LABELS[letter.location],
      spatialPos: clampSpatialPos(letter.spatialPos) ?? computeDefaultSpatialPos(letter.id, items.length),
      visualState: vis.visualState,
      materialStateLabel: vis.label,
      sealed: letter.sealed,
      sealBroken: letter.sealBroken,
      canRelocate: true,
      allowedLocations: ['gaveta', 'prateleira', 'porta', 'mesa_lateral', 'caderno', 'mesa'],
      affordances: letter.sealed
        ? ['examinar', 'mover_local', 'romper_lacre']
        : ['examinar', 'abrir', 'mover_local'],
      relations: [letter.author === 'bode' ? 'correspondencia_bode' : 'correspondencia_pessoal'],
      updatedAt: letter.updatedAt,
    });
  }

  // 6. Creative micro-pieces (§11)
  for (const piece of nb.creativePieces ?? []) {
    if (seenIds.has(piece.id)) continue;
    seenIds.add(piece.id);
    items.push({
      id: piece.id,
      sourceKind: 'creative',
      category: 'criacao',
      title: piece.title,
      subtitle: piece.summary,
      location: piece.location,
      locationLabel: STORAGE_LOCATION_LABELS[piece.location],
      spatialPos: clampSpatialPos(piece.spatialPos) ?? computeDefaultSpatialPos(piece.id, items.length),
      visualState: 'arranged',
      materialStateLabel: `Estudo livre · ${piece.kind.replace('_', ' ')}`,
      sealed: false,
      sealBroken: false,
      canRelocate: true,
      allowedLocations: ['gaveta', 'prateleira', 'caderno', 'mesa_lateral', 'mesa'],
      affordances: ['examinar', 'mover_local'],
      relations: ['oficina_livre'],
      updatedAt: piece.updatedAt,
    });
  }

  return items;
}

export function getPersistentObjectsAtLocation(
  world: WorldState,
  location: StorageLocationId
): PersistentMaterialObject[] {
  return buildPersistentMaterialCatalog(world).filter((item) => item.location === location);
}

/**
 * Relocates ANY persistent object atomically across all notebook references (`personalJar003`,
 * `sealedLetter007`, `doorPaper010`, `vestiges`, `correspondence`, `creativePieces`) (§5 & §6).
 * Guarantees one single persistent identity — changing location updates real presence everywhere.
 */
export function relocatePersistentObject(
  world: WorldState,
  objectId: string,
  newLocation: StorageLocationId,
  spatialPos?: SpatialPosition2D
): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const now = new Date().toISOString();
  const safeSpatialPos = clampSpatialPos(spatialPos);
  let changed = false;

  const samePos = (a?: SpatialPosition2D, b?: SpatialPosition2D): boolean => {
    if (!b) return true;
    if (!a) return false;
    return Math.abs(a.x - b.x) < 0.002 && Math.abs(a.y - b.y) < 0.002;
  };

  const isJarTarget =
    objectId === 'vestigio_frasco_003' ||
    objectId === 'vestigio_frasco_pessoal_003' ||
    (nb.personalJar003 !== null && objectId === nb.personalJar003.id);

  const updateVestige = (v: PersonalVestigeArtifact): PersonalVestigeArtifact => {
    const matches =
      v.id === objectId ||
      (isJarTarget && (v.id === 'vestigio_frasco_003' || v.id === 'vestigio_frasco_pessoal_003'));
    if (!matches) return v;
    if (v.location === newLocation && samePos(v.spatialPos, safeSpatialPos)) return v;
    changed = true;
    return {
      ...v,
      location: newLocation,
      spatialPos: safeSpatialPos ?? v.spatialPos,
      updatedAt: now,
    };
  };

  const nextVestiges = nb.vestiges.map(updateVestige);

  let nextJar = nb.personalJar003;
  if (nextJar && isJarTarget) {
    if (nextJar.location !== newLocation || !samePos(nextJar.spatialPos, safeSpatialPos)) {
      changed = true;
      nextJar = {
        ...nextJar,
        location: newLocation,
        spatialPos: safeSpatialPos ?? nextJar.spatialPos,
        updatedAt: now,
      };
    }
  }

  let nextLetter007 = nb.sealedLetter007;
  if (nextLetter007 && objectId === nextLetter007.id) {
    if (nextLetter007.location !== newLocation || !samePos(nextLetter007.spatialPos, safeSpatialPos)) {
      changed = true;
      nextLetter007 = {
        ...nextLetter007,
        location: newLocation,
        spatialPos: safeSpatialPos ?? nextLetter007.spatialPos,
        updatedAt: now,
      };
    }
  }

  let nextDoor010 = nb.doorPaper010;
  if (nextDoor010 && objectId === nextDoor010.id) {
    if (nextDoor010.location !== newLocation || !samePos(nextDoor010.spatialPos, safeSpatialPos)) {
      changed = true;
      nextDoor010 = {
        ...nextDoor010,
        location: newLocation,
        spatialPos: safeSpatialPos ?? nextDoor010.spatialPos,
        updatedAt: now,
      };
    }
  }

  const nextCorrespondence = (nb.correspondence ?? []).map((c) => {
    if (c.id !== objectId) return c;
    if (c.location === newLocation && samePos(c.spatialPos, safeSpatialPos)) return c;
    changed = true;
    return {
      ...c,
      location: newLocation,
      spatialPos: safeSpatialPos ?? c.spatialPos,
      delivered: newLocation === 'porta' ? true : c.delivered,
      updatedAt: now,
    };
  });

  const nextCreative = (nb.creativePieces ?? []).map((p) => {
    if (p.id !== objectId) return p;
    if (p.location === newLocation && samePos(p.spatialPos, safeSpatialPos)) return p;
    changed = true;
    return {
      ...p,
      location: newLocation,
      spatialPos: safeSpatialPos ?? p.spatialPos,
      updatedAt: now,
    };
  });

  if (!changed) return world;

  return {
    ...world,
    personalNotebook: {
      ...nb,
      vestiges: nextVestiges,
      personalJar003: nextJar,
      sealedLetter007: nextLetter007,
      doorPaper010: nextDoor010,
      correspondence: nextCorrespondence,
      creativePieces: nextCreative,
    },
  };
}

/**
 * Diegetic tabletop/room prop descriptor for O Último Gole (§4).
 * Integrates each morning's optional closing directly onto the café table/room as a
 * physical prop presented by O Bode rather than an isolated menu button.
 */
export interface DiegeticUltimoGoleProp {
  episodeId: UltimoGoleEpisodeId;
  propKind:
    | 'caderno_aberto'
    | 'folha_espelho'
    | 'frasco_rotulo'
    | 'folha_dois_lados'
    | 'cartoes_sim_nao'
    | 'vela_recipiente'
    | 'envelope_cera'
    | 'oficina_cafe'
    | 'cadeira_adulta'
    | 'papel_porta';
  label: string;
  subtleHint: string;
  bodePresentationCue: string;
  surface: 'table_left' | 'table_right' | 'shelf_edge' | 'beside_chair' | 'door_threshold';
  available: boolean;
}

const DIEGETIC_PROP_SPECS: Record<
  UltimoGoleEpisodeId,
  Omit<DiegeticUltimoGoleProp, 'episodeId' | 'available'>
> = {
  '001': {
    propKind: 'caderno_aberto',
    label: 'Caderno do Porão aberto',
    subtleHint: 'A primeira folha descansa sobre a madeira',
    bodePresentationCue: 'O Bode pousa o caderno aberto ao lado da sua xícara.',
    surface: 'table_left',
  },
  '002': {
    propKind: 'folha_espelho',
    label: 'Folha solta e lápis',
    subtleHint: 'Frente para a máscara, verso para o rosto',
    bodePresentationCue: 'O Bode desliza uma folha de algodão e um lápis perto do pano.',
    surface: 'table_right',
  },
  '003': {
    propKind: 'frasco_rotulo',
    label: 'Frasco vazio e rótulo',
    subtleHint: 'Um vidro âmbar aguarda um nome, se você quiser',
    bodePresentationCue: 'O Bode coloca um frasco vazio e uma tira de papel sobre o carvalho.',
    surface: 'table_right',
  },
  '004': {
    propKind: 'folha_dois_lados',
    label: 'Papel de dois lados',
    subtleHint: 'Dobrar, virar ou deixar em aberto',
    bodePresentationCue: 'O Bode deixa uma folha dobrável entre as duas xícaras.',
    surface: 'table_left',
  },
  '005': {
    propKind: 'cartoes_sim_nao',
    label: 'Cartões “Sim” e “Não”',
    subtleHint: 'Dois pequenos cartões móveis sobre a madeira',
    bodePresentationCue: 'O Bode alinha dois cartões pequenos ao alcance da sua mão.',
    surface: 'table_right',
  },
  '006': {
    propKind: 'vela_recipiente',
    label: 'Vela e recipientes',
    subtleHint: 'Chama, vidro, lanterna ou tigela de barro',
    bodePresentationCue: 'O Bode aproxima a vela e os recipientes sob a luz baixa.',
    surface: 'table_left',
  },
  '007': {
    propKind: 'envelope_cera',
    label: 'Envelope e lacre de cera',
    subtleHint: 'Carta fechada para guardar onde escolher',
    bodePresentationCue: 'O Bode repousa um envelope, uma folha e o sinete de cera à mesa.',
    surface: 'table_right',
  },
  '008': {
    propKind: 'oficina_cafe',
    label: 'Oficina do seu café',
    subtleHint: 'Conservar o preparo real desta manhã',
    bodePresentationCue: 'O Bode deixa o bule, o açucareiro e a folha de receitas à disposição.',
    surface: 'table_right',
  },
  '009': {
    propKind: 'cadeira_adulta',
    label: 'Lugar da cadeira vazia',
    subtleHint: 'Ajustar a cadeira adulta e a segunda xícara',
    bodePresentationCue: 'A cadeira adulta ao seu lado permanece disponível para um gesto calmo.',
    surface: 'beside_chair',
  },
  '010': {
    propKind: 'papel_porta',
    label: 'Folha silenciosa',
    subtleHint: 'Uma folha quieta junto à porta baixa',
    bodePresentationCue: 'Uma folha em branco repousa discretamente perto da porta baixa.',
    surface: 'door_threshold',
  },
};

export function getDiegeticUltimoGolePropForEpisode(
  world: WorldState,
  episodeId: UltimoGoleEpisodeId
): DiegeticUltimoGoleProp {
  const spec = DIEGETIC_PROP_SPECS[episodeId];
  return {
    episodeId,
    ...spec,
    available: canOpenUltimoGoleForEpisode(world, episodeId),
  };
}

export interface CafeAuthorialTrace {
  id: 'pano_manchado_002' | 'frasco_medo_003' | 'marcas_005' | 'cadeira_adulta_009';
  episodeId: EpisodeId;
  location: 'mesa' | 'prateleira' | 'sala';
  origin: 'authorial';
  label: string;
  detail: string;
  chairPosition?: ChairPlacementKind009;
}

/**
 * Projects authoritative environmental café traces (distinct from optional personal creations)
 * strictly from genuinely lived events — never fabricating unmade traces.
 */
export function getCafeAuthorialTraces(world: WorldState): CafeAuthorialTrace[] {
  const traces: CafeAuthorialTrace[] = [];
  const completed = world.dramaturgia.completedEpisodes;

  if (completed.includes('002') || world.encounter002.hadFilteredLamp) {
    traces.push({
      id: 'pano_manchado_002',
      episodeId: '002',
      location: 'mesa',
      origin: 'authorial',
      label: 'Pano bordô manchado',
      detail: 'Conserva a marca escura da luminária da segunda manhã.',
    });
  }

  if (world.dramaturgia.medoLabeled || world.encounter003.jarPlacedOnShelf) {
    traces.push({
      id: 'frasco_medo_003',
      episodeId: '003',
      location: 'prateleira',
      origin: 'authorial',
      label: 'Frasco “Medo”',
      detail: 'Rótulo autoral conservado na estante da cafeteria.',
    });
  }

  if (
    completed.includes('005') ||
    world.encounter005.napkinState === 'torn_sticky' ||
    world.encounter005.chalkStage === 'erased'
  ) {
    traces.push({
      id: 'marcas_005',
      episodeId: '005',
      location: 'mesa',
      origin: 'authorial',
      label: 'Vestígio do açúcar limpo',
      detail: 'Sinal sutil na madeira desde a quinta manhã.',
    });
  }

  if (world.dramaturgia.adultChairPlaced || world.narrativeObjects.cadeira_vazia.present) {
    const chairPos = getPersistedChair009Position(world);
    const posLabel =
      chairPos === 'inclinada_janela'
        ? 'inclinada para a janela'
        : chairPos === 'afastada'
          ? 'discreta ao lado'
          : 'junto à mesa';
    traces.push({
      id: 'cadeira_adulta_009',
      episodeId: '009',
      location: 'sala',
      origin: 'authorial',
      label: `Cadeira adulta (${posLabel})`,
      detail: 'Mantém o lugar escolhido para a ausência na nona manhã.',
      chairPosition: chairPos,
    });
  }

  return traces;
}

export interface Ruptura1TraceSummary {
  id: string;
  label: string;
  origin: 'authorial' | 'personal';
  locationLabel: string;
}

/**
 * Returns real Portal I traces (authorial + genuine personal creations) recognizable at Ruptura I.
 * Never invents personal artifacts the player chose not to create.
 */
export function getRecognizableRuptura1Traces(world: WorldState): Ruptura1TraceSummary[] {
  const out: Ruptura1TraceSummary[] = [];
  for (const trace of getCafeAuthorialTraces(world)) {
    out.push({
      id: trace.id,
      label: trace.label,
      origin: 'authorial',
      locationLabel:
        trace.location === 'prateleira'
          ? 'Estante'
          : trace.location === 'sala'
            ? 'Sala'
            : 'Mesa',
    });
  }
  for (const item of buildPersistentMaterialCatalog(world)) {
    if (item.category === 'mobiliario') continue;
    out.push({
      id: item.id,
      label: item.title,
      origin: 'personal',
      locationLabel: item.locationLabel,
    });
  }
  return out;
}
