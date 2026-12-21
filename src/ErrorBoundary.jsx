import { Component } from "react";

/* Phase 28: an unexpected error shows a clear screen instead of a blank page. Nothing about the error is sent anywhere. */
export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="auth crash">
        <div className="auth-brand">
          <h1>Oups, quelque chose a planté</h1>
          <p>Ce n’est pas de ta faute. Recharge la page pour reprendre. Ce que tu avais publié reste enregistré.</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => window.location.reload()}>Recharger la page</button>
      </main>
    );
  }
}
