import React, { useEffect, useState } from "react";
import Header from "./Header";
import HowToPlayModal from "./HowToPlayModal";
import { DAILY_SHARE_URL, getLinkTarget, isStandalone } from "./dailyUtils";
import { canPromptInstall, isIosDevice, onInstallChange, promptInstall } from "./installPrompt";
type TrueHomeProps = {
  onSelectPassAndPlay: () => void;
  onSelectOnline: () => void;
  onSelectDaily: () => void;
  startInModeChoice?: boolean;
};
const pinkToBlue = "#f673b5";
const blueToPink = "#ffffff";
const rainbow = "linear-gradient(90deg, #ff6b6b, #ffa94d, #ffe066, #69db7c, #4dabf7, #b197fc)";

const buttonStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: "16px",
  marginBottom: "16px",
  borderRadius: "8px",
  fontWeight: 400,
  fontSize: "1.5rem",
  cursor: "pointer",
  border: "none",
  color: "#192045",
  textShadow: "none",
  textAlign: "center",
  textDecoration: "none",
  fontFamily: "Bangers, sans-serif",
  letterSpacing: "0.03em",
  boxShadow: "0 4px 0 rgba(25, 32, 69, 0.3)",
};

const subtitleStyle: React.CSSProperties = {
  display: "block",
  fontSize: "0.85rem",
  fontWeight: "700",
  marginTop: "4px",
  fontFamily: "Nunito, sans-serif",
};

const headingStyle: React.CSSProperties = {
  fontFamily: "Bangers, sans-serif",
  fontWeight: 400,
  fontSize: "clamp(48px, 10vw, 80px)",
  letterSpacing: "0.03em",
  lineHeight: 1.1,
  marginBottom: "20px",
  color: "#fff3d6",
  textShadow: `
    4px 0 0 #192045,
    3.5px 2px 0 #192045,
    2px 3.5px 0 #192045,
    0 4px 0 #192045,
    -2px 3.5px 0 #192045,
    -3.5px 2px 0 #192045,
    -4px 0 0 #192045,
    -3.5px -2px 0 #192045,
    -2px -3.5px 0 #192045,
    0 -4px 0 #192045,
    2px -3.5px 0 #192045,
    3.5px -2px 0 #192045
  `,
};

// True when the app is shown inside another page, such as the Google Site embed.
const isEmbedded = (): boolean => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
};

export default function TrueHome({ onSelectPassAndPlay, onSelectOnline, onSelectDaily, startInModeChoice = false }: TrueHomeProps) {
  const [choosingMode, setChoosingMode] = useState(startInModeChoice);
  const [showRules, setShowRules] = useState(false);
  const [embedded] = useState(() => isEmbedded());
  const [installable, setInstallable] = useState(() => canPromptInstall());
  const [installDismissed, setInstallDismissed] = useState(false);
  // The embed's Download The App button opens this page with ?install=1
  const wantsInstall =
    new URLSearchParams(window.location.search).get("install") === "1";

  useEffect(() => onInstallChange(() => setInstallable(canPromptInstall())), []);

  return (
    <div
      style={{
        padding: "20px",
        maxWidth: "600px",
        margin: "0 auto",
        textAlign: "center",
        fontFamily: "Nunito, sans-serif",
        color: "#fff2cc",
        minHeight: "100vh",
      }}
    >
      <Header />

      {showRules && <HowToPlayModal onClose={() => setShowRules(false)} />}

      {wantsInstall && !embedded && !isStandalone() && !installDismissed && (
        <div
          style={{
            margin: "0 0 24px",
            padding: "16px",
            borderRadius: "12px",
            background: "rgba(0, 0, 0, 0.35)",
            border: "2px solid #7afcff",
            textShadow: "none",
          }}
        >
          <strong style={{ fontSize: "1.2rem" }}>Get the Acrosticism app</strong>
          {installable ? (
            <button
              onClick={async () => {
                const accepted = await promptInstall();
                if (accepted) setInstallDismissed(true);
              }}
              style={{ ...buttonStyle, background: pinkToBlue, marginTop: "12px", marginBottom: "0" }}
            >
              Install App
              <span style={subtitleStyle}>One tap, no app store</span>
            </button>
          ) : (
            <p style={{ margin: "10px 0 0", fontSize: "1rem" }}>
              {isIosDevice()
                ? "Tap the Share button in Safari, then choose Add to Home Screen."
                : "Open your browser menu and choose Install app or Add to Home Screen."}
            </p>
          )}
          <button
            onClick={() => setInstallDismissed(true)}
            style={{
              marginTop: "12px",
              background: "transparent",
              border: "none",
              color: "#fff2cc",
              textDecoration: "underline",
              cursor: "pointer",
              fontFamily: "Nunito, sans-serif",
              fontSize: "0.9rem",
            }}
          >
            Not now
          </button>
        </div>
      )}

      {choosingMode ? (
        <>
          <h1 style={headingStyle}>Choose your play mode.</h1>

          <button
            onClick={onSelectOnline}
            style={{ ...buttonStyle, background: pinkToBlue }}
          >
            Online Mode
            <span style={subtitleStyle}>Everyone on their own device</span>
          </button>

          <button
            onClick={onSelectPassAndPlay}
            style={{
              ...buttonStyle,
              background: blueToPink,
              color: "#192045"
            }}

          >
            Practice Mode
            <span style={subtitleStyle}>Everyone on this device</span>
          </button>

          <button
            onClick={() => setChoosingMode(false)}
            style={{
              ...buttonStyle,
              background: blueToPink,
              width: "30%",
              minWidth: "120px",
              marginLeft: "auto",
              marginRight: "auto",
            }}
          >
            Back
          </button>
        </>
      ) : (
        <>
          <h1
            style={{
              ...headingStyle,
              fontSize: "clamp(2rem, 6vw, 3.25rem)",
              // Break out of the 600px column so the tagline can sit on one line.
              width: "min(920px, calc(100vw - 40px))",
              position: "relative",
              left: "50%",
              transform: "translateX(-50%)",
            }}
          >
          <h1 style={{ ...headingStyle, fontSize: "clamp(2rem, 6vw, 3.25rem)" }}>
            Words are Hard. Acrosticism isn’t.
          </h1>

          <p
            style={{
              fontFamily: "Bangers, sans-serif",
              fontSize: "clamp(28px, 5vw, 40px)",
              letterSpacing: "0.03em",
              marginTop: "0",
              marginBottom: "40px",
              color: "#fff3d6",
              textShadow: `
  2px 0 0 #192045,
  1.4px 1.4px 0 #192045,
  0 2px 0 #192045,
  -1.4px 1.4px 0 #192045,
  -2px 0 0 #192045,
  -1.4px -1.4px 0 #192045,
  0 -2px 0 #192045,
  1.4px -1.4px 0 #192045
`,
            }}
          >
            Ready to Acrosticize?
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "16px",
            }}
          >
            {embedded ? (
              <a
                href={`${DAILY_SHARE_URL}/?install=1`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  ...buttonStyle,
                  background: rainbow,
                  marginBottom: 0,
                }}
              >
                Download The App
                <span style={subtitleStyle}>
                  Play and share on your phone
                </span>
              </a>
            ) : (
              <button
                onClick={onSelectDaily}
                style={{
                  ...buttonStyle,
                  background: rainbow,
                  marginBottom: 0,
                }}
              >
                Acrosticize THIS!
                <span style={subtitleStyle}>
                  Daily Word. Weekly Theme.
                </span>
              </button>
            )}

            <button
              onClick={() => setShowRules(true)}
              style={{
                ...buttonStyle,
                background: pinkToBlue,
                marginBottom: 0,
              }}
            >
              How to Play
              <span style={subtitleStyle}>
                Learn the Rules
              </span>
            </button>

            <button
              onClick={() => setChoosingMode(true)}
              style={{
                ...buttonStyle,
                background: blueToPink,
                color: "#192045",
                marginBottom: 0,
              }}
            >
              Play Now
              <span style={subtitleStyle}>
                Online or Practice Modes
              </span>
            </button>

            <a
              href="https://www.acrosticism.com"
              target={getLinkTarget()}
              rel="noopener noreferrer"
              style={{
                ...buttonStyle,
                background: blueToPink,
                color: "#192045",
                marginBottom: 0,
              }}
            >
              Acrosticism.com
              <span style={subtitleStyle}>
                Visit the Official Website
              </span>
            </a>
          </div>
        </>
      )}
    </div>
  );
}