import React, { useEffect, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  Sliders,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { cafeAudio } from '../game/audio';
import {
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_GLOBAL_SETTINGS,
  DEFAULT_PRESENTATION_SETTINGS,
  GlobalUserSettings,
  isFullscreenActive,
  isFullscreenSupported,
  setFullscreenState,
  TextSizePreset,
} from '../game/settings';
import { TextSpeedMode } from '../game/types';

export interface OptionsModalProps {
  settings: GlobalUserSettings;
  settingsError?: string | null;
  onUpdateSettings: (patch: Partial<GlobalUserSettings>) => void;
  onResetDefaults: (scope: 'audio' | 'presentation' | 'all') => void;
  onClose: () => void;
}

const TEXT_SIZE_OPTIONS: readonly { id: TextSizePreset; label: string }[] = [
  { id: 'small', label: 'Compacto' },
  { id: 'normal', label: 'Padrão' },
  { id: 'large', label: 'Ampliado' },
];

const TEXT_SPEED_OPTIONS: readonly { id: TextSpeedMode; label: string }[] = [
  { id: 'slow', label: 'Lenta' },
  { id: 'normal', label: 'Padrão' },
  { id: 'fast', label: 'Rápida' },
  { id: 'instant', label: 'Imediata' },
];

interface AudioRowConfig {
  key: 'master' | 'ambience' | 'music' | 'sfx' | 'voice' | 'textSfx';
  label: string;
  hint: string;
  volumeField: keyof GlobalUserSettings;
  enabledField?: keyof GlobalUserSettings;
  sliderTestId: string;
  toggleTestId: string;
}

const AUDIO_ROWS: readonly AudioRowConfig[] = [
  {
    key: 'master',
    label: 'Volume geral',
    hint: 'Escala global de todos os canais da cafeteria',
    volumeField: 'masterVolume',
    sliderTestId: 'options-volume-master',
    toggleTestId: 'options-toggle-master',
  },
  {
    key: 'ambience',
    label: 'Sons ambientais',
    hint: 'Chuva nas vidraças, vento e ressonância da madeira',
    volumeField: 'ambienceVolume',
    enabledField: 'ambienceEnabled',
    sliderTestId: 'volume-ambience-slider',
    toggleTestId: 'options-toggle-ambience',
  },
  {
    key: 'music',
    label: 'Música',
    hint: 'Piano com feltro, violoncelo e tema da Nigredo',
    volumeField: 'musicVolume',
    enabledField: 'musicEnabled',
    sliderTestId: 'volume-music-slider',
    toggleTestId: 'options-toggle-music',
  },
  {
    key: 'sfx',
    label: 'Efeitos sonoros',
    hint: 'Porcelana, bule de cobre, giz, porta e papel',
    volumeField: 'sfxVolume',
    enabledField: 'sfxEnabled',
    sliderTestId: 'volume-sfx-slider',
    toggleTestId: 'options-toggle-sfx',
  },
  {
    key: 'voice',
    label: 'Vozes e narração',
    hint: 'Narração opcional do prólogo e vozes das manifestações',
    volumeField: 'voiceVolume',
    enabledField: 'voiceEnabled',
    sliderTestId: 'volume-voice-slider',
    toggleTestId: 'options-toggle-voice',
  },
  {
    key: 'textSfx',
    label: 'Som das letras',
    hint: 'Sonoridade discreta durante o aparecimento do texto',
    volumeField: 'textSfxVolume',
    enabledField: 'textSfxEnabled',
    sliderTestId: 'volume-text-sfx-slider',
    toggleTestId: 'pause-text-sfx-mute-btn',
  },
];

export const OptionsModal: React.FC<OptionsModalProps> = ({
  settings,
  settingsError,
  onUpdateSettings,
  onResetDefaults,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'audio' | 'presentation'>('audio');
  const [fullscreenNow, setFullscreenNow] = useState<boolean>(() => isFullscreenActive());
  const [fullscreenNote, setFullscreenNote] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const fullscreenSupported = isFullscreenSupported();

  useEffect(() => {
    const syncFs = () => setFullscreenNow(isFullscreenActive());
    document.addEventListener('fullscreenchange', syncFs);
    return () => document.removeEventListener('fullscreenchange', syncFs);
  }, []);

  const flashNotice = (msg: string) => {
    setResetNotice(msg);
    window.setTimeout(() => setResetNotice(null), 2400);
  };

  const handleToggleFullscreen = async (wantFullscreen: boolean) => {
    cafeAudio.playUiTick();
    setFullscreenNote(null);
    const res = await setFullscreenState(wantFullscreen);
    setFullscreenNow(res.active);
    onUpdateSettings({ fullscreenPreferred: wantFullscreen });
    if (!res.ok && res.message) {
      setFullscreenNote(res.message);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Opções da Cafeteria"
      data-testid="options-modal"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0B0C10]/88"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          cafeAudio.playUiTick();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-[#15161B] border border-[#B17D43]/40 rounded-[3px] shadow-[0_30px_84px_rgba(0,0,0,0.95)] text-[#E6D7BE] overflow-hidden">
        {/* Header */}
        <header className="shrink-0 flex items-center justify-between gap-4 px-6 py-3.5 border-b border-[#B17D43]/24 bg-[#111217]">
          <div>
            <p className="text-[10.5px] tracking-[0.2em] uppercase text-[#B9A487]">
              Preferências da Cafeteria
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2E5CE] leading-tight">
              Opções
            </h2>
          </div>

          <button
            type="button"
            data-testid="options-close-btn"
            onClick={() => {
              cafeAudio.playUiTick();
              onClose();
            }}
            aria-label="Fechar opções"
            className="w-9 h-9 flex items-center justify-center text-[#C4B49B] hover:text-[#FAF0DE] hover:bg-[#22242C] rounded-sm transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Classical Two-Tab Bar */}
        <div
          role="tablist"
          aria-label="Categorias de configurações"
          className="shrink-0 flex items-center gap-1 px-6 pt-3 border-b border-[#B17D43]/20 bg-[#131419]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'audio'}
            data-testid="options-tab-audio"
            onClick={() => {
              cafeAudio.playUiTick();
              setActiveTab('audio');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-display tracking-wide border-b-2 transition-colors cursor-pointer ${
              activeTab === 'audio'
                ? 'border-[#D8B579] text-[#F5E8D0] font-semibold'
                : 'border-transparent text-[#A99B88] hover:text-[#E0CCAC]'
            }`}
          >
            <Volume2 className="w-4 h-4 text-[#D8B579]" aria-hidden="true" />
            Áudio
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'presentation'}
            data-testid="options-tab-presentation"
            onClick={() => {
              cafeAudio.playUiTick();
              setActiveTab('presentation');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-display tracking-wide border-b-2 transition-colors cursor-pointer ${
              activeTab === 'presentation'
                ? 'border-[#D8B579] text-[#F5E8D0] font-semibold'
                : 'border-transparent text-[#A99B88] hover:text-[#E0CCAC]'
            }`}
          >
            <Sliders className="w-4 h-4 text-[#D8B579]" aria-hidden="true" />
            Apresentação e Leitura
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto nigredo-scroll px-6 py-3.5 space-y-3.5">
          {settingsError && (
            <div
              role="alert"
              data-testid="options-storage-error"
              className="px-4 py-2 bg-[#2A171B] border border-[#B15B5B]/55 text-xs text-[#F2D2D2] rounded-sm"
            >
              {settingsError}
            </div>
          )}

          {resetNotice && (
            <div
              role="status"
              data-testid="options-status-notice"
              className="px-4 py-2 bg-[#1F1C16] border border-[#B17D43]/45 text-xs text-[#EBD7B5] rounded-sm"
            >
              {resetNotice}
            </div>
          )}

          {activeTab === 'audio' ? (
            <div data-testid="options-panel-audio" className="space-y-2.5">
              {/* Global Mute Banner */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#1A1C22] border border-[#B17D43]/26 rounded-sm">
                <div>
                  <p className="text-sm font-medium text-[#F0E3CC]">Silêncio total</p>
                  <p className="text-xs text-[#A99B88]">
                    Silencia ou reativa todos os sons da cafeteria imediatamente.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="pause-mute-btn"
                  aria-pressed={settings.muted}
                  onClick={() => {
                    onUpdateSettings({ muted: !settings.muted });
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-sm border transition-colors cursor-pointer whitespace-nowrap ${
                    settings.muted
                      ? 'bg-[#D8B579] text-[#15171C] border-[#E7C992]'
                      : 'bg-[#22252E] hover:bg-[#2C303B] text-[#E6D6BC] border-[#B17D43]/35'
                  }`}
                >
                  {settings.muted ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                      Reativar todos os sons
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-[#D8B579]" aria-hidden="true" />
                      Silenciar todos os sons
                    </>
                  )}
                </button>
              </div>

              {/* Six Independent Audio Channels */}
              <div className="space-y-2">
                {AUDIO_ROWS.map((row) => {
                  const isMaster = row.key === 'master';
                  const vol = Number(settings[row.volumeField] ?? 0);
                  const enabled = isMaster
                    ? !settings.muted
                    : Boolean(row.enabledField ? settings[row.enabledField] : true);
                  const effectiveMuted = settings.muted || !enabled;

                  return (
                    <div
                      key={row.key}
                      className={`px-3.5 py-2 rounded-sm border transition-colors ${
                        isMaster
                          ? 'bg-[#1D1B18] border-[#B17D43]/36'
                          : 'bg-[#191B21] border-[#B17D43]/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <label
                            htmlFor={`slider-${row.key}`}
                            className="block text-sm text-[#EFE3CE]"
                          >
                            {row.label}
                          </label>
                          <p className="text-[11.5px] text-[#9E917E]">{row.hint}</p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs text-[#C7B69B] tabular-nums w-9 text-right">
                            {effectiveMuted ? '0%' : `${Math.round(vol * 100)}%`}
                          </span>
                          <button
                            type="button"
                            data-testid={row.toggleTestId}
                            aria-pressed={enabled}
                            onClick={() => {
                              if (isMaster) {
                                onUpdateSettings({ muted: !settings.muted });
                              } else if (row.enabledField) {
                                cafeAudio.playUiTick();
                                onUpdateSettings({
                                  [row.enabledField]: !enabled,
                                } as Partial<GlobalUserSettings>);
                              }
                            }}
                            className={`px-2.5 py-1 text-[11px] rounded-sm border transition-colors cursor-pointer min-w-[74px] ${
                              enabled && !settings.muted
                                ? 'bg-[#252831] text-[#E7C992] border-[#B17D43]/40 hover:bg-[#2E323E]'
                                : 'bg-[#18191E] text-[#8F8372] border-[#B17D43]/18 hover:text-[#D8C9B2]'
                            }`}
                          >
                            {enabled && !settings.muted ? 'Ativo' : 'Desativado'}
                          </button>
                        </div>
                      </div>

                      <input
                        id={`slider-${row.key}`}
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(vol * 100)}
                        disabled={!isMaster && (!enabled || settings.muted)}
                        onChange={(e) => {
                          const nextVal = Number(e.target.value) / 100;
                          onUpdateSettings({
                            [row.volumeField]: nextVal,
                          } as Partial<GlobalUserSettings>);
                        }}
                        aria-label={`Volume de ${row.label}`}
                        data-testid={row.sliderTestId}
                        className="mt-1.5 w-full accent-[#D8B579] cursor-pointer disabled:opacity-35"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 flex items-center justify-between gap-3 text-xs text-[#A29480]">
                <span>As alterações de áudio têm efeito imediato e são conservadas entre sessões.</span>
                <button
                  type="button"
                  data-testid="options-reset-audio-btn"
                  onClick={() => {
                    cafeAudio.playUiTick();
                    onResetDefaults('audio');
                    flashNotice('Preferências de áudio restauradas para o equilíbrio original.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#D8B579] hover:text-[#F4DFB4] bg-[#1D1F26] hover:bg-[#262933] border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Restaurar áudio
                </button>
              </div>
            </div>
          ) : (
            <div data-testid="options-panel-presentation" className="space-y-2.5">
              {/* Fullscreen / Windowed */}
              <div className="px-4 py-2.5 bg-[#191B21] border border-[#B17D43]/22 rounded-sm space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm text-[#EFE3CE]">Modo de exibição</p>
                    <p className="text-[11.5px] text-[#9E917E]">
                      Alterna entre tela cheia e modo janela mantendo as proporções da cena.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5" role="group" aria-label="Modo de exibição">
                    <button
                      type="button"
                      data-testid="options-display-windowed"
                      aria-pressed={!fullscreenNow}
                      onClick={() => handleToggleFullscreen(false)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-sm border transition-colors cursor-pointer ${
                        !fullscreenNow
                          ? 'bg-[#D8B579] text-[#15171C] border-[#E7C992] font-medium'
                          : 'bg-[#22252E] hover:bg-[#2C303B] text-[#E0CCAC] border-[#B17D43]/25'
                      }`}
                    >
                      <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Modo janela
                    </button>
                    <button
                      type="button"
                      data-testid="options-display-fullscreen"
                      aria-pressed={fullscreenNow}
                      onClick={() => handleToggleFullscreen(true)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-sm border transition-colors cursor-pointer ${
                        fullscreenNow
                          ? 'bg-[#D8B579] text-[#15171C] border-[#E7C992] font-medium'
                          : 'bg-[#22252E] hover:bg-[#2C303B] text-[#E0CCAC] border-[#B17D43]/25'
                      }`}
                    >
                      <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Tela cheia
                    </button>
                  </div>
                </div>
                {(!fullscreenSupported || fullscreenNote) && (
                  <p className="text-[11.5px] italic text-[#C9B390]">
                    {fullscreenNote ??
                      'O ambiente atual limita a tela cheia automática; você pode alternar com F11 quando disponível.'}
                  </p>
                )}
              </div>

              {/* Text Size */}
              <div className="px-4 py-2.5 bg-[#191B21] border border-[#B17D43]/22 rounded-sm space-y-1.5">
                <div>
                  <p className="text-sm text-[#EFE3CE]">Tamanho do texto</p>
                  <p className="text-[11.5px] text-[#9E917E]">
                    Ajusta a escala de leitura dos diálogos, caderno e menus.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2" role="group" aria-label="Tamanho do texto">
                  {TEXT_SIZE_OPTIONS.map((opt) => {
                    const selected = settings.textSize === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`options-text-size-${opt.id}`}
                        aria-pressed={selected}
                        onClick={() => {
                          cafeAudio.playUiTick();
                          onUpdateSettings({ textSize: opt.id });
                        }}
                        className={`py-1.5 text-xs rounded-sm border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#D8B579] text-[#15171C] border-[#E7C992] font-medium'
                            : 'bg-[#22252E] hover:bg-[#2C303B] text-[#E0CCAC] border-[#B17D43]/22'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dialogue Speed */}
              <div className="px-4 py-2.5 bg-[#191B21] border border-[#B17D43]/22 rounded-sm space-y-1.5">
                <div>
                  <p className="text-sm text-[#EFE3CE]">Velocidade dos diálogos</p>
                  <p className="text-[11.5px] text-[#9E917E]">
                    Cadência com que cada fala se revela sobre a mesa.
                  </p>
                </div>
                <div className="grid grid-cols-4 gap-2" role="group" aria-label="Velocidade dos diálogos">
                  {TEXT_SPEED_OPTIONS.map((opt) => {
                    const selected = settings.textSpeed === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`text-speed-${opt.id}`}
                        aria-pressed={selected}
                        onClick={() => {
                          cafeAudio.playUiTick();
                          onUpdateSettings({ textSpeed: opt.id });
                        }}
                        className={`py-2 text-xs rounded-sm border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#D8B579] text-[#15171C] border-[#E7C992] font-medium'
                            : 'bg-[#22252E] hover:bg-[#2C303B] text-[#E0CCAC] border-[#B17D43]/22'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Toggles: Progressive text animation, Auto-Advance, Subtitles, Reduced Motion */}
              <div className="space-y-2">
                <button
                  type="button"
                  data-testid="pause-text-animation-btn"
                  aria-pressed={settings.textAnimationEnabled}
                  onClick={() => {
                    cafeAudio.playUiTick();
                    const nextAnim = !settings.textAnimationEnabled;
                    onUpdateSettings({
                      textAnimationEnabled: nextAnim,
                      textSpeed: nextAnim && settings.textSpeed === 'instant' ? 'normal' : nextAnim ? settings.textSpeed : 'instant',
                    });
                  }}
                  className="w-full flex items-center justify-between gap-4 px-4 py-2.5 text-left bg-[#191B21] hover:bg-[#21242D] border border-[#B17D43]/22 rounded-sm transition-colors cursor-pointer"
                >
                  <div>
                    <span className="block text-sm text-[#EFE3CE]">
                      Digitação progressiva (opcional)
                    </span>
                    <span className="block text-[11.5px] text-[#9E917E]">
                      Por padrão o texto surge integral de imediato; ative para revelar letra a letra.
                    </span>
                  </div>
                  <span className="text-xs font-medium text-[#D8B579] shrink-0">
                    {settings.textAnimationEnabled ? 'Progressivo' : 'Integral'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="options-auto-advance-btn"
                  aria-pressed={settings.autoAdvanceDialogue}
                  onClick={() => {
                    cafeAudio.playUiTick();
                    onUpdateSettings({ autoAdvanceDialogue: !settings.autoAdvanceDialogue });
                  }}
                  className="w-full flex items-center justify-between gap-4 px-4 py-2.5 text-left bg-[#191B21] hover:bg-[#21242D] border border-[#B17D43]/22 rounded-sm transition-colors cursor-pointer"
                >
                  <div>
                    <span className="block text-sm text-[#EFE3CE]">
                      Avanço automático da leitura
                    </span>
                    <span className="block text-[11.5px] text-[#9E917E]">
                      Avança trechos de leitura conforme o tamanho do texto; pausa em menus, gestos e decisões pessoais.
                    </span>
                  </div>
                  <span className="text-xs font-medium text-[#D8B579] shrink-0">
                    {settings.autoAdvanceDialogue ? 'Ativo' : 'Manual'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="options-subtitles-btn"
                  aria-pressed={settings.subtitlesEnabled}
                  onClick={() => {
                    cafeAudio.playUiTick();
                    onUpdateSettings({ subtitlesEnabled: !settings.subtitlesEnabled });
                  }}
                  className="w-full flex items-center justify-between gap-4 px-4 py-2.5 text-left bg-[#191B21] hover:bg-[#21242D] border border-[#B17D43]/22 rounded-sm transition-colors cursor-pointer"
                >
                  <div>
                    <span className="block text-sm text-[#EFE3CE]">
                      Legendas de vozes e manifestações
                    </span>
                    <span className="block text-[11.5px] text-[#9E917E]">
                      Exibe transcrições discretas para falas fora de cena e sussurros materiais.
                    </span>
                  </div>
                  <span className="text-xs font-medium text-[#D8B579] shrink-0">
                    {settings.subtitlesEnabled ? 'Ativas' : 'Ocultas'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="pause-reduced-motion-btn"
                  aria-pressed={settings.reducedMotion}
                  onClick={() => {
                    cafeAudio.playUiTick();
                    onUpdateSettings({ reducedMotion: !settings.reducedMotion });
                  }}
                  className="w-full flex items-center justify-between gap-4 px-4 py-2.5 text-left bg-[#191B21] hover:bg-[#21242D] border border-[#B17D43]/22 rounded-sm transition-colors cursor-pointer"
                >
                  <div>
                    <span className="block text-sm text-[#EFE3CE]">
                      Redução de movimentos e efeitos visuais
                    </span>
                    <span className="block text-[11.5px] text-[#9E917E]">
                      Atenua paralaxe, chuva em movimento e oscilações luminosas.
                    </span>
                  </div>
                  <span className="text-xs font-medium text-[#D8B579] shrink-0">
                    {settings.reducedMotion ? 'Reduzido' : 'Suave'}
                  </span>
                </button>
              </div>

              <div className="pt-2 flex items-center justify-between gap-3 text-xs text-[#A29480]">
                <span>Preferências conservadas independentemente da partida carregada.</span>
                <button
                  type="button"
                  data-testid="options-reset-presentation-btn"
                  onClick={() => {
                    cafeAudio.playUiTick();
                    onResetDefaults('presentation');
                    flashNotice('Preferências de apresentação restauradas para o padrão original.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#D8B579] hover:text-[#F4DFB4] bg-[#1D1F26] hover:bg-[#262933] border border-[#B17D43]/30 rounded-sm transition-colors cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Restaurar apresentação
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-t border-[#B17D43]/22 bg-[#111217]">
          <button
            type="button"
            data-testid="options-reset-all-btn"
            onClick={() => {
              cafeAudio.playUiTick();
              onResetDefaults('all');
              flashNotice('Todas as configurações originais foram restauradas.');
            }}
            className="inline-flex items-center gap-1.5 text-xs text-[#A99B88] hover:text-[#E6D6BC] transition-colors cursor-pointer"
            title={`Restaura todos os padrões (Volume geral ${Math.round(DEFAULT_AUDIO_SETTINGS.masterVolume * 100)}%, texto ${DEFAULT_PRESENTATION_SETTINGS.textSize})`}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Restaurar configurações originais
          </button>

          <button
            type="button"
            data-testid="options-done-btn"
            onClick={() => {
              cafeAudio.playUiTick();
              onClose();
            }}
            className="px-5 py-2 text-xs sm:text-sm font-medium text-[#15171C] bg-[#D8B579] hover:bg-[#E7C992] rounded-sm transition-colors cursor-pointer"
          >
            Concluir
          </button>
        </footer>
      </div>
    </div>
  );
};

export { DEFAULT_GLOBAL_SETTINGS };
