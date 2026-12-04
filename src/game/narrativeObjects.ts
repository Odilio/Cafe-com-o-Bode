import { EpisodeId, NarrativeObjectId, NarrativeObjectState } from './types';

export function createInitialNarrativeObjects(): Record<NarrativeObjectId, NarrativeObjectState> {
  return {
    xicara_primeira: {
      id: 'xicara_primeira',
      name: 'Primeira Xícara de Porcelana',
      origin: 'Pousada vazia sobre a mesa de carvalho antes da chegada do Bode',
      present: true,
      status: 'Vazia e fria sobre a mesa',
      properties: ['porcelana', 'vazia'],
      history: [],
    },
    xicara_segunda: {
      id: 'xicara_segunda',
      name: 'Segunda Xícara',
      origin: 'Colocada do outro lado da mesa em A Sombra no Outro (004)',
      present: false,
      status: 'Ainda não posta à mesa',
      properties: ['porcelana', 'reflexo_alternado'],
      history: [],
    },
    xicara_rachada: {
      id: 'xicara_rachada',
      name: 'Xícara Branca por Fora e Escura por Dentro',
      origin: 'Prateleira da bancada e mesa da noite em 003 / 006 / 014',
      present: false,
      status: 'Guardada em silêncio na prateleira',
      properties: ['contraste_interno', 'fissura_fina'],
      history: [],
    },
    colher_prata: {
      id: 'colher_prata',
      name: 'Colher de Prata Fosca',
      origin: 'Serviço antigo da Cafeteria do Limiar',
      present: true,
      status: 'Repousada ao lado da xícara',
      properties: ['prata_fosca', 'reflexo_invertido'],
      history: [],
    },
    pano_bordo: {
      id: 'pano_bordo',
      name: 'Pano Bordô de Linho',
      origin: 'Balcão de serviço do Bode',
      present: true,
      status: 'Dobrado e limpo sobre a madeira',
      properties: ['linho_bordo', 'filtro_de_luz'],
      history: [],
    },
    frasco_medo: {
      id: 'frasco_medo',
      name: 'Frasco Sem Rótulo',
      origin: 'Prateleira de boticário da Bancada (Xícara 003)',
      present: false,
      status: 'Sem nome, fechado na prateleira',
      properties: ['vidro_escuro', 'sem_rotulo'],
      history: [],
    },
    chave_enferrujada: {
      id: 'chave_enferrujada',
      name: 'Chave Enferrujada do Porão',
      origin: 'Deixada junto à tampa preta em A Porta do Porão (007)',
      present: false,
      status: 'Ainda não encontrada',
      properties: ['ferro_oxidado', 'fria_ao_toque'],
      history: [],
    },
    tampa_preta: {
      id: 'tampa_preta',
      name: 'Tampa Preta de Cerâmica',
      origin: 'Cobrindo o café escuro em A Porta do Porão (007)',
      present: false,
      status: 'Fora de cena',
      properties: ['ceramica_negra', 'retencao_de_vapor'],
      history: [],
    },
    guardanapo_pequeno: {
      id: 'guardanapo_pequeno',
      name: 'Guardanapo Pequeno da Mesa Baixa',
      origin: 'Avistado dobrado à distância em 005 e reencontrado em 022',
      present: false,
      status: 'Dobrado em mesa baixa distante',
      properties: ['imaculado', 'dobrado'],
      history: [],
    },
    cadeira_vazia: {
      id: 'cadeira_vazia',
      name: 'Cadeira Vazia (Adulta)',
      origin: 'Do outro lado da mesa a partir de 004 / 009',
      present: false,
      status: 'Ainda não colocada em frente',
      properties: ['madeira_antiga', 'estalo_sutil'],
      history: [],
    },
    cadeira_pequena: {
      id: 'cadeira_pequena',
      name: 'Cadeira Pequena de Madeira',
      origin: 'Canto da sala principal da Cafeteria do Limiar',
      present: true,
      status: 'Voltada para a parede no canto da sala',
      properties: ['assento_baixo', 'voltada_para_parede'],
      history: [],
    },
    espelho_latao: {
      id: 'espelho_latao',
      name: 'Espelho de Latão',
      origin: 'Mesa Viva da Cafeteria do Limiar',
      present: true,
      status: 'Vidro fosco aguardando luz ou vapor',
      properties: ['latao_velho', 'superficie_reflexiva'],
      history: [],
    },
    planta_helena: {
      id: 'planta_helena',
      name: 'Espada-de-Cinza',
      origin: 'Trazida por Helena, a Jardineira, após os primeiros passos da noite',
      present: false,
      status: 'Ainda fora da cafeteria, com Helena',
      properties: ['vaso_terracota', 'galhos_secos'],
      history: [],
    },
    porta_porao: {
      id: 'porta_porao',
      name: 'Porta Úmida do Porão',
      origin: 'Fundos da cafeteria, revelada pelo vapor em escada (001)',
      present: false,
      status: 'Invisível na penumbra dos fundos',
      properties: ['madeira_umida', 'ferrolho_discreto'],
      history: [],
    },
    porta_atras_cadeira: {
      id: 'porta_atras_cadeira',
      name: 'Porta Baixa Atrás da Cadeira',
      origin: 'Surgiu na parede logo atrás da cadeira adulta em A Voz Atrás da Porta (010)',
      present: false,
      status: 'Ainda não se manifestou atrás da cadeira adulta',
      properties: ['porta_baixa', 'atras_da_cadeira', 'misteriosa'],
      history: [],
    },
  };
}

export function updateNarrativeObject(
  registry: Record<NarrativeObjectId, NarrativeObjectState>,
  id: NarrativeObjectId,
  patch: {
    name?: string;
    present?: boolean;
    status?: string;
    addProperties?: string[];
    removeProperties?: string[];
    event?: { episodeId: EpisodeId; text: string };
  }
): Record<NarrativeObjectId, NarrativeObjectState> {
  const existing = registry[id];
  if (!existing) return registry;

  const propsSet = new Set(existing.properties);
  patch.removeProperties?.forEach((p) => propsSet.delete(p));
  patch.addProperties?.forEach((p) => propsSet.add(p));

  const nextHistory = [...existing.history];
  if (patch.event) {
    const duplicate = nextHistory.some(
      (h) => h.episodeId === patch.event!.episodeId && h.event === patch.event!.text
    );
    if (!duplicate) {
      nextHistory.push({
        episodeId: patch.event.episodeId,
        event: patch.event.text,
        timestamp: Date.now(),
      });
    }
  }

  return {
    ...registry,
    [id]: {
      ...existing,
      name: patch.name ?? existing.name,
      present: patch.present ?? existing.present,
      status: patch.status ?? existing.status,
      properties: Array.from(propsSet),
      history: nextHistory,
    },
  };
}
