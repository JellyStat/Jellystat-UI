import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { Check, ChevronDown, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '../cn';
import { focusRing } from '../tones';

export type TabBarItem<T extends string> = {
  value: T;
  label: string;
  icon: LucideIcon;
};

export type TabBarProps<T extends string> = {
  tabs: TabBarItem<T>[];
  value: T;
  onChange: (value: T) => void;
  // Accessible name for the tab list; also the title of the mobile drawer.
  label: string;
  // sm: tabs inside a header card, md: a standalone tab bar.
  size?: 'sm' | 'md';
  // Extra classes for the desktop pill bar, e.g. its background.
  barClassName?: string;
  className?: string;
};

// Page-level tabs. From sm up: a row of pills. On phones, where the pills don't fit:
// a button showing the current tab that opens a bottom drawer listing every tab.
export default function TabBar<T extends string>({
  tabs,
  value,
  onChange,
  label,
  size = 'md',
  barClassName,
  className,
}: TabBarProps<T>) {
  const [open, setOpen] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const index = Math.max(
    0,
    tabs.findIndex((tab) => tab.value === value)
  );
  const current = tabs[index];
  const iconSize = size === 'sm' ? 16 : 18;

  // Keep the active pill visible when the bar scrolls (tablet widths with many tabs).
  useEffect(() => {
    barRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [value]);

  const pick = (next: T) => {
    setOpen(false);
    onChange(next);
  };

  if (!current) return null;
  const CurrentIcon = current.icon;

  return (
    <div className={className}>
      {/* Phones: current tab + drawer */}
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label}: ${current.label}`}
        onClick={() => setOpen(true)}
        className={cn(
          'sm:hidden w-full min-h-14 flex items-center gap-3 p-2.5 pr-3.5 text-left rounded-2xl border border-border bg-surface/60 backdrop-blur-xl shadow-inner cursor-pointer',
          focusRing
        )}
      >
        <span className="size-9 shrink-0 rounded-xl bg-accent text-on-accent flex items-center justify-center shadow-md shadow-accent/20">
          <CurrentIcon size={18} aria-hidden="true" />
        </span>
        <span className="flex-1 min-w-0 truncate text-base font-bold text-fg-strong">
          {current.label}
        </span>
        <span className="text-xs font-semibold text-fg-subtle tabular-nums" aria-hidden="true">
          {index + 1} / {tabs.length}
        </span>
        <ChevronDown size={20} className="text-fg-muted shrink-0" aria-hidden="true" />
      </button>

      <Dialog open={open} onClose={() => setOpen(false)} className="relative z-50 sm:hidden">
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
        <div className="fixed inset-x-0 bottom-0 flex justify-center">
          {/* will-change-transform: without it, Firefox for Android stops drawing the bottom of the panel when its address bar hides */}
          <DialogPanel
            transition
            className="w-full max-h-[80dvh] overflow-y-auto rounded-t-3xl border-t border-border-strong bg-surface-raised px-3 pt-2.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-overlay will-change-transform duration-200 ease-out data-closed:translate-y-full"
          >
            <div
              className="mx-auto mb-3 h-1 w-10 rounded-full bg-border-strong"
              aria-hidden="true"
            />
            <DialogTitle
              as="h2"
              className="px-2 pb-2 text-xs font-bold uppercase tracking-wider text-fg-subtle"
            >
              {label}
            </DialogTitle>
            <ul className="flex flex-col gap-0.5">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = tab.value === value;
                return (
                  <li key={tab.value}>
                    <button
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => pick(tab.value)}
                      className={cn(
                        'w-full min-h-12 flex items-center gap-3.5 px-3 rounded-xl text-left text-[15px] font-semibold cursor-pointer',
                        isActive
                          ? 'bg-accent/15 text-accent'
                          : 'text-fg hover:bg-surface-hover',
                        focusRing
                      )}
                    >
                      <Icon size={20} aria-hidden="true" />
                      <span className="flex-1">{tab.label}</span>
                      {isActive && <Check size={18} strokeWidth={2.5} aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </DialogPanel>
        </div>
      </Dialog>

      {/* sm and up: pill bar */}
      <div ref={barRef} className="hidden sm:flex overflow-x-auto custom-scrollbar">
        <div
          role="tablist"
          aria-label={label}
          className={cn(
            'flex items-center p-1.5 bg-surface/60 backdrop-blur-xl border border-border rounded-2xl shadow-inner w-max shrink-0',
            barClassName
          )}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.value === value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onChange(tab.value)}
                className={cn(
                  'flex items-center justify-center gap-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all duration-300 cursor-pointer group',
                  size === 'sm' ? 'px-4 py-2' : 'px-5 py-2.5',
                  isActive
                    ? 'bg-accent text-on-accent shadow-md shadow-accent/20'
                    : 'text-fg-muted hover:text-fg-strong hover:bg-surface-hover',
                  focusRing
                )}
              >
                <Icon
                  size={iconSize}
                  aria-hidden="true"
                  className={cn(
                    'transition-colors',
                    isActive ? 'text-on-accent' : 'text-fg-subtle group-hover:text-fg'
                  )}
                />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
