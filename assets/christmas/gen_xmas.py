"""聖誕節主題的 SVG 素材產生器（christmas.js / christmas.css 使用）
usage: python3 gen_xmas.py            # 在本檔所在資料夾輸出全部 SVG
輸出：
  tree.svg        裝飾好的聖誕樹（標題旁、空狀態）
  pine-tall.svg   背景右下的高雪松（掛燈、積雪）
  pine-small.svg  背景左下的矮雪松
  holly.svg       卡片角落的冬青（以左上角為錨點，CSS 翻轉用於其他角落）
  lights.svg      卡片下緣垂掛的彩燈（圖內自帶閃爍動畫）
  snow-cap.svg    卡片上緣的積雪
"""
import math, os, random

HERE = os.path.dirname(os.path.abspath(__file__))


def save(name, svg):
    with open(os.path.join(HERE, name), "w") as f:
        f.write(svg)


def f1(v):
    return f"{v:.1f}"


# ---------------------------------------------------------------------------
# 雪松：一層層往下變寬的三角形，下緣鋸齒（下垂的枝尖），每層下緣積雪，斜掛一串燈
# ---------------------------------------------------------------------------
LIGHT_COLORS = ["#ff4d4d", "#ffd54a", "#4dd2ff", "#7dff8a", "#ff8ad8"]


def pine(seed, tiers, width, height):
    rng = random.Random(seed)
    cx = width / 2
    trunk_h = height * 0.07
    top = height * 0.12            # 留給頂端星星
    body_h = height - top - trunk_h
    out = []
    out.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}">')
    out.append('<defs><linearGradient id="g" x1="0" x2="1">'
               '<stop offset="0" stop-color="#0d3b2a"/><stop offset="0.55" stop-color="#17573c"/>'
               '<stop offset="1" stop-color="#0b2f22"/></linearGradient>'
               '<radialGradient id="glow"><stop offset="0" stop-color="#fff" stop-opacity="0.9"/>'
               '<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
               '<radialGradient id="sg"><stop offset="0" stop-color="#ffe9a0" stop-opacity="0.75"/><stop offset="1" stop-color="#ffd54a" stop-opacity="0"/></radialGradient>' '</defs>')
    # 樹幹
    out.append(f'<rect x="{f1(cx - width*0.05)}" y="{f1(height - trunk_h - 4)}" width="{f1(width*0.1)}" '
               f'height="{f1(trunk_h + 4)}" fill="#3b2416"/>')
    tier_shapes = []
    lights = []
    for i in range(tiers):
        p = i / (tiers - 1) if tiers > 1 else 1
        y_top = top + body_h * (i * 0.72 / tiers)
        y_bot = top + body_h * ((i + 1) / tiers)
        w = width * (0.18 + 0.32 * ((i + 1) / tiers))
        n = 6 + i * 2
        bottom = []
        for k in range(n + 1):
            x = cx + w - 2 * w * k / n
            y = y_bot - (0 if k % 2 == 0 else rng.uniform(8, 14) * (0.6 + p * 0.5))
            bottom.append((x, y))
        d = f"M{f1(cx)} {f1(y_top)}L" + "L".join(f"{f1(x)} {f1(y)}" for x, y in bottom) + "Z"
        tier_shapes.append(d)
        # 積雪：沿下緣鋸齒往上 3～7px 的一條白邊
        snow = "M" + "L".join(f"{f1(x)} {f1(y - rng.uniform(2, 5))}" for x, y in bottom)
        snow += "L" + "L".join(f"{f1(x)} {f1(y - rng.uniform(8, 12))}" for x, y in reversed(bottom)) + "Z"
        tier_shapes.append(("snow", snow))
        # 一串斜掛的燈：從左側稍高拉到右側稍低
        ya = y_top + (y_bot - y_top) * 0.55
        yb = y_bot - 12
        count = 3 + i
        for k in range(count):
            t = (k + 0.5) / count
            yy = ya + (yb - ya) * t + math.sin(t * math.pi) * 6
            half = w * (yy - y_top) / (y_bot - y_top) * 0.8
            xx = cx - half + 2 * half * t
            lights.append((xx, yy, LIGHT_COLORS[(i * 3 + k) % len(LIGHT_COLORS)]))
    for s in tier_shapes:
        if isinstance(s, tuple):
            out.append(f'<path d="{s[1]}" fill="#eef6ff" opacity="0.92"/>')
        else:
            out.append(f'<path d="{s}" fill="url(#g)"/>')
    for x, y, c in lights:
        out.append(f'<circle cx="{f1(x)}" cy="{f1(y)}" r="9" fill="{c}" opacity="0.35"/>')
        out.append(f'<circle cx="{f1(x)}" cy="{f1(y)}" r="3.4" fill="{c}"/>')
        out.append(f'<circle cx="{f1(x - 1)}" cy="{f1(y - 1)}" r="1.2" fill="#fff" opacity="0.8"/>')
    # 頂端星星
    out.append(star(cx, top * 0.6, top * 0.34, "#ffd54a", glow=True))
    out.append("</svg>")
    return "".join(out)


def star(cx, cy, r, color, glow=False):
    pts = []
    for k in range(10):
        a = -math.pi / 2 + k * math.pi / 5
        rr = r if k % 2 == 0 else r * 0.45
        pts.append(f"{f1(cx + math.cos(a) * rr)} {f1(cy + math.sin(a) * rr)}")
    s = ""
    if glow:
        s += f'<circle cx="{f1(cx)}" cy="{f1(cy)}" r="{f1(r * 1.7)}" fill="url(#sg)"/>'
    return s + f'<path d="M{"L".join(pts)}Z" fill="{color}"/>'


# ---------------------------------------------------------------------------
# 裝飾好的聖誕樹（亮色、圖示用）
# ---------------------------------------------------------------------------
def tree():
    W, H = 100, 120
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">',
         '<defs><linearGradient id="t" x1="0" x2="1"><stop offset="0" stop-color="#1f8a4c"/>'
         '<stop offset="0.5" stop-color="#2fb463"/><stop offset="1" stop-color="#17703c"/></linearGradient>'
         '<radialGradient id="sg"><stop offset="0" stop-color="#ffe9a0" stop-opacity="0.75"/><stop offset="1" stop-color="#ffd54a" stop-opacity="0"/></radialGradient>' '</defs>',
         '<rect x="44" y="100" width="12" height="14" rx="2" fill="#7a4a2a"/>']
    tiers = [(14, 46, 24), (32, 74, 34), (52, 104, 44)]   # (頂, 底, 半寬)
    for y0, y1, w in tiers:
        n = 6
        pts = []
        for k in range(n + 1):
            x = 50 + w - 2 * w * k / n
            y = y1 - (0 if k % 2 == 0 else 5)
            pts.append(f"{f1(x)} {f1(y)}")
        o.append(f'<path d="M50 {y0}L{"L".join(pts)}Z" fill="url(#t)"/>')
    # 金色彩帶
    o.append('<path d="M33 40 Q50 48 66 36 M26 66 Q52 76 76 60 M16 94 Q52 106 86 88" '
             'fill="none" stroke="#ffd54a" stroke-width="2.4" stroke-linecap="round" opacity="0.9"/>')
    balls = [(42, 33, "#ff4d4d"), (58, 44, "#4dd2ff"), (36, 58, "#ffd54a"), (62, 64, "#ff4d4d"),
             (48, 68, "#ff8ad8"), (28, 86, "#4dd2ff"), (52, 92, "#ff4d4d"), (72, 84, "#ffd54a"), (40, 98, "#7dff8a")]
    for x, y, c in balls:
        o.append(f'<circle cx="{x}" cy="{y}" r="3.8" fill="{c}"/>'
                 f'<circle cx="{x - 1.2}" cy="{y - 1.2}" r="1.2" fill="#fff" opacity="0.75"/>')
    o.append(star(50, 13, 9, "#ffd54a", glow=True))
    o.append("</svg>")
    return "".join(o)


# ---------------------------------------------------------------------------
# 冬青：三片帶刺葉子從角落附近的中心往外伸，中心三顆紅果
# ---------------------------------------------------------------------------
def holly_leaf(cx, cy, angle, length, width, spikes=4):
    a = math.radians(angle)
    ca, sa = math.cos(a), math.sin(a)

    def tr(x, y):
        return (cx + x * ca - y * sa, cy + x * sa + y * ca)

    def w(t):
        return width * math.sin(math.pi * t) ** 0.75

    d = []
    x0, y0 = tr(0, 0)
    d.append(f"M{f1(x0)} {f1(y0)}")
    for side in (1, -1):
        ts = [i / (spikes + 1) for i in range(1, spikes + 1)] + [1.0]
        if side == -1:
            ts = list(reversed([i / (spikes + 1) for i in range(1, spikes + 1)])) + [0.0]
        prev = 0.0 if side == 1 else 1.0
        for t in ts:
            mid = (prev + t) / 2
            ctrl = tr(mid * length, side * w(mid) * 0.55)
            yv = 0 if t in (0.0, 1.0) else side * w(t) * 1.05
            end = tr(t * length, yv)
            d.append(f"Q{f1(ctrl[0])} {f1(ctrl[1])} {f1(end[0])} {f1(end[1])}")
            prev = t
    d.append("Z")
    mx0, my0 = tr(2, 0)
    mx1, my1 = tr(length * 0.92, 0)
    return (f'<path d="{"".join(d)}" fill="#1e7a3e" stroke="#0f4d26" stroke-width="1.2" stroke-linejoin="round"/>'
            f'<path d="M{f1(mx0)} {f1(my0)}L{f1(mx1)} {f1(my1)}" stroke="#7fe0a0" stroke-width="1.1" opacity="0.6"/>')


def holly():
    S = 120
    c = 30
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}">']
    o.append(holly_leaf(c, c, 2, 78, 15))
    o.append(holly_leaf(c, c, 88, 78, 15))
    o.append(holly_leaf(c, c, 45, 60, 13))
    for x, y in [(c - 3, c + 4), (c + 6, c - 2), (c + 6, c + 8)]:
        o.append(f'<circle cx="{x}" cy="{y}" r="6.5" fill="#d61f2c" stroke="#7f0d16" stroke-width="1"/>'
                 f'<circle cx="{x - 2}" cy="{y - 2}" r="1.8" fill="#fff" opacity="0.7"/>')
    o.append("</svg>")
    return "".join(o)


# ---------------------------------------------------------------------------
# 彩燈：一條電線在掛鉤之間下垂，燈泡往下掛；同色一組一起閃，組與組錯開
# 錨點：圖的上緣＝卡片下緣。兩端都在掛鉤上（y=3），CSS 用 repeat-x 橫向重複可無縫接起來
# ---------------------------------------------------------------------------
def lights():
    W, H = 600, 48
    hooks = 5
    seg = W / hooks
    sag = 12
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">',
         '<style>'
         '.b{animation:blink 2.4s ease-in-out infinite}'
         '.c1{animation-delay:-0.6s}.c2{animation-delay:-1.2s}.c3{animation-delay:-1.8s}.c4{animation-delay:-0.3s}'
         '@keyframes blink{0%,100%{opacity:1}50%{opacity:0.35}}'
         '</style>']
    wire = [f"M0 3"]
    for h in range(hooks):
        x0, x1 = h * seg, (h + 1) * seg
        wire.append(f"Q{f1((x0 + x1) / 2)} {f1(3 + sag * 2)} {f1(x1)} 3")
    o.append(f'<path d="{"".join(wire)}" fill="none" stroke="#1b3a26" stroke-width="2.2"/>')
    per = 3
    k = 0
    for h in range(hooks):
        for j in range(per):
            t = (j + 0.5) / per
            x = h * seg + seg * t
            y = 3 + sag * 2 * 2 * t * (1 - t)      # 二次貝茲曲線上的高度
            ci = k % len(LIGHT_COLORS)
            col = LIGHT_COLORS[ci]
            tilt = (t - 0.5) * -30
            o.append(f'<g transform="translate({f1(x)} {f1(y)}) rotate({f1(tilt)})">'
                     f'<g class="b c{ci}"><circle cx="0" cy="15" r="15" fill="{col}" opacity="0.3"/>'
                     f'<ellipse cx="0" cy="14" rx="6" ry="9" fill="{col}"/>'
                     f'<ellipse cx="-2" cy="11" rx="1.6" ry="3" fill="#fff" opacity="0.7"/></g>'
                     f'<rect x="-3.4" y="0" width="6.8" height="6" rx="1.2" fill="#2c4a33"/></g>')
            k += 1
    o.append("</svg>")
    return "".join(o)


# ---------------------------------------------------------------------------
# 積雪：底線（y=BASE）對齊卡片上緣，上面是隆起的雪堆、下面垂一點雪簷與小冰柱
# ---------------------------------------------------------------------------
def snow_cap(seed=7):
    rng = random.Random(seed)
    W, H, BASE = 400, 44, 26
    # preserveAspectRatio="none"：CSS 固定高度、寬度隨卡片拉長，雪丘橫向拉寬看不出來
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="none">',
         '<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1">'
         '<stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d6e6ff"/></linearGradient></defs>']
    # 上緣：兩端收薄，中間幾個高低不一的雪丘
    n = 7
    d = [f"M0 {BASE}"]
    for i in range(n):
        x0 = W * i / n
        x1 = W * (i + 1) / n
        edge = min(i + 1, n - i) / (n / 2)        # 兩端矮、中間高
        hgt = rng.uniform(9, 17) * min(1, edge * 1.3)
        d.append(f"Q{f1((x0 + x1) / 2)} {f1(BASE - hgt * 1.6)} {f1(x1)} {f1(BASE - (0 if i == n - 1 else hgt * 0.45))}")
    # 下緣：雪簷略往下垂，偶爾一根冰柱
    m = 16
    for i in range(m):
        x0 = W * (m - i) / m
        x1 = W * (m - i - 1) / m
        drop = 0 if i in (0, m - 1) else rng.uniform(2, 6)
        d.append(f"Q{f1((x0 + x1) / 2)} {f1(BASE + drop + 3)} {f1(x1)} {f1(BASE + (0 if i == m - 1 else drop * 0.5))}")
    d.append("Z")
    o.append(f'<path d="{"".join(d)}" fill="url(#s)"/>')
    for x in [rng.uniform(60, 120), rng.uniform(170, 230), rng.uniform(280, 340)]:
        ln = rng.uniform(7, 13)
        o.append(f'<path d="M{f1(x - 3)} {BASE + 2}L{f1(x)} {f1(BASE + 2 + ln)}L{f1(x + 3)} {BASE + 2}Z" '
                 f'fill="#e3f0ff" opacity="0.9"/>')
    # 幾點閃光
    for _ in range(5):
        x = rng.uniform(40, W - 40)
        o.append(f'<circle cx="{f1(x)}" cy="{f1(BASE - rng.uniform(2, 7))}" r="1.3" fill="#fff"/>')
    o.append("</svg>")
    return "".join(o)


if __name__ == "__main__":
    save("tree.svg", tree())
    save("pine-tall.svg", pine(11, 6, 260, 520))
    save("pine-small.svg", pine(5, 4, 200, 300))
    save("holly.svg", holly())
    save("lights.svg", lights())
    save("snow-cap.svg", snow_cap())
    print("done")
