/**
 * Centralized desktop/browser shell adapter for Café com o Bode (§1).
 * Keeps Electron / Tauri / NW.js communication in a single module and provides
 * honest, non-broken browser fallbacks without ever claiming native packaging is complete.
 */

export type DesktopHostKind = 'electron' | 'tauri' | 'nwjs' | 'custom_desktop' | 'browser';

interface DesktopBridgeWindow {
  electronAPI?: {
    quit?: () => void;
    closeApp?: () => void;
    setFullscreen?: (value: boolean) => Promise<void> | void;
  };
  cafeDesktop?: {
    quit?: () => void;
    setFullscreen?: (value: boolean) => Promise<void> | void;
  };
  __TAURI__?: {
    process?: { exit?: (code?: number) => void };
    core?: { invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown> };
  };
  nw?: {
    App?: { quit?: () => void };
  };
}

function resolveBridgeWindow(win?: unknown): DesktopBridgeWindow | undefined {
  return (win ?? (typeof window !== 'undefined' ? window : undefined)) as
    | DesktopBridgeWindow
    | undefined;
}

export function detectDesktopHost(win?: unknown): DesktopHostKind {
  const target = resolveBridgeWindow(win);
  if (!target) return 'browser';
  if (target.electronAPI?.quit || target.electronAPI?.closeApp) return 'electron';
  if (target.cafeDesktop?.quit) return 'custom_desktop';
  if (target.__TAURI__?.process?.exit) return 'tauri';
  if (target.nw?.App?.quit) return 'nwjs';
  return 'browser';
}

export function isDesktopShellAvailable(win?: unknown): boolean {
  return detectDesktopHost(win) !== 'browser';
}

export interface DesktopEnvironmentSummary {
  host: DesktopHostKind;
  nativeQuitSupported: boolean;
  label: string;
  exitExplanation: string;
}

export function getDesktopEnvironmentSummary(win?: unknown): DesktopEnvironmentSummary {
  const host = detectDesktopHost(win);
  if (host === 'browser') {
    return {
      host,
      nativeQuitSupported: false,
      label: 'Navegador web (prévia desktop)',
      exitExplanation:
        'No navegador, sair do jogo salva sua travessia quando solicitado e retorna ao menu principal com aviso seguro para fechar a aba.',
    };
  }
  return {
    host,
    nativeQuitSupported: true,
    label: `Janela desktop (${host})`,
    exitExplanation:
      'No aplicativo desktop, sair do jogo conserva sua travessia e encerra a janela com segurança.',
  };
}

/**
 * Attempts a clean native desktop exit when hosted inside Electron / Tauri / NW.js / custom bridge.
 * In standard browser contexts, returns `{ exitedHost: false, fallbackAction: 'return_to_farewell' }`
 * so the app saves when requested and returns to the main menu / calm farewell state.
 */
export function requestApplicationExit(win?: unknown): {
  exitedHost: boolean;
  host: DesktopHostKind;
  fallbackAction: 'return_to_farewell' | 'none';
} {
  const target = resolveBridgeWindow(win);
  const host = detectDesktopHost(target);
  try {
    if (target?.electronAPI?.quit) {
      target.electronAPI.quit();
      return { exitedHost: true, host: 'electron', fallbackAction: 'none' };
    }
    if (target?.electronAPI?.closeApp) {
      target.electronAPI.closeApp();
      return { exitedHost: true, host: 'electron', fallbackAction: 'none' };
    }
    if (target?.cafeDesktop?.quit) {
      target.cafeDesktop.quit();
      return { exitedHost: true, host: 'custom_desktop', fallbackAction: 'none' };
    }
    if (target?.__TAURI__?.process?.exit) {
      target.__TAURI__.process.exit(0);
      return { exitedHost: true, host: 'tauri', fallbackAction: 'none' };
    }
    if (target?.nw?.App?.quit) {
      target.nw.App.quit();
      return { exitedHost: true, host: 'nwjs', fallbackAction: 'none' };
    }
  } catch {
    // Fall through cleanly to browser fallback
  }
  return { exitedHost: false, host, fallbackAction: 'return_to_farewell' };
}

export function isFullscreenSupported(doc?: Document | null): boolean {
  const target = doc ?? (typeof document !== 'undefined' ? document : null);
  if (!target) return false;
  return Boolean(
    target.fullscreenEnabled &&
      typeof target.documentElement?.requestFullscreen === 'function'
  );
}

export function isFullscreenActive(doc?: Document | null): boolean {
  const target = doc ?? (typeof document !== 'undefined' ? document : null);
  if (!target) return false;
  return Boolean(target.fullscreenElement);
}

export async function setFullscreenState(
  wantFullscreen: boolean,
  doc?: Document | null,
  win?: unknown
): Promise<{ ok: boolean; active: boolean; message?: string }> {
  const bridge = resolveBridgeWindow(win);
  try {
    if (bridge?.electronAPI?.setFullscreen) {
      await bridge.electronAPI.setFullscreen(wantFullscreen);
      return { ok: true, active: wantFullscreen };
    }
    if (bridge?.cafeDesktop?.setFullscreen) {
      await bridge.cafeDesktop.setFullscreen(wantFullscreen);
      return { ok: true, active: wantFullscreen };
    }
  } catch {
    // Fall back to standard Fullscreen API
  }

  const target = doc ?? (typeof document !== 'undefined' ? document : null);
  if (!target) {
    return {
      ok: false,
      active: false,
      message: 'Modo tela cheia indisponível neste ambiente.',
    };
  }
  try {
    if (wantFullscreen) {
      if (!isFullscreenSupported(target)) {
        return {
          ok: false,
          active: false,
          message: 'O navegador ou janela atual não permite alternar para tela cheia.',
        };
      }
      if (!target.fullscreenElement) {
        await target.documentElement.requestFullscreen();
      }
      return { ok: true, active: Boolean(target.fullscreenElement) };
    } else {
      if (target.fullscreenElement && typeof target.exitFullscreen === 'function') {
        await target.exitFullscreen();
      }
      return { ok: true, active: false };
    }
  } catch {
    return {
      ok: false,
      active: Boolean(target.fullscreenElement),
      message:
        'A janela atual restringe a alternância automática para tela cheia. Você pode usar F11 no teclado.',
    };
  }
}
