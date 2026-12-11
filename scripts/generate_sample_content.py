#!/usr/bin/env python3
"""Generate pictures and audio for sample-content/story.json and write a manifest.

Usage:  python3 scripts/generate_sample_content.py [images] [audio]

Reads the MiniMax key from .env in the repository root. Never retries a request:
the image endpoint bills even when the client times out.
"""
import json
import os
import pathlib
import re
import sys
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
CONTENT = ROOT / "sample-content"
API = "https://api.minimaxi.com"
IMAGE_MODEL = "MiniMax-H3-Image"
SPEECH_MODEL = "speech-2.8-hd"
VOICES = {
    "graceful-lady": {"voice_id": "English_Graceful_Lady", "speed": 0.9},
    "gentle-voiced-man": {"voice_id": "English_Gentle-voiced_man", "speed": 0.9},
}
TOKEN_RE = re.compile(r"[A-Za-z']+|[.,!?]")


def api_key() -> str:
    env = ROOT / ".env"
    for line in env.read_text().splitlines():
        name, _, value = line.partition("=")
        if name.strip() == "minimax":
            return value.strip().strip('"').strip("'")
    raise SystemExit("no 'minimax' key in .env")


def post(path: str, body: dict, timeout: int) -> dict:
    request = urllib.request.Request(
        API + path,
        data=json.dumps(body).encode(),
        headers={"Authorization": f"Bearer {api_key()}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        raise SystemExit(f"{path} failed: HTTP {error.code} {error.read().decode()[:400]}")


def download(url: str, path: pathlib.Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(url, timeout=120) as response:
        path.write_bytes(response.read())


def image_prompt(story: dict, page: dict) -> str:
    people = [story["characters"]["tom"]]
    if "Mom" in page["text"]:
        people.append(story["characters"]["mom"])
    return " ".join(
        [
            page["moment"],
            "Characters: " + "; ".join(people) + ".",
            f"Style: {story['style']}.",
            story["no_text"],
            story["safety"],
        ]
    )


def generate_images(story: dict) -> None:
    for page in story["pages"]:
        target = CONTENT / "images" / f"page-{page['page_number']:02d}.jpg"
        if target.exists():
            print(f"image {target.name} exists, skipping")
            continue
        body = {
            "model": IMAGE_MODEL,
            "prompt": image_prompt(story, page),
            "n": 1,
            "aspect_ratio": "4:3",
            "area": "1K",
            "output_format": "jpeg",
            "response_format": "url",
        }
        result = post("/v1/images/generations", body, timeout=600)
        item = (result.get("data") or [{}])[0]
        if item.get("error"):
            raise SystemExit(f"page {page['page_number']} image refused: {item['error']}")
        download(item["url"], target)
        print(f"image {target.name} {item.get('size')} {target.stat().st_size} bytes")


def word_timings(text: str, begin_ms: float, end_ms: float) -> list:
    """Spread a segment's duration across its words by length.

    The speech API reports sentence-level timing only, so word boundaries are
    approximate: punctuation is given a pause weight, words a length weight.
    """
    parts = TOKEN_RE.findall(text)
    weights = []
    for part in parts:
        if part in ",;:":
            weights.append(1.5)
        elif part in ".!?":
            weights.append(2.5)
        else:
            weights.append(max(len(part), 2))
    total = sum(weights)
    cursor = begin_ms
    words = []
    for part, weight in zip(parts, weights):
        span = (end_ms - begin_ms) * weight / total
        if part.isalpha() or "'" in part:
            words.append(
                {
                    "text": part,
                    "start": round(cursor / 1000, 3),
                    "end": round((cursor + span) / 1000, 3),
                }
            )
        cursor += span
    return words


def generate_audio(story: dict) -> None:
    for voice_key, voice in VOICES.items():
        for page in story["pages"]:
            number = page["page_number"]
            target = CONTENT / "audio" / voice_key / f"page-{number:02d}.mp3"
            timing = target.with_suffix(".json")
            if target.exists() and timing.exists():
                print(f"audio {voice_key} page {number} exists, skipping")
                continue
            body = {
                "model": SPEECH_MODEL,
                "text": page["text"],
                "stream": False,
                "voice_setting": {"voice_id": voice["voice_id"], "speed": voice["speed"], "vol": 1, "pitch": 0},
                "audio_setting": {"sample_rate": 32000, "bitrate": 128000, "format": "mp3", "channel": 1},
                "subtitle_enable": True,
                "language_boost": "English",
            }
            result = post("/v1/t2a_v2", body, timeout=180)
            data = result["data"]
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(bytes.fromhex(data["audio"]))
            with urllib.request.urlopen(data["subtitle_file"], timeout=60) as response:
                segments = json.loads(response.read().decode())
            timing.write_text(json.dumps(segments, ensure_ascii=False, indent=2))
            print(f"audio {voice_key} page {number} {target.stat().st_size} bytes, {len(segments)} segment(s)")


def write_manifest(story: dict) -> None:
    extension = {w["word"] for w in story["words"] if w["kind"] == "extension"}
    pages = []
    for page in story["pages"]:
        number = page["page_number"]
        entry = {
            "page_number": number,
            "text": page["text"],
            "image": f"images/page-{number:02d}.jpg",
            "audio": {},
        }
        for voice_key in VOICES:
            timing_file = CONTENT / "audio" / voice_key / f"page-{number:02d}.json"
            if not timing_file.exists():
                continue
            segments = json.loads(timing_file.read_text())
            begin = segments[0]["time_begin"]
            end = segments[-1]["time_end"]
            words = word_timings(page["text"], begin, end)
            for word in words:
                word["extension"] = word["text"].lower() in extension
            entry["audio"][voice_key] = {
                "file": f"audio/{voice_key}/page-{number:02d}.mp3",
                "duration": round(end / 1000, 3),
                "timing": "derived-by-word-length",
                "words": words,
            }
        pages.append(entry)

    manifest = {
        "course": story["course"],
        "unit": story["unit"],
        "story": story["story"],
        "words": story["words"],
        "pages": pages,
    }
    (CONTENT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
    print(f"wrote manifest.json with {len(pages)} pages")


def main() -> None:
    what = set(sys.argv[1:]) or {"images", "audio"}
    story = json.loads((CONTENT / "story.json").read_text())
    if "images" in what:
        generate_images(story)
    if "audio" in what:
        generate_audio(story)
    write_manifest(story)


if __name__ == "__main__":
    main()
