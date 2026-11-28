// Chart colours as hex, for libraries that need literal values (recharts, canvas, PDF export).
// Keep in sync with the tokens in styles/globals.css.
export const chartColors = {
  primary: '#aa3bff',
  accent: '#00a4dc',
  success: '#34d399',
  warning: '#fbbf24',
  danger: '#f43f5e',
  info: '#38bdf8',
  grid: '#27272a', // --color-border
  cursor: '#3f3f46', // --color-border-strong
  axis: '#71717a', // zinc-500, axis labels
  tooltipBg: '#121214', // --color-surface
  tooltipText: '#e5e7eb', // gray-200
} as const;

// Ordered series palette for multi-series and categorical charts.
export const chartSeries: readonly string[] = [
  chartColors.primary,
  chartColors.accent,
  chartColors.success,
  chartColors.warning,
  chartColors.danger,
  '#67e8f9', // pale aqua; chartColors.info is too close to accent to tell apart
  // Extra series-only colours, picked to stay distinct from the ones above on the dark surface
  '#15803d', // green
  '#f9a8d4', // pink
  '#2563eb', // blue
  '#a16207', // brown
  '#e879f9', // fuchsia
  '#a3e635', // lime
];
