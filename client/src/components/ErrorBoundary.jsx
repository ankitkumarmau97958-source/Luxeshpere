import { Component } from 'react';

// Shows a friendly message instead of a blank page if a page crashes or cannot be loaded.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Page error:', error, info?.componentStack);
  }

  componentDidUpdate(prev) {
    // Navigating elsewhere clears the error.
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="container" role="alert" style={{ padding: '80px 16px', textAlign: 'center' }}>
        <h1 style={{ fontSize: 26 }}>Something went wrong</h1>
        <p className="muted">This page could not be shown. A newer version of the shop may have been released.</p>
        <div className="row" style={{ justifyContent: 'center', gap: 12 }}>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Reload page</button>
          <a href="/" className="btn btn-outline">Go to home</a>
        </div>
      </div>
    );
  }
}
