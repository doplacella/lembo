import { BatchRenameOptions, FileToolId } from "../../../types/plugins";

export function baseName(filePath: string): string {
  return filePath.split(/[/\\]/).pop() || filePath;
}

export function parentFolderName(
  filePath: string,
  fallback = "Origine"
): string {
  const parts = filePath.split(/[/\\]/).filter(Boolean);
  return parts.length >= 2 ? parts[parts.length - 2] : fallback;
}

function splitNameExt(fileName: string): { stem: string; ext: string } {
  const idx = fileName.lastIndexOf(".");
  if (idx <= 0) return { stem: fileName, ext: "" };
  return { stem: fileName.slice(0, idx), ext: fileName.slice(idx + 1) };
}

export function previewRename(
  filePath: string,
  index: number,
  total: number,
  opts: BatchRenameOptions
): string {
  const { stem, ext } = splitNameExt(baseName(filePath));
  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;

  const core = opts.keepOriginalName
    ? opts.findText
      ? stem.split(opts.findText).join(opts.replaceText)
      : stem
    : "";

  let numPart = "";
  if (opts.useNumbering) {
    const width = total >= 100 ? 3 : 2;
    numPart = String(opts.startNumber + index).padStart(width, "0");
  }

  let out = "";
  if (opts.addDatePrefix) out += `${dateStr}_`;
  if (opts.prefix) out += opts.prefix;
  if (core) out += core;
  if (numPart) {
    if (out && !out.endsWith("_") && !out.endsWith("-") && !out.endsWith(" ")) {
      out += "_";
    }
    out += numPart;
  }
  if (opts.suffix) out += opts.suffix;

  const finalStem = out.trim() || stem || `file_${index + 1}`;
  return ext ? `${finalStem}.${ext}` : finalStem;
}

export const TOOL_CARDS: Array<{
  id: FileToolId;
  title: string;
  subtitle: string;
  toneClass: string;
  badgeClass: string;
}> = [
  {
    id: "resize",
    title: "Ridimensiona & Comprimi",
    subtitle: "Scala % · Qualità %",
    toneClass: "wdi-accent-tile",
    badgeClass: "wdi-accent-chip",
  },
  {
    id: "convert",
    title: "Converti Formato",
    subtitle: "JPG · PNG · WebP · BMP",
    toneClass: "wdi-accent-tile",
    badgeClass: "wdi-accent-chip",
  },
  {
    id: "img2pdf",
    title: "Immagini → PDF",
    subtitle: "A4 o adatta al foglio",
    toneClass: "wdi-accent-tile",
    badgeClass: "wdi-accent-chip",
  },
  {
    id: "pdf",
    title: "PDF Rapido",
    subtitle: "Unisci · Estrai pagine",
    toneClass: "wdi-accent-tile",
    badgeClass: "wdi-accent-chip",
  },
  {
    id: "rename",
    title: "Rinomina in blocco",
    subtitle: "Prefisso · Data · N°",
    toneClass: "wdi-accent-tile",
    badgeClass: "wdi-accent-chip",
  },
  {
    id: "archive",
    title: "Archivi ZIP",
    subtitle: "Comprimi · Estrai",
    toneClass: "wdi-accent-tile",
    badgeClass: "wdi-accent-chip",
  },
];
