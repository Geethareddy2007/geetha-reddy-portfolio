import React from 'react';
import { isDynamicImportError } from '../../utils/lazyWithRetry';

interface ErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; onReset?: () => void },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, isChunkError: false };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      isChunkError: isDynamicImportError(error),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] w-full bg-[#F7EFE5] flex items-center justify-center p-6 text-center">
          <div className="max-w-md rounded-2xl bg-[#FFFDF9] border border-[#E8BFC5] p-6 shadow-sm space-y-3">
            <h2 className="text-xl font-bold text-[#49372D]">
              {this.state.isChunkError ? 'Connection hiccup' : 'Something went wrong'}
            </h2>
            <p className="text-sm text-[#795548]">
              {this.state.isChunkError
                ? 'This view did not finish loading. Reload to try again, or head back to the studio.'
                : 'We ran into an unexpected error while loading this view.'}
            </p>
            <div className="flex items-center justify-center gap-2.5 pt-1">
              {this.state.isChunkError && (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-4 py-2 rounded-xl bg-[#344E41] text-[#FFFDF9] text-xs font-semibold hover:bg-[#B76E79] transition-colors cursor-pointer"
                >
                  Reload View
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, isChunkError: false });
                  this.props.onReset?.();
                }}
                className={
                  this.state.isChunkError
                    ? 'px-4 py-2 rounded-xl border border-[#E8BFC5] bg-[#FFFDF9] text-[#49372D] text-xs font-semibold hover:bg-[#F7EFE5] transition-colors cursor-pointer'
                    : 'px-4 py-2 rounded-xl bg-[#344E41] text-[#FFFDF9] text-xs font-semibold hover:bg-[#B76E79] transition-colors cursor-pointer'
                }
              >
                Return to Studio
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
