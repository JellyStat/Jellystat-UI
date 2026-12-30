import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, Library as LibraryIcon, type LucideIcon } from "lucide-react";

import type { LibrariesWithStats } from "@/lib/models/librariesWithStats";
import { BottomSheet, Button, Checkbox, cn, DateRangePicker, focusRing, Input, SegmentedControl } from "@/components/ui";
import FilterItem, { type DatesRangeValue } from "../DataTableFilters/FilterItem";
import { formatFilterValue, isFilterSet, toNumberRange, type FilterField, type FilterValue } from "./activityFilters";

type Props = {
  fields: FilterField[];
  filters: FilterItem[];
  /** Called with every filter that is set in the sheet. */
  onApply: (filters: FilterItem[]) => void;
  /** Empty hides the library section. */
  libraries: LibrariesWithStats[];
  /** Selected library ids; an empty list means "all libraries". */
  libraryIds: string[];
  onLibraryChange: (ids: string[]) => void;
  onClose: () => void;
};

/** All the activity filters in one panel. Nothing changes until Apply is pressed. */
export function ActivityFilterSheet({
  fields,
  filters,
  onApply,
  libraries,
  libraryIds,
  onLibraryChange,
  onClose,
}: Props) {
  const { t } = useTranslation("common");
  const [values, setValues] = useState<Record<string, FilterValue>>(() =>
    Object.fromEntries(filters.map((f) => [f.key, f.value])),
  );
  const [selectedLibraries, setSelectedLibraries] = useState(libraryIds);
  // Bumped by Clear to remount the calendar, which keeps its own selection
  const [clearCount, setClearCount] = useState(0);

  const setValue = (key: string, value: FilterValue) => setValues((prev) => ({ ...prev, [key]: value }));

  const toggleLibrary = (id: string) =>
    setSelectedLibraries((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));

  const clear = () => {
    setValues({});
    setSelectedLibraries([]);
    setClearCount((n) => n + 1);
  };

  const apply = () => {
    onApply(
      fields
        .filter((f) => isFilterSet(values[f.key]))
        .map((f) => {
          const value = values[f.key];
          return new FilterItem(f.key, typeof value === "string" ? value.trim() : value);
        }),
    );
    if (libraries.length > 0) {
      // Every library selected is the same as no filter
      onLibraryChange(selectedLibraries.length === libraries.length ? [] : selectedLibraries);
    }
    onClose();
  };

  const renderInput = (field: FilterField) => {
    const value = values[field.key];

    if (field.kind === "stream") {
      return (
        <SegmentedControl
          label={field.label}
          value={value == null ? "all" : value ? "direct" : "transcode"}
          onChange={(v) => setValue(field.key, v === "all" ? null : v === "direct")}
          options={[
            { value: "all", label: t("common.all", "All") },
            { value: "transcode", label: t("common.transcode", "Transcode") },
            { value: "direct", label: t("common.direct", "Direct") },
          ]}
          className="[&>div]:w-full [&_button]:flex-1 [&_button]:px-2"
        />
      );
    }

    if (field.kind === "date") {
      const [from, to] = (value as DatesRangeValue | null | undefined) ?? [null, null];
      return (
        <div className="flex justify-center [&>div]:p-0 [&>div]:border-0 [&>div]:shadow-none">
          <DateRangePicker
            key={clearCount}
            value={from ? { from, to: to ?? undefined } : undefined}
            onChange={(range) => setValue(field.key, [range?.from ?? null, range?.to ?? null])}
          />
        </div>
      );
    }

    if (field.kind === "number") {
      const range = toNumberRange(value);
      const numberInput = (end: "min" | "max", label: string) => (
        <label className="min-w-0 grid gap-1.5 text-xs text-fg-muted">
          {label}
          <Input
            type="number"
            min={0}
            inputMode="numeric"
            value={range[end] ?? ""}
            onChange={(e) => {
              const n = e.target.value === "" ? null : Math.max(0, Number(e.target.value));
              setValue(field.key, { ...range, [end]: n });
            }}
            className="no-spinner"
          />
        </label>
      );
      return (
        <div className="grid grid-cols-2 gap-3">
          {numberInput("min", t("common.min", "Min"))}
          {numberInput("max", t("common.max", "Max"))}
        </div>
      );
    }

    return (
      <Input
        type="text"
        aria-label={field.label}
        placeholder={t("common.filter", "Filter")}
        value={(value as string | null | undefined) ?? ""}
        onChange={(e) => setValue(field.key, e.target.value)}
      />
    );
  };

  return (
    <BottomSheet
      title={t("common.filter", "Filter")}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={clear}>
            {t("common.clear", "Clear")}
          </Button>
          <Button size="lg" className="flex-1" onClick={apply}>
            {t("reports.designer.apply", "Apply")}
          </Button>
        </>
      }
    >
      {libraries.length > 0 && (
        <Section
          label={t("common.library", "Library")}
          Icon={LibraryIcon}
          value={libraries
            .filter((l) => selectedLibraries.includes(l.id))
            .map((l) => l.name)
            .join(", ")}
        >
          <div className="grid grid-cols-2 gap-2">
            {libraries.map((library) => (
              <Checkbox
                key={library.id}
                variant="card"
                label={library.name}
                checked={selectedLibraries.includes(library.id)}
                onChange={() => toggleLibrary(library.id)}
              />
            ))}
          </div>
        </Section>
      )}

      {fields.map((field) => {
        const value = values[field.key];
        return (
          <Section
            key={field.key}
            label={field.label}
            Icon={field.Icon}
            value={isFilterSet(value) ? formatFilterValue(field, value, t) : ""}
            startOpen={field.kind === "stream"}
          >
            {renderInput(field)}
          </Section>
        );
      })}
    </BottomSheet>
  );
}

type SectionProps = {
  label: string;
  Icon: LucideIcon;
  /** Current value as text; empty when the filter is not set. */
  value: string;
  startOpen?: boolean;
  children: ReactNode;
};

// Sections that are already set start open, so there is no hunting for what is filtering the list.
function Section({ label, Icon, value, startOpen = false, children }: SectionProps) {
  const { t } = useTranslation("common");
  const [initiallyOpen] = useState(startOpen || value !== "");
  return (
    <details open={initiallyOpen} className="group/section border-b border-border last:border-b-0">
      <summary
        className={cn(
          "min-h-13 flex items-center gap-3 rounded-lg text-sm font-bold text-fg cursor-pointer list-none [&::-webkit-details-marker]:hidden",
          focusRing,
        )}
      >
        <Icon size={16} aria-hidden="true" className="shrink-0 text-fg-subtle" />
        <span className="shrink-0">{label}</span>
        <span className={cn("ml-auto min-w-0 truncate", value ? "text-primary-soft" : "font-normal text-fg-subtle")}>
          {value || t("common.all", "All")}
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="shrink-0 text-fg-subtle transition-transform group-open/section:rotate-180"
        />
      </summary>
      <div className="pt-1 pb-4">{children}</div>
    </details>
  );
}
