import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Select, cn, focusRing } from "@/components/ui";
import { THEME_OPTIONS, useThemePreference, type ThemePreference } from "@/lib/theme";

const themeIcons: Record<ThemePreference, LucideIcon> = {
  dark: Moon,
  light: Sun,
  system: Monitor,
};

function useThemeLabel() {
  const { t } = useTranslation("common");
  return (theme: ThemePreference) =>
    theme === "light"
      ? t("settings.theme_light", "Light")
      : theme === "system"
        ? t("settings.theme_system", "Match system")
        : t("settings.theme_dark", "Dark");
}

// Dropdown for the Settings > General page, next to the language and time format pickers.
export default function ThemeSwitcher() {
  const [theme, setTheme] = useThemePreference();
  const labelFn = useThemeLabel();

  return (
    <Select<ThemePreference>
      data={THEME_OPTIONS.map((value) => ({ value, Icon: themeIcons[value] }))}
      value={theme}
      onChange={setTheme}
      labelFn={labelFn}
    />
  );
}

// Icon-only three-way toggle for the sidebar footer. Full width, same height as Select, so it lines up with
// the server switcher below it.
export function ThemeToggle() {
  const { t } = useTranslation("common");
  const [theme, setTheme] = useThemePreference();
  const labelFn = useThemeLabel();

  return (
    <div
      role="radiogroup"
      aria-label={t("settings.theme", "Theme")}
      className="w-full grid grid-cols-3 gap-1 p-1 bg-surface/80 border border-border rounded-xl shadow-sm"
    >
      {THEME_OPTIONS.map((value) => {
        const Icon = themeIcons[value];
        const isActive = theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={labelFn(value)}
            title={labelFn(value)}
            onClick={() => setTheme(value)}
            className={cn(
              "h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer",
              isActive
                ? "bg-primary/10 text-primary-soft border border-primary/20"
                : "text-fg-muted hover:text-fg hover:bg-surface-hover border border-transparent",
              focusRing
            )}
          >
            <Icon size={16} />
          </button>
        );
      })}
    </div>
  );
}

// Single button for the mobile top bar: each tap moves to the next theme.
export function ThemeCycleButton() {
  const { t } = useTranslation("common");
  const [theme, setTheme] = useThemePreference();
  const labelFn = useThemeLabel();
  const Icon = themeIcons[theme];
  const next = THEME_OPTIONS[(THEME_OPTIONS.indexOf(theme) + 1) % THEME_OPTIONS.length];
  const label = `${t("settings.theme", "Theme")}: ${labelFn(theme)}`;

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={label}
      title={label}
      className={cn(
        "w-11 h-11 flex items-center justify-center rounded-xl text-fg-secondary hover:text-fg-strong hover:bg-surface-hover active:scale-95 transition-all cursor-pointer",
        focusRing
      )}
    >
      <Icon size={20} />
    </button>
  );
}
