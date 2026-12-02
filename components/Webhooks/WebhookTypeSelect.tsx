import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { Select } from "@/components/ui";
import type { WebhookType } from "@/lib/models/reports";
import type { EventWebhookType } from "@/lib/models/webhooks";

/** Add new webhook types here: event webhooks and report deliveries both offer these. */
export const EVENT_WEBHOOK_TYPES: EventWebhookType[] = ["discord", "gotify", "ntfy", "generic"];
export const REPORT_WEBHOOK_TYPES: WebhookType[] = [...EVENT_WEBHOOK_TYPES, "json"];

export const WEBHOOK_URL_PLACEHOLDER: Record<WebhookType, string> = {
  discord: "https://discord.com/api/webhooks/...",
  gotify: "https://gotify.example.com",
  ntfy: "https://ntfy.sh/my-topic",
  generic: "https://example.com/hooks/jellystat",
  json: "https://example.com/hooks/jellystat",
};

/** Types whose deliveries are signed with the secret; for Gotify and ntfy it's the access token. */
export const isSignedWebhook = (type: WebhookType) => type === "generic" || type === "json";

export function webhookSecretLabel(t: TFunction, type: WebhookType, saved: boolean): string {
  if (isSignedWebhook(type)) {
    return saved
      ? t("common.signing_secret_saved", "Signing secret")
      : t("common.signing_secret", "Signing secret (optional)");
  }
  if (saved) {
    return t("settings.webhook_token_saved", "Token");
  }
  return type === "gotify"
    ? t("settings.webhook_gotify_token", "Application token")
    : t("settings.webhook_ntfy_token", "Access token (optional)");
}

/** Helper text under a saved secret or token, which is never sent back to the browser. */
export const webhookSecretHint = (t: TFunction, saved: boolean): string | undefined =>
  saved ? t("common.secret_saved_hint", "Type to replace it, or clear the box and save to remove it.") : undefined;

type Props<T extends WebhookType> = {
  types: T[];
  value: T;
  onChange: (type: T) => void;
  /** Replaces the default names, for types that send something different here. */
  labels?: Partial<Record<T, string>>;
};

/** The webhook type dropdown for event webhooks and report deliveries. */
export default function WebhookTypeSelect<T extends WebhookType>({ types, value, onChange, labels }: Props<T>) {
  const { t } = useTranslation("common");
  const names: Record<WebhookType, string> = {
    discord: t("settings.webhook_type_discord", "Discord"),
    generic: t("settings.webhook_type_generic", "Generic JSON"),
    gotify: t("settings.webhook_type_gotify", "Gotify"),
    ntfy: t("settings.webhook_type_ntfy", "ntfy"),
    json: "JSON",
  };

  return (
    <Select<T>
      data={types.map((type) => ({ value: type }))}
      value={value}
      onChange={onChange}
      labelFn={(type) => labels?.[type] ?? names[type]}
      widthPx={0}
      className="w-full"
    />
  );
}
