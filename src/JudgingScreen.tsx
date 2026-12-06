import React, { useEffect, useState } from "react";
import Header from "./Header";
import { supabase } from "./supabaseClient";
import { seededShuffle } from "./seededShuffle";
import { pink, white, cream, outlineSmall, headingStyle, subtextStyle, buttonStyle, rainbow } from "./theme";

type Submission = {
  id: string;
  player_id: string;
  assigned_word: string;
  lines: string[];
  player_name?: string;
};

type JudgingScreenProps = {
  roundId: string;
  isJudge: boolean;
  anonymousSubmissions: boolean;
  theme: string;
  onWinnerChosen: (submissionId: string) => void;
  onTieChosen: (submissionIds: string[]) => void;
  onLie: () => void;
};

export default function JudgingScreen({
  roundId,
  isJudge,
  anonymousSubmissions,
  theme,
  onWinnerChosen,
  onTieChosen,
  onLie,
}: JudgingScreenProps) {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    const fetchSubmissions = async () => {
      const { data, error } = await supabase
        .from("submissions")
        .select("id, player_id, assigned_word, lines, room_players(player_name)")
        .eq("round_id", roundId);

      if (!error && data) {
        const formatted = data.map((s: any) => ({
          id: s.id,
          player_id: s.player_id,
          assigned_word: s.assigned_word,
          lines: s.lines,
          player_name: s.room_players?.player_name,
        }));

        const stable = [...formatted].sort((a, b) => a.id.localeCompare(b.id));
        setSubmissions(seededShuffle(stable, roundId));
      }
      setLoading(false);
    };

    fetchSubmissions();
  }, [roundId]);

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  if (!isJudge) {
    return (
      <div
        style={{
          padding: "20px",
          textAlign: "center",
          fontFamily: "Nunito, sans-serif",
          color: cream,
          textShadow: outlineSmall,

          minHeight: "100vh",
        }}
      >
        <Header />
        <h2 style={subtextStyle}>The Judge is reviewing backronyms...</h2>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        style={{
          padding: "20px",
          textAlign: "center",
          fontFamily: "Nunito, sans-serif",
          color: cream,
          textShadow: outlineSmall,
          minHeight: "100vh",
        }}
      >
        <Header />
        Loading submissions...
      </div>
    );
  }

  const winnerEnabled = selectedIds.length === 1;
  const tieEnabled = selectedIds.length >= 2;

  return (
    <div
      style={{
        padding: "20px",
        maxWidth: "560px",
        margin: "0 auto",
        textAlign: "center",
        fontFamily: "Nunito, sans-serif",
        color: cream,
        textShadow: outlineSmall,
        minHeight: "100vh",
      }}
    >
      <Header />
      <h1 style={headingStyle}>
        You're Judging!
      </h1>
      <div
        style={{
          marginBottom: "20px",
          fontSize: "1.2rem",
          padding: "10px",
          borderRadius: "8px",
          background: white,
          fontWeight: "bold",
          color: "#000000",
          textShadow: "none",
          textAlign: "center",
        }}
      >
        {theme}
      </div>
      <p style={{ ...subtextStyle, marginBottom: "20px" }}>Select the winning backronym(s).</p>

      {submissions.map((sub, subIndex) => {
        const isSelected = selectedIds.includes(sub.id);
        return (
          <div
            key={sub.id}
            style={{
              marginBottom: "24px",
              padding: "16px",
              borderRadius: "10px",
              background: isSelected ? "#ffe3f0" : white,
              color: "#192045",
              textShadow: "none",
              textAlign: "left",
              border: isSelected ? `3px solid ${pink}` : "3px solid transparent",
            }}
          >
            <label style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => toggleSelected(sub.id)}
                style={{ accentColor: pink }}
              />
              <h3 style={{ margin: 0 }}>
                {anonymousSubmissions ? `Submission ${subIndex + 1}` : sub.player_name}
              </h3>
            </label>

            {sub.assigned_word.split("").map((letter, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  marginBottom: "6px",
                }}
              >
                <div
                  style={{
                    width: "32px",
                    height: "32px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: "bold",
                    color: "#000000",
                    background: pink,
                    borderRadius: "6px",
                    marginRight: "10px",
                  }}
                >
                  {letter.toUpperCase()}
                </div>
                <div style={{ fontSize: "1rem" }}>{sub.lines[i] || ""}</div>
              </div>
            ))}
          </div>
        );
      })}

      <div style={{ marginTop: "20px" }}>
        <button
          onClick={() => onWinnerChosen(selectedIds[0])}
          disabled={!winnerEnabled}
          style={{
            ...buttonStyle,
            background: rainbow,
            marginBottom: "12px",
            cursor: winnerEnabled ? "pointer" : "not-allowed",
            opacity: winnerEnabled ? 1 : 0.4,
          }}
        >
          Winner
        </button>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
        <button
          onClick={() => onTieChosen(selectedIds)}
          disabled={!tieEnabled}
          style={{
            ...buttonStyle,
            background: pink,
            marginBottom: 0,
            cursor: tieEnabled ? "pointer" : "not-allowed",
            opacity: tieEnabled ? 1 : 0.4,
          }}
        >
          It's A Tie!
        </button>

        <button
          onClick={onLie}
          style={{
            ...buttonStyle,
            background: white,
            marginBottom: 0,
          }}
        >
          It's A Lie!
        </button>
        </div>
      </div>
    </div>
  );
}