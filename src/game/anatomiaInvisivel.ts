import { WorldState } from './types';
import { NigredoRuptureId } from './dramaturgia';
import { createInitialPersonalNotebookState } from './ultimoGole';

/**
 * A Anatomia do Invisível — Architectural Preparation (§14).
 *
 * The complete book comprises 22 authorial unveilings across the full alchemy cycle,
 * opening with the 5 unveilings of Nigredo (I — O Exílio through V — O Retorno).
 *
 * Strict architectural commitments:
 * - NEVER anticipate `I — O Exílio` or any unveiling into mornings 001–010.
 * - Unlock ONLY after the corresponding Ruptura is genuinely completed
 *   (e.g., `I — O Exílio` requires BOTH Cup 017 AND `ruptura_1`).
 * - NEVER invent pseudo-authorial manuscript prose or rewrite official literary text.
 * - `I — O Exílio` carries the official verbatim authorial manuscript (v3);
 *   unreleased unveilings (`II`–`V`) remain `null` until inserted verbatim by the author.
 * - Provide a clean manuscript registration hook (`registerAuthorialUnveilingManuscript`)
 *   so future official authorial texts drop straight into the contemplative continuous reader.
 * - Zero dialogue choices, zero quizzes, zero exercises; supports pause and full narration.
 */

export type AlchemyPhaseId = 'nigredo' | 'albedo' | 'citrinitas' | 'rubedo';

export type NigredoUnveilingId =
  | 'nigredo_1_exilio'
  | 'nigredo_2_matriz'
  | 'nigredo_3_recepcao'
  | 'nigredo_4_copresenca'
  | 'nigredo_5_retorno';

export type AnatomiaManuscriptBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'italic'; text: string }
  | { kind: 'separator' };

export interface AnatomiaUnveilingSpec {
  id: string;
  order: number; // 1..22
  romanIndex: string;
  title: string;
  subtitle?: string;
  phase: AlchemyPhaseId;
  phaseLabel: string;
  requiredEpisodes: readonly string[];
  requiredRupture: NigredoRuptureId | null;
  thresholdNote: string;
  /** Official authorial manuscript paragraphs; null until inserted verbatim by the author */
  manuscriptParagraphs: readonly string[] | null;
  /** Exact typographic blocks (italic framing, prose paragraphs, section separators) */
  manuscriptBlocks?: readonly AnatomiaManuscriptBlock[] | null;
}

export const TOTAL_ANATOMIA_UNVEILINGS = 22;

/**
 * Official verbatim manuscript of Desvelamento I — O Exílio ("Aquilo que a sombra aprisiona"),
 * incorporated word-for-word from the author's latest definitive manuscript.
 */
export const DESVELAMENTO_I_EXILIO_BLOCKS: readonly AnatomiaManuscriptBlock[] = [
  // Opening narrative frame
  {
    kind: 'italic',
    text: 'Depois do espelho, o Bode cobriu o vidro com o pano e foi lavar as xícaras. Não serviu café. Quando voltei à mesa, havia folhas dobradas sob o pires da xícara marcada. A letra era inclinada, firme, sem pressa. Não estava escrito que eram para mim. Também não estava escrito que não eram.',
  },
  { kind: 'separator' },
  // Section 1
  {
    kind: 'paragraph',
    text: 'Você passou dezessete manhãs olhando para aquilo que tinha deixado no escuro. Diante do espelho, disse: eu vi. Ver é o começo. Agora falta compreender o que ficou preso junto com aquilo que você viu.',
  },
  {
    kind: 'paragraph',
    text: 'Porque ninguém expulsa apenas uma parte de si.',
  },
  {
    kind: 'paragraph',
    text: 'Lembre-se da xícara amarrada ao pé da cadeira vazia. O café estava pronto. A corda era fina. A faca estava sobre a mesa. Entre sua mão e o café havia apenas um corte.',
  },
  {
    kind: 'paragraph',
    text: 'Foi isso que o exílio fez. Não levou apenas a faca. Levou o corte. E, com o corte, tudo o que dependia dele: o café daquela manhã, a corda que não se desfaz sozinha, o pão que ninguém fatia, a fruta que permanece inteira até apodrecer na fruteira.',
  },
  {
    kind: 'paragraph',
    text: 'Quando você expulsa uma força, expulsa também tudo aquilo que só por meio dela poderia chegar à sua vida.',
  },
  {
    kind: 'paragraph',
    text: 'A raiva guarda fronteiras. O medo reconhece perigos. O desejo põe a mão a trabalhar. A tristeza abre espaço para aquilo que foi perdido. Uma faca pode ferir uma mão. Mas quem condena a lâmina inteira por causa do ferimento deixa a mão sem uma de suas possibilidades.',
  },
  {
    kind: 'paragraph',
    text: 'Você quis proteger a mão daquilo que a lâmina poderia fazer. Esqueceu de perguntar o que a mão deixaria de fazer sem ela.',
  },
  {
    kind: 'paragraph',
    text: 'Você ouviu isso atrás da porta baixa: Não. Chega. Eu avisei. Durante muito tempo, você acreditou que a raiva começava no grito. Mas o grito é, muitas vezes, o que resta de uma palavra que passou anos sem achar saída.',
  },
  {
    kind: 'paragraph',
    text: 'Antes do incêndio, havia uma fronteira. Antes da fronteira, havia alguma coisa que precisava ser protegida. Na manhã do sal, você viu a linha guardar a vela sem fechar a porta e sem expulsar ninguém. Não era incêndio. Era limite.',
  },
  {
    kind: 'paragraph',
    text: 'Lembre-se do animal atrás da porta. Deixei água perto dele porque o rosnado não dizia tudo. Os dentes eram dentes. A sede também era sede.',
  },
  {
    kind: 'paragraph',
    text: 'Quem escuta apenas o rosnado fecha a porta e acredita que resolveu alguma coisa. O animal continua lá dentro, com sede, aprendendo que tudo o que se aproxima traz consigo uma tranca. E quanto mais tempo passa, mais difícil se torna distinguir aquilo que ele era daquilo que precisou tornar-se para sobreviver ao confinamento.',
  },
  {
    kind: 'paragraph',
    text: 'Você conheceu o animal depois da ferida.',
  },
  {
    kind: 'paragraph',
    text: 'Ainda não perguntou como ele era antes dela.',
  },
  {
    kind: 'paragraph',
    text: 'Nem o que ele poderia tornar-se numa casa em que nem toda mão trouxesse uma tranca.',
  },
  { kind: 'separator' },
  // Section 2
  {
    kind: 'paragraph',
    text: 'Há um exílio que todos reconhecem: a raiva trancada, o desejo escondido, o medo varrido para debaixo do tapete.',
  },
  {
    kind: 'paragraph',
    text: 'Há outro, mais difícil de perceber, porque mora na luz.',
  },
  {
    kind: 'paragraph',
    text: 'Lembre-se da lâmpada branca que mostrava a poeira e escondia a porta. Da xícara branca por fora e escura por dentro. Do açúcar derramado sobre a madeira e daquela palavra escrita no quadro:',
  },
  {
    kind: 'paragraph',
    text: 'Sim.',
  },
  {
    kind: 'paragraph',
    text: 'E, embaixo, em letra menor: mesmo quando queria dizer não.',
  },
  {
    kind: 'paragraph',
    text: 'Você esfregou aquele açúcar, e a mancha só cresceu. Nem tudo que adoça deixa as coisas limpas. Uma bondade que exige o desaparecimento da própria vontade conserva uma prisão debaixo de um nome bonito.',
  },
  {
    kind: 'paragraph',
    text: 'Há pessoas que aprenderam a ser tão compreensivas que perderam a capacidade de discordar. Tão generosas que já não sabem receber. Tão responsáveis que esqueceram como brincar. Tão fortes que transformaram o próprio cansaço numa coisa vergonhosa.',
  },
  {
    kind: 'paragraph',
    text: 'Você as vê à luz do dia. São admiradas, recebem elogios, tornam-se exemplos. Poucos percebem quanto custa manter acesa aquela lâmpada.',
  },
  {
    kind: 'paragraph',
    text: 'Até a luz se torna carcereira quando só deixa existir aquilo que consegue iluminar sem se contrariar.',
  },
  {
    kind: 'paragraph',
    text: 'Houve um tempo em que se apresentavam dois bodes diante do Senhor. Lançavam-se sortes sobre os dois. Um era oferecido em sacrifício. O outro recebia sobre si as faltas do povo e era enviado ao deserto. Por caminhos diferentes, ambos deixavam de andar entre os seus.',
  },
  {
    kind: 'paragraph',
    text: 'Antes da sorte, havia dois bodes.',
  },
  {
    kind: 'paragraph',
    text: 'Nenhum deles carregava, na própria pele, o nome do lugar para onde seria levado.',
  },
  {
    kind: 'paragraph',
    text: 'Conheço bem o caminho que leva ao deserto.',
  },
  {
    kind: 'paragraph',
    text: 'Mas aprendi também a desconfiar dos altares.',
  },
  {
    kind: 'paragraph',
    text: 'A pureza que você exibe e a raiva que você esconde saíram de casa no mesmo dia, por portas diferentes.',
  },
  {
    kind: 'paragraph',
    text: 'Uma recebeu flores.',
  },
  {
    kind: 'paragraph',
    text: 'A outra recebeu pedras.',
  },
  {
    kind: 'paragraph',
    text: 'E você ficou entre as duas, tentando descobrir qual delas podia chamar de sua.',
  },
  {
    kind: 'paragraph',
    text: 'O resto dessa história pede duas xícaras na mesma mesa. Ainda não é a manhã delas.',
  },
  { kind: 'separator' },
  // Section 3
  {
    kind: 'paragraph',
    text: 'Aprende-se a expulsar cedo. Às vezes, numa casa em que uma criança só recebe colo quando fica quieta. Ela precisa daquele colo, e uma criança não discute com aquilo de que precisa para viver.',
  },
  {
    kind: 'paragraph',
    text: 'Descobre, aos poucos, que uma palavra de desagrado fecha os braços de quem a acolhe. Que certas perguntas mudam o rosto de quem deveria protegê-la. Que algumas vontades tornam sua presença inconveniente. Aprende a calar antes mesmo de saber dar nome ao que está fazendo.',
  },
  {
    kind: 'paragraph',
    text: 'O que ficou no porão daquela casa? A vontade da criança, certamente.',
  },
  {
    kind: 'paragraph',
    text: 'Mas olhe melhor.',
  },
  {
    kind: 'paragraph',
    text: 'Ficou também a possibilidade de ser amada enquanto dizia não.',
  },
  {
    kind: 'paragraph',
    text: 'Essa é a perda maior. A criança poderia conhecer o afeto e a vontade na mesma tarde, no mesmo corpo, diante da mesma pessoa. Aprendeu, em vez disso, a viver um à custa do outro. O que aquela casa não soube acolher, a criança aprendeu a condenar em si.',
  },
  {
    kind: 'paragraph',
    text: 'Cresceu. Mudou de casa. Conheceu outras pessoas. Mas a condição que aprendeu para receber afeto mudou-se com ela. Agora, diante de pessoas que nunca lhe pediram silêncio, continua oferecendo silêncio em troca de permanecer perto.',
  },
  {
    kind: 'paragraph',
    text: 'O passado achou um modo de participar do presente sem anunciar sua chegada. É assim que certas portas permanecem fechadas muito depois de terem desaparecido as mãos que as fecharam.',
  },
  {
    kind: 'paragraph',
    text: 'Nem tudo que você encontrou no porão chegou lá pelas suas mãos. Algumas portas já estavam trancadas quando você aprendeu a andar. Há casas que ensinam o medo sem jamais pronunciar o nome dele. E há crianças que crescem acreditando que o tamanho da casa é o tamanho do mundo.',
  },
  { kind: 'separator' },
  // Section 4
  {
    kind: 'paragraph',
    text: 'O exílio não destrói aquilo que foi expulso.',
  },
  {
    kind: 'paragraph',
    text: 'Retira-lhe o lugar.',
  },
  {
    kind: 'paragraph',
    text: 'A força continua existindo, mas precisa de outras saídas para participar da vida. O não que não cabe na palavra sai como atraso, como distância, como irritação por coisa pequena, como um cansaço que ninguém explica.',
  },
  {
    kind: 'paragraph',
    text: 'Às vezes, nem sequer sai. A pessoa simplesmente fica sem a ferramenta de que precisava e chama essa ausência de temperamento. Diz que nasceu assim. Que nunca foi capaz. Que determinadas coisas não são para ela.',
  },
  {
    kind: 'paragraph',
    text: 'E acaba confundindo a extensão da própria prisão com a extensão de sua natureza.',
  },
  {
    kind: 'paragraph',
    text: 'Veja aquela criança, agora adulta, numa tarde qualquer. Um amigo pede ajuda. Ela está cansada. Precisava daquela tarde para si. Diz sim.',
  },
  {
    kind: 'paragraph',
    text: 'O amigo escuta a palavra que recebeu, não aquela que ficou presa na garganta. Organiza o dia contando com ela. Se isso se repete, passa a reservar para ela um lugar em seus planos. A disponibilidade vira costume. O costume vira expectativa. A expectativa vira a forma da amizade.',
  },
  {
    kind: 'paragraph',
    text: 'E aquela pessoa, cada vez mais cansada, olha em volta e encontra uma convivência inteira em que parece não haver lugar para descansar. Conclui que o mundo é assim.',
  },
  {
    kind: 'paragraph',
    text: 'Parte daquele mundo havia aprendido a responder ao que ouviu.',
  },
  {
    kind: 'paragraph',
    text: 'Observe o caminho, porque é por ele que o invisível ganha corpo. O que não teve passagem na palavra modificou o que foi dito. O que foi dito modificou a ação. A ação encontrou a resposta de outra pessoa. A resposta, repetida, organizou uma relação. E a relação passou a devolver, todos os dias, uma realidade em que aquela vontade tinha pouco lugar.',
  },
  {
    kind: 'paragraph',
    text: 'A lição da primeira casa ganhou a aparência de uma lei do mundo.',
  },
  {
    kind: 'paragraph',
    text: 'O que estava no porão já não está apenas no porão.',
  },
  {
    kind: 'paragraph',
    text: 'Ganhou móveis.',
  },
  {
    kind: 'paragraph',
    text: 'Ganhou horários.',
  },
  {
    kind: 'paragraph',
    text: 'Ganhou testemunhas.',
  },
  {
    kind: 'paragraph',
    text: 'É assim que uma ausência interior adquire arquitetura. Há quem passe anos reorganizando os móveis de uma casa sem perceber que foi a ausência de uma força que deu àquela casa sua forma.',
  },
  {
    kind: 'paragraph',
    text: 'Se aquela pessoa finalmente disser que precisa descansar, o amigo talvez acolha a recusa e até estranhe que ela tenha demorado tanto a falar. Talvez insista, porque se acostumou a receber o que ela sempre ofereceu. As duas respostas dizem a verdade sobre aquela amizade. Nenhuma delas diz a verdade inteira sobre ela.',
  },
  {
    kind: 'paragraph',
    text: 'Agora existe uma possibilidade de encontro que antes não tinha passagem. A resposta do outro vai revelar o que o silêncio mantinha desconhecido.',
  },
  {
    kind: 'paragraph',
    text: 'O mundo tem outras mãos além das suas. Algumas oferecem ajuda; outras apertam nós que você não fez. Há nós que pedem duas mãos.',
  },
  {
    kind: 'paragraph',
    text: 'Sua participação na realidade é verdadeira. E justamente por isso aquilo que você recupera dentro de si ganha expressão para além de você.',
  },
  { kind: 'separator' },
  // Section 5
  {
    kind: 'paragraph',
    text: 'Volte à xícara amarrada. Cortar a corda devolveu o que já estava sobre a mesa: um café que só esperava.',
  },
  {
    kind: 'paragraph',
    text: 'Mas o exílio guarda uma perda mais silenciosa do que essa. Existem coisas cuja ausência você jamais lamentou porque nunca chegou a conhecê-las.',
  },
  {
    kind: 'paragraph',
    text: 'A amizade em que poderia discordar e continuar perto.',
  },
  {
    kind: 'paragraph',
    text: 'O amor que acolheria sua força sem exigir sua submissão.',
  },
  {
    kind: 'paragraph',
    text: 'O limite dito na hora certa, que pouparia o grito de depois.',
  },
  {
    kind: 'paragraph',
    text: 'A alegria que teria conhecido se não tivesse aprendido a desconfiar do prazer.',
  },
  {
    kind: 'paragraph',
    text: 'A obra que começaria se sua imaginação saísse do esconderijo, aprendesse um ofício e aceitasse que os primeiros traços saíssem tortos.',
  },
  {
    kind: 'paragraph',
    text: 'Os lugares que conheceria. As pessoas que cruzariam seu caminho. As conversas que só aconteceriam depois de uma palavra que você nunca pronunciou.',
  },
  {
    kind: 'paragraph',
    text: 'Você costuma chamar de perda aquilo que um dia teve e deixou de ter. Mas também se perde aquilo que foi impedido de chegar.',
  },
  {
    kind: 'paragraph',
    text: 'No porão não há somente lembranças.',
  },
  {
    kind: 'paragraph',
    text: 'Há começos.',
  },
  {
    kind: 'paragraph',
    text: 'Não há ali uma obra pronta esperando resgate. Há forças que ainda não tomaram matéria, relações que ainda não acharam caminho, criações que ainda não ganharam forma na vida que você está vivendo.',
  },
  {
    kind: 'paragraph',
    text: 'Pense numa mão que nunca aprendeu a tocar um instrumento porque, muito cedo, ouviu que deveria dedicar seu tempo a coisas úteis.',
  },
  {
    kind: 'paragraph',
    text: 'O que foi exilado naquela mão? A música? Sim. Mas também a tarde em que alguém a escutaria. A amizade que nasceria daquele encontro. A melodia que chegaria a outra pessoa justamente quando lhe faltassem palavras.',
  },
  {
    kind: 'paragraph',
    text: 'Uma força não termina em si mesma. Ela abre relações. Uma relação abre acontecimentos. Um acontecimento abre caminhos pelos quais outras vidas recebem possibilidades novas.',
  },
  {
    kind: 'paragraph',
    text: 'Eis por que o exílio é maior do que você imaginava. A sombra não aprisiona somente uma parte de você. Aprisiona também as possibilidades de realidade que dependem dessa parte para nascer.',
  },
  {
    kind: 'paragraph',
    text: 'Você acreditava ter guardado ali aquilo que ameaçava sua bondade.',
  },
  {
    kind: 'paragraph',
    text: 'Olhe novamente.',
  },
  {
    kind: 'paragraph',
    text: 'Havia uma mão que poderia proteger, uma palavra que poderia libertar, uma imaginação que ainda precisava aprender a construir.',
  },
  {
    kind: 'paragraph',
    text: 'Nem tudo que ficou no porão era um mal que você precisava impedir.',
  },
  {
    kind: 'paragraph',
    text: 'Havia ali um bem que você ainda não sabia fazer.',
  },
  {
    kind: 'paragraph',
    text: 'Você acreditava que descer ao porão era procurar aquilo que havia perdido. Agora começa a compreender que também está procurando aquilo que, por causa dessa perda, nunca pôde receber. E o que a vida, por sua vez, não pôde receber de você.',
  },
  { kind: 'separator' },
  // Section 6
  {
    kind: 'paragraph',
    text: 'Por isso, não confunda integração com a simples abertura de todas as portas. Não tire a faca do porão para colocá-la no trono.',
  },
  {
    kind: 'paragraph',
    text: 'A mão que aprende a cortar aprende também a pousar a lâmina.',
  },
  {
    kind: 'paragraph',
    text: 'Não devolva ao animal a ferida como se ela fosse seu nome.',
  },
  {
    kind: 'paragraph',
    text: 'A raiva guarda o limite sem governar a casa. O medo avisa sem escolher todos os caminhos. O desejo cria sem transformar tudo em propriedade. O afeto permanece sem exigir que a vontade se ajoelhe.',
  },
  {
    kind: 'paragraph',
    text: 'Restituir uma força é devolver-lhe a mesa, não o trono.',
  },
  {
    kind: 'paragraph',
    text: 'Você não precisa escolher entre a mão que acaricia e a mão que estabelece um limite. Precisa descobrir como ambas pertencem à mesma pessoa.',
  },
  {
    kind: 'paragraph',
    text: 'Quem ficou no porão precisa aprender a viver na casa. E a casa, que se acostumou à sua ausência, também precisa aprender a recebê-lo.',
  },
  {
    kind: 'paragraph',
    text: 'A integração começa quando aquilo que só conseguia existir expulsando outra coisa aprende a existir em sua presença. Quando a firmeza já não precisa expulsar a ternura. Quando a razão consegue permanecer diante do mistério. Quando o prazer cabe ao lado da responsabilidade. Quando você ama alguém sem abandonar a própria vontade.',
  },
  {
    kind: 'paragraph',
    text: 'A vida se torna maior porque já não precisa dividir-se para continuar existindo.',
  },
  {
    kind: 'paragraph',
    text: 'Lembre-se da lasca na porcelana. A marca permaneceu. O café também.',
  },
  {
    kind: 'paragraph',
    text: 'A xícara não precisou recuperar sua aparência anterior para voltar a servir. Precisou continuar inteira em sua função, incluindo aquilo que sua história havia deixado nela.',
  },
  {
    kind: 'paragraph',
    text: 'Você passou tempo demais imaginando que tornar-se inteiro seria voltar a ser o que era antes da ferida.',
  },
  {
    kind: 'paragraph',
    text: 'A inteireza que você procura é maior do que aquela que conheceu: uma forma de existir que agora acolhe aquilo cuja presença antes parecia impossível.',
  },
  { kind: 'separator' },
  // Section 7
  {
    kind: 'paragraph',
    text: 'Quando desceu os degraus do porão, a pequena luz da lamparina não iluminou tudo. Revelou o bastante para que você reconhecesse algumas coisas.',
  },
  {
    kind: 'paragraph',
    text: 'A faca.',
  },
  {
    kind: 'paragraph',
    text: 'O pano.',
  },
  {
    kind: 'paragraph',
    text: 'O frasco.',
  },
  {
    kind: 'paragraph',
    text: 'A palavra que finalmente ganhou lugar sobre a mesa.',
  },
  {
    kind: 'paragraph',
    text: 'Nenhuma delas precisava desaparecer para que você pudesse subir. O que precisava mudar era a relação que mantinha com elas.',
  },
  {
    kind: 'paragraph',
    text: 'Agora compreenda o que aquela cafeteria esteve mostrando desde a primeira manhã.',
  },
  {
    kind: 'paragraph',
    text: 'A luz que escolhe o que pode aparecer.',
  },
  {
    kind: 'paragraph',
    text: 'O açúcar que disfarça o amargo.',
  },
  {
    kind: 'paragraph',
    text: 'A cadeira que espera.',
  },
  {
    kind: 'paragraph',
    text: 'A porta que permanece fechada.',
  },
  {
    kind: 'paragraph',
    text: 'A voz que insiste.',
  },
  {
    kind: 'paragraph',
    text: 'O animal que conserva a ferida.',
  },
  {
    kind: 'paragraph',
    text: 'A corda que prende uma xícara pronta para ser bebida.',
  },
  {
    kind: 'paragraph',
    text: 'Tudo isso tem uma coisa em comum. Cada elemento ocupa determinado lugar porque existe uma relação que o conserva ali.',
  },
  {
    kind: 'paragraph',
    text: 'Mude a relação, e a disposição da casa começa a mudar.',
  },
  {
    kind: 'paragraph',
    text: 'O que só sabia rosnar ganha voz.',
  },
  {
    kind: 'paragraph',
    text: 'O que precisava esconder-se ganha companhia.',
  },
  {
    kind: 'paragraph',
    text: 'O que estava imóvel entra no movimento.',
  },
  {
    kind: 'paragraph',
    text: 'E coisas que nunca tiveram lugar naquela casa começam a chegar.',
  },
  {
    kind: 'paragraph',
    text: 'É por isso que eu não lhe pedi que destruísse o porão. Uma casa se torna maior quando aprende a habitar os espaços que antes precisava manter fechados.',
  },
  { kind: 'separator' },
  // Section 8
  {
    kind: 'paragraph',
    text: 'Mas há algo que acontece com frequência a quem acaba de reconhecer a própria sombra.',
  },
  {
    kind: 'paragraph',
    text: 'Assusta-se com o que viu.',
  },
  {
    kind: 'paragraph',
    text: 'E, desejando nunca mais voltar à antiga prisão, começa a vigiar cada pensamento, corrigir cada sentimento, alinhar cada gesto. Passa a desconfiar da própria espontaneidade. Quer uma vida em que nada volte a surpreendê-lo.',
  },
  {
    kind: 'paragraph',
    text: 'Acaba construindo, à luz do que aprendeu, outra forma de confinamento.',
  },
  {
    kind: 'paragraph',
    text: 'O carcereiro aprendeu novas palavras.',
  },
  {
    kind: 'paragraph',
    text: 'Agora fala de consciência, equilíbrio e integração.',
  },
  {
    kind: 'paragraph',
    text: 'Continua carregando as chaves.',
  },
  {
    kind: 'paragraph',
    text: 'Você já olhou para o espelho.',
  },
  {
    kind: 'paragraph',
    text: 'Agora olhe para a casa.',
  },
  {
    kind: 'paragraph',
    text: 'Veja onde cada coisa foi posta, quem ainda entra, quem já não entra e quais portas precisam continuar fechadas para que tudo permaneça exatamente como está.',
  },
  {
    kind: 'italic',
    text: 'Uma prisão também pode ser muito bem arrumada.',
  },
  { kind: 'separator' },
  // Closing narrative frame
  {
    kind: 'italic',
    text: 'Dobrei as folhas e guardei-as no bolso do casaco. O Bode continuava lavando as xícaras, de costas para mim. Na saída, percebi que tinha alinhado a cadeira à mesa antes de ir embora.',
  },
  {
    kind: 'italic',
    text: 'Na manhã seguinte, tentei colocar cada coisa no lugar. Foi assim que descobri o tamanho do meu medo.',
  },
] as const;

export const DESVELAMENTO_I_EXILIO_PARAGRAPHS: readonly string[] =
  DESVELAMENTO_I_EXILIO_BLOCKS.filter(
    (b): b is { kind: 'paragraph' | 'italic'; text: string } => b.kind !== 'separator'
  ).map((b) => b.text);

export const NIGREDO_UNVEILINGS: readonly AnatomiaUnveilingSpec[] = [
  {
    id: 'nigredo_1_exilio',
    order: 1,
    romanIndex: 'I',
    title: 'I — O Exílio',
    subtitle: 'Aquilo que a sombra aprisiona',
    phase: 'nigredo',
    phaseLabel: 'Nigredo · Portal I',
    requiredEpisodes: ['017', 'ruptura_1'],
    requiredRupture: 'ruptura_1',
    thresholdNote: 'Desbloqueado após a Xícara 017 e a Primeira Ruptura.',
    manuscriptParagraphs: DESVELAMENTO_I_EXILIO_PARAGRAPHS,
    manuscriptBlocks: DESVELAMENTO_I_EXILIO_BLOCKS,
  },
  {
    id: 'nigredo_2_matriz',
    order: 2,
    romanIndex: 'II',
    title: 'II — A Matriz',
    phase: 'nigredo',
    phaseLabel: 'Nigredo · Portal II',
    requiredEpisodes: ['034', 'ruptura_2'],
    requiredRupture: 'ruptura_2',
    thresholdNote: 'Desbloqueado após a Segunda Ruptura da Nigredo.',
    manuscriptParagraphs: null,
    manuscriptBlocks: null,
  },
  {
    id: 'nigredo_3_recepcao',
    order: 3,
    romanIndex: 'III',
    title: 'III — A Recepção',
    phase: 'nigredo',
    phaseLabel: 'Nigredo · Portal III',
    requiredEpisodes: ['051', 'ruptura_3'],
    requiredRupture: 'ruptura_3',
    thresholdNote: 'Desbloqueado após a Terceira Ruptura da Nigredo.',
    manuscriptParagraphs: null,
    manuscriptBlocks: null,
  },
  {
    id: 'nigredo_4_copresenca',
    order: 4,
    romanIndex: 'IV',
    title: 'IV — A Copresença',
    phase: 'nigredo',
    phaseLabel: 'Nigredo · Portal IV',
    requiredEpisodes: ['068', 'ruptura_4'],
    requiredRupture: 'ruptura_4',
    thresholdNote: 'Desbloqueado após a Quarta Ruptura da Nigredo.',
    manuscriptParagraphs: null,
    manuscriptBlocks: null,
  },
  {
    id: 'nigredo_5_retorno',
    order: 5,
    romanIndex: 'V',
    title: 'V — O Retorno',
    phase: 'nigredo',
    phaseLabel: 'Nigredo · Portal V',
    requiredEpisodes: ['085', 'ruptura_5'],
    requiredRupture: 'ruptura_5',
    thresholdNote: 'Desbloqueado após a Quinta Ruptura — encerramento da Nigredo.',
    manuscriptParagraphs: null,
    manuscriptBlocks: null,
  },
] as const;

const manuscriptRegistry = new Map<string, readonly string[]>();

/**
 * Registers verbatim authorial manuscript paragraphs for an unveiling without altering
 * its narrative gating or structure (§14).
 */
export function registerAuthorialUnveilingManuscript(
  unveilingId: string,
  paragraphs: readonly string[]
): void {
  const cleaned = paragraphs.map((p) => p.trim()).filter(Boolean);
  if (cleaned.length > 0) {
    manuscriptRegistry.set(unveilingId, cleaned);
  }
}

export function clearRegisteredManuscriptsForTests(): void {
  manuscriptRegistry.clear();
}

export function getAnatomiaUnveiling(id: string): AnatomiaUnveilingSpec | null {
  const base = NIGREDO_UNVEILINGS.find((u) => u.id === id);
  if (!base) return null;
  const injected = manuscriptRegistry.get(id);
  return injected
    ? {
        ...base,
        manuscriptParagraphs: injected,
        manuscriptBlocks: injected.map((text) => ({ kind: 'paragraph' as const, text })),
      }
    : base;
}

export function listNigredoUnveilings(): AnatomiaUnveilingSpec[] {
  return NIGREDO_UNVEILINGS.map((u) => {
    const injected = manuscriptRegistry.get(u.id);
    return injected
      ? {
          ...u,
          manuscriptParagraphs: injected,
          manuscriptBlocks: injected.map((text) => ({ kind: 'paragraph' as const, text })),
        }
      : u;
  });
}

/**
 * Strict post-Ruptura availability gate (§14).
 * Guarantees `I — O Exílio` and all subsequent unveilings NEVER unlock during mornings 001–010.
 */
export function isAnatomiaUnveilingUnlocked(
  world: WorldState,
  unveilingId: string
): boolean {
  const spec = NIGREDO_UNVEILINGS.find((u) => u.id === unveilingId);
  if (!spec) return false;
  const completed: readonly string[] = world.dramaturgia.completedEpisodes;
  return spec.requiredEpisodes.every((epId) => completed.includes(epId));
}

export function getUnlockedAnatomiaUnveilings(world: WorldState): AnatomiaUnveilingSpec[] {
  return listNigredoUnveilings().filter((u) => isAnatomiaUnveilingUnlocked(world, u.id));
}

export function markAnatomiaUnveilingRead(world: WorldState, unveilingId: string): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const existing = nb.anatomiaReadIds ?? [];
  if (existing.includes(unveilingId)) return world;
  return {
    ...world,
    personalNotebook: {
      ...nb,
      anatomiaReadIds: [...existing, unveilingId],
    },
  };
}

export function saveAnatomiaReadingProgress(
  world: WorldState,
  unveilingId: string,
  scrollRatio: number
): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const clamped = Number(Math.max(0, Math.min(1, Number.isFinite(scrollRatio) ? scrollRatio : 0)).toFixed(3));
  const prevPositions = nb.anatomiaReadingPositions ?? {};
  if (prevPositions[unveilingId] === clamped) return world;
  return {
    ...world,
    personalNotebook: {
      ...nb,
      anatomiaReadingPositions: {
        ...prevPositions,
        [unveilingId]: clamped,
      },
    },
  };
}

export interface AnatomiaNarrationSegment {
  segmentIndex: number;
  /** Index inside manuscriptBlocks (-1 for the spoken title/subtitle lead) */
  blockIndex: number;
  text: string;
}

export function normalizeAnatomiaReadingAnchor(
  anchor: { blockIndex?: number; offsetRatio?: number; scrollRatio?: number } | null | undefined,
  totalBlocks?: number
): { blockIndex: number; offsetRatio: number; scrollRatio: number } {
  const maxBlock =
    typeof totalBlocks === 'number' && totalBlocks > 0 ? Math.max(0, Math.floor(totalBlocks) - 1) : Number.MAX_SAFE_INTEGER;
  const rawBlock = Number(anchor?.blockIndex ?? 0);
  const blockIndex = Math.max(0, Math.min(maxBlock, Number.isFinite(rawBlock) ? Math.floor(rawBlock) : 0));
  const rawOffset = Number(anchor?.offsetRatio ?? 0);
  const offsetRatio = Number(Math.max(0, Math.min(1, Number.isFinite(rawOffset) ? rawOffset : 0)).toFixed(3));
  const rawScroll = Number(anchor?.scrollRatio ?? 0);
  const scrollRatio = Number(Math.max(0, Math.min(1, Number.isFinite(rawScroll) ? rawScroll : 0)).toFixed(3));
  return { blockIndex, offsetRatio, scrollRatio };
}

/**
 * Persists block-anchored reading position alongside legacy scrollRatio so reopening,
 * changing font scale, changing line spacing, or resizing the window restores the exact passage.
 */
export function saveAnatomiaReadingAnchor(
  world: WorldState,
  unveilingId: string,
  anchor: { blockIndex: number; offsetRatio: number; scrollRatio: number }
): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const normalized = normalizeAnatomiaReadingAnchor(anchor);
  const prevAnchors = nb.anatomiaReadingAnchors ?? {};
  const prevPositions = nb.anatomiaReadingPositions ?? {};
  const existingAnchor = prevAnchors[unveilingId];
  const existingPos = prevPositions[unveilingId];
  if (
    existingAnchor &&
    existingAnchor.blockIndex === normalized.blockIndex &&
    existingAnchor.offsetRatio === normalized.offsetRatio &&
    existingAnchor.scrollRatio === normalized.scrollRatio &&
    existingPos === normalized.scrollRatio
  ) {
    return world;
  }
  return {
    ...world,
    personalNotebook: {
      ...nb,
      anatomiaReadingPositions: {
        ...prevPositions,
        [unveilingId]: normalized.scrollRatio,
      },
      anatomiaReadingAnchors: {
        ...prevAnchors,
        [unveilingId]: normalized,
      },
    },
  };
}

/**
 * Resolves the active block anchor for an unveiling, falling back smoothly to legacy
 * scrollRatio-only saves so older save slots resume at the proportional paragraph.
 */
export function resolveAnatomiaReadingAnchor(
  world: WorldState,
  unveilingId: string,
  totalBlocks: number
): { blockIndex: number; offsetRatio: number; scrollRatio: number } {
  const nb = world.personalNotebook;
  const savedAnchor = nb?.anatomiaReadingAnchors?.[unveilingId];
  if (savedAnchor) {
    return normalizeAnatomiaReadingAnchor(savedAnchor, totalBlocks);
  }
  const legacyRatio = nb?.anatomiaReadingPositions?.[unveilingId] ?? 0;
  const clampedRatio = Number(Math.max(0, Math.min(1, Number.isFinite(legacyRatio) ? legacyRatio : 0)).toFixed(3));
  const maxBlock = Math.max(0, Math.floor(totalBlocks) - 1);
  const inferredBlock = clampedRatio > 0.01 ? Math.min(maxBlock, Math.round(clampedRatio * maxBlock)) : 0;
  return {
    blockIndex: inferredBlock,
    offsetRatio: 0,
    scrollRatio: clampedRatio,
  };
}

/**
 * Builds the paragraph-by-paragraph spoken narration queue without modifying a single
 * word of the verbatim authorial manuscript.
 */
export function buildNarrationParagraphQueue(
  unveiling: AnatomiaUnveilingSpec
): AnatomiaNarrationSegment[] {
  const blocks: readonly AnatomiaManuscriptBlock[] =
    unveiling.manuscriptBlocks && unveiling.manuscriptBlocks.length > 0
      ? unveiling.manuscriptBlocks
      : unveiling.manuscriptParagraphs && unveiling.manuscriptParagraphs.length > 0
        ? unveiling.manuscriptParagraphs.map((text) => ({ kind: 'paragraph' as const, text }))
        : [];
  if (blocks.length === 0) return [];

  const segments: AnatomiaNarrationSegment[] = [];
  const lead = unveiling.subtitle
    ? `${unveiling.title}. ${unveiling.subtitle}.`
    : `${unveiling.title}.`;
  segments.push({
    segmentIndex: 0,
    blockIndex: -1,
    text: lead,
  });

  blocks.forEach((block, idx) => {
    if (block.kind === 'separator') return;
    const text = block.text.trim();
    if (!text) return;
    segments.push({
      segmentIndex: segments.length,
      blockIndex: idx,
      text,
    });
  });

  return segments;
}

/**
 * Guarantees narration resumes from the last started paragraph/segment instead of
 * restarting the entire manuscript from segment 0.
 */
export function resolveNarrationResumeIndex(
  lastStartedSegmentIndex: number | null | undefined,
  totalSegments: number
): number {
  if (totalSegments <= 0) return 0;
  if (typeof lastStartedSegmentIndex !== 'number' || !Number.isFinite(lastStartedSegmentIndex)) {
    return 0;
  }
  return Math.max(0, Math.min(totalSegments - 1, Math.floor(lastStartedSegmentIndex)));
}

/**
 * Finds the best narration queue index for a given visible manuscript block index
 * when starting narration freshly while already scrolled into the text.
 */
export function resolveStartingNarrationSegmentForBlock(
  queue: readonly AnatomiaNarrationSegment[],
  activeBlockIndex: number
): number {
  if (queue.length === 0) return 0;
  if (activeBlockIndex <= 0) return 0;
  const match = queue.find((seg) => seg.blockIndex >= activeBlockIndex);
  return match ? match.segmentIndex : queue.length - 1;
}

export function updateAnatomiaReaderPrefs(
  world: WorldState,
  prefs: {
    readerFontScale?: 'normal' | 'comfortable' | 'large';
    readerLineSpacing?: 'normal' | 'relaxed';
  }
): WorldState {
  const nb = world.personalNotebook ?? createInitialPersonalNotebookState();
  const nextFont = prefs.readerFontScale ?? nb.readerFontScale ?? 'comfortable';
  const nextSpacing = prefs.readerLineSpacing ?? nb.readerLineSpacing ?? 'relaxed';
  if (nb.readerFontScale === nextFont && nb.readerLineSpacing === nextSpacing) {
    return world;
  }
  return {
    ...world,
    personalNotebook: {
      ...nb,
      readerFontScale: nextFont,
      readerLineSpacing: nextSpacing,
    },
  };
}

