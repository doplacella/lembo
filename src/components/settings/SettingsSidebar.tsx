import React from "react";
import { invoke } from "@tauri-apps/api/core";
import type {
  GoogleWorkspacePayload,
  PluginConfig,
  PluginId,
} from "../../types/plugins";
import { AppBrandIcon } from "../AppBrandIcon";
import { EtchedDivider } from "../ui/EtchedDivider";
import {
  translateGroupTitle,
  translatePluginLabel,
  useI18n,
} from "../../i18n";
import {
  GoogleBrandIcon,
  SettingsSection,
  SidebarStaticPluginIcon,
  SystemSectionId,
  ToggleSwitch,
  WIDGET_GROUPS,
} from "./shared";

export interface SettingsSidebarProps {
  activeSection: SettingsSection;
  plugins: PluginConfig[];
  google: GoogleWorkspacePayload;
  profileImgFailed: boolean;
  setProfileImgFailed: React.Dispatch<React.SetStateAction<boolean>>;
  hideGoogleAvatar: boolean;
  toggleHideGoogleAvatar: () => void;
  setEditingOauth: React.Dispatch<React.SetStateAction<boolean>>;
  setShowGoogleModal: React.Dispatch<React.SetStateAction<boolean>>;
  connectGoogle: () => void;
  handleSelectSection: (sec: SettingsSection) => void;
  togglePlugin: (id: PluginId) => void;
}

export const SettingsSidebar: React.FC<SettingsSidebarProps> = ({
  activeSection,
  plugins,
  google,
  profileImgFailed,
  setProfileImgFailed,
  hideGoogleAvatar,
  toggleHideGoogleAvatar,
  setEditingOauth,
  setShowGoogleModal,
  connectGoogle,
  handleSelectSection,
  togglePlugin,
}) => {
  const { localePref, setLocalePref, t } = useI18n();

  const renderSidebarSystemItem = (
    id: SystemSectionId,
    label: string,
    icon: React.ReactNode
  ) => {
    const selected = activeSection === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => handleSelectSection(id)}
        className={`relative flex w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
          selected
            ? "bg-white text-zinc-950 shadow-sm ring-1 ring-black/10 dark:bg-zinc-800 dark:text-white dark:ring-white/15"
            : "text-zinc-600 hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-zinc-100"
        }`}
      >
        {selected && (
          <span
            style={{ backgroundColor: "var(--wdi-accent)" }}
            className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full"
          />
        )}
        {icon}
        <span className="truncate">{label}</span>
      </button>
    );
  };

  return (
      <aside className="wdi-settings-sidebar flex w-56 shrink-0 flex-col justify-between p-3 md:w-64">
        <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
          {/* Intestazione App */}
          <div className="mb-2.5 flex items-center gap-2.5 px-2 pt-1">
            <AppBrandIcon className="h-8 w-8 shrink-0" />
            <div>
              <div className="text-xs font-bold leading-tight">Lembo</div>
              <div className="text-[11px] opacity-60">{t("settings.subtitle")}</div>
            </div>
          </div>

          {/* Accesso globale centralizzato ai servizi Google */}
          <div className="mb-3 flex items-center gap-1 px-1">
            <button
              type="button"
              disabled={!google.authenticated && google.authInProgress}
              onClick={() => {
                if (google.authenticated) {
                  setEditingOauth(false);
                  setShowGoogleModal(true);
                } else if (!google.hasClientCredentials || google.lastError) {
                  setEditingOauth(!google.hasClientCredentials);
                  setShowGoogleModal(true);
                } else {
                  connectGoogle();
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                setEditingOauth(true);
                setShowGoogleModal(true);
              }}
              title={
                google.authenticated
                  ? t("settings.google.signedInTooltip", {
                      email: google.email ? ` (${google.email})` : "",
                    })
                  : google.lastError
                  ? t("settings.google.errorTooltip", {
                      error: google.lastError,
                    })
                  : t("settings.google.signInTooltip")
              }
              className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold shadow-2xs transition disabled:opacity-60 cursor-pointer ${
                google.authenticated
                  ? "border-emerald-500/30 bg-white text-zinc-900 hover:bg-zinc-50 dark:border-emerald-400/25 dark:bg-zinc-800/90 dark:text-zinc-100 dark:hover:bg-zinc-800"
                  : google.lastError
                  ? "border-rose-500/40 bg-rose-500/10 text-rose-700 hover:bg-rose-500/15 dark:text-rose-300"
                  : "border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
              }`}
            >
              {google.authenticated ? (
                <>
                  <span className="truncate">{t("settings.google.signedIn")}</span>
                  {google.pictureUrl && !profileImgFailed && !hideGoogleAvatar ? (
                    <img
                      src={google.pictureUrl}
                      alt={google.displayName ?? google.email ?? t("settings.google.profileAlt")}
                      referrerPolicy="no-referrer"
                      onError={() => setProfileImgFailed(true)}
                      className="h-5 w-5 shrink-0 rounded-full object-cover ring-1 ring-black/10 dark:ring-white/20"
                    />
                  ) : (
                    <span
                      style={{ backgroundColor: "var(--wdi-accent)" }}
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                    >
                      {(
                        google.displayName?.trim()[0] ||
                        google.email?.trim()[0] ||
                        "G"
                      ).toUpperCase()}
                    </span>
                  )}
                </>
              ) : google.authInProgress ? (
                <>
                  <span className="wdi-accent-spinner h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-zinc-400" />
                  <span className="truncate">{t("settings.google.waitingBrowser")}</span>
                </>
              ) : (
                <>
                  <span className="truncate">{t("settings.google.signInPrefix")}</span>
                  <GoogleBrandIcon className="h-4 w-4 shrink-0" />
                </>
              )}
            </button>
            {google.authenticated && google.pictureUrl && !profileImgFailed && (
              <button
                type="button"
                onClick={toggleHideGoogleAvatar}
                aria-pressed={hideGoogleAvatar}
                aria-label={
                  hideGoogleAvatar
                    ? t("settings.google.showAvatar")
                    : t("settings.google.hideAvatar")
                }
                title={
                  hideGoogleAvatar
                    ? t("settings.google.showAvatar")
                    : t("settings.google.hideAvatarTooltip")
                }
                className="flex h-9 w-7 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 shadow-2xs transition hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800/90 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
              >
                {hideGoogleAvatar ? (
                  <svg
                    aria-hidden="true"
                    className="h-3.5 w-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    viewBox="0 0 24 24"
                  >
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                    <path d="M1 1l22 22" />
                  </svg>
                ) : (
                  <svg
                    aria-hidden="true"
                    className="h-3.5 w-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    viewBox="0 0 24 24"
                  >
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            )}
          </div>

          {/* GRUPPO 1: SISTEMA */}
          <div className="px-2 pb-1 text-[10px] font-bold tracking-wider uppercase opacity-50">
            {t("settings.groups.system")}
          </div>
          <div className="space-y-0.5">
            {renderSidebarSystemItem(
              "bar",
              t("settings.sections.bar"),
              <svg
                className="h-4 w-4 shrink-0 text-current"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <rect x="2" y="4" width="20" height="14" rx="2" />
                <path strokeLinecap="round" d="M8 21h8M12 18v3M8 8h8" />
              </svg>
            )}

            {renderSidebarSystemItem(
              "pills",
              t("settings.sections.pills"),
              <svg
                className="h-4 w-4 shrink-0 text-current"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <rect x="2" y="7" width="20" height="10" rx="5" />
                <circle cx="8" cy="12" r="1.5" fill="currentColor" />
                <circle cx="13" cy="12" r="1.5" fill="currentColor" />
                <path strokeLinecap="round" d="M17 12h1.5" />
              </svg>
            )}

            {renderSidebarSystemItem(
              "appearance",
              t("settings.sections.appearance"),
              <svg
                className="h-4 w-4 shrink-0 text-current"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 3a9 9 0 0 0 0 18c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8z"
                />
                <circle cx="7.5" cy="10.5" r="1" fill="currentColor" />
                <circle cx="10.5" cy="7.5" r="1" fill="currentColor" />
                <circle cx="14.5" cy="7.5" r="1" fill="currentColor" />
                <circle cx="16.5" cy="11.5" r="1" fill="currentColor" />
              </svg>
            )}

            {renderSidebarSystemItem(
              "automation",
              t("settings.sections.automation"),
              <svg
                className="h-4 w-4 shrink-0 text-current"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"
                />
              </svg>
            )}

            {renderSidebarSystemItem(
              "system",
              t("settings.sections.system"),
              <svg
                className="h-4 w-4 shrink-0 text-current"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M17 21v-8H7v8M7 3v5h8"
                />
              </svg>
            )}

            {renderSidebarSystemItem(
              "guide",
              t("settings.sections.guide"),
              <svg
                className="h-4 w-4 shrink-0 text-current"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5V5.5A2.5 2.5 0 0 1 6.5 3H20v14H6.5A2.5 2.5 0 0 0 4 19.5z"
                />
              </svg>
            )}

            {renderSidebarSystemItem(
              "about",
              t("settings.sections.about"),
              <svg
                className="h-4 w-4 shrink-0 text-current"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <circle cx="12" cy="12" r="9" />
                <path strokeLinecap="round" d="M12 16v-4M12 8h.01" />
              </svg>
            )}
          </div>

          {/* GRUPPO 2: WIDGET SUDDIVISI PER CATEGORIA */}
          {WIDGET_GROUPS.map((group) => (
            <div key={group.title} className="mt-4">
              <div className="px-2 pb-1 text-[10px] font-bold tracking-wider uppercase opacity-50">
                {translateGroupTitle(group.title, t)}
              </div>
              <div className="space-y-0.5">
                {group.ids.map((wid) => {
                  const plugin = plugins.find((p) => p.id === wid);
                  if (!plugin) return null;
                  const isSelected = activeSection === plugin.id;
                  const pluginLabel = translatePluginLabel(plugin.id, plugin.label, t);
                  return (
                    <React.Fragment key={plugin.id}>
                      <div
                        className={`relative flex w-full items-center gap-1 rounded-xl pr-2 transition-colors ${
                          isSelected
                            ? "bg-white text-zinc-950 shadow-sm ring-1 ring-black/10 dark:bg-zinc-800 dark:text-white dark:ring-white/15"
                            : plugin.enabled
                            ? "text-zinc-600 hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-zinc-100"
                            : "text-zinc-500/65 hover:bg-black/5 hover:text-zinc-800 dark:text-zinc-500 dark:hover:bg-white/5 dark:hover:text-zinc-200"
                        }`}
                      >
                        {isSelected && (
                          <span
                            style={{ backgroundColor: "var(--wdi-accent)" }}
                            className="pointer-events-none absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => handleSelectSection(plugin.id)}
                          className={`flex min-w-0 flex-1 items-center gap-2.5 py-1.5 pl-3 pr-1 text-left text-xs cursor-pointer ${
                            isSelected ? "font-semibold" : "font-medium"
                          } ${plugin.enabled ? "" : "opacity-65"}`}
                        >
                          <SidebarStaticPluginIcon id={plugin.id} />
                          <span className="min-w-0 flex-1 truncate">
                            {pluginLabel}
                          </span>
                        </button>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={plugin.enabled}
                          aria-label={t("settings.widget.toggleAria", { label: pluginLabel })}
                          title={
                            plugin.enabled
                              ? t("settings.widget.disableTitle", { label: pluginLabel })
                              : t("settings.widget.enableTitle", { label: pluginLabel })
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            togglePlugin(plugin.id);
                          }}
                          className="shrink-0 rounded-full p-0.5 cursor-pointer"
                        >
                          <ToggleSwitch size="sm" checked={plugin.enabled} />
                        </button>
                      </div>

                      {group.title === "Multimedia" &&
                        plugin.id === "media" &&
                        renderSidebarSystemItem(
                          "radio",
                          t("settings.sections.radio"),
                          <svg
                            className="h-4 w-4 shrink-0 text-current"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5M19.1 4.9c3.9 3.9 3.9 10.3 0 14.2M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"
                            />
                            <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
                          </svg>
                        )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Footer barra laterale */}
        <EtchedDivider className="mt-2" />
        <div className="space-y-2 pt-2.5">
          <div
            role="group"
            aria-label={t("settings.language.label")}
            title={t("settings.language.title")}
            className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-zinc-100/80 p-0.5 dark:border-zinc-700/80 dark:bg-zinc-800/70"
          >
            {(["auto", "it", "en"] as const).map((opt) => {
              const active = localePref === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setLocalePref(opt)}
                  className={`rounded-lg py-1 text-[10.5px] font-bold transition cursor-pointer ${
                    active
                      ? "bg-white text-zinc-950 shadow-2xs ring-1 ring-black/10 dark:bg-zinc-900 dark:text-white dark:ring-white/15"
                      : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                  }`}
                >
                  {t(`settings.language.${opt}`)}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => invoke("quit_app")}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400 cursor-pointer"
          >
            <span>{t("common.close")}</span>
          </button>
        </div>
      </aside>
  );
};
