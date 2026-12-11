import React from 'react';
import {
  isDynamicImportError,
  resolveErrorBoundaryRecoveryAction,
  triggerGuardedAppReload,
} from '../utils/lazyWithRetry';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  error: Error | null;
  reloadCooldownActive: boolean;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { error: null, reloadCooldownActive: false };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error, reloadCooldownActive: false };
  }

  componentDidCatch(error: Error): void {
    console.error('[AppErrorBoundary]', error);
  }

  private handleRetry = (): void => {
    const action = resolveErrorBoundaryRecoveryAction(this.state.error);
    if (action === 'reload') {
      const reloaded = triggerGuardedAppReload(
        typeof window !== 'undefined' ? window.sessionStorage : null,
        () => window.location.reload()
      );
      if (!reloaded) {
        this.setState({ reloadCooldownActive: true });
      }
      return;
    }
    this.setState({ error: null, reloadCooldownActive: false });
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): React.ReactNode {
    const { error, reloadCooldownActive } = this.state;
    if (!error) {
      return this.props.children;
    }

    const isChunkIssue = isDynamicImportError(error);

    return (
      <main
        role="alert"
        className="flex min-h-screen w-screen flex-col items-center justify-center bg-[#121317] px-6 py-10 text-[#E6DDD0]"
      >
        <div className="w-full max-w-md border border-[#D8B579]/25 bg-[#18191F]/95 px-7 py-8 shadow-[0_24px_60px_rgba(0,0,0,0.72)]">
          <p className="text-xs uppercase tracking-[0.24em] text-[#D8B579]/80">
            Café com o Bode
          </p>
          <h1 className="mt-3 font-serif text-2xl font-normal text-[#F2EAE0]">
            {isChunkIssue
              ? 'A sala foi atualizada enquanto você entrava'
              : 'Algo interrompeu esta cena'}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#C8BEB0]">
            {isChunkIssue
              ? 'Um módulo da cafeteria não pôde ser carregado agora. Recarregar reabre a sala a partir do último estado salvo.'
              : 'Houve uma interrupção inesperada ao abrir esta parte da cafeteria. O último estado salvo permanece disponível.'}
          </p>
          {reloadCooldownActive && (
            <p className="mt-3 text-xs leading-relaxed text-[#D8B579]">
              A sala já foi recarregada há poucos instantes e o módulo ainda não respondeu. Aguarde alguns segundos antes de recarregar novamente.
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            {isChunkIssue ? (
              <button
                type="button"
                onClick={this.handleRetry}
                className="cursor-pointer border border-[#D8B579]/45 bg-[#2A241C] px-4 py-2 text-sm text-[#F2E6D5] transition-colors hover:border-[#D8B579] hover:bg-[#362E23]"
              >
                Recarregar a cafeteria
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={this.handleRetry}
                  className="cursor-pointer border border-[#D8B579]/45 bg-[#2A241C] px-4 py-2 text-sm text-[#F2E6D5] transition-colors hover:border-[#D8B579] hover:bg-[#362E23]"
                >
                  Tentar novamente
                </button>
                <button
                  type="button"
                  onClick={this.handleReload}
                  className="cursor-pointer border border-[#E6DDD0]/20 bg-transparent px-4 py-2 text-sm text-[#D7CEC2] transition-colors hover:border-[#E6DDD0]/45 hover:text-[#F2EAE0]"
                >
                  Recarregar a cafeteria
                </button>
              </>
            )}
          </div>
        </div>
      </main>
    );
  }
}
