import { useState, useEffect, useRef } from "react";

const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8080";

function useWS(url) {
  const ws = useRef(null);
  const [state, setState] = useState(null);
  useEffect(() => {
    function connect() {
      const socket = new WebSocket(url);
      ws.current = socket;
      socket.onopen = () => {};
      socket.onclose = () => setTimeout(connect, 2000);
      socket.onerror = () => socket.close();
      socket.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === "STATE") setState(msg.payload);
      };
    }
    connect();
    return () => ws.current?.close();
  }, [url]);
  return { state };
}

const RUBRIQUES_LABELS = {
  "ÉCLAIRE": "#F59E0B",
  "PERSONNAGE": "#60A5FA",
  "ÉCHO DES ÉCRITURES": "#A78BFA",
  "CHRONO BIBLIQUE": "#34D399",
  "TIRE L'ÉPÉE": "#F87171",
  "DÉCOUVERTE": "#FBBF24",
  "DUELS": "#FB7185",
};

export default function App() {
  const { state } = useWS(WS_URL);
  const [filter, setFilter] = useState("all"); // "all" | 1 | 2
  const [view, setView] = useState("classement"); // "classement" | "historique" | "équipes"

  if (!state) {
    return (
      <div style={{ minHeight: "100vh", background: "#070710", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'DM Sans', sans-serif", color: "#ffffff44" }}>
        <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;700;800&display=swap');`}</style>
        Connexion...
      </div>
    );
  }

  const { equipe1, equipe2, statsData = [], historique = [], phase } = state;
  const isLive = phase === "match";

  const filtered = filter === "all" ? statsData : statsData.filter(j => j.equipe === Number(filter));

  // Stats équipes
  const teamStats = (num) => {
    const players = statsData.filter(j => j.equipe === num);
    return {
      totalPts: players.reduce((s, j) => s + j.totalPoints, 0),
      totalRep: players.reduce((s, j) => s + j.totalReponses, 0),
      best: players[0] || null,
    };
  };
  const ts1 = teamStats(1);
  const ts2 = teamStats(2);

  const s = {
    page: { minHeight: "100vh", background: "#070710", color: "#fff", fontFamily: "'DM Sans', sans-serif", padding: "0 0 40px" },
    card: { background: "#ffffff07", border: "1px solid #ffffff0d", borderRadius: 14, padding: "16px 18px" },
    label: { fontSize: "0.6rem", letterSpacing: "0.3em", color: "#ffffff33", marginBottom: 8, textTransform: "uppercase" },
    tab: (active) => ({
      padding: "8px 16px", borderRadius: 8, border: "none", cursor: "pointer",
      fontFamily: "inherit", fontSize: "0.72rem", fontWeight: 700, letterSpacing: "0.05em",
      background: active ? "#F59E0B22" : "transparent",
      color: active ? "#F59E0B" : "#ffffff33",
      borderBottom: active ? "2px solid #F59E0B" : "2px solid transparent",
      transition: "all 0.2s",
    }),
  };

  return (
    <div style={s.page}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>

      {/* Header */}
      <div style={{ padding: "20px 20px 0", borderBottom: "1px solid #ffffff0a", marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: "0.6rem", letterSpacing: "0.3em", color: "#F59E0B", marginBottom: 4 }}>GÉNÉRATION BERÉE</div>
            <div style={{ fontSize: "1.3rem", fontWeight: 800 }}>Statistiques</div>
          </div>
          <div style={{
            padding: "4px 10px", borderRadius: 6, fontSize: "0.6rem", letterSpacing: "0.2em", fontWeight: 700,
            background: isLive ? "#34D39922" : "#ffffff11",
            color: isLive ? "#34D399" : "#ffffff44",
            border: isLive ? "1px solid #34D39944" : "1px solid #ffffff11",
          }}>
            {isLive ? "EN DIRECT" : "FIN DE MATCH"}
          </div>
        </div>

        {/* Score live */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: 12, alignItems: "center", marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: "0.65rem", color: "#F59E0B", fontWeight: 700, marginBottom: 2 }}>{equipe1.nom}</div>
            <div style={{ fontSize: "2.5rem", fontWeight: 800, lineHeight: 1 }}>{equipe1.score}</div>
            <div style={{ fontSize: "0.6rem", color: "#ffffff33", marginTop: 2 }}>{ts1.totalRep} réponses</div>
          </div>
          <div style={{ fontSize: "1rem", color: "#ffffff22", fontWeight: 800 }}>—</div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "0.65rem", color: "#60A5FA", fontWeight: 700, marginBottom: 2 }}>{equipe2.nom}</div>
            <div style={{ fontSize: "2.5rem", fontWeight: 800, lineHeight: 1 }}>{equipe2.score}</div>
            <div style={{ fontSize: "0.6rem", color: "#ffffff33", marginTop: 2 }}>{ts2.totalRep} réponses</div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 4, borderBottom: "1px solid #ffffff0a" }}>
          {["classement", "historique", "équipes"].map(v => (
            <button key={v} onClick={() => setView(v)} style={s.tab(view === v)}>
              {v.charAt(0).toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: "0 16px" }}>

        {/* ── CLASSEMENT ── */}
        {view === "classement" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {/* Filtre */}
            <div style={{ display: "flex", gap: 6, marginBottom: 4 }}>
              {[["all", "Tous"], [1, equipe1.nom], [2, equipe2.nom]].map(([val, label]) => (
                <button key={val} onClick={() => setFilter(val)} style={{
                  padding: "5px 12px", borderRadius: 20, border: "none", cursor: "pointer",
                  fontFamily: "inherit", fontSize: "0.7rem", fontWeight: 600,
                  background: filter === val ? "#F59E0B" : "#ffffff0d",
                  color: filter === val ? "#000" : "#ffffff66",
                }}>
                  {label}
                </button>
              ))}
            </div>

            {filtered.length === 0 && (
              <div style={{ color: "#ffffff22", textAlign: "center", padding: "40px 0", fontSize: "0.8rem" }}>
                Aucune donnée pour le moment
              </div>
            )}

            {filtered.map((j, i) => {
              const eqColor = j.equipe === 1 ? "#F59E0B" : "#60A5FA";
              const eqName = j.equipe === 1 ? equipe1.nom : equipe2.nom;
              const isTop = i === 0 && filter === "all";
              const topRubrique = Object.entries(j.rubriquesMap || {}).sort((a, b) => b[1] - a[1])[0];

              return (
                <div key={j.code} style={{
                  ...s.card,
                  border: isTop ? `1px solid ${eqColor}55` : "1px solid #ffffff0d",
                  background: isTop ? `${eqColor}0d` : "#ffffff07",
                  animation: `fadeInUp ${0.2 + i * 0.08}s ease both`,
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    {/* Rang */}
                    <div style={{
                      minWidth: 32, height: 32, borderRadius: "50%",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      background: isTop ? eqColor : "#ffffff0d",
                      fontSize: isTop ? "0.9rem" : "0.75rem",
                      fontWeight: 800,
                      color: isTop ? "#000" : "#ffffff44",
                    }}>
                      {isTop ? "★" : i + 1}
                    </div>

                    {/* Infos */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
                        <span style={{ fontWeight: 700, fontSize: "0.9rem" }}>{j.nom}</span>
                        <span style={{ fontSize: "0.6rem", color: eqColor, background: `${eqColor}18`, padding: "2px 6px", borderRadius: 4 }}>
                          {j.code}
                        </span>
                      </div>
                      <div style={{ fontSize: "0.65rem", color: "#ffffff44" }}>
                        {eqName} · {j.totalReponses} réponse{j.totalReponses !== 1 ? "s" : ""}
                        {topRubrique && ` · Meilleur en ${topRubrique[0]}`}
                      </div>
                      {/* Barres rubriques */}
                      {Object.keys(j.rubriquesMap || {}).length > 0 && (
                        <div style={{ display: "flex", gap: 4, marginTop: 6, flexWrap: "wrap" }}>
                          {Object.entries(j.rubriquesMap).map(([rb, pts]) => (
                            <span key={rb} style={{
                              fontSize: "0.55rem", padding: "2px 6px", borderRadius: 4,
                              background: `${RUBRIQUES_LABELS[rb] || "#ffffff"}18`,
                              color: RUBRIQUES_LABELS[rb] || "#ffffff66",
                              border: `1px solid ${RUBRIQUES_LABELS[rb] || "#ffffff"}22`,
                            }}>
                              {rb.split(" ")[0]} +{pts}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Score */}
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "1.8rem", fontWeight: 800, color: isTop ? eqColor : "#fff", lineHeight: 1 }}>
                        {j.totalPoints}
                      </div>
                      <div style={{ fontSize: "0.55rem", color: "#ffffff33" }}>pts</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── HISTORIQUE ── */}
        {view === "historique" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {historique.length === 0 && (
              <div style={{ color: "#ffffff22", textAlign: "center", padding: "40px 0", fontSize: "0.8rem" }}>
                Aucune action enregistrée
              </div>
            )}
            {[...historique].reverse().map((h, i) => {
              const eqColor = h.equipe === 1 ? "#F59E0B" : "#60A5FA";
              const eqName = h.equipe === 1 ? equipe1.nom : equipe2.nom;
              const joueur = state.joueurs?.find(j => j.code === h.joueurCode);
              const time = new Date(h.ts).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: "#ffffff06", borderRadius: 10, border: "1px solid #ffffff08" }}>
                  <div style={{ width: 8, height: 8, borderRadius: "50%", background: eqColor, flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: "0.78rem", fontWeight: 600 }}>
                      {joueur ? `${joueur.nom} (${joueur.code})` : eqName}
                    </div>
                    <div style={{ fontSize: "0.6rem", color: "#ffffff44" }}>
                      {h.rubrique} · {time}
                    </div>
                  </div>
                  <div style={{ fontSize: "1rem", fontWeight: 800, color: eqColor }}>+{h.points}</div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── ÉQUIPES ── */}
        {view === "équipes" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {[
              { eq: equipe1, num: 1, couleur: "#F59E0B", ts: ts1 },
              { eq: equipe2, num: 2, couleur: "#60A5FA", ts: ts2 },
            ].map(({ eq, num, couleur, ts }) => {
              const players = statsData.filter(j => j.equipe === num);
              return (
                <div key={num} style={{ ...s.card, border: `1px solid ${couleur}22` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <div>
                      <div style={{ fontSize: "0.6rem", color: couleur, letterSpacing: "0.2em", marginBottom: 2 }}>ÉQUIPE</div>
                      <div style={{ fontSize: "1.1rem", fontWeight: 800 }}>{eq.nom}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "2rem", fontWeight: 800, color: couleur, lineHeight: 1 }}>{eq.score}</div>
                      <div style={{ fontSize: "0.6rem", color: "#ffffff33" }}>{ts.totalRep} réponses</div>
                    </div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {players.map(j => (
                      <div key={j.code} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", background: "#ffffff06", borderRadius: 8 }}>
                        <span style={{ fontSize: "0.65rem", color: couleur, fontWeight: 700, minWidth: 36 }}>{j.code}</span>
                        <span style={{ flex: 1, fontSize: "0.78rem" }}>{j.nom}</span>
                        <span style={{ fontSize: "0.9rem", fontWeight: 700 }}>{j.totalPoints} pts</span>
                      </div>
                    ))}
                    {players.length === 0 && <div style={{ fontSize: "0.7rem", color: "#ffffff22" }}>Aucun joueur configuré</div>}
                  </div>
                  {ts.best && (
                    <div style={{ marginTop: 10, padding: "8px 10px", background: `${couleur}0d`, borderRadius: 8, fontSize: "0.7rem", color: couleur }}>
                      ★ MVP : {ts.best.nom} ({ts.best.totalPoints} pts)
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
