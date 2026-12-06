import React from "react";

export const pink = "#f673b5";
export const white = "#ffffff";
export const cream = "#fff3d6";
export const navy = "#192045";
export const rainbow =
  "linear-gradient(90deg, #ff6b6b, #ffa94d, #ffe066, #69db7c, #4dabf7, #b197fc)";

export const rainbowSoft =
  "linear-gradient(90deg, rgba(255,107,107,0.88), rgba(255,169,77,0.88), rgba(255,224,102,0.88), rgba(105,219,124,0.88), rgba(77,171,247,0.88), rgba(177,151,252,0.88))";

export const outlineSmall = `
  2px 0 0 #192045,
  1.4px 1.4px 0 #192045,
  0 2px 0 #192045,
  -1.4px 1.4px 0 #192045,
  -2px 0 0 #192045,
  -1.4px -1.4px 0 #192045,
  0 -2px 0 #192045,
  1.4px -1.4px 0 #192045
`;

export const outlineLarge = `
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
`;

export const headingStyle: React.CSSProperties = {
  fontFamily: "Bangers, sans-serif",
  fontWeight: 400,
  fontSize: "clamp(48px, 10vw, 80px)",
  letterSpacing: "0.03em",
  lineHeight: 1.1,
  marginTop: 0,
  marginBottom: "20px",
  color: cream,
  textShadow: outlineLarge,
};

export const subheadingStyle: React.CSSProperties = {
  fontFamily: "Bangers, sans-serif",
  fontWeight: 400,
  fontSize: "clamp(28px, 6vw, 40px)",
  letterSpacing: "0.03em",
  lineHeight: 1.1,
  marginTop: 0,
  marginBottom: "16px",
  color: cream,
  textShadow: outlineSmall,
};

export const subtextStyle: React.CSSProperties = {
  fontFamily: "Nunito, sans-serif",
  fontWeight: 800,
  fontSize: "clamp(1.5rem, 4vw, 2rem)",
  lineHeight: 1.2,
  marginTop: 0,
  marginBottom: "16px",
  color: cream,
  textShadow: outlineSmall,
};

export const buttonStyle: React.CSSProperties = {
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
  color: navy,
  textShadow: "none",
  textAlign: "center",
  textDecoration: "none",
  fontFamily: "Bangers, sans-serif",
  letterSpacing: "0.03em",
  boxShadow: "0 4px 0 rgba(25, 32, 69, 0.3)",
};

export const backButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  background: white,
  width: "30%",
  minWidth: "120px",
  marginLeft: "auto",
  marginRight: "auto",
};

export const subtitleStyle: React.CSSProperties = {
  display: "block",
  fontSize: "0.85rem",
  fontWeight: 700,
  marginTop: "4px",
  fontFamily: "Nunito, sans-serif",
};