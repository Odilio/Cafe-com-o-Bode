import React, { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../game/assets';
import { cafeAudio } from '../game/audio';
import { getDialogueNode } from '../game/narrative';
import { CharacterId, DialogueChoice, PerspectiveId, WorldState } from '../game/types';

interface SalaViewProps {
  world: WorldState;
  onApplyChoiceEffect: (effect: NonNullable<DialogueChoice['effect']>) => void;
  onSelectPerspective: (p: PerspectiveId) => void;
  onMeetBode: () => void;
}

export const SalaView: React.FC<SalaViewProps> = ({
  world,
  onApplyChoiceEffect,
  onSelectPerspective,
  onMeetBode,
}) => {
  const rainRef = useRef<HTMLCanvasElement | null>(null);
  const [activeDialogue, setActiveDialogue] = useState<{
    characterId: CharacterId;
    nodeId: string;
  } | null>(() => (world.hasMetBode ? null : { characterId: 'bode', nodeId: 'bode_intro' }));

  // Subtle ambient rain streaks outside the gothic arched window on the left
  useEffect(() => {
    const canvas = rainRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const drops = Array.from({ length: 55 }, () => ({
      x: Math.random() * 0.34,
      y: Math.random() * 0.65,
      len: 14 + Math.random() * 20,
      speed: 0.35 + Math.random() * 0.4,
      alpha: 0.1 + Math.random() * 0.2,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
    };
    resize();
    window.addEventListener('resize', resize);

    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 1;

      for (const d of drops) {
        d.y += d.speed * dt;
        d.x -= d.speed * dt * 0.08;
        if (d.y > 0.68) {
          d.y = 0;
          d.x = Math.random() * 0.32;
        }
        const px = d.x * canvas.width;
        const py = d.y * canvas.height;
        ctx.strokeStyle = `rgba(176, 206, 232, ${d.alpha})`;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - d.len * 0.1, py + d.len);
        ctx.stroke();
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const openDialogue = (characterId: CharacterId, nodeId: string) => {
    cafeAudio.playMaterialTouch(characterId === 'cadeira' ? 'copper' : 'ceramic');
    if (characterId === 'bode' && !world.hasMetBode) {
      onMeetBode();
    }
    setActiveDialogue({ characterId, nodeId });
  };

  const handleChoice = (choice: DialogueChoice) => {
    if (choice.effect) {
      onApplyChoiceEffect(choice.effect);
    }
    if (choice.nextNodeId === 'CLOSE') {
      if (activeDialogue?.characterId === 'bode' && !world.hasMetBode) {
        onMeetBode();
      }
      setActiveDialogue(null);
    } else if (activeDialogue) {
      setActiveDialogue({ characterId: activeDialogue.characterId, nodeId: choice.nextNodeId });
    }
  };

  const currentNode = activeDialogue
    ? getDialogueNode(activeDialogue.characterId, activeDialogue.nodeId, world)
    : null;

  const isRuptura2 = world.dramaturgia.activeEpisodeId === 'ruptura_2';
  const pequenaSideways = world.dramaturgia.cadeiraPequenaSideways || isRuptura2;

  return (
    <section aria-label="Sala da Cafeteria" className="relative h-full w-full overflow-hidden pt-14 bg-[#0c0907]">
      {/* Painted Main Café Interior (mirrors subtly during Ruptura II — A Cafeteria Fora do Lugar) */}
      <img
        src={ASSETS.sala}
        alt={
          isRuptura2
            ? 'Salão reorganizado da Cafeteria do Limiar em Ruptura II, com geometria deslocada e relógio parado'
            : 'Salão principal da Cafeteria do Limiar com arcos antigos, janelas chuvosas e mesas à meia-luz'
        }
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700"
        style={{
          transform: isRuptura2 ? 'scaleX(-1) scale(1.03)' : 'none',
        }}
      />

      {/* Atmospheric vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: isRuptura2
            ? 'radial-gradient(ellipse at 50% 48%, rgba(28, 22, 16, 0.14) 0%, rgba(8, 10, 14, 0.78) 100%)'
            : 'radial-gradient(ellipse at 52% 46%, rgba(16, 10, 6, 0.08) 0%, rgba(10, 7, 5, 0.68) 100%)',
        }}
      />

      {/* Ambient window rain canvas */}
      <canvas
        ref={rainRef}
        className="absolute inset-0 h-full w-full pointer-events-none"
        aria-hidden="true"
      />

      {/* Ruptura II — A Cafeteria Fora do Lugar quiet spatial plaque (non-editable reorganized room) */}
      {isRuptura2 && !currentNode && (
        <div className="absolute top-16 right-4 z-10 max-w-xs px-4 py-3 bg-[#140e09]/92 border border-[#d49b4b]/40 rounded-sm shadow-[0_14px_34px_rgba(0,0,0,0.82)] pointer-events-none">
          <p className="text-[11px] tracking-widest text-[#d49b4b]">
            RUPTURA II · A CAFETERIA FORA DO LUGAR
          </p>
          <p className="mt-1 text-xs text-[#e8dac1] leading-relaxed">
            A cadeira vazia adulta ocupa o centro; o quadro negro repousa no chão; o mapa está
            invertido; o relógio parou — e a Cadeira Pequena agora está de lado.
          </p>
          <p className="mt-1.5 text-[11px] italic text-[#cbb694]">
            “Sente-se onde a casa deixou espaço.”
          </p>
        </div>
      )}

      {/* Interactive Cadeira Pequena (distinct from adult empty chair; turns sideways in Ruptura II!) */}
      <button
        type="button"
        onClick={() => openDialogue('cadeira', 'cadeira_intro')}
        aria-label={
          pequenaSideways
            ? 'Observar a Cadeira Pequena agora voltada de lado'
            : 'Observar a Cadeira Pequena voltada para a parede'
        }
        className="group absolute bottom-[22%] z-10 flex flex-col items-center cursor-pointer bg-transparent border-0 p-0 focus-visible:outline-2"
        style={{
          left: isRuptura2 ? '26%' : '20%',
          transition: 'left 600ms ease',
        }}
      >
        <img
          src={ASSETS.cadeira}
          alt={
            pequenaSideways
              ? 'Pequena cadeira de madeira escura agora de lado'
              : 'Pequena cadeira de madeira escura voltada para a parede'
          }
          referrerPolicy="no-referrer"
          className="h-36 sm:h-44 w-auto object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.9)] group-hover:scale-105 transition-transform duration-500"
          style={{
            transform: pequenaSideways
              ? 'scaleX(-1) rotate(-6deg)'
              : world.cadeiraTurned
                ? 'rotate(-4deg)'
                : 'rotate(2deg)',
          }}
        />
        {!currentNode && (
          <span className="mt-1 px-2.5 py-0.5 text-xs text-[#e5d7be] bg-[#140d08]/90 border border-[#c8964e]/35 rounded-sm opacity-90 group-hover:opacity-100 whitespace-nowrap">
            {pequenaSideways ? 'Cadeira Pequena (de lado)' : 'Cadeira Pequena'}
          </span>
        )}
      </button>

      {/* Interactive Helena, a Jardineira — refined atmospheric diegetic presence near the rainy window table */}
      {world.jardineiraArrived && (
        <button
          type="button"
          onClick={() => openDialogue('jardineira', 'jardineira_intro')}
          aria-label="Conversar com Helena, a Jardineira"
          className="group absolute left-[35%] bottom-[38%] z-10 flex flex-col items-center cursor-pointer bg-transparent border-0 p-0"
        >
          <div className="relative flex items-center gap-2.5 px-3.5 py-2 bg-[#16120c]/92 hover:bg-[#221a11] border border-[#9aab76]/45 hover:border-[#c8964e]/75 rounded-sm shadow-[0_14px_32px_rgba(0,0,0,0.82)] transition-all duration-200 group-hover:-translate-y-0.5">
            <svg viewBox="0 0 28 28" className="w-6 h-6 text-[#9eb57b] shrink-0" fill="none" aria-hidden="true">
              <path
                d="M14 24 C14 17, 11 12, 7 7 M14 24 C14 16, 17 11, 21 6 M14 19 L14 5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <circle cx="7" cy="7" r="2.2" fill="#e6be74" />
              <circle cx="14" cy="5" r="2.4" fill="#e6be74" />
              <circle cx="21" cy="6" r="2.2" fill="#e6be74" />
            </svg>
            <div className="text-left">
              <div className="font-display text-base font-semibold text-[#f1e4cc] leading-none">
                Helena · A Jardineira
              </div>
              <div className="text-[11px] text-[#bfa98a] mt-0.5 whitespace-nowrap">
                Mesa junto à janela chuvosa
              </div>
            </div>
          </div>
        </button>
      )}

      {/* Interactive O Bode (uploaded full-body art) */}
      <button
        type="button"
        onClick={() => openDialogue('bode', 'bode_intro')}
        aria-label="Conversar com O Bode"
        className="group absolute right-[8%] bottom-[7%] z-10 flex flex-col items-center cursor-pointer bg-transparent border-0 p-0"
      >
        <img
          src={ASSETS.bode}
          alt="O Bode, anfitrião da cafeteria"
          referrerPolicy="no-referrer"
          className="h-[60vh] max-h-[540px] w-auto object-contain animate-breath drop-shadow-[0_24px_40px_rgba(0,0,0,0.9)] group-hover:scale-[1.02] transition-transform duration-200"
        />
        {!currentNode && (
          <span className="relative z-20 mt-1 px-3.5 py-1 text-xs font-medium tracking-wide text-[#f4e6cc] bg-[#160e09]/95 border border-[#d49b4b]/50 rounded-sm whitespace-nowrap">
            O Bode · Anfitrião
          </span>
        )}
      </button>

      {/* Subtle spatial invitations when no dialogue is open */}
      {!currentNode && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 bg-[#140c08]/92 border border-[#c8964e]/30 rounded-sm shadow-[0_12px_30px_rgba(0,0,0,0.75)]">
          <button
            type="button"
            onClick={() => onSelectPerspective('bancada')}
            className="px-4 py-1.5 text-sm text-[#f1e4cb] bg-[#26180f] hover:bg-[#382416] border border-[#c8964e]/40 rounded-sm cursor-pointer whitespace-nowrap"
          >
            Preparar Café na Bancada
          </button>
          <button
            type="button"
            onClick={() => onSelectPerspective('mesa')}
            className="px-4 py-1.5 text-sm font-medium text-[#150d08] bg-[#d49b4b] hover:bg-[#e3ae60] rounded-sm cursor-pointer whitespace-nowrap"
          >
            Sentar à Mesa Viva
          </button>
          <button
            type="button"
            onClick={() => onSelectPerspective('limiar')}
            className="px-4 py-1.5 text-sm text-[#e0d1b8] bg-[#1e140e] hover:bg-[#2d1e15] border border-[#c8964e]/30 rounded-sm cursor-pointer whitespace-nowrap"
          >
            Porta do Porão
          </button>
        </div>
      )}

      {/* Coffee Talk-inspired Intimate Dialogue Box */}
      {currentNode && (
        <div
          role="dialog"
          aria-label={`Conversa com ${currentNode.speaker}`}
          className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 w-[94%] max-w-3xl bg-[#150d08]/96 border border-[#c8964e]/45 rounded-sm shadow-[0_20px_55px_rgba(0,0,0,0.9)] overflow-hidden"
        >
          <div className="flex items-stretch">
            {/* Subtle speaker portrait edge */}
            <div className="hidden sm:flex w-28 shrink-0 bg-[#100a06] border-r border-[#c8964e]/25 items-end justify-center overflow-hidden p-2">
              {currentNode.characterId === 'bode' && (
                <img
                  src={ASSETS.bode}
                  alt="Retrato de O Bode"
                  referrerPolicy="no-referrer"
                  className="h-32 w-auto object-cover object-top"
                />
              )}
              {currentNode.characterId === 'cadeira' && (
                <img
                  src={ASSETS.cadeira}
                  alt="A Cadeira Pequena"
                  referrerPolicy="no-referrer"
                  className="h-28 w-auto object-contain"
                />
              )}
              {currentNode.characterId === 'jardineira' && (
                <img
                  src={ASSETS.protagonista}
                  alt="O visitante escutando Helena"
                  referrerPolicy="no-referrer"
                  className="h-32 w-auto object-cover object-top opacity-90"
                />
              )}
            </div>

            <div className="flex-1 p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#e6b96e]">
                  {currentNode.speaker}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveDialogue(null)}
                  className="text-xs text-[#b7a58a] hover:text-[#f0e2c8] cursor-pointer whitespace-nowrap"
                >
                  Encerrar conversa
                </button>
              </div>

              <p className="mt-2.5 text-[15px] sm:text-base leading-relaxed text-[#f0e5d1] max-w-[68ch]">
                {currentNode.text}
              </p>

              {currentNode.whisper && (
                <p className="mt-2 text-xs sm:text-sm italic text-[#b9a68a]">
                  {currentNode.whisper}
                </p>
              )}

              <div className="mt-4 flex flex-wrap gap-2.5">
                {currentNode.choices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => handleChoice(choice)}
                    className="px-4 py-2 text-sm text-left text-[#f3e6cf] bg-[#241710] hover:bg-[#352216] border border-[#c8964e]/40 hover:border-[#e3ae60] rounded-sm transition-colors duration-150 cursor-pointer"
                  >
                    {choice.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
