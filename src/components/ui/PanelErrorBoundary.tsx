import React from "react";

interface PanelErrorBoundaryProps {
  panelName?: string;
  resetKey?: string;
  children: React.ReactNode;
}

interface PanelErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class PanelErrorBoundary extends React.Component<
  PanelErrorBoundaryProps,
  PanelErrorBoundaryState
> {
  constructor(props: PanelErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): PanelErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Errore imprevisto nel widget.",
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(
      `[PanelErrorBoundary] Errore in "${this.props.panelName ?? "pannello"}"`,
      error,
      info.componentStack
    );
  }

  componentDidUpdate(prevProps: PanelErrorBoundaryProps): void {
    if (
      this.state.hasError &&
      this.props.resetKey !== undefined &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ hasError: false, errorMessage: "" });
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="flex min-h-36 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-rose-500/25 bg-rose-500/8 px-4 py-5 text-center"
      >
        <div className="text-xs font-bold text-rose-700 dark:text-rose-300">
          Impossibile caricare questo pannello
        </div>
        <div className="max-w-md truncate text-[10.5px] opacity-70">
          {this.state.errorMessage}
        </div>
        <button
          type="button"
          onClick={this.handleRetry}
          className="mt-1 rounded-lg wdi-accent-solid px-3 py-1 text-[10.5px] font-bold transition cursor-pointer"
        >
          Riprova
        </button>
      </div>
    );
  }
}
