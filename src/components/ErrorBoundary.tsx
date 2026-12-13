import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('Girlsplanning ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && parsed.error) {
          friendly = `Database operation (${parsed.operationType} on ${parsed.path || 'unknown'}): ${parsed.error}`;
        }
      } catch {
        // non-JSON message
      }

      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--gp-bg)] text-[var(--gp-text)]">
          <div className="max-w-md w-full rounded-2xl border border-[var(--gp-border)] bg-[var(--gp-surface)] p-8 text-center shadow-sm">
            <h1 className="text-2xl font-display font-semibold mb-2">Something went softly off track</h1>
            <p className="text-sm text-[var(--gp-muted)] mb-6 break-words">{friendly}</p>
            <button
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="px-5 py-2.5 rounded-xl text-sm font-medium text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--gp-accent)' }}
            >
              Reload Girlsplanning
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
