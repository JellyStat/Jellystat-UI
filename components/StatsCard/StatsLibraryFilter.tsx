import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Filter } from "lucide-react";
import { GridifyQueryBuilder, IGridifyQuery, ConditionalOperator as op } from "gridify-client";

import client from "@/lib/api";
import type { LibrariesWithStats } from "@/lib/models/librariesWithStats";
import LibraryTypes from "@/lib/models/enums/LibraryTypes";
import { cn, focusRing, Popover, PopoverPanel } from "@/components/ui";
import { PopoverButton } from "@/components/ui/headless";
import { storeLibraryFilter } from "@/lib/statsPreferences";
import StatsFilterChecklist from "./StatsFilterChecklist";

/** ANDs a "LibraryId is one of ids" group onto the base query. Empty ids leave it unchanged. */
export function applyLibraryFilter(gridify: IGridifyQuery | undefined, ids: string[]): IGridifyQuery | undefined {
  if (ids.length === 0) return gridify;
  const libraryQuery = new GridifyQueryBuilder().startGroup();
  ids.forEach((id, i) => {
    if (i > 0) libraryQuery.or();
    libraryQuery.addCondition("LibraryId", op.Equal, id);
  });
  const libraryFilter = libraryQuery.endGroup().build().filter;
  const base = gridify ?? new GridifyQueryBuilder().build();
  // "," is gridify's AND
  return { ...base, filter: base.filter ? `${base.filter},${libraryFilter}` : libraryFilter };
}

type Props = {
  /** Selected library ids; an empty list means "all libraries" (no filter). */
  value: string[];
  onChange: (ids: string[]) => void;
  /** localStorage key the selection is saved under. */
  storageKey: string;
  /** Library types left out of the list, e.g. ones the stat never covers. */
  excludeTypes?: LibraryTypes[];
};

// Filter icon button for a stats card header; opens a checklist of libraries and shows a
// count badge while only some of them are selected.
export default function StatsLibraryFilter({ value, onChange, storageKey, excludeTypes }: Props) {
  const { t } = useTranslation("common");
  const [libraries, setLibraries] = useState<LibrariesWithStats[]>([]);

  const excludeKey = (excludeTypes ?? []).join("|");
  useEffect(() => {
    client.Api.getLibraries(new GridifyQueryBuilder().addOrderBy("name").build())
      .then((res) => {
        const libs = (res?.data ?? []).filter((l) => !excludeTypes?.includes(l.type));
        setLibraries(libs);
        // Drop stored ids for libraries that no longer exist
        const valid = value.filter((id) => libs.some((l) => l.id === id));
        if (valid.length !== value.length) onChange(valid);
      })
      .catch((err) => console.error("Failed to load libraries", err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [excludeKey]);

  const changeFilter = (ids: string[]) => {
    onChange(ids);
    storeLibraryFilter(storageKey, ids);
  };

  const filterActive = value.length > 0;

  return (
    <Popover className="relative self-center">
      <PopoverButton
        disabled={libraries.length === 0}
        title={t("common.filter", "Filter")}
        aria-label={t("common.filter", "Filter")}
        className={cn(
          "relative flex items-center justify-center size-9 rounded-xl border bg-surface/80 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
          filterActive
            ? "border-primary text-primary"
            : "border-border text-fg-muted hover:text-fg-strong hover:border-border-strong data-open:border-primary",
          focusRing
        )}
      >
        <Filter size={16} />
        {filterActive && (
          <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-primary text-[10px] font-bold leading-4 text-on-primary text-center">
            {value.length}
          </span>
        )}
      </PopoverButton>
      <PopoverPanel anchor="bottom end" className="w-64">
        <StatsFilterChecklist
          title={t("common.libraries", "Libraries")}
          items={libraries.map((l) => ({ id: l.id, label: l.name }))}
          value={value}
          onChange={changeFilter}
        />
      </PopoverPanel>
    </Popover>
  );
}
