import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Coffee,
  Eye,
  Feather,
  History,
  MoreHorizontal,
  X,
} from 'lucide-react';
import { cafeAudio } from '../../game/audio';
import {
  canAdvanceByBackdropClick,
  canAutoAdvanceDialogueBeat,
  computeAutoAdvanceDelayMs,
  EncounterBeatKind,
  resolveEncounterBeatKind,
} from '../../game/encounterEngine';
import { experienceClock } from '../../game/experienceClock';
import {
  buildDialogueUnits,
  DialogueReadingUnit,
  mergePendingDialogueUnits,
} from '../../game/livingWorld';
import { getObservantChoiceForUnifiedEncounter } from '../../game/scenes';
import {
  getCharacterRevealDelayMs,
  getTextRevealCadence,
  getWorldTextSettings,
  resolveLineVoiceProfile,
  resolveTextVoiceProfile,
} from '../../game/textSound';
import {
  ProgressiveAssistedActionId,
  ProgressiveHintGuidance,
  ProgressiveHintLevel,
} from '../../game/progressiveHints';
import { CameraFraming, WorldState } from '../../game/types';

export interface DialogueChoiceItem {
  id: string;
  label: string;
  kind?: 'speech' | 'action' | 'silence';
}

export interface DialogueEverydayTopic {
  id: string;
  question: string;
}

export interface DialogueBandProps {
  world: WorldState;
  episodeId: string;
  stepId: string;
  speaker: string | null;
  voiceKind?: 'bode_speech' | 'protagonist_speech' | 'narration' | 'player_thought' | null;
  sensoryProse?: string;
  lines: string[];
  lineSpeakers?: ReadonlyArray<'bode' | 'protagonist' | 'narrator' | 'manifestation' | 'door_voice'>;
  choices: DialogueChoiceItem[];
  isFreeLingering: boolean;
  isDwellingInSilence: boolean;
  allowDwellingSilence: boolean;
  isCompleted: boolean;
  isSandbox?: boolean;
  isHallContemplation?: boolean;
  canContemplateHall?: boolean;
  currentFraming: CameraFraming;
  paused: boolean;
  cardTestId?: string;
  choiceTestIdPrefix?: string;
  onAdvanceChoice: (choiceId: string) => void;
  onEnterSilence: () => void;
  onExitSilence: () => void;
  onChangeFraming: (framing: CameraFraming) => void;
  onOpenCaderno?: () => void;
  canOpenUltimoGole?: boolean;
  onOpenUltimoGole?: () => void;
  onExploreCafe?: () => void;
  onDepartVisit?: () => void;
  canAskForCoffee?: boolean;
  canSipNow?: boolean;
  coffeeServed?: boolean;
  onSipCup?: () => void;
  onRefillCup?: () => void;
  // Cup 002 close-up optical aid toggle
  canToggleOpticalAid002?: boolean;
  showOpticalAid002?: boolean;
  onToggleOpticalAid002?: () => void;
  // Discreet in-scene investigation framing toggle (plano_detalhe <-> plano_encontro)
  canToggleDetailFraming?: boolean;
  detailTargets?: ReadonlyArray<{ id: string; label: string }>;
  activeDetailTargetId?: string;
  onSelectDetailTarget?: (targetId: string) => void;
  /** True during open tactile/optical experimentation beats so player can retract/switch focus effortlessly */
  isOpenInvestigationStep?: boolean;
  // Unified contemplative accompaniment
  contemplativeSupported?: boolean;
  contemplativeActive?: boolean;
  onStartContemplative?: () => void;
  onAdvanceContemplative?: () => void;
  onCancelContemplative?: () => void;
  /** Explicit dramaturgical beat classification (Etapa 1.3) */
  beatKind?: EncounterBeatKind;
  /** True while player is dragging/manipulating an object on the table — blocks backdrop & auto-advance */
  isManipulatingObject?: boolean;
  /** Monotonic nonce incremented by parent when clicking a non-interactive backdrop area */
  backdropAdvanceNonce?: number;
  // Notify parent when final unit is fully revealed (for autonomous acting / Cup 009-010 pacing)
  onTextFullyRevealedChange?: (revealed: boolean) => void;
  // Notify parent whenever the active reading unit changes (Etapa 4.1 Bode acting sync)
  onActiveUnitChange?: (unit: DialogueReadingUnit | null) => void;
  // Discreet, strictly opt-in 3-level progressive hint support
  progressiveHint?: ProgressiveHintGuidance | null;
  hintLevel?: ProgressiveHintLevel;
  onStepHintLevel?: () => void;
  onCloseHint?: () => void;
  onTriggerAssistedHint?: (actionId: ProgressiveAssistedActionId) => void;
}

function resolveUnitProfile(
  unit: DialogueReadingUnit,
  episodeId: string,
  stepId: string,
  stepSpeaker: string | null
) {
  const isManifestation =
    unit.speakerRole === 'manifestation' || unit.speakerRole === 'door_voice';
  const explicitSpeaker =
    unit.speakerRole === 'bode'
      ? 'bode'
      : unit.speakerRole === 'protagonist'
        ? 'protagonist'
        : isManifestation
          ? 'manifestation'
          : 'narrator';
  const base = resolveTextVoiceProfile(
    unit.speakerLabel,
    unit.speakerRole === 'bode'
      ? 'bode_speech'
      : isManifestation ||
          (episodeId === '010' &&
            stepId !== 'm010_chegada_porta_atras' &&
            unit.speakerRole === 'narrator')
        ? 'manifestation'
        : 'narration'
  );
  return resolveLineVoiceProfile(unit.text, base, stepSpeaker, explicitSpeaker);
}

export const DialogueBand: React.FC<DialogueBandProps> = ({
  world,
  episodeId,
  stepId,
  speaker,
  voiceKind,
  sensoryProse,
  lines,
  lineSpeakers,
  choices,
  isFreeLingering,
  isDwellingInSilence,
  allowDwellingSilence,
  isCompleted,
  isSandbox = false,
  isHallContemplation = false,
  canContemplateHall = false,
  currentFraming,
  paused,
  cardTestId = 'morning-dialogue-card',
  choiceTestIdPrefix = 'choice-',
  onAdvanceChoice,
  onEnterSilence,
  onExitSilence,
  onChangeFraming,
  onOpenCaderno,
  canOpenUltimoGole = false,
  onOpenUltimoGole,
  onExploreCafe,
  onDepartVisit,
  canAskForCoffee = false,
  canSipNow = false,
  coffeeServed = true,
  onSipCup,
  onRefillCup,
  canToggleOpticalAid002 = false,
  showOpticalAid002 = false,
  onToggleOpticalAid002,
  canToggleDetailFraming = false,
  detailTargets = [],
  activeDetailTargetId,
  onSelectDetailTarget,
  isOpenInvestigationStep = false,
  contemplativeSupported = false,
  contemplativeActive = false,
  onStartContemplative,
  onAdvanceContemplative,
  onCancelContemplative,
  beatKind: explicitBeatKind,
  isManipulatingObject = false,
  backdropAdvanceNonce = 0,
  onTextFullyRevealedChange,
  onActiveUnitChange,
  progressiveHint = null,
  hintLevel = 0,
  onStepHintLevel,
  onCloseHint,
  onTriggerAssistedHint,
}) => {
  const stepUnits = useMemo(
    () =>
      buildDialogueUnits({
        stepId,
        speaker,
        sensoryProse,
        lines,
        lineSpeakers,
        voiceKind,
      }),
    [stepId, speaker, sensoryProse, lines, lineSpeakers, voiceKind]
  );

  const textSettings = useMemo(() => getWorldTextSettings(world), [world]);
  const textCadence = useMemo(
    () =>
      getTextRevealCadence(
        textSettings.speed,
        textSettings.animationEnabled,
        world.reducedMotion
      ),
    [textSettings.speed, textSettings.animationEnabled, world.reducedMotion]
  );

  const [units, setUnits] = useState<DialogueReadingUnit[]>(stepUnits);
  const [unitIndex, setUnitIndex] = useState<number>(0);
  const [revealedChars, setRevealedChars] = useState<number>(0);
  const [auxControlsOpen, setAuxControlsOpen] = useState<boolean>(false);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [investigationCollapsed, setInvestigationCollapsed] = useState<boolean>(false);
  const [conversationHistory, setConversationHistory] = useState<DialogueReadingUnit[]>([]);
  const prevEpisodeRef = useRef<string>(episodeId);
  const prevStepKeyRef = useRef<string>(`${episodeId}:${stepId}`);
  const unitsRef = useRef<DialogueReadingUnit[]>(units);
  const unitIndexRef = useRef<number>(unitIndex);
  const revealedCharsRef = useRef<number>(revealedChars);
  unitsRef.current = units;
  unitIndexRef.current = unitIndex;
  revealedCharsRef.current = revealedChars;

  // Synchronize reading queue on episode/step change while preserving unread prior units (§2)
  useEffect(() => {
    const key = `${episodeId}:${stepId}`;
    if (prevEpisodeRef.current !== episodeId) {
      prevEpisodeRef.current = episodeId;
      prevStepKeyRef.current = key;
      setUnits(stepUnits);
      setUnitIndex(0);
      setConversationHistory([]);
      setHistoryOpen(false);
      setAuxControlsOpen(false);
      setInvestigationCollapsed(false);
      return;
    }

    if (prevStepKeyRef.current !== key) {
      prevStepKeyRef.current = key;
      const prevUnits = unitsRef.current;
      const prevIdx = Math.min(unitIndexRef.current, Math.max(0, prevUnits.length - 1));
      const prevCurText = prevUnits[prevIdx]?.text ?? '';
      const prevRevealed = textCadence.immediate || revealedCharsRef.current >= prevCurText.length;
      const merged = mergePendingDialogueUnits(prevUnits, prevIdx, prevRevealed, stepUnits);
      setUnits(merged);
      setUnitIndex(0);
      setAuxControlsOpen(false);
      setInvestigationCollapsed(false);
      return;
    }

    // Same step updated dynamically (e.g. contextual lead line or state refresh)
    setUnits((prev) => {
      const prevPrefix = prev.filter((u) => !u.id.startsWith(`${stepId}:`));
      if (prevPrefix.length === 0) return stepUnits;
      const seen = new Set(prevPrefix.map((u) => u.id));
      return [...prevPrefix, ...stepUnits.filter((u) => !seen.has(u.id))];
    });
  }, [episodeId, stepId, stepUnits, textCadence.immediate]);

  // Clamp unit index safely if units shrink dynamically on the same step
  const safeUnitIndex = Math.min(unitIndex, Math.max(0, units.length - 1));
  const currentUnit: DialogueReadingUnit | null = units[safeUnitIndex] ?? null;
  const currentText = currentUnit?.text ?? '';
  const isLastUnit = safeUnitIndex >= units.length - 1;

  // Reset character reveal when changing active unit id
  const activeUnitId = currentUnit?.id ?? '';
  useEffect(() => {
    if (textCadence.immediate) {
      setRevealedChars(currentText.length);
      return;
    }
    setRevealedChars(0);
  }, [episodeId, activeUnitId, currentText, textCadence.immediate]);

  const unitFullyRevealed = textCadence.immediate || revealedChars >= currentText.length;
  const allUnitsRevealed = isLastUnit && unitFullyRevealed;

  // Record revealed units into the discreet current-encounter history log
  useEffect(() => {
    if (!currentUnit) return;
    setConversationHistory((prev) => {
      if (prev.some((entry) => entry.id === currentUnit.id)) return prev;
      return [...prev, currentUnit].slice(-40);
    });
  }, [currentUnit]);

  // Inform parent whenever the final unit finishes revealing or active unit changes (Etapa 4.1)
  useEffect(() => {
    onTextFullyRevealedChange?.(allUnitsRevealed);
  }, [allUnitsRevealed, onTextFullyRevealedChange]);

  useEffect(() => {
    onActiveUnitChange?.(currentUnit);
  }, [currentUnit, onActiveUnitChange]);

  const resolvedBeatKind = useMemo(
    () =>
      resolveEncounterBeatKind({
        beatKind: explicitBeatKind,
        isFreeLingering,
        choices: choices.map((c) => ({
          id: c.id,
          label: c.label,
          kind: c.kind === 'speech' ? 'speech' : 'action',
        })),
      }),
    [explicitBeatKind, isFreeLingering, choices]
  );

  const canOneClickContinueChoice =
    allUnitsRevealed &&
    resolvedBeatKind === 'reading_advance' &&
    choices.length === 1 &&
    !isManipulatingObject;

  // Progressive typewriter reveal (opt-in only; instant full text is the default in Etapa 1.1)
  useEffect(() => {
    if (paused || textCadence.immediate || isDwellingInSilence || isFreeLingering || isHallContemplation) {
      return;
    }
    if (!currentUnit || revealedChars >= currentText.length) return;
    const prevChar = revealedChars > 0 ? currentText[revealedChars - 1] ?? '' : '';
    const delayMs = getCharacterRevealDelayMs(prevChar, textCadence.intervalMs);
    return experienceClock.setTimeout(() => {
      const nextCount = Math.min(currentText.length, revealedChars + textCadence.stepChars);
      const ch = currentText[revealedChars] ?? '';
      if (ch) {
        const profile = resolveUnitProfile(currentUnit, episodeId, stepId, speaker);
        cafeAudio.playTextBlip(profile, ch, revealedChars, false);
      }
      setRevealedChars(nextCount);
    }, delayMs);
  }, [
    paused,
    textCadence,
    isDwellingInSilence,
    isFreeLingering,
    isHallContemplation,
    currentUnit,
    currentText,
    revealedChars,
    episodeId,
    stepId,
    speaker,
  ]);

  const handleAdvanceReading = () => {
    if (!currentUnit) return;
    if (!unitFullyRevealed) {
      setRevealedChars(currentText.length);
      return;
    }
    if (!isLastUnit) {
      setUnitIndex((idx) => Math.min(units.length - 1, idx + 1));
      return;
    }
    if (resolvedBeatKind === 'reading_advance' && choices.length === 1) {
      onAdvanceChoice(choices[0].id);
    }
  };

  // Auto-expand retracted dialogue whenever a personal decision beat arrives so choices are never bypassed silently
  const prevStepForCollapseRef = useRef<string>(`${episodeId}:${stepId}`);
  const hasPendingPersonalDecision =
    resolvedBeatKind === 'personal_decision' || choices.length >= 2;
  useEffect(() => {
    const key = `${episodeId}:${stepId}`;
    if (key !== prevStepForCollapseRef.current) {
      prevStepForCollapseRef.current = key;
      if (hasPendingPersonalDecision) {
        setInvestigationCollapsed(false);
      }
    }
  }, [episodeId, stepId, hasPendingPersonalDecision]);

  // Optional auto-advance governed strictly by experienceClock (Etapa 1.2)
  // Retracted dialogue explicitly blocks silent auto-advance & backdrop advance!
  const overlayOpen = historyOpen || auxControlsOpen || investigationCollapsed;
  useEffect(() => {
    const allowed = canAutoAdvanceDialogueBeat({
      autoAdvanceEnabled: Boolean(world.autoAdvanceDialogue),
      paused,
      isDwellingInSilence,
      isFreeLingering,
      isHallContemplation,
      isManipulatingObject,
      overlayOpen,
      unitFullyRevealed,
      isLastUnit,
      beatKind: resolvedBeatKind,
      choicesCount: choices.length,
    });
    if (!allowed || !currentUnit) return;
    const delayMs = computeAutoAdvanceDelayMs(currentText);
    return experienceClock.setTimeout(() => {
      handleAdvanceReading();
    }, delayMs);
  }, [
    world.autoAdvanceDialogue,
    paused,
    isDwellingInSilence,
    isFreeLingering,
    isHallContemplation,
    isManipulatingObject,
    overlayOpen,
    unitFullyRevealed,
    isLastUnit,
    resolvedBeatKind,
    choices,
    currentUnit,
    currentText,
  ]);

  // Backdrop click advance (strictly when no material action is pending and no manipulation/overlay is active)
  const prevBackdropNonceRef = useRef<number>(backdropAdvanceNonce);
  useEffect(() => {
    if (backdropAdvanceNonce <= prevBackdropNonceRef.current) return;
    prevBackdropNonceRef.current = backdropAdvanceNonce;
    const allowed = canAdvanceByBackdropClick({
      paused,
      isDwellingInSilence,
      isFreeLingering,
      isHallContemplation,
      isManipulatingObject,
      overlayOpen,
      isLastUnit,
      unitFullyRevealed,
      beatKind: resolvedBeatKind,
      choicesCount: choices.length,
    });
    if (allowed) {
      handleAdvanceReading();
    }
  }, [
    backdropAdvanceNonce,
    paused,
    isDwellingInSilence,
    isFreeLingering,
    isHallContemplation,
    isManipulatingObject,
    overlayOpen,
    isLastUnit,
    unitFullyRevealed,
    resolvedBeatKind,
    choices,
  ]);

  // Keyboard support: Space / Enter advances current unit or reading_advance beat directly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused || isDwellingInSilence || isFreeLingering || isHallContemplation) return;
      if (isManipulatingObject || overlayOpen) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.target instanceof HTMLButtonElement) return;
      if (e.key === ' ' || e.key === 'Enter') {
        if (!unitFullyRevealed || !isLastUnit || canOneClickContinueChoice) {
          e.preventDefault();
          handleAdvanceReading();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (isHallContemplation) return null;

  // MODE A: True Dwelling Silence — collapsed into a minimal, calm bottom bar
  if (isDwellingInSilence && !isFreeLingering) {
    return (
      <div
        data-testid="dwelling-silence-strip"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(92vw,620px)]"
      >
        <div
          data-testid="dwelling-silence-bar"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#111318]/86 backdrop-blur-xs border border-[#B17D43]/30 rounded-sm shadow-[0_14px_34px_rgba(0,0,0,0.78)]"
        >
          <span className="font-serif-editorial italic text-[13px] text-[#D4C4AA]">
            A chuva segue nos vidros altos. O café esfria no seu ritmo.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="resume-from-silence-btn"
              onClick={onExitSilence}
              className="px-3 py-1 text-xs text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm font-medium transition-colors cursor-pointer"
            >
              Retomar conversa
            </button>
            <button
              type="button"
              data-testid="resume-conversation-btn"
              onClick={onExitSilence}
              className="sr-only"
            >
              Retomar
            </button>
            {canContemplateHall && (
              <button
                type="button"
                data-testid="contemplate-hall-btn"
                onClick={() => onChangeFraming('plano_amplo')}
                className="px-2.5 py-1 text-xs text-[#E4D4B9] hover:text-[#F5E6CD] bg-[#1B1E26] border border-[#B17D43]/32 rounded-sm transition-colors cursor-pointer"
              >
                Salão
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // MODE B: Free Lingering After Conclusion — collapsed discreet bar keeping stage wide open
  if (isFreeLingering) {
    return (
      <div
        data-testid="encounter-contemplative-bar"
        className="fixed bottom-3.5 left-1/2 -translate-x-1/2 z-30 w-[min(94vw,700px)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 bg-[#111318]/86 backdrop-blur-xs border border-[#B17D43]/28 rounded-sm shadow-[0_14px_34px_rgba(0,0,0,0.8)]">
          <p className="font-serif-editorial italic text-[12.5px] text-[#CEBEA4]">
            {isCompleted
              ? 'Permanência livre. Fique à mesa no seu ritmo.'
              : 'Você pode descansar à mesa no seu ritmo.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {canOpenUltimoGole && onOpenUltimoGole && (
              <button
                type="button"
                data-testid="lingering-ultimo-gole-btn"
                onClick={onOpenUltimoGole}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11.5px] text-[#E9CF9B] hover:text-[#FAF0DA] bg-[#211A14]/95 border border-[#C69553]/48 rounded-sm transition-colors cursor-pointer"
              >
                <Feather className="w-3 h-3" />
                O Último Gole
              </button>
            )}
            {onOpenCaderno && (
              <button
                type="button"
                data-testid="lingering-caderno-btn"
                onClick={onOpenCaderno}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11.5px] text-[#E4D4B9] hover:text-[#D8B579] bg-[#191C24]/90 border border-[#B17D43]/28 rounded-sm transition-colors cursor-pointer"
              >
                <BookOpen className="w-3 h-3" />
                Caderno
              </button>
            )}
            {!isSandbox && onExploreCafe && (
              <button
                type="button"
                data-testid="lingering-mesa-btn"
                onClick={onExploreCafe}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11.5px] text-[#E4D4B9] hover:text-[#D8B579] bg-[#191C24]/90 border border-[#B17D43]/28 rounded-sm transition-colors cursor-pointer"
              >
                <Eye className="w-3 h-3" />
                Mesa
              </button>
            )}
            {episodeId !== '014' && (
              <button
                type="button"
                data-testid="contemplate-hall-btn"
                onClick={() =>
                  onChangeFraming(currentFraming === 'plano_amplo' ? 'plano_encontro' : 'plano_amplo')
                }
                className="px-2.5 py-1 text-[11.5px] text-[#E4D4B9] hover:text-[#D8B579] bg-[#191C24]/90 border border-[#B17D43]/28 rounded-sm transition-colors cursor-pointer"
              >
                Salão
              </button>
            )}
            {!isSandbox && isCompleted && onDepartVisit && (
              <button
                type="button"
                data-testid="depart-cafe-btn"
                onClick={onDepartVisit}
                className="px-3.5 py-1 text-[11.5px] font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm transition-colors cursor-pointer"
              >
                Partir da cafeteria
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // MODE C: Active Narrative Encounter — compact bottom-center sequential dialogue band
  const visibleSlice = currentText.slice(0, revealedChars);
  const showChoicesNow = allUnitsRevealed && choices.length > 0;
  const isManifestationUnit =
    currentUnit?.speakerRole === 'manifestation' || currentUnit?.speakerRole === 'door_voice';
  const speakerToneClass =
    currentUnit?.speakerRole === 'bode'
      ? 'text-[#D8B579] uppercase tracking-[0.2em]'
      : currentUnit?.speakerRole === 'protagonist'
        ? 'text-[#E8DCC7] uppercase tracking-[0.18em]'
        : isManifestationUnit
          ? 'text-[#C8A772] uppercase tracking-[0.2em]'
          : 'text-[#B2A189] italic tracking-[0.04em]';

  const textToneClass =
    currentUnit?.isSensoryContext || currentUnit?.speakerRole === 'narrator'
      ? 'font-serif-editorial italic text-[15px] sm:text-[16px] leading-[1.55] text-[#DDD0BA]'
      : isManifestationUnit
        ? 'font-serif-editorial italic text-[17px] sm:text-[18.5px] leading-[1.5] text-[#F4E6CC]'
        : 'font-serif-editorial text-[16.5px] sm:text-[18px] leading-[1.52] text-[#F5EAD6]';

  const renderHistoryDrawer = () => {
    if (!historyOpen || conversationHistory.length === 0) return null;
    return (
      <div
        data-testid="dialogue-history-panel"
        onClick={(e) => e.stopPropagation()}
        className="mb-2 px-4 py-3 bg-[#101218]/94 backdrop-blur-xs border border-[#B17D43]/30 rounded-sm shadow-[0_14px_34px_rgba(0,0,0,0.88)] max-h-48 overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-[#B17D43]/20">
          <span className="font-serif-editorial text-[10px] uppercase tracking-[0.2em] text-[#D8B579]">
            Histórico desta conversa
          </span>
          <button
            type="button"
            onClick={() => setHistoryOpen(false)}
            aria-label="Fechar histórico da conversa"
            className="text-[#A89882] hover:text-[#F0E2C8] p-0.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex flex-col gap-2">
          {conversationHistory.map((entry) => (
            <div key={entry.id} className="text-[12.5px] leading-relaxed">
              <span className="text-[10px] uppercase tracking-[0.16em] text-[#C8A772] mr-2">
                {entry.speakerLabel}
              </span>
              <span className="font-serif-editorial text-[#DFD2BC] whitespace-pre-line">
                {entry.text}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Compact retracted bar when player explicitly collapses dialogue to investigate the stage freely (§7)
  if (investigationCollapsed) {
    return (
      <div
        data-testid="dialogue-retracted-bar"
        data-pending-decision={hasPendingPersonalDecision ? 'true' : 'false'}
        className={`fixed bottom-3 left-1/2 -translate-x-1/2 z-30 transition-opacity duration-200 ${
          isManipulatingObject ? 'opacity-35 pointer-events-none' : 'opacity-100'
        }`}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex flex-wrap items-center justify-center gap-2.5 px-3.5 py-1.5 bg-[#111318]/88 backdrop-blur-[2px] border border-[#B17D43]/34 rounded-sm shadow-[0_12px_30px_rgba(0,0,0,0.82)] text-[11.5px] text-[#E6D6BC]"
        >
          <button
            type="button"
            data-testid="expand-dialogue-btn"
            onClick={() => setInvestigationCollapsed(false)}
            className="inline-flex items-center gap-1.5 text-[#D8B579] hover:text-[#F4E0B6] transition-colors cursor-pointer"
          >
            <ChevronUp className="w-3.5 h-3.5" />
            <span>
              {hasPendingPersonalDecision
                ? 'Responder · decisão aguardando'
                : `Ver fala · ${currentUnit?.speakerLabel ?? 'Na mesa'}`}
            </span>
          </button>
          {resolvedBeatKind === 'reading_advance' && choices.length === 1 && (
            <button
              type="button"
              data-testid={`retracted-choice-${choices[0].id}`}
              onClick={() => {
                setInvestigationCollapsed(false);
                onAdvanceChoice(choices[0].id);
              }}
              className="inline-flex items-center gap-1 border-l border-[#B17D43]/25 pl-2.5 text-[#F1E2C5] hover:text-[#FAF0DC] transition-colors cursor-pointer"
            >
              <span>{choices[0].label}</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#D8B579]" />
            </button>
          )}
          {canToggleDetailFraming && detailTargets.length > 1 && onSelectDetailTarget ? (
            <div
              data-testid="investigation-focus-bar"
              className="flex flex-wrap items-center gap-1 border-l border-[#B17D43]/25 pl-2"
            >
              <button
                type="button"
                data-testid="detail-target-table"
                onClick={() => onChangeFraming('plano_encontro')}
                className={`px-1.5 py-0.5 text-[11px] rounded-sm transition-colors cursor-pointer ${
                  currentFraming !== 'plano_detalhe'
                    ? 'bg-[#B17D43]/25 text-[#F6E3BE] border border-[#D8B579]/45'
                    : 'text-[#B5A78F] hover:text-[#F0E2C8]'
                }`}
              >
                Mesa
              </button>
              {detailTargets.map((target) => {
                const active = currentFraming === 'plano_detalhe' && target.id === activeDetailTargetId;
                return (
                  <button
                    key={target.id}
                    type="button"
                    data-testid={`detail-target-${target.id}`}
                    onClick={() => onSelectDetailTarget(target.id)}
                    className={`px-1.5 py-0.5 text-[11px] rounded-sm transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#B17D43]/25 text-[#F6E3BE] border border-[#D8B579]/45'
                        : 'text-[#B5A78F] hover:text-[#F0E2C8]'
                    }`}
                  >
                    {target.label}
                  </button>
                );
              })}
            </div>
          ) : (
            canToggleDetailFraming && (
              <button
                type="button"
                data-testid="toggle-detail-framing-btn"
                onClick={() =>
                  onChangeFraming(currentFraming === 'plano_detalhe' ? 'plano_encontro' : 'plano_detalhe')
                }
                className="px-1.5 py-0.5 text-[#BEB098] hover:text-[#F0E2C8] hover:underline underline-offset-4 decoration-[#B17D43]/50 transition-colors cursor-pointer"
              >
                {currentFraming === 'plano_detalhe' ? 'Afastar' : 'Aproximar'}
              </button>
            )
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed bottom-2.5 left-1/2 -translate-x-1/2 z-30 w-[min(94vw,664px)] transition-opacity duration-200 ${
        isManipulatingObject ? 'opacity-35 pointer-events-none' : 'opacity-100'
      }`}
    >
      {renderHistoryDrawer()}

      <div
        data-testid={cardTestId}
        data-unit-index={safeUnitIndex}
        data-unit-count={units.length}
        data-unit-speaker={currentUnit?.speakerLabel ?? 'Na mesa'}
        data-beat-kind={resolvedBeatKind}
        onClick={(e) => {
          e.stopPropagation();
          if (!unitFullyRevealed || !isLastUnit || canOneClickContinueChoice) {
            handleAdvanceReading();
          }
        }}
        className="bg-[#111318]/90 backdrop-blur-[3px] border border-[#B17D43]/34 rounded-sm shadow-[0_18px_46px_rgba(0,0,0,0.88)] px-4 sm:px-5 py-2.5 transition-all duration-200"
      >
        {/* Top Row: Current Interlocutor + Unit Counter + Minimal Discreet Utility Toggle */}
        <div className="flex items-center justify-between gap-3 mb-1.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              data-testid="dialogue-speaker-label"
              className={`font-serif-editorial text-[11px] truncate ${speakerToneClass}`}
            >
              {currentUnit?.speakerLabel ?? 'Na mesa'}
            </span>
            {units.length > 1 && (
              <span
                data-testid="dialogue-unit-progress"
                className="text-[10px] tracking-[0.14em] text-[#9A8B76] tabular-nums"
              >
                {safeUnitIndex + 1}/{units.length}
              </span>
            )}
          </div>

          <div
            className="flex items-center gap-2 text-[11px] text-[#BEB098]"
            onClick={(e) => e.stopPropagation()}
          >
            {canToggleDetailFraming && (
              <button
                type="button"
                data-testid="toggle-detail-framing-btn"
                onClick={() =>
                  onChangeFraming(
                    currentFraming === 'plano_detalhe' ? 'plano_encontro' : 'plano_detalhe'
                  )
                }
                className={`px-1.5 py-0.5 transition-colors cursor-pointer ${
                  currentFraming === 'plano_detalhe'
                    ? 'text-[#D8B579] underline underline-offset-4 decoration-[#B17D43]/60'
                    : 'hover:text-[#F0E2C8] hover:underline underline-offset-4 decoration-[#B17D43]/50'
                }`}
              >
                {currentFraming === 'plano_detalhe' ? 'Afastar' : 'Aproximar'}
              </button>
            )}
            {canToggleOpticalAid002 && onToggleOpticalAid002 && (
              <button
                type="button"
                data-testid="toggle-optical-aid-002"
                onClick={onToggleOpticalAid002}
                className="px-1.5 py-0.5 hover:text-[#F0E2C8] hover:underline underline-offset-4 decoration-[#B17D43]/50 transition-colors cursor-pointer"
              >
                {showOpticalAid002 ? 'Ocultar detalhe' : 'Reflexo'}
              </button>
            )}
            <button
              type="button"
              data-testid="retract-dialogue-btn"
              onClick={() => {
                setAuxControlsOpen(false);
                setHistoryOpen(false);
                setInvestigationCollapsed(true);
              }}
              aria-label={
                isOpenInvestigationStep
                  ? 'Recolher fala para experimentar livremente a mesa'
                  : 'Recolher faixa de diálogo para observar a cena'
              }
              title={
                isOpenInvestigationStep
                  ? 'Recolher fala para investigar livremente'
                  : 'Recolher fala para observar a cena'
              }
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 transition-colors cursor-pointer ${
                isOpenInvestigationStep
                  ? 'text-[#D8B579] hover:text-[#F5E0B4] underline underline-offset-4 decoration-[#B17D43]/55'
                  : 'hover:text-[#F0E2C8] hover:underline underline-offset-4 decoration-[#B17D43]/50'
              }`}
            >
              <ChevronDown className="w-3 h-3 opacity-80" />
              <span className="hidden sm:inline">
                {isOpenInvestigationStep ? 'Investigar' : 'Recolher'}
              </span>
            </button>
            {conversationHistory.length > 1 && (
              <button
                type="button"
                data-testid="dialogue-history-btn"
                onClick={() => setHistoryOpen((v) => !v)}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 transition-colors cursor-pointer ${
                  historyOpen
                    ? 'text-[#D8B579]'
                    : 'hover:text-[#F0E2C8] hover:underline underline-offset-4 decoration-[#B17D43]/50'
                }`}
              >
                <History className="w-3 h-3 opacity-80" />
                Histórico
              </button>
            )}
            {progressiveHint && onStepHintLevel && (
              <button
                type="button"
                data-testid="progressive-hint-toggle-btn"
                onClick={onStepHintLevel}
                className={`px-1.5 py-0.5 transition-colors cursor-pointer ${
                  hintLevel > 0
                    ? 'text-[#D8B579] underline underline-offset-4 decoration-[#B17D43]/60'
                    : 'hover:text-[#F0E2C8] hover:underline underline-offset-4 decoration-[#B17D43]/50'
                }`}
              >
                {hintLevel === 0 ? 'Auxílio' : `Auxílio ${hintLevel}/3`}
              </button>
            )}
            {allowDwellingSilence && (
              <button
                type="button"
                data-testid="enter-silence-btn"
                onClick={onEnterSilence}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 hover:text-[#F0E2C8] hover:underline underline-offset-4 decoration-[#B17D43]/50 transition-colors cursor-pointer"
              >
                <Eye className="w-3 h-3 opacity-80" />
                Silêncio
              </button>
            )}
            <button
              type="button"
              data-testid="dialogue-more-actions-btn"
              onClick={() => setAuxControlsOpen((v) => !v)}
              aria-label="Mais opções discretas"
              title="Opções discretas"
              className={`inline-flex items-center justify-center w-6 h-6 rounded-sm transition-colors cursor-pointer ${
                auxControlsOpen
                  ? 'text-[#D8B579] bg-[#1E222B]'
                  : 'text-[#9F917D] hover:text-[#EAE0CC]'
              }`}
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Collapsible Discreet Auxiliary Controls (kept closed by default — zero permanent clutter!) */}
        {auxControlsOpen && (
          <div
            data-testid="dialogue-aux-drawer"
            onClick={(e) => e.stopPropagation()}
            className="mb-2 pb-2 border-b border-[#B17D43]/20 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[11px] text-[#C8B9A1]"
          >
            {contemplativeSupported && !contemplativeActive && onStartContemplative && (
              <button
                type="button"
                data-testid="start-unified-contemplative-btn"
                onClick={() => {
                  onStartContemplative();
                  setAuxControlsOpen(false);
                }}
                className="hover:text-[#D8B579] transition-colors cursor-pointer"
              >
                Acompanhar em observação
              </button>
            )}
            {canContemplateHall && (
              <button
                type="button"
                data-testid="contemplate-hall-btn"
                onClick={() => {
                  onChangeFraming('plano_amplo');
                  setAuxControlsOpen(false);
                }}
                className="hover:text-[#D8B579] transition-colors cursor-pointer"
              >
                Contemplar o salão
              </button>
            )}
            {canSipNow && onSipCup && (
              <button
                type="button"
                onClick={() => {
                  onSipCup();
                  setAuxControlsOpen(false);
                }}
                className="inline-flex items-center gap-1 hover:text-[#D8B579] transition-colors cursor-pointer"
              >
                <Coffee className="w-3 h-3" />
                Beber gole
              </button>
            )}
            {canAskForCoffee && onRefillCup && (
              <button
                type="button"
                data-testid="ask-coffee-late-btn"
                onClick={() => {
                  onRefillCup();
                  setAuxControlsOpen(false);
                }}
                className="inline-flex items-center gap-1 text-[#D8B579] hover:text-[#F4DEAF] transition-colors cursor-pointer"
              >
                <Coffee className="w-3 h-3" />
                {coffeeServed ? 'Pedir mais café' : 'Pedir café agora'}
              </button>
            )}
          </div>
        )}

        {/* Non-modal contextual focus switcher during active multi-focus investigation or detail framing */}
        {canToggleDetailFraming &&
          detailTargets.length > 1 &&
          onSelectDetailTarget &&
          (isOpenInvestigationStep || currentFraming === 'plano_detalhe') && (
            <div
              data-testid="investigation-focus-bar"
              onClick={(e) => e.stopPropagation()}
              className="mb-2 pb-1.5 border-b border-[#B17D43]/18 flex flex-wrap items-center gap-1.5 text-[11px]"
            >
              <span className="text-[10px] uppercase tracking-[0.16em] text-[#9E8F79] mr-1">
                Foco
              </span>
              <button
                type="button"
                data-testid="detail-target-table"
                onClick={() => onChangeFraming('plano_encontro')}
                className={`px-2 py-0.5 rounded-sm transition-colors cursor-pointer ${
                  currentFraming !== 'plano_detalhe'
                    ? 'bg-[#B17D43]/22 text-[#F5E1BA] border border-[#D8B579]/42'
                    : 'text-[#B5A78F] hover:text-[#F0E2C8]'
                }`}
              >
                Mesa
              </button>
              {detailTargets.map((target) => {
                const active = currentFraming === 'plano_detalhe' && target.id === activeDetailTargetId;
                return (
                  <button
                    key={target.id}
                    type="button"
                    data-testid={`detail-target-${target.id}`}
                    onClick={() => onSelectDetailTarget(target.id)}
                    className={`px-2 py-0.5 rounded-sm transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#B17D43]/22 text-[#F5E1BA] border border-[#D8B579]/42'
                        : 'text-[#B5A78F] hover:text-[#F0E2C8]'
                    }`}
                  >
                    {target.label}
                  </button>
                );
              })}
            </div>
          )}

        {/* Active Single Reading Unit Text Body */}
        <div
          data-testid="dialogue-reading-body"
          className={`min-h-[2.6rem] ${!unitFullyRevealed || !isLastUnit || canOneClickContinueChoice ? 'cursor-pointer' : ''}`}
        >
          <p className={`${textToneClass} whitespace-pre-line`}>{visibleSlice}</p>
        </div>

        {/* Quiet Sequential Continue Hint when more reading units follow (Revelar removed — Etapa 1.1) */}
        {!isLastUnit && (
          <div className="mt-2 flex items-center justify-end">
            <button
              type="button"
              data-testid="dialogue-next-unit-btn"
              onClick={(e) => {
                e.stopPropagation();
                handleAdvanceReading();
              }}
              className="inline-flex items-center gap-1 text-[11.5px] font-serif-editorial text-[#D8B579] hover:text-[#F4DFB4] transition-colors cursor-pointer"
            >
              Continuar
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Discreet Progressive Hint Band — strictly opt-in, closable at any level (1, 2, or 3) */}
        {progressiveHint && hintLevel >= 1 && (
          <div
            data-testid="progressive-hint-strip"
            data-hint-level={hintLevel}
            onClick={(e) => e.stopPropagation()}
            className="mt-2 pt-2 border-t border-[#B17D43]/18 flex flex-col gap-1.5"
          >
            {hintLevel === 1 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#CBB89D]">
                <span className="font-serif-editorial italic">
                  Sinal discreto na cena: {progressiveHint.level1FocusLabel}.
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  {onStepHintLevel && (
                    <button
                      type="button"
                      data-testid="progressive-hint-next-btn"
                      onClick={onStepHintLevel}
                      className="text-[#D8B579] hover:text-[#F2DCAD] underline-offset-4 hover:underline cursor-pointer"
                    >
                      Ver direção (2/3)
                    </button>
                  )}
                  {onCloseHint && (
                    <button
                      type="button"
                      data-testid="progressive-hint-close-btn"
                      onClick={onCloseHint}
                      className="text-[10.5px] text-[#A99A84] hover:text-[#E8DAC2] cursor-pointer"
                    >
                      Fechar
                    </button>
                  )}
                </div>
              </div>
            )}
            {hintLevel >= 2 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  data-testid="progressive-hint-cue"
                  className="font-serif-editorial italic text-[12px] text-[#DFCCA9] leading-snug"
                >
                  {progressiveHint.level2Cue}
                </p>
                {hintLevel === 2 && (
                  <div className="flex items-center gap-3 shrink-0">
                    {onStepHintLevel && (
                      <button
                        type="button"
                        data-testid="progressive-hint-next-btn"
                        onClick={onStepHintLevel}
                        className="text-[11px] text-[#D8B579] hover:text-[#F2DCAD] underline-offset-4 hover:underline cursor-pointer"
                      >
                        Gesto assistido (3/3)
                      </button>
                    )}
                    {onCloseHint && (
                      <button
                        type="button"
                        data-testid="progressive-hint-close-btn"
                        onClick={onCloseHint}
                        className="text-[10.5px] text-[#A99A84] hover:text-[#E8DAC2] cursor-pointer"
                      >
                        Fechar
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            {hintLevel === 3 && onTriggerAssistedHint && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  data-testid="progressive-hint-assist-btn"
                  onClick={() => onTriggerAssistedHint(progressiveHint.level3ActionId)}
                  className="px-2.5 py-1 text-[11.5px] text-[#F4E6CC] bg-[#201913] hover:bg-[#2E2218] border border-[#C69553]/42 rounded-sm transition-colors cursor-pointer"
                >
                  {progressiveHint.level3Label}
                </button>
                {(onCloseHint || onStepHintLevel) && (
                  <button
                    type="button"
                    data-testid="progressive-hint-close-btn"
                    onClick={onCloseHint ?? onStepHintLevel}
                    className="text-[10.5px] text-[#A99A84] hover:text-[#E8DAC2] cursor-pointer"
                  >
                    Fechar
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Meaningful Choices — shown cleanly once final unit is revealed and kept until answered */}
        {showChoicesNow && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-2.5 pt-2.5 border-t border-[#B17D43]/22 flex flex-col gap-1.5"
          >
            {choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                data-testid={`${choiceTestIdPrefix}${choice.id}`}
                data-choice-kind={choice.kind ?? 'action'}
                onClick={() => onAdvanceChoice(choice.id)}
                className="w-full text-left px-3.5 py-2 bg-[#181B22]/90 hover:bg-[#232732] border-l-2 border-[#B17D43]/55 hover:border-[#D8B579] rounded-r-sm text-[13.5px] sm:text-[14px] text-[#F1E6D2] hover:text-[#FAF2E4] transition-colors cursor-pointer"
              >
                {choice.label}
              </button>
            ))}
          </div>
        )}

        {/* Unified In-Scene Contemplative Accompaniment Bar */}
        {contemplativeSupported &&
          contemplativeActive &&
          onAdvanceContemplative &&
          (() => {
            const observantChoice = getObservantChoiceForUnifiedEncounter(world, episodeId as '001');
            const awaitingDecision = Boolean(observantChoice?.requiresPlayerDecision);
            return (
              <div
                data-testid="unified-contemplative-bar"
                data-awaiting-decision={awaitingDecision ? 'true' : 'false'}
                onClick={(e) => e.stopPropagation()}
                className="mt-2.5 pt-2 border-t border-[#B17D43]/28 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="text-[11px] font-serif-editorial italic text-[#D8B579]">
                  {awaitingDecision
                    ? observantChoice?.decisionPrompt ??
                      'Escolha acima como prefere seguir.'
                    : 'O Bode conduz os gestos no ritmo da mesa.'}
                </span>
                <div className="flex items-center gap-2">
                  {onCancelContemplative && (
                    <button
                      type="button"
                      data-testid="unified-contemplative-stop-btn"
                      onClick={onCancelContemplative}
                      className="px-2 py-1 text-[11.5px] text-[#B9A991] hover:text-[#F0E2C8] cursor-pointer"
                    >
                      Retomar controle
                    </button>
                  )}
                  {!awaitingDecision && (
                    <button
                      type="button"
                      data-testid="unified-contemplative-step-btn"
                      onClick={() => {
                        if (!allUnitsRevealed) {
                          setUnitIndex(Math.max(0, units.length - 1));
                          setRevealedChars((units[units.length - 1]?.text ?? '').length);
                          return;
                        }
                        onAdvanceContemplative();
                      }}
                      className="px-3 py-1 text-[11.5px] font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm cursor-pointer"
                    >
                      Seguir observando
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
      </div>
    </div>
  );
};
