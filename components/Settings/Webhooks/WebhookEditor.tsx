import { Plus, Trash2, Webhook } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import client from "@/lib/api";
import type { Server } from "@/lib/models/server";
import WebhookEvents from "@/lib/models/enums/WebhookEvents";
import type { EventWebhook, EventWebhookType, WebhookEventInfo } from "@/lib/models/webhooks";
import {
  Button,
  Checkbox,
  Field,
  IconButton,
  Input,
  ModalFooter,
  ModalHeader,
  ModalPanel,
  Select,
  Switch,
  Textarea,
  useDiscardGuard,
} from "@/components/ui";
import WebhookTypeSelect, {
  EVENT_WEBHOOK_TYPES,
  isSignedWebhook,
  WEBHOOK_URL_PLACEHOLDER,
  webhookSecretHint,
  webhookSecretLabel,
} from "@/components/Webhooks/WebhookTypeSelect";
import { webhookEventText } from "./webhookEventText";

type Props = {
  webhook: EventWebhook;
  events: WebhookEventInfo[];
  servers: Server[];
  onClose: () => void;
  onSaved: () => void;
};

const ALL_SERVERS = "__all__";

const DEFAULT_TEMPLATE = `{
  "text": "{{data.user.name}} is watching {{data.item.name}} on {{server.name}}"
}`;

// The field each service shows as the message
const TEMPLATE_FIELD: Record<EventWebhookType, string> = {
  discord: "content",
  generic: "text",
  gotify: "message",
  ntfy: "message",
};

export const emptyWebhook = (): EventWebhook => ({
  name: "",
  url: "",
  type: "discord",
  events: [WebhookEvents.PlaybackStarted],
  serverId: null,
  enabled: true,
  headers: {},
  payloadTemplate: null,
  secret: null,
});

/** Create or edit an event webhook. Admin only. */
export default function WebhookEditor({ webhook, events, servers, onClose, onSaved }: Props) {
  const { t } = useTranslation("common");
  const [draft, setDraft] = useState<EventWebhook>(webhook);
  const [headers, setHeaders] = useState<[string, string][]>(Object.entries(webhook.headers ?? {}));
  const [useTemplate, setUseTemplate] = useState(!!webhook.payloadTemplate);
  const [saving, setSaving] = useState(false);

  const dirty =
    JSON.stringify(draft) !== JSON.stringify(webhook) ||
    JSON.stringify(headers) !== JSON.stringify(Object.entries(webhook.headers ?? {})) ||
    useTemplate !== !!webhook.payloadTemplate;
  const guard = useDiscardGuard({
    dirty,
    onClose,
    labels: {
      title: t("common.discard_changes_title", "Discard changes?"),
      description: t("common.discard_changes_desc", "Your edits have not been saved."),
      discard: t("common.discard", "Discard"),
      keepEditing: t("common.keep_editing", "Keep editing"),
    },
  });

  const set = (patch: Partial<EventWebhook>) => setDraft((d) => ({ ...d, ...patch }));
  const toggleEvent = (key: WebhookEvents, on: boolean) =>
    set({ events: on ? [...draft.events, key] : draft.events.filter((e) => e !== key) });

  // The server drops the saved secret when the type changes
  const secretSaved = !!draft.hasSecret && draft.type === webhook.type;
  const serverLabel = (id: string) =>
    id === ALL_SERVERS
      ? t("settings.webhook_all_servers", "All servers")
      : (servers.find((s) => s.id === id)?.name ?? id);
  const sample = events.find((e) => e.key === draft.events[0])?.sample ?? events[0]?.sample;

  async function save() {
    setSaving(true);
    try {
      await client.Webhooks.save({
        ...draft,
        name: draft.name.trim(),
        headers: Object.fromEntries(headers.filter(([k]) => k.trim())),
        payloadTemplate: useTemplate ? draft.payloadTemplate || null : null,
      });
      toast.success(t("settings.webhook_saved", "Webhook saved"));
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err?.message ?? t("errors.failed_to_save_the_webhook", "Failed to save the webhook"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalPanel size="xl">
      {guard.dialog}
      <ModalHeader
        icon={<Webhook size={22} />}
        title={webhook.id ? t("settings.edit_webhook", "Edit webhook") : t("settings.add_webhook", "New webhook")}
      />

      <div className="space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={t("common.name", "Name")} required htmlFor="webhook-name">
            <Input id="webhook-name" value={draft.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label={t("common.type", "Type")}>
            <WebhookTypeSelect
              types={EVENT_WEBHOOK_TYPES}
              value={draft.type}
              onChange={(v) => set({ type: v, secret: null })}
            />
          </Field>
        </div>

        <Field label={t("common.url", "URL")} required htmlFor="webhook-url">
          <Input
            id="webhook-url"
            value={draft.url}
            placeholder={WEBHOOK_URL_PLACEHOLDER[draft.type]}
            onChange={(e) => set({ url: e.target.value.trim() })}
          />
        </Field>

        <Field label={t("settings.webhook_events", "Events")} required>
          <div className="grid gap-2 sm:grid-cols-3">
            {events.map((e) => {
              const text = webhookEventText(t, e.key, e);
              return (
                <Checkbox
                  key={e.key}
                  variant="card"
                  checked={draft.events.includes(e.key)}
                  onChange={(ev) => toggleEvent(e.key, ev.target.checked)}
                  label={text.label}
                  description={text.description}
                />
              );
            })}
          </div>
        </Field>

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={t("common.server", "Server")}>
            <Select<string>
              data={[{ value: ALL_SERVERS }, ...servers.map((s) => ({ value: s.id }))]}
              value={draft.serverId ?? ALL_SERVERS}
              onChange={(v) => set({ serverId: v === ALL_SERVERS ? null : v })}
              labelFn={serverLabel}
              widthPx={0}
              className="w-full"
            />
          </Field>
          {draft.type !== "discord" && (
            <Field
              label={webhookSecretLabel(t, draft.type, secretSaved)}
              description={webhookSecretHint(t, secretSaved)}
              htmlFor="webhook-secret"
            >
              <Input
                id="webhook-secret"
                value={draft.secret ?? ""}
                placeholder={
                  secretSaved ? "••••••••" : isSignedWebhook(draft.type) ? "X-Jellystat-Signature: sha256=HMAC(body)" : undefined
                }
                onChange={(e) => set({ secret: e.target.value })}
              />
            </Field>
          )}
        </div>

        {draft.type === "generic" && (
          <Field label={t("settings.webhook_headers", "Headers")}>
            <div className="space-y-2">
              {headers.map(([key, value], i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    value={key}
                    placeholder="Authorization"
                    onChange={(e) => setHeaders(headers.map((h, j) => (j === i ? [e.target.value, h[1]] : h)))}
                    wrapperClassName="flex-1"
                  />
                  <Input
                    value={value}
                    placeholder="Bearer ..."
                    onChange={(e) => setHeaders(headers.map((h, j) => (j === i ? [h[0], e.target.value] : h)))}
                    wrapperClassName="flex-1"
                  />
                  <IconButton
                    label={t("common.delete", "Delete")}
                    onClick={() => setHeaders(headers.filter((_, j) => j !== i))}
                    className="hover:text-danger"
                  >
                    <Trash2 size={16} />
                  </IconButton>
                </div>
              ))}
              <Button variant="ghost" size="sm" onClick={() => setHeaders([...headers, ["", ""]])}>
                <Plus size={14} className="text-primary" />
                {t("settings.webhook_add_header", "Add header")}
              </Button>
            </div>
          </Field>
        )}

        <Switch
          label={t("settings.webhook_custom_payload", "Custom payload")}
          checked={useTemplate}
          onChange={(v) => {
            setUseTemplate(v);
            if (v && !draft.payloadTemplate) {
              set({
                payloadTemplate: DEFAULT_TEMPLATE.replace("text", TEMPLATE_FIELD[draft.type]),
              });
            }
          }}
        />
        {useTemplate && (
          <div className="space-y-2">
            <Textarea
              rows={6}
              className="font-mono text-xs"
              value={draft.payloadTemplate ?? ""}
              onChange={(e) => set({ payloadTemplate: e.target.value })}
            />
            <p className="text-xs text-fg-subtle">
              {t(
                "settings.webhook_template_help",
                "Tokens like {{data.user.name}} or {{data.items.0.name}} are paths into the payload below. Text is JSON-escaped, so put text tokens inside quotes; numbers and objects go in as JSON.",
                // The help text shows literal {{tokens}}, so move i18next's own markers out of the way
                { interpolation: { prefix: "{{{", suffix: "}}}" } },
              )}
            </p>
            {sample !== undefined && (
              <pre className="max-h-56 overflow-auto rounded-xl border border-border bg-background p-4 text-xs text-fg-muted shadow-inner">
                {JSON.stringify(sample, null, 2)}
              </pre>
            )}
          </div>
        )}

        <Switch label={t("common.enabled", "Enabled")} checked={draft.enabled} onChange={(v) => set({ enabled: v })} />
      </div>

      <ModalFooter className="pt-6">
        <Button variant="secondary" onClick={onClose}>
          {t("common.cancel", "Cancel")}
        </Button>
        <Button onClick={save} loading={saving} disabled={!draft.name.trim() || !draft.url || draft.events.length === 0}>
          {t("settings.save_webhook", "Save webhook")}
        </Button>
      </ModalFooter>
    </ModalPanel>
  );
}
