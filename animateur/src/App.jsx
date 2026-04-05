import { useState, useEffect, useRef, useCallback } from "react";

// ── CONFIG ─────────────────────────────────────────────────────────────────
const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8080";

const RUBRIQUES = [
  { id: 1, nom: "ÉCLAIRE",             points: 10, temps: 5,  couleur: "#F59E0B", icon: "⚡" },
  { id: 2, nom: "PERSONNAGE",          points: 10, temps: 5,  couleur: "#60A5FA", icon: "👤" },
  { id: 3, nom: "ÉCHO DES ÉCRITURES", points: 20, temps: 5,  couleur: "#A78BFA", icon: "📖" },
  { id: 4, nom: "CHRONO BIBLIQUE",    points: 20, temps: 10, couleur: "#34D399", icon: "⏳" },
  { id: 5, nom: "TIRE L'ÉPÉE",        points: 20, temps: 10, couleur: "#F87171", icon: "⚔️" },
  { id: 6, nom: "DÉCOUVERTE",         points: 40, temps: 5,  couleur: "#FBBF24", icon: "🔍" },
  { id: 7, nom: "DUELS",              points: 10, temps: 5,  couleur: "#FB7185", icon: "🥊" },
];
const DECOUVERTE_PTS = [40, 30, 20, 10];

// ── HOOK WS ────────────────────────────────────────────────────────────────
function useWS(url) {
  const ws = useRef(null);
  const [connected, setConnected] = useState(false);
  const [state, setState] = useState(null);

  useEffect(() => {
    function connect() {
      const socket = new WebSocket(url);
      ws.current = socket;
      socket.onopen = () => setConnected(true);
      socket.onclose = () => { setConnected(false); setTimeout(connect, 2000); };
      socket.onerror = () => socket.close();
      socket.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === "STATE") setState(msg.payload);
      };
    }
    connect();
    return () => ws.current?.close();
  }, [url]);

  const send = useCallback((type, payload = {}) => {
    if (ws.current?.readyState === 1) ws.current.send(JSON.stringify({ type, payload }));
  }, []);

  return { connected, state, send };
}

// ── PAGES ──────────────────────────────────────────────────────────────────
const PAGES = ["CONFIG", "JEU", "DUELS"];

export default function App() {
  const { connected, state, send } = useWS(WS_URL);
  const [page, setPage] = useState("CONFIG");
  const [duelsLocal, setDuelsLocal] = useState({ 1: 0, 2: 0 });

  // Config locale
  const [config, setConfig] = useState({
    equipe1: { nom: "" },
    equipe2: { nom: "" },
    joueurs: [],
  });
  const [newJoueur, setNewJoueur] = useState({ code: "", nom: "", equipe: 1 });

  if (!state) return <Splash connected={connected} />;

  const { equipe1, equipe2, rubriqueCourante: r, decouvIndice, mainEquipe } = state;
  const ptsCourants = r?.id === 6 ? DECOUVERTE_PTS[decouvIndice] : r?.points;

  // Fonctions d'envoi
  const addPoints = (equipe, pts, joueurCode = null) => {
    send("ADD_POINTS", { equipe, points: pts, joueurCode });
  };
  const lancerTimer = () => send("TIMER_START");
  const stopTimer = () => send("TIMER_STOP");
  const passerMain = (eq) => send("SET_MAIN", { equipe: eq });
  const setRubrique = (rb) => send("SET_RUBRIQUE", { rubrique: rb });
  const nextIndice = () => send("NEXT_INDICE");
  const resetIndice = () => send("RESET_INDICE");
  const finMatch = () => { if (confirm("Terminer le match ?")) send("FIN_MATCH"); };
  const reset = () => { if (confirm("Remettre à zéro ?")) { send("RESET"); setDuelsLocal({ 1: 0, 2: 0 }); } };

  const validerConfig = () => {
    send("SET_EQUIPES", {
      equipe1: { nom: config.equipe1.nom || "Équipe A" },
      equipe2: { nom: config.equipe2.nom || "Équipe B" },
      joueurs: config.joueurs,
    });
    setPage("JEU");
  };

  const addJoueur = () => {
    if (!newJoueur.code || !newJoueur.nom) return;
    setConfig(c => ({ ...c, joueurs: [...c.joueurs, { ...newJoueur }] }));
    setNewJoueur({ code: "", nom: "", equipe: 1 });
  };

  const duelGagne = (equipe) => {
    const nv = { ...duelsLocal, [equipe]: duelsLocal[equipe] + 1 };
    setDuelsLocal(nv);
    addPoints(equipe, 10);
    if (nv[equipe] >= 3) {
      addPoints(equipe, 10);
      send("FLASH", { message: `${equipe === 1 ? equipe1.nom : equipe2.nom} remporte les 3 duels ! +10 BONUS` });
    }
  };

  // ── STYLES de base ──────────────────────────────────────────────────────
  const s = {
    page: { minHeight: "100dvh", background: "#0c0c14", color: "#fff", fontFamily: "'DM Sans', sans-serif", paddingBottom: "80px" },
    header: { padding: "14px 16px 10px", borderBottom: "1px solid #ffffff0f", display: "flex", justifyContent: "space-between", alignItems: "center" },
    dot: { width: 8, height: 8, borderRadius: "50%", background: connected ? "#34D399" : "#F87171" },
    card: { background: "#ffffff08", border: "1px solid #ffffff0d", borderRadius: 14, padding: "14px" },
    label: { fontSize: "0.6rem", letterSpacing: "0.25em", color: "#ffffff44", marginBottom: 6, textTransform: "uppercase" },
    input: { width: "100%", background: "#ffffff0d", border: "1px solid #ffffff11", borderRadius: 8, padding: "10px 12px", color: "#fff", fontSize: "0.9rem", fontFamily: "inherit", outline: "none" },
    btnPrimary: (c) => ({ background: `${c}22`, border: `1px solid ${c}66`, color: c, borderRadius: 10, padding: "12px", fontSize: "0.8rem", fontWeight: 700, cursor: "pointer", fontFamily: "inherit", letterSpacing: "0.05em" }),
    btnGhost: { background: "#ffffff08", border: "1px solid #ffffff11", color: "#ffffff66", borderRadius: 8, padding: "10px", fontSize: "0.75rem", cursor: "pointer", fontFamily: "inherit" },
    score: { fontSize: "3.2rem", fontWeight: 800, lineHeight: 1 },
    nav: { position: "fixed", bottom: 0, left: 0, right: 0, background: "#0c0c14", borderTop: "1px solid #ffffff0f", display: "flex", zIndex: 100 },
  };

  return (
    <div style={s.page}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        button:active { opacity: 0.75; transform: scale(0.97); }
        input::placeholder { color: #ffffff33; }
        select { appearance: none; }
      `}</style>

      {/* Header */}
      <div style={s.header}>
        <div style={{ fontSize: "0.7rem", letterSpacing: "0.2em", color: "#F59E0B", fontWeight: 700 }}>
          GÉNÉRATION BERÉE
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div style={s.dot} />
          <span style={{ fontSize: "0.65rem", color: "#ffffff33" }}>{connected ? "Connecté" : "Reconnexion..."}</span>
        </div>
      </div>

      {/* Pages */}
      <div style={{ padding: "14px 14px 0" }}>
        {page === "CONFIG" && (
          <PageConfig
            config={config} setConfig={setConfig}
            newJoueur={newJoueur} setNewJoueur={setNewJoueur}
            addJoueur={addJoueur} validerConfig={validerConfig}
            s={s}
          />
        )}
        {page === "JEU" && (
          <PageJeu
            equipe1={equipe1} equipe2={equipe2}
            r={r} ptsCourants={ptsCourants}
            mainEquipe={mainEquipe} decouvIndice={decouvIndice}
            joueurs={state.joueurs}
            addPoints={addPoints} removePoints={(eq, pts) => send("REMOVE_POINTS", { equipe: eq, points: pts })}
            setRubrique={setRubrique}
            lancerTimer={lancerTimer} stopTimer={stopTimer}
            passerMain={passerMain}
            nextIndice={nextIndice} resetIndice={resetIndice}
            finMatch={finMatch} reset={reset}
            s={s} send={send}
          />
        )}
        {page === "DUELS" && (
          <PageDuels
            equipe1={equipe1} equipe2={equipe2}
            duelsLocal={duelsLocal}
            joueurs={state.joueurs}
            duelGagne={duelGagne}
            resetDuels={() => setDuelsLocal({ 1: 0, 2: 0 })}
            s={s}
          />
        )}
      </div>

      {/* Nav */}
      <div style={s.nav}>
        {[
          { id: "CONFIG", label: "Config", icon: "⚙️" },
          { id: "JEU",    label: "Jeu",    icon: "🎮" },
          { id: "DUELS",  label: "Duels",  icon: "🥊" },
        ].map(n => (
          <button key={n.id} onClick={() => setPage(n.id)} style={{
            flex: 1, padding: "12px 0 10px", background: "transparent", border: "none",
            color: page === n.id ? "#F59E0B" : "#ffffff33", cursor: "pointer", fontFamily: "inherit",
            borderTop: page === n.id ? "2px solid #F59E0B" : "2px solid transparent",
          }}>
            <div style={{ fontSize: "1.2rem" }}>{n.icon}</div>
            <div style={{ fontSize: "0.6rem", letterSpacing: "0.1em", marginTop: 2 }}>{n.label}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── SPLASH ─────────────────────────────────────────────────────────────────
function Splash({ connected }) {
  return (
    <div style={{ minHeight: "100dvh", background: "#0c0c14", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#fff", gap: 16, fontFamily: "'DM Sans', sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@700;800&display=swap');`}</style>
      <div style={{ fontSize: "2rem" }}>✝</div>
      <div style={{ fontSize: "0.7rem", letterSpacing: "0.3em", color: "#F59E0B" }}>GÉNÉRATION BERÉE</div>
      <div style={{ fontSize: "0.75rem", color: connected ? "#34D399" : "#ffffff44" }}>
        {connected ? "Connexion..." : "Connexion au serveur..."}
      </div>
    </div>
  );
}

// ── PAGE CONFIG ─────────────────────────────────────────────────────────────
function PageConfig({ config, setConfig, newJoueur, setNewJoueur, addJoueur, validerConfig, s }) {
  const setEq = (n, field, val) => setConfig(c => ({ ...c, [`equipe${n}`]: { ...c[`equipe${n}`], [field]: val } }));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ fontSize: "0.65rem", letterSpacing: "0.25em", color: "#F59E0B", marginBottom: 2 }}>NOUVEAU MATCH</div>

      {/* Noms équipes */}
      <div style={s.card}>
        <div style={s.label}>Équipes</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input style={{ ...s.input, borderColor: "#F59E0B33" }} placeholder="Nom équipe 1"
            value={config.equipe1.nom} onChange={e => setEq(1, "nom", e.target.value)} />
          <input style={{ ...s.input, borderColor: "#60A5FA33" }} placeholder="Nom équipe 2"
            value={config.equipe2.nom} onChange={e => setEq(2, "nom", e.target.value)} />
        </div>
      </div>

      {/* Joueurs */}
      <div style={s.card}>
        <div style={s.label}>Joueurs ({config.joueurs.length})</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.5fr 1fr", gap: 6, marginBottom: 8 }}>
          <input style={s.input} placeholder="Code (A01)" value={newJoueur.code}
            onChange={e => setNewJoueur(j => ({ ...j, code: e.target.value.toUpperCase() }))} />
          <input style={s.input} placeholder="Prénom" value={newJoueur.nom}
            onChange={e => setNewJoueur(j => ({ ...j, nom: e.target.value }))} />
          <select style={s.input} value={newJoueur.equipe}
            onChange={e => setNewJoueur(j => ({ ...j, equipe: Number(e.target.value) }))}>
            <option value={1}>Éq.1</option>
            <option value={2}>Éq.2</option>
          </select>
        </div>
        <button onClick={addJoueur} style={{ ...s.btnPrimary("#34D399"), width: "100%", padding: "9px" }}>
          + Ajouter joueur
        </button>

        {config.joueurs.length > 0 && (
          <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 5 }}>
            {config.joueurs.map((j, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 8px", background: "#ffffff06", borderRadius: 7 }}>
                <span style={{ fontSize: "0.75rem" }}>
                  <span style={{ color: j.equipe === 1 ? "#F59E0B" : "#60A5FA", fontWeight: 700 }}>{j.code}</span>
                  {" "}{j.nom}
                </span>
                <span style={{ fontSize: "0.65rem", color: "#ffffff33" }}>Éq.{j.equipe}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <button onClick={validerConfig} style={{ ...s.btnPrimary("#F59E0B"), width: "100%", padding: "14px", fontSize: "0.9rem" }}>
        Lancer le match →
      </button>
    </div>
  );
}

// ── PAGE JEU ────────────────────────────────────────────────────────────────
function PageJeu({ equipe1, equipe2, r, ptsCourants, mainEquipe, decouvIndice, joueurs, addPoints, removePoints, setRubrique, lancerTimer, stopTimer, passerMain, nextIndice, resetIndice, finMatch, reset, s, send }) {
  const [joueurSelE1, setJoueurSelE1] = useState("");
  const [joueurSelE2, setJoueurSelE2] = useState("");
  const [showRubriques, setShowRubriques] = useState(false);

  const jE1 = joueurs.filter(j => j.equipe === 1);
  const jE2 = joueurs.filter(j => j.equipe === 2);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>

      {/* Scores */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {[
          { eq: equipe1, num: 1, couleur: "#F59E0B", jSel: joueurSelE1, setJSel: setJoueurSelE1, jList: jE1 },
          { eq: equipe2, num: 2, couleur: "#60A5FA", jSel: joueurSelE2, setJSel: setJoueurSelE2, jList: jE2 },
        ].map(({ eq, num, couleur, jSel, setJSel, jList }) => (
          <div key={num} style={{
            ...s.card,
            border: mainEquipe === num ? `1px solid ${couleur}88` : "1px solid #ffffff0d",
            background: mainEquipe === num ? `${couleur}11` : "#ffffff08",
          }}>
            {mainEquipe === num && <div style={{ fontSize: "0.55rem", color: couleur, letterSpacing: "0.2em", marginBottom: 4 }}>MAIN</div>}
            <div style={{ fontSize: "0.7rem", color: couleur, fontWeight: 700, marginBottom: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{eq.nom}</div>
            <div style={{ ...s.score, color: "#fff", marginBottom: 8 }}>{eq.score}</div>

            {/* Sélecteur joueur */}
            {jList.length > 0 && (
              <select style={{ ...s.input, fontSize: "0.7rem", padding: "6px 8px", marginBottom: 8, color: jSel ? "#fff" : "#ffffff44" }}
                value={jSel} onChange={e => setJSel(e.target.value)}>
                <option value="">— Joueur —</option>
                {jList.map(j => <option key={j.code} value={j.code}>{j.code} – {j.nom}</option>)}
              </select>
            )}

            <button onClick={() => addPoints(num, ptsCourants || 10, jSel || null)}
              style={{ ...s.btnPrimary(couleur), width: "100%", marginBottom: 6, padding: "10px" }}>
              +{ptsCourants || "?"} pts
            </button>
            <div style={{ display: "flex", gap: 5 }}>
              {[10, 20].map(p => (
                <button key={p} onClick={() => addPoints(num, p, jSel || null)}
                  style={{ flex: 1, ...s.btnGhost, fontSize: "0.65rem" }}>+{p}</button>
              ))}
              <button onClick={() => removePoints(num, 10)}
                style={{ flex: 1, background: "#F8717111", border: "1px solid #F8717122", color: "#F87171", borderRadius: 8, padding: "8px", fontSize: "0.65rem", cursor: "pointer" }}>
                −10
              </button>
            </div>

            <div style={{ display: "flex", gap: 5, marginTop: 5 }}>
              <button onClick={() => passerMain(num)} style={{ flex: 1, ...s.btnGhost, fontSize: "0.6rem" }}>▶ Main</button>
            </div>
          </div>
        ))}
      </div>

      {/* Timer & Rubrique */}
      <div style={s.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div>
            {r ? (
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span>{r.icon}</span>
                <span style={{ fontSize: "0.75rem", color: r.couleur, fontWeight: 700 }}>{r.nom}</span>
                <span style={{ fontSize: "0.65rem", color: "#ffffff33" }}>{ptsCourants}pts · {r.temps}s</span>
              </div>
            ) : (
              <span style={{ fontSize: "0.7rem", color: "#ffffff33" }}>Aucune rubrique</span>
            )}
          </div>
          <button onClick={() => setShowRubriques(v => !v)} style={{ ...s.btnGhost, padding: "6px 10px", fontSize: "0.65rem" }}>
            {showRubriques ? "Fermer" : "Changer"}
          </button>
        </div>

        {showRubriques && (
          <div style={{ display: "flex", flexDirection: "column", gap: 5, marginBottom: 10 }}>
            {RUBRIQUES.map(rb => (
              <button key={rb.id} onClick={() => { setRubrique(rb); setShowRubriques(false); }}
                style={{ ...s.btnGhost, textAlign: "left", display: "flex", justifyContent: "space-between", color: r?.id === rb.id ? rb.couleur : "#ffffff88", border: r?.id === rb.id ? `1px solid ${rb.couleur}44` : "1px solid #ffffff0d" }}>
                <span>{rb.icon} {rb.nom}</span>
                <span style={{ color: "#ffffff33" }}>{rb.points}pts</span>
              </button>
            ))}
          </div>
        )}

        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={lancerTimer} style={{ flex: 1, ...s.btnPrimary("#34D399"), padding: "11px" }}>▶ Timer</button>
          <button onClick={stopTimer} style={{ flex: 1, ...s.btnPrimary("#F87171"), padding: "11px" }}>⏹ Stop</button>
        </div>

        {/* Découverte */}
        {r?.id === 6 && (
          <div style={{ marginTop: 10, padding: "10px", background: "#FBBF2408", border: "1px solid #FBBF2422", borderRadius: 10 }}>
            <div style={{ fontSize: "0.65rem", color: "#FBBF24", marginBottom: 6 }}>
              Indice {decouvIndice + 1}/4 — {DECOUVERTE_PTS[decouvIndice]} pts
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {decouvIndice < 3 && (
                <button onClick={nextIndice} style={{ flex: 1, ...s.btnPrimary("#FBBF24"), padding: "8px" }}>Indice suivant ▶</button>
              )}
              <button onClick={resetIndice} style={{ ...s.btnGhost, padding: "8px 12px" }}>↺</button>
            </div>
          </div>
        )}
      </div>

      {/* Actions bas */}
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={finMatch} style={{ flex: 1, ...s.btnPrimary("#A78BFA"), padding: "12px" }}>
          Fin du match
        </button>
        <button onClick={reset} style={{ ...s.btnGhost, padding: "12px 14px" }}>↺</button>
      </div>
    </div>
  );
}

// ── PAGE DUELS ───────────────────────────────────────────────────────────────
function PageDuels({ equipe1, equipe2, duelsLocal, joueurs, duelGagne, resetDuels, s }) {
  const roles = ["Capitaine", "Champion", "Joker"];
  const jE1 = joueurs.filter(j => j.equipe === 1);
  const jE2 = joueurs.filter(j => j.equipe === 2);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ fontSize: "0.65rem", letterSpacing: "0.25em", color: "#FB7185", marginBottom: 2 }}>DUELS</div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <div style={{ ...s.card, textAlign: "center" }}>
          <div style={{ fontSize: "0.7rem", color: "#F59E0B", fontWeight: 700, marginBottom: 4 }}>{equipe1.nom}</div>
          <div style={{ fontSize: "2.5rem", fontWeight: 800 }}>{duelsLocal[1]}<span style={{ fontSize: "1rem", color: "#ffffff33" }}>/3</span></div>
          <button onClick={() => duelGagne(1)} style={{ ...s.btnPrimary("#F59E0B"), width: "100%", marginTop: 8, padding: "11px" }}>
            Duel gagné +
          </button>
        </div>
        <div style={{ ...s.card, textAlign: "center" }}>
          <div style={{ fontSize: "0.7rem", color: "#60A5FA", fontWeight: 700, marginBottom: 4 }}>{equipe2.nom}</div>
          <div style={{ fontSize: "2.5rem", fontWeight: 800 }}>{duelsLocal[2]}<span style={{ fontSize: "1rem", color: "#ffffff33" }}>/3</span></div>
          <button onClick={() => duelGagne(2)} style={{ ...s.btnPrimary("#60A5FA"), width: "100%", marginTop: 8, padding: "11px" }}>
            Duel gagné +
          </button>
        </div>
      </div>

      <div style={s.card}>
        <div style={s.label}>Ordre des duels</div>
        {roles.map((role, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: i < 2 ? "1px solid #ffffff0a" : "none", fontSize: "0.78rem" }}>
            <span style={{ color: "#F59E0B" }}>{jE1[i]?.code || "—"} {jE1[i]?.nom || ""}</span>
            <span style={{ color: "#ffffff33" }}>{role}</span>
            <span style={{ color: "#60A5FA" }}>{jE2[i]?.nom || ""} {jE2[i]?.code || "—"}</span>
          </div>
        ))}
      </div>

      {(duelsLocal[1] >= 3 || duelsLocal[2] >= 3) && (
        <div style={{ padding: "12px", background: "#FBBF2411", border: "1px solid #FBBF2444", borderRadius: 12, textAlign: "center", fontSize: "0.8rem", color: "#FBBF24", fontWeight: 700 }}>
          {duelsLocal[1] >= 3 ? equipe1.nom : equipe2.nom} remporte les 3 duels ! +10 pts bonus
        </div>
      )}

      <button onClick={resetDuels} style={{ ...s.btnGhost, width: "100%", padding: "11px" }}>
        Réinitialiser les duels
      </button>
    </div>
  );
}
