import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { UserRound } from "lucide-react";
import { GridifyQueryBuilder, ConditionalOperator as op } from "gridify-client";

import client from "@/lib/api";
import type { Users } from "@/lib/models/users";
import { cn, focusRing, Popover, PopoverPanel } from "@/components/ui";
import { PopoverButton } from "@/components/ui/headless";
import StatsFilterChecklist from "./StatsFilterChecklist";

/** ANDs a "UserId is one of ids" group onto a gridify query builder. Empty ids leave it unchanged. */
export function addUserFilter(query: GridifyQueryBuilder, ids: string[]) {
  if (ids.length === 0) return;
  query.and();
  query.startGroup();
  ids.forEach((id, i) => {
    if (i > 0) query.or();
    query.addCondition("UserId", op.Equal, id);
  });
  query.endGroup();
}

type Props = {
  /** Selected user ids; an empty list means "all users" (no filter). */
  value: string[];
  onChange: (ids: string[]) => void;
};

// User icon button for a stats card header; opens a checklist of users and shows a
// count badge while only some of them are selected.
export default function StatsUserFilter({ value, onChange }: Props) {
  const { t } = useTranslation("common");
  const [users, setUsers] = useState<Users[]>([]);

  useEffect(() => {
    client.Api.getUsers(new GridifyQueryBuilder().setPageSize(1000).addOrderBy("username").build())
      .then((res) => {
        const list = res?.data ?? [];
        setUsers(list);
        // Drop stored ids for users that no longer exist
        const valid = value.filter((id) => list.some((u) => u.id === id));
        if (valid.length !== value.length) onChange(valid);
      })
      .catch((err) => console.error("Failed to load users", err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filterActive = value.length > 0;

  return (
    <Popover className="relative self-center">
      <PopoverButton
        disabled={users.length === 0}
        title={t("common.users", "Users")}
        aria-label={t("common.users", "Users")}
        className={cn(
          "relative flex items-center justify-center size-9 rounded-xl border bg-surface/80 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
          filterActive
            ? "border-primary text-primary"
            : "border-border text-fg-muted hover:text-fg-strong hover:border-border-strong data-open:border-primary",
          focusRing
        )}
      >
        <UserRound size={16} />
        {filterActive && (
          <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-primary text-[10px] font-bold leading-4 text-on-primary text-center">
            {value.length}
          </span>
        )}
      </PopoverButton>
      <PopoverPanel anchor="bottom end" className="w-64">
        <StatsFilterChecklist
          title={t("common.users", "Users")}
          items={users.map((u) => ({ id: u.id, label: u.username }))}
          value={value}
          onChange={onChange}
        />
      </PopoverPanel>
    </Popover>
  );
}

