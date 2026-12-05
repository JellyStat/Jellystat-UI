// The overview's widget layout: which widgets show, in what order, how wide and what leaderboards rank by.
// Heights follow content.

export const WIDGET_WIDTHS = ["third", "half", "two-thirds", "full"] as const;
export type WidgetWidth = (typeof WIDGET_WIDTHS)[number];

// What a leaderboard ranks by; only stored when it isn't the default, plays
export const WIDGET_METRICS = ["plays", "duration"] as const;
export type WidgetMetric = (typeof WIDGET_METRICS)[number];

export type WidgetPlacement = {
  id: string;
  width: WidgetWidth;
  hidden?: boolean;
  metric?: "duration";
};

function placement(id: string, width: WidgetWidth, hidden: boolean, metric: WidgetMetric | undefined): WidgetPlacement {
  return { id, width, ...(hidden && { hidden: true }), ...(metric === "duration" && { metric }) };
}

export type DashboardLayout = {
  version: 1;
  widgets: WidgetPlacement[];
};

/**
 * Turns a stored layout (possibly from an older or newer UI, or not a layout at all) into one for the widgets
 * this UI offers: unknown and repeated widgets are dropped, bad widths fall back to the default, and widgets the
 * stored layout doesn't know about are added after their neighbour in the defaults, with their default width.
 */
export function normalizeLayout(raw: unknown, defaults: DashboardLayout): DashboardLayout {
  const defaultWidth = new Map(defaults.widgets.map((w) => [w.id, w.width]));
  const stored = raw && typeof raw === "object" && (raw as DashboardLayout).version === 1 ? (raw as DashboardLayout).widgets : null;
  if (!Array.isArray(stored)) return defaults;

  const seen = new Set<string>();
  const widgets: WidgetPlacement[] = [];
  for (const entry of stored) {
    if (!entry || typeof entry !== "object" || !defaultWidth.has(entry.id) || seen.has(entry.id)) continue;
    seen.add(entry.id);
    const width = WIDGET_WIDTHS.includes(entry.width) ? entry.width : defaultWidth.get(entry.id)!;
    widgets.push(placement(entry.id, width, entry.hidden === true, entry.metric));
  }

  // A widget the stored layout doesn't know about goes right after the widget before it in the defaults, so new
  // widgets land beside related ones; with nothing before it, it goes first
  defaults.widgets.forEach((widget, i) => {
    if (seen.has(widget.id)) return;
    const previous = i > 0 ? widgets.findIndex((w) => w.id === defaults.widgets[i - 1].id) : -1;
    widgets.splice(previous + 1, 0, widget);
    seen.add(widget.id);
  });

  return { version: 1, widgets };
}

export function setWidgetWidth(layout: DashboardLayout, id: string, width: WidgetWidth): DashboardLayout {
  return { ...layout, widgets: layout.widgets.map((w) => (w.id === id ? { ...w, width } : w)) };
}

export function setWidgetHidden(layout: DashboardLayout, id: string, hidden: boolean): DashboardLayout {
  return {
    ...layout,
    widgets: layout.widgets.map((w) => (w.id === id ? placement(w.id, w.width, hidden, w.metric) : w)),
  };
}

export function setWidgetMetric(layout: DashboardLayout, id: string, metric: WidgetMetric): DashboardLayout {
  return {
    ...layout,
    widgets: layout.widgets.map((w) => (w.id === id ? placement(w.id, w.width, w.hidden === true, metric) : w)),
  };
}

/** Moves a widget to where targetId is now, so it ends up just before or after it depending on direction. */
export function moveWidget(layout: DashboardLayout, id: string, targetId: string): DashboardLayout {
  const from = layout.widgets.findIndex((w) => w.id === id);
  const to = layout.widgets.findIndex((w) => w.id === targetId);
  if (from < 0 || to < 0 || from === to) return layout;

  const widgets = [...layout.widgets];
  const [moved] = widgets.splice(from, 1);
  widgets.splice(to, 0, moved);
  return { ...layout, widgets };
}

/** Swaps a widget with the previous (-1) or next (1) visible widget; hidden widgets keep their places. */
export function stepWidget(layout: DashboardLayout, id: string, direction: -1 | 1): DashboardLayout {
  const visible = layout.widgets.filter((w) => !w.hidden);
  const index = visible.findIndex((w) => w.id === id);
  const neighbour = visible[index + direction];
  if (index < 0 || !neighbour) return layout;

  const widgets = [...layout.widgets];
  const a = widgets.findIndex((w) => w.id === id);
  const b = widgets.findIndex((w) => w.id === neighbour.id);
  [widgets[a], widgets[b]] = [widgets[b], widgets[a]];
  return { ...layout, widgets };
}
