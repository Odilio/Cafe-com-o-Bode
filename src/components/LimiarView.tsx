import React from 'react';
import { BookOpen, Compass, Eye, Feather, KeyRound, Lock, Mail, Unlock } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { isAnatomiaUnveilingUnlocked } from '../game/anatomiaInvisivel';
import { getEpisode, RUPTURA1_OBJECTS } from '../game/dramaturgia';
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
  onRegisterCellarMirror: () => void;
  onSelectPerspective: (p: PerspectiveId) => void;
  onSceneAction: (episodeId: '007', actionId: string, payload?: unknown) => void;
  onAdvanceCampaignEpisode?: () => void;
  onReopenSealedLetter007?: () => void;
  onOpenDesvelamento1?: () => void;
}

const RUPTURA1_SEAL =
  'Ver a sombra não muda a casa. Parar de fingir que não viu, muda.';

export const LimiarView: React.FC<LimiarViewProps> = ({
  world,
  isSandbox = false,
  registeredIds,
  lanternLit,
  heardVoice,
  dramaturgia,
  onUncoverRuptura1Mirror,
  onSelectRuptura1Object,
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
  const ruptura1Done =
    dramaturgia.completedEpisodes.includes('ruptura_1') || Boolean(chosenReflection);
  const mirrorUncovered = dramaturgia.ruptura1Uncovered || Boolean(chosenReflection);
  const activeEp = getEpisode(dramaturgia.activeEpisodeId);
  const doorLocationObjects = getPersistentObjectsAtLocation(world, 'porta').filter(
    (obj) => obj.sourceKind !== 'letter007'
  );
  const ruptura1Traces = getRecognizableRuptura1Traces(world);

  return (
    <section
      aria-label="Limiar — A Porta do Porão"
      className="relative h-full w-full overflow-y-auto pt-14 bg-[#0a0807]"
    >
      {/* Painted Cellar Threshold Backdrop */}
      <img
        src={ASSETS.porao}
        alt="Porta de madeira úmida revelando uma escadaria de pedra à meia-luz rumo ao porão"
        referrerPolicy="no-referrer"
        className="fixed inset-0 h-full w-full object-cover object-center pointer-events-none"
      />
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(10, 7, 5, 0.90) 0%, rgba(10, 7, 5, 0.56) 48%, rgba(8, 10, 14, 0.84) 100%)',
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

        {/* Center Interactive Area: Scene 007 Threshold OR Threshold-only OR Canonical Ruptura I */}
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
              {/* Canonical Ruptura I Interactive Chamber */}
              <div
                data-testid="ruptura1-chamber-panel"
                className="w-full max-w-xl bg-[#140d08]/94 border border-[#c8964e]/42 rounded-sm p-5 sm:p-6 space-y-4 shadow-[0_20px_54px_rgba(0,0,0,0.9)]"
              >
                {!mirrorUncovered ? (
                  <>
                    <h2 className="font-display text-2xl text-[#ebd8b6]">O Espelho Coberto</h2>
                    <p className="text-sm text-[#d4c5ac] leading-relaxed">
                      O Bode segura a borda do tecido escuro diante da moldura apoiada na pedra úmida.
                      Nenhum alarde, nenhuma pressa — apenas o fim do primeiro portal.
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
                      Descobrir o Espelho Escurecido
                    </button>
                  </>
                ) : !ruptura1Done ? (
                  <>
                    <div className="space-y-1.5">
                      <p className="font-display italic text-xl sm:text-2xl text-[#f3e4c6]">
                        “— Escolha o que ainda olha de volta.”
                      </p>
                      <p className="text-xs sm:text-sm text-[#cbb899] leading-relaxed">
                        Aproxime do vidro escurecido um dos vestígios do Portal I — ou permaneça diante dele em silêncio.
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
                          className={`px-3.5 py-2.5 text-left text-xs sm:text-sm rounded-sm border transition-colors cursor-pointer ${
                            item.id === 'silencio'
                              ? 'sm:col-span-2 bg-[#1c140e] hover:bg-[#2a1d13] border-[#d49b4b]/50 text-[#ebd4a7] italic'
                              : 'bg-[#21150d] hover:bg-[#312014] border-[#c8964e]/32 text-[#f0e3cb]'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <div data-testid="ruptura1-resolution" className="space-y-4">
                    <p className="font-display italic text-lg text-[#e7ca94]">
                      “— Escolha o que ainda olha de volta.”
                    </p>

                    {chosenReflection && (
                      <div className="p-3.5 bg-[#0e0a07] border border-[#c8964e]/32 rounded-sm space-y-1">
                        <p className="text-xs uppercase tracking-widest text-[#d49b4b]">
                          {chosenReflection.label}
                        </p>
                        <p className="text-sm text-[#efe2cb] leading-relaxed">
                          {chosenReflection.reflection}
                        </p>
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
                            Ler Desvelamento I — I — O Exílio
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

              {/* Darkened Obsidian Mirror Frame (no silver café reflection, no angular puzzle) */}
              <div className="relative w-56 h-72 sm:w-68 sm:h-84 mx-auto lg:mx-0 shrink-0 flex items-center justify-center">
                <div
                  data-testid="ruptura1-darkened-mirror"
                  className="relative w-full h-full rounded-[50%] overflow-hidden border-[5px] border-[#6e4f2a] shadow-[0_24px_60px_rgba(0,0,0,0.92)] flex items-center justify-center p-6 text-center"
                  style={{
                    background: mirrorUncovered
                      ? 'radial-gradient(ellipse at 48% 36%, rgba(44, 42, 38, 0.72) 0%, rgba(16, 15, 16, 0.94) 55%, rgba(6, 6, 8, 0.99) 100%)'
                      : 'linear-gradient(165deg, #251912 0%, #160f0b 58%, #0d0907 100%)',
                  }}
                >
                  {/* Subtle smoked glass rim sheen */}
                  <div
                    className="absolute inset-2 rounded-[50%] border border-[#c8964e]/20 pointer-events-none"
                    aria-hidden="true"
                  />
                  {!mirrorUncovered ? (
                    <span className="font-display italic text-xs tracking-wide text-[#9f8b70]">
                      Vidro coberto pelo pano escuro
                    </span>
                  ) : chosenReflection ? (
                    <div className="relative z-10 space-y-2">
                      <span className="block text-[10px] uppercase tracking-[0.22em] text-[#c8a05d]">
                        No vidro escurecido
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
