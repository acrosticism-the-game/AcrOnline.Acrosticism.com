import React, { useState } from "react";
import Header from "./Header";
import { containsProfanity } from "./profanity";
import { pink, white, cream, outlineSmall, subheadingStyle, buttonStyle } from "./theme";

type ThemeSelectProps = {
  isJudge: boolean;
  themes: string[];
  wordFilter?: boolean;
  onThemeChosen: (theme: string) => void;
};

export default function ThemeSelect({ isJudge, themes, onThemeChosen, wordFilter = false }: ThemeSelectProps) {
  const [themeMode, setThemeMode] = useState<"random" | "custom">("random");
  const [customTheme, setCustomTheme] = useState("");
  const [error, setError] = useState("");

  const handleConfirm = () => {
    if (themeMode === "random") {
      const randomTheme = themes[Math.floor(Math.random() * themes.length)] || "";
      onThemeChosen(randomTheme);
    } else {
      if (customTheme.trim().length === 0) return;
      if (wordFilter && containsProfanity(customTheme)) {
        setError("Please keep it friendly. That theme has a word that isn't allowed in this game.");
        return;
      }
      onThemeChosen(customTheme.trim());
    }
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
        <h2 style={subheadingStyle}>Waiting for the Judge to choose a theme...</h2>
      </div>
    );
  }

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
      <h1 style={subheadingStyle}>
        You're the Judge!
      </h1>
      <h2
        style={{
          fontFamily: "Nunito, sans-serif",
          fontWeight: 800,
          fontSize: "clamp(1.5rem, 4vw, 2.0rem)",
          lineHeight: 1.2,
          marginTop: 0,
          marginBottom: "20px",
          color: cream,
          textShadow: outlineSmall,
        }}
      >
        Choose a theme for this turn.
      </h2>

      <div
        style={{
          position: "relative",
          display: "flex",
          background: white,
          boxShadow: "0 4px 0 rgba(25, 32, 69, 0.3)",
          borderRadius: "999px",
          padding: "4px",
          marginBottom: "20px",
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
            transform: themeMode === "random" ? "translateX(0)" : "translateX(100%)",
            transition: "transform 0.2s ease",
          }}
        />
        {(["random", "custom"] as const).map((value) => (
          <button
            key={value}
            onClick={() => {
              setThemeMode(value);
              setError("");
            }}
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
            {value === "random" ? "Random Theme" : "Custom Theme"}
          </button>
        ))}
      </div>

      {themeMode === "custom" && (
        <input
          type="text"
          value={customTheme}
          onChange={(e) => {
            setCustomTheme(e.target.value);
            setError("");
          }}
          placeholder="Enter custom theme..."
          style={{
            width: "100%",
            padding: "10px",
            borderRadius: "6px",
            border: "1px solid #ccc",
            marginBottom: "20px",
          }}
        />
      )}

      {error && (
        <div style={{ color: "#ff4444", marginBottom: "16px", fontWeight: "bold" }}>
          {error}
        </div>
      )}

      <button
        onClick={handleConfirm}
        disabled={themeMode === "custom" && customTheme.trim().length === 0}
        style={{
          ...buttonStyle,
          background: pink,
          maxWidth: "360px",
          marginLeft: "auto",
          marginRight: "auto",
          opacity: themeMode === "custom" && customTheme.trim().length === 0 ? 0.5 : 1,
        }}
      >
        Confirm Theme
      </button>
    </div>
  );
}