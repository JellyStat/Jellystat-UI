import { DashboardLayout, moveWidget, normalizeLayout, setWidgetHidden, setWidgetWidth, stepWidget } from "./layout";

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

  it("keeps the stored order, widths and hidden flags", () => {
    const stored = {
      version: 1,
      widgets: [
        { id: "c", width: "third", hidden: true },
        { id: "a", width: "full" },
        { id: "b", width: "half" },
      ],
    };
    expect(normalizeLayout(stored, defaults)).toEqual(stored);
  });

  it("drops unknown and repeated widgets and fixes bad widths", () => {
    const stored = {
      version: 1,
      widgets: [{ id: "gone", width: "full" }, { id: "b", width: "huge" }, { id: "b", width: "full" }, null, { id: "a", width: "half" }],
    };
    expect(normalizeLayout(stored, defaults).widgets).toEqual([
      { id: "b", width: "half" },
      { id: "a", width: "half" },
      { id: "c", width: "full" },
    ]);
  });

  it("adds widgets the stored layout doesn't know about at the end", () => {
    expect(ids(normalizeLayout({ version: 1, widgets: [{ id: "b", width: "third" }] }, defaults))).toEqual(["b", "a", "c"]);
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
