import { useApp } from "../AppData";
import { Link } from "react-router-dom";

export default function Welcome() {
  const { actions } = useApp();
  return (
    <section className="hero">
      <h1>Remember what you learn, for good.</h1>
      <p className="lead">Make flashcards and review each one just before you would forget it. Cards you know well come back rarely, and the hard ones come back soon.</p>
      <div className="row center-row">
        <button className="btn primary big" onClick={actions.signIn}>Sign in with Google</button>
        <button className="btn big" onClick={actions.useGuest}>Try without an account</button>
      </div>
      <p className="muted small">Signing in syncs your cards across devices. Without an account they stay in this browser. <Link to="/guide">How it works</Link></p>
    </section>
  );
}
