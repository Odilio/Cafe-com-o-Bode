import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Image as ImageIcon, Pause, Sunrise } from 'lucide-react';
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

export interface HomeBookGeometry {
  spineTop: { x: number; y: number };
  spineBottom: { x: number; y: number };
  leftOuterTop: { x: number; y: number };
  leftOuterBottom: { x: number; y: number };
  rightOuterTop: { x: number; y: number };
  rightOuterBottom: { x: number; y: number };
  archLiftRatio: number;
  parchmentLight: string;
  parchmentMid: string;
  parchmentShadow: string;
}

export interface BookPageTurnFrame {
  active: boolean;
  /** Eased [0..1] sweep from right page (0) to left page (1) */
  sweep: number;
  /** Parabolic arch lift factor [0..1] peaking as the leaf crosses the spine */
  arch: number;
  /** Smooth entry/exit opacity envelope [0..1] so the leaf blends seamlessly into the painting */
  envelope: number;
  /** Under-leaf cast shadow opacity [0..0.42] */
  shadowAlpha: number;
}

/**
 * Pure deterministic evaluator for the protagonist's slow, unhurried book page turn at home.
 */
export function computeHomeBookPageTurnFrame(progress: number): BookPageTurnFrame {
  if (!Number.isFinite(progress) || progress <= 0 || progress >= 1) {
    return { active: false, sweep: 0, arch: 0, envelope: 0, shadowAlpha: 0 };
  }
  const p = Math.max(0, Math.min(1, progress));
  const sweep = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const arch = Math.sin(Math.PI * sweep);
  const fadeIn = Math.min(1, p / 0.11);
  const fadeOut = Math.min(1, (1 - p) / 0.13);
  const envelope = Math.min(fadeIn, fadeOut);
  return {
    active: true,
    sweep: Number(sweep.toFixed(4)),
    arch: Number(arch.toFixed(4)),
    envelope: Number(envelope.toFixed(4)),
    shadowAlpha: Number((0.36 * arch * envelope).toFixed(4)),
  };
}

interface HomeScenePlate {
  id: HomeReflectionMoment;
  src: string;
  alt: string;
  atmosphereLine: string;
  lightFilter: string;
  rainDensity: number;
  rainColor: string;
  /** Crisp RGB triplet for layered window rain & wet glass droplets (alpha controlled per-layer) */
  rainRgb: string;
  /** Exact normalized [0..1] window glass pane bounds in the 16:9 painting */
  windowRect: NormalizedImageRect;
  /** Exact normalized [0..1] illuminated indoor region for gentle drifting dust motes */
  dustRect: NormalizedImageRect;
  /** Exact normalized [0..1] open notebook silhouette in the 16:9 painting */
  notebookRect: NormalizedImageRect;
  /** Exact perspective geometry of the open book for autonomous page-turning (when protagonist is present) */
  bookGeometry: HomeBookGeometry | null;
  /** Exact normalized [0..1] brass lamp silhouette in the 16:9 painting */
  lampRect: NormalizedImageRect;
  /** Exact normalized [0..1] warm bulb center for subtle lamp breathing glow */
  lampGlowCenter: { x: number; y: number };
}

export const HOME_PLATES: readonly HomeScenePlate[] = [
  {
    id: 'mesa_luminaria',
    src: ASSETS.casaMesaLuminaria,
    alt: 'O protagonista visto de costas à escrivaninha sob a luz quente da luminária, com o caderno aberto',
    atmosphereLine:
      'A luminária recorta a escrivaninha em silêncio. Lá fora, a chuva escorre devagar pela vidraça.',
    lightFilter: 'brightness(0.95) saturate(0.98) contrast(1.02)',
    rainDensity: 72,
    rainColor: 'rgba(196, 218, 240, 0.52)',
    rainRgb: '204, 224, 244',
    windowRect: { x: 0.578, y: 0.088, width: 0.144, height: 0.468 },
    dustRect: { x: 0.34, y: 0.36, width: 0.22, height: 0.38 },
    notebookRect: { x: 0.408, y: 0.678, width: 0.197, height: 0.134 },
    bookGeometry: {
      spineTop: { x: 0.487, y: 0.695 },
      spineBottom: { x: 0.463, y: 0.766 },
      leftOuterTop: { x: 0.415, y: 0.713 },
      leftOuterBottom: { x: 0.438, y: 0.772 },
      rightOuterTop: { x: 0.576, y: 0.722 },
      rightOuterBottom: { x: 0.537, y: 0.793 },
      archLiftRatio: 0.042,
      parchmentLight: '#F3DFB6',
      parchmentMid: '#D8BC88',
      parchmentShadow: '#8B6D44',
    },
    lampRect: { x: 0.365, y: 0.388, width: 0.115, height: 0.305 },
    lampGlowCenter: { x: 0.422, y: 0.482 },
  },
  {
    id: 'janela_noite',
    src: ASSETS.casaJanelaNoite,
    alt: 'O protagonista em recolhimento junto à janela à noite, lendo o caderno na penumbra',
    atmosphereLine:
      'A noite avança quieta além do vidro úmido. O quarto conserva apenas o ritmo lento das gotas e da respiração.',
    lightFilter: 'brightness(0.92) saturate(0.95) contrast(1.04)',
    rainDensity: 96,
    rainColor: 'rgba(186, 212, 238, 0.56)',
    rainRgb: '196, 220, 244',
    windowRect: { x: 0.104, y: 0.0, width: 0.278, height: 0.585 },
    dustRect: { x: 0.54, y: 0.22, width: 0.22, height: 0.4 },
    notebookRect: { x: 0.592, y: 0.452, width: 0.123, height: 0.15 },
    bookGeometry: {
      spineTop: { x: 0.664, y: 0.495 },
      spineBottom: { x: 0.629, y: 0.583 },
      leftOuterTop: { x: 0.619, y: 0.460 },
      leftOuterBottom: { x: 0.598, y: 0.526 },
      rightOuterTop: { x: 0.708, y: 0.493 },
      rightOuterBottom: { x: 0.680, y: 0.576 },
      archLiftRatio: 0.038,
      parchmentLight: '#E8D9BE',
      parchmentMid: '#C7B494',
      parchmentShadow: '#736450',
    },
    lampRect: { x: 0.618, y: 0.212, width: 0.1, height: 0.275 },
    lampGlowCenter: { x: 0.668, y: 0.315 },
  },
  {
    id: 'madrugada_mesa',
    src: ASSETS.casaMadrugadaMesa,
    alt: 'A escrivaninha com o caderno aberto, livros e papéis sob a primeira claridade fria da madrugada',
    atmosphereLine:
      'A primeira luz fria da madrugada pousa sobre os livros e o caderno. O dia começa sem pressa.',
    lightFilter: 'brightness(0.98) saturate(0.94) contrast(1.02)',
    rainDensity: 44,
    rainColor: 'rgba(222, 220, 208, 0.36)',
    rainRgb: '226, 224, 212',
    windowRect: { x: 0.072, y: 0.0, width: 0.313, height: 0.605 },
    dustRect: { x: 0.24, y: 0.25, width: 0.48, height: 0.5 },
    notebookRect: { x: 0.415, y: 0.555, width: 0.273, height: 0.215 },
    bookGeometry: null,
    lampRect: { x: 0.49, y: 0.255, width: 0.088, height: 0.295 },
    lampGlowCenter: { x: 0.534, y: 0.368 },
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
  /** RGB triplet driving the breathing brass lamp aura for this cup */
  lampGlowRgb: string;
  /** Intimate first-person thoughts unique to this cup (quiet variation without adding structure) */
  specificThoughts: readonly [string, string, string];
  /** Quiet observation when looking closely at the rainy windowpane after this cup */
  windowObservation: string;
  /** Quiet tactile memory lingering near the brass lamp and wooden desk after this cup */
  deskEcho: string;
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
    lampGlowRgb: '234, 174, 92',
    specificThoughts: [
      'A fachada não tinha placa lá fora, mas o calor da porta entreaberta ficou nítido.',
      'A xícara deslizou pela madeira sem pressa quando ele a empurrou para o centro da mesa.',
      'Por um instante o vapor desenhou degraus no ar frio diante da porta do fundo.',
    ],
    windowObservation:
      'Na vidraça escura, a chuva cai no mesmo compasso lento da calçada diante da porta sem nome.',
    deskEcho:
      'A madeira da escrivaninha ainda está fria; nas pontas dos dedos sobra a lembrança da primeira porcelana.',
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
    lampGlowRgb: '242, 198, 124',
    specificThoughts: [
      'Sob o clarão branco da lâmpada, o reflexo na colher de prata perdia os contornos.',
      'Quando o pano bordô cobriu parte da luz, o traço na prata voltou a ficar legível.',
      'Depois de girar a colher devagar, o brilho excessivo se desviou para o lado da mesa.',
    ],
    windowObservation:
      'O vidro devolve um reflexo suave quando a luminária fica baixa; a sombra ao redor da moldura permanece quieta.',
    deskEcho:
      'Ao tocar a cúpula morna da luminária, volta a imagem do pano bordô dobrado sobre o foco de luz.',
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
    lampGlowRgb: '214, 172, 114',
    specificThoughts: [
      'O frasco escuro coube inteiro na palma da mão quando a rolha foi retirada.',
      'O traço branco de giz secou depressa no quadro pequeno antes de o frasco ir para a prateleira.',
      'Depois que a palavra ficou escrita sem pressa, o silêncio da sala mudou de densidade.',
    ],
    windowObservation:
      'As gotas escorrem espessas pela vidraça e, por trás delas, a rua escura segue quieta.',
    deskEcho:
      'Entre os papéis da escrivaninha, resta a lembrança do pó seco de giz e do vidro escuro sobre a estante.',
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
    lampGlowRgb: '216, 154, 92',
    specificThoughts: [
      'A segunda xícara ficou pousada fora do centro da mesa, com o café ainda morno na borda.',
      'O gato preto atravessou o salão sem ruído e escolheu o canto onde a madeira fazia sombra.',
      'De longe, os dois lados da mesma mesa pareciam refletir o mesmo gesto em ângulos diferentes.',
    ],
    windowObservation:
      'Do outro lado da rua, uma janela acesa se apaga devagar sob a chuva fina.',
    deskEcho:
      'Sob o círculo de luz da luminária, a sombra da mão se alonga quando se afasta do centro do tampo.',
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
    lampGlowRgb: '226, 174, 104',
    specificThoughts: [
      'Os cristais de açúcar acumulados no fundo da xícara deixaram a borda pesada.',
      'Quando o pano passou sobre a madeira, o traço antigo de giz saiu de uma vez só.',
      'O café sem acréscimo manteve o gosto seco do começo ao fim da conversa.',
    ],
    windowObservation:
      'A chuva lava devagar a poeira acumulada na moldura externa da janela.',
    deskEcho:
      'Sobre a escrivaninha quieta, o espaço entre um gesto e outro parece mais nítido.',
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
    lampGlowRgb: '204, 174, 128',
    specificThoughts: [
      'Ao girar a porcelana sob a luz da janela, o lado iluminado e o lado sombreado eram a mesma peça.',
      'O chiado lento do disco girava no fundo da sala enquanto o vapor subia devagar.',
      'O calor da cerâmica nas duas mãos durou mais do que o brilho sobre o esmalte.',
    ],
    windowObservation:
      'A chuva fina embaça o canto inferior do vidro; lá fora o poste ilumina a neblina e a poça escura embaixo.',
    deskEcho:
      'A luz baixa da luminária alcança apenas a mesa e deixa os cantos do quarto na penumbra.',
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
    lampGlowRgb: '222, 146, 86',
    specificThoughts: [
      'A chave enferrujada girou devagar na fechadura antes de o ar frio subir da escada.',
      'Atrás do balcão, o som regular da pedra de amolar acompanhou o silêncio do salão.',
      'O envelope fechado ficou guardado na gaveta, fora do alcance imediato da mesa.',
    ],
    windowObservation:
      'O vidro escuro lembra a fresta fria da porta do fundo, com o ar úmido do lado de fora.',
    deskEcho:
      'Sobre a madeira da escrivaninha, as mãos repousam livres enquanto a chuva segue lá fora.',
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
    lampGlowRgb: '228, 180, 108',
    specificThoughts: [
      'A colher bateu na borda da xícara no mesmo compasso curto até o gesto ser interrompido.',
      'Quando a mão parou no meio da volta, o líquido escuro continuou girando sozinho por alguns segundos.',
      'O gosto do café sem pressa ficou diferente depois que o metal pousou sobre o pires.',
    ],
    windowObservation:
      'Duas gotas descem pelo mesmo risco no vidro, até que uma encontra uma curva mínima e segue outro caminho.',
    deskEcho:
      'A mão pousada quieta ao lado do caderno acompanha o silêncio da mesa.',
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
    lampGlowRgb: '238, 184, 112',
    specificThoughts: [
      'A chaleira de ferro derramou o café na segunda xícara sem uma única palavra na sala.',
      'A cadeira vazia diante da mesa estalou de leve sobre a tábua do assoalho.',
      'O vapor subiu das duas porcelanas ao mesmo tempo e esfriou no mesmo ritmo.',
    ],
    windowObservation:
      'A chuva diminuiu até virar garoa mansa sobre a calçada vazia lá embaixo.',
    deskEcho:
      'O círculo morno da luminária alcança também o lado livre da mesa.',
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
    lampGlowRgb: '220, 162, 92',
    specificThoughts: [
      'A voz abafada atrás da porta baixa diminuiu quando ninguém bateu de volta na madeira.',
      'A xícara pousada junto ao batente permaneceu morna no chão frio do corredor.',
      'O bilhete curto junto à soleira parecia pequeno diante do eco que vinha do outro lado.',
    ],
    windowObservation:
      'O vento encosta de leve na folha da janela, misturado ao ritmo contínuo da chuva.',
    deskEcho:
      'A madeira gasta da escrivaninha guarda pequenos riscos antigos sob o papel aberto.',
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
    lampGlowRgb: '198, 180, 136',
    specificThoughts: [
      'Quando o passo recuou do umbral, o animal saiu da sombra devagar até a tigela.',
      'O ruído baixo da água bebida no chão de madeira durou apenas alguns instantes.',
      'A sala inteira ficou quieta enquanto ninguém tentava encurtar a distância.',
    ],
    windowObservation:
      'Na rua molhada, o silêncio entre uma rajada e outra assenta sobre a marquise.',
    deskEcho:
      'Com a luminária acesa em silêncio, o tampo da mesa parece mais largo e sereno.',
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
    lampGlowRgb: '242, 188, 104',
    specificThoughts: [
      'O traço fino de sal desenhou uma linha clara sobre o tampo escuro de carvalho.',
      'Nenhum grão se espalhou quando a xícara foi pousada do lado escolhido da linha.',
      'A mesa inteira pareceu mais organizada com a fronteira branca visível entre as duas bordas.',
    ],
    windowObservation:
      'O vidro separa com nitidez a água fria lá fora do ar quieto aqui dentro.',
    deskEcho:
      'A borda iluminada da escrivaninha desenha um contorno limpo ao redor do caderno.',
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
    lampGlowRgb: '234, 186, 116',
    specificThoughts: [
      'O toque seco do latão cortou o gesto no ar antes que a mão alcançasse a xícara.',
      'O som da sineta durou menos de dois segundos, mas o silêncio depois dele ficou suspenso.',
      'Sobre o balcão, o metal voltou a ficar imóvel sob a luz da manhã.',
    ],
    windowObservation:
      'As gotas caem em intervalos claros no vidro, marcando um ritmo regular lá fora.',
    deskEcho:
      'Perto do bronze morno da luminária, volta a memória do tinido curto da sineta.',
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
    lampGlowRgb: '208, 172, 126',
    specificThoughts: [
      'A lasca fina na borda da porcelana aparecia e sumia conforme a xícara girava na madeira.',
      'Mesmo com o risco escuro no esmalte, o café dentro dela manteve o mesmo calor.',
      'Quando a peça parou de girar, os dois lados permaneceram visíveis sobre o pires.',
    ],
    windowObservation:
      'Um fio fino de chuva atravessa o vidro de alto a baixo, refletindo a luz distante da rua.',
    deskEcho:
      'Na luz oblíqua da luminária, os veios e marcas antigas da madeira seguem à vista.',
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
    lampGlowRgb: '226, 182, 118',
    specificThoughts: [
      'Enquanto a corda esticava sobre a mesa, o nó permanecia tenso contra a asa da xícara.',
      'Depois do corte seco, as duas pontas caíram imóveis sobre o carvalho.',
      'O Bode limpou a lâmina sem pressa e a devolveu ao bolso antes de voltar à xícara.',
    ],
    windowObservation:
      'As gotas soltam-se da moldura superior e descem inteiras até desaparecer na borda de baixo.',
    deskEcho:
      'O tampo da escrivaninha parece desimpedido sob a luz quieta do quarto.',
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
    lampGlowRgb: '246, 170, 82',
    specificThoughts: [
      'Os degraus de pedra desciam curtos sob o halo amarelo do lampião.',
      'A luz só alcançava dois passos adiante, revelando prateleiras, madeira úmida e silêncio.',
      'O cheiro frio de pedra e terra lá embaixo era firme, sem nenhum sobressalto.',
    ],
    windowObservation:
      'A escuridão atrás da vidraça mostra apenas a profundidade quieta da noite chuvosa.',
    deskEcho:
      'O círculo curto da luminária lembra o alcance exato do lampião pousado sobre o degrau.',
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
    lampGlowRgb: '216, 170, 108',
    specificThoughts: [
      'A cadeira pequena permaneceu encostada à parede desde a primeira manhã, quieta sob a penumbra.',
      'Os pequenos vestígios deixados nas prateleiras e na mesa pareciam pertencer ao mesmo desenho.',
      'Antes de sair, o silêncio junto à porta do porão parecia mais denso do que nas manhãs anteriores.',
    ],
    windowObservation:
      'A chuva desce contínua pela vidraça, num único som grave e constante lá fora.',
    deskEcho:
      'Sob a luminária, o quarto guarda silêncio antes do retorno à cafeteria.',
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
    lampGlowRgb: '238, 204, 146',
    specificThoughts: [
      'Quando o pano escuro caiu do espelho no porão, a superfície devolveu o contorno sem pressa.',
      'O vestígio pousado diante do vidro permaneceu ali mesmo depois de a porta se fechar atrás de mim.',
      'O café esfriou lá em cima, mas o silêncio da casa agora parece diferente do da primeira noite.',
    ],
    windowObservation:
      'A chuva quase cessou. No vidro escuro, o reflexo da sala permanece nítido diante da noite.',
    deskEcho:
      'A luz da luminária repousa calma sobre o caderno aberto na escrivaninha.',
  },
};

const FALLBACK_SPECIFIC_THOUGHTS: readonly [string, string, string] = [
  'A chuva continua lá fora no mesmo passo paciente com que esfriou a xícara.',
  'O silêncio de casa conserva ainda o cheiro discreto de café passado devagar.',
  'Não há pressa em decifrar tudo esta noite; o que importa fica.',
];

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
  lampGlowRgb: string;
  specificThoughts: readonly [string, string, string];
  windowObservation: string;
  deskEcho: string;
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
      lampGlowRgb: '232, 176, 98',
      specificThoughts: FALLBACK_SPECIFIC_THOUGHTS,
      windowObservation: 'As gotas desenham caminhos lentos na vidraça enquanto o quarto descansa.',
      deskEcho: 'A luz baixa da luminária aquece devagar o tampo de madeira.',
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
    lampGlowRgb: profile.lampGlowRgb,
    specificThoughts: profile.specificThoughts,
    windowObservation: profile.windowObservation,
    deskEcho: profile.deskEcho,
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
  const [windowCycleIdx, setWindowCycleIdx] = useState<number>(0);
  const [lampSoftened, setLampSoftened] = useState<boolean>(false);
  const [activeThought, setActiveThought] = useState<{
    text: string;
    source: 'initial' | 'window' | 'lamp';
  } | null>(null);
  const [pageTurnCount, setPageTurnCount] = useState<number>(0);
  const [shareCardOpen, setShareCardOpen] = useState<boolean>(false);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));
  const [imageAspect, setImageAspect] = useState<number>(16 / 9);

  const containerRef = useRef<HTMLElement | null>(null);
  const ambientCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef<boolean>(paused);
  const lampSoftenedRef = useRef<boolean>(lampSoftened);
  const dawnLockRef = useRef<boolean>(false);
  const cancelDawnTimerRef = useRef<(() => void) | null>(null);
  const imageAspectRef = useRef<number>(16 / 9);
  /** Active curved parchment page-turn state driven smoothly at 60fps in the canvas RAF loop */
  const pageTurnAnimRef = useRef<{
    active: boolean;
    elapsedSec: number;
    durationSec: number;
    soundPlayed: boolean;
  }>({ active: false, elapsedSec: 0, durationSec: 1.45, soundPlayed: false });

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

  // Reset cup-specific domestic quiet thoughts cleanly whenever the completed cup changes
  useEffect(() => {
    setWindowCycleIdx(0);
    setLampSoftened(false);
    setActiveThought({
      text: episodeReflection.specificThoughts[0],
      source: 'initial',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world.visit.episodeId]);

  // If the player simply stays in the room without rushing to a new morning, the night deepens naturally
  useEffect(() => {
    if (paused || isDawnTransitioning || persistedMoment !== 'mesa_luminaria') return;
    const cancel = experienceClock.setTimeout(() => {
      if (pausedRef.current || dawnLockRef.current) return;
      onLingerInHome();
      setActiveThought((prev) =>
        prev?.source === 'initial'
          ? {
              text: episodeReflection.specificThoughts[1] ?? episodeReflection.windowObservation,
              source: 'initial',
            }
          : prev
      );
    }, 24000);
    return () => cancel();
  }, [
    paused,
    isDawnTransitioning,
    persistedMoment,
    onLingerInHome,
    episodeReflection.specificThoughts,
    episodeReflection.windowObservation,
  ]);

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
    lampSoftenedRef.current = lampSoftened;
  }, [lampSoftened]);

  useEffect(() => {
    imageAspectRef.current = imageAspect;
  }, [imageAspect]);

  useEffect(() => {
    cafeAudio.startAmbience('home');
    // If browser autoplay policy had suspended Web Audio before arrival, ensure first gentle interaction unlocks rain
    const unlockOnGesture = () => {
      cafeAudio.startAmbience('home');
    };
    window.addEventListener('pointerdown', unlockOnGesture, { once: true, passive: true });
    window.addEventListener('keydown', unlockOnGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
    };
  }, []);

  // Autonomous quiet book page-turning while the protagonist is reading/writing at home
  useEffect(() => {
    pageTurnAnimRef.current = {
      active: false,
      elapsedSec: 0,
      durationSec: 1.45,
      soundPlayed: false,
    };
    if (paused || isDawnTransitioning || !activePlate.bookGeometry) return;

    let cancelled = false;
    let cancelPending: (() => void) | null = null;
    let turnIndex = 0;

    const scheduleNextPageTurn = (delayMs: number) => {
      cancelPending = experienceClock.setTimeout(() => {
        if (cancelled || pausedRef.current || dawnLockRef.current) return;
        turnIndex += 1;
        setPageTurnCount((c) => c + 1);

        if (world.reducedMotion) {
          cafeAudio.playPaperRustle();
        } else {
          pageTurnAnimRef.current = {
            active: true,
            elapsedSec: 0,
            durationSec: 1.45,
            soundPlayed: false,
          };
        }

        // Gently shift quiet reflective thought on alternate page turns without interrupting lamp/window touches
        if (turnIndex % 2 === 0) {
          const thoughtIdx = (turnIndex / 2) % episodeReflection.specificThoughts.length;
          setActiveThought((prev) =>
            prev?.source === 'initial'
              ? {
                  text: episodeReflection.specificThoughts[thoughtIdx],
                  source: 'initial',
                }
              : prev
          );
        }

        const nextWaitMs = 12500 + ((turnIndex * 2300) % 4500);
        scheduleNextPageTurn(nextWaitMs);
      }, delayMs);
    };

    // First quiet page turn arrives after ~7.5 seconds of calm dwelling at the desk/window
    scheduleNextPageTurn(7500);

    return () => {
      cancelled = true;
      cancelPending?.();
    };
  }, [
    paused,
    isDawnTransitioning,
    activePlate.id,
    activePlate.bookGeometry,
    world.reducedMotion,
    episodeReflection.specificThoughts,
  ]);

  // Cancel any pending dawn timer cleanly on unmount
  useEffect(() => {
    return () => {
      cancelDawnTimerRef.current?.();
      cancelDawnTimerRef.current = null;
      dawnLockRef.current = false;
    };
  }, []);

  // Track viewport/container dimensions for exact `object-cover` diegetic hotspot alignment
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

  const projectedWindowRect = useMemo(
    () =>
      projectCoverImageRect(
        activePlate.windowRect,
        containerSize.width,
        containerSize.height,
        imageAspect
      ),
    [activePlate.windowRect, containerSize.width, containerSize.height, imageAspect]
  );

  const projectedLampRect = useMemo(
    () =>
      projectCoverImageRect(
        activePlate.lampRect,
        containerSize.width,
        containerSize.height,
        imageAspect
      ),
    [activePlate.lampRect, containerSize.width, containerSize.height, imageAspect]
  );

  // Clearly visible window-bounded rain sheets, glass droplets & rivulets, breathing brass lamp warmth,
  // indoor dust motes, and autonomous curved parchment book page-turning (honoring paused & reducedMotion)
  useEffect(() => {
    const canvas = ambientCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let elapsed = 0;

    const totalStreaks = Math.max(28, Math.round(activePlate.rainDensity * episodeReflection.rainScale));
    const streaks = Array.from({ length: totalStreaks }, (_, idx) => {
      const near = idx % 5 < 2;
      return {
        u: Math.random(),
        v: Math.random(),
        near,
        len: near ? 20 + Math.random() * 20 : 12 + Math.random() * 14,
        speed: near ? 1.05 + Math.random() * 0.65 : 0.65 + Math.random() * 0.48,
        alpha: near ? 0.36 + Math.random() * 0.32 : 0.18 + Math.random() * 0.2,
        width: near ? 1.25 + Math.random() * 0.55 : 0.85,
      };
    });

    // Wet raindrops clinging & trickling down the window glass with intermittent gravity surges
    const droplets = Array.from({ length: 18 }, () => ({
      u: 0.06 + Math.random() * 0.88,
      v: Math.random(),
      r: 1.3 + Math.random() * 1.65,
      baseSpeed: 0.018 + Math.random() * 0.032,
      wobblePhase: Math.random() * Math.PI * 2,
      surgePhase: Math.random() * Math.PI * 2,
      alpha: 0.38 + Math.random() * 0.3,
      trailLen: 12 + Math.random() * 22,
    }));

    // Subtle raindrop impact glints landing briefly on the dark window glass
    const splashes = Array.from({ length: 10 }, () => ({
      u: 0.06 + Math.random() * 0.88,
      v: 0.06 + Math.random() * 0.88,
      age: Math.random() * 2.4,
      period: 1.2 + Math.random() * 2.2,
      maxR: 1.8 + Math.random() * 1.8,
    }));

    const motes = Array.from({ length: 16 }, () => ({
      u: Math.random(),
      v: Math.random(),
      r: 0.75 + Math.random() * 1.35,
      vu: (Math.random() - 0.5) * 0.018,
      vv: -0.008 - Math.random() * 0.014,
      phase: Math.random() * Math.PI * 2,
    }));

    const projectPoint = (pt: { x: number; y: number }, cw: number, ch: number) => {
      const r = projectCoverImageRect(
        { x: pt.x, y: pt.y, width: 0, height: 0 },
        cw,
        ch,
        imageAspectRef.current
      );
      return { x: r.left, y: r.top };
    };

    const drawBookPageTurn = (cw: number, ch: number, dt: number) => {
      const geom = activePlate.bookGeometry;
      const anim = pageTurnAnimRef.current;
      if (!geom || !anim.active) return;

      if (dt > 0) {
        anim.elapsedSec += dt;
        const progress = anim.elapsedSec / anim.durationSec;
        if (!anim.soundPlayed && progress >= 0.14) {
          anim.soundPlayed = true;
          cafeAudio.playPaperRustle();
        }
        if (progress >= 1) {
          anim.active = false;
          anim.elapsedSec = 0;
          return;
        }
      }

      const progress = anim.elapsedSec / anim.durationSec;
      const frame = computeHomeBookPageTurnFrame(progress);
      if (!frame.active || frame.envelope <= 0.001) return;

      const sTop = projectPoint(geom.spineTop, cw, ch);
      const sBot = projectPoint(geom.spineBottom, cw, ch);
      const lTop = projectPoint(geom.leftOuterTop, cw, ch);
      const lBot = projectPoint(geom.leftOuterBottom, cw, ch);
      const rTop = projectPoint(geom.rightOuterTop, cw, ch);
      const rBot = projectPoint(geom.rightOuterBottom, cw, ch);

      const archLiftPx = Math.max(18, ch * geom.archLiftRatio);
      const tTop = frame.sweep;
      // Bottom corner trails slightly behind top corner for natural flexible paper curl
      const tBot = Math.max(0, Math.min(1, frame.sweep - 0.055 * frame.arch));

      const turnTop = {
        x: rTop.x + (lTop.x - rTop.x) * tTop,
        y: rTop.y + (lTop.y - rTop.y) * tTop - archLiftPx * frame.arch,
      };
      const turnBot = {
        x: rBot.x + (lBot.x - rBot.x) * tBot,
        y: rBot.y + (lBot.y - rBot.y) * tBot - archLiftPx * 0.82 * frame.arch,
      };

      // Curved upper and lower control points for organic bowed parchment leaf
      const ctrlTop = {
        x: (sTop.x + turnTop.x) * 0.5 + (1 - 2 * tTop) * archLiftPx * 0.14,
        y: (sTop.y + turnTop.y) * 0.5 - archLiftPx * 0.46 * frame.arch,
      };
      const ctrlBot = {
        x: (sBot.x + turnBot.x) * 0.5 + (1 - 2 * tBot) * archLiftPx * 0.12,
        y: (sBot.y + turnBot.y) * 0.5 - archLiftPx * 0.36 * frame.arch,
      };

      ctx.save();

      // 1. Soft moving drop-shadow cast beneath the lifting leaf onto the underlying open pages
      const shadowOuterTop = {
        x: rTop.x + (lTop.x - rTop.x) * Math.min(1, tTop + 0.04),
        y: rTop.y + (lTop.y - rTop.y) * Math.min(1, tTop + 0.04) + 2,
      };
      const shadowOuterBot = {
        x: rBot.x + (lBot.x - rBot.x) * Math.min(1, tBot + 0.04),
        y: rBot.y + (lBot.y - rBot.y) * Math.min(1, tBot + 0.04) + 2.5,
      };
      ctx.globalAlpha = frame.shadowAlpha;
      ctx.fillStyle = '#191109';
      ctx.beginPath();
      ctx.moveTo(sTop.x, sTop.y);
      ctx.lineTo(shadowOuterTop.x, shadowOuterTop.y);
      ctx.lineTo(shadowOuterBot.x, shadowOuterBot.y);
      ctx.lineTo(sBot.x, sBot.y);
      ctx.closePath();
      ctx.fill();

      // 2. Curved turning parchment leaf shaded by the room's warm brass lamp
      const leafGrad = ctx.createLinearGradient(
        sTop.x,
        sTop.y,
        (turnTop.x + turnBot.x) * 0.5,
        (turnTop.y + turnBot.y) * 0.5
      );
      leafGrad.addColorStop(0, geom.parchmentShadow);
      leafGrad.addColorStop(0.32, geom.parchmentMid);
      leafGrad.addColorStop(0.68, geom.parchmentLight);
      leafGrad.addColorStop(1, geom.parchmentMid);

      ctx.globalAlpha = 0.9 * frame.envelope;
      ctx.fillStyle = leafGrad;
      ctx.beginPath();
      ctx.moveTo(sTop.x, sTop.y);
      ctx.quadraticCurveTo(ctrlTop.x, ctrlTop.y, turnTop.x, turnTop.y);
      ctx.lineTo(turnBot.x, turnBot.y);
      ctx.quadraticCurveTo(ctrlBot.x, ctrlBot.y, sBot.x, sBot.y);
      ctx.closePath();
      ctx.fill();

      // 3. Faint handwritten sepia manuscript lines curving with the turning sheet
      ctx.globalAlpha = 0.24 * frame.envelope;
      ctx.strokeStyle = '#533C25';
      ctx.lineWidth = 0.85;
      for (let lineIdx = 1; lineIdx <= 4; lineIdx++) {
        const frac = lineIdx / 5;
        const p0x = sTop.x + (sBot.x - sTop.x) * frac;
        const p0y = sTop.y + (sBot.y - sTop.y) * frac;
        const pcx = ctrlTop.x + (ctrlBot.x - ctrlTop.x) * frac;
        const pcy = ctrlTop.y + (ctrlBot.y - ctrlTop.y) * frac;
        const p1x = turnTop.x + (turnBot.x - turnTop.x) * frac;
        const p1y = turnTop.y + (turnBot.y - turnTop.y) * frac;
        // Inset slightly from spine and outer margin so lines look written on the page
        const sx = p0x + (pcx - p0x) * 0.24;
        const sy = p0y + (pcy - p0y) * 0.24;
        const ex = p1x + (pcx - p1x) * 0.22;
        const ey = p1y + (pcy - p1y) * 0.22;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(pcx, pcy, ex, ey);
        ctx.stroke();
      }

      // 4. Warm sunlit edge rim along the outer curling lip of the page
      ctx.globalAlpha = 0.62 * frame.arch * frame.envelope;
      ctx.strokeStyle = '#FFF0CE';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(turnTop.x, turnTop.y);
      ctx.lineTo(turnBot.x, turnBot.y);
      ctx.stroke();

      ctx.restore();
    };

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
      const lampCenterPx = projectCoverImageRect(
        {
          x: activePlate.lampGlowCenter.x,
          y: activePlate.lampGlowCenter.y,
          width: 0.22,
          height: 0.22,
        },
        cw,
        ch,
        imageAspectRef.current
      );

      // 1. Multi-layer exterior falling rain & creeping glass droplets clipped strictly to the window pane
      ctx.save();
      ctx.beginPath();
      ctx.rect(windowPx.left, windowPx.top, windowPx.width, windowPx.height);
      ctx.clip();
      ctx.globalCompositeOperation = 'screen';
      ctx.lineCap = 'round';

      // 1a. Exterior diagonal falling rain sheets (near + far depth tiers)
      for (const s of streaks) {
        if (dt > 0) {
          s.v += s.speed * dt;
          s.u -= s.speed * episodeReflection.rainSlant * 0.28 * dt;
          if (s.v > 1.08) {
            s.v = -0.08;
            s.u = Math.random();
          }
          if (s.u < -0.05) s.u += 1.1;
        }
        const px = windowPx.left + s.u * windowPx.width;
        const py = windowPx.top + s.v * windowPx.height;
        ctx.lineWidth = s.width;
        ctx.strokeStyle = `rgba(${activePlate.rainRgb}, ${s.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - s.len * (episodeReflection.rainSlant + 0.08), py + s.len);
        ctx.stroke();
      }

      // 1b. Transient raindrop impacts landing on the glass pane
      for (const sp of splashes) {
        if (dt > 0) {
          sp.age += dt;
          if (sp.age >= sp.period) {
            sp.age = 0;
            sp.u = 0.06 + Math.random() * 0.88;
            sp.v = 0.06 + Math.random() * 0.88;
          }
        }
        if (sp.age < 0.42) {
          const p = sp.age / 0.42;
          const sx = windowPx.left + sp.u * windowPx.width;
          const sy = windowPx.top + sp.v * windowPx.height;
          const r = 0.6 + sp.maxR * Math.sin(p * Math.PI * 0.5);
          const a = (1 - p) * 0.46;
          ctx.strokeStyle = `rgba(232, 242, 255, ${a.toFixed(3)})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 1c. Glass-clinging raindrops & meandering wet rivulets running down the glass
      for (const d of droplets) {
        if (dt > 0) {
          const surge = Math.pow(0.5 + 0.5 * Math.sin(elapsedSec * 1.15 + d.surgePhase), 2.2);
          d.v += d.baseSpeed * (0.28 + 1.45 * surge) * dt;
          if (d.v > 1.05) {
            d.v = -0.03;
            d.u = 0.06 + Math.random() * 0.88;
          }
        }
        const wobble = Math.sin(elapsedSec * 0.85 + d.wobblePhase) * 1.8;
        const dx = windowPx.left + d.u * windowPx.width + wobble;
        const dy = windowPx.top + d.v * windowPx.height;

        // Thin meandering wet streak behind the sliding droplet
        ctx.lineWidth = Math.max(0.75, d.r * 0.5);
        ctx.strokeStyle = `rgba(${activePlate.rainRgb}, ${(d.alpha * 0.42).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(dx - wobble * 0.35, dy - d.trailLen);
        ctx.quadraticCurveTo(dx + wobble * 0.25, dy - d.trailLen * 0.45, dx, dy);
        ctx.stroke();

        // Translucent bead body
        ctx.fillStyle = `rgba(${activePlate.rainRgb}, ${d.alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(dx, dy, d.r * 0.88, d.r * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();

        // Crisp lower-rim specular glint catching outdoor/lamp light
        ctx.fillStyle = `rgba(245, 250, 255, ${(d.alpha * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(dx + d.r * 0.18, dy + d.r * 0.34, Math.max(0.55, d.r * 0.34), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 1d. Ultra-subtle curtain-edge breeze sway along the side drapes framing the rainy window
      const curtainSwayPx = Math.sin(elapsedSec * 0.42) * 3.5 + Math.sin(elapsedSec * 0.19) * 1.8;
      const drapeW = Math.max(24, windowPx.width * 0.14);
      ctx.save();
      const leftDrapeGrad = ctx.createLinearGradient(
        windowPx.left - drapeW * 0.4,
        windowPx.top,
        windowPx.left + drapeW + curtainSwayPx,
        windowPx.top
      );
      leftDrapeGrad.addColorStop(0, 'rgba(10, 11, 16, 0.24)');
      leftDrapeGrad.addColorStop(0.55, 'rgba(22, 20, 24, 0.08)');
      leftDrapeGrad.addColorStop(1, 'rgba(22, 20, 24, 0)');
      ctx.fillStyle = leftDrapeGrad;
      ctx.beginPath();
      ctx.moveTo(windowPx.left - drapeW * 0.35, windowPx.top);
      ctx.quadraticCurveTo(
        windowPx.left + drapeW * 0.6 + curtainSwayPx,
        windowPx.top + windowPx.height * 0.52,
        windowPx.left + drapeW * 0.9 + curtainSwayPx * 1.4,
        windowPx.top + windowPx.height
      );
      ctx.lineTo(windowPx.left - drapeW * 0.35, windowPx.top + windowPx.height);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 2. Autonomous curved parchment book page-turning (synced precisely to the painted open book)
      drawBookPageTurn(cw, ch, dt);

      // 3. Subtle breathing warm brass lamp halo modulated per cup & lamp softness toggle
      const lampRadius = Math.max(90, lampCenterPx.width * 0.95);
      const lampPulse = 0.5 + 0.5 * Math.sin(elapsedSec * 0.72);
      const lampIntensity =
        (activePlate.id === 'madrugada_mesa' ? 0.075 : 0.145) *
        (lampSoftenedRef.current ? 0.52 : 1.0) *
        (0.86 + 0.14 * lampPulse);
      const grad = ctx.createRadialGradient(
        lampCenterPx.left,
        lampCenterPx.top,
        lampRadius * 0.06,
        lampCenterPx.left,
        lampCenterPx.top,
        lampRadius
      );
      grad.addColorStop(0, `rgba(${episodeReflection.lampGlowRgb}, ${lampIntensity.toFixed(3)})`);
      grad.addColorStop(
        0.48,
        `rgba(${episodeReflection.lampGlowRgb}, ${(lampIntensity * 0.36).toFixed(3)})`
      );
      grad.addColorStop(1, `rgba(${episodeReflection.lampGlowRgb}, 0)`);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lampCenterPx.left, lampCenterPx.top, lampRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 4. Soft indoor dust motes drifting strictly inside illuminated lamp/morning areas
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
        const shimmer =
          (lampSoftenedRef.current ? 0.055 : 0.085) +
          0.06 * Math.sin(elapsedSec * 0.85 + m.phase);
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
    activePlate.rainRgb,
    activePlate.windowRect,
    activePlate.dustRect,
    activePlate.bookGeometry,
    activePlate.lampGlowCenter,
    episodeReflection.rainScale,
    episodeReflection.rainSlant,
    episodeReflection.dustTint,
    episodeReflection.lampGlowRgb,
    world.reducedMotion,
    imageAspect,
  ]);

  const handleInspectWindow = useCallback(() => {
    if (paused || dawnLockRef.current || isDawnTransitioning) return;
    cafeAudio.playMaterialTouch('brass_glass');
    setUnavailableMessage(null);
    if (persistedMoment === 'mesa_luminaria') {
      onLingerInHome();
    }
    const pool = [episodeReflection.windowObservation, ...episodeReflection.specificThoughts];
    const nextText = pool[windowCycleIdx % pool.length];
    setWindowCycleIdx((idx) => idx + 1);
    setActiveThought({ text: nextText, source: 'window' });
  }, [
    paused,
    isDawnTransitioning,
    persistedMoment,
    onLingerInHome,
    episodeReflection,
    windowCycleIdx,
  ]);

  const handleTouchLamp = useCallback(() => {
    if (paused || dawnLockRef.current || isDawnTransitioning) return;
    cafeAudio.playLampSwitch();
    setUnavailableMessage(null);
    setLampSoftened((prev) => {
      const nextSoft = !prev;
      setActiveThought({
        text: nextSoft ? episodeReflection.deskEcho : episodeReflection.specificThoughts[1],
        source: 'lamp',
      });
      return nextSoft;
    });
  }, [paused, isDawnTransitioning, episodeReflection]);

  const handleOpenNotes = useCallback(() => {
    if (paused || dawnLockRef.current || isDawnTransitioning) return;
    cafeAudio.playMaterialTouch('paper');
    setUnavailableMessage(null);
    onOpenDomesticNotebook();
  }, [paused, isDawnTransitioning, onOpenDomesticNotebook]);

  const handleNewMorning = useCallback(() => {
    if (paused) return;
    if (isDawnTransitioning) {
      cancelDawnTimerRef.current?.();
      cancelDawnTimerRef.current = null;
      onReturnNextMorning();
      return;
    }
    if (dawnLockRef.current) return;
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
      data-home-lamp-softened={lampSoftened ? 'true' : 'false'}
      data-book-page-turn-count={pageTurnCount}
      data-completed-episode={world.visit.episodeId}
      data-pending-next={world.visit.pendingNextEpisodeId ?? 'none'}
      aria-label="O Recolhimento — Em casa"
      className="relative h-screen w-screen overflow-hidden bg-[#101218] text-[#E6D6BC] flex flex-col justify-end select-none"
    >
      {/* Crossfading 16:9 Full-Screen Painterly Domestic Compositions */}
      {HOME_PLATES.map((plate) => {
        const isCurrent = plate.id === activePlate.id;
        const lampFilterAdj = lampSoftened ? 'brightness(0.89) contrast(1.04)' : '';
        const combinedFilter = [plate.lightFilter, episodeReflection.lightModifier, lampFilterAdj]
          .filter(Boolean)
          .join(' ');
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
              world.reducedMotion ? '' : 'transition-all duration-1000 ease-in-out'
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

      {/* Measured Bottom Atmospheric Scrim (sits below animated rain/page-turn canvas and below footer text) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-[9]"
        style={{
          background:
            'linear-gradient(to top, rgba(12, 14, 19, 0.94) 0%, rgba(12, 14, 19, 0.56) 32%, rgba(12, 14, 19, 0.12) 66%, rgba(12, 14, 19, 0.24) 100%)',
        }}
      />

      {/* Window-Bounded Falling Rain, Glass Rivulets, Autonomous Book Page-Turn, Lamp Glow, & Dust Motes */}
      <canvas
        ref={ambientCanvasRef}
        className="absolute inset-0 h-full w-full pointer-events-none z-[11]"
        aria-hidden="true"
      />

      {/* Diegetic Rainy Windowpane Region — Quiet Cup-Specific Observation */}
      <button
        type="button"
        data-testid="home-window-hotspot"
        aria-label="Observar a chuva na vidraça"
        title="Olhar a vidraça"
        disabled={controlsBlocked}
        tabIndex={controlsBlocked ? -1 : 0}
        aria-hidden={controlsBlocked}
        onClick={handleInspectWindow}
        className={`group absolute z-[18] rounded-sm bg-transparent border-0 transition-all duration-300 focus:outline-none ${
          controlsBlocked
            ? 'pointer-events-none'
            : 'cursor-pointer hover:bg-[#BFD4EA]/6 focus-visible:ring-1 focus-visible:ring-[#BFD4EA]/40'
        }`}
        style={{
          left: `${projectedWindowRect.left}px`,
          top: `${projectedWindowRect.top}px`,
          width: `${projectedWindowRect.width}px`,
          height: `${projectedWindowRect.height}px`,
        }}
      >
        <span className="sr-only">Observar a chuva na vidraça</span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 text-[11px] tracking-[0.12em] uppercase text-[#DCE7F2] bg-[#14161D]/82 border border-[#9EB6CE]/25 rounded-sm opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 whitespace-nowrap"
        >
          Olhar a vidraça
        </span>
      </button>

      {/* Diegetic Brass Lamp Region — Gentle Warmth Shift & Tactile Desk Echo */}
      <button
        type="button"
        data-testid="home-lamp-hotspot"
        aria-label={lampSoftened ? 'Reavivar a luz da luminária' : 'Suavizar a luz da luminária'}
        title={lampSoftened ? 'Reavivar luminária' : 'Suavizar luminária'}
        disabled={controlsBlocked}
        tabIndex={controlsBlocked ? -1 : 0}
        aria-hidden={controlsBlocked}
        onClick={handleTouchLamp}
        className={`group absolute z-[19] rounded-sm bg-transparent border-0 transition-all duration-300 focus:outline-none ${
          controlsBlocked
            ? 'pointer-events-none'
            : 'cursor-pointer hover:bg-[#E7C992]/8 hover:shadow-[0_0_24px_rgba(231,201,146,0.16)] focus-visible:ring-1 focus-visible:ring-[#E7C992]/45'
        }`}
        style={{
          left: `${projectedLampRect.left}px`,
          top: `${projectedLampRect.top}px`,
          width: `${projectedLampRect.width}px`,
          height: `${projectedLampRect.height}px`,
        }}
      >
        <span className="sr-only">Tocar a luminária sobre a mesa</span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 text-[11px] tracking-[0.12em] uppercase text-[#EFE3CE] bg-[#14161D]/84 border border-[#B17D43]/28 rounded-sm opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 whitespace-nowrap"
        >
          {lampSoftened ? 'Reavivar luz' : 'Luminária'}
        </span>
      </button>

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
          paused ? 'pointer-events-none' : ''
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

          {activeThought && !unavailableMessage && !isDawnTransitioning && (
            <p
              key={activeThought.text}
              data-testid="home-specific-thought"
              data-thought-source={activeThought.source}
              className="text-xs sm:text-sm italic text-[#CFC0A8]/90 border-l border-[#B17D43]/32 pl-3 max-w-xl"
            >
              “{activeThought.text}”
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

        {/* 2. Central Domestic Personal Notebook Band — Free Private Reflection, Never an Evaluation Form */}
        <div
          data-testid="home-private-notes-band"
          className="mt-4 px-4 py-3.5 rounded-sm bg-[#141720]/74 border border-[#B17D43]/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-center sm:text-left shadow-[0_8px_26px_rgba(0,0,0,0.42)]"
        >
          <div className="space-y-1 min-w-0">
            <p className="text-[10px] tracking-[0.22em] uppercase text-[#D8B579]/88">
              Caderno pessoal · Escrita livre
            </p>
            <p className="text-xs sm:text-[13px] text-[#E3D6C0]/92 leading-relaxed max-w-xl">
              {playerNoteForEpisode.hasNote
                ? playerNoteForEpisode.excerpt
                  ? `“${playerNoteForEpisode.excerpt}”`
                  : 'Você guardou traços pessoais desta manhã no caderno.'
                : 'O caderno repousa aberto sobre a mesa — um espaço privado para anotar o que ficar, ou seguir em silêncio.'}
            </p>
          </div>

          <button
            type="button"
            data-testid="home-revisit-notes-btn"
            disabled={controlsBlocked}
            tabIndex={controlsBlocked ? -1 : 0}
            onClick={handleOpenNotes}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#FAF1E0] bg-[#212531]/92 hover:bg-[#2B303F] border border-[#D8B579]/45 rounded-sm transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap shrink-0 shadow-[0_4px_16px_rgba(0,0,0,0.4)]"
          >
            <BookOpen className="w-4 h-4 text-[#D8B579]" />
            {playerNoteForEpisode.hasNote ? 'Abrir meu caderno' : 'Abrir o caderno'}
          </button>
        </div>

        {/* 3. Quiet Continuation & Secondary Domestic Utilities */}
        <nav
          aria-label="Ações do recolhimento"
          className="mt-4 pt-3 border-t border-[#B17D43]/14 flex flex-wrap items-center justify-center sm:justify-between gap-3"
        >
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
            className="inline-flex items-center gap-1.5 px-1.5 py-1.5 text-[10px] tracking-[0.12em] uppercase text-[#9E8F79]/65 hover:text-[#D8B579]/90 transition-colors cursor-pointer disabled:opacity-40"
          >
            <ImageIcon className="w-3 h-3 opacity-75" />
            Cartão desta xícara
          </button>

          <button
            type="button"
            data-testid="home-new-morning-btn"
            disabled={paused}
            tabIndex={paused ? -1 : 0}
            onClick={handleNewMorning}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-medium text-[#14161B] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Sunrise className="w-4 h-4" />
            {isDawnTransitioning ? 'Entrar na nova manhã agora' : 'Uma nova manhã'}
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
