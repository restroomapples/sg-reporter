import React from "react";

export default function ProgressBar({ pct }) {
  const c = pct >= 90 ? "#22A665" : pct >= 60 ? "#D4830A" : pct >= 30 ? "#2B7FE0" : "#B04040";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
      <div style={{ flex: 1, height: 5, background: "#ECEEF2", borderRadius: 100, overflow: "hidden", minWidth: 60 }}>
        <div style={{ width: `${Math.min(pct, 100)}%`, height: "100%", background: c, borderRadius: 100, transition: "width 0.5s" }} />
      </div>
      <span style={{ fontSize: 11.5, fontWeight: 700, color: c, minWidth: 30, textAlign: "right" }}>{pct}%</span>
    </div>
  );
}
