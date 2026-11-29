"""Draws a SYNTHETIC LESCO-style bill for end-to-end tests. It is not a real bill and contains no personal data.

Usage: python make_sample_bill.py <output.png>   (needs: pip install pymupdf)

The numbers are internally consistent for a protected household (6-month history at or below 200 units) that used
213 units this month and is billed as unprotected: 213 x 33.10 = 7,050.30 energy, 2 kW x 350 = 700 fixed.
FC surcharge, FPA, ED and GST values are made up for the test.
"""
import sys

import pymupdf

W, H = 800, 1100
doc = pymupdf.open()
page = doc.new_page(width=W, height=H)
BLACK, GREY, RED = (0, 0, 0), (0.45, 0.45, 0.45), (0.8, 0.1, 0.1)


def text(x, y, s, size=11, color=BLACK, bold=False):
    page.insert_text((x, y), s, fontsize=size, color=color, fontname="hebo" if bold else "helv")


def box(x0, y0, x1, y1):
    page.draw_rect(pymupdf.Rect(x0, y0, x1, y1), color=GREY, width=0.8)


text(30, 40, "LAHORE ELECTRIC SUPPLY COMPANY (LESCO)", 16, bold=True)
text(30, 60, "ELECTRICITY CONSUMER BILL", 12)
text(470, 40, "SAMPLE - NOT A REAL BILL", 14, RED, bold=True)
text(470, 58, "synthetic test data", 10, RED)

box(30, 75, 770, 175)
rows = [
    ("BILL MONTH", "OCT 26"), ("READING DATE", "02 NOV 26"), ("ISSUE DATE", "04 NOV 26"), ("DUE DATE", "14 NOV 26"),
]
for i, (k, v) in enumerate(rows):
    text(40 + i * 185, 95, k, 9, GREY)
    text(40 + i * 185, 113, v, 12, bold=True)
for i, (k, v) in enumerate([("TARIFF", "A-1a(01)"), ("LOAD (kW)", "2"), ("PHASE", "1"), ("CONSUMER", "NON-PROTECTED")]):
    text(40 + i * 185, 140, k, 9, GREY)
    text(40 + i * 185, 158, v, 12, bold=True)

box(30, 190, 400, 300)
text(40, 210, "METER READING", 11, bold=True)
for i, (k, v) in enumerate([("PRESENT", "10663"), ("PREVIOUS", "10450"), ("MF", "1"), ("UNITS", "213")]):
    text(40 + i * 90, 240, k, 9, GREY)
    text(40 + i * 90, 262, v, 13, bold=True)
text(40, 288, "READING STATUS: ACTUAL", 9, GREY)

box(420, 190, 770, 470)
text(430, 210, "BILL HISTORY", 11, bold=True)
text(430, 230, "MONTH      UNITS      BILL", 9, GREY)
history = [("SEP 26", 170, 3920), ("AUG 26", 190, 4410), ("JUL 26", 180, 4180), ("JUN 26", 160, 3700),
           ("MAY 26", 150, 3480), ("APR 26", 140, 3250), ("MAR 26", 120, 2800)]
for i, (m, u, b) in enumerate(history):
    text(430, 252 + i * 28, f"{m:<11}{u:>5}{b:>11,}", 11)

box(30, 320, 400, 700)
text(40, 340, "LESCO CHARGES", 11, bold=True)
charges = [("COST OF ELECTRICITY", "7,050.30"), ("FIXED CHARGES", "700.00"), ("F.C SURCHARGE", "687.99"),
           ("FUEL PRICE ADJUSTMENT", "-21.30")]
y = 368
for k, v in charges:
    text(40, y, k, 10)
    text(300, y, v, 11, bold=True)
    y += 26
text(40, y + 6, "GOVT CHARGES", 11, bold=True)
y += 34
for k, v in [("ELECTRICITY DUTY", "105.75"), ("GST", "1,515.06"), ("INCOME TAX", "0.00")]:
    text(40, y, k, 10)
    text(300, y, v, 11, bold=True)
    y += 26
page.draw_line((40, y), (390, y), color=GREY)
y += 22
for k, v in [("CURRENT BILL", "10,037.80"), ("ARREARS", "0.00"), ("PAYABLE WITHIN DUE DATE", "10,037.80"),
             ("LP SURCHARGE", "705.03"), ("PAYABLE AFTER DUE DATE", "10,742.83")]:
    text(40, y, k, 10, bold=k.startswith("PAYABLE"))
    text(300, y, v, 11, bold=True)
    y += 26

text(30, 740, "This is a synthetic sample made for software testing. It is not issued by LESCO.", 10, RED)

out = sys.argv[1] if len(sys.argv) > 1 else "sample-bill.png"
page.get_pixmap(dpi=110).save(out)
print("wrote", out)
