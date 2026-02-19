import React from "react";

export default function TypeBadge({ type }) {
  const map = { number: "123", text: "Aa", status: "◉", entity: "⬡", multi_entity: "⬡⬡", date: "↯", boolean: "T/F" };
  return <span style={{ fontSize: 9.5, color: "#9BA5B4", fontWeight: 700, minWidth: 18 }}>{map[type] || "?"}</span>;
}
