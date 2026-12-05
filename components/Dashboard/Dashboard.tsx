import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, Eye, EyeOff, GripVertical, LayoutDashboard, RotateCcw, Settings2 } from "lucide-react";

import { Button, EmptyState, IconButton, Select, cn } from "@/components/ui";
import {
  DashboardLayout,
  WIDGET_METRICS,
  WIDGET_WIDTHS,
  WidgetMetric,
  WidgetPlacement,
  WidgetWidth,
  moveWidget,
  setWidgetHidden,
  setWidgetMetric,
  setWidgetWidth,
  stepWidget,
} from "@/lib/dashboard/layout";
import { useDashboardLayout } from "@/lib/dashboard/useDashboardLayout";

export type DashboardWidget = {
  id: string;
  title: string;
  /** Offers a Plays / Duration choice in edit mode; the widget reads it from placement.metric */
  metrics?: boolean;
  render: (placement: WidgetPlacement) => ReactNode;
};

// One column on phones, two on tablets, six on desktops so thirds, halves and two-thirds all fit
const widthClass: Record<WidgetWidth, string> = {
  third: "xl:col-span-2",
  half: "xl:col-span-3",
  "two-thirds": "md:col-span-2 xl:col-span-4",
  full: "md:col-span-2 xl:col-span-6",
};

/**
 * A grid of widgets the user can hide, reorder (drag, or the arrow buttons) and resize in edit mode. The layout
 * is saved per user; defaults gives the widgets' starting order and widths, and toolbar sits beside the
 * Customize button.
 */
export default function Dashboard({
  widgets,
  defaults,
  toolbar,
}: {
  widgets: DashboardWidget[];
  defaults: DashboardLayout;
  toolbar?: (visibleIds: Set<string>) => ReactNode;
}) {
  const { t } = useTranslation("common");
  const { layout, save, reset } = useDashboardLayout(defaults);

  // While editing, changes go to a draft that Done saves and Cancel drops
  const [draft, setDraft] = useState<DashboardLayout | null>(null);
  // Set by Reset and cleared by any later edit, so Done can drop the saved layout instead of storing the defaults
  const [draftIsReset, setDraftIsReset] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  if (!layout) return null;

  const editing = draft !== null;
  const current = draft ?? layout;
  const byId = new Map(widgets.map((w) => [w.id, w]));
  const placements = current.widgets.filter((p) => byId.has(p.id));
  const visible = placements.filter((p) => !p.hidden);
  const hidden = placements.filter((p) => p.hidden);

  const edit = (next: DashboardLayout) => {
    setDraft(next);
    setDraftIsReset(false);
  };

  const finish = () => {
    if (draftIsReset) reset();
    else if (draft) save(draft);
    setDraft(null);
  };

  const widthLabels: Record<WidgetWidth, string> = {
    third: t("dashboard.width_third", "1/3"),
    half: t("dashboard.width_half", "1/2"),
    "two-thirds": t("dashboard.width_two_thirds", "2/3"),
    full: t("dashboard.width_full", "Full"),
  };

  const metricLabels: Record<WidgetMetric, string> = {
    plays: t("common.unit.plays", "Plays"),
    duration: t("common.duration", "Duration"),
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-stretch justify-end gap-3">
        {editing ? (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setDraft(defaults);
                setDraftIsReset(true);
              }}
            >
              <RotateCcw size={14} />
              {t("dashboard.reset", "Reset to default")}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setDraft(null)}>
              {t("common.cancel", "Cancel")}
            </Button>
            <Button size="sm" onClick={finish}>
              {t("common.done", "Done")}
            </Button>
          </>
        ) : (
          <>
            {toolbar?.(new Set(visible.map((p) => p.id)))}
            {/* Same frame as the toolbar controls beside it, and stretched to their height */}
            <IconButton
              label={t("dashboard.customize", "Customize")}
              onClick={() => setDraft(layout)}
              className="min-h-11 px-3.5 rounded-xl bg-surface/60 backdrop-blur-md border-border shadow-inner"
            >
              <Settings2 size={18} />
            </IconButton>
          </>
        )}
      </div>

      {editing && hidden.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 p-4 rounded-2xl bg-surface/50 border border-dashed border-border">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-wider mr-2">
            {t("dashboard.hidden_widgets", "Hidden widgets")}
          </span>
          {hidden.map((p) => (
            <Button key={p.id} variant="outline" size="sm" onClick={() => edit(setWidgetHidden(current, p.id, false))}>
              <EyeOff size={14} />
              {byId.get(p.id)!.title}
            </Button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <EmptyState
          Icon={LayoutDashboard}
          title={t("dashboard.empty_title", "No widgets shown")}
          message={t("dashboard.empty_message", "Use Customize to add widgets back.")}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-6">
          {visible.map((p, index) => {
            const widget = byId.get(p.id)!;
            return (
              <div
                key={p.id}
                draggable={editing}
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  setDraggingId(p.id);
                }}
                onDragOver={(e) => {
                  if (!draggingId || draggingId === p.id) return;
                  e.preventDefault();
                  setDropTargetId(p.id);
                }}
                onDragLeave={() => setDropTargetId((id) => (id === p.id ? null : id))}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggingId) edit(moveWidget(current, draggingId, p.id));
                  setDraggingId(null);
                  setDropTargetId(null);
                }}
                onDragEnd={() => {
                  setDraggingId(null);
                  setDropTargetId(null);
                }}
                className={cn(
                  "flex flex-col min-w-0",
                  widthClass[p.width],
                  editing && "rounded-3xl p-3 gap-3 outline-2 outline-dashed outline-border bg-surface/20 cursor-grab",
                  editing && dropTargetId === p.id && "outline-primary bg-primary/5",
                  draggingId === p.id && "opacity-50",
                )}
              >
                {editing && (
                  // The widget shows its own title below, so the toolbar only names it for screen readers
                  // One row at any width: the dropdowns give up space (their labels truncate) before anything wraps
                  <div role="group" aria-label={widget.title} className="flex items-center gap-2">
                    <GripVertical size={16} className="text-gray-500 shrink-0" aria-hidden />
                    {/* Phones show every widget full width, so widths are only offered where they apply */}
                    <div role="group" aria-label={t("dashboard.width", "Width")} className="hidden md:block w-28 min-w-0">
                      <Select<WidgetWidth>
                        data={WIDGET_WIDTHS.map((width) => ({ value: width }))}
                        value={p.width}
                        labelFn={(width) => widthLabels[width]}
                        onChange={(width) => edit(setWidgetWidth(current, p.id, width))}
                        widthPx={0}
                      />
                    </div>
                    {widget.metrics && (
                      <div className="w-36 min-w-0">
                        <Select<WidgetMetric>
                          data={WIDGET_METRICS.map((metric) => ({ value: metric }))}
                          value={p.metric ?? "plays"}
                          labelFn={(metric) => metricLabels[metric]}
                          onChange={(metric) => edit(setWidgetMetric(current, p.id, metric))}
                          widthPx={0}
                        />
                      </div>
                    )}
                    <span className="flex-1" />
                    <IconButton
                      label={t("dashboard.move_earlier", "Move earlier")}
                      disabled={index === 0}
                      onClick={() => edit(stepWidget(current, p.id, -1))}
                      className="shrink-0"
                    >
                      <ChevronLeft size={16} />
                    </IconButton>
                    <IconButton
                      label={t("dashboard.move_later", "Move later")}
                      disabled={index === visible.length - 1}
                      onClick={() => edit(stepWidget(current, p.id, 1))}
                      className="shrink-0"
                    >
                      <ChevronRight size={16} />
                    </IconButton>
                    <IconButton
                      label={t("dashboard.hide", "Hide")}
                      onClick={() => edit(setWidgetHidden(current, p.id, true))}
                      className="shrink-0"
                    >
                      <Eye size={16} />
                    </IconButton>
                  </div>
                )}
                {/* Links and controls inside widgets stay out of the way while arranging */}
                <div inert={editing} className={cn("flex-1 flex flex-col *:flex-1", editing && "pointer-events-none select-none")}>
                  {widget.render(p)}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
