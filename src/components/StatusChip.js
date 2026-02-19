import React from "react";
import { STATUS } from "../constants/reportConfig";

export default function StatusChip({ code, tiny, statusMap = STATUS }) {
  const m = statusMap[code] || { label: code, color: "#aaa", bg: "#f0f0f0" };
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 3,
        padding: tiny ? "1px 5px" : "2px 7px",
        borderRadius: 100,
        background: m.bg,
        border: `1px solid ${m.color}28`,
        fontSize: tiny ? 10 : 11,
        fontWeight: 500,
        color: '#F2F3F5',
        whiteSpace: "nowrap",
      }}
    >
      <span
        style={{
          width: tiny ? 4 : 5,
          height: tiny ? 4 : 5,
          borderRadius: "50%",
          background: m.color,
          display: "inline-block",
          flexShrink: 0,
        }}
      />
      {m.label}
    </span>
  );
}
