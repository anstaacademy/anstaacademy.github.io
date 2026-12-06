#!/usr/bin/env python3
"""Add a month's photos and/or student videos to the ANSTA website.

Usage (from the repo root):
  python3 tools/add_media.py album  --id 2026-12 --title "CPR workshop" --date "December 2026" PHOTO_FOLDER
  python3 tools/add_media.py videos VIDEO_FILES...

Photos are resized (1600px + 640px thumbnail) into assets/gallery/<id>/ and the album is put
first in assets/media.json. Videos are compressed to 720p H.264 (needs ffmpeg) into
assets/videos/ with a poster image, and added first in the video list.
Captions (alt text) default to the album title; edit assets/media.json to describe each photo.
"""
import argparse, json, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "assets" / "media.json"
PHOTO_EXT = {".jpg", ".jpeg", ".png", ".webp", ".heic"}


def load():
    return json.loads(DATA.read_text(encoding="utf-8")) if DATA.exists() else {"videos": [], "albums": []}


def save(d):
    DATA.write_text(json.dumps(d, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def album(a):
    from PIL import Image, ImageOps
    if not re.fullmatch(r"[a-z0-9-]{3,40}", a.id):
        sys.exit("--id must be lowercase letters, digits and dashes, e.g. 2026-12")
    src = pathlib.Path(a.folder)
    files = sorted(p for p in src.iterdir() if p.suffix.lower() in PHOTO_EXT)
    if not files:
        sys.exit(f"No photos found in {src}")
    out = ROOT / "assets" / "gallery" / a.id
    out.mkdir(parents=True, exist_ok=True)
    photos = []
    for i, p in enumerate(files, 1):
        im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
        name = f"ansta-{a.id}-{i:02d}"
        big = im.copy(); big.thumbnail((1600, 1600), Image.LANCZOS)
        big.save(out / f"{name}.jpg", quality=80, optimize=True, progressive=True)
        th = im.copy(); th.thumbnail((640, 640), Image.LANCZOS)
        th.save(out / f"{name}-thumb.jpg", quality=76, optimize=True, progressive=True)
        photos.append({"src": f"assets/gallery/{a.id}/{name}.jpg", "thumb": f"assets/gallery/{a.id}/{name}-thumb.jpg",
                       "w": big.width, "h": big.height, "alt": a.title})
        print("photo", i, p.name)
    d = load()
    d["albums"] = [x for x in d["albums"] if x["id"] != a.id]
    d["albums"].insert(0, {"id": a.id, "title": a.title, "date": a.date, "photos": photos})
    save(d)
    print(f"Album {a.id}: {len(photos)} photos added.")


def videos(a):
    d = load()
    nums = [int(m.group(1)) for v in d["videos"] if (m := re.search(r"student-review-(\d+)", v["src"]))]
    n = max(nums, default=0)
    for f in a.files:
        n += 1
        base = ROOT / "assets" / "videos" / f"student-review-{n}"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f, "-vf", "scale=720:-2", "-c:v", "libx264", "-preset", "veryfast",
                        "-crf", "27", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart",
                        f"{base}.mp4"], check=True)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "1.5", "-i", f"{base}.mp4", "-frames:v", "1", "-q:v", "4",
                        f"{base}.jpg"], check=True)
        dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                                    f"{base}.mp4"], capture_output=True, text=True, check=True).stdout)
        d["videos"].insert(0, {"src": f"assets/videos/student-review-{n}.mp4", "poster": f"assets/videos/student-review-{n}.jpg",
                               "title": "Student review", "duration": f"{int(dur // 60)}:{int(dur % 60):02d}"})
        print("video", n, f)
    save(d)


ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
sp = ap.add_subparsers(dest="cmd", required=True)
p1 = sp.add_parser("album"); p1.add_argument("--id", required=True); p1.add_argument("--title", required=True)
p1.add_argument("--date", required=True); p1.add_argument("folder"); p1.set_defaults(fn=album)
p2 = sp.add_parser("videos"); p2.add_argument("files", nargs="+"); p2.set_defaults(fn=videos)
a = ap.parse_args(); a.fn(a)
