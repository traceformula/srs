import { BrowserRouter as Router, Navigate, Route, Routes } from "react-router-dom";
import { AppProvider, useApp } from "./AppData";
import Shell from "./components/Shell";
import Welcome from "./pages/Welcome";
import Home from "./pages/Home";
import Deck from "./pages/Deck";
import Review from "./pages/Review";
import Guide from "./pages/Guide";

function Gate({ children }) {
  const { mode, loading, loadError, reload } = useApp();
  if (mode === "checking" || (loading && mode !== "signedOut")) return <div className="center muted" role="status">Loading your cards…</div>;
  if (mode === "signedOut") return <Welcome />;
  if (loadError) return <div className="center stack"><p>{loadError}</p><button className="btn primary" onClick={reload}>Try again</button></div>;
  return children;
}

export default function App() {
  return (
    <AppProvider>
      <Router basename="/srs">
        <Routes>
          <Route element={<Shell />}>
            <Route path="/" element={<Gate><Home /></Gate>} />
            <Route path="/decks" element={<Navigate to="/" replace />} />
            <Route path="/decks/:deckId" element={<Gate><Deck /></Gate>} />
            <Route path="/guide" element={<Guide />} />
          </Route>
          <Route path="/review/:deckId" element={<Gate><Review /></Gate>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AppProvider>
  );
}
