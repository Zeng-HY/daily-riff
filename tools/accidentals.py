"""Draws the flat and the sharp for the chord names. Jost has neither, and what a device puts in their place is often as wide as two letters.
usage: python tools/accidentals.py vendor/accidentals.woff2   (needs fontTools and brotli)"""
import sys
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
EM = 1000
def glyph(draw):
    pen = TTGlyphPen(None); draw(Cu2QuPen(pen, 1.0, reverse_direction=False)); return pen.glyph()
def poly(p, pts):
    p.moveTo(pts[0]); [p.lineTo(q) for q in pts[1:]]; p.closePath()
def flat(p):
    # clockwise outside, counter-clockwise hole. A stem as tall as a capital with a bit more, and a leaning bowl
    L, S, TOP = 46, 74, 770                                   # left edge, stem width, top
    p.moveTo((L, TOP)); p.lineTo((L + S, TOP)); p.lineTo((L + S, 418))
    p.curveTo((L + S + 34, 446), (L + S + 74, 462), (L + S + 118, 462)); p.curveTo((L + S + 196, 462), (L + S + 244, 412), (L + S + 244, 336))
    p.curveTo((L + S + 244, 210), (L + S + 120, 92), (L, -14)); p.closePath()
    p.moveTo((L + S, 118)); p.curveTo((L + S + 82, 200), (L + S + 146, 274), (L + S + 146, 330)); p.curveTo((L + S + 146, 362), (L + S + 126, 382), (L + S + 92, 382)); p.curveTo((L + S + 58, 382), (L + S + 26, 364), (L + S, 334)); p.closePath()
def sharp(p):
    x0, x1, w, rise, t = 40, 470, 60, 74, 92                  # bars from x0 to x1, stems w wide, bars t thick and rising
    for x, lo, hi in ((138, -30, 690), (312, 20, 740)): poly(p, [(x, lo), (x, hi), (x + w, hi), (x + w, lo)])
    for y in (196, 414): poly(p, [(x0, y), (x0, y + t), (x1, y + rise + t), (x1, y + rise)])
order = ['.notdef', 'flat', 'sharp']; g = {'.notdef': TTGlyphPen(None).glyph(), 'flat': glyph(flat), 'sharp': glyph(sharp)}
fb = FontBuilder(EM, isTTF=True); fb.setupGlyphOrder(order); fb.setupCharacterMap({0x266D: 'flat', 0x266F: 'sharp'}); fb.setupGlyf(g)
fb.setupHorizontalMetrics({'.notdef': (500, 0), 'flat': (408, 46), 'sharp': (520, 45)}); fb.setupHorizontalHeader(ascent=1070, descent=-375); fb.setupNameTable(dict(familyName='Riff Accidentals', styleName='Regular')); fb.setupOS2(sTypoAscender=1070, sTypoDescender=-375, usWinAscent=1070, usWinDescent=375); fb.setupPost()
fb.font.flavor = 'woff2'; fb.save(sys.argv[1]); print('saved', sys.argv[1])
