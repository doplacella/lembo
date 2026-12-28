"""
Ritaglia in modo immersivo (16:9) gli screenshot originali 1920x1080 di Lembo
mantenendo i pixel nativi senza perdita visibile (JPEG qualità 97, 4:4:4).

Uso su Windows (PowerShell):
  pip install pillow
  python crop_immersive_1920.py "C:\Percorso\Screenshot" "C:\Dev\win-dynamic-island\docs\screenshots"
"""
import os
import sys
from PIL import Image

# Rapporti normalizzati 16:9 (identici a 1024x576 e 1920x1080):
NOTCH_RATIO = (224 / 1024, 0.0, 800 / 1024, 324 / 576)      # 1920x1080 -> 1080x608
SETTINGS_RATIO = (48 / 1024, 0.0, 976 / 1024, 522 / 576)    # 1920x1080 -> 1740x979

MAPPING = {
    "Dashboard.jpg": ("01-dashboard.jpg", NOTCH_RATIO),
    "Media.jpg": ("02-media.jpg", NOTCH_RATIO),
    "Volume.jpg": ("03-volume.jpg", NOTCH_RATIO),
    "WebRadio.jpg": ("04-webradio.jpg", NOTCH_RATIO),
    "Feedback.jpg": ("05-feedback.jpg", NOTCH_RATIO),
    "Settings.jpg": ("06-settings.jpg", SETTINGS_RATIO),
}

def crop_by_ratio(im: Image.Image, ratio):
    w, h = im.size
    box = (
        int(round(ratio[0] * w)),
        int(round(ratio[1] * h)),
        int(round(ratio[2] * w)),
        int(round(ratio[3] * h)),
    )
    return im.crop(box)

def main():
    in_dir = sys.argv[1] if len(sys.argv) > 1 else "."
    out_dir = sys.argv[2] if len(sys.argv) > 2 else os.path.join(in_dir, "immersive")
    os.makedirs(out_dir, exist_ok=True)
    for src_name, (dst_name, ratio) in MAPPING.items():
        src_path = os.path.join(in_dir, src_name)
        if not os.path.exists(src_path):
            print(f"[SKIP] {src_path} non trovato")
            continue
        with Image.open(src_path) as im:
            rgb = im.convert("RGB")
            cropped = crop_by_ratio(rgb, ratio)
            dst_path = os.path.join(out_dir, dst_name)
            cropped.save(dst_path, format="JPEG", quality=97, subsampling=0, optimize=True)
            print(f"[OK] {src_name} {im.size} -> {dst_name} {cropped.size} ({os.path.getsize(dst_path):,} B)")

if __name__ == "__main__":
    main()
