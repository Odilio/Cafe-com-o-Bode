import { WorldState } from './types';
import {
  isCup006FullInspectionReady,
  isCup004CorrespondenceReady,
} from './progressiveHintsHelpers';

export type ProgressiveHintLevel = 0 | 1 | 2 | 3;

export type ProgressiveHintTarget =
  | 'spoon_and_cloth_002'
  | 'lamp_cloth_002'
  | 'chalkboard_003'
  | 'jar_cork_003'
  | 'cup_crack_003'
  | 'second_cup_004'
  | 'cup_pair_004'
  | 'contrast_cup_006'
  | 'mirror_006'
  | 'cup_hands_006'
  | 'black_lid_007'
  | 'cellar_door_007'
  | 'rusty_key_007'
  | 'bowl_and_cloth_011'
  | 'door_space_011'
  | 'cup_and_salt_012'
  | 'cup_tether_015'
  | 'cord_cut_zone_015'
  | 'cup_free_015'
  | 'lantern_016'
  | 'cellar_steps_016'
  | 'cellar_shelf_016'
  | 'mirror_cloth_r1'
  | 'mirror_glass_r1';

export type ProgressiveAssistedActionId =
  | 'assist_002_rotate_spoon'
  | 'assist_002_filter_lamp'
  | 'assist_003_erase_board'
  | 'assist_003_pull_cork'
  | 'assist_003_touch_crack'
  | 'assist_004_inspect_second_cup'
  | 'assist_004_align_cups'
  | 'assist_006_rotate_cup'
  | 'assist_006_orient_mirror'
  | 'assist_006_hold_cup'
  | 'assist_007_remove_lid'
  | 'assist_007_approach_door'
  | 'assist_007_test_latch'
  | 'assist_011_place_bowl_cloth'
  | 'assist_011_give_space'
  | 'assist_012_move_cup_to_salt'
  | 'assist_015_test_tension'
  | 'assist_015_cut_cord'
  | 'assist_015_move_cup_free'
  | 'assist_016_light_lantern'
  | 'assist_016_illuminate_steps'
  | 'assist_016_illuminate_shelf'
  | 'assist_r1_uncover_mirror'
  | 'assist_r1_approach_vestige';

export interface ProgressiveHintGuidance {
  /** Stable key for the current investigative sub-state; changing it resets hint level to 0 */
  contextKey: string;
  /** Level 1: subtle in-scene visual emphasis on an object or material relation (no spoiler text) */
  level1Target: ProgressiveHintTarget;
  level1FocusLabel: string;
  /** Level 2: brief, non-didactic directional cue guiding perception */
  level2Cue: string;
  /** Level 3: assisted realization of the material relation (accessibility / low motor / no audio) */
  level3Label: string;
  level3ActionId: ProgressiveAssistedActionId;
}

/**
 * Resolves discreet, opt-in 3-level progressive hints for Portal I puzzles + Ruptura I.
 * Strictly returns `null` when:
 * - The player is dwelling in silence or in free lingering
 * - The episode is Cup 017 (anti-puzzle: zero "right" configuration exists)
 * - The current step has no material investigation awaiting discovery
 */
export function resolveProgressiveHintForWorld(
  world: WorldState
): ProgressiveHintGuidance | null {
  const ep = world.dramaturgia.activeEpisodeId;

  if (ep === '017') return null;

  if (ep === '002') {
    const enc = world.encounter002;
    if (enc.isDwellingInSilence || enc.stepId === 'm002_silencio_livre') return null;
    if (enc.stepId === 'm002_explorar_colher' || enc.stepId === 'm002_luz_excessiva') {
      if (!enc.spoonObserved) {
        return {
          contextKey: `002:${enc.stepId}:spoon`,
          level1Target: 'spoon_and_cloth_002',
          level1FocusLabel: 'A colher de prata sob a luz direta',
          level2Cue: 'Repare no brilho sobre a prata e na sombra comum ao girar a colher.',
          level3Label: 'Realizar gesto assistido: girar a colher fora do clarão',
          level3ActionId: 'assist_002_rotate_spoon',
        };
      }
      return {
        contextKey: `002:${enc.stepId}:cloth`,
        level1Target: 'lamp_cloth_002',
        level1FocusLabel: 'O pano bordô, a luminária e a posição da colher',
        level2Cue: 'Observe como a borda da luz filtrada pelo pano alcança a colher onde ela está — e como o ângulo da prata responde a isso.',
        level3Label: 'Realizar gesto assistido: ajustar luz e prata na configuração atual',
        level3ActionId: 'assist_002_filter_lamp',
      };
    }
    if (enc.stepId === 'm002_filtrar_luz' && !enc.hadFilteredLamp && !enc.clothOnLamp) {
      return {
        contextKey: `002:${enc.stepId}:filter`,
        level1Target: 'lamp_cloth_002',
        level1FocusLabel: 'A luminária branca e o pano bordô',
        level2Cue: 'Compare o reflexo na prata quando a região filtrada pelo pano alcança a colher.',
        level3Label: 'Realizar gesto assistido: ajustar luz e prata na configuração atual',
        level3ActionId: 'assist_002_filter_lamp',
      };
    }
    return null;
  }

  if (ep === '003') {
    const enc = world.encounter003;
    if (enc.isDwellingInSilence || enc.stepId === 'm003_silencio_livre') return null;
    if (enc.stepId === 'm003_quadro_palavras' && enc.chalkBoardStage === 'written') {
      return {
        contextKey: '003:board:erase',
        level1Target: 'chalkboard_003',
        level1FocusLabel: 'As seis palavras em giz na lousa escura',
        level2Cue: 'Observe a poeira clara que resta quando o feltro percorre as seis palavras.',
        level3Label: 'Realizar gesto assistido: acompanhar o apagamento na lousa',
        level3ActionId: 'assist_003_erase_board',
      };
    }
    if (enc.stepId === 'm003_frascos_prateleira' && !enc.openedJars.includes('medo_escuro')) {
      return {
        contextKey: '003:jar:cork',
        level1Target: 'jar_cork_003',
        level1FocusLabel: 'A rolha de cortiça no frasco escuro sobre a mesa',
        level2Cue: 'O frasco sem rótulo e a lousa apagada respondem um ao outro quando a rolha cede.',
        level3Label: 'Realizar gesto assistido: retirar a rolha do frasco escuro',
        level3ActionId: 'assist_003_pull_cork',
      };
    }
    if (enc.stepId === 'm003_resistencia_xicara' && !enc.crackTouched) {
      return {
        contextKey: '003:cup:crack',
        level1Target: 'cup_crack_003',
        level1FocusLabel: 'A fissura fina na porcelana da xícara',
        level2Cue: 'Repare na resposta da fissura na porcelana enquanto a palavra verdadeira ainda não foi dita.',
        level3Label: 'Realizar gesto assistido: examinar a fissura na porcelana',
        level3ActionId: 'assist_003_touch_crack',
      };
    }
    return null;
  }

  if (ep === '004') {
    const enc = world.encounter004;
    if (enc.isDwellingInSilence || enc.stepId === 'm004_silencio_livre') return null;
    if (
      enc.stepId === 'm004_pires_gato' ||
      enc.stepId === 'm004_reflexo_desprezo' ||
      enc.stepId === 'm004_reflexo_inveja'
    ) {
      return {
        contextKey: `004:${enc.stepId}:inspect:${enc.reflectionPhase}`,
        level1Target: 'second_cup_004',
        level1FocusLabel: 'A superfície escura da segunda xícara',
        level2Cue: 'Observe o reflexo da segunda xícara mudar conforme o olhar demora sobre ela.',
        level3Label: 'Realizar gesto assistido: inclinar-se sobre a segunda xícara',
        level3ActionId: 'assist_004_inspect_second_cup',
      };
    }
    if (enc.stepId === 'm004_reflexo_traco' && !isCup004CorrespondenceReady(world)) {
      return {
        contextKey: '004:traco:compare',
        level1Target: 'cup_pair_004',
        level1FocusLabel: 'As duas xícaras sobre o carvalho',
        level2Cue: 'Aproxime as duas porcelanas lado a lado na madeira para comparar os dois reflexos.',
        level3Label: 'Realizar gesto assistido: alinhar as duas xícaras lado a lado',
        level3ActionId: 'assist_004_align_cups',
      };
    }
    return null;
  }

  if (ep === '006') {
    const enc = world.encounter006;
    if (enc.isDwellingInSilence || enc.stepId === 'm006_silencio_livre') return null;
    if (enc.stepId === 'm006_porcelana_espelho' || enc.stepId === 'm006_chegada') {
      const inspection = isCup006FullInspectionReady(enc);
      if (!inspection.exteriorAndInteriorSeen) {
        return {
          contextKey: `006:${enc.stepId}:cup:${inspection.cupPerspectivesSeen}`,
          level1Target: 'contrast_cup_006',
          level1FocusLabel: 'A porcelana branca por fora e escura por dentro',
          level2Cue: 'Tanto o giro da xícara quanto o lugar onde ela repousa na madeira mudam o que o olhar alcança por fora e por dentro.',
          level3Label: 'Realizar gesto assistido: ajustar a porcelana para observar o contraste',
          level3ActionId: 'assist_006_rotate_cup',
        };
      }
      if (!inspection.mirrorSeen) {
        return {
          contextKey: `006:${enc.stepId}:mirror`,
          level1Target: 'mirror_006',
          level1FocusLabel: 'O espelho de latão manchado sobre a mesa',
          level2Cue: 'Ajuste o ângulo do espelho manchado para comparar a testa calma com a linha da mandíbula.',
          level3Label: 'Realizar gesto assistido: orientar o espelho de latão',
          level3ActionId: 'assist_006_orient_mirror',
        };
      }
    }
    if (enc.stepId === 'm006_rosto_mandibula') {
      return {
        contextKey: '006:hold_hands',
        level1Target: 'cup_hands_006',
        level1FocusLabel: 'A porcelana bicolor diante das suas mãos',
        level2Cue: 'Em vez de corrigir o rosto no espelho, envolva a xícara com as duas mãos.',
        level3Label: 'Realizar gesto assistido: segurar a xícara com as duas mãos',
        level3ActionId: 'assist_006_hold_cup',
      };
    }
    return null;
  }

  if (ep === '007') {
    const enc = world.encounter007;
    if (enc.isDwellingInSilence || enc.stepId === 'm007_silencio_livre') return null;
    if (enc.stepId === 'm007_chegada_faca' && enc.blackLidOnCup) {
      return {
        contextKey: '007:lid',
        level1Target: 'black_lid_007',
        level1FocusLabel: 'A tampa preta de porcelana sobre a xícara',
        level2Cue: 'Retire a tampa escura da xícara e observe para onde o vapor se inclina.',
        level3Label: 'Realizar gesto assistido: retirar a tampa preta da xícara',
        level3ActionId: 'assist_007_remove_lid',
      };
    }
    if (enc.stepId === 'm007_chave_enferrujada') {
      return {
        contextKey: '007:door_walk',
        level1Target: 'cellar_door_007',
        level1FocusLabel: 'A chave enferrujada e a porta nos fundos da cafeteria',
        level2Cue: 'A chave sobre a mesa e a madeira nos fundos pertencem ao mesmo percurso.',
        level3Label: 'Realizar gesto assistido: caminhar até o limiar da porta',
        level3ActionId: 'assist_007_approach_door',
      };
    }
    if (enc.stepId === 'm007_decisao_limiar') {
      return {
        contextKey: '007:threshold_latch',
        level1Target: 'rusty_key_007',
        level1FocusLabel: 'O trinco frio e o peso da chave enferrujada',
        level2Cue: 'Você pode encostar o ferro no trinco para sentir a resistência — ou recuar até a mesa.',
        level3Label: 'Realizar gesto assistido: encostar a chave no trinco sem forçar',
        level3ActionId: 'assist_007_test_latch',
      };
    }
    return null;
  }

  if (ep === '011') {
    const enc = world.encounter011;
    if (enc.isDwellingInSilence || enc.stepId === 'm011_silencio_livre') return null;
    if (
      (enc.stepId === 'm011_chegada_marcas' || enc.stepId === 'm011_tigela_pano') &&
      (!enc.bowlPlacedNearDoor || !enc.clothPlacedBesideBowl)
    ) {
      return {
        contextKey: `011:place:${enc.bowlPlacedNearDoor}:${enc.clothPlacedBesideBowl}`,
        level1Target: 'bowl_and_cloth_011',
        level1FocusLabel: 'A tigela de água limpa, o pano dobrado e a soleira baixa',
        level2Cue: 'A água e o pano precisam ficar juntos perto da soleira onde o animal alcança.',
        level3Label: 'Realizar gesto assistido: dispor a tigela e o pano junto à soleira',
        level3ActionId: 'assist_011_place_bowl_cloth',
      };
    }
    if (enc.stepId === 'm011_aproximacao_espaco' && !enc.gaveSpace) {
      return {
        contextKey: `011:space:${enc.animalState}`,
        level1Target: 'door_space_011',
        level1FocusLabel: 'A distância entre você e a fresta baixa',
        level2Cue: 'Repare na reação do animal quando você avança — e no que muda quando cede espaço.',
        level3Label: 'Realizar gesto assistido: recuar até a mesa e oferecer distância',
        level3ActionId: 'assist_011_give_space',
      };
    }
    return null;
  }

  if (ep === '012') {
    const enc = world.encounter012;
    if (enc.isDwellingInSilence || enc.stepId === 'm012_silencio_livre') return null;
    if (enc.stepId === 'm012_tracar_limite' && !enc.cupStoppedAtBoundary) {
      return {
        contextKey: '012:salt_boundary',
        level1Target: 'cup_and_salt_012',
        level1FocusLabel: 'A xícara diante do risco fino de sal',
        level2Cue: 'Aproxime a xícara da linha de sal e observe em sequência a resistência, o café e a chama.',
        level3Label: 'Realizar gesto assistido: deslizar a xícara até a linha de sal',
        level3ActionId: 'assist_012_move_cup_to_salt',
      };
    }
    return null;
  }

  if (ep === '015') {
    const enc = world.encounter015;
    if (enc.isDwellingInSilence || enc.stepId === 'm015_silencio_livre') return null;
    if (enc.stepId === 'm015_chegada_corda' && !enc.pullTestedAgainstCord && !enc.cordCut) {
      return {
        contextKey: '015:tension',
        level1Target: 'cup_tether_015',
        level1FocusLabel: 'A xícara amarrada à perna da cadeira adulta',
        level2Cue: 'Desloque a xícara pela madeira e repare em como a corda muda de curva até o ponto de ancoragem.',
        level3Label: 'Realizar gesto assistido: puxar a xícara até sentir o limite da corda',
        level3ActionId: 'assist_015_test_tension',
      };
    }
    if (enc.stepId === 'm015_tensao_corda' && !enc.cordCut) {
      return {
        contextKey: '015:cut',
        level1Target: 'cord_cut_zone_015',
        level1FocusLabel: 'O trecho esticado da corda entre a alça e a cadeira',
        level2Cue: 'A faca pequena sobre a madeira separa apenas a fibra esticada, sem tocar a cadeira.',
        level3Label: 'Realizar gesto assistido: levar a faca limpa ao trecho tenso da corda',
        level3ActionId: 'assist_015_cut_cord',
      };
    }
    if (enc.stepId === 'm015_corte_limpo' && !enc.cupMovedFreelyAfterCut) {
      return {
        contextKey: '015:free_move',
        level1Target: 'cup_free_015',
        level1FocusLabel: 'A xícara solta sobre a mesa',
        level2Cue: 'Repita agora o deslocamento que antes esbarrava no limite da corda.',
        level3Label: 'Realizar gesto assistido: deslizar a xícara livremente pela mesa',
        level3ActionId: 'assist_015_move_cup_free',
      };
    }
    return null;
  }

  if (ep === '016') {
    const enc = world.encounter016;
    if (enc.isDwellingInSilence || enc.stepId === 'm016_silencio_livre') return null;
    if (!enc.lanternLit) {
      return {
        contextKey: '016:light',
        level1Target: 'lantern_016',
        level1FocusLabel: 'O lampião de latão apagado sobre a mesa',
        level2Cue: 'Acenda a chama baixa antes de levar o olhar para a soleira do porão.',
        level3Label: 'Realizar gesto assistido: acender o lampião de latão',
        level3ActionId: 'assist_016_light_lantern',
      };
    }
    if ((enc.descentView ?? 'table') === 'door_threshold' && !enc.stepsIlluminated) {
      return {
        contextKey: '016:threshold_steps',
        level1Target: 'cellar_steps_016',
        level1FocusLabel: 'O primeiro degrau de pedra na soleira',
        level2Cue: 'Abaixe o facho curto do lampião sobre a pedra antes de descer.',
        level3Label: 'Realizar gesto assistido: baixar a luz sobre o primeiro degrau',
        level3ActionId: 'assist_016_illuminate_steps',
      };
    }
    if ((enc.descentView ?? 'table') === 'cellar_steps' && enc.inspectedShelfItems.length === 0) {
      return {
        contextKey: `016:cellar_shelf:${enc.shelfIlluminated}`,
        level1Target: 'cellar_shelf_016',
        level1FocusLabel: 'A prateleira de madeira na parede úmida à direita',
        level2Cue: 'Aproxime a luz curta da prateleira: objetos conhecidos das manhãs anteriores aguardam ali.',
        level3Label: 'Realizar gesto assistido: aproximar a luz dos vestígios na prateleira',
        level3ActionId: 'assist_016_illuminate_shelf',
      };
    }
    return null;
  }

  if (ep === 'ruptura_1') {
    const stage = world.dramaturgia.ruptura1Stage ?? (world.dramaturgia.ruptura1Uncovered ? 'uncovered' : 'covered');
    if (stage === 'covered') {
      return {
        contextKey: 'r1:covered',
        level1Target: 'mirror_cloth_r1',
        level1FocusLabel: 'O pano escuro sobre o espelho antigo',
        level2Cue: 'Afaste devagar o pano escuro para deixar o vidro antigo respirar.',
        level3Label: 'Realizar gesto assistido: retirar o pano escuro do espelho',
        level3ActionId: 'assist_r1_uncover_mirror',
      };
    }
    if (stage === 'uncovered') {
      return {
        contextKey: 'r1:uncovered',
        level1Target: 'mirror_glass_r1',
        level1FocusLabel: 'Os vestígios ao redor da pedra e o vidro antigo',
        level2Cue: 'Aproxime qualquer vestígio das dezessete manhãs diante do vidro — ou permaneça em silêncio.',
        level3Label: 'Realizar gesto assistido: escolher um vestígio para aproximar do vidro',
        level3ActionId: 'assist_r1_approach_vestige',
      };
    }
    return null;
  }

  return null;
}
