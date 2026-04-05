import { useState, useEffect, useRef } from "react";

const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8080";
const DECOUVERTE_PTS = [40, 30, 20, 10];

function useWS(url) {
  const ws = useRef(null);
  const [state, setState] = useState(null);
  const [connected, setConnected] = useState(false);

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

  return { state, connected };
}

// ── TIMER ──────────────────────────────────────────────────────────────────
function Timer({ seconds, running, couleur, timerKey }) {
  const [rem, setRem] = useState(seconds);
  const interval = useRef(null);

  useEffect(() => { setRem(seconds); }, [seconds, timerKey]);

  useEffect(() => {
    clearInterval(interval.current);
    if (running && rem > 0) {
      interval.current = setInterval(() => setRem(r => r <= 1 ? (clearInterval(interval.current), 0) : r - 1), 1000);
    }
    return () => clearInterval(interval.current);
  }, [running, timerKey]);

  const pct = (rem / seconds) * 100;
  const urgent = rem <= 3 && rem > 0;

  return (
    <div style={{ textAlign: "center" }}>
      <div style={{
        fontSize: "clamp(3rem, 8vw, 6rem)",
        fontFamily: "'Bebas Neue', cursive",
        color: urgent ? "#F87171" : couleur,
        letterSpacing: "0.05em",
        lineHeight: 1,
        textShadow: `0 0 40px ${urgent ? "#F87171" : couleur}`,
        animation: urgent ? "urgentPulse 0.4s infinite alternate" : "none",
        transition: "color 0.3s",
      }}>
        {rem}
      </div>
      <div style={{ height: 6, background: "#ffffff0a", borderRadius: 3, marginTop: 10, overflow: "hidden" }}>
        <div style={{
          height: "100%", borderRadius: 3,
          width: `${pct}%`,
          background: urgent
            ? "linear-gradient(90deg, #F87171, #FCA5A5)"
            : `linear-gradient(90deg, ${couleur}, ${couleur}cc)`,
          boxShadow: `0 0 12px ${urgent ? "#F87171" : couleur}`,
          transition: "width 1s linear, background 0.3s",
        }} />
      </div>
    </div>
  );
}

// ── SCORE PANEL ─────────────────────────────────────────────────────────────
function ScorePanel({ equipe, couleur, isMain, side }) {
  const [prev, setPrev] = useState(equipe.score);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    if (equipe.score !== prev) {
      setFlash(true);
      setTimeout(() => setFlash(false), 800);
      setPrev(equipe.score);
    }
  }, [equipe.score]);

  return (
    <div style={{
      flex: 1,
      display: "flex", flexDirection: "column",
      alignItems: side === "left" ? "flex-start" : "flex-end",
      padding: "clamp(20px, 4vw, 48px)",
      position: "relative",
    }}>
      {/* Glow orb */}
      <div style={{
        position: "absolute",
        [side === "left" ? "left" : "right"]: "-60px",
        top: "50%", transform: "translateY(-50%)",
        width: 300, height: 300,
        background: isMain ? `radial-gradient(circle, ${couleur}33 0%, transparent 70%)` : "transparent",
        borderRadius: "50%",
        transition: "background 0.6s ease",
        pointerEvents: "none",
      }} />

      {isMain && (
        <div style={{
          fontSize: "clamp(0.5rem, 1vw, 0.7rem)",
          letterSpacing: "0.4em",
          color: couleur,
          marginBottom: "clamp(6px, 1vw, 12px)",
          fontFamily: "'Cinzel', serif",
          animation: "fadeInDown 0.4s ease",
        }}>
          ▶ MAIN
        </div>
      )}

      <div style={{
        fontSize: "clamp(1rem, 2.5vw, 1.5rem)",
        fontFamily: "'Cinzel', serif",
        color: "#ffffff88",
        marginBottom: "clamp(4px, 1vw, 10px)",
        letterSpacing: "0.15em",
        textTransform: "uppercase",
      }}>
        {equipe.nom}
      </div>

      <div style={{
        fontSize: "clamp(5rem, 16vw, 11rem)",
        fontFamily: "'Bebas Neue', cursive",
        color: "#fff",
        lineHeight: 0.9,
        letterSpacing: "0.02em",
        textShadow: flash
          ? `0 0 60px ${couleur}, 0 0 120px ${couleur}88`
          : isMain ? `0 0 30px ${couleur}44` : "none",
        transition: "text-shadow 0.3s",
        animation: flash ? "scoreFlash 0.5s ease" : "none",
      }}>
        {equipe.score}
      </div>
    </div>
  );
}

// ── STATS SCREEN ─────────────────────────────────────────────────────────────
function StatsScreen({ state }) {
  const { equipe1, equipe2, statsData = [] } = state;
  const winner = equipe1.score > equipe2.score ? equipe1 : equipe2.score > equipe1.score ? equipe2 : null;
  const winnerColor = winner?.nom === equipe1.nom ? "#F59E0B" : "#60A5FA";

  return (
    <div style={{
      minHeight: "100vh",
      background: "#030308",
      backgroundImage: "radial-gradient(ellipse at 50% 0%, #1a0a2e 0%, transparent 60%)",
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", padding: "40px 24px",
      fontFamily: "'Cinzel', serif",
      color: "#fff",
    }}>
      {/* Winner */}
      <div style={{ textAlign: "center", marginBottom: 40 }}>
        <div style={{ fontSize: "clamp(0.6rem, 1.5vw, 0.8rem)", letterSpacing: "0.5em", color: "#ffffff44", marginBottom: 12 }}>
          FIN DE MATCH
        </div>
        {winner ? (
          <>
            <div style={{ fontSize: "clamp(0.7rem, 2vw, 1rem)", letterSpacing: "0.3em", color: winnerColor, marginBottom: 8 }}>
              VAINQUEUR
            </div>
            <div style={{
              fontSize: "clamp(2.5rem, 7vw, 5rem)",
              fontFamily: "'Bebas Neue', cursive",
              color: "#fff",
              textShadow: `0 0 40px ${winnerColor}`,
              letterSpacing: "0.05em",
            }}>
              {winner.nom}
            </div>
            <div style={{ fontSize: "clamp(1.5rem, 4vw, 3rem)", fontFamily: "'Bebas Neue', cursive", color: "#ffffff55", marginTop: 8 }}>
              {equipe1.score} — {equipe2.score}
            </div>
          </>
        ) : (
          <div style={{ fontSize: "clamp(2rem, 5vw, 4rem)", fontFamily: "'Bebas Neue', cursive", letterSpacing: "0.05em" }}>
            ÉGALITÉ {equipe1.score} — {equipe2.score}
          </div>
        )}
      </div>

      {/* Divider */}
      <div style={{ width: "60%", height: 1, background: "linear-gradient(90deg, transparent, #F59E0B, transparent)", marginBottom: 36 }} />

      {/* Meilleur scoreur */}
      {statsData.length > 0 && (
        <div style={{ width: "100%", maxWidth: 700 }}>
          <div style={{ fontSize: "clamp(0.55rem, 1.2vw, 0.7rem)", letterSpacing: "0.4em", color: "#F59E0B", textAlign: "center", marginBottom: 20 }}>
            CLASSEMENT INDIVIDUEL
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {statsData.map((j, i) => {
              const eqColor = j.equipe === 1 ? "#F59E0B" : "#60A5FA";
              const isTop = i === 0;
              return (
                <div key={j.code} style={{
                  display: "flex", alignItems: "center", gap: 16,
                  padding: "14px 20px",
                  background: isTop ? `${eqColor}18` : "#ffffff06",
                  border: isTop ? `1px solid ${eqColor}44` : "1px solid #ffffff0a",
                  borderRadius: 12,
                  animation: `fadeInUp ${0.3 + i * 0.1}s ease both`,
                }}>
                  <div style={{
                    fontSize: isTop ? "clamp(1.2rem, 3vw, 2rem)" : "clamp(0.9rem, 2vw, 1.4rem)",
                    fontFamily: "'Bebas Neue', cursive",
                    color: "#ffffff33", minWidth: 32, textAlign: "center",
                  }}>
                    {i + 1}
                  </div>
                  {isTop && <div style={{ fontSize: "clamp(1rem, 2.5vw, 1.5rem)" }}>★</div>}
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: "clamp(0.8rem, 2vw, 1.1rem)", fontWeight: 700, color: isTop ? "#fff" : "#ffffffcc" }}>
                      {j.nom}
                    </div>
                    <div style={{ fontSize: "clamp(0.55rem, 1.2vw, 0.7rem)", color: eqColor, letterSpacing: "0.15em", marginTop: 2 }}>
                      {j.code} · {j.equipe === 1 ? state.equipe1.nom : state.equipe2.nom}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{
                      fontSize: "clamp(1.2rem, 3vw, 2rem)",
                      fontFamily: "'Bebas Neue', cursive",
                      color: isTop ? eqColor : "#fff",
                      textShadow: isTop ? `0 0 20px ${eqColor}` : "none",
                    }}>
                      {j.totalPoints} <span style={{ fontSize: "0.5em", color: "#ffffff44" }}>PTS</span>
                    </div>
                    <div style={{ fontSize: "clamp(0.5rem, 1vw, 0.65rem)", color: "#ffffff33" }}>
                      {j.totalReponses} réponse{j.totalReponses > 1 ? "s" : ""}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ── MAIN ────────────────────────────────────────────────────────────────────
export default function App() {
  const { state, connected } = useWS(WS_URL);

  if (!state) {
    return (
      <div style={{ minHeight: "100vh", background: "#030308", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 20, fontFamily: "'Cinzel', serif", color: "#fff" }}>
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700&family=Bebas+Neue&display=swap');`}</style>
        <div style={{ fontSize: "0.7rem", letterSpacing: "0.4em", color: "#F59E0B" }}>GÉNÉRATION BERÉE</div>
        <div style={{ width: 40, height: 40, border: "2px solid #F59E0B33", borderTop: "2px solid #F59E0B", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (state.phase === "stats" || state.matchTermine) {
    return (
      <>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700;900&family=Bebas+Neue&display=swap');
          * { box-sizing: border-box; margin: 0; padding: 0; }
          @keyframes fadeInUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        `}</style>
        <StatsScreen state={state} />
      </>
    );
  }

  const { equipe1, equipe2, rubriqueCourante: r, decouvIndice, mainEquipe, timerRunning, timerKey, message } = state;
  const ptsCourants = r?.id === 6 ? DECOUVERTE_PTS[decouvIndice] : r?.points;

  return (
    <div style={{
      minHeight: "100vh",
      background: "#030308",
      backgroundImage: `
        radial-gradient(ellipse at 15% 50%, ${equipe1.couleur || "#F59E0B"}18 0%, transparent 50%),
        radial-gradient(ellipse at 85% 50%, ${equipe2.couleur || "#60A5FA"}18 0%, transparent 50%)
      `,
      display: "flex", flexDirection: "column",
      fontFamily: "'Cinzel', serif",
      overflow: "hidden",
      position: "relative",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700;900&family=Bebas+Neue&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        @keyframes urgentPulse { from { opacity: 1; transform: scale(1); } to { opacity: 0.6; transform: scale(1.05); } }
        @keyframes scoreFlash { 0%,100% { transform: scale(1); } 50% { transform: scale(1.08); } }
        @keyframes fadeInDown { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes messageIn { from { opacity: 0; transform: translateY(12px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes shimmer { from { background-position: -200% center; } to { background-position: 200% center; } }
      `}</style>

      {/* Grain overlay */}
      <div style={{
        position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none",
        backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.03'/%3E%3C/svg%3E\")",
        opacity: 0.4,
      }} />

      {/* Header */}
      <div style={{ zIndex: 1, padding: "clamp(12px, 2vw, 24px) clamp(16px, 3vw, 40px)", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #ffffff08" }}>
        <div style={{
          fontSize: "clamp(0.5rem, 1.2vw, 0.7rem)",
          letterSpacing: "0.4em", color: "#F59E0B",
          background: "linear-gradient(90deg, #F59E0B, #FCD34D, #F59E0B)",
          backgroundSize: "200% auto",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          animation: "shimmer 3s linear infinite",
        }}>
          GÉNÉRATION BERÉE
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 6, height: 6, borderRadius: "50%", background: connected ? "#34D399" : "#F87171" }} />
        </div>
      </div>

      {/* Scores */}
      <div style={{ zIndex: 1, flex: 1, display: "flex", alignItems: "center" }}>
        <ScorePanel equipe={equipe1} couleur={equipe1.couleur || "#F59E0B"} isMain={mainEquipe === 1} side="left" />

        {/* Centre */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "clamp(12px, 2vw, 24px)", minWidth: "clamp(100px, 15vw, 200px)" }}>
          <div style={{ fontSize: "clamp(1rem, 2.5vw, 2rem)", color: "#ffffff11", fontFamily: "'Bebas Neue', cursive", letterSpacing: "0.1em" }}>VS</div>

          {r && (
            <div style={{
              textAlign: "center",
              padding: "clamp(12px, 2vw, 20px) clamp(16px, 3vw, 28px)",
              background: `${r.couleur}12`,
              border: `1px solid ${r.couleur}33`,
              borderRadius: 16,
              boxShadow: `0 0 30px ${r.couleur}1a`,
            }}>
              <div style={{ fontSize: "clamp(1.5rem, 3.5vw, 2.5rem)", marginBottom: 6 }}>{r.icon}</div>
              <div style={{ fontSize: "clamp(0.5rem, 1vw, 0.65rem)", letterSpacing: "0.2em", color: r.couleur, marginBottom: 8 }}>
                {r.nom}
              </div>
              {r.id === 6 && (
                <div style={{ fontSize: "clamp(0.45rem, 0.9vw, 0.6rem)", color: "#ffffff44", marginBottom: 8 }}>
                  Indice {decouvIndice + 1}/4
                </div>
              )}
              <div style={{ fontSize: "clamp(0.65rem, 1.5vw, 0.9rem)", color: r.couleur, fontFamily: "'Bebas Neue', cursive", letterSpacing: "0.1em" }}>
                +{ptsCourants} PTS
              </div>
            </div>
          )}
        </div>

        <ScorePanel equipe={equipe2} couleur={equipe2.couleur || "#60A5FA"} isMain={mainEquipe === 2} side="right" />
      </div>

      {/* Timer */}
      {r && (
        <div style={{ zIndex: 1, padding: "0 clamp(20px, 5vw, 80px) clamp(20px, 3vw, 40px)" }}>
          <Timer seconds={r.temps} running={timerRunning} couleur={r.couleur} timerKey={timerKey} />
        </div>
      )}

      {/* Message flash */}
      {message && (
        <div style={{
          position: "fixed", bottom: "clamp(20px, 4vw, 40px)", left: "50%", transform: "translateX(-50%)",
          zIndex: 10,
          background: "linear-gradient(135deg, #F59E0B22, #F59E0B0a)",
          border: "1px solid #F59E0B66",
          backdropFilter: "blur(12px)",
          padding: "clamp(10px, 2vw, 16px) clamp(20px, 4vw, 40px)",
          borderRadius: 12,
          color: "#F59E0B",
          fontFamily: "'Bebas Neue', cursive",
          fontSize: "clamp(1rem, 2.5vw, 1.5rem)",
          letterSpacing: "0.1em",
          animation: "messageIn 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)",
          whiteSpace: "nowrap",
          boxShadow: "0 8px 32px #00000066",
        }}>
          {message}
        </div>
      )}
    </div>
  );
}
