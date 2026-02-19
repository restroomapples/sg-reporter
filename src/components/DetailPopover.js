import React, { useMemo, useState } from "react";
import { getEntityRefs, getFieldVal } from "../utils/reportUtils";

const SG_URL = process.env.REACT_APP_SG_URL;

export default function DetailPopover({ rows, fieldId, displayFieldId, entityType, statusMap, agg, aggLabel, onClose }) {
  const [expandedGroups, setExpandedGroups] = useState(() => new Set());

  const leafRows = useMemo(
    () =>
      rows.map((r, rowIndex) => ({
        rowIndex,
        row: r,
        id: r.id,
        display: getFieldVal(r, displayFieldId || "code"),
        displayRefs: getEntityRefs(r, displayFieldId || "code"),
        val: getFieldVal(r, fieldId),
        valRefs: getEntityRefs(r, fieldId),
        status: r.sg_status_list,
      })),
    [displayFieldId, fieldId, rows]
  );

  const distinctGroups = useMemo(() => {
    if (agg !== "Count Distinct") return [];
    const groupMap = new Map();
    leafRows.forEach((leaf) => {
      const refs = getEntityRefs(leaf.row, fieldId);
      if (refs.length > 0) {
        const uniqRefs = [...new Map(refs.map((ref) => [`${ref.type}:${ref.id}`, ref])).values()];
        uniqRefs.forEach((ref) => {
          const key = `entity:${ref.type}:${ref.id}`;
          const current = groupMap.get(key) || { key, label: ref.name || String(ref.id), count: 0, type: ref.type, id: ref.id, leaves: [] };
          current.count += 1;
          current.leaves.push(leaf);
          groupMap.set(key, current);
        });
        return;
      }

      const keys = Object.keys(leaf.row).filter((k) => (k === fieldId || k.startsWith(`${fieldId}.`)) && !k.endsWith(".id") && !k.endsWith(".type"));
      const rowVals = [...new Set(keys.map((k) => leaf.row[k]).filter((v) => v !== null && v !== undefined && String(v).trim() !== ""))];
      if (rowVals.length === 0) {
        const key = "__empty__";
        const current = groupMap.get(key) || { key, label: "(empty)", count: 0, leaves: [] };
        current.count += 1;
        current.leaves.push(leaf);
        groupMap.set(key, current);
        return;
      }
      rowVals.forEach((value) => {
        const text = String(value);
        const key = `value:${text}`;
        const current = groupMap.get(key) || { key, label: text, count: 0, leaves: [] };
        current.count += 1;
        current.leaves.push(leaf);
        groupMap.set(key, current);
      });
    });
    return [...groupMap.values()].sort((a, b) => (b.count - a.count) || a.label.localeCompare(b.label));
  }, [agg, fieldId, leafRows]);

  const isDistinctMode = agg === "Count Distinct";
  const headerTitle = isDistinctMode
    ? `${aggLabel || fieldId || "Value"} Distinct Values (${distinctGroups.length})`
    : `Records (${rows.length})`;

  const toggleGroup = (groupKey) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  };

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
          <span style={{ fontWeight: 700, fontSize: 13, color: "#0A1628" }}>{headerTitle}</span>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "#8A94A6", fontSize: 16 }}>
            ✕
          </button>
        </div>
        <div style={{ overflowY: "auto", padding: "8px 0" }}>
          {isDistinctMode
            ? distinctGroups.map((g) => (
                <div key={g.key} style={{ borderBottom: "1px solid #F1F4FA" }}>
                  <button
                    onClick={() => toggleGroup(g.key)}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "8px 16px",
                      justifyContent: "space-between",
                      background: "#FAFBFE",
                      border: "none",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                      <span style={{ color: "#5A6478", fontSize: 11, width: 14, textAlign: "center" }}>
                        {expandedGroups.has(g.key) ? "▾" : "▸"}
                      </span>
                      <span style={{ fontFamily: "monospace", fontSize: 12, color: "#0A1628", fontWeight: 700, textAlign: "left", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {g.label}
                      </span>
                    </div>
                    <span style={{ fontSize: 11.5, color: "#5A6478" }}>{g.count} row{g.count === 1 ? "" : "s"}</span>
                  </button>
                  {expandedGroups.has(g.key) &&
                    g.leaves.map((v) => (
                      <div
                        key={`${g.key}:leaf:${v.rowIndex}`}
                        style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 16px 7px 30px", borderTop: "1px solid #F7F8FC", justifyContent: "space-between" }}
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
                      </div>
                    ))}
                </div>
              ))
            : leafRows.map((v, i) => (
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
