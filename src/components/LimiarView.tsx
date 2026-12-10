import React from 'react';
import { BookOpen, Compass, Eye, Feather, KeyRound, Lock, Mail, Sparkles, Unlock } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { isAnatomiaUnveilingUnlocked } from '../game/anatomiaInvisivel';
import { getEpisode, resolveRuptura1Stage, RUPTURA1_OBJECTS } from '../game/dramaturgia';
import { canEnterRuptura1Chamber } from '../game/scenes';
import {
  getPersistentObjectsAtLocation,
  getRecognizableRuptura1Traces,
  isSealedLetter007VisibleAtLimiar,
} from '../game/materialObjects';
import { STORAGE_LOCATION_LABELS } from '../game/ultimoGole';
import { DramaturgiaState, ManifestationId, PerspectiveId, WorldState } from '../game/types';

interface LimiarViewProps {
  world: WorldState;
  isSandbox?: boolean;
  registeredIds: ManifestationId[];
  lanternLit: boolean;
  heardVoice: boolean;
  dramaturgia: DramaturgiaState;
  onUncoverRuptura1Mirror: () => void;
  onSelectRuptura1Object: (objectId: string) => void;
  onSealRuptura1?: () => void;
  onConcludeRuptura1?: () => void;
  onRegisterCellarMirror: () => void;
  onSelectPerspective: (p: PerspectiveId) => void;
  onSceneAction: (episodeId: '007', actionId: string, payload?: unknown) => void;
  onAdvanceCampaignEpisode?: () => void;
  onReopenSealedLetter007?: () => void;
  onOpenDesvelamento1?: () => void;
}

const RUPTURA1_SEAL =
  'Ver a sombra não muda a casa. Parar de fingir que não viu, muda.';

function renderRuptura1VestigeToken(id: string): React.ReactNode {
  switch (id) {
    case 'xicara_rachada':
      return (
        <img
          src={ASSETS.xicara014Marcada}
          alt=""
          aria-hidden="true"
          className="w-8 h-8 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]"
        />
      );
    case 'frasco_medo':
      return (
        <img
          src={ASSETS.frascoEscuroAberto003}
          alt=""
          aria-hidden="true"
          className="w-7 h-8 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]"
        />
      );
    case 'faca_limpa':
      return (
        <img
          src={ASSETS.facaLimpa015}
          alt=""
          aria-hidden="true"
          className="w-9 h-7 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]"
        />
      );
    case 'lamparina':
      return (
        <img
          src={ASSETS.lamparina016}
          alt=""
          aria-hidden="true"
          className="w-7 h-8 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]"
        />
      );
    case 'pano':
      return (
        <img
          src={ASSETS.panoSprite}
          alt=""
          aria-hidden="true"
          className="w-8 h-7 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]"
        />
      );
    case 'cadeira_vazia':
      return (
        <img
          src={ASSETS.cadeiraAdulta004}
          alt=""
          aria-hidden="true"
          className="w-7 h-8 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.85)]"
        />
      );
    case 'guardanapo_rasgado':
      return (
        <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
          <path
            d="M7 9 L27 7 L29 22 L21 20 L18 28 L9 26 Z"
            fill="#DED2BA"
            stroke="#8B6F4B"
            strokeWidth="1.2"
          />
          <line x1="14" y1="15" x2="23" y2="14" stroke="#6E5233" strokeWidth="1" opacity="0.65" />
        </svg>
      );
    case 'sal':
      return (
        <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
          <path
            d="M5 22 Q18 14 31 21"
            fill="none"
            stroke="#F2EAE0"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeDasharray="1.5 4"
          />
          <circle cx="13" cy="18" r="1.4" fill="#FFFDF8" />
          <circle cx="22" cy="17" r="1.3" fill="#FFFDF8" />
        </svg>
      );
    case 'gota_cafe':
      return (
        <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
          <circle cx="18" cy="19" r="10" fill="none" stroke="#5A371E" strokeWidth="2.2" opacity="0.85" />
          <circle cx="18" cy="19" r="5" fill="#2A170B" opacity="0.9" />
        </svg>
      );
    case 'silencio':
    default:
      return (
        <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
          <circle cx="18" cy="18" r="11" fill="none" stroke="#D49B4B" strokeWidth="1.4" strokeDasharray="2 3" />
          <circle cx="18" cy="18" r="3" fill="#D49B4B" opacity="0.7" />
        </svg>
      );
  }
}

export const LimiarView: React.FC<LimiarViewProps> = ({
  world,
  isSandbox = false,
  registeredIds,
  lanternLit,
  heardVoice,
  dramaturgia,
  onUncoverRuptura1Mirror,
  onSelectRuptura1Object,
  onSealRuptura1,
  onConcludeRuptura1,
  onRegisterCellarMirror,
  onSelectPerspective,
  onSceneAction,
  onAdvanceCampaignEpisode: _onAdvanceCampaignEpisode,
  onReopenSealedLetter007,
  onOpenDesvelamento1,
}) => {
  const alreadyRegistered = registeredIds.includes('espelho_porao');
  const chosenReflection = dramaturgia.ruptura1ChosenObject
    ? RUPTURA1_OBJECTS.find((o) => o.id === dramaturgia.ruptura1ChosenObject)
    : null;

  const rt = dramaturgia.sceneRuntime;
  const isScene007 = dramaturgia.activeEpisodeId === '007';
  const scene007Done = dramaturgia.completedEpisodes.includes('007');
  const canEnterRuptura1 = canEnterRuptura1Chamber(world, { isSandbox });
  const ruptura1Stage = resolveRuptura1Stage(dramaturgia);
  const mirrorUncovered = ruptura1Stage !== 'covered';
  const ruptura1Concluded = ruptura1Stage === 'concluded';
  const activeEp = getEpisode(dramaturgia.activeEpisodeId);
  const doorLocationObjects = getPersistentObjectsAtLocation(world, 'porta').filter(
    (obj) => obj.sourceKind !== 'letter007'
  );
  const ruptura1Traces = getRecognizableRuptura1Traces(world);
  const useRuptura1ChamberArt = canEnterRuptura1 && !isScene007;

  return (
    <section
      aria-label="Limiar — A Porta do Porão"
      className="relative h-full w-full overflow-y-auto pt-14 bg-[#0a0807]"
    >
      {/* Painted Cellar Threshold OR Ruptura I Mirror Chamber Backdrop */}
      <img
        src={useRuptura1ChamberArt ? ASSETS.espelhoPoraoR1 : ASSETS.porao}
        alt={
          useRuptura1ChamberArt
            ? 'Câmara de pedra do porão com espelho escurecido diante dos vestígios do Portal I'
            : 'Porta de madeira úmida revelando uma escadaria de pedra à meia-luz rumo ao porão'
        }
        referrerPolicy="no-referrer"
        className="fixed inset-0 h-full w-full object-cover object-center pointer-events-none"
      />
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background: useRuptura1ChamberArt
            ? 'linear-gradient(100deg, rgba(8, 6, 5, 0.90) 0%, rgba(9, 7, 6, 0.56) 46%, rgba(6, 7, 10, 0.78) 100%)'
            : 'linear-gradient(95deg, rgba(10, 7, 5, 0.90) 0%, rgba(10, 7, 5, 0.56) 48%, rgba(8, 10, 14, 0.84) 100%)',
        }}
      />
      {lanternLit && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 74% 58%, rgba(242, 184, 88, 0.24) 0%, rgba(212, 134, 48, 0.08) 34%, transparent 62%)',
          }}
        />
      )}

      <div className="relative z-10 min-h-full w-full max-w-6xl mx-auto px-5 sm:px-10 py-6 sm:py-8 flex flex-col justify-between gap-6">
        <div className="max-w-xl">
          <p className="text-xs tracking-[0.2em] text-[#bfa98a]">
            {isScene007
              ? 'Xícara 007 · A Porta do Porão'
              : canEnterRuptura1
                ? 'Câmara Liminar · Ruptura I — O Espelho do Porão'
                : `${activeEp.codeLabel} · Limiar da Escadaria`}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#f3e7d1] mt-1">
            {canEnterRuptura1 && !isScene007 ? 'O Espelho do Porão' : 'A Porta do Porão'}
          </h1>
          <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#d7c8ae]">
            {isScene007
              ? 'A porta úmida aos fundos guarda um som distante de faca sendo afiada. Aqui não se desce ainda — apenas se reconhece que existe entrada.'
              : canEnterRuptura1
                ? mirrorUncovered
                  ? 'No pé da escada de pedra, o pano caiu da moldura antiga. O vidro escurecido não corrige o rosto nem embeleza o porão — devolve apenas aquilo que ainda olha de volta.'
                  : 'Ao fim do Portal I, os degraus levam à pequena câmara abaixo da sala. Encostado à pedra, um espelho escurecido aguarda coberto por um tecido grosso.'
                : 'O ar mineral sobe pelos degraus de pedra. Aqui apenas se escuta o limiar; a câmara do espelho pertence ao fechamento do Portal I.'}
          </p>
          {heardVoice && (
            <p className="mt-2.5 text-xs italic text-[#e3bf7c]">
              Fragmentos atrás da porta: “Não. Chega. Eu avisei.” — Está dizendo onde dói.
            </p>
          )}
        </div>

        {/* Center Interactive Area: Scene 007 Threshold OR Threshold-only OR 6-Stage Physical Ruptura I */}
        <div className="my-auto flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          {isScene007 ? (
            <div
              data-testid="scene-007-limiar-panel"
              className="max-w-lg bg-[#140d08]/94 border border-[#c8964e]/40 rounded-sm p-5 space-y-3 shadow-[0_18px_46px_rgba(0,0,0,0.85)]"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl text-[#ebd8b6]">A Porta Úmida dos Fundos</h2>
                <span className="flex items-center gap-1.5 text-xs text-[#d6be96]">
                  <KeyRound className="w-3.5 h-3.5 text-[#d49b4b]" />
                  {rt.scene007RustyKeyTaken ? 'Chave enferrujada em mãos' : 'Chave ainda na Mesa Viva'}
                </span>
              </div>

              <p className="text-xs italic text-[#e0c8a0]">
                “A sombra não arromba a casa quando encontra uma porta.”
              </p>

              {!rt.scene007DarkSteamObserved || !rt.scene007RustyKeyTaken ? (
                <div className="space-y-2.5">
                  <p className="text-sm text-[#d2c3aa] leading-relaxed">
                    Antes de testar a porta, volte à Mesa Viva para levantar a tampa preta do café escuro e apanhar a chave enferrujada ao lado do pires.
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectPerspective('mesa')}
                    className="px-4 py-2 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                  >
                    Voltar à Mesa Viva (Tampa Preta e Chave)
                  </button>
                </div>
              ) : !rt.scene007DoorApproached ? (
                <div className="space-y-2.5">
                  <p className="text-sm text-[#d2c3aa] leading-relaxed">
                    Com a chave enferrujada fria na palma da mão, o ar úmido da madeira alcança seu rosto. Um som baixo de lâmina repete-se ao fundo.
                  </p>
                  <button
                    type="button"
                    data-testid="scene-007-approach-btn"
                    onClick={() => onSceneAction('007', 'approach_cellar_door_007')}
                    className="px-4 py-2 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                  >
                    Aproximar-se e escutar o rangido da porta
                  </button>
                </div>
              ) : !scene007Done ? (
                <div className="space-y-3">
                  <p className="text-sm text-[#e8d9be] leading-relaxed">
                    A madeira range devagar. Você pode experimentar discretamente o trinco — sem descer ainda à escadaria — ou recuar um passo em silêncio.
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      data-testid="scene-007-try-latch-btn"
                      onClick={() => onSceneAction('007', 'resolve_cellar_door_007', 'turned_latch')}
                      className="px-4 py-2 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                    >
                      Experimentar o trinco (sem descer ainda)
                    </button>
                    <button
                      type="button"
                      data-testid="scene-007-step-back-btn"
                      onClick={() => onSceneAction('007', 'resolve_cellar_door_007', 'stepped_back')}
                      className="px-4 py-2 text-xs text-[#efe1c8] bg-[#241710] hover:bg-[#352317] border border-[#c8964e]/40 rounded-sm cursor-pointer"
                    >
                      Recuar em silêncio
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 border-t border-[#c8964e]/25 pt-2.5">
                  <p className="text-sm text-[#efe2cb] leading-relaxed">
                    {rt.scene007DoorOutcome === 'turned_latch'
                      ? 'A maçaneta cedeu discretamente sem escancarar a escada. O limiar está reconhecido — a descida pertencerá a outra hora da noite.'
                      : 'Você recuou sem forçar a entrada. Saber que a porta existe já transformou a sala.'}
                  </p>
                  <button
                    type="button"
                    data-testid="scene-007-continue-mesa"
                    onClick={() => onSelectPerspective('mesa')}
                    className="px-4 py-2 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                  >
                    Retornar à Mesa Viva (Seguir a Noite)
                  </button>
                </div>
              )}
            </div>
          ) : !canEnterRuptura1 ? (
            <div
              data-testid="limiar-threshold-only-panel"
              className="max-w-lg bg-[#140d08]/94 border border-[#c8964e]/35 rounded-sm p-5 space-y-3 shadow-[0_18px_46px_rgba(0,0,0,0.85)]"
            >
              <h2 className="font-display text-2xl text-[#ebd8b6]">O Primeiro Degrau</h2>
              <p className="text-sm text-[#d4c4aa] leading-relaxed">
                A escada de pedra segue imersa em penumbra. A descida completa até a câmara do espelho pertence ao fechamento do Portal I, depois da Xícara 017.
              </p>
              <button
                type="button"
                onClick={() => onSelectPerspective('mesa')}
                className="px-4 py-2 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
              >
                Voltar à Mesa Viva
              </button>
            </div>
          ) : (
            <>
              {/* Canonical 6-Stage Physical Ruptura I Chamber (Item 19) */}
              <div
                data-testid="ruptura1-chamber-panel"
                data-ruptura1-stage={ruptura1Stage}
                className="w-full max-w-xl bg-[#120D09]/92 border border-[#c8964e]/42 rounded-sm p-5 sm:p-6 space-y-4 shadow-[0_24px_60px_rgba(0,0,0,0.92)] backdrop-blur-[2px]"
              >
                {ruptura1Stage === 'covered' ? (
                  <>
                    <h2 className="font-display text-2xl text-[#ebd8b6]">O Espelho Coberto</h2>
                    <p className="text-sm text-[#d4c5ac] leading-relaxed">
                      O Bode não serve café nesta câmara. Encostado à parede de pedra, um espelho antigo escurecido repousa sob um pano escuro pesado diante dos vestígios do Portal I.
                    </p>
                    <button
                      type="button"
                      data-testid="ruptura1-uncover-btn"
                      onClick={() => {
                        cafeAudio.playManifestationChime();
                        onUncoverRuptura1Mirror();
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#140c07] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                      Puxar o pano escuro do espelho
                    </button>
                  </>
                ) : ruptura1Stage === 'uncovered' || ruptura1Stage === 'object_approached' ? (
                  <>
                    <div className="space-y-1.5">
                      <p className="font-display italic text-xl sm:text-2xl text-[#f3e4c6]">
                        “— Escolha o que ainda olha de volta.”
                      </p>
                      <p className="text-xs sm:text-sm text-[#cbb899] leading-relaxed">
                        Sobre a pedra diante do espelho repousam os vestígios trazidos do Portal I. Aproxime um deles do vidro escurecido — ou permaneça diante do espelho em silêncio.
                      </p>
                      {ruptura1Traces.length > 0 && (
                        <div
                          data-testid="ruptura1-recognized-traces"
                          className="pt-1 flex flex-wrap gap-1.5"
                        >
                          {ruptura1Traces.slice(0, 6).map((tr) => (
                            <span
                              key={tr.id}
                              data-origin={tr.origin}
                              className={`px-2 py-0.5 text-[10px] rounded-sm border ${
                                tr.origin === 'personal'
                                  ? 'italic text-[#D8E2C8] bg-[#171813]/85 border-[#9aab76]/35'
                                  : 'text-[#E3CFAF] bg-[#18110C]/85 border-[#c8964e]/32'
                              }`}
                            >
                              {tr.label} · {tr.locationLabel}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div
                      data-testid="ruptura1-object-grid"
                      className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1"
                    >
                      {RUPTURA1_OBJECTS.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={`ruptura1-obj-${item.id}`}
                          onClick={() => {
                            cafeAudio.playManifestationChime();
                            onSelectRuptura1Object(item.id);
                          }}
                          className={`flex items-center gap-2.5 px-3 py-2 text-left text-xs sm:text-sm rounded-sm border transition-all cursor-pointer ${
                            item.id === 'silencio'
                              ? 'sm:col-span-2 bg-[#1c140e]/90 hover:bg-[#2a1d13] border-[#d49b4b]/50 text-[#ebd4a7] italic'
                              : 'bg-[#1c130d]/90 hover:bg-[#2d1e13] border-[#c8964e]/32 text-[#f0e3cb]'
                          }`}
                        >
                          <span className="shrink-0 flex items-center justify-center w-8 h-8">
                            {renderRuptura1VestigeToken(item.id)}
                          </span>
                          <span className="leading-snug">{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </>
                ) : ruptura1Stage === 'manifested' ? (
                  <div data-testid="ruptura1-manifested-stage" className="space-y-4">
                    <p className="font-display italic text-xl text-[#f0ddb9]">
                      O vidro escurecido devolve o que você aproximou.
                    </p>
                    {chosenReflection && (
                      <div className="p-3.5 bg-[#0e0a07]/90 border border-[#c8964e]/36 rounded-sm flex items-start gap-3">
                        <span className="shrink-0 mt-0.5">
                          {renderRuptura1VestigeToken(chosenReflection.id)}
                        </span>
                        <div className="space-y-1">
                          <p className="text-xs uppercase tracking-widest text-[#d49b4b]">
                            {chosenReflection.label}
                          </p>
                          <p className="text-sm text-[#efe2cb] leading-relaxed">
                            {chosenReflection.reflection}
                          </p>
                        </div>
                      </div>
                    )}
                    <p className="text-xs text-[#cbb99b] leading-relaxed">
                      Permaneça o tempo que precisar diante do espelho. Você pode aproximar outro vestígio ou reconhecer o que viu.
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        data-testid="ruptura1-seal-btn"
                        onClick={() => {
                          cafeAudio.playManifestationChime();
                          onSealRuptura1?.();
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#140c07] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        Reconhecer “eu vi”
                      </button>
                      <button
                        type="button"
                        data-testid="ruptura1-change-object-btn"
                        onClick={() => {
                          cafeAudio.playMaterialTouch('ceramic');
                          onUncoverRuptura1Mirror();
                        }}
                        className="px-3.5 py-2 text-xs text-[#d9c7a8] bg-[#1c130d] hover:bg-[#2a1d13] border border-[#c8964e]/30 rounded-sm cursor-pointer"
                      >
                        Aproximar outro vestígio
                      </button>
                    </div>
                  </div>
                ) : ruptura1Stage === 'sealed' ? (
                  <div data-testid="ruptura1-sealed-stage" className="space-y-4">
                    <p className="text-xs uppercase tracking-[0.2em] text-[#d49b4b]">
                      Selo da Ruptura I
                    </p>
                    <blockquote
                      data-testid="ruptura1-canonical-seal"
                      className="p-4 bg-[#1a120b]/95 border-l-2 border-[#d49b4b] text-base sm:text-lg font-display text-[#f6e8ce] leading-relaxed"
                    >
                      “{RUPTURA1_SEAL}”
                    </blockquote>
                    <p className="text-xs sm:text-sm text-[#cbb99b] leading-relaxed">
                      O espelho permanece escuro, mas o tecido já não cobre o que foi visto. Quando estiver pronto, sele a travessia do Portal I.
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        data-testid="ruptura1-conclude-btn"
                        onClick={() => {
                          cafeAudio.playManifestationChime();
                          onConcludeRuptura1?.();
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-medium text-[#140c07] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                        Concluir a Ruptura I
                      </button>
                    </div>
                  </div>
                ) : (
                  <div data-testid="ruptura1-resolution" className="space-y-4">
                    <p className="font-display italic text-lg text-[#e7ca94]">
                      “— Escolha o que ainda olha de volta.”
                    </p>

                    {chosenReflection && (
                      <div className="p-3.5 bg-[#0e0a07] border border-[#c8964e]/32 rounded-sm flex items-start gap-3">
                        <span className="shrink-0 mt-0.5">
                          {renderRuptura1VestigeToken(chosenReflection.id)}
                        </span>
                        <div className="space-y-1">
                          <p className="text-xs uppercase tracking-widest text-[#d49b4b]">
                            {chosenReflection.label}
                          </p>
                          <p className="text-sm text-[#efe2cb] leading-relaxed">
                            {chosenReflection.reflection}
                          </p>
                        </div>
                      </div>
                    )}

                    <blockquote
                      data-testid="ruptura1-canonical-seal"
                      className="p-3.5 bg-[#1a120b] border-l-2 border-[#d49b4b] text-sm sm:text-[15px] font-display text-[#f6e8ce] leading-relaxed"
                    >
                      “{RUPTURA1_SEAL}”
                    </blockquote>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          cafeAudio.playManifestationChime();
                          onRegisterCellarMirror();
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                      >
                        <Feather className="w-3.5 h-3.5" />
                        {alreadyRegistered ? 'Registrado no Caderno' : 'Registrar no Caderno'}
                      </button>

                      {!isSandbox &&
                        ruptura1Concluded &&
                        isAnatomiaUnveilingUnlocked(world, 'nigredo_1_exilio') &&
                        onOpenDesvelamento1 && (
                          <button
                            type="button"
                            data-testid="ruptura1-open-desvelamento-1"
                            onClick={() => {
                              cafeAudio.playPaperRustle();
                              onOpenDesvelamento1();
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#f5e7cb] bg-[#2a1b10] hover:bg-[#3a2617] border border-[#d49b4b]/55 rounded-sm cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-[#d49b4b]" />
                            Ler Desvelamento I — O Exílio
                          </button>
                        )}

                      <button
                        type="button"
                        onClick={() => onSelectPerspective('sala')}
                        className="px-4 py-2 text-xs font-medium text-[#d7c6ab] bg-[#1a120c] hover:bg-[#271b12] border border-[#c8964e]/30 rounded-sm cursor-pointer"
                      >
                        Retornar à Sala
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Physical Darkened Obsidian Mirror Frame responding visually to each Ruptura I stage */}
              <div className="relative w-60 h-76 sm:w-72 sm:h-92 mx-auto lg:mx-0 shrink-0 flex items-center justify-center">
                <div
                  data-testid="ruptura1-darkened-mirror"
                  data-stage={ruptura1Stage}
                  className="relative w-full h-full rounded-[50%] overflow-hidden border-[5px] border-[#6e4f2a] shadow-[0_24px_60px_rgba(0,0,0,0.92)] flex items-center justify-center p-6 text-center transition-all duration-700"
                  style={{
                    background: mirrorUncovered
                      ? ruptura1Stage === 'sealed' || ruptura1Stage === 'concluded'
                        ? 'radial-gradient(ellipse at 50% 42%, rgba(92, 66, 36, 0.42) 0%, rgba(19, 16, 15, 0.92) 56%, rgba(6, 5, 6, 0.99) 100%)'
                        : chosenReflection
                          ? 'radial-gradient(ellipse at 50% 40%, rgba(64, 52, 38, 0.56) 0%, rgba(15, 14, 15, 0.94) 55%, rgba(5, 5, 7, 0.99) 100%)'
                          : 'radial-gradient(ellipse at 48% 36%, rgba(44, 42, 38, 0.72) 0%, rgba(16, 15, 16, 0.94) 55%, rgba(6, 6, 8, 0.99) 100%)'
                      : 'linear-gradient(165deg, #251912 0%, #160f0b 58%, #0d0907 100%)',
                  }}
                >
                  {/* Subtle smoked glass rim sheen */}
                  <div
                    className="absolute inset-2 rounded-[50%] border border-[#c8964e]/24 pointer-events-none"
                    aria-hidden="true"
                  />
                  {/* Draped dark cloth fold overlay when covered */}
                  {!mirrorUncovered && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background:
                          'repeating-linear-gradient(108deg, rgba(16,11,8,0.88) 0px, rgba(36,24,17,0.72) 18px, rgba(12,8,6,0.92) 34px)',
                      }}
                    />
                  )}
                  {!mirrorUncovered ? (
                    <span className="relative z-10 font-display italic text-xs tracking-wide text-[#bba586]">
                      Vidro coberto pelo pano escuro
                    </span>
                  ) : chosenReflection ? (
                    <div className="relative z-10 flex flex-col items-center gap-2.5">
                      <span className="opacity-85 scale-125">
                        {renderRuptura1VestigeToken(chosenReflection.id)}
                      </span>
                      <span className="block text-[10px] uppercase tracking-[0.22em] text-[#c8a05d]">
                        {ruptura1Stage === 'sealed' || ruptura1Stage === 'concluded'
                          ? 'Reconhecido no espelho'
                          : 'No vidro escurecido'}
                      </span>
                      <span className="block font-display text-lg text-[#f0e1c4]">
                        {chosenReflection.label}
                      </span>
                    </div>
                  ) : (
                    <span className="relative z-10 font-display italic text-sm text-[#d9c49c]/90 leading-relaxed">
                      O vidro escurecido aguarda sem pressa.
                    </span>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Optional Rediscovery of Player's Cup 007 Sealed Letter — visible at Limiar ONLY when physically left at 'porta' (§6) */}
        {isSealedLetter007VisibleAtLimiar(world) && world.personalNotebook?.sealedLetter007 && (!isScene007 || scene007Done) && (
          <div
            data-testid="limiar-sealed-letter-007"
            className="max-w-xl bg-[#15100B]/92 border border-[#B17D43]/42 rounded-sm p-4 shadow-[0_14px_34px_rgba(0,0,0,0.8)] flex flex-col sm:flex-row items-start gap-4"
          >
            <img
              src={ASSETS.envelopeLacreCera}
              alt="Envelope de papel algodão com lacre de cera junto aos degraus do porão"
              className="w-20 h-16 object-cover rounded-sm border border-[#B17D43]/35 shrink-0"
            />
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-[#D8B579]">
                  <Mail className="w-3.5 h-3.5" />
                  Carta da Xícara 007 ·{' '}
                  {STORAGE_LOCATION_LABELS[world.personalNotebook.sealedLetter007.location]}
                </p>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#C9B79B]">
                  {world.personalNotebook.sealedLetter007.paper?.sealed ? (
                    <>
                      <Lock className="w-3 h-3 text-[#C2864B]" />
                      Lacrada
                    </>
                  ) : (
                    <>
                      <Unlock className="w-3 h-3 text-[#9BB08A]" />
                      Aberta por você
                    </>
                  )}
                </span>
              </div>

              {world.personalNotebook.sealedLetter007.paper?.sealed ? (
                <>
                  <p className="font-serif-editorial italic text-xs sm:text-[13px] text-[#DFD0B7] leading-relaxed">
                    O envelope fechado que você deixou na sétima manhã segue intocado perto da pedra. Você pode deixá-lo lacrado ou romper a cera agora, se quiser reler o que escreveu.
                  </p>
                  {onReopenSealedLetter007 && (
                    <button
                      type="button"
                      data-testid="limiar-reopen-letter-007-btn"
                      onClick={() => {
                        cafeAudio.playPaperRustle();
                        onReopenSealedLetter007();
                      }}
                      className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#150E09] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm font-medium transition-colors cursor-pointer"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      Romper o lacre agora
                    </button>
                  )}
                </>
              ) : (
                <div
                  data-testid="limiar-opened-letter-007-content"
                  className="pt-1 space-y-1 text-xs sm:text-[13px] font-serif-editorial text-[#EFE1C6] leading-relaxed"
                >
                  {world.personalNotebook.sealedLetter007.paper?.frontPromptValues?.map(
                    (val, idx) =>
                      val.trim() ? (
                        <p key={idx} className="italic text-[#E5D4B6]">
                          “{val.trim()}”
                        </p>
                      ) : null
                  )}
                  {world.personalNotebook.sealedLetter007.paper?.frontBody?.trim() && (
                    <p className="whitespace-pre-line">
                      {world.personalNotebook.sealedLetter007.paper.frontBody.trim()}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Other persistent objects physically left at the cellar threshold ('porta'), excluding letter007 above to avoid duplication */}
        {doorLocationObjects.length > 0 && (
          <div
            data-testid="limiar-threshold-objects"
            className="max-w-xl flex flex-wrap gap-2"
          >
            {doorLocationObjects.map((obj) => (
              <div
                key={obj.id}
                data-testid={`limiar-porta-obj-${obj.id}`}
                className="px-3 py-2 bg-[#15100B]/90 border border-[#B17D43]/34 rounded-sm text-xs text-[#E4D3B6]"
              >
                <span className="font-medium text-[#EBD6B1]">{obj.title}</span>
                <span className="ml-2 text-[11px] italic text-[#BFA98A]">
                  {obj.materialStateLabel}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pb-2">
          <button
            type="button"
            onClick={() => onSelectPerspective('mesa')}
            className="flex items-center gap-2 px-4 py-2 text-sm text-[#f1e4cc] bg-[#1b120c]/92 hover:bg-[#2c1d13] border border-[#c8964e]/40 rounded-sm cursor-pointer"
          >
            <Compass className="w-4 h-4 text-[#d49b4b]" />
            Subir para a Mesa Viva
          </button>
          <button
            type="button"
            onClick={() => onSelectPerspective('sala')}
            className="px-4 py-2 text-sm text-[#cfbfa5] bg-[#140d08]/90 hover:bg-[#23160e] border border-[#c8964e]/25 rounded-sm cursor-pointer"
          >
            Voltar à Sala
          </button>
        </div>
      </div>
    </section>
  );
};
