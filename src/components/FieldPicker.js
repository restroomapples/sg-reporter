import React, { useState } from "react";
import { sgFetchSchema } from "../api/shotgrid";
import TypeBadge from "./TypeBadge";

export default function FieldPicker({ baseFields, onAdd, used }) {
  const [path, setPath] = useState([]); // [{field, schema:[]}]
  const [currentFields, setCurrentFields] = useState(baseFields);
  const [loadingEntity, setLoadingEntity] = useState(null);
  const [query, setQuery] = useState("");

  const handleFieldClick = (field) => {
    if (!used.has(field.id)) onAdd(field);
  };

  const handleTraverse = async (e, field, entityType) => {
    e.stopPropagation();
    const targetEntity = entityType || field.entity;
    if (!targetEntity) return;
    setLoadingEntity(`${field.id}:${targetEntity}`);
    const sub = await sgFetchSchema(targetEntity);
    setPath((p) => [...p, { field, entityType: targetEntity }]);
    setCurrentFields(
      sub.map((f) => ({
        ...f,
        id: `${field.id}.${targetEntity}.${f.id}`,
        label: f.label,
        _rawId: f.id,
      }))
    );
    setLoadingEntity(null);
    setQuery("");
  };

  const breadcrumb = [{ label: "Shot", id: null }, ...path.map((p) => ({ label: p.entityType, id: p.field.id }))];
  const visibleFields = query.trim()
    ? currentFields.filter((f) => f.label.toLowerCase().includes(query.toLowerCase()) || f.id.toLowerCase().includes(query.toLowerCase()))
    : currentFields;

  return (
    <div style={{ border: "1px solid #DDE1E9", borderRadius: 6, overflow: "hidden", background: "#fff" }}>
      <div style={{ padding: "5px 8px", borderBottom: "1px solid #EEF0F4" }}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search fields…"
          style={{ width: "100%", border: "none", outline: "none", fontSize: 11.5, color: "#2D3748", background: "transparent", boxSizing: "border-box" }}
        />
      </div>
      {path.length > 0 && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            padding: "6px 10px",
            background: "#F7F8FC",
            borderBottom: "1px solid #EEF0F4",
            fontSize: 11,
            color: "#5A6478",
            flexWrap: "wrap",
          }}
        >
          {breadcrumb.map((b, i) => (
            <span key={i} style={{ display: "flex", alignItems: "center", gap: 4 }}>
              {i > 0 && <span style={{ color: "#C5CAD3" }}>›</span>}
              <button
                onClick={() => {
                  setQuery("");
                  if (i === 0) {
                    setPath([]);
                    setCurrentFields(baseFields);
                  } else {
                    setPath((p) => p.slice(0, i));
                  }
                }}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: i === breadcrumb.length - 1 ? "#0A1628" : "#4A72F5",
                  fontSize: 11,
                  fontWeight: i === breadcrumb.length - 1 ? 700 : 400,
                  padding: 0,
                }}
              >
                {b.label}
              </button>
            </span>
          ))}
        </div>
      )}
      <div style={{ maxHeight: 220, overflowY: "auto" }}>
        {visibleFields.map((field) => {
          const isUsed = used.has(field.id);
          const traverseTargets = field.validTypes?.length ? field.validTypes : field.entity ? [field.entity] : [];
          return (
            <div
              key={field.id}
              onClick={() => !isUsed && handleFieldClick(field)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "6px 10px",
                cursor: isUsed ? "default" : "pointer",
                opacity: isUsed ? 0.38 : 1,
                borderBottom: "1px solid #F7F8FC",
                background: loadingEntity?.startsWith(`${field.id}:`) ? "#EEF1FF" : "transparent",
              }}
            >
              <TypeBadge type={field.type} />
              <span style={{ flex: 1, fontSize: 12, color: "#2D3748" }}>{field.label}</span>
              {traverseTargets.length > 0 && !isUsed && (
                <div style={{ display: "flex", alignItems: "center", gap: 3, flexWrap: "wrap", justifyContent: "flex-end" }}>
                  {traverseTargets.map((t) => (
                    <button
                      key={`${field.id}:${t}`}
                      onClick={(e) => handleTraverse(e, field, t)}
                      style={{
                        background: "none",
                        border: "1px solid #DDE1E9",
                        borderRadius: 3,
                        cursor: "pointer",
                        fontSize: 9.5,
                        color: "#8A94A6",
                        padding: "1px 5px",
                        flexShrink: 0,
                      }}
                    >
                      › {t}
                    </button>
                  ))}
                </div>
              )}
              {isUsed && <span style={{ fontSize: 9.5, color: "#B0B8C6" }}>added</span>}
              {loadingEntity?.startsWith(`${field.id}:`) && <span style={{ fontSize: 9.5, color: "#4A72F5" }}>loading…</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
