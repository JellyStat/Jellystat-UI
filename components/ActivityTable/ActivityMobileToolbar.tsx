import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Check, Library as LibraryIcon, SlidersHorizontal, X, type LucideIcon } from "lucide-react";

import type { LibrariesWithStats } from "@/lib/models/librariesWithStats";
import { Badge, BottomSheet, Button, IconButton, SegmentedControl } from "@/components/ui";
import type FilterItem from "../DataTableFilters/FilterItem";
import TextFilter from "../DataTableFilters/TextFilter";
import { ActivityFilterSheet } from "./ActivityFilterSheet";
import { formatFilterValue, getFilterFields, isFilterSet } from "./activityFilters";

const TITLE_KEY = "fullName";

export interface SortStatus {
  columnAccessor: string;
  direction: "asc" | "desc";
}

type Props = {
  filters: FilterItem[];
  /** Sets one filter, or removes it when the value is null. */
  onFilterChange: (key: string, value: FilterItem | null) => void;
  /** Replaces every filter except the title search. */
  onPanelApply: (filters: FilterItem[]) => void;
  onClearAll: () => void;
  libraries: LibrariesWithStats[];
  libraryIds: string[];
  onLibraryChange: (ids: string[]) => void;
  sortStatus: SortStatus;
  sortOptions: { value: string; label: string }[];
  onSortChange: (sort: SortStatus) => void;
};

/** Title search, filters and sorting for small screens, where the table header isn't shown. */
export function ActivityMobileToolbar({
  filters,
  onFilterChange,
  onPanelApply,
  onClearAll,
  libraries,
  libraryIds,
  onLibraryChange,
  sortStatus,
  sortOptions,
  onSortChange,
}: Props) {
  const { t } = useTranslation("common");
  const [openSheet, setOpenSheet] = useState<"filters" | "sort" | null>(null);

  const fields = getFilterFields(t);
  const title = filters.find((f) => f.key === TITLE_KEY)?.value;

  const pills: { key: string; label: string; text: string; Icon: LucideIcon; onRemove: () => void }[] = [];
  if (libraryIds.length > 0 && libraries.length > 0) {
    pills.push({
      key: "library",
      label: t("common.library", "Library"),
      text: libraries
        .filter((l) => libraryIds.includes(l.id))
        .map((l) => l.name)
        .join(", "),
      Icon: LibraryIcon,
      onRemove: () => onLibraryChange([]),
    });
  }
  for (const field of fields) {
    const value = filters.find((f) => f.key === field.key)?.value;
    if (value == null || !isFilterSet(value)) {
      continue;
    }
    const text = formatFilterValue(field, value, t);
    pills.push({
      key: field.key,
      label: field.label,
      // A bare number doesn't say what it counts
      text: field.kind === "number" ? `${field.label} ${text}` : text,
      Icon: field.Icon,
      onRemove: () => onFilterChange(field.key, null),
    });
  }

  const SortIcon = sortStatus.direction === "desc" ? ArrowDownWideNarrow : ArrowUpNarrowWide;
  const sortLabel = sortOptions.find((o) => o.value === sortStatus.columnAccessor)?.label ?? "";

  return (
    <div className="flex flex-col gap-2.5 p-3 bg-background/60 border-b border-border">
      <div className="flex items-center gap-2">
        <TextFilter
          keyName={TITLE_KEY}
          value={(title as string | undefined) ?? ""}
          onChange={(val) => onFilterChange(TITLE_KEY, val)}
          placeholder={t("activity.filter_by_title", "Filter by title")}
          inputClassName="h-11 rounded-xl border-border text-sm"
        />
        <Button
          variant="outline"
          className="relative shrink-0 size-11 p-0"
          onClick={() => setOpenSheet("filters")}
          aria-label={`${t("common.filter", "Filter")} (${pills.length})`}
        >
          <SlidersHorizontal size={18} aria-hidden="true" />
          {pills.length > 0 && (
            <Badge
              shape="pill"
              className="absolute -top-1.5 -right-1.5 px-1.5 py-0 bg-primary-solid text-on-primary tabular-nums tracking-normal"
            >
              {pills.length}
            </Badge>
          )}
        </Button>
        <Button
          variant="outline"
          className="shrink-0 size-11 p-0"
          onClick={() => setOpenSheet("sort")}
          aria-label={`${t("reports.designer.sort", "Sort")}: ${sortLabel}`}
        >
          <SortIcon size={18} aria-hidden="true" />
        </Button>
      </div>

      {pills.length > 0 && (
        <div className="-mx-3 px-3 py-0.5 flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {pills.map(({ key, label, text, Icon, onRemove }) => (
            <Badge key={key} tone="primary" className="gap-1.5 py-0 pr-0" title={label}>
              <Icon size={14} aria-hidden="true" className="shrink-0" />
              <span className="max-w-48 truncate">{text}</span>
              <IconButton label={`${t("common.clear", "Clear")}: ${label}`} onClick={onRemove}>
                <X size={14} aria-hidden="true" />
              </IconButton>
            </Badge>
          ))}
          {pills.length > 1 && (
            <Button variant="ghost" size="sm" className="shrink-0" onClick={onClearAll}>
              {t("common.clear", "Clear")}
            </Button>
          )}
        </div>
      )}

      {openSheet === "filters" && (
        <ActivityFilterSheet
          fields={fields}
          filters={filters}
          onApply={onPanelApply}
          libraries={libraries}
          libraryIds={libraryIds}
          onLibraryChange={onLibraryChange}
          onClose={() => setOpenSheet(null)}
        />
      )}

      {openSheet === "sort" && (
        <BottomSheet title={t("reports.designer.sort", "Sort")} onClose={() => setOpenSheet(null)}>
          <SegmentedControl
            label={t("reports.designer.sort", "Sort")}
            value={sortStatus.direction}
            onChange={(direction) => onSortChange({ ...sortStatus, direction })}
            options={[
              { value: "desc", label: t("common.sort_descending", "Descending") },
              { value: "asc", label: t("common.sort_ascending", "Ascending") },
            ]}
            className="mb-2 [&>div]:w-full [&_button]:flex-1"
          />
          {sortOptions.map((option) => {
            const selected = option.value === sortStatus.columnAccessor;
            return (
              <Button
                key={option.value}
                variant="ghost"
                className={selected ? "w-full justify-between text-fg-strong" : "w-full justify-between"}
                aria-pressed={selected}
                onClick={() => onSortChange({ ...sortStatus, columnAccessor: option.value })}
              >
                {option.label}
                {selected && <Check size={16} aria-hidden="true" className="text-primary-soft" />}
              </Button>
            );
          })}
        </BottomSheet>
      )}
    </div>
  );
}
