import React from "react";
import { getEntityRefs, getFieldVal } from "../utils/reportUtils";

const SG_URL = process.env.REACT_APP_SG_URL;

export default function DetailPopover({ rows, fieldId, displayFieldId, entityType, statusMap, onClose }) {
  const vals = rows.map((r) => ({
    id: r.id,
    display: getFieldVal(r, displayFieldId || "code"),
    displayRefs: getEntityRefs(r, displayFieldId || "code"),
    val: getFieldVal(r, fieldId),
    valRefs: getEntityRefs(r, fieldId),
    status: r.sg_status_list,
  }));
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center" }} onClick={onClose}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(10,22,40,0.4)" }} />
      <div
        style={{
          position: "relative",
          background: "#fff",
          borderRadius: 10,
          boxShadow: "0 20px 60px rgba(0,0,0,0.25)",
          width: 420,
          maxHeight: "70vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ padding: "12px 16px", borderBottom: "1px solid #EEF0F4", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontWeight: 700, fontSize: 13, color: "#0A1628" }}>Records ({rows.length})</span>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "#8A94A6", fontSize: 16 }}>
            ✕
          </button>
        </div>
        <div style={{ overflowY: "auto", padding: "8px 0" }}>
          {vals.map((v, i) => (
            <div
              key={i}
              style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 16px", borderBottom: "1px solid #F7F8FC", justifyContent: "space-between" }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <span style={{ fontFamily: "monospace", fontSize: 12, color: "#0A1628", fontWeight: 600 }}>
                  {v.displayRefs.length > 0 ? (
                    v.displayRefs.map((r, idx) => (
                      <React.Fragment key={`${r.type}:${r.id}:${idx}`}>
                        <a href={`${SG_URL}/detail/${r.type}/${r.id}`} target="_blank" rel="noreferrer noopener" style={{ color: "#4A72F5", textDecoration: "none" }}>
                          {r.name}
                        </a>
                        {idx < v.displayRefs.length - 1 ? ", " : ""}
                      </React.Fragment>
                    ))
                  ) : (
                    v.display ?? "—"
                  )}
                </span>
                <span style={{ fontFamily: "monospace", fontSize: 10.5, color: "#7A8394" }}>
                  ID:{" "}
                  {v.id && entityType ? (
                    <a
                      href={`${SG_URL}/detail/${entityType}/${v.id}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      style={{ color: "#4A72F5", textDecoration: "none", fontWeight: 600 }}
                    >
                      {v.id}
                    </a>
                  ) : (
                    v.id ?? "—"
                  )}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {v.valRefs.length > 0 ? (
                  <span style={{ fontSize: 11.5, color: "#5A6478" }}>
                    {v.valRefs.map((r, idx) => (
                      <React.Fragment key={`${r.type}:${r.id}:val:${idx}`}>
                        <a href={`${SG_URL}/detail/${r.type}/${r.id}`} target="_blank" rel="noreferrer noopener" style={{ color: "#4A72F5", textDecoration: "none" }}>
                          {r.name}
                        </a>
                        {idx < v.valRefs.length - 1 ? ", " : ""}
                      </React.Fragment>
                    ))}
                  </span>
                ) : (
                  v.val !== null && <span style={{ fontSize: 11.5, color: "#5A6478" }}>{String(v.val)}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
