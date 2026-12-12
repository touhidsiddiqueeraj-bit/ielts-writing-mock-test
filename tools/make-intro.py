#!/usr/bin/env python3
"""Builds assets/intro.mp4: a ~60 second spoken introduction shown after sign-in.

Needs edge-tts (pip install --user edge-tts), ffmpeg and Pillow.
Run from the repo root: python3 tools/make-intro.py
"""
import asyncio
import subprocess
from pathlib import Path

import edge_tts
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "intro.mp4"
WORK = Path("/tmp/intro-build")
VOICE = "en-GB-SoniaNeural"
RATE = "-4%"
W, H = 1280, 720
PAD = 0.35

BG = (27, 31, 36)
INK = (255, 255, 255)
MUTED = (185, 192, 200)
KICKER = (127, 178, 229)
RED = (180, 35, 24)
FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")

SLIDES = [
    ("IELTS · on computer", "Academic Writing",
     "A one-minute guide to the writing test.",
     "Welcome to the IELTS Academic Writing test. This short introduction explains how the test works."),
    ("Timing", "One hour, two tasks",
     "The clock starts when this video ends.",
     "You have one hour for two writing tasks. The timer starts when this video ends."),
    ("Task 1", "Describe the visual",
     "At least 150 words · about 20 minutes.",
     "Task one asks you to describe a chart or diagram. Write at least one hundred and fifty words, and spend about twenty minutes."),
    ("Task 2", "Write an essay",
     "At least 250 words · about 40 minutes.",
     "Task two is an essay of at least two hundred and fifty words. It carries more weight, so spend about forty minutes."),
    ("Autosave", "Nothing is lost",
     "Answers are saved as you type.",
     "Everything you type saves automatically, even if you refresh the page."),
    ("Navigation", "Switch freely",
     "Use the Task 1 and Task 2 tabs.",
     "Use the tabs at the bottom to move between the two tasks."),
    ("Submission", "Review, then submit",
     "Your answers become a PDF for your evaluator.",
     "Review both answers, then submit. Your answers are sent to your evaluator as a PDF."),
    ("Advice", "Plan, write, check",
     "Leave a minute to proofread.",
     "Leave a minute at the end to check your spelling and grammar."),
    ("Good luck", "Begin when ready",
     "The test opens after the introduction.",
     "That is everything. Take a breath, and begin when the test opens."),
]


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONT_DIR / name), size)


def wrap(draw, text, fnt, max_width):
    words, lines, line = text.split(), [], ""
    for word in words:
        candidate = f"{line} {word}".strip()
        if draw.textlength(candidate, font=fnt) <= max_width:
            line = candidate
        else:
            lines.append(line)
            line = word
    if line:
        lines.append(line)
    return lines


def slide_png(index: int, kicker: str, title: str, body: str) -> Path:
    img = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, 9, H], fill=RED)

    draw.text((90, 62), "IELTS", font=font("DejaVuSans-Bold.ttf", 26), fill=INK)
    draw.text((90, 96), "on computer", font=font("DejaVuSans.ttf", 17), fill=MUTED)

    draw.text((90, 190), kicker.upper(), font=font("DejaVuSans-Bold.ttf", 22), fill=KICKER)

    title_font = font("DejaVuSans-Bold.ttf", 66)
    title_lines = wrap(draw, title, title_font, W - 180)
    y = 240
    for line in title_lines:
        draw.text((90, y), line, font=title_font, fill=INK)
        y += 82

    body_font = font("DejaVuSans.ttf", 30)
    y += 26
    for line in wrap(draw, body, body_font, W - 200):
        draw.text((90, y), line, font=body_font, fill=MUTED)
        y += 44

    draw.text((90, H - 74), f"{index + 1} / {len(SLIDES)}", font=font("DejaVuSans.ttf", 18), fill=(120, 128, 138))
    draw.text((W - 90, H - 74), "IELTS Writing — mock test", font=font("DejaVuSans.ttf", 18), fill=(120, 128, 138), anchor="ra")

    path = WORK / f"slide-{index}.png"
    img.save(path)
    return path


def seconds(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True
    ).stdout.strip()
    return float(out)


async def speak(text: str, path: Path):
    await edge_tts.Communicate(text, VOICE, rate=RATE).save(str(path))


def main():
    WORK.mkdir(parents=True, exist_ok=True)
    segments = []
    total = 0.0

    for i, (kicker, title, body, script) in enumerate(SLIDES):
        png = slide_png(i, kicker, title, body)
        mp3 = WORK / f"voice-{i}.mp3"
        asyncio.run(speak(script, mp3))
        duration = seconds(mp3) + PAD
        total += duration

        seg = WORK / f"seg-{i}.mp4"
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error",
             "-loop", "1", "-framerate", "30", "-i", str(png),
             "-i", str(mp3),
             "-af", f"apad=pad_dur={PAD}",
             "-t", f"{duration:.3f}",
             "-c:v", "libx264", "-tune", "stillimage", "-pix_fmt", "yuv420p", "-r", "30",
             "-c:a", "aac", "-ar", "44100", "-ac", "2",
             str(seg)],
            check=True
        )
        segments.append(seg)

    listing = WORK / "list.txt"
    listing.write_text("".join(f"file '{seg}'\n" for seg in segments))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0",
         "-i", str(listing), "-c", "copy", "-movflags", "+faststart", str(OUT)],
        check=True
    )
    print(f"wrote {OUT} ({seconds(OUT):.1f}s, {OUT.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
