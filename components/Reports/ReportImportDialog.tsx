import { AlertCircle, AlertTriangle } from "lucide-react";
import type { ReportImportResult } from "@/lib/models/reports";
import { Modal, ModalPanel, ModalTitle } from "@/components/ui";
import { dt } from "./designer/i18n";

/** Shows what's wrong with an imported file. Errors block the import; warnings let the user decide. */
export default function ReportImportDialog({
  fileName,
  result,
  onImport,
  onClose,
}: {
  fileName: string;
  result: ReportImportResult;
  onImport: () => void;
  onClose: () => void;
}) {
  const blocked = !result.valid;
  const list = (items: string[], className: string, icon: React.ReactNode) =>
    items.map((item, i) => (
      <li key={i} className={`flex gap-2 text-sm ${className}`}>
        <span className="shrink-0 mt-0.5">{icon}</span>
        <span className="min-w-0 break-words">{item}</span>
      </li>
    ));

  return (
    <Modal open onClose={onClose}>
        <ModalPanel className="p-0 md:p-0 max-w-lg max-h-[80dvh] flex flex-col">
          <div className="px-5 py-4 border-b border-border">
            <ModalTitle className="text-lg font-bold text-fg-strong">
              {blocked ? dt("reports.designer.errors.this_report_can_t_be_imported", "This report can't be imported") : dt("reports.designer.check_before_importing", "Check before importing")}
            </ModalTitle>
            <p className="text-xs text-fg-subtle mt-1 break-all">{fileName}</p>
          </div>
          <ul className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
            {list(result.errors, "text-danger", <AlertCircle size={15} />)}
            {list(result.warnings, "text-warning", <AlertTriangle size={15} />)}
          </ul>
          <div className="flex justify-end gap-2 px-5 py-3 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-bold border border-border text-fg-secondary hover:text-fg-strong cursor-pointer"
            >
              {blocked ? dt("common.close", "Close") : dt("common.cancel", "Cancel")}
            </button>
            {!blocked && (
              <button
                type="button"
                onClick={onImport}
                className="px-4 py-2 rounded-xl text-sm font-bold bg-primary-solid hover:bg-primary-solid-hover text-on-primary cursor-pointer"
              >
                {dt("reports.designer.import_anyway", "Import anyway")}
              </button>
            )}
          </div>
        </ModalPanel>
    </Modal>
  );
}
