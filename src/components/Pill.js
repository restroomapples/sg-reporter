import React from "react";

export default function Pill({ label, onRemove, color = "#4A72F5" }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        padding: "2px 8px 2px 8px",
        borderRadius: 100,
        background: color + "14",
        border: `1px solid ${color}30`,
        fontSize: 11.5,
        color,
        fontWeight: 500,
      }}
    >
      {label}
      {onRemove && (
        <button
          onClick={onRemove}
          style={{ background: "none", border: "none", cursor: "pointer", color, fontSize: 10, padding: 0, lineHeight: 1, marginLeft: 2 }}
        >
          ✕
        </button>
      )}
    </span>
  );
}
