import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('HimVigil runtime error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="shader-fallback-light min-h-dvh flex items-center justify-center p-6">
          <div className="glass-box max-w-md w-full p-8 text-center space-y-4">
            <AlertTriangle className="w-10 h-10 mx-auto ink-primary" />
            <h2 className="font-display text-2xl font-medium ink-primary">Dashboard Error</h2>
            <p className="text-xs ink-muted font-mono">{this.state.error?.message || 'Unexpected error.'}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-accent inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" /> Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
