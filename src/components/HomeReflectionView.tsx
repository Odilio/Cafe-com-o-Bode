import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Clock, Image as ImageIcon, Pause, Sunrise } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { getEpisode } from '../game/dramaturgia';
import { experienceClock } from '../game/experienceClock';
import {
  getHomeNextMorningAvailability,
  resolveHomeReflectionMoment,
} from '../game/visitLifecycle';
import { EpisodeId, HomeReflectionMoment, WorldState } from '../game/types';
import { ShareCardPreviewModal } from './ShareCardPreviewModal';

export interface NormalizedImageRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ProjectedPixelRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Projects a normalized [0..1] rectangle from the source painting into container CSS pixels
 * accounting accurately for `object-cover object-center` cropping at any viewport aspect ratio.
 */
export function projectCoverImageRect(
  rect: NormalizedImageRect,
  containerWidth: number,
  containerHeight: number,
  imageAspect = 16 / 9
): ProjectedPixelRect {
  const safeW = Math.max(1, containerWidth);
  const safeH = Math.max(1, containerHeight);
  const safeAspect = imageAspect > 0 && Number.isFinite(imageAspect) ? imageAspect : 16 / 9;
  const boxAspect = safeW / safeH;

  let renderW = safeW;
  let renderH = safeH;
  let offsetX = 0;
  let offsetY = 0;

  if (boxAspect > safeAspect) {
    renderW = safeW;
    renderH = safeW / safeAspect;
    offsetX = 0;
    offsetY = (safeH - renderH) / 2;
  } else {
    renderH = safeH;
    renderW = safeH * safeAspect;
    offsetX = (safeW - renderW) / 2;
    offsetY = 0;
  }

  return {
    left: offsetX + rect.x * renderW,
    top: offsetY + rect.y * renderH,
    width: rect.width * renderW,
    height: rect.height * renderH,
  };
}

interface HomeReflectionViewProps {
  world: WorldState;
  paused?: boolean;
  onOpenPause?: () => void;
  onLingerInHome: () => void;
  onOpenDomesticNotebook: () => void;
  onReturnNextMorning: () => void;
}

interface HomeScenePlate {
  id: HomeReflectionMoment;
  src: string;
  alt: string;
  atmosphereLine: string;
  lightFilter: string;
  rainDensity: number;
  rainColor: string;
  /** Exact normalized [0..1] window glass pane bounds in the 16:9 painting */
  windowRect: NormalizedImageRect;
  /** Exact normalized [0..1] illuminated indoor region for gentle drifting dust motes */
  dustRect: NormalizedImageRect;
  /** Exact normalized [0..1] open notebook silhouette in the 16:9 painting */
  notebookRect: NormalizedImageRect;
}

export const HOME_PLATES: readonly HomeScenePlate[] = [
  {
    id: 'mesa_luminaria',
    src: ASSETS.casaMesaLuminaria,
    alt: 'O protagonista visto de costas à escrivaninha sob a luz quente da luminária, com o caderno aberto',
    atmosphereLine:
      'A luminária recorta a escrivaninha em silêncio. Lá fora, a chuva escorre devagar pela vidraça.',
    lightFilter: 'brightness(0.95) saturate(0.98) contrast(1.02)',
    rainDensity: 44,
    rainColor: 'rgba(182, 204, 224, 0.22)',
    windowRect: { x: 0.578, y: 0.088, width: 0.144, height: 0.468 },
    dustRect: { x: 0.34, y: 0.36, width: 0.22, height: 0.38 },
    notebookRect: { x: 0.408, y: 0.678, width: 0.197, height: 0.134 },
  },
  {
    id: 'janela_noite',
    src: ASSETS.casaJanelaNoite,
    alt: 'O protagonista em recolhimento junto à janela à noite, lendo o caderno na penumbra',
    atmosphereLine:
      'A noite avança quieta além do vidro úmido. O quarto conserva apenas o ritmo lento das gotas e da respiração.',
    lightFilter: 'brightness(0.92) saturate(0.95) contrast(1.04)',
    rainDensity: 60,
    rainColor: 'rgba(166, 194, 220, 0.24)',
    windowRect: { x: 0.104, y: 0.0, width: 0.278, height: 0.585 },
    dustRect: { x: 0.54, y: 0.22, width: 0.22, height: 0.4 },
    notebookRect: { x: 0.592, y: 0.452, width: 0.123, height: 0.15 },
  },
  {
    id: 'madrugada_mesa',
    src: ASSETS.casaMadrugadaMesa,
    alt: 'A escrivaninha com o caderno aberto, livros e papéis sob a primeira claridade fria da madrugada',
    atmosphereLine:
      'A primeira luz fria da madrugada pousa sobre os livros e o caderno. O dia começa sem pressa.',
    lightFilter: 'brightness(0.98) saturate(0.94) contrast(1.02)',
    rainDensity: 26,
    rainColor: 'rgba(214, 212, 200, 0.16)',
    windowRect: { x: 0.072, y: 0.0, width: 0.313, height: 0.605 },
    dustRect: { x: 0.24, y: 0.25, width: 0.48, height: 0.5 },
    notebookRect: { x: 0.415, y: 0.555, width: 0.273, height: 0.215 },
  },
];

export interface HomeEpisodeReflectionProfile {
  episodeId: EpisodeId;
  /** Brief domestic passage for evening desk reflection (provisional draft submitted for authorial approval) */
  passage: string;
  /** Quiet variation when lingering by the night window */
  nightPassage: string;
  /** Quiet dawn variation before returning to the café */
  dawnPassage: string;
  /** Subtle per-morning optical adjustment layered over the 3 domestic paintings */
  lightModifier: string;
  /** Subtle radial atmospheric glaze distinguishing lighting across mornings */
  ambientWash: string;
  /** Rain density multiplier applied inside the window clip */
  rainScale: number;
  /** Subtle horizontal drift factor for rain streaks */
  rainSlant: number;
  /** Warmth/coolness tint for illuminated indoor dust motes */
  dustTint: string;
}

export const HOME_EPISODE_REFLECTIONS: Partial<Record<EpisodeId, HomeEpisodeReflectionProfile>> = {
  '001': {
    episodeId: '001',
    passage:
      'O vapor da primeira xícara já se dissipou, mas o ruído surdo atrás da porta do porão ainda acompanha o silêncio da casa.',
    nightPassage:
      'Lá fora a chuva escorre no mesmo passo lento da rua onde você encontrou a cafeteria. A porta do fundo permanece na memória.',
    dawnPassage:
      'A claridade fria entra devagar pela vidraça. Algo da primeira manhã ainda pede retorno.',
    lightModifier: 'brightness(0.97) contrast(1.03) sepia(0.06)',
    ambientWash:
      'radial-gradient(circle at 46% 52%, rgba(214, 152, 82, 0.12) 0%, rgba(18, 22, 32, 0.06) 55%, rgba(8, 10, 14, 0.24) 100%)',
    rainScale: 1.05,
    rainSlant: 0.08,
    dustTint: '#E9C98E',
  },
  '002': {
    episodeId: '002',
    passage:
      'Sob a luminária, a diferença entre o que se mostra à luz e o que se recolhe atrás do pano continua nítida sobre a escrivaninha.',
    nightPassage:
      'No reflexo escuro da vidraça, o rosto aparece apenas por metade; o resto permanece quieto na penumbra do quarto.',
    dawnPassage:
      'A luz baixa da madrugada desenha os contornos da mesa sem esconder as sombras nos cantos.',
    lightModifier: 'brightness(0.94) contrast(1.06) saturate(0.95)',
    ambientWash:
      'radial-gradient(circle at 38% 48%, rgba(226, 178, 108, 0.14) 0%, rgba(16, 18, 26, 0.1) 52%, rgba(7, 8, 12, 0.28) 100%)',
    rainScale: 0.92,
    rainSlant: 0.06,
    dustTint: '#E6CFA0',
  },
  '003': {
    episodeId: '003',
    passage:
      'O quarto guarda o peso leve de tudo o que foi nomeado sem pressa. Sobre a madeira, o que fica fechado ainda respira.',
    nightPassage:
      'Entre o vidro úmido e a estante quieta, os pequenos recipientes da memória parecem esperar sua vez em silêncio.',
    dawnPassage:
      'A manhã nasce úmida e limpa. Os rótulos da véspera já não parecem tão distantes.',
    lightModifier: 'brightness(0.95) saturate(0.92) hue-rotate(-4deg)',
    ambientWash:
      'radial-gradient(circle at 64% 34%, rgba(124, 162, 194, 0.13) 0%, rgba(24, 20, 16, 0.08) 56%, rgba(8, 10, 15, 0.26) 100%)',
    rainScale: 1.2,
    rainSlant: 0.11,
    dustTint: '#D8C7A8',
  },
  '004': {
    episodeId: '004',
    passage:
      'Uma xícara pousada fora do centro muda toda a mesa. Em casa, até a cadeira junto à escrivaninha parece ocupada pelo silêncio.',
    nightPassage:
      'A chuva fina risca o vidro enquanto o quarto devolve a sensação de um peso que não precisava ser carregado sozinho.',
    dawnPassage:
      'O primeiro cinza da madrugada alcança os papéis e alivia a rigidez dos objetos.',
    lightModifier: 'brightness(0.93) contrast(1.04) saturate(0.9)',
    ambientWash:
      'radial-gradient(circle at 52% 62%, rgba(188, 134, 78, 0.11) 0%, rgba(15, 18, 25, 0.12) 58%, rgba(8, 9, 13, 0.28) 100%)',
    rainScale: 0.85,
    rainSlant: 0.07,
    dustTint: '#DFC59C',
  },
  '005': {
    episodeId: '005',
    passage:
      'Entre o sim e o não que ficaram sobre a madeira, a casa devolve o tempo de escutar sem responder no impulso.',
    nightPassage:
      'Junto à janela, nenhuma escolha pede pressa. As gotas descem uma a uma, sem se atropelar.',
    dawnPassage:
      'A luz fria separa com calma a borda da mesa do resto do quarto.',
    lightModifier: 'brightness(0.96) contrast(1.05) saturate(0.96)',
    ambientWash:
      'radial-gradient(circle at 44% 56%, rgba(208, 158, 94, 0.1) 0%, rgba(18, 24, 36, 0.12) 54%, rgba(9, 10, 15, 0.25) 100%)',
    rainScale: 1.0,
    rainSlant: 0.09,
    dustTint: '#E5CE9E',
  },
  '006': {
    episodeId: '006',
    passage:
      'Depois da fresta entreaberta, o silêncio doméstico não soa mais vazio: há espaço entre o que se sente e o que se defende.',
    nightPassage:
      'A vidraça escura guarda a umidade da rua e o murmúrio distante de quem não precisou erguer a voz.',
    dawnPassage:
      'Um fio de claridade atravessa a escrivaninha e encontra o caderno ainda aberto.',
    lightModifier: 'brightness(0.92) saturate(0.88) contrast(1.05)',
    ambientWash:
      'radial-gradient(circle at 60% 30%, rgba(136, 166, 198, 0.14) 0%, rgba(16, 16, 22, 0.1) 56%, rgba(7, 9, 14, 0.3) 100%)',
    rainScale: 1.28,
    rainSlant: 0.12,
    dustTint: '#D2C4AC',
  },
  '007': {
    episodeId: '007',
    passage:
      'O que ficou lacrado na gaveta da cafeteria não precisa ser reaberto aqui. A escrivaninha de casa respeita esse repouso.',
    nightPassage:
      'Na penumbra do vidro, o segredo guardado fora de alcance pesa menos do que quando tentava ocupar todas as mãos.',
    dawnPassage:
      'A madrugada pousa leve sobre o tampo da mesa; o que foi confiado ao lacre segue intacto.',
    lightModifier: 'brightness(0.94) sepia(0.09) contrast(1.04)',
    ambientWash:
      'radial-gradient(circle at 42% 58%, rgba(196, 122, 74, 0.14) 0%, rgba(20, 15, 16, 0.12) 56%, rgba(9, 8, 12, 0.28) 100%)',
    rainScale: 0.9,
    rainSlant: 0.06,
    dustTint: '#E4BD90',
  },
  '008': {
    episodeId: '008',
    passage:
      'O gesto repetido sem pensar fica mais visível quando o quarto silencia. Sob a luminária, a mão descansa sobre o tampo.',
    nightPassage:
      'As gotas repetem o mesmo trajeto no vidro até encontrarem um desvio mínimo.',
    dawnPassage:
      'A luz pálida da madrugada devolve nitidez aos objetos cotidianos da mesa.',
    lightModifier: 'brightness(0.95) contrast(1.03) saturate(0.94)',
    ambientWash:
      'radial-gradient(circle at 48% 50%, rgba(210, 168, 102, 0.11) 0%, rgba(18, 21, 30, 0.1) 55%, rgba(8, 10, 14, 0.24) 100%)',
    rainScale: 1.1,
    rainSlant: 0.08,
    dustTint: '#E7D1A2',
  },
  '009': {
    episodeId: '009',
    passage:
      'Uma segunda xícara diante de uma cadeira vazia deixa sua marca sem alarde. O quarto parece um pouco mais amplo esta noite.',
    nightPassage:
      'Junto à janela, o espaço desocupado do quarto já não incomoda como ausência: apenas permanece.',
    dawnPassage:
      'A claridade fria entra sem ruído e encontra a escrivaninha quieta.',
    lightModifier: 'brightness(0.96) saturate(0.97) sepia(0.05)',
    ambientWash:
      'radial-gradient(circle at 50% 46%, rgba(224, 174, 106, 0.13) 0%, rgba(18, 22, 32, 0.08) 54%, rgba(9, 10, 15, 0.24) 100%)',
    rainScale: 0.78,
    rainSlant: 0.05,
    dustTint: '#EED2A0',
  },
  '010': {
    episodeId: '010',
    passage:
      'O que se partiu não volta a ser liso, mas continua servindo. Na luz quieta de casa, a marca na borda não pede disfarce.',
    nightPassage:
      'A chuva escorre sobre um vidro antigo sem pedir que ele seja novo.',
    dawnPassage:
      'A madrugada ilumina o papel aberto e a madeira gasta com a mesma sobriedade.',
    lightModifier: 'brightness(0.93) contrast(1.06) sepia(0.08)',
    ambientWash:
      'radial-gradient(circle at 40% 54%, rgba(202, 148, 84, 0.13) 0%, rgba(20, 18, 22, 0.11) 55%, rgba(8, 9, 13, 0.29) 100%)',
    rainScale: 1.12,
    rainSlant: 0.1,
    dustTint: '#E4C696',
  },
  '011': {
    episodeId: '011',
    passage:
      'Recuar um passo deu espaço para que o animal bebesse. Em casa, o silêncio também se aproxima quando ninguém o apressa.',
    nightPassage:
      'Além da vidraça úmida, a noite respira baixo — sem pressa de ser tocada.',
    dawnPassage:
      'A primeira luz do dia entra rente ao chão, serena como água parada numa tigela.',
    lightModifier: 'brightness(0.94) saturate(0.91) hue-rotate(-5deg)',
    ambientWash:
      'radial-gradient(circle at 62% 38%, rgba(132, 168, 190, 0.14) 0%, rgba(18, 20, 26, 0.09) 56%, rgba(8, 10, 14, 0.27) 100%)',
    rainScale: 1.24,
    rainSlant: 0.11,
    dustTint: '#D6CEB8',
  },
  '012': {
    episodeId: '012',
    passage:
      'A linha fina de sal mostrou que um limite pode acalmar em vez de ferir. A luminária desenha no tampo uma fronteira morna.',
    nightPassage:
      'A chama firme da memória sustenta o quarto enquanto a chuva tamborila quieta do lado de fora.',
    dawnPassage:
      'Na claridade da madrugada, cada objeto permanece no próprio lugar sem invadir o outro.',
    lightModifier: 'brightness(0.97) contrast(1.04) sepia(0.07)',
    ambientWash:
      'radial-gradient(circle at 44% 50%, rgba(232, 178, 98, 0.15) 0%, rgba(20, 18, 22, 0.08) 54%, rgba(8, 9, 13, 0.24) 100%)',
    rainScale: 0.72,
    rainSlant: 0.05,
    dustTint: '#F0D59E',
  },
  '013': {
    episodeId: '013',
    passage:
      'O tinido breve da sineta ainda parece suspender o automatismo no meio do gesto. Aqui, até o silêncio tem contorno claro.',
    nightPassage:
      'Um não ouvido a tempo não fecha a casa; apenas impede que a mão aja sem consentimento.',
    dawnPassage:
      'A manhã desponta limpa e breve. O gesto que começa agora já não precisa correr.',
    lightModifier: 'brightness(0.96) contrast(1.05) saturate(0.95)',
    ambientWash:
      'radial-gradient(circle at 48% 48%, rgba(218, 176, 110, 0.12) 0%, rgba(18, 22, 30, 0.1) 56%, rgba(8, 10, 14, 0.25) 100%)',
    rainScale: 0.88,
    rainSlant: 0.07,
    dustTint: '#E9D3A6',
  },
  '014': {
    episodeId: '014',
    passage:
      'Olhar para a marca sem recuar muda o modo como a sombra atravessa a escrivaninha. Nada aqui precisa ser escondido às pressas.',
    nightPassage:
      'O vidro escuro devolve apenas o que está diante dele, sem acrescentar ameaça.',
    dawnPassage:
      'A luz fria toca os livros e as folhas dobradas com clareza tranquila.',
    lightModifier: 'brightness(0.92) contrast(1.08) saturate(0.92)',
    ambientWash:
      'radial-gradient(circle at 55% 42%, rgba(164, 146, 128, 0.12) 0%, rgba(16, 17, 24, 0.13) 56%, rgba(7, 8, 12, 0.31) 100%)',
    rainScale: 1.15,
    rainSlant: 0.1,
    dustTint: '#DDD0B8',
  },
  '015': {
    episodeId: '015',
    passage:
      'Quando o nó se parte limpo, a ferramenta volta a descansar guardada. A escrivaninha parece mais leve depois do corte.',
    nightPassage:
      'A chuva escorre livre pela vidraça; nenhuma corda invisível puxa a mão de volta.',
    dawnPassage:
      'A primeira luz da madrugada alcança a madeira desimpedida.',
    lightModifier: 'brightness(0.96) contrast(1.04) saturate(0.93)',
    ambientWash:
      'radial-gradient(circle at 46% 52%, rgba(204, 166, 108, 0.11) 0%, rgba(17, 21, 28, 0.1) 56%, rgba(8, 10, 14, 0.24) 100%)',
    rainScale: 0.82,
    rainSlant: 0.06,
    dustTint: '#E6D4B2',
  },
  '016': {
    episodeId: '016',
    passage:
      'A luz baixa do lampião mostrou que o porão guarda vestígios, não emboscadas. Sob a luminária, o quarto retoma o fôlego.',
    nightPassage:
      'Lá fora o escuro é fundo, mas o vidro já não parece uma parede fechada.',
    dawnPassage:
      'Antes de o sol subir, a claridade curta basta para distinguir o primeiro passo.',
    lightModifier: 'brightness(0.91) sepia(0.11) contrast(1.07)',
    ambientWash:
      'radial-gradient(circle at 42% 54%, rgba(228, 158, 76, 0.16) 0%, rgba(18, 16, 20, 0.14) 54%, rgba(7, 8, 12, 0.32) 100%)',
    rainScale: 1.08,
    rainSlant: 0.09,
    dustTint: '#F1CA86',
  },
  '017': {
    episodeId: '017',
    passage:
      'Todos os vestígios estiveram sobre a mesma madeira, e a cadeira pequena permaneceu junto à parede. A casa silencia antes do limiar.',
    nightPassage:
      'A noite inteira parece concentrada atrás do vidro úmido, como quem aguarda apenas o momento de ver.',
    dawnPassage:
      'A madrugada pousa quieta sobre a mesa. A travessia até o espelho aguarda sem pressa.',
    lightModifier: 'brightness(0.92) contrast(1.07) saturate(0.89)',
    ambientWash:
      'radial-gradient(circle at 50% 45%, rgba(184, 150, 104, 0.12) 0%, rgba(15, 18, 28, 0.14) 55%, rgba(6, 8, 13, 0.32) 100%)',
    rainScale: 1.3,
    rainSlant: 0.12,
    dustTint: '#DFCFAF',
  },
  ruptura_1: {
    episodeId: 'ruptura_1',
    passage:
      'Depois do espelho no porão, a casa parece estranhamente nítida. O que foi reconhecido já não precisa permanecer no escuro.',
    nightPassage:
      'Diante da janela noturna, o reflexo no vidro sustenta o olhar sem desviar.',
    dawnPassage:
      'A primeira claridade fria repousa sobre a escrivaninha e sobre o caderno aberto. O primeiro portal fechou seu círculo.',
    lightModifier: 'brightness(0.96) contrast(1.06) saturate(0.9)',
    ambientWash:
      'radial-gradient(circle at 50% 40%, rgba(212, 186, 138, 0.14) 0%, rgba(18, 22, 34, 0.12) 56%, rgba(8, 10, 16, 0.28) 100%)',
    rainScale: 0.7,
    rainSlant: 0.05,
    dustTint: '#EFE0BE',
  },
};

export function resolveHomeEpisodeReflection(
  episodeId: EpisodeId,
  moment: HomeReflectionMoment
): {
  passage: string;
  lightModifier: string;
  ambientWash: string;
  rainScale: number;
  rainSlant: number;
  dustTint: string;
} {
  const plate = HOME_PLATES.find((p) => p.id === moment) ?? HOME_PLATES[0];
  const profile = HOME_EPISODE_REFLECTIONS[episodeId];
  if (!profile) {
    return {
      passage: plate.atmosphereLine,
      lightModifier: '',
      ambientWash: 'none',
      rainScale: 1,
      rainSlant: 0.07,
      dustTint:
        moment === 'janela_noite'
          ? '#D6C4A4'
          : moment === 'madrugada_mesa'
            ? '#EAE0CE'
            : '#E9C98E',
    };
  }
  const passage =
    moment === 'janela_noite'
      ? profile.nightPassage
      : moment === 'madrugada_mesa'
        ? profile.dawnPassage
        : profile.passage;
  return {
    passage,
    lightModifier: profile.lightModifier,
    ambientWash: profile.ambientWash,
    rainScale: profile.rainScale,
    rainSlant: profile.rainSlant,
    dustTint: moment === 'madrugada_mesa' ? '#EAE0CE' : profile.dustTint,
  };
}

const DAWN_TRANSITION_MS = 1450;
const DAWN_TRANSITION_REDUCED_MS = 320;

export const HomeReflectionView: React.FC<HomeReflectionViewProps> = ({
  world,
  paused = false,
  onOpenPause,
  onLingerInHome,
  onOpenDomesticNotebook,
  onReturnNextMorning,
}) => {
  const [isDawnTransitioning, setIsDawnTransitioning] = useState<boolean>(false);
  const [unavailableMessage, setUnavailableMessage] = useState<string | null>(null);
  const [lingerWhisper, setLingerWhisper] = useState<string | null>(null);
  const [shareCardOpen, setShareCardOpen] = useState<boolean>(false);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));
  const [imageAspect, setImageAspect] = useState<number>(16 / 9);

  const containerRef = useRef<HTMLElement | null>(null);
  const ambientCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef<boolean>(paused);
  const dawnLockRef = useRef<boolean>(false);
  const cancelDawnTimerRef = useRef<(() => void) | null>(null);
  const imageAspectRef = useRef<number>(16 / 9);

  const persistedMoment = resolveHomeReflectionMoment(world.visit);
  const displayedMoment: HomeReflectionMoment = isDawnTransitioning
    ? 'madrugada_mesa'
    : persistedMoment;

  const activePlate = useMemo(
    () => HOME_PLATES.find((p) => p.id === displayedMoment) ?? HOME_PLATES[0],
    [displayedMoment]
  );

  const completedEp = useMemo(
    () => getEpisode(world.visit.episodeId),
    [world.visit.episodeId]
  );

  const episodeReflection = useMemo(
    () => resolveHomeEpisodeReflection(world.visit.episodeId, displayedMoment),
    [world.visit.episodeId, displayedMoment]
  );

  const playerNoteForEpisode = useMemo(() => {
    const writing = world.personalNotebook.writings.find(
      (entry) => entry.episodeId === world.visit.episodeId
    );
    const trimmed = writing?.body?.trim() ?? '';
    return {
      hasNote: Boolean(writing && (trimmed.length > 0 || (writing.strokes?.length ?? 0) > 0)),
      excerpt: trimmed.length > 110 ? `${trimmed.slice(0, 107).trimEnd()}…` : trimmed,
      totalNotes: world.personalNotebook.writings.length,
    };
  }, [world.personalNotebook.writings, world.visit.episodeId]);

  const nextAvailability = useMemo(
    () => getHomeNextMorningAvailability(world),
    [world]
  );

  const controlsBlocked = paused || isDawnTransitioning;

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    imageAspectRef.current = imageAspect;
  }, [imageAspect]);

  useEffect(() => {
    cafeAudio.setAcousticEnvironment('home');
  }, []);

  // Cancel any pending dawn timer cleanly on unmount
  useEffect(() => {
    return () => {
      cancelDawnTimerRef.current?.();
      cancelDawnTimerRef.current = null;
      dawnLockRef.current = false;
    };
  }, []);

  // Track viewport/container dimensions for exact `object-cover` notebook hotspot alignment
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const syncSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
    };
    syncSize();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(syncSize);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, []);

  const projectedNotebookRect = useMemo(
    () =>
      projectCoverImageRect(
        activePlate.notebookRect,
        containerSize.width,
        containerSize.height,
        imageAspect
      ),
    [activePlate.notebookRect, containerSize.width, containerSize.height, imageAspect]
  );

  // Subtle domestic window-bounded rain & illuminated lamp dust motes
  // Modulated gently by the completed morning's atmosphere, honoring paused & reducedMotion
  useEffect(() => {
    const canvas = ambientCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let elapsed = 0;

    const streakCount = Math.max(14, Math.round(activePlate.rainDensity * episodeReflection.rainScale));
    const streaks = Array.from({ length: streakCount }, () => ({
      u: Math.random(),
      v: Math.random(),
      len: 10 + Math.random() * 18,
      speed: 0.28 + Math.random() * 0.34,
      alpha: 0.14 + Math.random() * 0.22,
    }));

    const motes = Array.from({ length: 16 }, () => ({
      u: Math.random(),
      v: Math.random(),
      r: 0.75 + Math.random() * 1.35,
      vu: (Math.random() - 0.5) * 0.018,
      vv: -0.008 - Math.random() * 0.014,
      phase: Math.random() * Math.PI * 2,
    }));

    const drawFrame = (dt: number, elapsedSec: number) => {
      const cw = canvas.width;
      const ch = canvas.height;
      ctx.clearRect(0, 0, cw, ch);

      const windowPx = projectCoverImageRect(
        activePlate.windowRect,
        cw,
        ch,
        imageAspectRef.current
      );
      const dustPx = projectCoverImageRect(
        activePlate.dustRect,
        cw,
        ch,
        imageAspectRef.current
      );

      // 1. Rain streaks clipped strictly to the composition's window glass pane
      ctx.save();
      ctx.beginPath();
      ctx.rect(windowPx.left, windowPx.top, windowPx.width, windowPx.height);
      ctx.clip();
      ctx.lineWidth = 1;
      ctx.strokeStyle = activePlate.rainColor;
      for (const s of streaks) {
        if (dt > 0) {
          s.v += s.speed * dt;
          if (s.v > 1.05) {
            s.v = -0.05;
            s.u = Math.random();
          }
        }
        const px = windowPx.left + s.u * windowPx.width;
        const py = windowPx.top + s.v * windowPx.height;
        ctx.globalAlpha = s.alpha;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - s.len * episodeReflection.rainSlant, py + s.len);
        ctx.stroke();
      }
      ctx.restore();

      // 2. Soft indoor dust motes drifting strictly inside illuminated lamp/morning areas
      ctx.save();
      ctx.beginPath();
      ctx.rect(dustPx.left, dustPx.top, dustPx.width, dustPx.height);
      ctx.clip();
      for (const m of motes) {
        if (dt > 0) {
          m.u += m.vu * dt;
          m.v += m.vv * dt;
          if (m.v < 0.04) {
            m.v = 0.96;
            m.u = Math.random();
          }
          if (m.u < 0.02) m.u = 0.98;
          if (m.u > 0.98) m.u = 0.02;
        }
        const shimmer = 0.08 + 0.06 * Math.sin(elapsedSec * 0.85 + m.phase);
        ctx.globalAlpha = shimmer;
        ctx.fillStyle = episodeReflection.dustTint;
        ctx.beginPath();
        ctx.arc(
          dustPx.left + m.u * dustPx.width,
          dustPx.top + m.v * dustPx.height,
          m.r,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
      drawFrame(0, elapsed);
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
        elapsed += dt;
        drawFrame(dt, elapsed);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [
    activePlate.id,
    activePlate.rainDensity,
    activePlate.rainColor,
    activePlate.windowRect,
    activePlate.dustRect,
    episodeReflection.rainScale,
    episodeReflection.rainSlant,
    episodeReflection.dustTint,
    world.reducedMotion,
    imageAspect,
  ]);

  const handleLinger = useCallback(() => {
    if (paused || dawnLockRef.current || isDawnTransitioning) return;
    cafeAudio.playPaperRustle();
    setUnavailableMessage(null);
    if (persistedMoment === 'mesa_luminaria') {
      setLingerWhisper(null);
      onLingerInHome();
    } else {
      setLingerWhisper(
        'A noite permanece quieta junto à janela. Não há pressa para que a manhã comece.'
      );
    }
  }, [paused, isDawnTransitioning, persistedMoment, onLingerInHome]);

  const handleOpenNotes = useCallback(() => {
    if (paused || dawnLockRef.current || isDawnTransitioning) return;
    cafeAudio.playMaterialTouch('paper');
    setUnavailableMessage(null);
    onOpenDomesticNotebook();
  }, [paused, isDawnTransitioning, onOpenDomesticNotebook]);

  const handleNewMorning = useCallback(() => {
    if (paused || dawnLockRef.current || isDawnTransitioning) return;
    if (!nextAvailability.available) {
      cafeAudio.playUiTick();
      setUnavailableMessage(
        nextAvailability.unavailableNotice ??
          'A próxima manhã ainda não está disponível nesta travessia.'
      );
      return;
    }

    dawnLockRef.current = true;
    setUnavailableMessage(null);
    setLingerWhisper(null);
    setIsDawnTransitioning(true);
    cafeAudio.playPaperRustle();

    const durationMs = world.reducedMotion ? DAWN_TRANSITION_REDUCED_MS : DAWN_TRANSITION_MS;
    cancelDawnTimerRef.current?.();
    cancelDawnTimerRef.current = experienceClock.setTimeout(() => {
      cancelDawnTimerRef.current = null;
      onReturnNextMorning();
    }, durationMs);
  }, [paused, isDawnTransitioning, nextAvailability, world.reducedMotion, onReturnNextMorning]);

  return (
    <main
      ref={containerRef}
      data-testid="home-reflection-view"
      data-home-plate={activePlate.id}
      data-home-persisted-moment={persistedMoment}
      data-home-dawn-transition={isDawnTransitioning ? 'true' : 'false'}
      data-completed-episode={world.visit.episodeId}
      data-pending-next={world.visit.pendingNextEpisodeId ?? 'none'}
      aria-label="O Recolhimento — Em casa"
      className="relative h-screen w-screen overflow-hidden bg-[#101218] text-[#E6D6BC] flex flex-col justify-end select-none"
    >
      {/* Crossfading 16:9 Full-Screen Painterly Domestic Compositions */}
      {HOME_PLATES.map((plate) => {
        const isCurrent = plate.id === activePlate.id;
        const combinedFilter = episodeReflection.lightModifier
          ? `${plate.lightFilter} ${episodeReflection.lightModifier}`
          : plate.lightFilter;
        return (
          <img
            key={plate.id}
            src={plate.src}
            alt={plate.alt}
            referrerPolicy="no-referrer"
            data-testid={`home-plate-img-${plate.id}`}
            aria-hidden={!isCurrent}
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                setImageAspect(img.naturalWidth / img.naturalHeight);
              }
            }}
            className={`absolute inset-0 h-full w-full object-cover object-center ${
              world.reducedMotion ? '' : 'transition-opacity duration-1000 ease-in-out'
            } ${isCurrent ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
            style={{
              filter: combinedFilter,
            }}
          />
        );
      })}

      {/* Subtle Per-Morning Domestic Lighting Glaze */}
      {episodeReflection.ambientWash !== 'none' && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none z-[5]"
          style={{ background: episodeReflection.ambientWash }}
        />
      )}

      {/* Subtle Window-Bounded Rain & Illuminated Lamp Dust Layer */}
      <canvas
        ref={ambientCanvasRef}
        className="absolute inset-0 h-full w-full pointer-events-none z-10"
        aria-hidden="true"
      />

      {/* Measured Bottom Atmospheric Scrim (preserves full painterly canvas above) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-10"
        style={{
          background:
            'linear-gradient(to top, rgba(12, 14, 19, 0.95) 0%, rgba(12, 14, 19, 0.62) 34%, rgba(12, 14, 19, 0.14) 68%, rgba(12, 14, 19, 0.26) 100%)',
        }}
      />

      {/* Diegetic Interactive Notebook Region Aligned Precisely to Object-Cover Painting */}
      <button
        type="button"
        data-testid="home-notebook-hotspot"
        aria-label="Abrir o caderno sobre a escrivaninha"
        title="Abrir o caderno"
        disabled={controlsBlocked}
        tabIndex={controlsBlocked ? -1 : 0}
        aria-hidden={controlsBlocked}
        onClick={handleOpenNotes}
        className={`group absolute z-20 rounded-sm bg-transparent border-0 transition-all duration-300 focus:outline-none ${
          controlsBlocked
            ? 'pointer-events-none'
            : 'cursor-pointer hover:bg-[#E7C992]/10 hover:shadow-[0_0_24px_rgba(231,201,146,0.22)] focus-visible:bg-[#E7C992]/12 focus-visible:ring-1 focus-visible:ring-[#E7C992]/55'
        }`}
        style={{
          left: `${projectedNotebookRect.left}px`,
          top: `${projectedNotebookRect.top}px`,
          width: `${projectedNotebookRect.width}px`,
          height: `${projectedNotebookRect.height}px`,
        }}
      >
        <span className="sr-only">Abrir o caderno pessoal</span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 text-[11px] tracking-[0.12em] uppercase text-[#EFE3CE] bg-[#14161D]/85 border border-[#B17D43]/30 rounded-sm opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 whitespace-nowrap"
        >
          Caderno pessoal
        </span>
      </button>

      {/* Discreet Top-Right Pause Button (Esc also works globally) */}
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
            className="flex items-center justify-center w-9 h-9 text-[#E0CCAC]/85 hover:text-[#D8B579] bg-[#14161D]/74 hover:bg-[#14161D]/92 border border-[#B17D43]/25 rounded-sm transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Quiet Domestic Footer Band — Clear Separation: Morning Record vs Private Player Notes */}
      <section
        aria-hidden={paused}
        className={`relative z-20 w-full max-w-3xl mx-auto px-6 pb-8 sm:pb-10 pt-4 ${
          controlsBlocked ? 'pointer-events-none' : ''
        }`}
      >
        {/* 1. Morning Record / Domestic Passage */}
        <div
          data-testid="home-morning-record"
          className="space-y-2.5 text-center sm:text-left"
        >
          <p className="text-[11px] tracking-[0.22em] uppercase text-[#C7B18F]/85">
            {isDawnTransitioning
              ? `Amanhecer · Após ${completedEp.codeLabel} — ${completedEp.title}`
              : `Registro da manhã · ${completedEp.codeLabel} — ${completedEp.title}`}
          </p>

          <p
            data-testid="home-atmosphere-line"
            className="font-display text-lg sm:text-2xl text-[#EFE3CE] leading-relaxed max-w-2xl"
          >
            {episodeReflection.passage}
          </p>

          {lingerWhisper && !unavailableMessage && !isDawnTransitioning && (
            <p
              data-testid="home-linger-whisper"
              role="status"
              className="text-xs sm:text-sm italic text-[#CFC0A8] max-w-xl"
            >
              {lingerWhisper}
            </p>
          )}

          {unavailableMessage && (
            <p
              data-testid="home-next-unavailable-notice"
              role="status"
              className="text-xs sm:text-sm italic text-[#D9C096] border-l-2 border-[#B17D43]/55 pl-3 py-1 bg-[#14171F]/65 max-w-xl"
            >
              {unavailableMessage}
            </p>
          )}
        </div>

        {/* 2. Clearly Separated Private Player Notebook Band */}
        <div
          data-testid="home-private-notes-band"
          className="mt-4 pt-3.5 border-t border-[#B17D43]/22 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-center sm:text-left"
        >
          <div className="space-y-0.5 min-w-0">
            <p className="text-[10px] tracking-[0.2em] uppercase text-[#B9A382]/85">
              Suas anotações privadas
            </p>
            <p className="text-xs text-[#CFC0A8]/90 leading-snug max-w-xl">
              {playerNoteForEpisode.hasNote
                ? playerNoteForEpisode.excerpt
                  ? `“${playerNoteForEpisode.excerpt}”`
                  : 'Você guardou traços pessoais desta manhã no caderno.'
                : 'Seu caderno pessoal permanece em branco para esta manhã. Escrever é sempre opcional.'}
            </p>
          </div>

          <button
            type="button"
            data-testid="home-revisit-notes-btn"
            disabled={controlsBlocked}
            tabIndex={controlsBlocked ? -1 : 0}
            onClick={handleOpenNotes}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm text-[#E5D7BF] hover:text-[#FAF1E0] bg-[#181B23]/84 hover:bg-[#232733]/92 border border-[#B17D43]/34 rounded-sm transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-4 h-4 text-[#D8B579]" />
            Revisitar minhas anotações
          </button>
        </div>

        {/* 3. Optional Continuation Controls */}
        <nav
          aria-label="Ações do recolhimento"
          className="mt-4 pt-3.5 border-t border-[#B17D43]/16 flex flex-wrap items-center justify-center sm:justify-between gap-3"
        >
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
            <button
              type="button"
              data-testid="home-linger-btn"
              disabled={controlsBlocked}
              tabIndex={controlsBlocked ? -1 : 0}
              onClick={handleLinger}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm text-[#D6C7B0] hover:text-[#F4EAD8] bg-[#161921]/78 hover:bg-[#212530]/88 border border-[#B17D43]/24 rounded-sm transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap shrink-0"
            >
              <Clock className="w-4 h-4 text-[#C4A676]" />
              Permanecer mais um pouco
            </button>

            <button
              type="button"
              data-testid="home-share-card-btn"
              disabled={controlsBlocked}
              tabIndex={controlsBlocked ? -1 : 0}
              onClick={() => {
                if (controlsBlocked) return;
                cafeAudio.playPaperRustle();
                setShareCardOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-2 py-2 text-[11px] tracking-[0.1em] uppercase text-[#BFA988]/80 hover:text-[#E7C992] transition-colors cursor-pointer disabled:opacity-45"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Cartão desta xícara
            </button>
          </div>

          <button
            type="button"
            data-testid="home-new-morning-btn"
            disabled={controlsBlocked}
            tabIndex={controlsBlocked ? -1 : 0}
            onClick={handleNewMorning}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-medium text-[#14161B] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Sunrise className="w-4 h-4" />
            {isDawnTransitioning ? 'Amanhecendo…' : 'Uma nova manhã'}
          </button>
        </nav>
      </section>

      {shareCardOpen && (
        <ShareCardPreviewModal
          world={world}
          episodeId={world.visit.episodeId}
          onClose={() => setShareCardOpen(false)}
        />
      )}
    </main>
  );
};
