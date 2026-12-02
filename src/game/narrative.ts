import { canAccessLimiarPerspective } from './scenes';
import { CharacterId, DialogueNode, WorldState } from './types';

export function getDialogueNode(
  characterId: CharacterId,
  nodeId: string,
  world: WorldState
): DialogueNode {
  const hasRegistered = (id: string) => world.journalEntries.some((e) => e.id === id);
  const drinkName = world.currentDrink?.name ?? 'café quente';

  if (characterId === 'bode') {
    switch (nodeId) {
      case 'bode_intro': {
        const rt = world.dramaturgia.sceneRuntime;
        const activeEp = world.dramaturgia.activeEpisodeId;
        const isFirstCoffeePending = !rt.scene001FirstCoffeeServed && !world.currentDrink;

        let introText =
          'A chuva continua insistindo lá fora. A mesa continua disposta. O que você deseja preparar ou observar?';
        let introWhisper = 'Ele ajusta a alça de sua lamparina sem pressa.';

        if (!world.hasMetBode || isFirstCoffeePending) {
          introText =
            'O sino acima da porta silencia e a chuva torna-se abafada. O anfitrião ergue os olhos escuros por cima da xícara rachada e pergunta apenas: — Café? Sou aquilo que você aprendeu a temer antes de conhecer.';
          introWhisper = 'Não havia placa na fachada. Ainda assim, a luz estava acesa.';
        } else if (rt.scene001SteamStairsObserved && !rt.cellarDoorDiscovered) {
          introText =
            '— O vapor na mesa subiu em degraus, não subiu? Olhe com calma para a parede escura ao fundo desta sala. A porta já estava ali.';
          introWhisper = 'Uma corrente fria e mineral atravessa o chão perto dos fundos.';
        } else if (activeEp === '002' && !rt.scene002ReflectionsCompared) {
          introText =
            '— Máscara também brilha quando está bem polida. Na mesa, compare o rosto no café com o sorriso na colher — e use o pano se a claridade branca ofuscar demais.';
          introWhisper = 'A lâmpada sobre a mesa redonda parece mais clara e fria hoje.';
        } else if (activeEp === '003' && !rt.scene003MedoNamed) {
          introText =
            '— Os frascos da bancada estão sem rótulo há tempo demais. Abra devagar. Quando algo voltar no quadro negro, dê a ele o nome que já tem.';
          introWhisper = 'Atrás do balcão, o quadro negro guarda marcas tênues de giz apagado.';
        } else if (activeEp === '004' && !rt.scene004CupsCompared) {
          introText =
            '— Culpa é palavra fácil. Espelho dá mais trabalho. Há uma segunda xícara e uma cadeira vazia à mesa — e o gato preto resolveu fazer companhia.';
          introWhisper = 'Um gato preto observa em silêncio perto da mesa redonda.';
        } else if (activeEp === '005' && rt.scene005SweetenerChoice === 'none') {
          introText =
            '— Açúcar depois da verdade é tempero. Antes dela, é esconderijo. Na mesa há açúcar derramado e uma pequena lousa cheia de “Sim”.';
          introWhisper = 'Ele não esconde o açucareiro nem pede que você recuse a doçura.';
        } else if (activeEp === '006' && !rt.scene006HairlineCrackHeard) {
          introText =
            '— Disciplina não é mutilar o fogo. É construir uma lareira. A xícara branca por fora espera suas duas mãos na Mesa Viva.';
          introWhisper = 'Ao longe, a agulha de um vinil repete o mesmo compasso.';
        } else if (activeEp === '007' && rt.scene007DoorOutcome === 'none') {
          introText =
            '— A sombra não arromba a casa quando encontra uma porta. Na mesa deixei o café sob tampa preta e a chave enferrujada. A porta úmida espera nos fundos.';
          introWhisper = 'De muito longe vem o som discreto de uma lâmina sendo afiada.';
        }

        return {
          id: 'bode_intro',
          speaker: 'O Bode',
          characterId: 'bode',
          text: introText,
          whisper: introWhisper,
          choices: [
            ...(isFirstCoffeePending
              ? [
                  {
                    id: 'bode_accept_first_coffee',
                    label: '— Sim, por favor. (Aceitar a primeira xícara)',
                    nextNodeId: 'bode_first_coffee_served',
                    effect: 'receive_first_coffee' as const,
                  },
                ]
              : [
                  {
                    id: 'bode_accept_coffee',
                    label: '— Quero passar outro café na Bancada.',
                    nextNodeId: 'bode_bancada_hint',
                    effect: 'welcome_jardineira' as const,
                  },
                ]),
            ...(rt.scene001SteamStairsObserved && !rt.cellarDoorDiscovered
              ? [
                  {
                    id: 'bode_notice_door_talk',
                    label: '— O vapor desenhou uma escada... há uma porta ao fundo.',
                    nextNodeId: 'bode_cellar_door_found',
                    effect: 'discover_cellar_door' as const,
                  },
                ]
              : []),
            ...(world.currentDrink
              ? [
                  {
                    id: 'bode_offer_drink',
                    label: `Oferecer "${drinkName}"`,
                    nextNodeId: 'bode_taste_coffee',
                    effect: 'serve_coffee_bode' as const,
                  },
                ]
              : []),
            {
              id: 'bode_ask_table',
              label: '— Há algo estranho na colher sobre a mesa.',
              nextNodeId: 'bode_spoon_reply',
            },
            ...(rt.cellarDoorDiscovered || world.journalEntries.length > 0
              ? [
                  {
                    id: 'bode_ask_limiar',
                    label: '— Aquela porta estreita leva ao porão?',
                    nextNodeId: 'bode_limiar_reply',
                    effect: 'open_limiar' as const,
                  },
                ]
              : []),
            {
              id: 'bode_leave_talk',
              label: 'Apenas assentir e observar a sala',
              nextNodeId: 'CLOSE',
            },
          ],
        };
      }

      case 'bode_first_coffee_served':
        return {
          id: 'bode_first_coffee_served',
          speaker: 'O Bode',
          characterId: 'bode',
          text: 'O Bode desliza a xícara rachada e fumegante na direção da mesa redonda. — Beba devagar ou apenas olhe o vapor subir. Às vezes o que está quente desenha o caminho antes que a gente faça perguntas.',
          whisper: 'O calor escuro do café já aguarda na Mesa Viva.',
          choices: [
            {
              id: 'bode_go_mesa_first',
              label: 'Sentar-se à Mesa Viva e observar o vapor',
              nextNodeId: 'CLOSE',
              effect: 'go_mesa',
            },
            {
              id: 'bode_go_bancada_first',
              label: 'Conhecer a Bancada de preparo',
              nextNodeId: 'CLOSE',
              effect: 'go_bancada',
            },
            {
              id: 'bode_stay_sala_first',
              label: 'Permanecer na sala por um instante',
              nextNodeId: 'CLOSE',
            },
          ],
        };

      case 'bode_cellar_door_found': {
        const canEnterLimiar = canAccessLimiarPerspective(world);
        return {
          id: 'bode_cellar_door_found',
          speaker: 'O Bode',
          characterId: 'bode',
          text: '— Ela sempre esteve ali, mas ninguém enxerga o porão enquanto está com pressa. Não precisa descer hoje. Basta saber que a porta existe.',
          whisper: 'A porta estreita nos fundos permanece nítida na penumbra.',
          choices: [
            ...(canEnterLimiar
              ? [
                  {
                    id: 'bode_view_limiar_after_001',
                    label: 'Aproximar-se da soleira da porta',
                    nextNodeId: 'CLOSE',
                    effect: 'go_limiar' as const,
                  },
                ]
              : []),
            {
              id: 'bode_return_table_after_001',
              label: 'Voltar à Mesa Viva',
              nextNodeId: 'CLOSE',
              effect: 'go_mesa',
            },
            {
              id: 'bode_stay_after_001',
              label: 'Permanecer na sala',
              nextNodeId: 'CLOSE',
            },
          ],
        };
      }

      case 'bode_bancada_hint':
        return {
          id: 'bode_bancada_hint',
          speaker: 'O Bode',
          characterId: 'bode',
          text: '— A bancada está pronta. O cobre já está quente, os frascos aguardam na prateleira. Mas não tenha pressa: o café é a hospitalidade. A mesa é onde as coisas começam a conversar entre si.',
          whisper: 'O sino da porta toca ao longe — uma visitante entra trazendo cheiro de terra molhada.',
          choices: [
            {
              id: 'bode_go_bancada',
              label: 'Ir à Bancada preparar café',
              nextNodeId: 'CLOSE',
              effect: 'go_bancada',
            },
            {
              id: 'bode_go_mesa',
              label: 'Sentar-se à Mesa Viva',
              nextNodeId: 'CLOSE',
              effect: 'go_mesa',
            },
            {
              id: 'bode_back',
              label: 'Permanecer na sala',
              nextNodeId: 'CLOSE',
            },
          ],
        };

      case 'bode_taste_coffee':
        return {
          id: 'bode_taste_coffee',
          speaker: 'O Bode',
          characterId: 'bode',
          text:
            world.currentDrink?.resonanceTag === 'estrela'
              ? `Ele aproxima "${drinkName}" do rosto, observa o reflexo escuro na superfície e sorri de modo quase imperceptível. — Você escutou o vidro antes de ferver a água. Se apagar a vela na mesa e aproximar o espelho dessa xícara, verá o que ela guarda.`
              : world.currentDrink?.resonanceTag === 'botanica'
                ? `O Bode prova "${drinkName}" em silêncio demorado. — Tem gosto de raiz que atravessou inverno. A jardineira ali perto apreciaria um gole — ou a planta que ela trouxe.`
                : `O Bode inclina a cabeça ao provar "${drinkName}". — Temperatura honesta. Não existem receitas corretas aqui, apenas relações. Aproxime esse vapor do espelho sobre a mesa e veja o que ele devolve.`,
          whisper: 'Ele pousa a xícara com um toque seco de porcelana sobre a madeira.',
          choices: [
            {
              id: 'bode_go_mesa_after_coffee',
              label: 'Levar o café à Mesa Viva',
              nextNodeId: 'CLOSE',
              effect: 'go_mesa',
            },
            {
              id: 'bode_ask_stay',
              label: '— Esta cafeteria estará aberta amanhã?',
              nextNodeId: 'bode_door_will_be_here',
            },
            {
              id: 'bode_close_after_coffee',
              label: 'Agradecer em silêncio',
              nextNodeId: 'CLOSE',
            },
          ],
        };

      case 'bode_spoon_reply':
        return {
          id: 'bode_spoon_reply',
          speaker: 'O Bode',
          characterId: 'bode',
          text: hasRegistered('ramo_no_papel')
            ? '— Você já registrou o ramo no papel. Então sabe que nem toda sombra pertence à luz que a cerca. Experimente colocá-la junto a algo que esqueceu como florescer.'
            : '— Uma sombra obedece à vela. A outra obedece ao que aquela prata já foi. Experimente mover a vela, bloquear a luz com o pano, ou deslizar a folha de papel por baixo dela.',
          whisper: 'O olhar dele desce brevemente para o seu caderno.',
          choices: [
            {
              id: 'bode_to_mesa_spoon',
              label: 'Investigar a Mesa Viva',
              nextNodeId: 'CLOSE',
              effect: 'go_mesa',
            },
            {
              id: 'bode_back_intro',
              label: 'Perguntar outra coisa',
              nextNodeId: 'bode_intro',
            },
          ],
        };

      case 'bode_limiar_reply': {
        const canEnterLimiar = canAccessLimiarPerspective(world);
        return {
          id: 'bode_limiar_reply',
          speaker: 'O Bode',
          characterId: 'bode',
          text: canEnterLimiar
            ? world.dramaturgia.ruptura1Uncovered
              ? '— Ver a sombra não muda a casa. Parar de fingir que não viu, muda. A porta continua ali quando quiser olhar outra vez.'
              : '— O porão guarda o que ainda olha de volta. Não há pressa, nem obrigação de descer antes da hora.'
            : '— A porta sempre esteve nos fundos, mas hoje basta saber que ela existe. Ainda há café na mesa antes de qualquer descida.',
          whisper: 'A chuva continua firme nas vidraças altas.',
          choices: [
            ...(canEnterLimiar
              ? [
                  {
                    id: 'bode_to_limiar',
                    label: 'Aproximar-se da Porta do Porão',
                    nextNodeId: 'CLOSE',
                    effect: 'go_limiar' as const,
                  },
                ]
              : []),
            {
              id: 'bode_door_question',
              label: '— A cafeteria estará aberta novamente?',
              nextNodeId: 'bode_door_will_be_here',
            },
          ],
        };
      }

      case 'bode_door_will_be_here':
      default:
        return {
          id: 'bode_door_will_be_here',
          speaker: 'O Bode',
          characterId: 'bode',
          text: '— A porta estará aqui.',
          whisper: 'Nada mais precisa ser explicado. Lá fora, a chuva continua escrevendo nas vidraças.',
          choices: [
            {
              id: 'bode_end_close',
              label: 'Permanecer na cafeteria',
              nextNodeId: 'CLOSE',
            },
          ],
        };
    }
  }

  if (characterId === 'jardineira') {
    switch (nodeId) {
      case 'jardineira_intro':
        return {
          id: 'jardineira_intro',
          speaker: 'Helena, a Jardineira',
          characterId: 'jardineira',
          text: world.showedRamoToJardineira
            ? '— Desde que você me mostrou aquele desenho do ramo, não paro de olhar para a sombra da minha Espada-de-Cinza. Ela nunca esteve morta... só estava esperando companhia.'
            : '— Boa noite. Deixei meu vaso sobre a mesa redonda — é uma Espada-de-Cinza. Parece quase seca, eu sei, mas trouxe até aqui porque neste cruzamento as plantas lembram do que esqueceram.',
          whisper: 'Ela sacode gotas de chuva do punho do casaco verde-musgo.',
          choices: [
            ...(world.currentDrink
              ? [
                  {
                    id: 'jardineira_offer_coffee',
                    label: `Compartilhar "${drinkName}" com Helena`,
                    nextNodeId: 'jardineira_coffee_reply',
                    effect: 'serve_coffee_jardineira' as const,
                  },
                ]
              : []),
            ...(hasRegistered('ramo_no_papel') && !world.showedRamoToJardineira
              ? [
                  {
                    id: 'jardineira_show_ramo',
                    label: 'Mostrar o desenho do Ramo no Caderno',
                    nextNodeId: 'jardineira_ramo_reply',
                    effect: 'show_ramo_jardineira' as const,
                  },
                ]
              : []),
            ...(hasRegistered('manifestacao_floral')
              ? [
                  {
                    id: 'jardineira_bloom_talk',
                    label: '— A planta sobre a mesa floresceu.',
                    nextNodeId: 'jardineira_bloom_reply',
                  },
                ]
              : []),
            {
              id: 'jardineira_ask_plant',
              label: '— O que a Espada-de-Cinza precisa?',
              nextNodeId: 'jardineira_plant_hint',
            },
            {
              id: 'jardineira_close',
              label: 'Deixá-la ouvir a chuva em paz',
              nextNodeId: 'CLOSE',
            },
          ],
        };

      case 'jardineira_coffee_reply':
        return {
          id: 'jardineira_coffee_reply',
          speaker: 'Helena, a Jardineira',
          characterId: 'jardineira',
          text: `Ela segura a xícara com as duas mãos e aspira o aroma de "${drinkName}". — Ah... isso aquece até os nós dos dedos. Se algum dia eu voltar numa noite de vento forte, vou pedir exatamente esse café pelo nome.`,
          whisper: 'Um cheiro suave de musgo e café sobe entre vocês.',
          choices: [
            {
              id: 'jardineira_back_1',
              label: 'Conversar sobre a planta',
              nextNodeId: 'jardineira_plant_hint',
            },
            {
              id: 'jardineira_done_1',
              label: 'Voltar à sala',
              nextNodeId: 'CLOSE',
            },
          ],
        };

      case 'jardineira_ramo_reply':
        return {
          id: 'jardineira_ramo_reply',
          speaker: 'Helena, a Jardineira',
          characterId: 'jardineira',
          text: 'Helena inclina-se sobre seu caderno, espantada e serena. — Esse traço saiu da sombra da colher? É a mesma folhagem que aparece na sombra da minha planta! Se você molhar a terra com o bule, levar luz até ela — direta ou pelo espelho — e aproximar essa memória do ramo, ela vai responder.',
          whisper: 'A correspondência entre dois objetos silenciosos acaba de ganhar voz.',
          choices: [
            {
              id: 'jardineira_go_mesa_ramo',
              label: 'Experimentar na Mesa Viva',
              nextNodeId: 'CLOSE',
              effect: 'go_mesa',
            },
            {
              id: 'jardineira_close_ramo',
              label: 'Guardar o caderno',
              nextNodeId: 'CLOSE',
            },
          ],
        };

      case 'jardineira_bloom_reply':
        return {
          id: 'jardineira_bloom_reply',
          speaker: 'Helena, a Jardineira',
          characterId: 'jardineira',
          text: '— Pequenas flores de marfim e ouro... Você não forçou a planta a crescer, apenas sustentou as condições para que o invisível pudesse habitar a matéria. O Bode tinha razão sobre quem entra aqui em noites assim.',
          whisper: 'Helena sorri olhando para a janela chuvosa.',
          choices: [
            {
              id: 'jardineira_close_bloom',
              label: 'Voltar à contemplação',
              nextNodeId: 'CLOSE',
            },
          ],
        };

      case 'jardineira_plant_hint':
      default:
        return {
          id: 'jardineira_plant_hint',
          speaker: 'Helena, a Jardineira',
          characterId: 'jardineira',
          text: '— Repare primeiro na sombra dela quando a luz da vela ou do espelho a alcança. A sombra já está florida. Para que o galho lembre da própria sombra, precisa de água morna do bule, luz sustentada e algo por perto que também guarde a forma de um ramo.',
          whisper: 'Ela aponta gentilmente para a mesa redonda.',
          choices: [
            {
              id: 'jardineira_to_mesa',
              label: 'Ir para a Mesa Viva',
              nextNodeId: 'CLOSE',
              effect: 'go_mesa',
            },
            {
              id: 'jardineira_close_hint',
              label: 'Agradecer',
              nextNodeId: 'CLOSE',
            },
          ],
        };
    }
  }

  // Cadeira Pequena: silenciosa, sem explicação e nunca virada antes da Ruptura II
  return {
    id: 'cadeira_intro',
    speaker: 'Observação',
    characterId: 'cadeira',
    text:
      world.dramaturgia.smallChairOrientation === 'side'
        ? 'No canto da sala, a pequena cadeira de madeira está voltada discretamente de lado.'
        : 'No canto mais silencioso, uma pequena cadeira de madeira permanece voltada para a parede.',
    choices: [
      {
        id: 'cadeira_leave',
        label: 'Afastar o olhar',
        nextNodeId: 'CLOSE',
      },
    ],
  };
}
