import React, { useState } from "react";
import Header from "./Header";
import { supabase } from "./supabaseClient";
import { joinRoom } from "./roomUtils";
import { peekSpectatorCount, SPECTATOR_CAP } from "./presence";
import { Role } from "./session";
import { pink, white, cream, outlineSmall, headingStyle, buttonStyle, backButtonStyle } from "./theme";

type JoinRoomProps = {
  onRoomJoined: (
    roomId: string,
    roomCode: string,
    playerId: string,
    playerName: string,
    role: Role,
    playerToken: string
  ) => void;
  onBack: () => void;
  initialCode?: string;
};

export default function JoinRoom({ onRoomJoined, onBack, initialCode }: JoinRoomProps) {
  const [role, setRole] = useState<"player" | "spectator">("player");
  const [playerName, setPlayerName] = useState("");
  const [roomCode, setRoomCode] = useState(initialCode || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleJoin = async () => {
    if (role === "player" && playerName.trim().length === 0) {
      setError("Please enter your name.");
      return;
    }
    if (roomCode.trim().length === 0) {
      setError("Please enter a room code.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      if (role === "spectator") {
        const { data: room } = await supabase
          .from("rooms")
          .select("id, room_code")
          .eq("room_code", roomCode.trim().toUpperCase())
          .neq("status", "closed")
          .maybeSingle();
        if (!room) throw new Error("Room not found. Check the code and try again.");

        const watching = await peekSpectatorCount(room.id);
        if (watching >= SPECTATOR_CAP) {
          throw new Error("This room has reached its spectator limit. Please try again in a moment.");
        }

        onRoomJoined(room.id, room.room_code, "", "", "spectator", "");
      } else {
        const { room, player, playerToken } = await joinRoom(roomCode.trim(), playerName.trim());
        onRoomJoined(room.id, room.room_code, player.id, player.player_name, "player", playerToken);
      }
    } catch (err: any) {
      const msg: string = err.message || "Something went wrong joining the room.";
      if (msg.includes("already started") || msg.includes("not found")) {
        const { data: exists } = await supabase
          .from("rooms")
          .select("id")
          .eq("room_code", roomCode.trim().toUpperCase())
          .maybeSingle();
        setError(
          exists
            ? "That game has already started. You can join as a spectator instead."
            : "Room not found. Check the code and try again."
        );
      } else if (msg.includes("full")) {
        setError("That room is full. You can join as a spectator instead.");
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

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
        Join The Game
      </h1>

      <input
        type="text"
        value={playerName}
        onChange={(e) => setPlayerName(e.target.value)}
        placeholder={role === "spectator" ? "No name needed to spectate" : "Your name"}
        disabled={role === "spectator"}
        style={{
          width: "100%",
          padding: "12px",
          borderRadius: "6px",
          border: "1px solid #ccc",
          marginBottom: "16px",
          fontSize: "1rem",
          opacity: role === "spectator" ? 0.5 : 1,
        }}
      />

      <input
        type="text"
        value={roomCode}
        onChange={(e) => setRoomCode(e.target.value)}
        placeholder="Room code"
        style={{
          width: "100%",
          padding: "12px",
          borderRadius: "6px",
          border: "1px solid #ccc",
          marginBottom: "20px",
          fontSize: "1rem",
          textTransform: "uppercase",
        }}
      />

      <div
        style={{
          position: "relative",
          display: "flex",
          background: white,
          boxShadow: "0 4px 0 rgba(25, 32, 69, 0.3)",
          borderRadius: "999px",
          padding: "4px",
          marginBottom: "12px",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: "4px",
            bottom: "4px",
            left: "4px",
            width: "calc(50% - 4px)",
            borderRadius: "999px",
            background: pink,
            transform: role === "player" ? "translateX(0)" : "translateX(100%)",
            transition: "transform 0.2s ease",
          }}
        />
        {(["player", "spectator"] as const).map((value) => (
          <button
            key={value}
            onClick={() => setRole(value)}
            style={{
              position: "relative",
              flex: 1,
              padding: "12px",
              background: "transparent",
              border: "none",
              fontWeight: "bold",
              fontSize: "1.05rem",
              cursor: "pointer",
              color: "#000000",
              textShadow: "none",
            }}
          >
            {value === "player" ? "Player" : "Spectator"}
          </button>
        ))}
      </div>

      <p style={{ fontSize: "1rem", marginBottom: "20px", minHeight: "1.5em" }}>
        {role === "spectator" ? "Watch the game without playing." : ""}
      </p>

      {error && (
        <div style={{ color: "#ff4444", marginBottom: "16px", fontWeight: "bold" }}>
          {error}
        </div>
      )}

      <button
        onClick={handleJoin}
        disabled={loading}
        style={{
          ...buttonStyle,
          background: pink,
          cursor: loading ? "not-allowed" : "pointer",
          opacity: loading ? 0.5 : 1,
        }}
      >
        {loading ? "Joining..." : role === "spectator" ? "Watch The Game" : "Join The Host"}
      </button>

      <button
        onClick={onBack}
        style={{ ...backButtonStyle, cursor: loading ? "not-allowed" : "pointer" }}
      >
        Back
      </button>
    </div>
  );
}