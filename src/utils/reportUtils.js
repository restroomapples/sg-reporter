// handle linked field paths like "sg_sequence.Sequence.code"
export const getFieldVal = (row, fieldId) => {
  const candidates = Object.keys(row).filter((k) => k === fieldId || k.startsWith(fieldId + "."));
  if (!candidates.length) return null;
  const exact = candidates.find((k) => k === fieldId);
  if (exact) return row[exact] ?? null;

  // Multi-entity/list fields are flattened as field.0.name, field.1.name, ...
  // For display we should return all visible values, not just the first match.
  const nameKeys = candidates
    .filter((k) => /\.(\d+)\.name$/.test(k))
    .sort((a, b) => Number(a.match(/\.(\d+)\.name$/)?.[1] || 0) - Number(b.match(/\.(\d+)\.name$/)?.[1] || 0));
  if (nameKeys.length) {
    const vals = nameKeys.map((k) => row[k]).filter((v) => v !== null && v !== undefined && String(v).trim() !== "");
    return vals.length ? vals.join(", ") : null;
  }

  const preferred = candidates.find((k) => !k.endsWith(".id") && !k.endsWith(".type")) || candidates[0];
  return row[preferred] ?? null;
};

export const getFieldVals = (row, fieldId) => {
  const candidates = Object.keys(row).filter((k) => k === fieldId || k.startsWith(fieldId + "."));
  if (!candidates.length) return [];
  return candidates.map((k) => row[k]).filter((v) => v !== null && v !== undefined);
};

export const getEntityRefs = (row, fieldId) => {
  const out = [];

  const singleId = row?.[`${fieldId}.id`];
  const singleType = row?.[`${fieldId}.type`];
  const singleName = row?.[fieldId];
  if (singleId && singleType) {
    out.push({ id: singleId, type: singleType, name: singleName || String(singleId) });
  }

  const prefix = `${fieldId}.`;
  const idxSet = new Set();
  Object.keys(row || {}).forEach((k) => {
    if (!k.startsWith(prefix)) return;
    const m = k.slice(prefix.length).match(/^(\d+)\./);
    if (m) idxSet.add(Number(m[1]));
  });
  [...idxSet]
    .sort((a, b) => a - b)
    .forEach((i) => {
      const id = row?.[`${fieldId}.${i}.id`];
      const type = row?.[`${fieldId}.${i}.type`];
      const name = row?.[`${fieldId}.${i}.name`];
      if (id && type) out.push({ id, type, name: name || String(id) });
    });

  return out;
};

// conjunction: "AND" | "OR"
// conditions: [{ field: string, op: string, value: string }]
// options: { statusMap?: Record<string,{label:string}>, statusFields?: Set<string> }
export const applyConditions = (rows, conditions = [], conjunction = "AND", options = {}) => {
  if (!conditions.length) return rows;
  const toBool = (value) => {
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value !== 0;
    if (typeof value === "string") {
      const low = value.trim().toLowerCase();
      if (["true", "1", "yes", "y"].includes(low)) return true;
      if (["false", "0", "no", "n"].includes(low)) return false;
    }
    return null;
  };
  const match = (row, c) => {
    const candidates = Object.keys(row).filter((k) => k === c.field || k.startsWith(c.field + "."));
    const typeVals = candidates
      .filter((k) => k.endsWith(".type"))
      .map((k) => row[k])
      .filter((v) => v !== null && v !== undefined)
      .map((v) => String(v));
    const nativeVals = candidates
      .map((k) => row[k])
      .filter((v) => v !== null && v !== undefined);
    const rawVals = nativeVals.map((v) => String(v));
    const hasVals = rawVals.length > 0;
    const isStatusField = options.statusFields?.has(c.field);
    const labelVals = isStatusField ? rawVals.map((v) => String(options.statusMap?.[v]?.label ?? v)) : rawVals;
    const allVals = [...rawVals, ...labelVals];
    const uniqVals = [...new Set(allVals)];
    switch (c.op) {
      case "type is":
        return typeVals.some((v) => v === c.value);
      case "type is not":
        return typeVals.length === 0 || typeVals.every((v) => v !== c.value);
      case "is":
        return uniqVals.some((v) => v === c.value);
      case "is not":
        return !hasVals || uniqVals.every((v) => v !== c.value);
      case "is true":
        return nativeVals.some((v) => toBool(v) === true);
      case "is false":
        return nativeVals.some((v) => toBool(v) === false);
      case "contains":
        return uniqVals.some((v) => v.toLowerCase().includes(c.value.toLowerCase()));
      case "greater than": {
        const nums = uniqVals.map(Number).filter((v) => !isNaN(v));
        return nums.some((n) => n > Number(c.value));
      }
      case "less than": {
        const nums = uniqVals.map(Number).filter((v) => !isNaN(v));
        return nums.some((n) => n < Number(c.value));
      }
      case "is empty":
        return !hasVals || uniqVals.every((v) => !v.trim());
      case "is not empty":
        return hasVals && uniqVals.some((v) => v.trim());
      default:
        return true;
    }
  };
  return rows.filter((row) => (conjunction === "OR" ? conditions.some((c) => match(row, c)) : conditions.every((c) => match(row, c))));
};

export const applyAgg = (rows, fieldId, agg) => {
  const vals = rows.flatMap((r) => getFieldVals(r, fieldId));
  const nums = vals.map(Number).filter((v) => !isNaN(v));
  switch (agg) {
    case "Count":
      return rows.length;
    case "Count Distinct":
      return new Set(vals.map(String)).size;
    case "Sum":
      return nums.reduce((a, b) => a + b, 0);
    case "Avg":
      return nums.length ? +(nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1) : "—";
    case "Min":
      return nums.length ? Math.min(...nums) : "—";
    case "Max":
      return nums.length ? Math.max(...nums) : "—";
    case "% of Total":
      return null; // computed at render time
    default:
      return rows.length;
  }
};

// Build nested group tree
export const buildGroups = (rows, groupFields) => {
  if (!groupFields.length) return [{ key: "__all__", label: "All", depth: 0, rows, children: [] }];
  const nest = (innerRows, [field, ...rest], depth, parentKey = "root") => {
    const map = new Map();
    innerRows.forEach((row) => {
      const val = String(getFieldVal(row, field.id) ?? "(empty)");
      if (!map.has(val)) map.set(val, []);
      map.get(val).push(row);
    });
    return [...map.entries()].map(([label, subRows]) => ({
      key: `${parentKey}::${field.id}::${label}::${depth}`,
      label,
      fieldId: field.id,
      depth,
      rows: subRows,
      children: rest.length ? nest(subRows, rest, depth + 1, `${parentKey}::${field.id}::${label}`) : [],
    }));
  };
  return nest(rows, groupFields, 0, "root");
};

// Flatten tree for rendering
export const flattenGroups = (nodes, expanded) => {
  const out = [];
  nodes.forEach((node) => {
    out.push(node);
    if (expanded.has(node.key) && node.children.length) {
      out.push(...flattenGroups(node.children, expanded));
    }
  });
  return out;
};
