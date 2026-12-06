import React from "react";
import Header from "./Header";
import { pink, white, cream, outlineSmall, headingStyle, buttonStyle, backButtonStyle } from "./theme";

type OnlineLandingProps = {
  onSelectCreate: () => void;
  onSelectJoin: () => void;
  onBackToHome: () => void;
};

export default function OnlineLanding({ onSelectCreate, onSelectJoin, onBackToHome }: OnlineLandingProps) {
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
      <h1 style={{ ...headingStyle, marginBottom: "40px" }}>
        Play Acrosticism Online
      </h1>

      <button
        onClick={onSelectCreate}
        style={{ ...buttonStyle, background: pink }}
      >
        Be The Host
      </button>

<button
        onClick={onSelectJoin}
        style={{ ...buttonStyle, background: white }}
      >
        Join The Host
      </button>

      <button
        onClick={onBackToHome}
        style={backButtonStyle}
      >
        Go Back
      </button>
    </div>
  );
}