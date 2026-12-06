import React, { useEffect, useState } from "react";
import Header from "./Header";
import { supabase } from "./supabaseClient";
import { pink, white, cream, outlineSmall, headingStyle, subtextStyle, buttonStyle, rainbow } from "./theme";

type PlayerScore = {
  id: string;
  player_name: string;
  score: number;
};

type MatchCompleteProps = {
  roomId: string;
  onPlayAgain: () => void;
  onBuyNow: () => void;
  onBack: () => void;
};

export default function MatchComplete({ roomId, onPlayAgain, onBuyNow, onBack }: MatchCompleteProps) {
  const [scores, setScores] = useState<PlayerScore[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchScores = async () => {
      const { data } = await supabase
        .from("room_players")
        .select("id, player_name, score")
        .eq("room_id", roomId)
        .order("score", { ascending: false });

      if (data) {
        setScores(data);
      }
      setLoading(false);
    };

    fetchScores();
  }, [roomId]);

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
        Loading final results...
      </div>
    );
  }

  const topScore = scores.length > 0 ? scores[0].score : 0;
  const winners = scores.filter((p) => p.score === topScore);

  return (
    <div
      style={{
        padding: "20px",
        maxWidth: "600px",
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
         Round Complete!
      </h1>

      <h2 style={subtextStyle}>
        {winners.length > 1 ? "Winners" : "Winner"}
      </h2>
      <div style={{ ...headingStyle, fontSize: "clamp(36px, 9vw, 64px)", marginBottom: "30px" }}>
        {winners.map((w) => w.player_name).join(" & ")}
      </div>

      <h2 style={subtextStyle}>Final Scoreboard</h2>
      <div>
        {scores.map((p) => (
          <div key={p.id} style={{ fontSize: "1.2rem", marginBottom: "8px" }}>
            {p.player_name}: {p.score}
          </div>
        ))}
      </div>

      {/* --- NEW BUTTONS --- */}
      <div style={{ marginTop: "40px" }}>
        <button
          onClick={onPlayAgain}
          style={{
            ...buttonStyle,
            background: rainbow,
            marginBottom: "12px",
          }}
        >
          Play Again
        </button>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
        <button
          onClick={onBuyNow}
          style={{
            ...buttonStyle,
            background: pink,
            marginBottom: 0,
          }}
        >
          Buy Now
        </button>

        <button
          onClick={onBack}
          style={{ ...buttonStyle, background: white, marginBottom: 0 }}
        >
          Home
        </button>
        </div>
      </div>
    </div>
  );
}
