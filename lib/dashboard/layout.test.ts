import { DashboardLayout, moveWidget, normalizeLayout, setWidgetHidden, setWidgetMetric, setWidgetWidth, stepWidget } from "./layout";

const defaults: DashboardLayout = {
  version: 1,
  widgets: [
    { id: "a", width: "third" },
    { id: "b", width: "half" },
    { id: "c", width: "full" },
  ],
};

const ids = (layout: DashboardLayout) => layout.widgets.map((w) => w.id);

describe("normalizeLayout", () => {
  it("uses the defaults for anything that isn't a version 1 layout", () => {
    expect(normalizeLayout(null, defaults)).toBe(defaults);
    expect(normalizeLayout("nope", defaults)).toBe(defaults);
    expect(normalizeLayout({ version: 2, widgets: [] }, defaults)).toBe(defaults);
    expect(normalizeLayout({ version: 1 }, defaults)).toBe(defaults);
  });

  it("keeps the stored order, widths, hidden flags and metrics", () => {
    const stored = {
      version: 1,
      widgets: [
        { id: "c", width: "third", hidden: true, metric: "duration" },
        { id: "a", width: "full" },
        { id: "b", width: "half", metric: "duration" },
      ],
    };
    expect(normalizeLayout(stored, defaults)).toEqual(stored);
  });

  it("drops metrics other than duration", () => {
    const stored = { version: 1, widgets: [{ id: "a", width: "third", metric: "plays" }, { id: "b", width: "half", metric: "bogus" }] };
    expect(normalizeLayout(stored, defaults).widgets.slice(0, 2)).toEqual([
      { id: "a", width: "third" },
      { id: "b", width: "half" },
    ]);
  });

  it("drops unknown and repeated widgets and fixes bad widths", () => {
    const stored = {
      version: 1,
      widgets: [{ id: "gone", width: "full" }, { id: "b", width: "huge" }, { id: "b", width: "full" }, null, { id: "a", width: "half" }],
    };
    expect(normalizeLayout(stored, defaults).widgets).toEqual([
      { id: "b", width: "half" },
      { id: "c", width: "full" },
      { id: "a", width: "half" },
    ]);
  });

  it("adds widgets the stored layout doesn't know about after their neighbour in the defaults", () => {
    expect(ids(normalizeLayout({ version: 1, widgets: [{ id: "b", width: "third" }] }, defaults))).toEqual(["a", "b", "c"]);
    expect(ids(normalizeLayout({ version: 1, widgets: [{ id: "c", width: "full" }, { id: "a", width: "third" }] }, defaults))).toEqual([
      "c",
      "a",
      "b",
    ]);
  });

  it("keeps consecutive new widgets together in their default order", () => {
    const wider: DashboardLayout = {
      version: 1,
      widgets: [...defaults.widgets.slice(0, 2), { id: "x", width: "third" }, { id: "y", width: "third" }, defaults.widgets[2]],
    };
    expect(ids(normalizeLayout({ version: 1, widgets: [{ id: "c", width: "full" }, { id: "b", width: "half" }, { id: "a", width: "third" }] }, wider))).toEqual([
      "c",
      "b",
      "x",
      "y",
      "a",
    ]);
  });
});

describe("layout edits", () => {
  it("sets a width and hides and shows widgets", () => {
    const narrow = setWidgetWidth(defaults, "c", "third");
    expect(narrow.widgets[2]).toEqual({ id: "c", width: "third" });

    const hidden = setWidgetHidden(defaults, "b", true);
    expect(hidden.widgets[1]).toEqual({ id: "b", width: "half", hidden: true });
    expect(setWidgetHidden(hidden, "b", false).widgets[1]).toEqual({ id: "b", width: "half" });
  });

  it("sets a metric and keeps it through hiding and showing", () => {
    const duration = setWidgetMetric(defaults, "a", "duration");
    expect(duration.widgets[0]).toEqual({ id: "a", width: "third", metric: "duration" });

    const shown = setWidgetHidden(setWidgetHidden(duration, "a", true), "a", false);
    expect(shown.widgets[0]).toEqual({ id: "a", width: "third", metric: "duration" });
    expect(setWidgetMetric(shown, "a", "plays").widgets[0]).toEqual({ id: "a", width: "third" });
  });

  it("moves a widget onto another's place", () => {
    expect(ids(moveWidget(defaults, "a", "c"))).toEqual(["b", "c", "a"]);
    expect(ids(moveWidget(defaults, "c", "a"))).toEqual(["c", "a", "b"]);
    expect(moveWidget(defaults, "a", "missing")).toBe(defaults);
  });

  it("steps past hidden widgets and stops at the ends", () => {
    const withHidden = setWidgetHidden(defaults, "b", true);
    expect(ids(stepWidget(withHidden, "a", 1))).toEqual(["c", "b", "a"]);
    expect(stepWidget(defaults, "a", -1)).toBe(defaults);
    expect(stepWidget(defaults, "c", 1)).toBe(defaults);
  });
});
