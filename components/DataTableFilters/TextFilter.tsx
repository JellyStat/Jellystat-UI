import React, { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import FilterItem from "./FilterItem";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { useTranslation } from "react-i18next";
import { cn } from "@/components/ui";

export default function TextFilter({
  keyName,
  value,
  onChange,
  placeholder,
  inputClassName,
}: {
  keyName: string;
  value: string;
  onChange: (value: FilterItem | null) => void;
  placeholder?: string;
  inputClassName?: string;
}) {
  const [query, setQuery] = useState(value);
  const [disableDebounce, setDisableDebounce] = useState(false);
  const debounced = useDebounce(query, 400);

  const { t } = useTranslation("common");

  useEffect(() => {
    if (disableDebounce) {
      setDisableDebounce(false);
      return;
    }
    if (debounced.trim() === value.trim()) return;

    if (debounced.trim() === "") {
      onChange(null);
    } else {
      onChange(new FilterItem(keyName, debounced.trim()));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const clearQuery = () => {
    setDisableDebounce(true);
    setQuery("");
    onChange(null);
  };

  return (
    <div className="relative flex items-center w-full group min-w-[100px]">
      {/* Left Search Icon */}
      <div className="absolute left-2.5 text-gray-500 transition-colors pointer-events-none">
        <Search size={14} />
      </div>

      {/* Tailwind Input */}
      <input
        type="text"
        placeholder={placeholder ?? t("common.filter", "Filter")}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className={cn(
          "w-full bg-surface/80 border border-transparent hover:border-border rounded py-1.5 pl-8 pr-8 text-xs text-gray-200 placeholder:text-gray-500 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary transition-all shadow-inner",
          inputClassName,
        )}
      />

      {/* Right Clear Icon (Only visible when there is text) */}
      {query && (
        <button
          onClick={clearQuery}
          className="absolute right-2 text-gray-500 hover:text-danger transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
          title={t("common.clear", "Clear")}
            aria-label={t("common.clear", "Clear")}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
