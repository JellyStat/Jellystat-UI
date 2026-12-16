import React, { useEffect, useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { IGridifyQuery } from "gridify-client";
import { Sparkles, AlertCircle } from "lucide-react";

import client from "@/lib/api";
import type { RecentlyAdded } from "@/lib/models/RecentlyAdded";
import ItemCards from "../ItemsCards/ItemCards";
import NoData from "../ErrorCards/NoData";
import { Spinner } from "@/components/ui";

type Props = {
  gridify?: IGridifyQuery;
  grouped?: boolean;
};

export default function RecentlyAdded({ gridify, grouped = true }: Props) {
  const { t } = useTranslation("common");

  const [items, setItems] = useState<RecentlyAdded[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isCancelledRef = useRef(false);

  const fetchItems = async () => {
    isCancelledRef.current = false;
    setLoading(true);
    setError(null);
    try {
      const res = await client.Api.getRecentlyAdded(gridify, grouped);
      if (!isCancelledRef.current) setItems(res?.data ?? []);
    } catch (err: any) {
      if (!isCancelledRef.current) setError(err?.message ?? String(err));
    } finally {
      if (!isCancelledRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    isCancelledRef.current = false;
    fetchItems();
    return () => {
      isCancelledRef.current = true;
    };
  }, [gridify]);

  return (
    <div className="flex flex-col w-full animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Sparkles size={28} className="text-accent" />
        <h2 className="text-xl font-bold text-fg-strong tracking-tight">{t("recently_added.title", "Recently Added")}</h2>
      </div>

      <div className="relative w-full">
        {loading && (
          <div className="w-full h-72 bg-surface/30 border border-border rounded-2xl flex flex-col items-center justify-center animate-pulse motion-reduce:animate-none shadow-inner">
            <Spinner size={32} className="text-primary mb-3" />
            <span className="text-fg-subtle font-medium">{t("common.loading", "Loading")}</span>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-danger/10 border border-danger/20 flex items-start gap-3">
            <AlertCircle size={18} className="text-danger shrink-0 mt-0.5" />
            <p className="text-sm text-danger/90 font-medium">{error}</p>
          </div>
        )}

        {!loading && !error && items.length > 0 && <ItemCards items={items} />}

        {!loading && !error && items.length === 0 && (
          <div className="w-full">
            <NoData
              title={t("empty.no_items_found", "No Items Found")}
              message={t("empty.no_items_in_your_library", "No items in your library")}
              Icon={Sparkles}
            />
          </div>
        )}
      </div>
    </div>
  );
}
