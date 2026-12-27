export type AppearanceSubtab = "theme" | "surface" | "effects" | "motion";

export interface NotchAcrylicStatus {
  supported: boolean;
  active: boolean;
  backend: string;
  reason: string;
}

export const APPEARANCE_SUBTABS: {
  id: AppearanceSubtab;
  label: string;
  title: string;
}[] = [
  {
    id: "theme",
    label: "Tema e Stile",
    title: "Tema, Stile e Colore",
  },
  {
    id: "surface",
    label: "Trasparenza e Ombra",
    title: "Trasparenza, visibilità icone e Ombra",
  },
  {
    id: "effects",
    label: "Effetti",
    title: "Vetro, Acrylic ed effetti GPU",
  },
  {
    id: "motion",
    label: "Animazione",
    title: "Motion",
  },
];
