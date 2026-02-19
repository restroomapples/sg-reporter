export const STATUS = {
  fin: { label: "Final", color: "#22A665", bg: "#E8F8F0" },
  rev: { label: "Pending Review", color: "#D4830A", bg: "#FEF3E2" },
  ip: { label: "In Progress", color: "#2B7FE0", bg: "#E8F2FD" },
  wtg: { label: "Waiting", color: "#7A8394", bg: "#F2F3F5" },
  hld: { label: "On Hold", color: "#9B59B6", bg: "#F5EEF8" },
  omt: { label: "Omitted", color: "#B04040", bg: "#FDEEEE" },
};

export const AGGS = ["Count", "Sum", "Avg", "Min", "Max", "% of Total", "Count Distinct", "Variance (A-B)", "Variance % ((A-B)/B)", "Ratio (A/B)"];

export const TH = {
  padding: "8px 14px",
  borderBottom: "2px solid #DDE1E9",
  background: "#F7F8FC",
  fontSize: 10.5,
  fontWeight: 700,
  color: "#7A8394",
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  whiteSpace: "nowrap",
  position: "sticky",
  top: 0,
  zIndex: 2,
};

export const TD = {
  padding: "6px 14px",
  borderBottom: "1px solid #F0F2F6",
  fontSize: 12.5,
  color: "#2D3748",
  whiteSpace: "nowrap",
};
