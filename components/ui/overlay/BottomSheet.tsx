import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import IconButton from '../primitives/IconButton';

export type BottomSheetProps = {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  // Stays visible under the scrolling content, usually the action buttons.
  footer?: ReactNode;
};

// Dialog that slides up from the bottom edge, for phone layouts. Render it only while it is open.
export default function BottomSheet({ title, onClose, children, footer }: BottomSheetProps) {
  const { t } = useTranslation('common');
  return (
    <Dialog open onClose={onClose} className="relative z-50 focus:outline-none">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />

      <div className="fixed inset-0 flex items-end">
        {/* will-change-transform: without it, Firefox for Android stops drawing the bottom of the panel when its address bar hides */}
        <DialogPanel className="w-full max-h-[85dvh] flex flex-col rounded-t-2xl border border-b-0 border-border bg-surface shadow-overlay will-change-transform transition-transform duration-200 ease-out starting:translate-y-12 motion-reduce:transition-none">
          <div className="flex items-center justify-between gap-3 pl-5 pr-3 pt-4 pb-2">
            <DialogTitle as="h2" className="text-lg font-bold text-fg-strong tracking-tight">
              {title}
            </DialogTitle>
            <IconButton label={t('common.close', 'Close')} onClick={onClose}>
              <X size={18} aria-hidden="true" />
            </IconButton>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-5 pb-4">{children}</div>
          {footer && (
            <div className="flex gap-3 px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-border">
              {footer}
            </div>
          )}
        </DialogPanel>
      </div>
    </Dialog>
  );
}
