from PIL import Image, ImageDraw, ImageFont, ImageFilter

SLATE = (31, 58, 77, 255); TEAL = (46, 139, 122, 255); FOLD = (203, 226, 220, 255); WHITE = (255, 255, 255, 255)
AMBER = (232, 163, 61, 255)

def glyph(S, pad_frac=0.0):
    """Draw the DocDrop mark on an SxS transparent canvas (S is the supersampled size)."""
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    p = int(S * pad_frac)
    box = (p, p, S - p, S - p)
    W = box[2] - box[0]
    d.rounded_rectangle(box, radius=int(W * 0.23), fill=SLATE)
    # document with a folded corner
    x0, y0 = box[0] + W * 0.24, box[1] + W * 0.16
    x1, y1 = box[0] + W * 0.70, box[1] + W * 0.80
    f = W * 0.15
    r = W * 0.05
    doc = [(x0 + r, y0), (x1 - f, y0), (x1, y0 + f), (x1, y1 - r), (x1 - r, y1), (x0 + r, y1), (x0, y1 - r), (x0, y0 + r)]
    d.polygon(doc, fill=WHITE)
    d.pieslice((x0, y0, x0 + 2 * r, y0 + 2 * r), 180, 270, fill=WHITE)
    d.pieslice((x1 - 2 * r, y1 - 2 * r, x1, y1), 0, 90, fill=WHITE)
    d.pieslice((x0, y1 - 2 * r, x0 + 2 * r, y1), 90, 180, fill=WHITE)
    d.polygon([(x1 - f, y0), (x1 - f, y0 + f), (x1, y0 + f)], fill=FOLD)
    # text lines
    lh = W * 0.055
    for i, frac in enumerate([0.78, 0.78, 0.5]):
        ly = y0 + W * 0.26 + i * W * 0.11
        lx1 = x0 + W * 0.08 + (x1 - x0 - W * 0.16) * frac
        d.rounded_rectangle((x0 + W * 0.08, ly, lx1, ly + lh), radius=lh / 2, fill=TEAL)
    # drop badge: teal circle with a down arrow
    cx, cy, cr = box[0] + W * 0.72, box[1] + W * 0.72, W * 0.19
    d.ellipse((cx - cr - W * 0.03, cy - cr - W * 0.03, cx + cr + W * 0.03, cy + cr + W * 0.03), fill=SLATE)
    d.ellipse((cx - cr, cy - cr, cx + cr, cy + cr), fill=TEAL)
    sw = W * 0.045
    d.line((cx, cy - cr * 0.52, cx, cy + cr * 0.40), fill=WHITE, width=int(sw))
    d.line((cx - cr * 0.42, cy + cr * 0.02, cx, cy + cr * 0.44), fill=WHITE, width=int(sw))
    d.line((cx + cr * 0.42, cy + cr * 0.02, cx, cy + cr * 0.44), fill=WHITE, width=int(sw))
    for px, py in [(cx, cy - cr * 0.52), (cx - cr * 0.42, cy + cr * 0.02), (cx + cr * 0.42, cy + cr * 0.02), (cx, cy + cr * 0.44)]:
        d.ellipse((px - sw / 2, py - sw / 2, px + sw / 2, py + sw / 2), fill=WHITE)
    return im

def icon(size, pad_frac):
    S = size * 8
    return glyph(S, pad_frac).resize((size, size), Image.LANCZOS)

out = '/home/claude/docdrop/public/icons/'
for size in (16, 32, 48):
    icon(size, 0.0).save(f'{out}icon{size}.png')
icon(128, 16 / 128).save(f'{out}icon128.png')   # Chrome Web Store: 96x96 artwork + 16px padding

# Store graphics
store = '/home/claude/docdrop/store/'
import os; os.makedirs(store, exist_ok=True)
bold = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'
semi = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf'

def tile(w, h, title_px, tag_px, icon_px, tagline, chips=True):
    im = Image.new('RGBA', (w, h), SLATE)
    d = ImageDraw.Draw(im)
    # soft teal glow bottom-right
    glow = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((w * 0.55, h * 0.35, w * 1.35, h * 1.6), fill=(46, 139, 122, 90))
    im = Image.alpha_composite(im, glow.filter(ImageFilter.GaussianBlur(h * 0.18)))
    d = ImageDraw.Draw(im)
    g = icon(icon_px, 0.0)
    x = int(w * 0.07); y = (h - icon_px) // 2 - (int(h * 0.06) if chips else 0)
    im.alpha_composite(g, (x, y))
    tx = x + icon_px + int(icon_px * 0.28)
    ft = ImageFont.truetype(bold, title_px)
    fs = ImageFont.truetype(semi, tag_px)
    d.text((tx, y + icon_px * 0.02), 'DocDrop', font=ft, fill=WHITE)
    d.text((tx, y + icon_px * 0.02 + title_px * 1.18), tagline, font=fs, fill=(207, 227, 238, 255))
    if chips:
        fc = ImageFont.truetype(bold, int(tag_px * 0.72))
        cxp = tx; cyp = y + icon_px + int(h * 0.07)
        for label, col in [('PDF', (194, 69, 61, 255)), ('DOCX', (43, 95, 184, 255)), ('XLSX', (30, 122, 75, 255)), ('PPTX', (200, 100, 42, 255))]:
            tw = d.textlength(label, font=fc)
            padx, pady = tag_px * 0.45, tag_px * 0.22
            d.rounded_rectangle((cxp, cyp, cxp + tw + 2 * padx, cyp + tag_px * 0.72 + 2 * pady + 2), radius=tag_px * 0.25, fill=col)
            d.text((cxp + padx, cyp + pady - 1), label, font=fc, fill=WHITE)
            cxp += tw + 2 * padx + tag_px * 0.35
    return im.convert('RGB')

tile(440, 280, 44, 14, 80, 'Open and edit documents in Chrome').save(store + 'promo-small-440x280.png')
tile(1400, 560, 110, 38, 230, 'Open, edit and present documents right in Chrome.\nPrivate: your files never leave your computer.').save(store + 'promo-marquee-1400x560.png')

# Preview sheet of the icon sizes
prev = Image.new('RGB', (420, 160), (238, 241, 243))
x = 20
for size in (16, 32, 48, 128):
    im = Image.open(f'{out}icon{size}.png')
    prev.paste(im, (x, (160 - size) // 2), im)
    x += size + 40
prev.save('/home/claude/art/icons-preview.png')
print('ok')
