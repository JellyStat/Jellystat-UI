// Chart colours for recharts. The brand colours are hex because they are the same in every theme; the neutrals
// are CSS variables so they follow the active theme (SVG attributes accept var()).
// Keep in sync with the tokens in styles/globals.css.
export const chartColors = {
  primary: "#aa3bff",
  accent: "#00a4dc",
  success: "#34d399",
  warning: "#fbbf24",
  danger: "#f43f5e",
  info: "#38bdf8",
  grid: "var(--color-border)",
  cursor: "var(--color-border-strong)",
  axis: "var(--chart-axis)", // axis labels
  tooltipBg: "var(--color-surface)",
  tooltipText: "var(--color-fg)",
} as const;

// Ordered series palette for multi-series and categorical charts.
export const chartSeries: readonly string[] = [
  chartColors.primary,
  chartColors.accent,
  chartColors.success,
  chartColors.warning,
  chartColors.danger,
  "#67e8f9", // pale aqua; chartColors.info is too close to accent to tell apart
  "#15803d", // green
  "#f9a8d4", // pink
  "#2563eb", // blue
  "#a16207", // brown
  "#e879f9", // fuchsia
  "#a3e635", // lime
];
