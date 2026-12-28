"""
Ritaglia in modo immersivo (16:9) tutti i 13 screenshot originali 1920x1080 di Lembo
mantenendo i pixel nativi (JPEG qualita 97, chroma 4:4:4) e salva in `docs/media/`.

Uso su Windows (PowerShell):
  pip install pillow
  python crop_immersive_1920.py "C:\Percorso\Originali_1920x1080" "C:\Dev\win-dynamic-island\docs\media"

Se ometti il secondo argomento, salva in `./docs/media` rispetto alla cartella corrente.
Se nella cartella di input e' presente `Laptop.png`, lo copia invariato in `docs/media/Laptop.png`.
"""
import os
import shutil
import sys
from PIL import Image

# Rapporti normalizzati 16:9 (identici a 1024x576 e 1920x1080):
NOTCH_RATIO = (224 / 1024, 0.0, 800 / 1024, 324 / 576)      # 1920x1080 -> 1080x608
SETTINGS_RATIO = (48 / 1024, 0.0, 976 / 1024, 522 / 576)    # 1920x1080 -> 1740x979

# (nome output in docs/media/, candidati filename in input in ordine di priorita', rapporto crop)
ITEMS = [
    ("01-dashboard.jpg",   ["Dashboard-v2.jpg", "Dashboard.jpg", "Dashboard.png"],          NOTCH_RATIO),
    ("02-media.jpg",       ["Media.jpg", "Media.png"],                                      NOTCH_RATIO),
    ("03-volume.jpg",      ["Volume-v2.jpg", "Volume.jpg", "Volume_2.jpg", "Volume.png"],   NOTCH_RATIO),
    ("04-webradio.jpg",    ["WebRadio.jpg", "WebRadio_2.jpg", "WebRadio.png"],              NOTCH_RATIO),
    ("05-feedback.jpg",    ["Feedback-v2.jpg", "Feedback.jpg", "Feedback.png"],             NOTCH_RATIO),
    ("06-settings.jpg",    ["Settings-v2.jpg", "Settings.jpg", "Settings_2.jpg", "Settings.png"], SETTINGS_RATIO),
    ("07-actions.jpg",     ["Actions.jpg", "QuickActions.jpg", "Actions.png"],              NOTCH_RATIO),
    ("08-translator.jpg",  ["Traduttore.jpg", "Translator.jpg", "Traduttore.png"],          NOTCH_RATIO),
    ("09-todo.jpg",        ["ToDo.jpg", "Focus.jpg", "ToDo.png"],                           NOTCH_RATIO),
    ("10-system.jpg",      ["System.jpg", "Sistema.jpg", "System.png"],                     NOTCH_RATIO),
    ("11-filetools.jpg",   ["StrumentiFiles.jpg", "FileTools.jpg", "StrumentiFiles.png"],   NOTCH_RATIO),
    ("12-spotlight.jpg",   ["Spotlight.jpg", "Spotlight.png"],                              NOTCH_RATIO),
    ("13-screenshots.jpg", ["Screenshots.jpg", "Screenshot.jpg", "Screenshots.png"],        NOTCH_RATIO),
]

PRIVACY_NOTES = {
    "03-volume.jpg": "verifica che nel mixer compaia 'Lembo' (non 'Win-dynamic-island').",
    "06-settings.jpg": "verifica che la foto profilo Google sia sfocata o disconnessa.",
    "09-todo.jpg": "verifica che le note/To-Do visibili siano adatte alla pubblicazione pubblica.",
}


def find_source(in_dir: str, candidates: list[str]) -> str | None:
    entries = {name.lower(): name for name in os.listdir(in_dir)}
    for cand in candidates:
        real = entries.get(cand.lower())
        if real:
            return os.path.join(in_dir, real)
    return None


def crop_by_ratio(im: Image.Image, ratio: tuple[float, float, float, float]) -> Image.Image:
    w, h = im.size
    box = (
        int(round(ratio[0] * w)),
        int(round(ratio[1] * h)),
        int(round(ratio[2] * w)),
        int(round(ratio[3] * h)),
    )
    return im.crop(box)


def main() -> None:
    in_dir = sys.argv[1] if len(sys.argv) > 1 else "."
    out_dir = sys.argv[2] if len(sys.argv) > 2 else os.path.join("docs", "media")
    if not os.path.isdir(in_dir):
        print(f"[ERR] Cartella di input non trovata: {in_dir}")
        sys.exit(1)

    os.makedirs(out_dir, exist_ok=True)
    processed = 0
    for dst_name, candidates, ratio in ITEMS:
        src_path = find_source(in_dir, candidates)
        if not src_path:
            print(f"[SKIP] {dst_name} (nessuno trovato tra: {', '.join(candidates)})")
            continue
        with Image.open(src_path) as im:
            rgb = im.convert("RGB")
            cropped = crop_by_ratio(rgb, ratio)
            dst_path = os.path.join(out_dir, dst_name)
            cropped.save(dst_path, format="JPEG", quality=97, subsampling=0, optimize=True)
            size_kb = os.path.getsize(dst_path) / 1024.0
            print(
                f"[OK] {os.path.basename(src_path):18s} {im.size[0]}x{im.size[1]} "
                f"-> {dst_name:18s} {cropped.size[0]}x{cropped.size[1]} ({size_kb:.1f} KB)"
            )
            if dst_name in PRIVACY_NOTES:
                print(f"     nota: {PRIVACY_NOTES[dst_name]}")
            processed += 1

    laptop_src = find_source(in_dir, ["Laptop.png"])
    if laptop_src:
        laptop_dst = os.path.join(out_dir, "Laptop.png")
        shutil.copy2(laptop_src, laptop_dst)
        print(f"[OK] Laptop.png copiato -> {laptop_dst}")

    print(f"\nCompletato: {processed}/{len(ITEMS)} screenshot salvati in '{out_dir}'.")


if __name__ == "__main__":
    main()
