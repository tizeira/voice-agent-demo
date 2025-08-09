import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    // Update state so the next render will show the fallback UI
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    // Log error details
    console.error('Clara Error Boundary caught an error:', error, errorInfo);
    this.setState({
      error: error,
      errorInfo: errorInfo
    });
  }

  render() {
    if (this.state.hasError) {
      // Fallback UI
      return (
        <div className="fixed inset-0 bg-black flex items-center justify-center z-50">
          <div className="backdrop-blur-xl bg-red-500/10 border border-red-500/20 p-8 rounded-2xl shadow-2xl max-w-md mx-4">
            <div className="text-center">
              <div className="text-6xl mb-4">😵</div>
              <h1 className="text-white text-xl font-bold mb-4">
                Oops, Clara tuvo un problema
              </h1>
              <p className="text-white/80 text-sm mb-6">
                Algo salió mal con la aplicación. Intenta recargar la página.
              </p>
              <div className="flex gap-3 justify-center">
                <button
                  onClick={() => window.location.reload()}
                  className="backdrop-blur-xl bg-white/20 hover:bg-white/30 border border-white/30 text-white px-6 py-3 rounded-xl transition-all duration-200 hover:scale-105"
                >
                  🔄 Recargar página
                </button>
                {process.env.NODE_ENV === 'development' && (
                  <button
                    onClick={() => this.setState({ hasError: false })}
                    className="backdrop-blur-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 text-white px-6 py-3 rounded-xl transition-all duration-200 hover:scale-105"
                  >
                    🔧 Continuar
                  </button>
                )}
              </div>
              
              {/* Detalles del error solo en desarrollo */}
              {process.env.NODE_ENV === 'development' && this.state.error && (
                <details className="mt-4 text-left">
                  <summary className="text-white/60 text-sm cursor-pointer hover:text-white/80">
                    Ver detalles técnicos
                  </summary>
                  <div className="mt-2 p-3 bg-black/20 rounded border border-white/10">
                    <p className="text-red-300 text-xs font-mono mb-2">
                      {this.state.error.toString()}
                    </p>
                    <pre className="text-white/60 text-xs whitespace-pre-wrap overflow-auto max-h-32">
                      {this.state.errorInfo.componentStack}
                    </pre>
                  </div>
                </details>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;