import { distanceBetween } from './simulation';
import {
  EpisodeId,
  PerspectiveId,
  PortalCupId,
  PortalId,
  TableSimulationSnapshot,
  WorldState,
} from './types';

export interface PortalDefinition {
  id: PortalId;
  roman: 'I' | 'II' | 'III';
  title: string;
  rangeLabel: string;
  subtitle: string;
  summary: string;
  partial?: boolean;
  episodeIds: EpisodeId[];
}

export interface EpisodeDefinition {
  id: EpisodeId;
  portalId: PortalId;
  kind: 'xicara' | 'ruptura';
  codeLabel: string;
  title: string;
  perspective: PerspectiveId;
  /** Trecho original da obra */
  originalQuote: string;
  /** Selo original (usado nas Câmaras Liminares — Rupturas I e II) */
  seal?: string;
  /** Base literária resumida */
  literaryBase: string;
  /** No jogo: situação vivida na cafeteria */
  situation: string;
  /** Gesto sugerido (sempre opcional e não punitivo) */
  gesturePrompt: string;
  /** Ação principal contextual na cena (quando há gatilho direto além de arrastar/girar) */
  primaryActionLabel?: string;
  /** Alternativa igualmente legítima e sem julgamento (Regra de Adaptação) */
  secondaryActionLabel?: string;
  secondaryOutcome?: string;
  /** Acontecimento e saída */
  outcome: string;
  /** Continuidade e vestígio conservado no mundo */
  continuity: string;
  vestigeTitle: string;
  vestigeNote: string;
}

export const HOUSE_RULES_019: readonly string[] = [
  'Não sentir sem motivo claro.',
  'Responder antes de silenciar.',
  'Manter a mesa idêntica à chegada.',
  'Explicar o cansaço antes de sentar.',
  'Adoçar tudo o que incomoda à primeira vista.',
  'Nunca deixar uma xícara fora do centro do pires.',
];

export interface Ruptura1ObjectOption {
  id: string;
  label: string;
  reflection: string;
}

export const RUPTURA1_OBJECTS: readonly Ruptura1ObjectOption[] = [
  {
    id: 'xicara_rachada',
    label: 'Xícara Rachada',
    reflection:
      'No espelho escurecido, a lasca na borda não some — brilha como linha de memória que ainda segura café quente.',
  },
  {
    id: 'frasco_medo',
    label: 'Frasco Medo',
    reflection:
      'A etiqueta escrita à mão aparece nítida no vidro frio. Nomeado, o vapor dentro do frasco deixa de ocupar a sala inteira.',
  },
  {
    id: 'guardanapo_rasgado',
    label: 'Guardanapo Rasgado',
    reflection:
      'O papel ainda guarda a mancha espalhada pelo açúcar. A polidez que escondia a dor ficou pequena demais para o reflexo.',
  },
  {
    id: 'faca_limpa',
    label: 'Faca Limpa',
    reflection:
      'O espelho devolve a corda já cortada ao lado da lâmina seca: ferramenta na mesa, nunca trono no centro.',
  },
  {
    id: 'lamparina',
    label: 'Lamparina',
    reflection:
      'A chama pequena não apaga o escuro do porão — apenas desenha o primeiro degrau sem mentir sobre o resto.',
  },
  {
    id: 'pano_escuro',
    label: 'Pano Escuro',
    reflection:
      'O tecido manchado lembra que filtrar a luz excessiva permitiu distinguir o rosto atrás do brilho.',
  },
  {
    id: 'cadeira_vazia',
    label: 'Cadeira Vazia',
    reflection:
      'O assento adulto permanece desocupado no vidro. Dar lugar não exigiu entregar o trono nem forçar uma presença.',
  },
  {
    id: 'sal',
    label: 'Linha de Sal',
    reflection:
      'Os cristais finos marcam contorno sem erguer muralha. A porta continua entreaberta, e a respiração segue calma.',
  },
  {
    id: 'gota_cafe',
    label: 'Gota de Café Seco',
    reflection:
      'Uma pequena marca escura sobre a madeira. O tempo passou por aqui e deixou rastro antes de qualquer explicação.',
  },
  {
    id: 'silencio',
    label: 'Observar em silêncio',
    reflection:
      'Você não pousa nenhum objeto. Apenas olha o vidro escurecido e reconhece: “eu vi”. O silêncio basta como travessia.',
  },
];

export const PORTALS: readonly PortalDefinition[] = [
  {
    id: 'portal_1',
    roman: 'I',
    title: 'Portal I — Luz e Sombra',
    rangeLabel: '001–017 · Ruptura I',
    subtitle: 'O que em mim ainda vive no porão?',
    summary:
      'Reconhecer o oculto: luz, reflexo, nomeação, presença, limite, ferramenta e descida. A Ruptura I reúne os vestígios e abre a reação de controle do Portal II.',
    episodeIds: [
      '001',
      '002',
      '003',
      '004',
      '005',
      '006',
      '007',
      '008',
      '009',
      '010',
      '011',
      '012',
      '013',
      '014',
      '015',
      '016',
      '017',
      'ruptura_1',
    ],
  },
  {
    id: 'portal_2',
    roman: 'II',
    title: 'Portal II — Ordem e Caos',
    rangeLabel: '018–034 · Ruptura II',
    subtitle: 'Da ordem defensiva à ordem viva',
    summary:
      'Alinhamento, regras, preparo, marcas, reparação, circulação, respeito ao outro, regulação e mudança espacial. A Ruptura II desloca a casa inteira.',
    episodeIds: [
      '018',
      '019',
      '020',
      '021',
      '022',
      '023',
      '024',
      '025',
      '026',
      '027',
      '028',
      '029',
      '030',
      '031',
      '032',
      '033',
      '034',
      'ruptura_2',
    ],
  },
  {
    id: 'portal_3',
    roman: 'III',
    title: 'Portal III — Razão e Intuição',
    rangeLabel: '035–036 (Parcial)',
    subtitle: 'Entre o pressentimento e a prova',
    summary:
      'O som percebido antes da explicação e o calor que se perde durante a análise. O restante deste portal permanece em elaboração.',
    partial: true,
    episodeIds: ['035', '036'],
  },
];

export const EPISODE_ORDER: readonly EpisodeId[] = PORTALS.flatMap((p) => p.episodeIds);

export const EPISODES: readonly EpisodeDefinition[] = [
  // ─── PORTAL I — LUZ E SOMBRA (001–017) ────────────────────────────
  {
    id: '001',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '001',
    title: 'O Porão da Luz',
    perspective: 'mesa',
    originalQuote: 'Sou aquilo que você aprendeu a temer antes de conhecer.',
    literaryBase:
      'A chegada sem placa; o Bode passa café, o vapor desenha uma escada e uma porta estreita é percebida ao fundo.',
    situation:
      'Recebida a primeira xícara, o vapor quente sobe sobre a madeira e desenha o contorno breve de uma escada apontando para uma porta estreita ao fundo.',
    gesturePrompt:
      'Arraste a xícara quente sobre a Mesa Viva e observe a forma da escada no vapor — ou contemple o fundo da sala.',
    primaryActionLabel: 'Observar a escada no vapor',
    outcome:
      'A porta ao fundo torna-se ponto de observação, ainda sem descida. Beber, conversar ou permanecer são igualmente possíveis.',
    continuity: 'Porta reconhecida; primeira xícara e referência visual à escada.',
    vestigeTitle: 'Escada no Vapor',
    vestigeNote: 'O vapor da primeira xícara desenhou a escada e revelou a porta estreita ao fundo.',
  },
  {
    id: '002',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '002',
    title: 'A Máscara da Luz',
    perspective: 'mesa',
    originalQuote: 'Máscara também brilha quando está bem polida.',
    literaryBase:
      'Lâmpada branca excessiva; rosto aparentemente sereno no café e sorriso tenso na colher polida. O Bode usa um pano para reduzir a luz.',
    situation:
      'Sob brilho excessivo, o café mostra um rosto sereno enquanto a colher polida devolve um sorriso tenso.',
    gesturePrompt:
      'Gire a colher, ou filtre a luz posicionando o Pano Bordô junto à Vela (ou apague a chama) para comparar luz direta e filtrada.',
    outcome:
      'Com o brilho reduzido, o rosto torna-se distinguível e o sorriso tenso cede lugar ao contraste real.',
    continuity: 'Pano escuro manchado; colher; descoberta de contraste útil na 006 e 016.',
    vestigeTitle: 'Contraste Filtrado',
    vestigeNote: 'Reduzir o brilho excessivo com o pano permitiu distinguir aparência e reflexo.',
  },
  {
    id: '003',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '003',
    title: 'O Nome no Escuro',
    perspective: 'bancada',
    originalQuote: 'Então alguma coisa em você vai parar de usar máscara para ser ouvida.',
    literaryBase:
      'Frascos sem rótulo, quadro negro com palavras apagadas e xícara rachada. Ao abrir um frasco, Medo reaparece.',
    situation:
      'Na Bancada, frascos escuros sem rótulo repousam diante do quadro negro apagado. Ao abrir um deles, a palavra “Medo” retorna no giz.',
    gesturePrompt:
      'Prepare e batize uma infusão na Bancada ou abra o frasco escuro para que o Bode o rotule como “Medo”.',
    primaryActionLabel: 'Abrir frasco e rotular “Medo”',
    outcome:
      'A palavra Medo permanece no quadro e o Bode etiqueta o frasco sem avaliar ninguém. A porta ao fundo ganha nitidez.',
    continuity: 'Frasco Medo, rachadura e registro; retorna na 016, 017 e Ruptura I.',
    vestigeTitle: 'Frasco Medo',
    vestigeNote: 'O frasco recebeu seu nome sem disfarce e a palavra permaneceu legível no quadro.',
  },
  {
    id: '004',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '004',
    title: 'A Sombra no Outro',
    perspective: 'mesa',
    originalQuote: 'Culpa é palavra fácil. Espelho dá mais trabalho.',
    literaryBase:
      'Duas xícaras, cadeira vazia à frente e gato preto. A segunda bebida reflete rostos em vez do teto.',
    situation:
      'Com a xícara próxima ao espelho e a cadeira vazia à frente, o reflexo alterna rostos desprezados, invejados e traços do próprio visitante.',
    gesturePrompt:
      'Na Mesa Viva, aproxime e gire a Xícara junto ao Espelho de Latão para comparar os reflexos sem confundir procedências.',
    outcome:
      'As imagens passam pela superfície escura sem acusar ninguém; distinguir o que é reflexo exige mais cuidado do que culpar.',
    continuity: 'Segunda xícara, cadeira vazia adulta e presença felina; prepara a 009.',
    vestigeTitle: 'Reflexos Comparados',
    vestigeNote: 'Comparar duas superfícies revelou que semelhança e projeção não são a mesma coisa.',
  },
  {
    id: '005',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '005',
    title: 'A Bondade como Máscara',
    perspective: 'mesa',
    originalQuote: 'Açúcar depois da verdade é tempero. Antes dela, é esconderijo.',
    literaryBase:
      'Açúcar pegajoso, guardanapo que espalha a mancha, quadro com Sim e mesa baixa com outro guardanapo imaculado.',
    situation:
      'Açúcar pegajoso cobre parte da madeira enquanto o guardanapo apenas espalha a mancha. As linhas no quadro guardam um “Sim” automático.',
    gesturePrompt:
      'Arraste o Pano sobre o açúcar na Mesa Viva (ou use o botão abaixo) e apague as linhas. Depois, decida livremente se adoça o café.',
    primaryActionLabel: 'Passar guardanapo e limpar o quadro',
    secondaryActionLabel: 'Adoçar o café depois da limpeza',
    secondaryOutcome:
      'Você escolheu adoçar depois de ver a madeira limpa. O Bode apenas assente: açúcar depois da verdade não é erro.',
    outcome:
      'O quadro fica escuro, o guardanapo rasgado permanece como marca e o açucareiro segue disponível sem julgamento.',
    continuity: 'Guardanapo rasgado e prenúncio da mesa baixa retomado na 022.',
    vestigeTitle: 'Guardanapo Rasgado',
    vestigeNote: 'O açúcar espalhado e o quadro apagado separaram polidez automática de escolha.',
  },
  {
    id: '006',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '006',
    title: 'A Sombra do Iluminado',
    perspective: 'mesa',
    originalQuote: 'Disciplina não é mutilar o fogo. É construir uma lareira.',
    literaryBase:
      'Xícara branca de interior escuro, espelho manchado e música que repete um arranhão. A porcelana estala sem quebrar.',
    situation:
      'A porcelana clara retém café negro por dentro; sob o vapor quente, o espelho manchado revela marcas invisíveis a seco.',
    gesturePrompt:
      'Na Mesa Viva, mantenha a xícara quente junto ao Espelho de Latão até o vapor revelar a inscrição, e segure o calor sem pressa.',
    outcome:
      'Uma fissura fina estala na porcelana sem parti-la; o arranhão do disco cessa e o calor continua presente.',
    continuity: 'Espelho manchado e xícara de contraste; calor como propriedade reutilizável.',
    vestigeTitle: 'Lareira e Contraste',
    vestigeNote: 'Exterior claro e interior escuro coexistiram no vapor sem precisar apagar o fogo.',
  },
  {
    id: '007',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '007',
    title: 'A Porta do Porão',
    perspective: 'limiar',
    originalQuote: 'A sombra não arromba a casa quando encontra uma porta.',
    literaryBase:
      'Porta úmida no fundo, faca sendo afiada, café sob tampa preta e chave enferrujada.',
    situation:
      'No Limiar, a porta úmida aguarda diante da chave enferrujada e da tampa preta sobre o vapor. A descida completa só virá na 016.',
    gesturePrompt:
      'Aproxime-se da Porta do Porão com a chave enferrujada para sentir o trinco ceder — ou recue, se preferir não abrir ainda.',
    primaryActionLabel: 'Experimentar a chave na porta',
    secondaryActionLabel: 'Recuar sem abrir ainda',
    secondaryOutcome:
      'Você recua um passo com a chave nas mãos. A porta permanece reconhecida como limite acessível, sem obrigar descida.',
    outcome:
      'A maçaneta gira discretamente e a passagem torna-se acessível para observação, não como prêmio, mas como limite.',
    continuity: 'Chave enferrujada e tampa; passagem reconhecida para a 016.',
    vestigeTitle: 'Chave da Soleira',
    vestigeNote: 'A porta do porão foi reconhecida como acesso possível, respeitando o direito de recuar.',
  },
  {
    id: '008',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '008',
    title: 'O Café Amargo',
    perspective: 'bancada',
    originalQuote: 'Então não beba como quem entendeu.',
    literaryBase:
      'A mesa contém apenas café sem açúcar; o protagonista encontra o amargo antes de explicá-lo.',
    situation:
      'Sobre o balcão há apenas café escuro, sem açúcar nem ornamento. O amargo chega antes de qualquer explicação.',
    gesturePrompt:
      'Prove o primeiro gole puro sem convertê-lo em lição, ou examine o vapor em silêncio.',
    primaryActionLabel: 'Provar o café amargo puro',
    secondaryActionLabel: 'Pedir outra bebida depois',
    secondaryOutcome:
      'Depois de conhecer o amargo, você pede outra infusão. Nenhuma nota ou reprovação acompanha a escolha.',
    outcome:
      'O amargo não se transforma em cura mágica — apenas é conhecido tal como chegou à xícara.',
    continuity: 'Possibilidade de conhecer uma bebida antes de modificá-la.',
    vestigeTitle: 'Gole sem Explicação',
    vestigeNote: 'O amargo foi sentido antes de ser corrigido ou transformado em discurso.',
  },
  {
    id: '009',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '009',
    title: 'A Cadeira Vazia',
    perspective: 'sala',
    originalQuote: 'Dar cadeira não é entregar o trono.',
    literaryBase:
      'Cadeira vazia adulta agora ao lado, duas xícaras; o Bode serve a segunda e a cadeira range.',
    situation:
      'Uma cadeira vazia adulta repousa ao lado da mesa enquanto o Bode serve uma segunda xícara. Ninguém é obrigado a sentar-se.',
    gesturePrompt:
      'Na Sala, disponha a Cadeira Vazia adulta junto à mesa e deixe a segunda xícara disponível (distinta da Cadeira Pequena voltada à parede).',
    primaryActionLabel: 'Disponibilizar a Cadeira Vazia adulta',
    outcome:
      'A segunda bebida esfria devagar; a cadeira range levemente e integra a sala sem exigir presença forçada.',
    continuity: 'Lugar adicional adulto persistente; prepara a porta baixa atrás da cadeira na 010.',
    vestigeTitle: 'Cadeira Vazia Adulta',
    vestigeNote: 'Um lugar ficou disponível à mesa sem posse nem pressa; a Cadeira Pequena segue voltada à parede.',
  },
  {
    id: '010',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '010',
    title: 'A Voz Atrás da Porta',
    perspective: 'limiar',
    originalQuote: 'Está dizendo onde dói.',
    literaryBase:
      'Porta baixa atrás da cadeira; a voz diz Não, Chega e Eu avisei. O café diante da passagem diminui sozinho.',
    situation:
      'Por trás da porta baixa, fragmentos de voz se distinguem da chuva: “Não.” “Chega.” “Eu avisei.” O café na soleira diminui sozinho.',
    gesturePrompt:
      'Escute os fragmentos atrás da porta e, se desejar, anote a frase incompleta no guardanapo — sem obrigação de responder.',
    primaryActionLabel: 'Escutar e guardar o fragmento',
    secondaryActionLabel: 'Voltar à mesa enquanto a voz segue',
    secondaryOutcome:
      'Você distingue escutar de responder e retorna à mesa. A voz e a porta permanecem, intactas.',
    outcome:
      'O nível do café diante da porta baixa sem gesto humano. Escutar sem se defender já conserva a informação.',
    continuity: 'Guardanapo com frase incompleta; voz e porta persistem.',
    vestigeTitle: 'Voz Escutada',
    vestigeNote: 'Os fragmentos “Não. Chega. Eu avisei.” foram preservados sem exigir confissão.',
  },
  {
    id: '011',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '011',
    title: 'O Animal Ferido',
    perspective: 'mesa',
    originalQuote: 'Deixe a água onde está.',
    literaryBase:
      'Três marcas de sangue seco, olhos e pata atrás da porta; tigela de água e pano limpo.',
    situation:
      'Olhos atentos observam da margem escura da mesa. Aproximações bruscas ou luz forte demais fazem a presença recuar.',
    gesturePrompt:
      'Na Mesa Viva, aproxime o Pano da Xícara (ou Planta úmida) mantendo a Vela afastada ou apagada, e deixe espaço.',
    primaryActionLabel: 'Deixar água, pano e recuar um passo',
    outcome:
      'Quando encontra espaço sem controle, o animal fareja, lambe a borda e bebe por iniciativa própria.',
    continuity: 'Tigela, pano e respiração silenciosa presentes na 012.',
    vestigeTitle: 'Água sem Controle',
    vestigeNote: 'Criar condições e recuar permitiu ao animal beber sem domesticação nem força.',
  },
  {
    id: '012',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '012',
    title: 'A Raiva que Guardava o Limite',
    perspective: 'mesa',
    originalQuote: 'A raiva costuma chegar tarde quando o limite foi ignorado cedo.',
    literaryBase:
      'Linha de sal entre a xícara e a cadeira; fósforos acesos e apagados pelo Bode. A voz reaparece sem gritar.',
    situation:
      'Entre a xícara e a cadeira, o sal e a chama compõem uma fronteira clara — não para expulsar, mas para delimitar.',
    gesturePrompt:
      'Na Mesa Viva, com a Vela acesa, trace a linha de sal ao redor da chama e observe a parada limpa do limite.',
    primaryActionLabel: 'Traçar linha de sal e fogo',
    outcome:
      'A passagem continua aberta e o animal respira em paz. A fronteira delimita esta cena sem virar muralha ou combate.',
    continuity: 'Linha de sal mantida para 013; distinção entre fronteira e expulsão.',
    vestigeTitle: 'Linha de Sal',
    vestigeNote: 'Sal e chama definiram contorno firme sem expulsar o que respira do outro lado.',
  },
  {
    id: '013',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '013',
    title: 'O Primeiro Não',
    perspective: 'sala',
    originalQuote: 'Para ouvir um não antes de justificá-lo.',
    literaryBase:
      'Sino de metal, guardanapo com Não e açucareiro. A voz atrás da porta diz que não quer.',
    situation:
      'Um sino de metal repousa ao lado do açucareiro e de um guardanapo marcado com “Não”. A voz murmura: “Hoje não.”',
    gesturePrompt:
      'Toque o sino de metal para interromper o gesto automático de adoçar — ou pouse o açucareiro livremente.',
    primaryActionLabel: 'Tocar o sino e pousar o açucareiro',
    secondaryActionLabel: 'Usar o açucareiro depois',
    secondaryOutcome:
      'O sino ainda marca a possibilidade de pausa. Nenhuma escolha aqui registra virtude ou falha.',
    outcome:
      'A voz agradece baixo; o café segue amargo e o silêncio posterior é leve, sem culpa.',
    continuity: 'Sino e guardanapo do primeiro não; reaparecem nos objetos do porão.',
    vestigeTitle: 'Sino do Primeiro Não',
    vestigeNote: 'Interromper uma ação antes de justificá-la devolveu ritmo próprio à cafeteria.',
  },
  {
    id: '014',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '014',
    title: 'A Marca na Xícara',
    perspective: 'mesa',
    originalQuote: 'A cicatriz tem memória. Não tem coroa.',
    literaryBase:
      'Xícara velha com mancha, lasca e rachadura; ainda pode ser utilizada pelo lado intacto.',
    situation:
      'A cerâmica traz lasca, mancha e fissura antiga na borda frontal. Não precisa ser descartada nem glorificada.',
    gesturePrompt:
      'Na Mesa Viva, selecione a Xícara e gire-a (Q/E, roda do mouse ou botões Girar) até orientar o lado intacto.',
    primaryActionLabel: 'Orientar a borda intacta',
    outcome:
      'A marca permanece exatamente onde está, mas o uso muda suavemente sem apagar a história da peça.',
    continuity: 'Xícara marcada; retorna na 017 e na Ruptura I.',
    vestigeTitle: 'Xícara Reorientada',
    vestigeNote: 'Girar a porcelana lascada preservou sua história sem abrir mão do cuidado ao beber.',
  },
  {
    id: '015',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '015',
    title: 'A Faca Limpa',
    perspective: 'mesa',
    originalQuote: 'Ferramenta na mesa. Não trono no centro.',
    literaryBase:
      'Faca pequena limpa, corda ligando a asa da xícara ao pé da cadeira vazia; a voz pede corte.',
    situation:
      'Uma corda áspera liga a asa da xícara ao pé da cadeira vazia, restringindo o movimento sobre a madeira.',
    gesturePrompt:
      'Na Mesa Viva, use a faca limpa no ponto exato da corda (ou peça ajuda ao Bode) para libertar a xícara.',
    primaryActionLabel: 'Cortar a corda com a faca limpa',
    outcome:
      'As fibras cedem num corte seco. A xícara desliza livre, o Bode limpa e guarda a lâmina, e a cadeira permanece.',
    continuity: 'Corda cortada e ferramenta recuperada; retorna na 016, 017 e Ruptura I.',
    vestigeTitle: 'Faca Limpa',
    vestigeNote: 'A lâmina recuperou sua função precisa: cortar o nó sem ferir a mesa nem virar trono.',
  },
  {
    id: '016',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '016',
    title: 'A Luz que Desce',
    perspective: 'limiar',
    originalQuote: 'Mostrando sem mentir.',
    literaryBase:
      'Lamparina apagada e primeiro degrau visível; prateleira no porão com frasco, pano, faca e guardanapo.',
    situation:
      'No Limiar, a lamparina apagada aguarda junto ao primeiro degrau de pedra. Na prateleira abaixo repousam o frasco, o pano, a faca e o guardanapo.',
    gesturePrompt:
      'Acenda a lamparina e ilumine os primeiros degraus e a prateleira do porão — podendo retornar quando quiser.',
    primaryActionLabel: 'Acender a lamparina nos degraus',
    outcome:
      'A luz âmbar mostra poeira, umidade e objetos conhecidos sem destruir o mistério da escuridão.',
    continuity: 'Lamparina e prateleira reconhecidas; prepara a 017 e a Ruptura I.',
    vestigeTitle: 'Lamparina nos Degraus',
    vestigeNote: 'Uma chama portátil bastou para iluminar os primeiros degraus sem negar o escuro.',
  },
  {
    id: '017',
    portalId: 'portal_1',
    kind: 'xicara',
    codeLabel: '017',
    title: 'Antes da Ordem',
    perspective: 'mesa',
    originalQuote: 'Você ainda pensa em grade ou abandono.',
    literaryBase:
      'Mesa em fileira com objetos anteriores, xícara marcada com lasca escondida e cadeira pequena voltada à parede.',
    situation:
      'Os objetos acumulados alinham-se em fileira rígida sobre a mesa, enquanto a Cadeira Pequena permanece imóvel diante da parede.',
    gesturePrompt:
      'Na Mesa Viva, desfaça a fileira rígida como preferir, preservando funções vivas sem prender novamente o que foi descoberto.',
    primaryActionLabel: 'Desfazer a fileira rígida em liberdade',
    outcome:
      'A voz pede para não ser presa novamente. A porta fica entreaberta e o caminho se abre para a Ruptura I — O Espelho do Porão.',
    continuity: 'Configuração viva e Cadeira Pequena imóvel; abre a Câmara Liminar da Ruptura I.',
    vestigeTitle: 'Mesa Antes da Ordem',
    vestigeNote: 'Os objetos conservaram suas relações sem virar gaiola; a Câmara da Ruptura I aguarda.',
  },

  // ─── RUPTURA I — CÂMARA LIMINAR ────────────────────────────────────
  {
    id: 'ruptura_1',
    portalId: 'portal_1',
    kind: 'ruptura',
    codeLabel: 'Ruptura I',
    title: 'O Espelho do Porão',
    perspective: 'limiar',
    originalQuote: 'Escolha o que ainda olha de volta.',
    seal: 'Ver a sombra não muda a casa. Parar de fingir que não viu, muda.',
    literaryBase:
      'Câmara Liminar fora da numeração das xícaras. O Bode não serve café; descobre um espelho escurecido diante dos vestígios do Portal I.',
    situation:
      'Na câmara do porão, o pano cai de um espelho escurecido diante da xícara rachada, frasco Medo, guardanapo rasgado, faca limpa, lamparina, pano, cadeira vazia, sal e gota de café seco.',
    gesturePrompt:
      'Descubra o espelho e escolha qual vestígio ainda olha de volta — ou permaneça em silêncio diante do vidro e reconheça: “eu vi”.',
    primaryActionLabel: 'Reconhecer “eu vi” diante do espelho',
    outcome:
      'Qualquer escolha — inclusive o silêncio — completa o rito. Ao retornar à sala, a cafeteria surgirá excessivamente alinhada na 018.',
    continuity: 'Ponte direta do Portal I para a reação de controle do Portal II (018).',
    vestigeTitle: 'Selo da Ruptura I',
    vestigeNote: 'Ver a sombra não muda a casa. Parar de fingir que não viu, muda.',
  },

  // ─── PORTAL II — ORDEM E CAOS (018–034) ───────────────────────────
  {
    id: '018',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '018',
    title: 'A Mesa Alinhada',
    perspective: 'mesa',
    originalQuote: 'Nem toda mesa arrumada abriga uma alma em ordem.',
    literaryBase:
      'Cafeteria alinhada, cadeira pequena ainda diante da parede, colher ligeiramente torta e gota irregular.',
    situation:
      'Após o espelho do porão, toda a sala parece simétrica demais — exceto a colher ligeiramente torta e uma gota caindo fora do compasso.',
    gesturePrompt:
      'Na Mesa Viva, gire a Colher de Prata e observe que ela pode permanecer torta sem impedir o café.',
    primaryActionLabel: 'Aceitar a colher torta e pousar a xícara',
    outcome:
      'O Bode devolve suavemente a inclinação inicial. Arrumação útil não se confunde com alinhamento compulsório.',
    continuity: 'Colher torta e gota irregular; Cadeira Pequena permanece fixa. Prepara 019 e 027.',
    vestigeTitle: 'Colher Fora de Esquadro',
    vestigeNote: 'A colher torta permaneceu sobre a madeira sem impedir a hospitalidade do café.',
  },
  {
    id: '019',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '019',
    title: 'O Cardápio das Regras',
    perspective: 'sala',
    originalQuote: 'Toda regra que não pode ser revista talvez já tenha deixado de servir à vida.',
    literaryBase:
      'Cardápio de couro Regras da Casa, seis normas e lápis. O protagonista risca Não sentir sem motivo claro.',
    situation:
      'Um cardápio de couro intitulado “Regras da Casa” lista seis normas rígidas ao lado de um lápis apontado.',
    gesturePrompt:
      'Escolha uma das seis regras abaixo para passar o traço de lápis — mantendo o texto legível como revisão viva.',
    outcome:
      'O risco de grafite permanece visível sem rasgar a página. Na última folha lê-se que toda regra pode ser revista.',
    continuity: 'Cardápio riscado e lápis; retorna deslocado na Ruptura II.',
    vestigeTitle: 'Cardápio Revisado',
    vestigeNote: 'Uma regra antiga foi riscada a lápis sem apagar sua história, abrindo espaço para revisão.',
  },
  {
    id: '020',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '020',
    title: 'O Medo do Improviso',
    perspective: 'bancada',
    originalQuote: 'O café não pediu sua perfeição. Pediu sua mão.',
    literaryBase:
      'Lista dobrada, bule vazio, filtro de pano, grãos e chaleira. O Bode recusa fornecer a medida exata.',
    situation:
      'Diante do filtro de pano, dos grãos e da chaleira quente, o Bode recusa dar a receita exata em gramas ou segundos.',
    gesturePrompt:
      'Na Bancada, prepare um café ajustando grão, aroma e instrumento à mão — sem medida perfeita nem medo de errar.',
    primaryActionLabel: 'Passar café sem medida fixa',
    outcome:
      'Duas xícaras fumegam com intensidade própria. A lista dobrada permanece sobre o balcão sem precisar ser rasgada.',
    continuity: 'Preparo artesanal livre disponível em toda a travessia.',
    vestigeTitle: 'Mão no Filtro',
    vestigeNote: 'O café nasceu da atenção direta ao fluxo e ao calor, não de uma medida rígida.',
  },
  {
    id: '021',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '021',
    title: 'A Agenda do Pânico',
    perspective: 'mesa',
    originalQuote: 'Está livre.',
    literaryBase:
      'Agenda com horários e ordens disfarçadas; uma segunda xícara mancha a frase Adiar o que dói. Página seguinte em branco.',
    situation:
      'Uma agenda aberta acumula horários apertados e ordens disfarçadas. Sob o fundo úmido da xícara está escrita a linha “Adiar o que dói”.',
    gesturePrompt:
      'Pouse a xícara sobre a página aberta para manchar a ordem rígida — ou deixe a folha seguinte em branco.',
    primaryActionLabel: 'Manchar a agenda com a xícara',
    secondaryActionLabel: 'Deixar a página seguinte em branco',
    secondaryOutcome:
      'A folha permanece limpa e sem pressa. O Bode fecha apenas a metade da pressa com duas palavras: “Está livre.”',
    outcome:
      'A palavra “adiar” dissolve-se no anel escuro de café; a página seguinte recebe o título “Horário reservado para não fugir”.',
    continuity: 'Agenda manchada e página reservada; retorna na Ruptura II.',
    vestigeTitle: 'Agenda Manchada',
    vestigeNote: 'O anel de café apagou “adiar” e abriu um horário reservado para não fugir.',
  },
  {
    id: '022',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '022',
    title: 'O Guardanapo Dobrado',
    perspective: 'mesa',
    originalQuote: 'Você ainda limpa para alguém que nem está mais na sala.',
    literaryBase:
      'Guardanapo manchado dobrado até esconder a marca; outro igual sobre a mesa baixa. O Bode o abre; ouve-se a cadeira pequena.',
    situation:
      'O tecido manchado foi dobrado várias vezes para ocultar sua marca, enquanto outro guardanapo repousa sobre a mesa baixa.',
    gesturePrompt:
      'Na Mesa Viva, desdobre o Pano Bordô (Estender Pano) para expor os vincos e as marcas sem escondê-las.',
    primaryActionLabel: 'Desdobrar o guardanapo sobre a mesa',
    outcome:
      'Aberto sobre a madeira, o tecido ganha uma segunda marca discreta enquanto um leve rangido vem da Cadeira Pequena.',
    continuity: 'Guardanapo aberto que servirá de proteção na 023; eco da 005.',
    vestigeTitle: 'Vincos Abertos',
    vestigeNote: 'O guardanapo permaneceu aberto com suas marcas visíveis, pronto para cuidar sem disfarce.',
  },
  {
    id: '023',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '023',
    title: 'A Louça Quebrada',
    perspective: 'mesa',
    originalQuote: 'Antes de se defender, veja o que pede cuidado.',
    literaryBase:
      'Xícara branca cai sozinha; cacos e café no chão. O protagonista corta levemente o dedo e usa o guardanapo da véspera.',
    situation:
      'Uma xícara branca escorrega por evento próprio e espalha cacos claros e café escuro. Não há culpa nem tela de erro.',
    gesturePrompt:
      'Recolha os cacos com proteção do guardanapo aberto da véspera (ou aceite a ajuda tranquila do Bode).',
    primaryActionLabel: 'Recolher os cacos com o guardanapo',
    outcome:
      'Os cacos são reunidos com cuidado; a mancha permanece no chão e outra xícara marcada junto à asa é servida.',
    continuity: 'Guardanapo usado no dedo e nova xícara marcada perto da asa.',
    vestigeTitle: 'Cuidado nos Cacos',
    vestigeNote: 'A queda não pediu defesa nem castigo; pediu atenção ao que precisava ser recolhido.',
  },
  {
    id: '024',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '024',
    title: 'A Ordem que Não Respira',
    perspective: 'mesa',
    originalQuote: 'Ordem sem ar conserva a forma e perde a vida.',
    literaryBase:
      'Salão impecável, janelas fechadas, xícaras cobertas; café sem vapor nem aroma. O Bode abre a janela.',
    situation:
      'Tudo parece intacto, mas as janelas estão cerradas e as xícaras cobertas: o café perdeu o vapor e o aroma parou no ar.',
    gesturePrompt:
      'Abra a janela chuvosa e destampe as xícaras para devolver circulação de ar e vapor à sala.',
    primaryActionLabel: 'Abrir a janela e descobrir o vapor',
    outcome:
      'Uma corrente úmida atravessa a sala; o aroma retorna imediatamente e o tecido guardado ganha nova marca de uso.',
    continuity: 'Janela entreaberta e circulação de ar; condição inicial da 025.',
    vestigeTitle: 'Janela Entreaberta',
    vestigeNote: 'Deixar o ar entrar devolveu vapor e aroma ao que a ordem hermética sufocava.',
  },
  {
    id: '025',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '025',
    title: 'O Caos que Bate à Porta',
    perspective: 'sala',
    originalQuote: 'Ordem madura não abre tudo.',
    literaryBase:
      'Batidas na porta; folhas secas entram por baixo. Ao escutar, o protagonista percebe chuva e vento e não abre.',
    situation:
      'Batidas irregulares ressoam na porta externa enquanto folhas secas deslizam por baixo da soleira.',
    gesturePrompt:
      'Aproxime-se da porta para escutar antes de agir — perceba a chuva e o vento e pouse a folha seca ao lado da xícara.',
    primaryActionLabel: 'Escutar na porta e pousar a folha seca',
    secondaryActionLabel: 'Abrir a porta depois de escutar',
    secondaryOutcome:
      'O vento frio entra por um instante, trazendo apenas cheiro de chuva. Escutar primeiro tornou a escolha sua.',
    outcome:
      'A batida cessa; era vento e chuva. A folha seca permanece no pires sem obrigar abertura indiscriminada.',
    continuity: 'Folha seca e porta reconhecida como limite regulável.',
    vestigeTitle: 'Folha no Pires',
    vestigeNote: 'Escutar antes de abrir distinguiu urgência de vento; a folha seca permaneceu como sinal.',
  },
  {
    id: '026',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '026',
    title: 'A Farinha no Chão',
    perspective: 'bancada',
    originalQuote: 'O meio não é falha.',
    literaryBase:
      'Cozinha com farinha no chão, massa informe, tigela e pano. O Bode ensina a amassar e cobre a massa para repousar.',
    situation:
      'Farinha branca polvilha a bancada e o chão ao redor de uma massa ainda informe. Nada está pronto — e isso não é erro.',
    gesturePrompt:
      'Na Bancada, dobre a massa com gesto simples e cubra a tigela com o pano para descansar, sem cronômetro.',
    primaryActionLabel: 'Dobrar a massa e cobrir para repousar',
    outcome:
      'A textura muda sob as mãos e a massa repousa sob o pano. Um pouco de farinha permanece na asa da xícara.',
    continuity: 'Massa em repouso e farinha na asa da xícara; maturação sem pressa.',
    vestigeTitle: 'Massa em Repouso',
    vestigeNote: 'Cobrir a massa ainda inacabada confirmou que o meio do processo não é falha.',
  },
  {
    id: '027',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '027',
    title: 'A Gaveta que Não Fecha',
    perspective: 'mesa',
    originalQuote: 'Escolha o que está atravessado.',
    literaryBase:
      'Gaveta entreaberta com guardanapo, fósforo, chave, barbante, papel e colher torta atravessada no trilho.',
    situation:
      'Uma gaveta da mesa emperra no trilho, cheia de objetos antigos e um bilhete: “Depois eu vejo isso.” A colher torta está atravessada.',
    gesturePrompt:
      'Retire a colher torta que atravessa o trilho sem precisar esvaziar nem jogar fora o restante da gaveta.',
    primaryActionLabel: 'Retirar a colher atravessada no trilho',
    outcome:
      'A gaveta desliza bem melhor, embora ainda fique levemente entreaberta — preservando tudo o que importa acessível.',
    continuity: 'Gaveta parcialmente aberta, bilhete e colher; retornam na Ruptura II.',
    vestigeTitle: 'Trilho Desimpedido',
    vestigeNote: 'Remover apenas o que atravessava o trilho dispensou esvaziar toda a memória da gaveta.',
  },
  {
    id: '028',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '028',
    title: 'A Mesa Alheia',
    perspective: 'sala',
    originalQuote: 'Nem toda ajuda é cuidado. Às vezes, é controle usando avental limpo.',
    literaryBase:
      'Mesa alheia junto à janela, açúcar derramado, xícara fora do pires e guardanapo amassado. Uma pessoa chega, usa a mesa e sai.',
    situation:
      'Na mesa vizinha junto à janela, há açúcar derramado, xícara fora do pires e guardanapo amassado. O Bode pergunta: “Ela pediu?”',
    gesturePrompt:
      'Observe a mesa alheia sem corrigir os objetos de outra pessoa e retorne serenamente ao seu próprio lugar.',
    primaryActionLabel: 'Respeitar a mesa alheia sem intervir',
    outcome:
      'Um visitante anônimo chega, utiliza exatamente aquela disposição, move o guardanapo ao seu modo e parte em paz.',
    continuity: 'Autonomia do outro e limites claros de manipulação.',
    vestigeTitle: 'Avental Sem Controle',
    vestigeNote: 'Não arrumar a mesa de outra pessoa preservou o cuidado como respeito, não controle.',
  },
  {
    id: '029',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '029',
    title: 'O Pedido Errado',
    perspective: 'mesa',
    originalQuote: 'Nem tudo que chega diferente veio contra você.',
    literaryBase:
      'Pedido escrito minuciosamente; Bode traz xícara azul, café mais claro, colher à esquerda e açúcar no pires.',
    situation:
      'Apesar do pedido minucioso, chega uma xícara azul com café mais claro, colher à esquerda e açúcar separado no pires.',
    gesturePrompt:
      'Prove a xícara azul como chegou — ou recuse e peça outra, sabendo que suas preferências continuam legítimas.',
    primaryActionLabel: 'Provar a xícara azul como chegou',
    secondaryActionLabel: 'Recusar e pedir outro café',
    secondaryOutcome:
      'O Bode troca a xícara sem ironia nem cobrança: recusar o que não serve continua sendo legítimo.',
    outcome:
      'No percurso literário, você prova o café claro e o Bode escreve uma linha silenciosa no verso do papel do pedido.',
    continuity: 'Xícara azul e bilhete com verso escrito.',
    vestigeTitle: 'Xícara Azul',
    vestigeNote: 'O imprevisto chegou sem hostilidade — e provar ou recusar seguiu igualmente livre.',
  },
  {
    id: '030',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '030',
    title: 'A Fila Parada',
    perspective: 'bancada',
    originalQuote: 'Quem se irrita com a espera talvez ainda ache que o tempo trabalha para ele.',
    literaryBase:
      'Fila de xícaras vazias sobre o balcão; a do protagonista é a última. O Bode serve na ordem de chegada.',
    situation:
      'Uma fileira de xícaras vazias aguarda sobre a bancada e a sua é a última. O Bode serve cada uma sem pressa.',
    gesturePrompt:
      'Acompanhe o ritmo da fileira sem exigir prioridade — ou converse com calma enquanto chega sua vez.',
    primaryActionLabel: 'Aguardar o ritmo da fileira',
    outcome:
      'Sua xícara enfim chega morna e pronta para beber, sem pontos de paciência nem espera punitiva.',
    continuity: 'Ordem de chegada como ritmo natural da casa.',
    vestigeTitle: 'Ritmo da Espera',
    vestigeNote: 'A última xícara da fila chegou morna no seu tempo, sem precisar dobrar o relógio.',
  },
  {
    id: '031',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '031',
    title: 'A Tampa do Bule',
    perspective: 'bancada',
    originalQuote: 'Você chama de controlar aquilo que ainda não aprendeu a regular.',
    literaryBase:
      'Bule antigo no fogão com tampa batendo; o protagonista tenta segurá-la e o Bode diminui o fogo.',
    situation:
      'O bule antigo vibra e a tampa bate ruidosamente sob fervura alta. Segurar a tampa à força só aumenta a pressão.',
    gesturePrompt:
      'Regule a intensidade do fogo em vez de forçar a tampa para baixo, observando a fervura estabilizar.',
    primaryActionLabel: 'Diminuir o fogo e estabilizar o bule',
    outcome:
      'O vapor encontra saída calma e a tampa repousa estável. O calor segue útil para preparar café.',
    continuity: 'Regulação da fonte de calor reutilizável no preparo.',
    vestigeTitle: 'Fogo Regulado',
    vestigeNote: 'Baixar a chama estabilizou o bule onde a força sobre a tampa só aumentava pressão.',
  },
  {
    id: '032',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '032',
    title: 'O Relógio Adiantado',
    perspective: 'mesa',
    originalQuote: 'O relógio voltou. O café, não.',
    literaryBase:
      'Relógio sete minutos adiantado; o protagonista ajusta os ponteiros e o café esfria independentemente.',
    situation:
      'Um relógio antigo marca sete minutos à frente. Enquanto os ponteiros são corrigidos, o calor real na xícara segue seu próprio curso.',
    gesturePrompt:
      'Recue os ponteiros em sete minutos (ou beba o café antes de ajustar) e observe a diferença entre relógio e calor.',
    primaryActionLabel: 'Recuar o relógio em 7 minutos',
    secondaryActionLabel: 'Beber o café antes de ajustar',
    secondaryOutcome:
      'Você bebe o café ainda quente antes de tocar os ponteiros. O Bode sorri de leve e oferece mais uma dose.',
    outcome:
      'O horário muda no mostrador, mas a temperatura do café não recua. O relógio reaparecerá parado na Ruptura II.',
    continuity: 'Relógio ajustável distinto do tempo físico; retorna parado na Ruptura II.',
    vestigeTitle: 'Ponteiros e Calor',
    vestigeNote: 'Corrigir o mostrador em sete minutos não devolveu o calor já entregue ao ar.',
  },
  {
    id: '033',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '033',
    title: 'O Mapa Manchado',
    perspective: 'mesa',
    originalQuote: 'Mapa que nunca manchou não conhece chuva.',
    literaryBase:
      'Mapa da cafeteria sofre uma gota; tinta borra e aparece mesa pequena sem legenda. A porta real permanece.',
    situation:
      'Uma gota cai sobre o mapa desenhado da cafeteria, borrando a tinta antiga e revelando o contorno de uma mesa pequena sem legenda.',
    gesturePrompt:
      'Examine o mapa manchado sobre a mesa e oriente-se pelo próprio espaço vivo da cafeteria.',
    primaryActionLabel: 'Conservar o mapa manchado pela chuva',
    outcome:
      'A tinta dissolvida não volta ao traço antigo, mas a porta real continua exatamente onde sempre esteve.',
    continuity: 'Mapa manchado e mesa sem legenda; prepara a 034 e a Ruptura II.',
    vestigeTitle: 'Mapa Borrado',
    vestigeNote: 'A gota borrou o esquema limpo, revelou a mesa sem legenda e lembrou que a sala real basta.',
  },
  {
    id: '034',
    portalId: 'portal_2',
    kind: 'xicara',
    codeLabel: '034',
    title: 'A Mesa que Mudou de Lugar',
    perspective: 'mesa',
    originalQuote: 'Ordem é saber para onde voltar.',
    literaryBase:
      'Mesa deslocada para longe da parede, janela entreaberta e mesa instável; outras cadeiras movem-se. A pequena continua diante da parede.',
    situation:
      'A mesa mudou para longe da parede e oscila suavemente sob a brisa da janela entreaberta. A Cadeira Pequena ainda permanece diante da parede.',
    gesturePrompt:
      'Apoie a xícara na nova posição instável e sinta a oscilação suave sem precisar travar o móvel.',
    primaryActionLabel: 'Apoiar a xícara na mesa deslocada',
    outcome:
      'O café permanece seguro na xícara durante o balanço; o antigo lugar vira espaço livre. A casa prepara a Ruptura II.',
    continuity: 'Mesa em nova posição; Cadeira Pequena imóvel até a Ruptura II.',
    vestigeTitle: 'Mesa Fora da Parede',
    vestigeNote: 'Mesmo deslocada e oscilante, a mesa sustentou a xícara — preparando a virada da Ruptura II.',
  },

  // ─── RUPTURA II — CÂMARA LIMINAR ───────────────────────────────────
  {
    id: 'ruptura_2',
    portalId: 'portal_2',
    kind: 'ruptura',
    codeLabel: 'Ruptura II',
    title: 'A Cafeteria Fora do Lugar',
    perspective: 'sala',
    originalQuote: 'Entre sem corrigir.',
    seal: 'Não é a sala que desaba quando a mesa muda. É o rei pequeno que morava na sua planta baixa.',
    literaryBase:
      'A cafeteria inteira está reorganizada, não destruída. A cadeira vazia ocupa o centro; quadro no chão; mapa invertido; relógio parado; a Cadeira Pequena agora está de lado.',
    situation:
      'A sala inteira mudou de lugar sem que nada se quebrasse: a Cadeira Vazia adulta ocupa o centro, o quadro negro repousa no chão, o mapa está invertido, o relógio parou — e a Cadeira Pequena finalmente girou de lado.',
    gesturePrompt:
      'Não tente restaurar a planta antiga. Percorra a sala reorganizada e sente-se onde a casa deixou espaço.',
    primaryActionLabel: 'Sentar-se onde a casa deixou espaço',
    outcome:
      'Ao aceitar o espaço novo sem corrigi-lo, a sala assenta em silêncio e a mesa se reduz a xícara vazia, pires e colher para o Portal III (035).',
    continuity: 'Cadeira Pequena de lado e nova geometria; ponte para o Portal III (035).',
    vestigeTitle: 'Selo da Ruptura II',
    vestigeNote: 'Não é a sala que desaba quando a mesa muda. É o rei pequeno que morava na sua planta baixa.',
  },

  // ─── PORTAL III — RAZÃO E INTUIÇÃO (035–036, PARCIAL) ──────────────
  {
    id: '035',
    portalId: 'portal_3',
    kind: 'xicara',
    codeLabel: '035',
    title: 'A Colher que Sabia',
    perspective: 'mesa',
    originalQuote: 'Pressentimento não é ordem.',
    literaryBase:
      'Mesa quase vazia. A colher bate no pires antes do toque; reação corporal do protagonista, seguida de tentativa de explicação.',
    situation:
      'Sobre a mesa quase vazia, a colher de prata emite um tinido nítido contra a porcelana um instante antes de sua mão tocá-la.',
    gesturePrompt:
      'Observe a onda sonora na colher antes do toque, toque-a para comparar o timbre e registre o percebido sem fechar explicação.',
    primaryActionLabel: 'Comparar o tinido antes e depois do toque',
    outcome:
      'O café é servido após a conversa. O som pode reaparecer sem jamais virar detector infalível de verdade.',
    continuity: 'Primeiro som percebido antes da explicação; prepara a 036.',
    vestigeTitle: 'Tinido Antes do Toque',
    vestigeNote: 'O som chegou antes da mão e antes da explicação — percebido sem virar ordem absoluta.',
  },
  {
    id: '036',
    portalId: 'portal_3',
    kind: 'xicara',
    codeLabel: '036',
    title: 'O Café que Esfriou Enquanto Eu Provava',
    perspective: 'mesa',
    originalQuote: 'Você confundiu prova com permissão.',
    literaryBase:
      'Café quente, termômetro, lápis e papel Prove; o protagonista mede tanto que a bebida esfria.',
    situation:
      'Café fumegante, um termômetro de vidro, lápis e um papel onde se lê “Prove”. Cada medição consome uma pequena etapa de calor.',
    gesturePrompt:
      'Use o termômetro sobre a xícara para observar a temperatura descer — ou escolha beber imediatamente antes de provar demais.',
    primaryActionLabel: 'Medir temperatura com o termômetro',
    secondaryActionLabel: 'Beber agora, antes de medir demais',
    secondaryOutcome:
      'Você leva a xícara quente aos lábios antes de esgotar o vapor em medições. O Bode recolhe o termômetro com um olhar calmo: “Você não esperou permissão.”',
    outcome:
      'Após medições repetidas, o café já está morno. O Bode recolhe o termômetro devagar: o restante do Portal III segue em aberto.',
    continuity: 'Termômetro contextual, anotação e marca na porcelana. Portal III parcial.',
    vestigeTitle: 'Calor Além da Prova',
    vestigeNote: 'Medir demais esfriou o café; provar a vida pede mão e presença, não apenas número.',
  },
];

const EPISODE_MAP: Record<EpisodeId, EpisodeDefinition> = EPISODES.reduce(
  (acc, ep) => {
    acc[ep.id] = ep;
    return acc;
  },
  {} as Record<EpisodeId, EpisodeDefinition>
);

export function getEpisode(id: EpisodeId): EpisodeDefinition {
  return EPISODE_MAP[id];
}

export function getPortalForEpisode(id: EpisodeId): PortalDefinition {
  const ep = getEpisode(id);
  return PORTALS.find((p) => p.id === ep.portalId) ?? PORTALS[0];
}

export function getNextEpisodeId(id: EpisodeId): EpisodeId | null {
  const idx = EPISODE_ORDER.indexOf(id);
  if (idx < 0 || idx >= EPISODE_ORDER.length - 1) return null;
  return EPISODE_ORDER[idx + 1];
}

export function isPortal1CupId(id: EpisodeId): id is PortalCupId {
  return EPISODE_MAP[id].portalId === 'portal_1' && EPISODE_MAP[id].kind === 'xicara';
}

export function getThermometerTempC(readings: number, cupHeat: number): number {
  const base = Math.round(52 + cupHeat * 30);
  return Math.max(36, base - readings * 9);
}

/**
 * Enters an episode cleanly, capturing entry baselines so prior world state
 * or unrelated actions can never spuriously auto-complete the new scene.
 */
export function enterEpisode(world: WorldState, episodeId: EpisodeId): WorldState {
  const alreadyDone = world.dramaturgia.completedEpisodes.includes(episodeId);
  const prevRt = world.dramaturgia.sceneRuntime;

  let nextObjects = world.tableObjects;
  if (episodeId === '002' && !alreadyDone) {
    nextObjects = {
      ...nextObjects,
      vela: { ...nextObjects.vela, active: true },
    };
  } else if (episodeId === '018' && !alreadyDone) {
    nextObjects = {
      ...nextObjects,
      colher: { ...nextObjects.colher, angle: 15 },
    };
  } else if (episodeId === '022' && !alreadyDone) {
    nextObjects = {
      ...nextObjects,
      pano: { ...nextObjects.pano, active: false },
    };
  }

  const normalizedSpoon = ((nextObjects.colher.angle % 360) + 360) % 360;
  const normalizedCup = ((nextObjects.xicara.angle % 360) + 360) % 360;
  const mirrorCupDist = Math.round(distanceBetween(nextObjects.xicara, nextObjects.espelho));

  return {
    ...world,
    tableObjects: nextObjects,
    portal1: {
      ...world.portal1,
      activeCupId: isPortal1CupId(episodeId) ? episodeId : world.portal1.activeCupId,
    },
    dramaturgia: {
      ...world.dramaturgia,
      activeEpisodeId: episodeId,
      sceneRuntime: {
        ...prevRt,
        enteredEpisodeId: episodeId,
        enteredSpoonAngle: normalizedSpoon,
        enteredCupAngle: normalizedCup,
        enteredDrinksCount: world.savedDrinks.length,
        enteredClothActive: nextObjects.pano.active,
        enteredMirrorCupDist: mirrorCupDist,
        brewedInActiveScene: false,
        movedObjectsInScene: [],
        rotatedObjectsInScene: [],
        scene002GlareActive:
          episodeId === '002' && !alreadyDone && !prevRt.scene002GlareFiltered
            ? true
            : prevRt.scene002GlareActive,
        contemplativeActive: false,
        contemplativeEpisodeId: null,
        contemplativeBeatIndex: 0,
      },
    },
  };
}

/**
 * Checks whether genuine in-scene manipulation in the world satisfies the active episode.
 * Never auto-completes from historical state or unrelated actions.
 */
export function isEpisodeSatisfiedByWorld(
  id: EpisodeId,
  world: WorldState,
  snap: TableSimulationSnapshot
): boolean {
  const { tableObjects, dramaturgia, portal1 } = world;
  const rt = dramaturgia.sceneRuntime;
  const angleDelta = (current: number, baseline: number): number => {
    const a = ((current % 360) + 360) % 360;
    const b = ((baseline % 360) + 360) % 360;
    const diff = Math.abs(a - b);
    return Math.min(diff, 360 - diff);
  };

  switch (id) {
    case '001':
      return rt.scene001SteamStairsObserved && rt.cellarDoorDiscovered;
    case '002':
      return rt.scene002SpoonInspected && rt.scene002GlareFiltered && rt.scene002ReflectionsCompared;
    case '003':
      return dramaturgia.medoLabeled && rt.scene003MedoNamed;
    case '004': {
      const dist = distanceBetween(tableObjects.xicara, tableObjects.espelho);
      const movedCloser =
        rt.movedObjectsInScene.includes('xicara') ||
        rt.movedObjectsInScene.includes('espelho') ||
        dist < rt.enteredMirrorCupDist - 12;
      return dist < 225 && movedCloser;
    }
    case '005':
      return portal1.sugarCleaned;
    case '006': {
      const movedInScene =
        rt.movedObjectsInScene.includes('xicara') ||
        rt.movedObjectsInScene.includes('espelho') ||
        rt.enteredEpisodeId !== '006';
      return snap.manifestations.inscricao_vapor.active && movedInScene;
    }
    case '007':
      return portal1.cellarKeyTurned;
    case '008':
      return portal1.tastedBitterCoffee;
    case '009':
      return dramaturgia.adultChairPlaced;
    case '010':
      return portal1.heardDoorVoice;
    case '011': {
      const clothNearWater =
        distanceBetween(tableObjects.pano, tableObjects.xicara) < 220 ||
        distanceBetween(tableObjects.pano, tableObjects.planta) < 220;
      const gentleDistance =
        !tableObjects.vela.active || distanceBetween(tableObjects.vela, tableObjects.xicara) > 210;
      const actedInScene =
        rt.movedObjectsInScene.includes('pano') ||
        rt.movedObjectsInScene.includes('vela') ||
        rt.movedObjectsInScene.includes('xicara');
      return clothNearWater && gentleDistance && actedInScene;
    }
    case '012':
      return portal1.saltRingDrawn && tableObjects.vela.active;
    case '013':
      return portal1.rangNoBell;
    case '014': {
      const a = ((tableObjects.xicara.angle % 360) + 360) % 360;
      const rotatedEnough = angleDelta(a, rt.enteredCupAngle) >= 15;
      return a >= 60 && a <= 300 && rotatedEnough;
    }
    case '015':
      return portal1.ropeCut;
    case '016':
      return portal1.lanternLitOnStairs;
    case '017':
      return portal1.tableReorganizedFreely;
    case 'ruptura_1':
      return dramaturgia.ruptura1ChosenObject !== null;
    case '018': {
      const rotatedDuringScene =
        angleDelta(tableObjects.colher.angle, rt.enteredSpoonAngle) >= 10 ||
        rt.rotatedObjectsInScene.includes('colher');
      return rotatedDuringScene;
    }
    case '019':
      return dramaturgia.struckRuleIndex !== null;
    case '020':
      return rt.brewedInActiveScene || world.savedDrinks.length > rt.enteredDrinksCount;
    case '021':
      return dramaturgia.agendaStained;
    case '022':
      return dramaturgia.napkinUnfolded || (tableObjects.pano.active && !rt.enteredClothActive);
    case '023':
      return dramaturgia.shardsGathered;
    case '024':
      return dramaturgia.windowOpen;
    case '025':
      return dramaturgia.doorListened;
    case '026':
      return dramaturgia.doughResting;
    case '027':
      return dramaturgia.drawerCleared;
    case '028':
      return dramaturgia.otherTableRespected;
    case '029':
      return dramaturgia.wrongOrderChoice !== null;
    case '030':
      return dramaturgia.queueObserved;
    case '031':
      return dramaturgia.stoveRegulated;
    case '032':
      return dramaturgia.clockAdjusted;
    case '033':
      return dramaturgia.mapStained;
    case '034':
      return dramaturgia.tableShifted;
    case 'ruptura_2':
      return dramaturgia.ruptura2Seated;
    case '035':
      return dramaturgia.spoonPreTouchHeard;
    case '036':
      return dramaturgia.drankBeforeMeasuring || dramaturgia.thermometerReadings >= 3;
    default:
      return false;
  }
}

export function markEpisodeCompleted(
  world: WorldState,
  id: EpisodeId,
  variation?: string,
  customObservation?: string,
  outcomeMode: 'realized' | 'observed' = 'realized'
): WorldState {
  const ep = getEpisode(id);
  const alreadyDone = world.dramaturgia.completedEpisodes.includes(id);
  const nextCompleted = alreadyDone
    ? world.dramaturgia.completedEpisodes
    : [...world.dramaturgia.completedEpisodes, id];

  const nextPortal1Completed =
    isPortal1CupId(id) && !world.portal1.completedCups.includes(id)
      ? [...world.portal1.completedCups, id]
      : world.portal1.completedCups;

  // Preserve 'realized' if already actively realized; upgrade 'observed' -> 'realized' on genuine play
  const prevOutcome = world.dramaturgia.sceneRuntime.episodeOutcomes[id];
  const resolvedOutcome =
    prevOutcome === 'realized' || outcomeMode === 'realized' ? 'realized' : 'observed';

  return {
    ...world,
    lastObservation: customObservation ?? ep.outcome,
    portal1: {
      ...world.portal1,
      activeCupId: isPortal1CupId(id) ? id : world.portal1.activeCupId,
      completedCups: nextPortal1Completed,
      lastCompletedCupId: isPortal1CupId(id) ? id : world.portal1.lastCompletedCupId,
    },
    dramaturgia: {
      ...world.dramaturgia,
      completedEpisodes: nextCompleted,
      episodeVariations: variation
        ? { ...world.dramaturgia.episodeVariations, [id]: variation }
        : world.dramaturgia.episodeVariations,
      sceneRuntime: {
        ...world.dramaturgia.sceneRuntime,
        episodeOutcomes: {
          ...world.dramaturgia.sceneRuntime.episodeOutcomes,
          [id]: resolvedOutcome,
        },
      },
    },
  };
}

/**
 * Pure state transition for explicit player gestures, choices, and contemplative silent observations.
 */
export function applyEpisodeAction(
  world: WorldState,
  id: EpisodeId,
  mode: 'primary' | 'secondary' | 'observe' | 'rule' | 'ruptura1_object' | 'thermometer',
  payload?: string | number
): WorldState {
  const ep = getEpisode(id);
  const d = world.dramaturgia;
  const p = world.portal1;
  const rt = d.sceneRuntime;

  if (mode === 'observe') {
    let base: WorldState = world;
    if (id === '001') {
      base = {
        ...world,
        hasMetBode: true,
        portal1: { ...p, observedSteamStairs: true },
        dramaturgia: {
          ...d,
          sceneRuntime: {
            ...rt,
            arrivedFromRain: true,
            scene001FirstCoffeeServed: true,
            scene001SteamStairsObserved: true,
            cellarDoorDiscovered: true,
          },
        },
      };
    } else if (id === '002') {
      base = {
        ...world,
        dramaturgia: {
          ...d,
          sceneRuntime: {
            ...rt,
            scene002GlareActive: false,
            scene002GlareFiltered: true,
            clothStained: true,
          },
        },
      };
    } else if (id === '003') {
      base = {
        ...world,
        dramaturgia: {
          ...d,
          medoLabeled: true,
          sceneRuntime: {
            ...rt,
            scene003ChalkMedoVisible: true,
            scene003MedoNamed: true,
          },
        },
      };
    } else if (id === 'ruptura_2') {
      base = {
        ...world,
        dramaturgia: { ...d, ruptura2Seated: true, cadeiraPequenaSideways: true },
      };
    } else if (id === 'ruptura_1') {
      base = {
        ...world,
        limiarMirrorAwakened: true,
        dramaturgia: { ...d, ruptura1Uncovered: true, ruptura1ChosenObject: 'silencio' },
      };
    }
    return markEpisodeCompleted(
      base,
      id,
      'observed',
      `Você observa a cena em silêncio. ${ep.outcome}`,
      'observed'
    );
  }

  if (mode === 'rule' && id === '019' && typeof payload === 'number') {
    const ruleText = HOUSE_RULES_019[payload] ?? HOUSE_RULES_019[0];
    const next: WorldState = {
      ...world,
      dramaturgia: { ...d, struckRuleIndex: payload },
    };
    return markEpisodeCompleted(
      next,
      '019',
      `rule_${payload}`,
      `Você risca a lápis “${ruleText}” — mantendo o texto legível como revisão viva.`
    );
  }

  if (mode === 'ruptura1_object' && id === 'ruptura_1' && typeof payload === 'string') {
    const found = RUPTURA1_OBJECTS.find((o) => o.id === payload) ?? RUPTURA1_OBJECTS[0];
    const next: WorldState = {
      ...world,
      limiarMirrorAwakened: true,
      dramaturgia: {
        ...d,
        ruptura1Uncovered: true,
        ruptura1ChosenObject: found.id,
      },
    };
    return markEpisodeCompleted(next, 'ruptura_1', found.id, found.reflection);
  }

  if (mode === 'thermometer' && id === '036') {
    const nextReadings = d.thermometerReadings + 1;
    const nextHeat = Math.max(0.28, world.tableObjects.xicara.heat - 0.19);
    const tempC = getThermometerTempC(nextReadings, nextHeat);
    const next: WorldState = {
      ...world,
      tableObjects: {
        ...world.tableObjects,
        xicara: { ...world.tableObjects.xicara, heat: nextHeat },
      },
      dramaturgia: {
        ...d,
        thermometerReadings: nextReadings,
      },
      lastObservation:
        nextReadings < 3
          ? `Termômetro marca ${tempC}°C. O vapor diminui enquanto você anota a prova.`
          : `Termômetro marca ${tempC}°C — o café esfriou enquanto você provava. O Bode recolhe o termômetro.`,
    };
    return nextReadings >= 3 ? markEpisodeCompleted(next, '036', 'measured_cold') : next;
  }

  if (mode === 'secondary') {
    switch (id) {
      case '005':
        return markEpisodeCompleted(
          {
            ...world,
            portal1: { ...p, sugarCleaned: true },
            dramaturgia: { ...d, sugarSweetenedAfter: true },
          },
          '005',
          'sweetened_after',
          ep.secondaryOutcome
        );
      case '007':
        return markEpisodeCompleted(
          { ...world, portal1: { ...p, cellarKeyTurned: true } },
          '007',
          'retreated',
          ep.secondaryOutcome
        );
      case '008':
        return markEpisodeCompleted(
          { ...world, portal1: { ...p, tastedBitterCoffee: true } },
          '008',
          'ordered_another',
          ep.secondaryOutcome
        );
      case '010':
        return markEpisodeCompleted(
          { ...world, portal1: { ...p, heardDoorVoice: true } },
          '010',
          'returned_to_table',
          ep.secondaryOutcome
        );
      case '013':
        return markEpisodeCompleted(
          { ...world, portal1: { ...p, rangNoBell: true } },
          '013',
          'used_sugar_later',
          ep.secondaryOutcome
        );
      case '021':
        return markEpisodeCompleted(
          { ...world, dramaturgia: { ...d, agendaStained: true } },
          '021',
          'kept_blank',
          ep.secondaryOutcome
        );
      case '025':
        return markEpisodeCompleted(
          { ...world, dramaturgia: { ...d, doorListened: true } },
          '025',
          'opened_after_listening',
          ep.secondaryOutcome
        );
      case '029':
        return markEpisodeCompleted(
          { ...world, dramaturgia: { ...d, wrongOrderChoice: 'refused' } },
          '029',
          'refused',
          ep.secondaryOutcome
        );
      case '032':
        return markEpisodeCompleted(
          { ...world, dramaturgia: { ...d, clockAdjusted: true } },
          '032',
          'drank_before_adjusting',
          ep.secondaryOutcome
        );
      case '036':
        return markEpisodeCompleted(
          { ...world, dramaturgia: { ...d, drankBeforeMeasuring: true } },
          '036',
          'drank_early',
          ep.secondaryOutcome
        );
      default:
        return markEpisodeCompleted(world, id, 'secondary', ep.secondaryOutcome ?? ep.outcome);
    }
  }

  // Primary contextual gesture
  switch (id) {
    case '001':
      return markEpisodeCompleted(
        {
          ...world,
          hasMetBode: true,
          portal1: { ...p, observedSteamStairs: true },
          dramaturgia: {
            ...d,
            sceneRuntime: {
              ...rt,
              arrivedFromRain: true,
              scene001FirstCoffeeServed: true,
              scene001SteamStairsObserved: true,
              cellarDoorDiscovered: true,
            },
          },
        },
        '001',
        'door_discovered',
        undefined,
        'realized'
      );
    case '003':
      return markEpisodeCompleted(
        {
          ...world,
          dramaturgia: {
            ...d,
            medoLabeled: true,
            sceneRuntime: {
              ...rt,
              scene003ChalkMedoVisible: true,
              scene003MedoNamed: true,
            },
          },
        },
        '003',
        'medo_named_in_scene',
        undefined,
        'realized'
      );
    case '005':
      return markEpisodeCompleted({ ...world, portal1: { ...p, sugarCleaned: true } }, '005');
    case '007':
      return markEpisodeCompleted({ ...world, portal1: { ...p, cellarKeyTurned: true } }, '007');
    case '008':
      return markEpisodeCompleted({ ...world, portal1: { ...p, tastedBitterCoffee: true } }, '008');
    case '009':
      return markEpisodeCompleted(
        { ...world, dramaturgia: { ...d, adultChairPlaced: true } },
        '009'
      );
    case '010':
      return markEpisodeCompleted({ ...world, portal1: { ...p, heardDoorVoice: true } }, '010');
    case '011':
      return markEpisodeCompleted(world, '011', 'left_water');
    case '012':
      return markEpisodeCompleted(
        {
          ...world,
          tableObjects: {
            ...world.tableObjects,
            vela: { ...world.tableObjects.vela, active: true },
          },
          portal1: { ...p, saltRingDrawn: true },
        },
        '012'
      );
    case '013':
      return markEpisodeCompleted({ ...world, portal1: { ...p, rangNoBell: true } }, '013');
    case '014':
      return markEpisodeCompleted(
        {
          ...world,
          tableObjects: {
            ...world.tableObjects,
            xicara: { ...world.tableObjects.xicara, angle: 180 },
          },
        },
        '014'
      );
    case '015':
      return markEpisodeCompleted({ ...world, portal1: { ...p, ropeCut: true } }, '015');
    case '016':
      return markEpisodeCompleted(
        {
          ...world,
          limiarMirrorAwakened: true,
          portal1: { ...p, lanternLitOnStairs: true },
        },
        '016'
      );
    case '017':
      return markEpisodeCompleted(
        { ...world, portal1: { ...p, tableReorganizedFreely: true } },
        '017'
      );
    case 'ruptura_1':
      return markEpisodeCompleted(
        {
          ...world,
          limiarMirrorAwakened: true,
          dramaturgia: {
            ...d,
            ruptura1Uncovered: true,
            ruptura1ChosenObject: d.ruptura1ChosenObject ?? 'silencio',
          },
        },
        'ruptura_1',
        d.ruptura1ChosenObject ?? 'silencio'
      );
    case '018':
      return markEpisodeCompleted(
        {
          ...world,
          tableObjects: {
            ...world.tableObjects,
            colher: { ...world.tableObjects.colher, angle: 42 },
          },
        },
        '018'
      );
    case '020':
      return markEpisodeCompleted(world, '020', 'brewed_by_hand');
    case '021':
      return markEpisodeCompleted({ ...world, dramaturgia: { ...d, agendaStained: true } }, '021');
    case '022':
      return markEpisodeCompleted(
        {
          ...world,
          tableObjects: {
            ...world.tableObjects,
            pano: { ...world.tableObjects.pano, active: true },
          },
          dramaturgia: { ...d, napkinUnfolded: true },
        },
        '022'
      );
    case '023':
      return markEpisodeCompleted({ ...world, dramaturgia: { ...d, shardsGathered: true } }, '023');
    case '024':
      return markEpisodeCompleted(
        {
          ...world,
          tableObjects: {
            ...world.tableObjects,
            xicara: { ...world.tableObjects.xicara, heat: Math.max(0.86, world.tableObjects.xicara.heat) },
          },
          dramaturgia: { ...d, windowOpen: true },
        },
        '024'
      );
    case '025':
      return markEpisodeCompleted({ ...world, dramaturgia: { ...d, doorListened: true } }, '025');
    case '026':
      return markEpisodeCompleted({ ...world, dramaturgia: { ...d, doughResting: true } }, '026');
    case '027':
      return markEpisodeCompleted({ ...world, dramaturgia: { ...d, drawerCleared: true } }, '027');
    case '028':
      return markEpisodeCompleted(
        { ...world, dramaturgia: { ...d, otherTableRespected: true } },
        '028'
      );
    case '029':
      return markEpisodeCompleted(
        { ...world, dramaturgia: { ...d, wrongOrderChoice: 'tasted' } },
        '029',
        'tasted'
      );
    case '030':
      return markEpisodeCompleted({ ...world, dramaturgia: { ...d, queueObserved: true } }, '030');
    case '031':
      return markEpisodeCompleted({ ...world, dramaturgia: { ...d, stoveRegulated: true } }, '031');
    case '032':
      return markEpisodeCompleted(
        {
          ...world,
          tableObjects: {
            ...world.tableObjects,
            xicara: {
              ...world.tableObjects.xicara,
              heat: Math.max(0.45, world.tableObjects.xicara.heat - 0.14),
            },
          },
          dramaturgia: { ...d, clockAdjusted: true },
        },
        '032'
      );
    case '033':
      return markEpisodeCompleted({ ...world, dramaturgia: { ...d, mapStained: true } }, '033');
    case '034':
      return markEpisodeCompleted({ ...world, dramaturgia: { ...d, tableShifted: true } }, '034');
    case 'ruptura_2':
      return markEpisodeCompleted(
        {
          ...world,
          dramaturgia: {
            ...d,
            ruptura2Seated: true,
            cadeiraPequenaSideways: true,
          },
        },
        'ruptura_2',
        'seated_in_new_space'
      );
    case '035':
      return markEpisodeCompleted(
        { ...world, dramaturgia: { ...d, spoonPreTouchHeard: true } },
        '035'
      );
    case '036':
      return applyEpisodeAction(world, '036', 'thermometer');
    default:
      return markEpisodeCompleted(world, id);
  }
}
