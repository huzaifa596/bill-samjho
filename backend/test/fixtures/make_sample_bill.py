"""Draws a SYNTHETIC LESCO-style web bill (Nov 2026 layout) for demos and tests. Not a real bill; no personal data.

Usage: python make_sample_bill.py <output.png>   (needs: pip install pymupdf)

The numbers are internally consistent with the tariff engine (data/tariffs, Nov-2026 adjustments): a protected household
(last 6 months at or below 200 units) that used 213 units at 2 kW and is billed non-protected:
  energy 213 x 33.10 = 7,050.30, fixed 2 x 350 = 700, FC 687.99, QTA 110.63, meter rent 7.50,
  FPA (Sep-26 180 units x 2.3673) 426.11  -> Total Electricity Charges 8,982.53
  ED 107.41 + GST 1,559 + FPA ED 6.39 + FPA GST 78 -> Taxes 1,750.80 ; Current bill 10,733
"""
import sys

import pymupdf

W, H = 820, 1060
doc = pymupdf.open()
page = doc.new_page(width=W, height=H)
INK, GREY, RED, GREEN, BLUE = (0.05, 0.1, 0.18), (0.45, 0.5, 0.56), (0.8, 0.1, 0.1), (0.1, 0.45, 0.25), (0.05, 0.55, 0.85)


def text(x, y, s, size=11, color=INK, bold=False):
    page.insert_text((x, y), s, fontsize=size, color=color, fontname="hebo" if bold else "helv")


def box(x0, y0, x1, y1, fill=None, color=(0.8, 0.86, 0.9)):
    page.draw_rect(pymupdf.Rect(x0, y0, x1, y1), color=color, fill=fill, width=0.8)


def band(y, label, x1=790):
    box(30, y, x1, y + 26, fill=BLUE, color=BLUE)
    text(42, y + 18, label, 12, (1, 1, 1), bold=True)


text(30, 42, "LESCO", 26, GREEN, bold=True)
text(140, 36, "LAHORE ELECTRIC SUPPLY COMPANY", 15, GREEN, bold=True)
text(200, 56, "ELECTRICITY CONSUMER BILL (GEN)", 12, INK, bold=True)
text(600, 30, "SAMPLE - NOT A REAL BILL", 13, RED, bold=True)
text(600, 47, "synthetic demo data", 10, RED)
text(690, 70, "WEB BILL", 13, INK, bold=True)

band(84, "CONSUMER DETAIL")
box(30, 110, 560, 250)
for i, (k, v) in enumerate([("REFERENCE NO", "SAMPLE"), ("TRANSFORMER", "-"), ("CATEGORY", ""), ("SAN LOAD", "2")]):
    text(42 + i * 130, 130, k, 9, GREY, bold=True)
    text(42 + i * 130, 148, v, 12)
for i, (k, v) in enumerate([("CONSUMER ID", "SAMPLE"), ("FEEDER CODE", "-"), ("", ""), ("MDI", "1.8")]):
    if k:
        text(42 + i * 130, 175, k, 9, GREY, bold=True)
        text(42 + i * 130, 193, v, 12)
for i, (k, v) in enumerate([("SUB DIVISION", "-"), ("TARIFF CATEGORY", "DOMESTIC"), ("TARIFF", "A-1a(01)")]):
    text(172 + i * 130, 220, k, 9, GREY, bold=True)
    text(172 + i * 130, 238, v, 12)
text(42, 220, "NAME & ADDRESS", 9, GREY, bold=True)
text(42, 238, "SAMPLE CONSUMER", 11)

box(570, 110, 790, 300, fill=(0.94, 0.97, 0.99))
text(640, 134, "BILL MONTH", 11, INK, bold=True)
text(645, 154, "NOV 2026", 14)
text(585, 182, "READING DATE", 9, INK, bold=True)
text(590, 198, "23 NOV 26", 12)
text(690, 182, "ISSUE DATE", 9, INK, bold=True)
text(692, 198, "26 NOV 26", 12)
text(648, 224, "DUE DATE", 11, INK, bold=True)
text(650, 242, "09 DEC 26", 13)
text(585, 270, "PAYABLE WITHIN DUE DATE", 9, INK, bold=True)
text(705, 288, "10733", 15, INK, bold=True)

band(262, "METER INFO", 560)
box(30, 288, 560, 370)
for i, (k, v) in enumerate([("MF", "1"), ("PREVIOUS READING", "10450"), ("PRESENT READING", "10663"), ("UNITS", "213")]):
    x = [42, 110, 260, 440][i]
    text(x, 308, k, 9, GREY, bold=True)
    text(x + 10, 330, v, 13)
text(42, 360, "METER NO:  SAMPLE", 9, GREY)

box(570, 306, 790, 370, fill=(0.94, 0.97, 0.99))
text(582, 328, "L.P SURCHARGE", 9, INK, bold=True)
text(690, 328, "1073", 11)
text(582, 350, "PAYABLE AFTER DUE DATE", 9, INK, bold=True)
text(690, 364, "11806", 12, INK, bold=True)

band(380, "BILL CHARGES BREAKDOWN (RS.)")
rows = [
    ("Total Electricity Charges", "8982.53", "Arrears", "0"),
    ("Subsidies", "", "Installment", ""),
    ("Net Electricity Charges", "8982.53", "Adjustments", ""),
    ("Taxes", "1750.80", "", ""),
    ("Current Bill", "10733.00", "", ""),
    ("Grand Total", "10733", "", ""),
]
for i, (a, av, b, bv) in enumerate(rows):
    y = 406 + i * 28
    box(30, y, 410, y + 28)
    box(410, y, 790, y + 28)
    bold = a in ("Current Bill", "Grand Total")
    text(42, y + 19, a, 11 if not bold else 12, INK, bold=bold)
    text(320, y + 19, av, 11 if not bold else 12, INK, bold=True)
    text(422, y + 19, b, 11, INK, bold=True)
    text(720, y + 19, bv, 11, INK, bold=True)

band(590, "BILL HISTORY")
hist = [("NOV-25", 190, 4210), ("DEC-25", 160, 3530), ("JAN-26", 120, 2690), ("FEB-26", 110, 2480), ("MAR-26", 130, 2900), ("APR-26", 150, 3330),
        ("MAY-26", 170, 3770), ("JUN-26", 185, 4090), ("JUL-26", 195, 4310), ("AUG-26", 190, 4200), ("SEP-26", 180, 3990), ("OCT-26", 175, 3880)]
for col in range(2):
    x = 30 + col * 380
    text(x + 12, 634, "MONTH", 9, GREY, bold=True)
    text(x + 110, 634, "UNITS", 9, GREY, bold=True)
    text(x + 190, 634, "BILL (RS.)", 9, GREY, bold=True)
    text(x + 280, 634, "PAYMENT", 9, GREY, bold=True)
    for i, (m, u, b) in enumerate(hist[col * 6:(col + 1) * 6]):
        y = 656 + i * 24
        text(x + 12, y, m, 11)
        text(x + 118, y, str(u), 11)
        text(x + 196, y, f"{b:,}", 11)
        text(x + 286, y, f"{b:,}", 11)

text(30, 830, "This is a synthetic sample made for software demos and testing. It is not issued by LESCO.", 10, RED)

out = sys.argv[1] if len(sys.argv) > 1 else "sample-bill.png"
page.get_pixmap(dpi=120).save(out)
print("wrote", out)
