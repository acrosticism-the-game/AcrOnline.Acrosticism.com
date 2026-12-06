import React from "react";

type HeaderProps = {
  compact?: boolean;
};

export default function Header({ compact = false }: HeaderProps) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        padding: compact ? "4px 0" : "16px 0",
      }}
    >
      <img
        src="/logo-full-600.png"
        alt="Acrosticism"
        style={{
          width: "100%",
          maxWidth: compact ? "200px" : "400px",
          height: "auto",
        }}
      />
    </div>
  );
}