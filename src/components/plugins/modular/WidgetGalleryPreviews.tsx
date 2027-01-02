import React from "react";
import type { TranslationKey } from "../../../i18n";

export type GalleryCategory = "all" | "productivity" | "system" | "media";

export interface WidgetGalleryMeta {
  category: Exclude<GalleryCategory, "all">;
  descKey: TranslationKey;
  iconBg: string;
}

export const WIDGET_GALLERY_META: Record<string, WidgetGalleryMeta> = {
  weather: {
    category: "system",
    descKey: "gallery.desc.weather",
    iconBg: "linear-gradient(135deg, #38bdf8 0%, #2563eb 100%)",
  },
  media: {
    category: "media",
    descKey: "gallery.desc.media",
    iconBg: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
  },
  webradio: {
    category: "media",
    descKey: "gallery.desc.webradio",
    iconBg: "linear-gradient(135deg, #f43f5e 0%, #ea580c 100%)",
  },
  pomodoro: {
    category: "productivity",
    descKey: "gallery.desc.pomodoro",
    iconBg: "linear-gradient(135deg, #f59e0b 0%, #b45309 100%)",
  },
  notes: {
    category: "productivity",
    descKey: "gallery.desc.notes",
    iconBg: "linear-gradient(135deg, #eab308 0%, #ca8a04 100%)",
  },
  clock: {
    category: "productivity",
    descKey: "gallery.desc.clock",
    iconBg: "linear-gradient(135deg, #3f3f46 0%, #18181b 100%)",
  },
  battery: {
    category: "system",
    descKey: "gallery.desc.battery",
    iconBg: "linear-gradient(135deg, #10b981 0%, #047857 100%)",
  },
  sysmon: {
    category: "system",
    descKey: "gallery.desc.sysmon",
    iconBg: "linear-gradient(135deg, #14b8a6 0%, #0f766e 100%)",
  },
  volume: {
    category: "media",
    descKey: "gallery.desc.volume",
    iconBg: "linear-gradient(135deg, #0ea5e9 0%, #4f46e5 100%)",
  },
  quicktoggles: {
    category: "system",
    descKey: "gallery.desc.quicktoggles",
    iconBg: "linear-gradient(135deg, #64748b 0%, #334155 100%)",
  },
  colorpicker: {
    category: "productivity",
    descKey: "gallery.desc.colorpicker",
    iconBg: "linear-gradient(135deg, #ec4899 0%, #8b5cf6 55%, #06b6d4 100%)",
  },
  karaoke: {
    category: "media",
    descKey: "gallery.desc.karaoke",
    iconBg: "linear-gradient(135deg, #f43f5e 0%, #a855f7 100%)",
  },
  launcher: {
    category: "productivity",
    descKey: "gallery.desc.launcher",
    iconBg: "linear-gradient(135deg, #0ea5e9 0%, #10b981 100%)",
  },
  calendar: {
    category: "productivity",
    descKey: "gallery.desc.calendar",
    iconBg: "linear-gradient(135deg, #f43f5e 0%, #0ea5e9 100%)",
  },
  messages: {
    category: "productivity",
    descKey: "gallery.desc.messages",
    iconBg: "linear-gradient(135deg, #10b981 0%, #0ea5e9 100%)",
  },
};

export function getWidgetGalleryCategory(
  moduleId: string
): Exclude<GalleryCategory, "all"> {
  return WIDGET_GALLERY_META[moduleId]?.category ?? "productivity";
}

export const WidgetGalleryIconBadge: React.FC<{
  moduleId: string;
  className?: string;
}> = ({ moduleId, className = "h-7 w-7" }) => {
  const bg =
    WIDGET_GALLERY_META[moduleId]?.iconBg ??
    "linear-gradient(135deg, #3f3f46 0%, #18181b 100%)";

  const renderGlyph = () => {
    switch (moduleId) {
      case "weather":
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
          </svg>
        );
      case "media":
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        );
      case "webradio":
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9" />
            <path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5" />
            <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
            <path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5" />
            <path d="M19.1 4.9C23 8.8 23 15.1 19.1 19" />
          </svg>
        );
      case "pomodoro":
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <circle cx="12" cy="13" r="8" />
            <path d="M12 9v4l2.5 1.5" />
            <path d="M10 2h4" />
          </svg>
        );
      case "notes":
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <path d="M9 11l3 3L22 4" />
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
        );
      case "clock":
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <rect x="2" y="5" width="9" height="14" rx="2" />
            <rect x="13" y="5" width="9" height="14" rx="2" />
            <path d="M2 12h9" />
            <path d="M13 12h9" />
          </svg>
        );
      case "battery":
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <rect x="2" y="7" width="16" height="10" rx="2" />
            <path d="M22 11v2" />
            <path d="M6 11h7" strokeWidth="2.6" />
          </svg>
        );
      case "sysmon":
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <path d="M3 12h4l3-7 4 14 3-7h4" />
          </svg>
        );
      case "volume":
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <path d="M11 5L6 9H2v6h4l5 4V5z" />
            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          </svg>
        );
      case "quicktoggles":
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <rect x="3" y="5" width="18" height="6" rx="3" />
            <circle cx="16" cy="8" r="1.5" fill="currentColor" stroke="none" />
            <rect x="3" y="13" width="18" height="6" rx="3" />
            <circle cx="8" cy="16" r="1.5" fill="currentColor" stroke="none" />
          </svg>
        );
      case "colorpicker":
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <path d="m2 22 1-1h3l9-9" />
            <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z" />
          </svg>
        );
      case "karaoke":
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" x2="12" y1="19" y2="22" />
          </svg>
        );
      case "launcher":
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <rect x="3" y="8" width="4" height="8" rx="1" />
            <rect x="10" y="6" width="4" height="12" rx="1" />
            <rect x="17" y="8" width="4" height="8" rx="1" />
          </svg>
        );
      case "calendar":
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <rect x="3" y="4" width="18" height="18" rx="2.5" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
        );
      case "messages":
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <path d="M21 11.5a8.4 8.4 0 0 1-12.1 7.6L3 21l1.9-5.7A8.5 8.5 0 1 1 21 11.5Z" />
          </svg>
        );
      default:
        return (
          <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <rect x="4" y="4" width="6" height="6" rx="1" />
            <rect x="14" y="4" width="6" height="6" rx="1" />
            <rect x="4" y="14" width="6" height="6" rx="1" />
            <rect x="14" y="14" width="6" height="6" rx="1" />
          </svg>
        );
    }
  };

  return (
    <span
      aria-hidden="true"
      style={{ background: bg }}
      className={`flex shrink-0 items-center justify-center rounded-xl shadow-sm ring-1 ring-inset ring-white/20 ${className}`}
    >
      {renderGlyph()}
    </span>
  );
};

/**
 * Anteprime puramente statiche (zero hook, zero polling, zero chunk lazy montati)
 * pensate per la Galleria Widget staccata in stile dashboard (Fase 4).
 */
export const WidgetGalleryMiniPreview: React.FC<{ moduleId: string }> = ({
  moduleId,
}) => {
  switch (moduleId) {
    case "weather":
      return (
        <div
          aria-hidden="true"
          style={{
            background: "linear-gradient(155deg, #2563eb 0%, #3b82f6 52%, #7dd3fc 100%)",
          }}
          className="flex h-[68px] w-full flex-col justify-between overflow-hidden rounded-xl p-2 text-white shadow-inner"
        >
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[7px] font-semibold leading-none opacity-85">Torino</div>
              <div className="mt-0.5 text-[18px] font-extrabold leading-none tabular-nums">18°</div>
            </div>
            <div className="text-right text-[7px] leading-tight opacity-90">
              <div className="font-bold">19° / 12°</div>
              <div>42%</div>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-1 text-center text-[6.5px] font-semibold leading-none opacity-90">
            <span className="rounded bg-white/18 py-0.5">14h 18°</span>
            <span className="rounded bg-white/18 py-0.5">15h 19°</span>
            <span className="rounded bg-white/18 py-0.5">16h 17°</span>
            <span className="rounded bg-white/18 py-0.5">17h 15°</span>
          </div>
        </div>
      );

    case "media":
      return (
        <div
          aria-hidden="true"
          className="flex h-[68px] w-full flex-col justify-between overflow-hidden rounded-xl bg-[#09090d] p-2 text-white ring-1 ring-inset ring-white/8"
        >
          <div className="flex items-center gap-2">
            <span
              style={{
                background: "linear-gradient(135deg, #f472b6 0%, #6366f1 100%)",
              }}
              className="h-7 w-7 shrink-0 rounded-lg shadow-sm"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="h-2 w-20 rounded-full bg-white/80" />
              <div className="h-1.5 w-12 rounded-full bg-white/35" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="h-1 w-full overflow-hidden rounded-full bg-white/15">
              <div className="h-full w-3/5 rounded-full bg-sky-400" />
            </div>
            <div className="flex items-center justify-center gap-2.5 text-white/80">
              <span className="h-1.5 w-1.5 rounded-sm bg-white/55" />
              <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white text-[#09090d]">
                <svg className="h-2 w-2 translate-x-px" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </span>
              <span className="h-1.5 w-1.5 rounded-sm bg-white/55" />
            </div>
          </div>
        </div>
      );

    case "webradio":
      return (
        <div
          aria-hidden="true"
          className="flex h-[68px] w-full flex-col justify-between overflow-hidden rounded-xl bg-[#0e0b10] p-2 text-white ring-1 ring-inset ring-white/8"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/22 px-1.5 py-0.5 text-[6.5px] font-bold text-rose-300">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
              LIVE
            </span>
            <span className="text-[7px] font-bold opacity-75">Radio Italia</span>
          </div>
          <div className="grid grid-cols-2 gap-1">
            <span className="rounded-md bg-rose-500/28 px-1.5 py-1 text-[6.5px] font-bold text-white">RTL 102.5</span>
            <span className="rounded-md bg-white/8 px-1.5 py-1 text-[6.5px] font-semibold text-white/75">Rai 1</span>
            <span className="rounded-md bg-white/8 px-1.5 py-1 text-[6.5px] font-semibold text-white/75">Deejay</span>
            <span className="rounded-md bg-white/8 px-1.5 py-1 text-[6.5px] font-semibold text-white/75">Virgin</span>
          </div>
        </div>
      );

    case "pomodoro":
      return (
        <div
          aria-hidden="true"
          className="flex h-[68px] w-full flex-col justify-between overflow-hidden rounded-xl bg-[#100d09] p-2 text-white ring-1 ring-inset ring-amber-500/20"
        >
          <div className="flex items-center justify-between text-[6.5px] font-bold">
            <span className="rounded-full bg-[#b45309] px-1.5 py-0.5 text-white">Focus</span>
            <span className="text-amber-300/75 tabular-nums">5 · 10 · 25</span>
            <span className="rounded-full bg-white/12 px-1.5 py-0.5 text-zinc-200">Break</span>
          </div>
          <div className="flex items-center justify-center gap-[3px] py-0.5">
            {[4, 4, 7, 4, 4, 7, 4, 4, 9, 4, 4, 7, 4, 4, 7, 4, 4].map((h, i) => (
              <span
                key={i}
                style={{ height: `${h}px` }}
                className={`w-[1.5px] rounded-full ${
                  i === 8 ? "bg-amber-400" : h >= 7 ? "bg-white/55" : "bg-white/25"
                }`}
              />
            ))}
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1">
              <span className="h-3.5 w-3.5 rounded-full bg-[#b45309]" />
              <span className="h-3.5 w-3.5 rounded-full bg-white/18" />
            </span>
            <span className="text-[13px] font-extrabold leading-none tracking-tight text-amber-400 tabular-nums">
              25:00
            </span>
          </div>
        </div>
      );

    case "notes":
      return (
        <div
          aria-hidden="true"
          className="flex h-[68px] w-full flex-col justify-between overflow-hidden rounded-xl bg-[#0e0f12] p-2 text-white ring-1 ring-inset ring-white/8"
        >
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500 text-center text-[6px] font-bold leading-[10px] text-white">
              ✓
            </span>
            <span className="h-1.5 flex-1 rounded-full bg-white/28" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-sky-400/80" />
            <span className="h-1.5 w-4/5 rounded-full bg-white/75" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-amber-400/80" />
            <span className="h-1.5 w-3/5 rounded-full bg-white/60" />
          </div>
        </div>
      );

    case "clock":
      return (
        <div
          aria-hidden="true"
          className="flex h-[68px] w-full items-center justify-center gap-1.5 overflow-hidden rounded-xl bg-[#09090b] p-2 ring-1 ring-inset ring-white/8"
        >
          <div className="relative flex h-12 w-12 items-center justify-center rounded-lg bg-[#1c1c20] text-[20px] font-extrabold text-white shadow-inner ring-1 ring-white/10 tabular-nums">
            09
            <span className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-black/75" />
          </div>
          <div className="relative flex h-12 w-12 items-center justify-center rounded-lg bg-[#1c1c20] text-[20px] font-extrabold text-white shadow-inner ring-1 ring-white/10 tabular-nums">
            41
            <span className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-black/75" />
          </div>
        </div>
      );

    case "battery":
      return (
        <div
          aria-hidden="true"
          className="flex h-[68px] w-full flex-col justify-between overflow-hidden rounded-xl bg-[#0a100e] p-2 text-white ring-1 ring-inset ring-emerald-500/20"
        >
          <div className="flex items-baseline justify-between">
            <span className="text-[16px] font-extrabold leading-none text-emerald-400 tabular-nums">
              84%
            </span>
            <span className="rounded-full bg-emerald-500/18 px-1.5 py-0.5 text-[6.5px] font-bold text-emerald-300">
              4h 20m
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
            <div className="h-full w-4/5 rounded-full bg-emerald-400" />
          </div>
          <div className="flex items-center justify-between text-[6.5px] text-zinc-300">
            <span>AirPods Pro</span>
            <span className="font-bold tabular-nums">92%</span>
          </div>
        </div>
      );

    case "sysmon":
      return (
        <div
          aria-hidden="true"
          className="grid h-[68px] w-full grid-cols-2 gap-1.5 overflow-hidden rounded-xl bg-[#090d10] p-2 text-white ring-1 ring-inset ring-white/8"
        >
          <div className="flex flex-col justify-between rounded-lg bg-white/4 p-1.5">
            <div className="flex items-center justify-between text-[6.5px] font-bold">
              <span className="text-sky-300">CPU</span>
              <span className="tabular-nums">28%</span>
            </div>
            <svg className="h-5 w-full text-sky-400" viewBox="0 0 60 20" fill="none">
              <polyline
                points="0,16 10,12 20,14 30,8 40,10 50,6 60,9"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="flex flex-col justify-between rounded-lg bg-white/4 p-1.5">
            <div className="flex items-center justify-between text-[6.5px] font-bold">
              <span className="text-teal-300">RAM</span>
              <span className="tabular-nums">56%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
              <div className="h-full w-3/5 rounded-full bg-teal-400" />
            </div>
            <div className="text-[6px] text-zinc-400 tabular-nums">9.0 / 16 GB</div>
          </div>
        </div>
      );

    case "volume":
      return (
        <div
          aria-hidden="true"
          className="flex h-[68px] w-full flex-col justify-between overflow-hidden rounded-xl bg-[#0a0c12] p-2 text-white ring-1 ring-inset ring-white/8"
        >
          <div className="flex items-center justify-between text-[7px] font-bold">
            <span className="text-zinc-300">Output</span>
            <span className="rounded-full bg-sky-500/20 px-1.5 py-0.5 text-sky-300 tabular-nums">
              65%
            </span>
          </div>
          <div className="relative h-2 w-full rounded-full bg-white/12">
            <div className="h-full w-2/3 rounded-full bg-sky-400" />
            <span className="absolute left-2/3 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow" />
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div className="h-1 rounded-full bg-white/20">
              <div className="h-full w-4/5 rounded-full bg-indigo-400" />
            </div>
            <div className="h-1 rounded-full bg-white/20">
              <div className="h-full w-2/5 rounded-full bg-sky-300" />
            </div>
          </div>
        </div>
      );

    case "quicktoggles":
      return (
        <div
          aria-hidden="true"
          className="grid h-[68px] w-full grid-cols-2 grid-rows-2 gap-1 overflow-hidden rounded-xl bg-[#0a0b0f] p-1.5 text-[7px] font-bold ring-1 ring-inset ring-white/8"
        >
          <span className="flex items-center justify-center rounded-lg bg-sky-500 text-white">Wi-Fi</span>
          <span className="flex items-center justify-center rounded-lg bg-indigo-500 text-white">BT</span>
          <span className="flex items-center justify-center rounded-lg bg-white/10 text-zinc-200">Aereo</span>
          <span className="flex items-center justify-center rounded-lg bg-white/10 text-zinc-200">&gt;_</span>
        </div>
      );

    case "colorpicker":
      return (
        <div
          aria-hidden="true"
          className="flex h-[68px] w-full flex-col justify-between overflow-hidden rounded-xl bg-[#0b0b0f] p-1.5 ring-1 ring-inset ring-white/8"
        >
          <div
            style={{
              backgroundColor: "#0ea5e9",
              backgroundImage:
                "linear-gradient(to top, #000000, rgba(0,0,0,0)), linear-gradient(to right, #ffffff, rgba(255,255,255,0))",
            }}
            className="relative h-8 w-full rounded-lg"
          >
            <span className="absolute left-3/4 top-1/3 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#0ea5e9] shadow" />
          </div>
          <div
            style={{
              backgroundImage:
                "linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)",
            }}
            className="h-2 w-full rounded-full"
          />
          <div className="flex items-center justify-between text-[6.5px] font-mono font-bold text-zinc-300">
            <span>#0EA5E9</span>
            <span className="rounded bg-emerald-500/20 px-1 text-emerald-300">AA</span>
          </div>
        </div>
      );

    case "karaoke":
      return (
        <div
          aria-hidden="true"
          className="flex h-[68px] w-full flex-col justify-between overflow-hidden rounded-xl bg-[#0b0b0f] p-1.5 ring-1 ring-inset ring-white/8"
        >
          <div className="flex items-center justify-between text-[6px] font-bold uppercase text-zinc-400">
            <span className="rounded-full bg-fuchsia-500/20 px-1 text-fuchsia-300">Fill</span>
            <span>♪</span>
          </div>
          <div className="space-y-0.5 text-center leading-tight">
            <div className="text-[7px] text-zinc-500">Nel blu dipinto</div>
            <div className="text-[8.5px] font-extrabold text-fuchsia-300">di blu, felice</div>
            <div className="text-[7px] text-zinc-500">di stare lassù</div>
          </div>
          <div className="flex items-center justify-center gap-1 text-[6px] text-zinc-500">
            <span>-0.25s</span>
            <span className="h-1 w-6 rounded-full bg-fuchsia-500/50" />
            <span>+0.25s</span>
          </div>
        </div>
      );

    case "launcher":
      return (
        <div
          aria-hidden="true"
          className="flex h-[68px] w-full flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl bg-[#0b0b0f] p-1.5 ring-1 ring-inset ring-white/8"
        >
          <div className="flex items-center gap-1">
            <span className="text-[8px] text-zinc-500">‹</span>
            {["#0ea5e9", "#10b981", "#f59e0b", "#6366f1", "#f43f5e"].map((bg) => (
              <span
                key={bg}
                style={{ backgroundColor: bg }}
                className="h-5 w-5 rounded-md opacity-90 shadow-xs"
              />
            ))}
            <span className="text-[8px] text-zinc-500">›</span>
          </div>
          <span className="text-[6.5px] font-semibold text-zinc-400">VS Code · Explorer</span>
        </div>
      );

    case "calendar":
      return (
        <div
          aria-hidden="true"
          className="flex h-[68px] w-full flex-col justify-between overflow-hidden rounded-xl bg-[#0b0b0f] p-1.5 ring-1 ring-inset ring-white/8"
        >
          <div className="flex items-center justify-between text-[7px] font-bold">
            <span className="truncate text-zinc-100">Stand-up</span>
            <span className="text-sky-400 tabular-nums">42m</span>
          </div>
          <div className="relative h-9 rounded-lg bg-white/5">
            <span className="absolute inset-y-1 left-2 w-0.5 rounded bg-rose-500" />
            <span className="absolute bottom-1 left-4 top-2 w-12 rounded bg-sky-500/35 px-1 text-[6.5px] font-bold leading-5 text-sky-200">
              Call
            </span>
            <span className="absolute bottom-1 left-18 right-2 top-2 rounded bg-amber-500/30 px-1 text-[6.5px] font-bold leading-5 text-amber-200">
              Review
            </span>
          </div>
        </div>
      );

    case "messages":
      return (
        <div
          aria-hidden="true"
          className="flex h-[68px] w-full flex-col justify-between overflow-hidden rounded-xl bg-[#0b0b0f] p-1.5 ring-1 ring-inset ring-white/8"
        >
          <div className="flex items-center justify-between">
            <div className="flex -space-x-1">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[6px] font-bold text-white ring-1 ring-[#0b0b0f]">M</span>
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-sky-500 text-[6px] font-bold text-white ring-1 ring-[#0b0b0f]">G</span>
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[6px] font-bold text-white ring-1 ring-[#0b0b0f]">L</span>
            </div>
            <span className="text-[6.5px] font-bold text-sky-400">3 nuovi</span>
          </div>
          <div className="rounded-lg bg-white/8 px-1.5 py-1 text-[7px] leading-tight text-zinc-200">
            <div className="font-bold">Giulia · TG</div>
            <div className="truncate opacity-70">Ci vediamo alle 18!</div>
          </div>
        </div>
      );

    default:
      return (
        <div
          aria-hidden="true"
          className="flex h-[68px] w-full items-center justify-center rounded-xl bg-white/5 text-[9px] font-semibold text-zinc-400"
        >
          Preview
        </div>
      );
  }
};
