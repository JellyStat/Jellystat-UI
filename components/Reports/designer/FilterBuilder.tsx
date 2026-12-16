import clsx from "clsx";
import { FolderPlus, Plus, Trash2 } from "lucide-react";
import type { ReportFieldInfo, ReportFilterNode, ReportParameter } from "@/lib/models/reports";
import { inputClass, NumberInput, Select, TextInput } from "./controls";
import { dt } from "./i18n";

// Getters so the labels follow the current language.
export const OPERATOR_LABELS: Record<string, string> = {
  get eq() { return dt("reports.designer.equals", "equals"); },
  get neq() { return dt("reports.designer.does_not_equal", "does not equal"); },
  get gt() { return dt("reports.designer.greater_than", "greater than"); },
  get gte() { return dt("reports.designer.greater_than_or_equal_to", "greater than or equal to"); },
  get lt() { return dt("reports.designer.less_than", "less than"); },
  get lte() { return dt("reports.designer.less_than_or_equal_to", "less than or equal to"); },
  get contains() { return dt("reports.designer.contains", "contains"); },
  get notContains() { return dt("reports.designer.does_not_contain", "does not contain"); },
  get startsWith() { return dt("reports.designer.starts_with", "starts with"); },
  get endsWith() { return dt("reports.designer.ends_with", "ends with"); },
  get isNull() { return dt("reports.designer.is_empty", "is empty"); },
  get isNotNull() { return dt("reports.designer.is_not_empty", "is not empty"); },
  get in() { return dt("reports.designer.in", "in"); },
  get notIn() { return dt("reports.designer.not_in", "not in"); },
  get between() { return dt("reports.designer.between", "between"); },
  get lastNDays() { return dt("reports.designer.in_the_last_n_days", "in the last N days"); },
  get lastNHours() { return dt("reports.designer.in_the_last_n_hours", "in the last N hours"); },
  get notLastNDays() { return dt("reports.designer.not_in_the_last_n_days", "not in the last N days"); },
  get notLastNHours() { return dt("reports.designer.not_in_the_last_n_hours", "not in the last N hours"); },
  get today() { return dt("reports.designer.is_today", "is today"); },
  get thisMonth() { return dt("reports.designer.is_this_month", "is this month"); },
  get thisYear() { return dt("reports.designer.is_this_year", "is this year"); },
};

const NO_VALUE = new Set(["isNull", "isNotNull", "today", "thisMonth", "thisYear"]);

export function operatorsFor(field?: ReportFieldInfo): string[] {
  const nullOps = field?.nullable ? ["isNull", "isNotNull"] : [];
  switch (field?.type) {
    case "string":
      return ["eq", "neq", "contains", "notContains", "startsWith", "endsWith", "in", "notIn", ...nullOps];
    case "boolean":
      return ["eq", "neq", ...nullOps];
    case "enum":
      return ["eq", "neq", "in", "notIn", ...nullOps];
    case "date":
      return [
        "lastNDays",
        "lastNHours",
        "notLastNDays",
        "notLastNHours",
        "today",
        "thisMonth",
        "thisYear",
        "between",
        "gte",
        "gt",
        "lte",
        "lt",
        ...nullOps,
      ];
    default:
      return ["eq", "neq", "gt", "gte", "lt", "lte", "between", "in", "notIn", ...nullOps];
  }
}

interface Props {
  node: ReportFilterNode;
  fields: ReportFieldInfo[];
  parameters: ReportParameter[];
  onChange: (node: ReportFilterNode) => void;
  onRemove?: () => void;
  depth?: number;
}

function ValueInput({
  field,
  operator,
  value,
  onChange,
}: {
  field?: ReportFieldInfo;
  operator: string;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  if (["lastNDays", "lastNHours", "notLastNDays", "notLastNHours"].includes(operator)) {
    return <NumberInput value={typeof value === "number" ? value : Number(value) || null} min={0} onChange={(v) => onChange(v)} />;
  }
  if (operator === "in" || operator === "notIn") {
    const text = Array.isArray(value) ? value.join(", ") : String(value ?? "");
    return (
      <TextInput
        value={text}
        placeholder={field?.options ? field.options.slice(0, 3).join(", ") : "a, b, c"}
        onChange={(v) =>
          onChange(
            v
              .split(",")
              .map((x) => x.trim())
              .filter((x) => x !== ""),
          )
        }
      />
    );
  }
  switch (field?.type) {
    case "boolean":
      return (
        <Select
          value={value === true ? "true" : value === false ? "false" : ""}
          placeholder={dt("common.choose", "Choose")}
          options={[
            { value: "true", label: dt("common.yes", "Yes") },
            { value: "false", label: dt("common.no", "No") },
          ]}
          onChange={(v) => onChange(v === "true")}
        />
      );
    case "enum":
      return (
        <Select
          value={String(value ?? "")}
          placeholder={dt("common.choose", "Choose")}
          options={(field.options ?? []).map((o) => ({ value: o, label: o }))}
          onChange={onChange}
        />
      );
    case "date":
      return (
        <input
          type="date"
          className={inputClass}
          value={typeof value === "string" ? value.slice(0, 10) : ""}
          onKeyDown={(ev) => ev.stopPropagation()}
          onChange={(ev) => onChange(ev.target.value || null)}
        />
      );
    case "number":
    case "integer":
    case "duration":
    case "bytes":
      return (
        <NumberInput
          value={typeof value === "number" ? value : value === null || value === undefined || value === "" ? null : Number(value)}
          onChange={onChange}
        />
      );
    default:
      return <TextInput value={String(value ?? "")} onChange={onChange} />;
  }
}

/** Nested AND/OR groups of rules. Rules can take their value from a report parameter instead of a fixed value. */
export default function FilterBuilder({ node, fields, parameters, onChange, onRemove, depth = 0 }: Props) {
  const rules = node.rules ?? [];
  const setRule = (i: number, rule: ReportFilterNode) => onChange({ ...node, rules: rules.map((r, j) => (j === i ? rule : r)) });
  const removeRule = (i: number) => onChange({ ...node, rules: rules.filter((_, j) => j !== i) });
  const firstField = fields[0];

  return (
    <div
      className={clsx(
        "rounded-lg border p-2 space-y-2",
        depth % 2 === 0 ? "border-border bg-background/40" : "border-primary/30 bg-primary/5",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-md border border-border overflow-hidden text-xs font-bold">
          {(["and", "or"] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onChange({ ...node, combinator: c })}
              className={clsx(
                "px-2 py-0.5 cursor-pointer uppercase",
                (node.combinator ?? "and") === c ? "bg-primary-solid text-on-primary" : "text-fg-muted hover:text-fg-strong",
              )}
            >
              {c}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1 text-xs text-fg-muted cursor-pointer">
          <input
            type="checkbox"
            className="accent-primary"
            checked={!!node.not}
            onChange={(ev) => onChange({ ...node, not: ev.target.checked })}
          />
          {dt("reports.designer.not", "NOT")}
        </label>
        <div className="flex-1" />
        <button
          type="button"
          className="flex items-center gap-1 text-xs text-fg-muted hover:text-fg-strong cursor-pointer"
          onClick={() =>
            onChange({
              ...node,
              rules: [...rules, { field: firstField?.key, operator: operatorsFor(firstField)[0], value: null }],
            })
          }
        >
          <Plus size={12} /> {dt("reports.designer.rule", "Rule")}
        </button>
        <button
          type="button"
          className="flex items-center gap-1 text-xs text-fg-muted hover:text-fg-strong cursor-pointer"
          onClick={() => onChange({ ...node, rules: [...rules, { combinator: "and", rules: [] }] })}
        >
          <FolderPlus size={12} /> {dt("reports.designer.group", "Group")}
        </button>
        {onRemove && (
          <button type="button" title={dt("reports.designer.remove_group", "Remove group")} className="p-0.5 text-fg-subtle hover:text-danger cursor-pointer" onClick={onRemove}>
            <Trash2 size={12} />
          </button>
        )}
      </div>

      {rules.length === 0 && <p className="text-xs text-fg-subtle px-1">{dt("reports.designer.no_conditions_every_row_is_included", "No conditions: every row is included.")}</p>}

      {rules.map((rule, i) =>
        rule.rules ? (
          <FilterBuilder
            key={i}
            node={rule}
            fields={fields}
            parameters={parameters}
            depth={depth + 1}
            onChange={(r) => setRule(i, r)}
            onRemove={() => removeRule(i)}
          />
        ) : (
          <div key={i} className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.4fr)_auto] gap-1.5 items-center">
            <Select
              value={rule.field ?? ""}
              options={fields.map((f) => ({ value: f.key, label: f.label }))}
              onChange={(key) => {
                const f = fields.find((x) => x.key === key);
                const ops = operatorsFor(f);
                setRule(i, {
                  ...rule,
                  field: key,
                  operator: ops.includes(rule.operator ?? "") ? rule.operator : ops[0],
                  value: null,
                  valueTo: null,
                });
              }}
            />
            <Select
              value={rule.operator ?? "eq"}
              options={operatorsFor(fields.find((f) => f.key === rule.field)).map((o) => ({
                value: o,
                label: OPERATOR_LABELS[o] ?? o,
              }))}
              onChange={(op) => setRule(i, { ...rule, operator: op })}
            />
            <div className="flex gap-1 min-w-0">
              {!NO_VALUE.has(rule.operator ?? "") && (
                <>
                  {parameters.length > 0 && (
                    <select
                      title={dt("reports.designer.take_the_value_from_a_report_parameter", "Take the value from a report parameter")}
                      className={clsx(inputClass, "w-auto! shrink-0 cursor-pointer")}
                      value={rule.parameter ?? ""}
                      onKeyDown={(ev) => ev.stopPropagation()}
                      onChange={(ev) => setRule(i, { ...rule, parameter: ev.target.value || null })}
                    >
                      <option value="">{dt("common.value", "Value")}</option>
                      {parameters.map((p) => (
                        <option key={p.name} value={p.name}>
                          @{p.name}
                        </option>
                      ))}
                    </select>
                  )}
                  {!rule.parameter && (
                    <div className="flex gap-1 flex-1 min-w-0">
                      <ValueInput
                        field={fields.find((f) => f.key === rule.field)}
                        operator={rule.operator ?? "eq"}
                        value={rule.value}
                        onChange={(v) => setRule(i, { ...rule, value: v })}
                      />
                      {rule.operator === "between" && (
                        <ValueInput
                          field={fields.find((f) => f.key === rule.field)}
                          operator="eq"
                          value={rule.valueTo}
                          onChange={(v) => setRule(i, { ...rule, valueTo: v })}
                        />
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
            <button
              type="button"
              title={dt("reports.designer.remove_rule", "Remove rule")}
              className="p-1 text-fg-subtle hover:text-danger cursor-pointer"
              onClick={() => removeRule(i)}
            >
              <Trash2 size={12} />
            </button>
          </div>
        ),
      )}
    </div>
  );
}
