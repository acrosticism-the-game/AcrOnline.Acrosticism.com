import React from "react";
import Header from "./Header";
import { pink, white, cream, outlineSmall, headingStyle, subtextStyle, buttonStyle } from "./theme";

type PostMatchChoiceProps = {
  isHost: boolean;
  roomId: string;
  onNewMatch: () => void;
  onShowResults: () => void;
};

export default function PostMatchChoice({
  isHost,
  onNewMatch,
  onShowResults,
}: PostMatchChoiceProps) {
  if (!isHost) {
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
        <h2 style={subtextStyle}>Round complete! Waiting for the host to decide what's next...</h2>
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
      <h1 style={headingStyle}>
        Round Complete!
      </h1>

      <button
        onClick={onNewMatch}
        style={{
          ...buttonStyle,
          background: pink,
        }}
      >
        New Round
      </button>

      <button
        onClick={onShowResults}
        style={{
          ...buttonStyle,
          background: white,
        }}
      >
        Show Results Page
      </button>
    </div>
  );
}