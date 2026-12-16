import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@/components/ui/headless";
import { Check, ChevronDown } from "lucide-react";
import { FONT_FAMILIES } from "@/lib/reports/defaults";
import { firstFamily, fontStack, useReportFonts } from "@/lib/reports/fonts";
import { dt } from "./i18n";

const CATEGORY_LABELS: Record<string, string> = {
  get "sans-serif"() { return dt("reports.designer.sans_serif", "Sans serif"); },
  get serif() { return dt("reports.designer.serif", "Serif"); },
  get display() { return dt("reports.designer.display", "Display"); },
  get monospace() { return dt("reports.designer.monospace", "Monospace"); },
};

/** Bundled report fonts (rendered identically by the server), each shown in its own face, then system fonts. */
export default function FontPicker({ value, onChange }: { value: string; onChange: (stack: string) => void }) {
  const { families } = useReportFonts();
  const current = firstFamily(value).toLowerCase();
  const groups = Object.keys(CATEGORY_LABELS)
    .map((category) => ({ category, items: families.filter((f) => f.category === category) }))
    .filter((g) => g.items.length > 0);
  const system = FONT_FAMILIES.find((f) => f.value === value);
  const label = families.find((f) => f.family.toLowerCase() === current)?.family ?? system?.label ?? firstFamily(value) ?? dt("reports.designer.font", "Font");

  return (
    <Listbox value={value} onChange={onChange}>
      <ListboxButton
        className="w-full min-w-0 flex items-center justify-between gap-1 bg-background border border-border rounded-lg px-2 py-1 text-xs text-fg outline-none focus:border-primary cursor-pointer"
        onKeyDown={(ev) => ev.stopPropagation()}
      >
        <span className="truncate" style={{ fontFamily: value }}>
          {label}
        </span>
        <ChevronDown size={12} className="shrink-0 text-fg-subtle" />
      </ListboxButton>
      <ListboxOptions
        anchor="bottom start"
        className="z-[70] w-60 max-h-80 overflow-y-auto rounded-xl border border-border bg-surface p-1 shadow-overlay [--anchor-gap:4px] outline-none"
      >
        {groups.map((g) => (
          <div key={g.category}>
            <div className="px-3 pt-2 pb-1 text-xs font-semibold uppercase tracking-wider text-fg-subtle">{CATEGORY_LABELS[g.category]}</div>
            {g.items.map((f) => {
              const stack = fontStack(f);
              return (
                <ListboxOption
                  key={f.family}
                  value={stack}
                  className="group flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-fg-secondary cursor-pointer data-focus:bg-surface-hover data-focus:text-fg-strong"
                >
                  <Check size={13} className={f.family.toLowerCase() === current ? "text-primary shrink-0" : "invisible shrink-0"} />
                  <span className="truncate" style={{ fontFamily: stack }}>
                    {f.family}
                  </span>
                </ListboxOption>
              );
            })}
          </div>
        ))}
        <div
          className="px-3 pt-2 pb-1 text-xs font-semibold uppercase tracking-wider text-fg-subtle"
          title={dt("reports.designer.depends_on_the_fonts_installed_where_the_report", "Depends on the fonts installed where the report is viewed or rendered")}
        >
          {dt("reports.designer.system_fonts", "System fonts")}
        </div>
        {FONT_FAMILIES.map((f) => (
          <ListboxOption
            key={f.value}
            value={f.value}
            className="group flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-fg-secondary cursor-pointer data-focus:bg-surface-hover data-focus:text-fg-strong"
          >
            <Check size={13} className="invisible text-primary shrink-0 group-data-selected:visible" />
            <span className="truncate" style={{ fontFamily: f.value }}>
              {f.label}
            </span>
          </ListboxOption>
        ))}
      </ListboxOptions>
    </Listbox>
  );
}
