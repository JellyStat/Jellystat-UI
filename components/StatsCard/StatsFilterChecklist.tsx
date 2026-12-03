import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Checkbox, cn, focusRing } from "@/components/ui";

type Props = {
  title: ReactNode;
  items: { id: string; label: ReactNode }[];
  /** Applied ids; an empty list means "all" (no filter). */
  value: string[];
  onChange: (ids: string[]) => void;
};

// Checklist for a stats filter popover, with a "Select all" / "Clear selection" toggle. Render it
// inside the panel so its ticks reset to the applied filter each time the panel opens.
export default function StatsFilterChecklist({ title, items, value, onChange }: Props) {
  const { t } = useTranslation("common");
  const allIds = items.map((i) => i.id);
  // The ticks live here so they update instantly; the card only hears about them after a pause
  // (re-rendering a chart on every click is what made the boxes lag).
  const [checkedIds, setCheckedIds] = useState<string[]>(() => (value.length === 0 ? allIds : value));

  // Ticking everything means no filter. An empty list (after "Clear selection" or unticking the
  // last item) is never sent: the card keeps its current filter until something is ticked.
  const pending = useRef<string[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flush = () => {
    clearTimeout(timer.current);
    const next = pending.current;
    pending.current = null;
    if (!next || next.length === 0) return;
    const ids = next.length >= allIds.length ? [] : next;
    const unchanged = ids.length === value.length && ids.every((id) => value.includes(id));
    if (!unchanged) onChange(ids);
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;
  // Apply a change still waiting when the panel closes
  useEffect(() => () => flushRef.current(), []);

  const update = (next: string[]) => {
    setCheckedIds(next);
    pending.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 400);
  };
  const toggle = (id: string) =>
    update(checkedIds.includes(id) ? checkedIds.filter((x) => x !== id) : [...checkedIds, id]);
  const allChecked = checkedIds.length === allIds.length;
  const toggleAll = () => update(allChecked ? [] : allIds);

  return (
    <div className="bg-surface border border-border rounded-2xl shadow-2xl shadow-black/60 p-3">
      <div className="flex items-center justify-between gap-2 px-1 pb-2 mb-2 border-b border-border/50">
        <span className="text-xs font-bold uppercase tracking-widest text-gray-500">{title}</span>
        <button
          type="button"
          onClick={toggleAll}
          className={cn(
            "text-xs font-bold text-gray-400 hover:text-accent transition-colors cursor-pointer rounded-md",
            focusRing
          )}
        >
          {allChecked
            ? t("statistics.clear_selection", "Clear selection")
            : t("statistics.select_all", "Select all")}
        </button>
      </div>
      <div className="flex flex-col gap-1 max-h-72 overflow-y-auto">
        {items.map((item) => (
          <Checkbox
            key={item.id}
            label={item.label}
            checked={checkedIds.includes(item.id)}
            onChange={() => toggle(item.id)}
            className="px-1 py-1.5 rounded-lg hover:bg-white/5"
          />
        ))}
      </div>
    </div>
  );
}
