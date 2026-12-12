#!/usr/bin/env python3
"""Renders the Task 1 chart images used in the question bank.

Data is taken from the published Cambridge IELTS questions named in the prompts.
Run from the repo root: python3 tools/make-charts.py /tmp/charts
"""
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/charts")
OUT.mkdir(parents=True, exist_ok=True)

INK = "#1f2328"
MUTED = "#5b636d"
GRID = "#d7dbe0"

plt.rcParams.update({
    "font.family": "DejaVu Sans",
    "font.size": 12,
    "axes.edgecolor": MUTED,
    "axes.labelcolor": INK,
    "xtick.color": INK,
    "ytick.color": MUTED,
    "axes.spines.top": False,
    "axes.spines.right": False,
    "figure.facecolor": "white",
})


def save(fig, name):
    fig.tight_layout()
    path = OUT / name
    fig.savefig(path, dpi=100, facecolor="white")
    plt.close(fig)
    print(path)


# Cambridge IELTS 15, Test 1 — coffee and tea habits in five Australian cities.
def coffee():
    cities = ["Sydney", "Melbourne", "Brisbane", "Adelaide", "Hobart"]
    fresh = [43, 42, 34, 34, 38]
    instant = [45, 48, 53, 50, 54]
    cafe = [61, 63, 55, 39, 63]

    x = np.arange(len(cities))
    w = 0.26
    fig, ax = plt.subplots(figsize=(11, 6.2))
    ax.bar(x - w, fresh, w, label="Bought fresh coffee", color="#0b56a4")
    ax.bar(x, instant, w, label="Bought instant coffee", color="#7a9cc6")
    ax.bar(x + w, cafe, w, label="Went to a café for coffee or tea", color="#b42318")
    ax.set_xticks(x, cities)
    ax.set_ylabel("Percentage of residents (%)")
    ax.set_ylim(0, 70)
    ax.yaxis.grid(True, color=GRID, linewidth=0.8)
    ax.set_axisbelow(True)
    ax.legend(frameon=False, ncol=3, loc="upper center", bbox_to_anchor=(0.5, 1.13))
    save(fig, "task1-coffee-tea.png")


# Cambridge IELTS 9, Test 2 — telephone call minutes in the UK, 1995-2002.
def calls():
    years = [str(y) for y in range(1995, 2003)]
    local = [72, 76, 82, 88, 90, 82, 76, 72]
    national = [38, 42, 45, 48, 52, 56, 59, 61]
    mobile = [3, 5, 7, 9, 13, 22, 40, 45]

    x = np.arange(len(years))
    w = 0.26
    fig, ax = plt.subplots(figsize=(11, 6.2))
    ax.bar(x - w, local, w, label="Local fixed line", color="#0b56a4")
    ax.bar(x, national, w, label="National and international fixed line", color="#7a9cc6")
    ax.bar(x + w, mobile, w, label="Mobile", color="#b42318")
    ax.set_xticks(x, years)
    ax.set_ylabel("Minutes (billions)")
    ax.set_ylim(0, 100)
    ax.yaxis.grid(True, color=GRID, linewidth=0.8)
    ax.set_axisbelow(True)
    ax.legend(frameon=False, ncol=3, loc="upper center", bbox_to_anchor=(0.5, 1.13))
    save(fig, "task1-phone-calls.png")


# Cambridge IELTS sample task — men and women in further education in Britain.
def education():
    periods = ["1970/71", "1980/81", "1990/91"]
    men_full = [100, 150, 200]
    men_part = [1000, 850, 900]
    women_full = [100, 150, 200]
    women_part = [700, 820, 1200]

    x = np.arange(len(periods))
    w = 0.2
    fig, ax = plt.subplots(figsize=(11, 6.2))
    ax.bar(x - 1.5 * w, men_full, w, label="Men — full-time", color="#0b56a4")
    ax.bar(x - 0.5 * w, men_part, w, label="Men — part-time", color="#7a9cc6")
    ax.bar(x + 0.5 * w, women_full, w, label="Women — full-time", color="#b42318")
    ax.bar(x + 1.5 * w, women_part, w, label="Women — part-time", color="#e0897f")
    ax.set_xticks(x, periods)
    ax.set_ylabel("Number of students (thousands)")
    ax.set_ylim(0, 1300)
    ax.yaxis.grid(True, color=GRID, linewidth=0.8)
    ax.set_axisbelow(True)
    ax.legend(frameon=False, ncol=4, loc="upper center", bbox_to_anchor=(0.5, 1.13), fontsize=10.5)
    save(fig, "task1-further-education.png")


# Cambridge IELTS 10, Test 2 — Fairtrade coffee and banana sales, 1999 and 2004.
def fairtrade():
    countries = ["UK", "Switzerland", "Denmark", "Belgium", "Sweden"]
    rows = [
        ["Coffee 1999", "1.5", "3", "1.8", "1", "0.8"],
        ["Coffee 2004", "20", "6", "2", "1.7", "1"],
        ["Bananas 1999", "15", "15", "0.6", "1.8", "1.8"],
        ["Bananas 2004", "47", "47", "4", "5.5", "5.5"],
    ]

    fig, ax = plt.subplots(figsize=(11, 4.4))
    ax.axis("off")
    table = ax.table(
        cellText=[r[1:] for r in rows],
        rowLabels=[r[0] for r in rows],
        colLabels=countries,
        cellLoc="center",
        loc="center",
        bbox=[0.02, 0.05, 0.96, 0.9],
    )
    table.auto_set_font_size(False)
    table.set_fontsize(12)
    for (row, col), cell in table.get_celld().items():
        cell.set_edgecolor(GRID)
        cell.set_linewidth(0.8)
        if row == 0:
            cell.set_text_props(weight="bold", color=INK)
            cell.set_facecolor("#eef1f5")
        if col == -1:
            cell.set_text_props(weight="bold", color=INK)
            cell.set_facecolor("#f7f8fa")
    ax.text(0.02, 1.02, "Sales in millions of euros", transform=ax.transAxes,
            fontsize=11, color=MUTED, va="bottom")
    save(fig, "task1-fairtrade-table.png")


coffee()
calls()
education()
fairtrade()
