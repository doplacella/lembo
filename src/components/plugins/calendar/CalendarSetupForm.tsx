import React from "react";
import { useI18n } from "../../../i18n";
import { GoogleWorkspacePayload } from "../../../types/plugins";

export interface CalendarSetupFormProps {
  google: GoogleWorkspacePayload;
  clientId: string;
  setClientId: React.Dispatch<React.SetStateAction<string>>;
  clientSecret: string;
  setClientSecret: React.Dispatch<React.SetStateAction<string>>;
  handleSave: (e: React.FormEvent) => void;
}

export const CalendarSetupForm: React.FC<CalendarSetupFormProps> = ({
  google,
  clientId,
  setClientId,
  clientSecret,
  setClientSecret,
  handleSave,
}) => {
  const { t } = useI18n();
  return (
              <form onSubmit={handleSave} className="mt-2 flex flex-col gap-1.5">
                <input
                  type="text"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  placeholder="Client ID (...apps.googleusercontent.com)"
                  className="w-full rounded-lg border wdi-accent-border-strong bg-white px-2 py-1 text-[10px] outline-none placeholder:opacity-80 dark:bg-zinc-900"
                />
                <input
                  type="password"
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                  placeholder="Client Secret (GOCSPX-...)"
                  className="w-full rounded-lg border wdi-accent-border-strong bg-white px-2 py-1 text-[10px] outline-none placeholder:opacity-80 dark:bg-zinc-900"
                />
                <button
                  type="submit"
                  disabled={!clientId.trim() || google.authInProgress}
                  className="rounded-lg wdi-accent-solid px-2.5 py-1 text-[10px] font-semibold shadow-sm transition disabled:opacity-40 cursor-pointer"
                >
                  {t("calendar.setup.saveAndConnect")}
                </button>
                {google.lastError && (
                  <span className="line-clamp-1 text-[10px] text-rose-500">
                    {google.lastError}
                  </span>
                )}
              </form>
  );
};
