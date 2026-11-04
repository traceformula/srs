import { Link, Outlet } from "react-router-dom";
import { useApp } from "../AppData";
import Toast from "./Toast";

export default function Shell() {
  const { mode, user, actions } = useApp();
  return (
    <>
      <header className="top">
        <Link to="/" className="brand">Spaced Repetition</Link>
        <nav className="top-links">
          <Link to="/guide">Guide</Link>
          {mode === "cloud" && <button className="link" onClick={actions.signOut} title={user?.email || ""}>Sign out</button>}
          {mode === "local" && <button className="link" onClick={actions.signIn}>Sign in</button>}
          <a href="/">Home site</a>
        </nav>
      </header>
      <main className="page"><Outlet /></main>
      <Toast />
    </>
  );
}
