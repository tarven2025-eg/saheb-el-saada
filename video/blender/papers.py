# Paper textures for the chaos shot: attendance sheets, receipts, payroll notes (no real data).
from PIL import Image, ImageDraw, ImageFont
import random
random.seed(7)
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf', 22)
for k in range(6):
    w, h = 600, 800
    base = random.choice([(246, 242, 230), (240, 236, 222), (250, 248, 240)])
    im = Image.new('RGB', (w, h), base); d = ImageDraw.Draw(im)
    ink = random.choice([(40, 50, 120), (30, 30, 30), (120, 30, 30)])
    if k % 3 == 0:   # grid sheet with numbers (attendance)
        for y in range(80, 760, 36): d.line([(30, y), (570, y)], fill=(170, 170, 170), width=2)
        for x in (30, 150, 300, 420, 570): d.line([(x, 80), (x, 760)], fill=(170, 170, 170), width=2)
        for y in range(88, 740, 36):
            for x in (40, 160, 310, 430):
                if random.random() < .8: d.text((x + random.randint(-4, 4), y + random.randint(-3, 3)), f"{random.randint(7,11)}:{random.randint(0,59):02d}", font=F, fill=ink)
        for _ in range(4):
            x, y = random.randint(60, 500), random.randint(120, 700); d.line([(x, y), (x + 60, y + 10)], fill=(200, 40, 40), width=5)
    elif k % 3 == 1:  # receipt / order ticket
        for y in range(60, 760, 30):
            n = random.randint(4, 14); d.text((40, y), '#' * 0 + ''.join(random.choice('ABCDEFGHJKLMNPRSTUVWXYZ ') for _ in range(n)), font=F, fill=ink)
            d.text((440, y), f"{random.randint(20,480)}.00", font=F, fill=ink)
        d.line([(30, 50), (570, 50)], fill=ink, width=3)
    else:              # handwritten payroll note: scribbles
        for y in range(70, 760, 44):
            x = 40
            while x < 540:
                seg = random.randint(20, 70)
                pts = [(x + i * 4, y + random.randint(-6, 6)) for i in range(seg // 4)]
                d.line(pts, fill=ink, width=3); x += seg + random.randint(8, 22)
        d.ellipse([380, 600, 560, 720], outline=(200, 40, 40), width=6)
    # coffee ring / crease
    if random.random() < .6:
        cx, cy = random.randint(100, 500), random.randint(100, 700); d.ellipse([cx - 70, cy - 70, cx + 70, cy + 70], outline=(190, 150, 100), width=6)
    d.line([(0, random.randint(200, 600)), (w, random.randint(200, 600))], fill=tuple(c - 18 for c in base), width=3)
    im.save(f'tex/paper{k}.png')
print('ok')
