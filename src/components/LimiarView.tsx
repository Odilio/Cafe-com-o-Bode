import React from 'react';
import { Compass, Feather, KeyRound, RotateCcw, RotateCw } from 'lucide-react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { RUPTURA1_OBJECTS } from '../game/dramaturgia';
import { DramaturgiaState, ManifestationId, PerspectiveId } from '../game/types';

interface LimiarViewProps {
  awakened: boolean;
  resonanceAngle: number;
  journalCount: number;
  registeredIds: ManifestationId[];
  lanternLit: boolean;
  heardVoice: boolean;
  dramaturgia: DramaturgiaState;
  onChangeAngle: (nextAngle: number) => void;
  onAwakenMirror: () => void;
  onRegisterCellarMirror: () => void;
  onSelectPerspective: (p: PerspectiveId) => void;
  onSceneAction: (episodeId: '007', actionId: string, payload?: unknown) => void;
}

export const LimiarView: React.FC<LimiarViewProps> = ({
  awakened,
  resonanceAngle,
  journalCount,
  registeredIds,
  lanternLit,
  heardVoice,
  dramaturgia,
  onChangeAngle,
  onAwakenMirror,
  onRegisterCellarMirror,
  onSelectPerspective,
  onSceneAction,
}) => {
  const diff = Math.abs((((resonanceAngle - 180) % 360) + 540) % 360 - 180);
  const resonanceStrength = awakened ? Math.max(0, 1 - diff / 90) : 0;
  const aligned = resonanceStrength >= 0.65;
  const alreadyRegistered = registeredIds.includes('espelho_porao');
  const chosenReflection = dramaturgia.ruptura1ChosenObject
    ? RUPTURA1_OBJECTS.find((o) => o.id === dramaturgia.ruptura1ChosenObject)
    : null;

  const rt = dramaturgia.sceneRuntime;
  const isScene007 = dramaturgia.activeEpisodeId === '007';
  const scene007Done = dramaturgia.completedEpisodes.includes('007');

  return (
    <section
      aria-label="Limiar — A Porta do Porão"
      className="relative h-full w-full overflow-hidden pt-14 bg-[#0a0807]"
    >
      {/* Painted Cellar Threshold Backdrop */}
      <img
        src={ASSETS.porao}
        alt="Porta de madeira úmida revelando uma escadaria de pedra à meia-luz rumo ao porão"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(10, 7, 5, 0.88) 0%, rgba(10, 7, 5, 0.44) 48%, rgba(8, 10, 16, 0.76) 100%)',
        }}
      />
      {lanternLit && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 74% 58%, rgba(242, 184, 88, 0.28) 0%, rgba(212, 134, 48, 0.1) 34%, transparent 62%)',
          }}
        />
      )}

      <div className="relative z-10 h-full w-full max-w-6xl mx-auto px-5 sm:px-10 py-8 flex flex-col justify-between">
        <div className="max-w-xl ml-auto lg:ml-0">
          <p className="text-xs tracking-[0.2em] text-[#bfa98a]">
            {isScene007
              ? 'Xícara 007 · A Porta do Porão'
              : 'Câmara Liminar · Ruptura I — O Espelho do Porão'}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#f3e7d1] mt-1">
            A Porta do Porão
          </h1>
          <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#d7c8ae]">
            {isScene007
              ? 'A porta úmida aos fundos guarda um som distante de faca sendo afiada. Aqui não se desce ainda — apenas se reconhece que existe entrada.'
              : awakened
                ? 'No pé da escada de pedra, o espelho escurecido reflete esta mesma cafeteria em outra configuração — mais clara, prateada e silenciosa.'
                : 'Os degraus de pedra descem para aquilo que ainda não encontrou lugar na sala de cima. Um ar frio e mineral sobe pelo arco.'}
          </p>
          {heardVoice && (
            <p className="mt-2.5 text-xs italic text-[#e3bf7c]">
              Fragmentos atrás da porta: “Não. Chega. Eu avisei.” — Está dizendo onde dói.
            </p>
          )}
          {chosenReflection && (
            <p className="mt-2.5 text-xs text-[#ebd2a2] bg-[#160f0a]/85 border border-[#c8964e]/35 rounded-sm px-3 py-2 leading-relaxed">
              <strong className="font-medium text-[#e5be76]">
                Ruptura I ({chosenReflection.label}):
              </strong>{' '}
              {chosenReflection.reflection}
            </p>
          )}
        </div>

        {/* Center Interactive Area: Scene 007 Door Threshold OR Cellar Mirror */}
        <div className="my-auto flex flex-col lg:flex-row items-center justify-between gap-8">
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
          ) : (
            <>
              <div className="max-w-md bg-[#140d08]/92 border border-[#c8964e]/35 rounded-sm p-5">
                {!awakened ? (
                  <>
                    <h2 className="font-display text-2xl text-[#ebd8b6]">O Primeiro Degrau</h2>
                    <p className="mt-2 text-sm text-[#cfc0a6] leading-relaxed">
                      {journalCount > 0
                        ? 'Seu caderno já guarda uma marca do impossível. O espelho no fundo da escadaria responde à sua presença.'
                        : 'Você pode descer mesmo sem respostas. O Bode disse apenas: entre sem corrigir.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        cafeAudio.playManifestationChime();
                        onAwakenMirror();
                      }}
                      className="mt-4 px-5 py-2.5 text-sm font-medium text-[#140c07] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
                    >
                      Aproximar-se do Espelho do Porão
                    </button>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="font-display text-2xl text-[#ebd8b6]">O Espelho do Porão</h2>
                      <span className="text-xs text-[#c7b395] tabular-nums">
                        {Math.round(resonanceAngle)}°
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-[#d2c3aa] leading-relaxed">
                      {aligned
                        ? 'A luz prateada atravessa a passagem. Lá em cima, a Mesa Viva agora recebe esta ressonância silenciosa.'
                        : 'Gire o espelho até que o reflexo da outra cafeteria se alinhe com a escadaria.'}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          cafeAudio.playMaterialTouch('brass_glass');
                          onChangeAngle((resonanceAngle - 24 + 360) % 360);
                        }}
                        className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#f1e4cc] bg-[#241710] hover:bg-[#352317] border border-[#c8964e]/35 rounded-sm cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-[#d49b4b]" />
                        Inclinar −
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          cafeAudio.playMaterialTouch('brass_glass');
                          onChangeAngle((resonanceAngle + 24) % 360);
                        }}
                        className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#f1e4cc] bg-[#241710] hover:bg-[#352317] border border-[#c8964e]/35 rounded-sm cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5 text-[#d49b4b]" />
                        Inclinar +
                      </button>

                      {aligned && (
                        <button
                          type="button"
                          onClick={() => {
                            cafeAudio.playManifestationChime();
                            onRegisterCellarMirror();
                          }}
                          className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer"
                        >
                          <Feather className="w-3.5 h-3.5" />
                          {alreadyRegistered ? 'Registrado no Caderno' : 'Registrar Ruptura'}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>

              {awakened && (
                <div className="relative w-64 h-80 sm:w-72 sm:h-92 flex items-center justify-center">
                  <div
                    className="relative w-full h-full rounded-[50%] overflow-hidden border-[6px] border-[#8c6432] shadow-[0_24px_60px_rgba(0,0,0,0.9)]"
                    style={{
                      boxShadow: aligned
                        ? '0 0 42px rgba(178, 206, 232, 0.32), 0 24px 60px rgba(0,0,0,0.9)'
                        : '0 24px 60px rgba(0,0,0,0.9)',
                    }}
                  >
                    <img
                      src={ASSETS.sala}
                      alt="Reflexo alternativo prateado da cafeteria no Espelho do Porão"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover opacity-80"
                      style={{
                        transform: `scaleX(-1) rotate(${(resonanceAngle - 180) * 0.08}deg) scale(1.18)`,
                        transition: 'transform 220ms ease-out',
                      }}
                    />
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background: `radial-gradient(ellipse at 50% 45%, rgba(188, 216, 240, ${
                          0.18 + resonanceStrength * 0.24
                        }) 0%, rgba(18, 28, 44, 0.56) 72%, rgba(8, 12, 20, 0.82) 100%)`,
                      }}
                    />
                    {aligned && (
                      <div className="absolute bottom-6 inset-x-4 text-center pointer-events-none">
                        <span className="font-display italic text-sm text-[#dce9f5] drop-shadow">
                          “Entre sem corrigir.”
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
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
