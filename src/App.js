import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sgFetchData, sgFetchProjects, sgFetchSchema, sgFetchStatuses } from "./api/shotgrid";
import DetailPopover from "./components/DetailPopover";
import FieldPicker from "./components/FieldPicker";
import Pill from "./components/Pill";
import ProgressBar from "./components/ProgressBar";
import StatusChip from "./components/StatusChip";
import TypeBadge from "./components/TypeBadge";
import { AGGS, STATUS, TD, TH } from "./constants/reportConfig";
import { applyAgg, applyConditions, buildGroups, flattenGroups, getEntityRefs, getFieldVal } from "./utils/reportUtils";

const SG_URL = process.env.REACT_APP_SG_URL;

const pickEntityDisplayField = (fields = []) =>
  fields.find((f) => f.isDisplay) ||
  fields.find((f) => ["code", "content", "name"].includes(f.id)) ||
  fields.find((f) => f.type === "text") ||
  fields[0] ||
  { id: "code", label: "Code", type: "text" };
const TEMPLATE_STORAGE_KEY = "sg_report_templates_v1";

const readTemplates = () => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(TEMPLATE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeTemplates = (templates) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(templates));
};
const isVarianceAgg = (agg) => agg === "Variance (A-B)" || agg === "Variance % ((A-B)/B)" || agg === "Ratio (A/B)";
const getOpsForField = (fieldType) =>
  fieldType === "multi_entity" || fieldType === "entity"
    ? ["type is", "type is not", "is", "is not", "contains", "is empty", "is not empty"]
    : fieldType === "boolean"
      ? ["is true", "is false", "is empty", "is not empty"]
      : ["is", "is not", "contains", "greater than", "less than", "is empty", "is not empty"];

const opNeedsValue = (op) => !["is empty", "is not empty", "is true", "is false"].includes(op);

export default function SGReportBuilder() {
  // ── Core state
  const [project, setProject]             = useState(null);
  const [projects, setProjects]           = useState([]);
  const [entityType, setEntityType]       = useState("Shot");
  const [schema, setSchema]               = useState([]);
  const [schemaLoading, setSchemaLoading] = useState(true);
  const [rawData, setRawData]             = useState([]);
  const [dataLoading, setDataLoading]     = useState(false);
  const [refreshKey, setRefreshKey]       = useState(0);
  const [limit, setLimit]                 = useState(500);
  const [statusMap, setStatusMap]         = useState(STATUS);
  const [templateMsg, setTemplateMsg]     = useState("");
  const [templates, setTemplates]         = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [pendingTemplateConfig, setPendingTemplateConfig] = useState(null);
  const pendingTemplateRef = useRef(null);

  // ── Builder state
  const [groupFields, setGroupFields]     = useState([]);
  const [aggFields, setAggFields]         = useState([]);
  const [filters, setFilters]             = useState([]);
  const [displayGroupFields, setDisplayGroupFields] = useState([]); // fields to show in group rows
  const [displayDetailFields, setDisplayDetailFields] = useState([]); // fields to show in leaf detail rows

  // ── Table state
  const [expanded, setExpanded]           = useState(new Set());
  const [sortState, setSortState]         = useState({ col: null, dir: "asc" });
  const [detailSort, setDetailSort]       = useState({ fieldId: null, dir: "asc" });
  const [popover, setPopover]             = useState(null); // { rows, fieldId }
  const [expandedAgg, setExpandedAgg]     = useState(null); // _colId of expanded card
  const [condFieldTarget, setCondFieldTarget] = useState(null); // { aggIndex, condIndex }
  const [extraConditionFields, setExtraConditionFields] = useState([]);
  const [activePanel, setActivePanel]     = useState("group"); // group | agg | filter
  const [editingAggLabel, setEditingAggLabel] = useState(null); // { colId, value }
  const aggIdRef = useRef(1);

  // ── Fetch projects on mount
  useEffect(() => {
    sgFetchProjects().then(projs => {
      setProjects(projs);
      if (projs.length > 0) setProject(projs[0]);
    });
  }, []);

  useEffect(() => {
    setTemplates(readTemplates());
  }, []);

  useEffect(() => {
    pendingTemplateRef.current = pendingTemplateConfig;
  }, [pendingTemplateConfig]);

  // ── Status map: fetch once, keep fallback if backend is unavailable
  useEffect(() => {
    sgFetchStatuses().then((map) => {
      if (map && Object.keys(map).length > 0) setStatusMap(map);
    });
  }, []);

  const statusFieldIds = useMemo(
    () => new Set(schema.filter((f) => f.type === "status").map((f) => f.id)),
    [schema]
  );
  const statusCodeByLabel = useMemo(() => {
    const map = {};
    Object.entries(statusMap).forEach(([code, meta]) => {
      if (meta?.label) map[meta.label] = code;
    });
    return map;
  }, [statusMap]);
  const conditionFields = useMemo(() => {
    const out = [];
    const seen = new Set();
    [...schema, ...aggFields, ...groupFields, ...displayGroupFields, ...displayDetailFields, ...filters.map((f) => f.field), ...extraConditionFields].forEach((f) => {
      if (!f?.id || seen.has(f.id)) return;
      seen.add(f.id);
      out.push(f);
    });
    return out;
  }, [schema, aggFields, groupFields, displayGroupFields, displayDetailFields, filters, extraConditionFields]);
  const conditionFieldMap = useMemo(() => {
    const map = new Map();
    conditionFields.forEach((f) => map.set(f.id, f));
    return map;
  }, [conditionFields]);
  const entityDisplayField = useMemo(() => pickEntityDisplayField(schema), [schema]);
  const entityDisplayFieldId = entityDisplayField?.id || "code";
  const mandatoryDetailFields = useMemo(() => {
    const idField = schema.find((f) => f.id === "id") || { id: "id", label: "ID", type: "number" };
    return [entityDisplayField, idField];
  }, [entityDisplayField, schema]);
  const detailColumns = useMemo(() => {
    const out = [];
    const seen = new Set();
    [...mandatoryDetailFields, ...displayDetailFields].forEach((f) => {
      if (!f?.id || seen.has(f.id)) return;
      seen.add(f.id);
      out.push(f);
    });
    return out;
  }, [mandatoryDetailFields, displayDetailFields]);
  const PINNED_DISPLAY_W = 180;
  const PINNED_ID_W = 120;
  const PINNED_LEAF_LABEL_W = 220;

  const applyTemplateConfig = (config, schemaFields = schema) => {
    if (!config) return;
    const byId = new Map((schemaFields || []).map((f) => [f.id, f]));
    const rebindField = (f) => (f?.id ? (byId.get(f.id) || f) : f);
    const normalizeOp = (fieldType, op) => {
      const ops = getOpsForField(fieldType);
      return ops.includes(op) ? op : ops[0];
    };

    setGroupFields((config.groupFields || []).map(rebindField));
    setDisplayGroupFields((config.displayGroupFields || []).map(rebindField));
    setDisplayDetailFields((config.displayDetailFields || []).map(rebindField));
    setAggFields(
      (config.aggFields || []).map((agg) => {
        const nextField = agg?.id ? (byId.get(agg.id) || agg) : agg;
        const conditions = (agg.conditions || []).map((c) => {
          const condField = byId.get(c.field);
          const op = normalizeOp(condField?.type, c.op);
          return { ...c, field: condField?.id || c.field, op, value: opNeedsValue(op) ? c.value : "" };
        });
        return { ...agg, ...nextField, conditions };
      })
    );
    setFilters(
      (config.filters || []).map((flt) => {
        const field = rebindField(flt.field);
        const op = normalizeOp(field?.type, flt.op);
        return { ...flt, field, op, value: opNeedsValue(op) ? flt.value : "" };
      })
    );
    setLimit(typeof config.limit === "number" ? config.limit : 500);
  };
  const switchEntityType = (nextEntityType) => {
    if (!nextEntityType || nextEntityType === entityType) return;
    // Clear entity-specific builder state so we don't carry invalid field refs across schemas.
    setGroupFields([]);
    setAggFields([]);
    setFilters([]);
    setDisplayGroupFields([]);
    setDisplayDetailFields([]);
    setExtraConditionFields([]);
    setExpandedAgg(null);
    setCondFieldTarget(null);
    setEntityType(nextEntityType);
  };

  // ── Schema: fetch on mount
  useEffect(() => {
    setSchemaLoading(true);
    sgFetchSchema(entityType).then(fields => {
      setSchema(fields);
      setSchemaLoading(false);
      const seqField    = fields.find(f => f.id === "sg_sequence");
      const statusField = fields.find(f => f.id === "sg_status_list");
      const displayField = pickEntityDisplayField(fields);
      const assignedField = fields.find(f => f.id === "assigned_users");

      const pending = pendingTemplateRef.current;
      if (pending) {
        applyTemplateConfig(pending, fields);
        setPendingTemplateConfig(null);
      } else {
        if (seqField) setGroupFields([seqField]);
        if (statusField) setAggFields([
          { ...statusField, _colId: "agg_done",   agg: "Count", conjunction: "AND", conditions: [{ field: "sg_status_list", op: "is", value: "Final" }],  label: "Status", customLabel: "Final" },
          { ...statusField, _colId: "agg_omt",    agg: "Count", conjunction: "AND", conditions: [{ field: "sg_status_list", op: "is", value: "Omitted" }],  label: "Status", customLabel: "Omitted" },
          { ...statusField, _colId: "agg_active", agg: "Count", conjunction: "AND", conditions: [{ field: "sg_status_list", op: "is not", value: "Omitted" }], label: "Status", customLabel: "Active" },
          { ...statusField, _colId: "agg_pct",    agg: "% of Total", conjunction: "AND", conditions: [], label: "Status", customLabel: "% Done" },
        ]);
        
        // Seed detail fields with useful defaults
        const detailFields = [];
        if (displayField) detailFields.push(displayField);
        if (statusField) detailFields.push(statusField);
        if (assignedField) detailFields.push(assignedField);
        setDisplayDetailFields(detailFields);
      }
    });
  }, [entityType]);

  // ── Collect all field IDs needed by the current config (stable string for effect dep)
  const neededFieldsKey = useMemo(() => {
    const ids = new Set([entityDisplayFieldId, "id", "sg_status_list",
      ...groupFields.map(f => f.id),
      ...aggFields.map(f => f.id),
      ...aggFields.flatMap((f) => (f.conditions || []).map((c) => c.field)).filter(Boolean),
      ...displayGroupFields.map(f => f.id),
      ...displayDetailFields.map(f => f.id),
      ...filters.map(f => f?.field?.id).filter(Boolean),
    ]);
    return [...ids].sort().join(",");
  }, [entityDisplayFieldId, groupFields, aggFields, displayGroupFields, displayDetailFields, filters]);

  const backendFilters = useMemo(
    () =>
      filters
        .filter((f) => f?.field?.id)
        .map((f) => ({ field: f.field.id, op: f.op, value: f.value ?? "" })),
    [filters]
  );

  // ── Data: fetch on project/entity change, manual refresh, or field config change
  useEffect(() => {
    if (!project) return;
    setDataLoading(true);
    const fields = neededFieldsKey.split(",").filter(Boolean);
    sgFetchData({ entityType, projectId: project.id, fields, filters: backendFilters, limit }).then(rows => {
      setRawData(rows);
      setDataLoading(false);
    });
  }, [project, entityType, refreshKey, neededFieldsKey, backendFilters, limit]);

  // ── Apply report-level filters to fetched rows
  const filteredData = useMemo(
    () =>
      applyConditions(
        rawData,
        backendFilters,
        "AND",
        { statusMap, statusFields: statusFieldIds }
      ),
    [rawData, backendFilters, statusMap, statusFieldIds]
  );

  // ── Auto-expand top level
  useEffect(() => {
    const groups = buildGroups(filteredData, groupFields);
    setExpanded(new Set(groups.map(g => g.key)));
  }, [filteredData, groupFields]);

  // ── Derived data
  const groups      = useMemo(() => buildGroups(filteredData, groupFields), [filteredData, groupFields]);
  const totalRows   = filteredData.length;

  // ── Filter helpers
  const filterId = useRef(1);
  const addFilterForField = (field) => {
    if (!field?.id) return;
    setFilters((p) => [...p, { id: filterId.current++, field, op: field.type === "boolean" ? "is true" : "is", value: "" }]);
  };
  const addFilter = () => {
    const f = schema[0];
    if (!f) return;
    addFilterForField(f);
  };

  const sortCol = sortState.col;
  const sortDir = sortState.dir;

  // ── Sort handler
  const handleSort = (col) => {
    setSortState((prev) =>
      prev.col === col
        ? { col, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { col, dir: "asc" }
    );
  };
  const handleDetailSort = (fieldId) => {
    setDetailSort((prev) =>
      prev.fieldId === fieldId
        ? { fieldId, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { fieldId, dir: "asc" }
    );
  };

  const addVarianceAggregation = () => {
    setAggFields((p) => {
      const selectable = [
        { _colId: "__count__", agg: "Count" },
        ...p.filter((x) => !isVarianceAgg(x.agg)).map((x, idx) => ({ _colId: x._colId || `agg_${x.id || "field"}_${idx}`, agg: x.agg })),
      ];
      const a = selectable[0]?._colId || null;
      const b = selectable.find((x) => x._colId !== a)?._colId || null;
      return [
        ...p,
        {
          id: "__variance__",
          type: "number",
          label: "Variance",
          customLabel: "Variance",
          _colId: `agg_variance_${Date.now()}_${aggIdRef.current++}`,
          agg: "Variance (A-B)",
          conjunction: "AND",
          conditions: [],
          varianceA: a,
          varianceB: b,
        },
      ];
    });
  };
  const addCountAggregation = () => {
    setAggFields((p) => [
      ...p,
      {
        _colId: `agg_count_${Date.now()}_${aggIdRef.current++}`,
        id: null,
        type: "number",
        label: "Count",
        customLabel: "Count",
        agg: "Count",
        conjunction: "AND",
        conditions: [],
      },
    ]);
  };
  const duplicateAggregation = useCallback((index) => {
    setAggFields((prev) => {
      const source = prev[index];
      if (!source) return prev;
      const copyId = `agg_${source.id || "field"}_${Date.now()}_${aggIdRef.current++}`;
      const copy = {
        ...source,
        _colId: copyId,
        customLabel: source.customLabel ? `${source.customLabel} Copy` : `${source.label || "Aggregation"} Copy`,
        conditions: (source.conditions || []).map((cond) => ({ ...cond })),
      };
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
  }, []);

  const updateAggCustomLabel = useCallback((colId, nextLabel) => {
    if (!colId || colId === "__count__") return;
    setAggFields((prev) =>
      prev.map((field, idx) => {
        const fieldColId = field._colId || `agg_${field.id || "field"}_${idx}`;
        return fieldColId === colId ? { ...field, customLabel: nextLabel } : field;
      })
    );
  }, []);

  const commitAggLabelEdit = useCallback(() => {
    if (!editingAggLabel?.colId) return;
    updateAggCustomLabel(editingAggLabel.colId, editingAggLabel.value || "");
    setEditingAggLabel(null);
  }, [editingAggLabel, updateAggCustomLabel]);

  // ── All agg columns including built-in count + user-defined
  const aggCols = useMemo(() => {
    const cols = [{ id: "__count__", _colId: "__count__", label: "Count", agg: "Count", type: "number", conditions: [] }];
    const seen = new Set(["__count__"]);
    aggFields.forEach((f, idx) => {
      if (f.id === "__count__") return;
      let colId = f._colId || `agg_${f.id || "field"}_${idx}`;
      if (seen.has(colId)) colId = `${colId}_${idx}`;
      seen.add(colId);
      cols.push({ ...f, _colId: colId });
    });
    return cols;
  }, [aggFields]);

  // ── Render cell value
  const getAggNumericValue = useCallback(function calcAggNumericValue(nodeRows, allRows, col, visited = new Set()) {
    if (!col) return null;
    const key = col._colId || col.id;
    if (visited.has(key)) return null;
    const nextVisited = new Set(visited);
    nextVisited.add(key);

    const filteredRows = applyConditions(nodeRows, col.conditions, col.conjunction, { statusMap, statusFields: statusFieldIds });
    const filteredAllRows = applyConditions(allRows, col.conditions, col.conjunction, { statusMap, statusFields: statusFieldIds });

    if (col._colId === "__count__") return filteredRows.length;

    if (isVarianceAgg(col.agg)) {
      const aCol = aggCols.find((c) => c._colId === col.varianceA);
      const bCol = aggCols.find((c) => c._colId === col.varianceB);
      const a = calcAggNumericValue(nodeRows, allRows, aCol, nextVisited);
      const b = calcAggNumericValue(nodeRows, allRows, bCol, nextVisited);
      if (typeof a !== "number" || typeof b !== "number") return null;
      if (col.agg === "Variance % ((A-B)/B)") {
        if (b === 0) return null;
        return ((a - b) / b) * 100;
      }
      if (col.agg === "Ratio (A/B)") {
        if (b === 0) return null;
        return a / b;
      }
      return a - b;
    }

    if (col.agg === "% of Total") {
      if (col.type === "status") {
        const finalCode = statusCodeByLabel.Final || "fin";
        const omittedCode = statusCodeByLabel.Omitted || "omt";
        const done = filteredRows.filter((r) => {
          const v = getFieldVal(r, col.id);
          return v === finalCode || statusMap[v]?.label === "Final";
        }).length;
        const omitted = filteredRows.filter((r) => {
          const v = getFieldVal(r, col.id);
          return v === omittedCode || statusMap[v]?.label === "Omitted";
        }).length;
        const active = filteredRows.length - omitted;
        return active > 0 ? Math.round((done / active) * 100) : 0;
      }
      const groupVal = applyAgg(filteredRows, col.id, "Sum");
      const totalVal = applyAgg(filteredAllRows, col.id, "Sum");
      if (typeof groupVal !== "number" || !totalVal) return null;
      return (groupVal / totalVal) * 100;
    }

    const val = applyAgg(filteredRows, col.id, col.agg);
    return typeof val === "number" ? val : null;
  }, [aggCols, statusCodeByLabel, statusFieldIds, statusMap]);

  const renderAggCell = (node, col, allRows) => {
    // Apply per-aggregation conditions to narrow the row set
    const filteredRows    = applyConditions(node.rows, col.conditions, col.conjunction, { statusMap, statusFields: statusFieldIds });

    if (col._colId === "__count__") {
      return (
        <button onClick={() => setPopover({ rows: node.rows, fieldId: entityDisplayFieldId })}
          style={{ background:"none", border:"none", cursor:"pointer", color:"#4A72F5",
            fontWeight:700, fontSize:12.5, textDecoration:"underline dotted", padding:0 }}>
          {node.rows.length}
        </button>
      );
    }

    const agg = col.agg;

    // % of Total — with conditions applied to both numerator and denominator
    if (agg === "% of Total") {
      if (col.type === "status") {
        const pct = getAggNumericValue(node.rows, allRows, col) ?? 0;
        return <ProgressBar pct={pct}/>;
      }
      const pct = getAggNumericValue(node.rows, allRows, col);
      if (typeof pct !== "number") return "—";
      return `${pct.toFixed(1)}%`;
    }

    if (isVarianceAgg(agg)) {
      const variance = getAggNumericValue(node.rows, allRows, col);
      return (
        <span style={{ fontVariantNumeric:"tabular-nums" }}>
          {typeof variance === "number"
            ? (agg === "Variance % ((A-B)/B)" ? `${variance.toFixed(1)}%` : agg === "Ratio (A/B)" ? variance.toFixed(3) : variance)
            : "—"}
        </span>
      );
    }

    const val = applyAgg(filteredRows, col.id, agg);

    // Clickable count — popover shows only the condition-filtered records
    if (agg === "Count" || agg === "Count Distinct") {
      return (
        <button onClick={() => setPopover({ rows: filteredRows, fieldId: col.id, agg: col.agg, aggLabel: col.customLabel || col.label })}
          style={{ background:"none", border:"none", cursor:"pointer", color:"#4A72F5",
            fontWeight:600, fontSize:12.5, textDecoration:"underline dotted", padding:0 }}>
          {val}
        </button>
      );
    }

    return <span style={{ fontVariantNumeric:"tabular-nums" }}>{val}</span>;
  };

  const sortedGroups = useMemo(() => {
    if (!sortCol) return groups;
    const sortAggCol = sortCol.startsWith("agg:") ? aggCols.find((c) => c._colId === sortCol.replace("agg:", "")) : null;
    const sortDisplayFieldId = sortCol.startsWith("display:") ? sortCol.replace("display:", "") : null;
    const sortGroupLabel = sortCol === "group:label";
    if (!sortAggCol && !sortDisplayFieldId && !sortGroupLabel) return groups;

    const compareNodes = (a, b) => {
      let av;
      let bv;
      if (sortAggCol) {
        av = getAggNumericValue(a.rows, filteredData, sortAggCol);
        bv = getAggNumericValue(b.rows, filteredData, sortAggCol);
      } else if (sortDisplayFieldId) {
        av = getFieldVal(a.rows[0] || {}, sortDisplayFieldId);
        bv = getFieldVal(b.rows[0] || {}, sortDisplayFieldId);
      } else {
        av = a.label;
        bv = b.label;
      }
      if (typeof av === "number" && typeof bv === "number") {
        return sortDir === "asc" ? av - bv : bv - av;
      }
      const as = String(av ?? "");
      const bs = String(bv ?? "");
      return sortDir === "asc" ? as.localeCompare(bs) : bs.localeCompare(as);
    };

    const sortTree = (nodes) =>
      nodes
        .map((n) => ({ ...n, children: sortTree(n.children || []) }))
        .sort(compareNodes);

    return sortTree(groups);
  }, [groups, sortCol, sortDir, aggCols, filteredData, getAggNumericValue]);

  useEffect(() => {
    if (!editingAggLabel?.colId) return;
    if (!aggCols.some((col) => col._colId === editingAggLabel.colId)) {
      setEditingAggLabel(null);
    }
  }, [aggCols, editingAggLabel]);

  const flatRows = useMemo(() => flattenGroups(sortedGroups, expanded), [sortedGroups, expanded]);

  const renderFieldContent = (row, field, { tinyStatus = false } = {}) => {
    const val = getFieldVal(row, field.id);

    if (field.type === "status" && statusMap[val]) {
      return <StatusChip code={val} tiny={tinyStatus} statusMap={statusMap} />;
    }

    if (field.id === "id" && val) {
      return (
        <a href={`${SG_URL}/detail/${entityType}/${val}`} target="_blank" rel="noreferrer noopener" style={{ color: "#4A72F5", textDecoration: "none", fontWeight: 600 }}>
          {val}
        </a>
      );
    }

    if (field.type === "entity" || field.type === "multi_entity") {
      const refs = getEntityRefs(row, field.id);
      if (refs.length) {
        return (
          <span>
            {refs.map((r, idx) => (
              <React.Fragment key={`${r.type}:${r.id}:${idx}`}>
                <a href={`${SG_URL}/detail/${r.type}/${r.id}`} target="_blank" rel="noreferrer noopener" style={{ color: "#4A72F5", textDecoration: "none" }}>
                  {r.name}
                </a>
                {idx < refs.length - 1 ? ", " : ""}
              </React.Fragment>
            ))}
          </span>
        );
      }
    }

    return <span>{val ?? "—"}</span>;
  };

  const handleSaveTemplate = () => {
    const name = window.prompt("Template name");
    if (!name || !name.trim()) return;
    const template = {
      id: `tpl_${Date.now()}`,
      name: name.trim(),
      entityType,
      createdAt: new Date().toISOString(),
      config: {
        groupFields,
        aggFields,
        filters,
        displayGroupFields,
        displayDetailFields,
        limit,
      },
    };
    const next = [...templates, template];
    setTemplates(next);
    writeTemplates(next);
    setSelectedTemplateId(template.id);
    setTemplateMsg(`Template saved: ${template.name}`);
  };

  const handleLoadTemplate = () => {
    const tpl = templates.find((t) => t.id === selectedTemplateId);
    if (!tpl) return;
    if (tpl.entityType !== entityType) {
      setPendingTemplateConfig(tpl.config);
      switchEntityType(tpl.entityType);
    } else {
      applyTemplateConfig(tpl.config, schema);
    }
    setTemplateMsg(`Template loaded: ${tpl.name}`);
  };

  const handleDeleteTemplate = () => {
    const tpl = templates.find((t) => t.id === selectedTemplateId);
    if (!tpl) return;
    const next = templates.filter((t) => t.id !== tpl.id);
    setTemplates(next);
    writeTemplates(next);
    setSelectedTemplateId("");
    setTemplateMsg(`Template deleted: ${tpl.name}`);
  };

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div style={{ fontFamily:"'DM Sans', system-ui, sans-serif", background:"#ECEEF2", height:"100vh",
      display:"flex", flexDirection:"column", color:"#1C2230", fontSize:13, overflow:"hidden" }}>

      {/* ── HEADER */}
      <header style={{ background:"#fff", borderBottom:"1px solid #DDE1E9", padding:"10px 20px",
        display:"flex", alignItems:"center", gap:16, flexShrink:0 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <div style={{ width:32, height:32, borderRadius:7, background:"#0A1628",
            display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
              <path d="M12 2L3 7v10l9 5 9-5V7L12 2z" stroke="#4A90D9" strokeWidth="1.8"/>
              <path d="M12 2v20M3 7l9 5 9-5" stroke="#4A90D9" strokeWidth="1.4"/>
            </svg>
          </div>
          <div>
            <div style={{ fontWeight:700, fontSize:14, color:"#0A1628" }}>SG Report Builder</div>
            <div style={{ fontSize:11, color:"#8A94A6" }}>
              {entityType} · schema {schemaLoading ? "loading…" : `${schema.length} fields`}
            </div>
          </div>
        </div>

        {/* Entity type selector */}
        <div style={{ display:"flex", alignItems:"center", gap:6 }}>
          <span style={{ fontSize:10.5, fontWeight:700, color:"#8A94A6", letterSpacing:"0.05em" }}>ENTITY</span>
          <select value={entityType} onChange={e => switchEntityType(e.target.value)}
            style={{ border:"1.5px solid #BDD0FF", borderRadius:5, padding:"4px 10px",
              fontSize:13, fontWeight:600, color:"#0A1628", background:"#F0F4FF", cursor:"pointer", outline:"none" }}>
            {["Shot", "Task", "Sequence"].map(e => <option key={e}>{e}</option>)}
          </select>
        </div>

        {/* Project selector — always required */}
        <div style={{ display:"flex", alignItems:"center", gap:6 }}>
          <span style={{ fontSize:10.5, fontWeight:700, color:"#8A94A6", letterSpacing:"0.05em" }}>PROJECT</span>
          <select
            value={project?.id || ""}
            onChange={e => setProject(projects.find(p => p.id === Number(e.target.value)))}
            disabled={!projects.length}
            style={{ border:"1.5px solid #4A72F5", borderRadius:5, padding:"4px 10px",
              fontSize:13, fontWeight:600, color:"#0A1628", background:"#F0F4FF", cursor:"pointer", outline:"none" }}>
            {!projects.length && <option value="">Loading projects...</option>}
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>

        <div style={{ marginLeft:"auto", display:"flex", alignItems:"center", gap:8 }}>
          <div style={{ width:7, height:7, borderRadius:"50%",
            background: dataLoading?"#D4830A":"#22A665", transition:"background 0.3s" }}/>
          <span style={{ fontSize:11.5, color:"#7A8394" }}>
            {dataLoading ? "Loading…" : `${totalRows} records`}
          </span>
          <label style={{ display:"flex", alignItems:"center", gap:4, fontSize:11.5, color:"#7A8394" }}>
            Limit
            <input
              type="number"
              min={0}
              step={100}
              value={limit}
              onChange={e => setLimit(Math.max(0, parseInt(e.target.value) || 0))}
              style={{ width:60, border:"1px solid #DDE1E9", borderRadius:4, padding:"3px 6px",
                fontSize:11.5, color:"#0A1628", background:"#fff", outline:"none", textAlign:"right" }}
            />
          </label>
          <button onClick={() => setRefreshKey(k => k + 1)} disabled={dataLoading}
            style={{ fontSize:11.5, padding:"4px 10px", borderRadius:4, cursor:"pointer", fontWeight:600,
              border:"1px solid #DDE1E9", background:"#fff", color:"#5A6478" }}>
            ↻
          </button>
          <button onClick={handleSaveTemplate}
            style={{ fontSize:11.5, padding:"4px 10px", borderRadius:4, cursor:"pointer", fontWeight:600,
              border:"1px solid #DDE1E9", background:"#fff", color:"#5A6478" }}>
            Save Template
          </button>
          <select
            value={selectedTemplateId}
            onChange={e => setSelectedTemplateId(e.target.value)}
            style={{ border:"1px solid #DDE1E9", borderRadius:4, padding:"4px 8px", fontSize:11.5, background:"#fff", color:"#2D3748" }}>
            <option value="">Templates…</option>
            {templates.map(t => <option key={t.id} value={t.id}>{t.name} ({t.entityType})</option>)}
          </select>
          <button onClick={handleLoadTemplate} disabled={!selectedTemplateId}
            style={{ fontSize:11.5, padding:"4px 8px", borderRadius:4, cursor:selectedTemplateId?"pointer":"default", fontWeight:600,
              border:"1px solid #DDE1E9", background:"#fff", color:"#5A6478" }}>
            Load
          </button>
          <button onClick={handleDeleteTemplate} disabled={!selectedTemplateId}
            style={{ fontSize:11.5, padding:"4px 8px", borderRadius:4, cursor:selectedTemplateId?"pointer":"default", fontWeight:600,
              border:"1px solid #F0D0D0", background:"#FFF7F7", color:"#B04040" }}>
            Delete
          </button>
          <button style={{ fontSize:11.5, padding:"4px 12px", borderRadius:4, border:"none",
            background:"#0A1628", color:"#fff", cursor:"pointer", fontWeight:600 }}>
            Export CSV
          </button>
        </div>
      </header>

      <div style={{ display:"flex", flex:1, overflow:"hidden", minHeight:0 }}>

        {/* ── LEFT PANEL: Builder */}
        <aside style={{ width:280, background:"#fff", borderRight:"1px solid #DDE1E9",
          display:"flex", flexDirection:"column", flexShrink:0, overflowY:"auto" }}>

          {/* Panel tabs */}
          <div style={{ display:"flex", borderBottom:"1px solid #DDE1E9", flexShrink:0 }}>
            {[["group","⊞ Group By"],["agg","∑ Aggregations"],["display","◫ Display"],["filter","⧖ Filters"]].map(([id,label]) => (
              <button key={id} onClick={() => setActivePanel(id)}
                style={{ flex:1, padding:"9px 0", border:"none", background:"none", cursor:"pointer",
                  fontSize:11, fontWeight:600, color: activePanel===id?"#0A1628":"#8A94A6",
                  borderBottom: activePanel===id?"2px solid #4A72F5":"2px solid transparent",
                  transition:"all 0.15s" }}>
                {label}
              </button>
            ))}
          </div>

          {/* ── GROUP BY PANEL */}
          {activePanel === "group" && (
            <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden" }}>
              <div style={{ padding:"10px 12px 6px", fontSize:10, fontWeight:700, color:"#8A94A6", letterSpacing:"0.08em", textTransform:"uppercase" }}>
                Active Groups
              </div>
              <div style={{ padding:"0 10px 10px", display:"flex", flexDirection:"column", gap:4 }}>
                {groupFields.length === 0 && (
                  <div style={{ fontSize:12, color:"#A0AAB8", padding:"6px 0" }}>No groups — add a field below</div>
                )}
                {groupFields.map((f, i) => (
                  <div key={f.id} style={{ display:"flex", alignItems:"center", gap:5,
                    background:"#F4F5F9", border:"1px solid #E2E5EE", borderRadius:5, padding:"5px 8px" }}>
                    <span style={{ width:16, height:16, borderRadius:3, background:"#0A1628", color:"#fff",
                      fontSize:9, fontWeight:700, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                      {i+1}
                    </span>
                    <TypeBadge type={f.type}/>
                    <span style={{ flex:1, fontSize:12, color:"#2D3748" }}>{f.label}</span>
                    <button onClick={() => setGroupFields(p => { const a=[...p]; [a[i],a[i-1]]=[a[i-1],a[i]]; return a; }) }
                      disabled={i===0} style={{ background:"none", border:"none", cursor:i===0?"default":"pointer",
                        color: i===0?"#D0D4DC":"#8A94A6", fontSize:11, padding:"0 2px" }}>↑</button>
                    <button onClick={() => setGroupFields(p => { const a=[...p]; [a[i],a[i+1]]=[a[i+1],a[i]]; return a; })}
                      disabled={i===groupFields.length-1} style={{ background:"none", border:"none",
                        cursor:i===groupFields.length-1?"default":"pointer",
                        color: i===groupFields.length-1?"#D0D4DC":"#8A94A6", fontSize:11, padding:"0 2px" }}>↓</button>
                    <button onClick={() => setGroupFields(p => p.filter((_,j)=>j!==i))}
                      style={{ background:"none", border:"none", cursor:"pointer", color:"#B04040", fontSize:11, padding:"0 2px" }}>✕</button>
                  </div>
                ))}
              </div>
              <div style={{ padding:"0 12px 6px", fontSize:10, fontWeight:700, color:"#8A94A6", letterSpacing:"0.08em", textTransform:"uppercase" }}>
                {schemaLoading ? "Loading schema…" : "Add Field"}
              </div>
              <div style={{ padding:"0 10px 10px", flex:1 }}>
                {!schemaLoading && (
                  <FieldPicker
                    baseFields={schema}
                    onAdd={f => setGroupFields(p => [...p, f])}
                    used={new Set(groupFields.map(f => f.id))}
                  />
                )}
              </div>
            </div>
          )}

          {/* ── AGGREGATIONS PANEL */}
          {activePanel === "agg" && (
            <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden" }}>
              <div style={{ padding:"10px 12px 6px", fontSize:10, fontWeight:700, color:"#8A94A6", letterSpacing:"0.08em", textTransform:"uppercase", flexShrink:0 }}>
                Active Aggregations
              </div>

              {/* ── Fixed-height scrollable card list — never grows */}
              <div style={{ height:320, overflowY:"auto", flexShrink:0, padding:"0 10px 6px", display:"flex", flexDirection:"column", gap:4 }}>
                {/* Built-in count — fixed row */}
                <div style={{ display:"flex", alignItems:"center", gap:5, height:32,
                  background:"#F0F4FF", border:"1px solid #BDD0FF", borderRadius:5, padding:"0 8px", flexShrink:0 }}>
                  <span style={{ fontSize:11, color:"#4A72F5", flex:1 }}>Count</span>
                  <span style={{ fontSize:10, color:"#A0AAB8" }}>built-in</span>
                </div>

                {aggFields.map((f, i) => {
                  const colId = f._colId || f.id;
                  const conditions = f.conditions || [];
                  const isOpen = expandedAgg === colId;
                  const isVariance = isVarianceAgg(f.agg);
                  const actionBtnBase = {
                    width: 20,
                    height: 20,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "#fff",
                    border: "1px solid #DDE1E9",
                    borderRadius: 4,
                    padding: 0,
                    lineHeight: 1,
                    fontSize: 11.5,
                    color: "#768196",
                    flexShrink: 0,
                  };
                  return (
                    <div key={colId} style={{ flexShrink:0, background:"#F7F8FC",
                      border:"1px solid #DDE1E9", borderRadius:5, overflow:"hidden" }}>

                      {/* ── Fixed-height card row — always 32px */}
                      <div style={{ display:"flex", alignItems:"center", gap:4, height:32, padding:"0 8px" }}>
                        {isVariance ? (
                          <span style={{ fontSize:10, color:"#8A94A6", fontWeight:700, minWidth:18 }}>fx</span>
                        ) : (
                          <TypeBadge type={f.type}/>
                        )}
                        <input
                          value={f.customLabel || f.label}
                          onChange={e => setAggFields(p => p.map((a,j) => j===i ? {...a, customLabel:e.target.value} : a))}
                          style={{ flex:1, border:"none", background:"transparent", fontSize:12,
                            color:"#2D3748", fontWeight:500, outline:"none", minWidth:0 }}
                        />
                        <select value={f.agg}
                          onChange={e => setAggFields(p => {
                            const next = [...p];
                            const picked = e.target.value;
                            const cur = next[i];
                            const selectable = [
                              { _colId: "__count__", label: "Count", agg: "Count" },
                              ...next
                                .filter((_, idx) => idx !== i)
                                .map((x, idx) => ({ _colId: x._colId || `agg_${x.id || "field"}_${idx}`, label: x.customLabel || x.label, agg: x.agg }))
                                .filter((x) => !isVarianceAgg(x.agg)),
                            ];
                            const updated = { ...cur, agg: picked };
                            if (isVarianceAgg(picked)) {
                              const a = selectable[0]?._colId || null;
                              const b = (selectable.find((x) => x._colId !== a)?._colId) || null;
                              updated.id = "__variance__";
                              updated.type = "number";
                              updated.label = "Variance";
                              updated.conditions = [];
                              updated.varianceA = selectable.some((x) => x._colId === cur.varianceA) ? cur.varianceA : a;
                              updated.varianceB = selectable.some((x) => x._colId === cur.varianceB && x._colId !== updated.varianceA)
                                ? cur.varianceB
                                : b;
                            } else if (picked === "Count") {
                              // Row count does not require selecting any field.
                              updated.id = null;
                              updated.type = "number";
                            }
                            next[i] = updated;
                            return next;
                          })}
                          style={{ border:"1px solid #DDE1E9", borderRadius:3, padding:"1px 4px",
                            fontSize:11, color:"#2D3748", background:"#fff", cursor:"pointer",
                            maxWidth:98, minWidth:74, width:"22%", flexShrink:1 }}>
                          {AGGS.map(a => <option key={a}>{a}</option>)}
                        </select>
                        {/* Condition toggle — shows count badge if conditions exist */}
                        <button
                          onClick={() => setExpandedAgg(p => p === colId ? null : colId)}
                          title={isVariance ? "Edit variance formula" : "Edit conditions"}
                          style={{ display:"flex", alignItems:"center", gap:2, background:"none",
                            border:"1px solid", borderRadius:3, padding:"1px 5px", cursor:"pointer",
                            fontSize:10, fontWeight:600,
                            borderColor: !isVariance && conditions.length ? "#D4830A" : "#DDE1E9",
                            color: !isVariance && conditions.length ? "#D4830A" : "#A0AAB8" }}>
                          {isVariance ? "fx" : `⧖${conditions.length > 0 ? ` ${conditions.length}` : ""}`}
                        </button>
                        <button
                          onClick={() => duplicateAggregation(i)}
                          title="Duplicate aggregation"
                          style={{ ...actionBtnBase, cursor:"pointer" }}
                        >
                          ⧉
                        </button>
                        <button
                          onClick={() => setAggFields((p) => { const a=[...p]; [a[i],a[i-1]]=[a[i-1],a[i]]; return a; })}
                          disabled={i===0}
                          title="Move left"
                          style={{ ...actionBtnBase, cursor:i===0?"default":"pointer",
                            color:i===0?"#C4CBD8":"#768196", borderColor:i===0?"#E8EBF2":"#DDE1E9" }}
                        >
                          ↑
                        </button>
                        <button
                          onClick={() => setAggFields((p) => { const a=[...p]; [a[i],a[i+1]]=[a[i+1],a[i]]; return a; })}
                          disabled={i===aggFields.length-1}
                          title="Move right"
                          style={{ ...actionBtnBase, cursor:i===aggFields.length-1?"default":"pointer",
                            color:i===aggFields.length-1?"#C4CBD8":"#768196", borderColor:i===aggFields.length-1?"#E8EBF2":"#DDE1E9" }}
                        >
                          ↓
                        </button>
                        <button
                          onClick={() => setAggFields(p => p.filter((_,j) => j!==i))}
                          title="Remove aggregation"
                          style={{ ...actionBtnBase, cursor:"pointer", color:"#B42318", borderColor:"#E6B1AC", background:"#FFF7F6" }}
                        >
                          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                            <path d="M1.5 3h9M4.5 1.6h3M2.7 3l.7 7h5.2l.7-7M4.8 5.1v3.3M7.2 5.1v3.3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                      </div>

                      {/* ── Collapsible conditions drawer */}
                      {isOpen && (
                        <div style={{ borderTop:"1px solid #E8EAF0", padding:"6px 8px",
                          background:"#fff", display:"flex", flexDirection:"column", gap:4 }}>
                          {isVariance ? (
                            <div style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap" }}>
                              {(() => {
                                const selectable = [
                                  { _colId: "__count__", label: "Count", agg: "Count" },
                                  ...aggCols.filter((c) => c._colId !== colId && !isVarianceAgg(c.agg)).map((c) => ({
                                    _colId: c._colId,
                                    label: c.customLabel || c.label,
                                    agg: c.agg,
                                  })),
                                ];
                                return (
                                  <>
                                    <span style={{ fontSize:10, color:"#8A94A6" }}>A</span>
                                    <select
                                      value={f.varianceA || ""}
                                      onChange={(e) => setAggFields((p) => p.map((a, j) => (j === i ? { ...a, varianceA: e.target.value } : a)))}
                                      style={{ border:"1px solid #DDE1E9", borderRadius:3, padding:"2px 4px", fontSize:10.5, background:"#fff" }}
                                    >
                                      {selectable.map((s) => <option key={s._colId} value={s._colId}>{s.label}</option>)}
                                    </select>
                                    <span style={{ fontSize:10, color:"#8A94A6" }}>B</span>
                                    <select
                                      value={f.varianceB || ""}
                                      onChange={(e) => setAggFields((p) => p.map((a, j) => (j === i ? { ...a, varianceB: e.target.value } : a)))}
                                      style={{ border:"1px solid #DDE1E9", borderRadius:3, padding:"2px 4px", fontSize:10.5, background:"#fff" }}
                                    >
                                      {selectable.filter((s) => s._colId !== (f.varianceA || selectable[0]?._colId)).map((s) => (
                                        <option key={s._colId} value={s._colId}>{s.label}</option>
                                      ))}
                                    </select>
                                  </>
                                );
                              })()}
                            </div>
                          ) : (
                            <>
                          {conditions.length === 0 && (
                            <span style={{ fontSize:10.5, color:"#B0B8C6", fontStyle:"italic" }}>No conditions — uses all rows</span>
                          )}
                          {/* AND / OR toggle — only show when >1 condition */}
                          {conditions.length > 1 && (
                            <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:2 }}>
                              <span style={{ fontSize:10, color:"#8A94A6" }}>Match</span>
                              {["AND","OR"].map(mode => (
                                <button key={mode} onClick={() => setAggFields(p => p.map((a,j) => j!==i ? a : { ...a, conjunction: mode }))}
                                  style={{ padding:"1px 8px", borderRadius:3, fontSize:10.5, fontWeight:600, cursor:"pointer",
                                    border:`1px solid ${(f.conjunction||"AND")===mode ? "#4A72F5" : "#DDE1E9"}`,
                                    background: (f.conjunction||"AND")===mode ? "#EEF1FF" : "#fff",
                                    color: (f.conjunction||"AND")===mode ? "#4A72F5" : "#8A94A6" }}>
                                  {mode}
                                </button>
                              ))}
                              <span style={{ fontSize:10, color:"#8A94A6" }}>conditions</span>
                            </div>
                          )}
                          {conditions.map((cond, ci) => (
                            <div key={ci} style={{ display:"flex", alignItems:"center", gap:3, flexWrap:"wrap" }}>
                              <span style={{ fontSize:9, fontWeight:700, minWidth:24,
                                color: (f.conjunction||"AND")==="OR" ? "#9B59B6" : "#D4830A" }}>
                                {ci === 0 ? "IF" : (f.conjunction||"AND")}
                              </span>
                              <select value={cond.field}
                                onChange={e => setAggFields(p => p.map((a,j) => j!==i ? a : {
                                  ...a, conditions: a.conditions.map((c,k) => {
                                    if (k !== ci) return c;
                                    const nextField = conditionFieldMap.get(e.target.value);
                                    const nextOps = getOpsForField(nextField?.type);
                                    const nextOp = nextOps.includes(c.op) ? c.op : nextOps[0];
                                    return { ...c, field: e.target.value, op: nextOp, value: opNeedsValue(nextOp) ? c.value : "" };
                                  })
                                }))}
                                style={{ border:"1px solid #DDE1E9", borderRadius:3, padding:"2px 4px", fontSize:10.5, background:"#fff", flex:1, minWidth:0 }}>
                                {conditionFields.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                              </select>
                              <button
                                onClick={() => setCondFieldTarget((p) => (p?.aggIndex === i && p?.condIndex === ci ? null : { aggIndex: i, condIndex: ci }))}
                                title="Pick linked field"
                                style={{ background:"none", border:"1px solid #DDE1E9", borderRadius:3, cursor:"pointer",
                                  fontSize:10, color:"#8A94A6", padding:"1px 5px" }}>
                                ↗
                              </button>
                              <select value={cond.op}
                                onChange={e => setAggFields(p => p.map((a,j) => j!==i ? a : {
                                  ...a, conditions: a.conditions.map((c,k) => k===ci ? {...c, op:e.target.value, value: opNeedsValue(e.target.value) ? c.value : ""} : c)
                                }))}
                                style={{ border:"1px solid #DDE1E9", borderRadius:3, padding:"2px 4px", fontSize:10.5, background:"#fff" }}>
                                {getOpsForField(conditionFieldMap.get(cond.field)?.type).map(o => <option key={o}>{o}</option>)}
                              </select>
                              {opNeedsValue(cond.op) && (() => {
                                const fieldMeta = conditionFieldMap.get(cond.field);
                                if (fieldMeta?.type === "status") {
                                  return (
                                    <select value={cond.value}
                                      onChange={e => setAggFields(p => p.map((a,j) => j!==i ? a : {
                                        ...a, conditions: a.conditions.map((c,k) => k===ci ? {...c, value:e.target.value} : c)
                                      }))}
                                      style={{ border:"1px solid #DDE1E9", borderRadius:3, padding:"2px 4px", fontSize:10.5, background:"#fff" }}>
                                      {Object.entries(statusMap).map(([k,v]) => <option key={k} value={v.label}>{v.label}</option>)}
                                    </select>
                                  );
                                }
                                if ((fieldMeta?.type === "multi_entity" || fieldMeta?.type === "entity") && (fieldMeta.validTypes || []).length > 0) {
                                  return (
                                    <select value={cond.value}
                                      onChange={e => setAggFields(p => p.map((a,j) => j!==i ? a : {
                                        ...a, conditions: a.conditions.map((c,k) => k===ci ? {...c, value:e.target.value} : c)
                                      }))}
                                      style={{ border:"1px solid #DDE1E9", borderRadius:3, padding:"2px 4px", fontSize:10.5, background:"#fff" }}>
                                      {(fieldMeta.validTypes || []).map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                  );
                                }
                                return (
                                  <input value={cond.value} placeholder="value"
                                    onChange={e => setAggFields(p => p.map((a,j) => j!==i ? a : {
                                      ...a, conditions: a.conditions.map((c,k) => k===ci ? {...c, value:e.target.value} : c)
                                    }))}
                                    style={{ border:"1px solid #DDE1E9", borderRadius:3, padding:"2px 5px",
                                      fontSize:10.5, outline:"none", width:60 }}/>
                                );
                              })()}
                              <button
                                onClick={() => setAggFields(p => p.map((a,j) => j!==i ? a : {
                                  ...a, conditions: a.conditions.filter((_,k) => k!==ci)
                                }))}
                                title="Remove condition"
                                style={{ width:18, height:18, display:"inline-flex", alignItems:"center", justifyContent:"center",
                                  background:"#FFF7F6", border:"1px solid #E6B1AC", borderRadius:3, cursor:"pointer",
                                  color:"#B42318", fontSize:10.5, padding:0, flexShrink:0 }}>✕</button>
                            </div>
                          ))}
                          {condFieldTarget?.aggIndex === i && (
                            <div style={{ border:"1px solid #E8EAF0", borderRadius:4, padding:6, background:"#FAFBFF" }}>
                              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:4 }}>
                                <span style={{ fontSize:10, color:"#8A94A6", fontWeight:700 }}>Pick Condition Field</span>
                                <button
                                  onClick={() => setCondFieldTarget(null)}
                                  style={{ background:"none", border:"none", cursor:"pointer", color:"#8A94A6", fontSize:11, padding:0 }}>
                                  Close
                                </button>
                              </div>
                              <FieldPicker
                                baseFields={schema}
                                onAdd={(picked) => {
                                  const target = condFieldTarget;
                                  if (!target) return;
                                  setExtraConditionFields((prev) =>
                                    prev.some((f) => f.id === picked.id) ? prev : [...prev, picked]
                                  );
                                  setAggFields((p) =>
                                    p.map((a, j) =>
                                      j !== target.aggIndex
                                        ? a
                                        : {
                                            ...a,
                                            conditions: (a.conditions || []).map((c, k) =>
                                              k === target.condIndex ? { ...c, field: picked.id } : c
                                            ),
                                          }
                                    )
                                  );
                                  setCondFieldTarget(null);
                                }}
                                used={new Set()}
                              />
                            </div>
                          )}
                          <button
                            onClick={() => setAggFields(p => p.map((a,j) => j!==i ? a : {
                              ...a, conditions: [...(a.conditions||[]), (() => {
                                const fallbackField = conditionFields.find(s=>s.type==="status") || conditionFields[0] || { id: "sg_status_list", type: "status" };
                                const chosenField = ((a.id && conditionFieldMap.get(a.id)) || fallbackField);
                                const ops = getOpsForField(chosenField.type);
                                const op = ops[0] || "is";
                                const defaultValue = chosenField.type === "status" ? (Object.values(statusMap)[0]?.label || "Final") : "";
                                return { field: chosenField.id, op, value: opNeedsValue(op) ? defaultValue : "" };
                              })()]
                            }))}
                            style={{ fontSize:10, color:"#4A72F5", background:"none", border:"none",
                              cursor:"pointer", fontWeight:600, textAlign:"left", padding:"2px 0" }}>
                            + Add condition
                          </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* ── Add Aggregation — pinned, fixed, no internal scroll */}
              <div style={{ borderTop:"1px solid #EEF0F4", padding:"8px 12px 4px", fontSize:10,
                fontWeight:700, color:"#8A94A6", letterSpacing:"0.08em", textTransform:"uppercase", flexShrink:0 }}>
                Add Aggregation
              </div>
              <div style={{ padding:"0 10px 6px", flexShrink:0 }}>
                <button onClick={addCountAggregation}
                  style={{ width:"100%", fontSize:11, padding:"5px 8px", borderRadius:4, cursor:"pointer", fontWeight:600,
                    border:"1px solid #DDE1E9", background:"#fff", color:"#5A6478", marginBottom:6 }}>
                  + Add Count (No Field)
                </button>
                <button onClick={addVarianceAggregation}
                  style={{ width:"100%", fontSize:11, padding:"5px 8px", borderRadius:4, cursor:"pointer", fontWeight:600,
                    border:"1px solid #DDE1E9", background:"#fff", color:"#5A6478" }}>
                  + Add Variance (A-B)
                </button>
              </div>
              <div style={{ padding:"0 10px 10px", flex:1, overflow:"hidden" }}>
                {!schemaLoading && (
                  <FieldPicker
                    baseFields={schema}
                    onAdd={f => setAggFields(p => [...p, {
                      ...f,
                      _colId: `agg_${f.id}_${Date.now()}_${aggIdRef.current++}`,
                      agg: f.type==="number" ? "Sum" : "Count Distinct",
                      conjunction: "AND",
                      conditions: [],
                      customLabel: f.label,
                    }])}
                    used={new Set()}
                  />
                )}
              </div>
            </div>
          )}

          {/* ── DISPLAY FIELDS PANEL */}
          {activePanel === "display" && (
            <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden" }}>
              
              {/* ── Group Fields Section */}
              <div style={{ padding:"10px 12px 6px", fontSize:10, fontWeight:700, color:"#8A94A6", 
                letterSpacing:"0.08em", textTransform:"uppercase", flexShrink:0 }}>
                Group Fields
              </div>
              <div style={{ padding:"0 10px 4px", fontSize:11, color:"#7A8394", lineHeight:1.4, flexShrink:0 }}>
                Show additional fields from the grouped entity in group rows
              </div>
              <div style={{ padding:"0 10px 6px", display:"flex", flexDirection:"column", gap:4, flexShrink:0 }}>
                {displayGroupFields.length === 0 && (
                  <div style={{ fontSize:12, color:"#A0AAB8", padding:"4px 0" }}>No group fields — add below</div>
                )}
                {displayGroupFields.map((f, i) => (
                  <div key={f.id} style={{ display:"flex", alignItems:"center", gap:5,
                    background:"#F4F5F9", border:"1px solid #E2E5EE", borderRadius:5, padding:"5px 8px" }}>
                    <TypeBadge type={f.type}/>
                    <span style={{ flex:1, fontSize:12, color:"#2D3748" }}>{f.label}</span>
                    <button onClick={() => setDisplayGroupFields(p => { const a=[...p]; [a[i],a[i-1]]=[a[i-1],a[i]]; return a; })}
                      disabled={i===0} style={{ background:"none", border:"none", cursor:i===0?"default":"pointer",
                        color:i===0?"#D0D4DC":"#8A94A6", fontSize:11, padding:"0 2px" }}>↑</button>
                    <button onClick={() => setDisplayGroupFields(p => { const a=[...p]; [a[i],a[i+1]]=[a[i+1],a[i]]; return a; })}
                      disabled={i===displayGroupFields.length-1} style={{ background:"none", border:"none",
                        cursor:i===displayGroupFields.length-1?"default":"pointer",
                        color:i===displayGroupFields.length-1?"#D0D4DC":"#8A94A6", fontSize:11, padding:"0 2px" }}>↓</button>
                    <button onClick={() => setDisplayGroupFields(p => p.filter((_,j)=>j!==i))}
                      style={{ background:"none", border:"none", cursor:"pointer", color:"#B04040", fontSize:11, padding:"0 2px" }}>✕</button>
                  </div>
                ))}
              </div>
              <div style={{ padding:"0 12px 6px", fontSize:10, fontWeight:700, color:"#8A94A6",
                letterSpacing:"0.08em", textTransform:"uppercase", flexShrink:0 }}>
                Add Group Field
              </div>
              <div style={{ padding:"0 10px 10px", maxHeight:140, overflowY:"auto", flexShrink:0 }}>
                {!schemaLoading && groupFields.length > 0 && (
                  <FieldPicker
                    baseFields={schema}
                    onAdd={f => {
                      // Only add if it's a linked field from one of the grouped entities
                      if (!displayGroupFields.find(df => df.id === f.id)) {
                        setDisplayGroupFields(p => [...p, f]);
                      }
                    }}
                    used={new Set(displayGroupFields.map(f => f.id))}
                  />
                )}
                {groupFields.length === 0 && (
                  <div style={{ fontSize:11, color:"#B0B8C6", padding:"6px 0", fontStyle:"italic" }}>
                    Add a Group By field first
                  </div>
                )}
              </div>

              {/* ── Detail Fields Section */}
              <div style={{ borderTop:"1px solid #EEF0F4", padding:"10px 12px 6px 12px", fontSize:10, 
                fontWeight:700, color:"#8A94A6", letterSpacing:"0.08em", textTransform:"uppercase", flexShrink:0 }}>
                Detail Fields
              </div>
              <div style={{ padding:"0 10px 4px", fontSize:11, color:"#7A8394", lineHeight:1.4, flexShrink:0 }}>
                Show these fields in expandable leaf rows (base entity records)
              </div>
              <div style={{ padding:"0 10px 6px", fontSize:11, color:"#5A6478", flexShrink:0 }}>
                Pinned columns: <strong>{entityDisplayField?.label || "Display Field"}</strong>, <strong>ID</strong>
              </div>
              <div style={{ padding:"0 10px 6px", display:"flex", flexDirection:"column", gap:4, maxHeight:120, 
                overflowY:"auto", flexShrink:0 }}>
                {displayDetailFields.length === 0 && (
                  <div style={{ fontSize:12, color:"#A0AAB8", padding:"4px 0" }}>No detail fields — add below</div>
                )}
                {displayDetailFields.map((f, i) => (
                  <div key={f.id} style={{ display:"flex", alignItems:"center", gap:5,
                    background:"#F4F5F9", border:"1px solid #E2E5EE", borderRadius:5, padding:"5px 8px" }}>
                    <TypeBadge type={f.type}/>
                    <span style={{ flex:1, fontSize:12, color:"#2D3748" }}>{f.label}</span>
                    <button onClick={() => setDisplayDetailFields(p => { const a=[...p]; [a[i],a[i-1]]=[a[i-1],a[i]]; return a; })}
                      disabled={i===0} style={{ background:"none", border:"none", cursor:i===0?"default":"pointer",
                        color:i===0?"#D0D4DC":"#8A94A6", fontSize:11, padding:"0 2px" }}>↑</button>
                    <button onClick={() => setDisplayDetailFields(p => { const a=[...p]; [a[i],a[i+1]]=[a[i+1],a[i]]; return a; })}
                      disabled={i===displayDetailFields.length-1} style={{ background:"none", border:"none",
                        cursor:i===displayDetailFields.length-1?"default":"pointer",
                        color:i===displayDetailFields.length-1?"#D0D4DC":"#8A94A6", fontSize:11, padding:"0 2px" }}>↓</button>
                    <button onClick={() => setDisplayDetailFields(p => p.filter((_,j)=>j!==i))}
                      style={{ background:"none", border:"none", cursor:"pointer", color:"#B04040", fontSize:11, padding:"0 2px" }}>✕</button>
                  </div>
                ))}
              </div>
              <div style={{ padding:"0 12px 6px", fontSize:10, fontWeight:700, color:"#8A94A6",
                letterSpacing:"0.08em", textTransform:"uppercase", borderTop:"1px solid #EEF0F4", 
                paddingTop:8, flexShrink:0 }}>
                Add Detail Field
              </div>
              <div style={{ padding:"0 10px 10px", flex:1, overflowY:"auto" }}>
                {!schemaLoading && (
                  <FieldPicker
                    baseFields={schema}
                    onAdd={f => {
                      if (!displayDetailFields.find(df => df.id === f.id)) {
                        setDisplayDetailFields(p => [...p, f]);
                      }
                    }}
                    used={new Set(displayDetailFields.map(f => f.id))}
                  />
                )}
              </div>
            </div>
          )}

          {/* ── FILTERS PANEL */}
          {activePanel === "filter" && (
            <div style={{ flex:1, padding:"10px", overflowY:"auto" }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
                <span style={{ fontSize:10, fontWeight:700, color:"#8A94A6", letterSpacing:"0.08em", textTransform:"uppercase" }}>Conditions</span>
                <button onClick={addFilter}
                  style={{ fontSize:11, color:"#4A72F5", background:"none", border:"none", cursor:"pointer", fontWeight:600 }}>
                  + Add
                </button>
              </div>
              {filters.length === 0 && <div style={{ fontSize:12, color:"#A0AAB8" }}>No filters — all records shown</div>}
              {filters.map((f, i) => {
                const fieldMeta = conditionFieldMap.get(f?.field?.id) || f.field;
                return (
                <div key={f.id} style={{ marginBottom:8, background:"#F7F8FC", borderRadius:6,
                  border:"1px solid #E4E7EE", padding:"8px 10px" }}>
                  <div style={{ display:"flex", alignItems:"center", gap:4, marginBottom:6 }}>
                    <span style={{ fontSize:9.5, fontWeight:700, color:"#4A72F5", letterSpacing:"0.06em" }}>
                      {i===0?"WHERE":"AND"}
                    </span>
                    <button onClick={() => setFilters(p => p.filter((_,j)=>j!==i))}
                      style={{ marginLeft:"auto", background:"none", border:"none", cursor:"pointer", color:"#B04040", fontSize:11 }}>✕</button>
                  </div>
                  <select value={fieldMeta.id}
                    onChange={e => {
                      const nf = conditionFieldMap.get(e.target.value);
                      if (!nf) return;
                      const nextOps = getOpsForField(nf.type);
                      setFilters((p) =>
                        p.map((x, j) => {
                          if (j !== i) return x;
                          const nextOp = nextOps.includes(x.op) ? x.op : nextOps[0];
                          return { ...x, field: nf, op: nextOp, value: opNeedsValue(nextOp) ? x.value : "" };
                        })
                      );
                    }}
                    style={{ width:"100%", border:"1px solid #DDE1E9", borderRadius:3, padding:"4px 6px",
                      fontSize:12, marginBottom:5, background:"#fff" }}>
                    {conditionFields.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                  <div style={{ display:"flex", gap:5 }}>
                    <select value={f.op}
                      onChange={e => setFilters(p=>p.map((x,j)=>j===i?{...x,op:e.target.value, value: opNeedsValue(e.target.value) ? x.value : ""}:x))}
                      style={{ flex:1, border:"1px solid #DDE1E9", borderRadius:3, padding:"4px 5px",
                        fontSize:11.5, background:"#fff" }}>
                      {getOpsForField(fieldMeta.type).map(o=><option key={o}>{o}</option>)}
                    </select>
                    {!opNeedsValue(f.op) ? null : fieldMeta.type === "status" ? (
                      <select value={f.value}
                        onChange={e => setFilters(p=>p.map((x,j)=>j===i?{...x,value:e.target.value}:x))}
                        style={{ flex:1, border:"1px solid #DDE1E9", borderRadius:3, padding:"4px 5px", fontSize:11.5, background:"#fff" }}>
                        {Object.entries(statusMap).map(([k,v]) => <option key={k} value={v.label}>{v.label}</option>)}
                      </select>
                    ) : (fieldMeta.type === "multi_entity" || fieldMeta.type === "entity") && (fieldMeta.validTypes || []).length > 0 ? (
                      <select value={f.value}
                        onChange={e => setFilters(p=>p.map((x,j)=>j===i?{...x,value:e.target.value}:x))}
                        style={{ flex:1, border:"1px solid #DDE1E9", borderRadius:3, padding:"4px 5px", fontSize:11.5, background:"#fff" }}>
                        {(fieldMeta.validTypes || []).map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    ) : (
                      <input value={f.value} placeholder="Value…"
                        onChange={e => setFilters(p=>p.map((x,j)=>j===i?{...x,value:e.target.value}:x))}
                        style={{ flex:1, border:"1px solid #DDE1E9", borderRadius:3, padding:"4px 6px",
                          fontSize:11.5, outline:"none", background:"#fff" }}/>
                    )}
                  </div>
                </div>
              )})}
              <div style={{ marginTop:10 }}>
                <div style={{ padding:"0 2px 6px", fontSize:10, fontWeight:700, color:"#8A94A6", letterSpacing:"0.08em", textTransform:"uppercase" }}>
                  Add Linked Filter Field
                </div>
                {!schemaLoading && (
                  <FieldPicker
                    baseFields={schema}
                    onAdd={addFilterForField}
                    used={new Set()}
                  />
                )}
              </div>
            </div>
          )}
        </aside>

        {/* ── RIGHT: LIVE REPORT TABLE */}
        <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden", minWidth:0, minHeight:0 }}>

          {/* Active config bar */}
          <div style={{ background:"#F7F8FC", borderBottom:"1px solid #DDE1E9", padding:"8px 16px",
            display:"flex", alignItems:"center", gap:8, flexWrap:"wrap", flexShrink:0 }}>
            <span style={{ fontSize:10.5, fontWeight:700, color:"#8A94A6", letterSpacing:"0.06em" }}>GROUPED BY</span>
            {groupFields.length === 0
              ? <span style={{ fontSize:12, color:"#A0AAB8" }}>none</span>
              : groupFields.map(f => <Pill key={f.id} label={f.label} color="#4A72F5" onRemove={() => setGroupFields(p=>p.filter(x=>x.id!==f.id))}/>)
            }
            <span style={{ fontSize:10.5, fontWeight:700, color:"#8A94A6", letterSpacing:"0.06em", marginLeft:8 }}>AGGREGATING</span>
            {aggCols.map(f => (
              <Pill key={f._colId} label={
                (f.customLabel || f.label) +
                ` (${f.agg})` +
                (f.conditions?.length ? ` · if ${f.conditions.map(c => (statusMap[c.value]?.label || c.value)).join("&")}` : "")
              } color="#22A665"/>
            ))}
            <span style={{ marginLeft:"auto", fontSize:11.5, color:"#8A94A6" }}>
              {flatRows.length} group rows · {totalRows} records
            </span>
            {templateMsg && (
              <span style={{ fontSize:11.5, color:"#4A72F5" }}>{templateMsg}</span>
            )}
          </div>

          {/* Table */}
          <div style={{ flex:1, overflow:"auto", minHeight:0 }}>
            {dataLoading ? (
              <div style={{ display:"flex", alignItems:"center", justifyContent:"center", height:200,
                color:"#8A94A6", fontSize:13 }}>
                Loading {entityType} records for {project.name}…
              </div>
            ) : groupFields.length === 0 ? (
              <table style={{ borderCollapse:"collapse", width:"100%", minWidth:"max-content" }}>
                <thead>
                  <tr>
                    {detailColumns.map((f) => (
                      <th key={f.id} style={{
                        ...TH,
                        ...(f.id === entityDisplayFieldId ? { position:"sticky", left:0, zIndex:3, background:"#F7F8FC", boxShadow:"2px 0 4px rgba(0,0,0,0.06)", width:PINNED_DISPLAY_W, minWidth:PINNED_DISPLAY_W, maxWidth:PINNED_DISPLAY_W } : {}),
                        ...(f.id === "id" ? { position:"sticky", left:PINNED_DISPLAY_W, zIndex:3, background:"#F7F8FC", boxShadow:"2px 0 4px rgba(0,0,0,0.04)", width:PINNED_ID_W, minWidth:PINNED_ID_W, maxWidth:PINNED_ID_W } : {}),
                      }}>{f.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredData.map((row, i) => (
                    <tr key={row.id ?? i} style={{ background: i % 2 === 0 ? "#fff" : "#FAFBFD" }}>
                      {detailColumns.map((f) => {
                        return (
                          <td key={f.id} style={{
                            ...TD,
                            ...(f.id === entityDisplayFieldId ? { position:"sticky", left:0, zIndex:1, background:i % 2 === 0 ? "#fff" : "#FAFBFD", boxShadow:"2px 0 4px rgba(0,0,0,0.04)", width:PINNED_DISPLAY_W, minWidth:PINNED_DISPLAY_W, maxWidth:PINNED_DISPLAY_W } : {}),
                            ...(f.id === "id" ? { position:"sticky", left:PINNED_DISPLAY_W, zIndex:1, background:i % 2 === 0 ? "#fff" : "#FAFBFD", boxShadow:"2px 0 4px rgba(0,0,0,0.03)", width:PINNED_ID_W, minWidth:PINNED_ID_W, maxWidth:PINNED_ID_W } : {}),
                          }}>
                            {renderFieldContent(row, f)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table style={{ borderCollapse:"collapse", width:"100%", minWidth:"max-content" }}>
                <thead>
                  <tr>
                    {/* Group label col */}
                    <th style={{ ...TH, position:"sticky", left:0, zIndex:3, background:"#ECEEF5",
                      boxShadow:"2px 0 4px rgba(0,0,0,0.06)", cursor:"pointer" }}
                      onClick={() => handleSort("group:label")}>
                      {groupFields.map(f=>f.label).join(" › ")}
                      {sortCol==="group:label" && <span style={{ marginLeft:4, fontSize:10 }}>{sortDir==="asc"?"↑":"↓"}</span>}
                    </th>
                    {/* Display group fields */}
                    {displayGroupFields.map(f => (
                      <th key={f.id} style={{ ...TH, cursor:"pointer" }} onClick={() => handleSort(`display:${f.id}`)}>
                        {f.label}
                        {sortCol===`display:${f.id}` && <span style={{ marginLeft:4, fontSize:10 }}>{sortDir==="asc"?"↑":"↓"}</span>}
                      </th>
                    ))}
                    {/* Agg cols */}
                    {aggCols.map(col => (
                      <th key={col._colId} style={{ ...TH, textAlign:"right", cursor:"pointer" }}
                        onClick={() => handleSort(`agg:${col._colId}`)}>
                        <div style={{ display:"flex", justifyContent:"flex-end", gap:3, flexDirection:"column", alignItems:"flex-end" }}>
                          <span style={{ display:"flex", alignItems:"center", gap:3 }}>
                            {editingAggLabel?.colId === col._colId ? (
                              <input
                                value={editingAggLabel.value}
                                autoFocus
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => setEditingAggLabel((prev) => ({ ...(prev || { colId: col._colId }), value: e.target.value }))}
                                onBlur={commitAggLabelEdit}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    commitAggLabelEdit();
                                  }
                                  if (e.key === "Escape") {
                                    setEditingAggLabel(null);
                                  }
                                }}
                                style={{ border:"1px solid #BDD0FF", borderRadius:3, padding:"1px 4px",
                                  fontSize:11, fontWeight:600, color:"#1C2230", width:130, textAlign:"right", outline:"none" }}
                              />
                            ) : (
                              <button
                                onClick={(e) => e.stopPropagation()}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  if (col._colId === "__count__") return;
                                  setEditingAggLabel({ colId: col._colId, value: col.customLabel || col.label || "" });
                                }}
                                title={col._colId === "__count__" ? "Count label is fixed" : "Double-click to rename"}
                                style={{ background:"none", border:"none", padding:0, margin:0, cursor: col._colId === "__count__" ? "default" : "text",
                                  color:"inherit", fontWeight:600, fontSize:"inherit" }}
                              >
                                {col.customLabel || col.label}
                              </button>
                            )}
                            <span style={{ fontSize:9, color:"#B0B8C6", fontWeight:400 }}>{col.agg}</span>
                            {sortCol===`agg:${col._colId}` && <span style={{ fontSize:10 }}>{sortDir==="asc"?"↑":"↓"}</span>}
                          </span>
                          {col.conditions && col.conditions.length > 0 && (
                            <span style={{ fontSize:9, color:"#D4830A", fontWeight:500, letterSpacing:"0.02em" }}>
                              {col.conditions.map(c => {
                                const label = conditionFieldMap.get(c.field)?.label || c.field;
                                const valLabel = statusMap[c.value]?.label || c.value;
                                return `${label} ${c.op} ${valLabel}`;
                              }).join(` ${col.conjunction||"AND"} `)}
                            </span>
                          )}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {flatRows.map((node, i) => {
                    const indent = node.depth * 20;
                    const hasChildren = node.children.length > 0;
                    const isExpanded = expanded.has(node.key);
                    const rowBg = node.depth === 0 ? "#F0F2F8" : node.depth === 1 ? "#F7F8FC" : "#fff";
                    const isLeaf = node.depth === groupFields.length - 1;
                    const detailLeafColumns = detailColumns.filter((f) => f.id !== entityDisplayFieldId);

                    return (
                      <React.Fragment key={node.key}>
                        <tr style={{ background: rowBg }}>
                          {/* Group label */}
                          <td style={{ ...TD, fontWeight: node.depth===0?700:500,
                            position:"sticky", left:0, background:rowBg,
                            boxShadow:"2px 0 4px rgba(0,0,0,0.04)", zIndex:1,
                            paddingLeft: indent + 12 }}>
                            <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                              {hasChildren || (isLeaf && detailLeafColumns.length > 0) ? (
                                <button onClick={() => setExpanded(p => { const n=new Set(p); n.has(node.key)?n.delete(node.key):n.add(node.key); return n; })}
                                  style={{ background:"none", border:"none", cursor:"pointer",
                                    color:"#8A94A6", fontSize:10, padding:"0 2px", width:14, textAlign:"center", flexShrink:0 }}>
                                  {isExpanded?"▾":"▸"}
                                </button>
                              ) : <span style={{ width:14, display:"inline-block", flexShrink:0 }}/>}
                              {statusMap[node.label]
                                ? <StatusChip code={node.label} statusMap={statusMap}/>
                                : <span style={{ fontFamily: node.depth===0?"inherit":"monospace",
                                    fontSize: node.depth===0?13:12 }}>{node.label}</span>
                              }
                            </div>
                          </td>
                          {/* Display group fields */}
                          {displayGroupFields.map(f => {
                            return (
                              <td key={f.id} style={{ ...TD }}>
                                {renderFieldContent(node.rows[0] || {}, f)}
                              </td>
                            );
                          })}
                          {/* Agg values */}
                          {aggCols.map(col => (
                            <td key={col._colId} style={{ ...TD, textAlign:"right" }}>
                              {renderAggCell(node, col, filteredData)}
                            </td>
                          ))}
                        </tr>

                        {/* Detail rows — leaf level only, when expanded */}
                        {isLeaf && isExpanded && detailLeafColumns.length > 0 && (
                          <>
                            {(() => {
                              const detailRows = detailSort.fieldId
                                ? [...node.rows].sort((a, b) => {
                                    const av = getFieldVal(a, detailSort.fieldId);
                                    const bv = getFieldVal(b, detailSort.fieldId);
                                    if (typeof av === "number" && typeof bv === "number") {
                                      return detailSort.dir === "asc" ? av - bv : bv - av;
                                    }
                                    const as = String(av ?? "");
                                    const bs = String(bv ?? "");
                                    return detailSort.dir === "asc" ? as.localeCompare(bs) : bs.localeCompare(as);
                                  })
                                : node.rows;
                              return (
                                <>
                            {/* Detail header row */}
                            <tr style={{ background:"#E8EAF0", borderTop:"1px solid #DDE1E9" }}>
                              <td style={{ ...TD, paddingLeft: indent + 32, fontSize:10, fontWeight:700, 
                                color:"#7A8394", letterSpacing:"0.06em", textTransform:"uppercase",
                                position:"sticky", left:0, background:"#E8EAF0",
                                boxShadow:"2px 0 4px rgba(0,0,0,0.04)", zIndex:1, width:PINNED_LEAF_LABEL_W, minWidth:PINNED_LEAF_LABEL_W, maxWidth:PINNED_LEAF_LABEL_W, cursor:"pointer" }}
                                onClick={() => handleDetailSort(entityDisplayFieldId)}>
                                {entityDisplayField?.label || entityType}
                                {detailSort.fieldId===entityDisplayFieldId && <span style={{ marginLeft:4, fontSize:10 }}>{detailSort.dir==="asc"?"↑":"↓"}</span>}
                              </td>
                              {detailLeafColumns.map((f) => (
                                <td key={f.id} style={{
                                  ...TD, fontSize:10, fontWeight:700,
                                  color:"#7A8394", letterSpacing:"0.06em", textTransform:"uppercase",
                                  ...(f.id === "id" ? { position:"sticky", left:PINNED_LEAF_LABEL_W, background:"#E8EAF0", zIndex:1, boxShadow:"2px 0 4px rgba(0,0,0,0.03)", width:PINNED_ID_W, minWidth:PINNED_ID_W, maxWidth:PINNED_ID_W } : {}),
                                  cursor:"pointer",
                                }} onClick={() => handleDetailSort(f.id)}>
                                  {f.label}
                                  {detailSort.fieldId===f.id && <span style={{ marginLeft:4, fontSize:10 }}>{detailSort.dir==="asc"?"↑":"↓"}</span>}
                                </td>
                              ))}
                              {/* Empty cells for agg columns */}
                              {aggCols.map(col => (
                                <td key={col._colId} style={{ ...TD }}/>
                              ))}
                            </tr>
                            {/* Detail data rows */}
                            {detailRows.map((row, ri) => (
                              <tr key={`${node.key}_detail_${ri}`} style={{ background:"#FAFBFD" }}>
                                <td style={{ ...TD, paddingLeft: indent + 32, fontSize:11.5, color:"#5A6478",
                                  position:"sticky", left:0, background:"#FAFBFD",
                                  boxShadow:"2px 0 4px rgba(0,0,0,0.04)", zIndex:1, width:PINNED_LEAF_LABEL_W, minWidth:PINNED_LEAF_LABEL_W, maxWidth:PINNED_LEAF_LABEL_W }}>
                                  <span style={{ fontFamily:"monospace" }}>{getFieldVal(row, entityDisplayFieldId) ?? "—"}</span>
                                </td>
                                {detailLeafColumns.map((f) => {
                                  return (
                                    <td key={f.id} style={{
                                      ...TD, fontSize:11.5, color:"#5A6478",
                                      ...(f.id === "id" ? { position:"sticky", left:PINNED_LEAF_LABEL_W, background:"#FAFBFD", zIndex:1, boxShadow:"2px 0 4px rgba(0,0,0,0.03)", width:PINNED_ID_W, minWidth:PINNED_ID_W, maxWidth:PINNED_ID_W } : {}),
                                    }}>
                                      {renderFieldContent(row, f, { tinyStatus: true })}
                                    </td>
                                  );
                                })}
                                {/* Empty agg cells for detail rows */}
                                {aggCols.map(col => (
                                  <td key={col._colId} style={{ ...TD }}/>
                                ))}
                              </tr>
                            ))}
                                </>
                              );
                            })()}
                          </>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {/* Totals row */}
                  <tr style={{ background:"#EEF1F9", borderTop:"2px solid #C8D0E4" }}>
                    <td style={{ ...TD, fontWeight:700, color:"#0A1628", position:"sticky", left:0,
                      background:"#EEF1F9", boxShadow:"2px 0 4px rgba(0,0,0,0.04)", zIndex:1 }}>
                      Totals
                    </td>
                    {/* Empty cells for display group fields */}
                    {displayGroupFields.map(f => (
                      <td key={f.id} style={{ ...TD }}/>
                    ))}
                    {aggCols.map(col => (
                      <td key={col._colId} style={{ ...TD, textAlign:"right", fontWeight:700 }}>
                        {col._colId === "__count__"
                          ? <span style={{ color:"#0A1628" }}>{totalRows}</span>
                          : isVarianceAgg(col.agg)
                            ? (() => {
                                const v = getAggNumericValue(filteredData, filteredData, col);
                                return <span style={{ fontVariantNumeric:"tabular-nums", color:"#0A1628" }}>
                                  {typeof v === "number" ? (col.agg === "Variance % ((A-B)/B)" ? `${v.toFixed(1)}%` : col.agg === "Ratio (A/B)" ? v.toFixed(3) : v) : "—"}
                                </span>;
                              })()
                          : col.agg === "% of Total" && col.type === "status"
                            ? (() => {
                                const pct = getAggNumericValue(filteredData, filteredData, col) ?? 0;
                                return <ProgressBar pct={pct}/>;
                              })()
                            : col.agg === "% of Total"
                              ? (() => {
                                  const pct = getAggNumericValue(filteredData, filteredData, col);
                                  return <span style={{ fontVariantNumeric:"tabular-nums", color:"#0A1628" }}>{typeof pct === "number" ? `${pct.toFixed(1)}%` : "—"}</span>;
                                })()
                            : <span style={{ fontVariantNumeric:"tabular-nums", color:"#0A1628" }}>
                                {applyAgg(applyConditions(filteredData, col.conditions, col.conjunction, { statusMap, statusFields: statusFieldIds }), col.id, col.agg)}
                              </span>
                        }
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            )}
          </div>

          {/* SG API payload strip */}
          <div style={{ background:"#0A1628", borderTop:"1px solid #162035", padding:"7px 16px", flexShrink:0 }}>
            <div style={{ fontSize:9.5, fontWeight:700, color:"#4A72F5", letterSpacing:"0.08em",
              textTransform:"uppercase", marginBottom:2 }}>
              POST /api/v1/entity/{entityType}/_search
            </div>
            <pre style={{ margin:0, fontSize:10.5, color:"#7EC8A4", fontFamily:"'JetBrains Mono',monospace",
              lineHeight:1.5, overflowX:"auto", maxHeight:72 }}>
{JSON.stringify({
  filters: [
    ["project","is",{type:"Project",id:project?.id || 0}],
    ...filters.map(f=>[f.field.id, f.op.replace(/ /g,"_"), f.value])
  ],
  fields: [...new Set([...groupFields.map(f=>f.id), ...aggFields.map(f=>f.id), entityDisplayFieldId, "id", "sg_status_list"])],
  grouping: groupFields.map(f=>({ field:f.id, type:"exact_value", direction:"asc" })),
  summaries: aggFields.map(f=>({ field:f.id, type:f.agg.toLowerCase().replace(/ /g,"_") })),
}, null, 2)}
            </pre>
          </div>
        </div>
      </div>

      {/* Detail Popover */}
      {popover && <DetailPopover rows={popover.rows} fieldId={popover.fieldId} displayFieldId={entityDisplayFieldId} entityType={entityType} statusMap={statusMap} agg={popover.agg} aggLabel={popover.aggLabel} onClose={() => setPopover(null)}/>}
    </div>
  );
}
