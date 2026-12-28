import React from "react";
import { EtchedDivider } from "../../ui/EtchedDivider";
import { useI18n } from "../../../i18n";
import { ToggleSwitch } from "../shared";
import type { SettingsSectionsContext } from "../context";

{/* 13B. WIDGET: CONTATTI (GOOGLE CONTACTS + NOTIFICHE WHATSAPP) */}
export const ContactsSettingsSection: React.FC<{ ctx: SettingsSectionsContext }> = ({ ctx }) => {
  const { locale, t } = useI18n();
  const {
    activeSection,
    selectedPluginObj,
    google,
    googleContacts,
    isRefreshingContacts,
    refreshContacts,
    setShowGoogleModal,
    setEditingOauth,
    whatsapp,
    whatsappPrefs,
    updateWhatsAppPrefs,
    refreshWhatsApp,
    markAllWhatsAppRead,
    clearAllWhatsApp,
    openWhatsApp,
    contactsPrefs,
    updateContactsPrefs,
  } = ctx;

  if (activeSection !== "whatsapp" || !selectedPluginObj) return null;

  return (
    <div className="w-full space-y-5">
      {/* Card Google Contacts (sezione sinistra) */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
              {t("settings.contacts.favoritesHeading")}
            </h2>
            <p className="text-[11px] opacity-60">
              {!google.authenticated
                ? t("settings.contacts.signInHint")
                : googleContacts.items.length === 0
                ? isRefreshingContacts
                  ? t("settings.contacts.syncing")
                  : t("settings.contacts.empty")
                : t("settings.contacts.countSummary", { total: googleContacts.items.length, starred: googleContacts.items.filter((c) => c.isStarred).length })}
            </p>
          </div>
          {google.authenticated && (
            <button
              type="button"
              onClick={() => {
                refreshContacts();
              }}
              disabled={isRefreshingContacts}
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-semibold transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 cursor-pointer"
            >
              {isRefreshingContacts ? t("settings.drive.refreshing") : t("common.refresh")}
            </button>
          )}
        </div>

        {google.authenticated &&
          (googleContacts.contactsError ||
            !googleContacts.hasContactsAccess) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] font-medium text-amber-900 dark:text-amber-200">
              <span className="min-w-0 flex-1 wrap-break-word">
                {googleContacts.contactsError ||
                  t("settings.contacts.missingScope")}
              </span>
              <button
                type="button"
                onClick={() => {
                  setEditingOauth(false);
                  setShowGoogleModal(true);
                }}
                className="shrink-0 rounded-lg bg-amber-500/25 px-2 py-1 text-[10.5px] font-bold hover:bg-amber-500/40 cursor-pointer"
              >
                {t("settings.contacts.openAccount")}
              </button>
            </div>
          )}

        <EtchedDivider />
        <div className="grid grid-cols-1 gap-3 pt-3 md:grid-cols-2">
          <div>
            <div className="mb-1.5 text-xs font-semibold">
              {t("settings.contacts.gridColumnsTitle")}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {([3, 4] as const).map((cols) => {
                const active = contactsPrefs.gridColumns === cols;
                return (
                  <button
                    key={cols}
                    type="button"
                    onClick={() => updateContactsPrefs({ gridColumns: cols })}
                    style={
                      active
                        ? { backgroundColor: "var(--wdi-accent)" }
                        : undefined
                    }
                    className={`rounded-xl py-1.5 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? "text-white shadow-xs"
                        : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                    }`}
                  >
                    {t("settings.contacts.columnsCount", { count: cols })}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-semibold">
              {t("settings.contacts.clickActionTitle")}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: "menu" as const, label: t("settings.contacts.actionMenu") },
                { id: "whatsapp" as const, label: "WhatsApp" },
                { id: "email" as const, label: "Email" },
              ].map((opt) => {
                const active = contactsPrefs.defaultClickAction === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      updateContactsPrefs({ defaultClickAction: opt.id })
                    }
                    style={
                      active
                        ? { backgroundColor: "var(--wdi-accent)" }
                        : undefined
                    }
                    className={`rounded-xl py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? "text-white shadow-xs"
                        : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <EtchedDivider />
        <div className="space-y-2 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold">
                {t("settings.contacts.nameFormatTitle")}
              </div>
              <div className="text-[11px] opacity-60">
                {t("settings.contacts.nameFormatDesc")}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: "lastFirst" as const, label: t("settings.contacts.lastFirst") },
                { id: "firstLast" as const, label: t("settings.contacts.firstLast") },
              ].map((opt) => {
                const active =
                  (contactsPrefs.nameFormat ?? "lastFirst") === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      updateContactsPrefs({ nameFormat: opt.id })
                    }
                    style={
                      active
                        ? { backgroundColor: "var(--wdi-accent)" }
                        : undefined
                    }
                    className={`rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? "text-white shadow-xs"
                        : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
          {googleContacts.truncated && (
            <div className="rounded-xl border wdi-accent-card wdi-accent-text px-2.5 py-1.5 text-[10.5px] font-medium">
              {t("settings.contacts.truncatedBefore")}{" "}
              <span className="font-bold">
                {googleContacts.items.length.toLocaleString(locale === "en" ? "en-US" : "it-IT")}
              </span>{" "}
              {t("settings.contacts.truncatedAfter")}
            </div>
          )}
          {(contactsPrefs.nameFormat ?? "lastFirst") === "lastFirst" &&
            googleContacts.items.length > 0 &&
            googleContacts.items.every(
              (c) => !c.displayNameLastFirst && !c.familyName
            ) && (
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-[10.5px] font-medium text-amber-900 dark:text-amber-200">
                {t("settings.contacts.staleCacheBefore")}{" "}
                <span className="font-bold">{t("common.refresh")}</span> {t("settings.contacts.staleCacheAfter")}
              </div>
            )}
        </div>

        <EtchedDivider />
        <div className="flex items-center justify-between pt-3">
          <div>
            <div className="text-xs font-semibold">
              {t("settings.contacts.showPhotosTitle")}
            </div>
            <div className="text-[11px] opacity-60">
              {t("settings.contacts.showPhotosDesc")}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              updateContactsPrefs({ showPhotos: !contactsPrefs.showPhotos })
            }
            className="cursor-pointer"
          >
            <ToggleSwitch checked={contactsPrefs.showPhotos} />
          </button>
        </div>

        <EtchedDivider />
        <div className="flex items-center justify-end pt-3">
          <button
            type="button"
            onClick={() =>
              updateContactsPrefs({
                orderedFavoriteIds: [],
                addedFavoriteIds: [],
                removedStarredIds: [],
              })
            }
            className="shrink-0 rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 cursor-pointer"
          >
            {t("settings.contacts.resetFavoritesBtn")}
          </button>
        </div>
      </section>

      {/* Card Notifiche WhatsApp (sezione destra) */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider opacity-75">
            {t("settings.contacts.whatsappHeading")}
          </h2>
          <p className="text-[11px] opacity-60">
            {t("settings.contacts.whatsappSubtitle")}
          </p>
        </div>
        <div>
          <div className="mb-2 text-xs font-semibold">
            {t("settings.contacts.waMaxItemsTitle")}
          </div>
          <div className="grid grid-cols-5 gap-2">
            {[3, 4, 5, 8, 10].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => updateWhatsAppPrefs({ maxItems: count })}
                className={`rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
                  whatsappPrefs.maxItems === count
                    ? "wdi-accent-solid shadow-sm"
                    : "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                }`}
              >
                {count}
              </button>
            ))}
          </div>
        </div>

        <EtchedDivider />
        <div className="flex items-center justify-between pt-3">
          <div>
            <div className="text-xs font-semibold">
              {t("settings.contacts.waPreviewTitle")}
            </div>
            <div className="text-[11px] opacity-60">
              {t("settings.contacts.waPreviewDesc")}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              updateWhatsAppPrefs({
                showPreview: !whatsappPrefs.showPreview,
              })
            }
            className="cursor-pointer"
          >
            <ToggleSwitch checked={whatsappPrefs.showPreview} />
          </button>
        </div>

        <EtchedDivider />
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
          <div className="text-[11px] opacity-70">
            {whatsapp.unreadCount > 0
              ? t("settings.contacts.waUnreadCount", { count: whatsapp.unreadCount })
              : t("settings.contacts.waNoUnread")}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refreshWhatsApp}
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-semibold transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 cursor-pointer"
            >
              {t("common.refresh")}
            </button>
            {whatsapp.unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllWhatsAppRead}
                className="rounded-xl wdi-accent-chip wdi-accent-chip-hover px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer"
              >
                {t("settings.contacts.waMarkRead")}
              </button>
            )}
            {whatsapp.items.length > 0 && (
              <button
                type="button"
                onClick={clearAllWhatsApp}
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400 cursor-pointer"
              >
                {t("common.clear")}
              </button>
            )}
            <button
              type="button"
              onClick={() => openWhatsApp(null)}
              className="rounded-xl wdi-accent-solid px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
            >
              {t("settings.contacts.waOpenBtn")}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
