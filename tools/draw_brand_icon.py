"""Integration icon: two air streams crossing a heat-exchanger plate.

Cold outdoor air (blue) warms on its way in; warm extract air (orange)
cools on its way out. Drawn from scratch; no manufacturer artwork.
"""
import math
import sys

import cairocffi as cairo

BLUE = (0.13, 0.62, 0.95)
ORANGE = (0.98, 0.45, 0.09)
W = 46          # stream width
GAP = 20        # gap around the upper stream at the crossing


def grad(p0, p1, c0, c1):
    g = cairo.LinearGradient(*p0, *p1)
    g.add_color_stop_rgb(0, *c0)
    g.add_color_stop_rgb(1, *c1)
    return g


def plate(ctx, dark):
    ctx.save()
    ctx.translate(256, 256)
    ctx.rotate(math.pi / 4)
    r, k = 122, 24
    ctx.new_sub_path()
    for cx, cy, a0 in ((r - k, -r + k, -math.pi / 2), (r - k, r - k, 0),
                       (-r + k, r - k, math.pi / 2), (-r + k, -r + k, math.pi)):
        ctx.arc(cx, cy, k, a0, a0 + math.pi / 2)
    ctx.close_path()
    ctx.set_source_rgb(*((0.20, 0.25, 0.33) if dark else (0.89, 0.92, 0.95)))
    ctx.fill_preserve()
    ctx.set_line_width(10)
    ctx.set_source_rgb(*((0.45, 0.52, 0.62) if dark else (0.58, 0.64, 0.72)))
    ctx.stroke()
    ctx.restore()


def stream(ctx, pts, c0, c1, width=W, head=True, source=None):
    ctx.set_line_width(width)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    end = pts[-1]
    if head:  # stop the line inside the arrowhead
        (x0, y0), (x1, y1) = pts[-2], pts[-1]
        a = math.atan2(y1 - y0, x1 - x0)
        end = (x1 - math.cos(a) * W * 0.6, y1 - math.sin(a) * W * 0.6)
    ctx.move_to(*pts[0])
    for p in pts[1:-1]:
        ctx.line_to(*p)
    ctx.line_to(*end)
    ctx.set_source(source or grad(pts[0], pts[-1], c0, c1))
    ctx.stroke()
    if head:
        L, H = W * 1.25, W * 0.95
        ctx.move_to(x1 + math.cos(a) * L * 0.5, y1 + math.sin(a) * L * 0.5)
        for sgn in (1, -1):
            b = a + sgn * math.pi / 2
            ctx.line_to(x1 - math.cos(a) * L * 0.5 + math.cos(b) * H,
                        y1 - math.sin(a) * L * 0.5 + math.sin(b) * H)
        ctx.close_path()
        ctx.set_source_rgb(*c1)
        ctx.fill()


def draw(size, dark, path):
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, size, size)
    ctx = cairo.Context(surf)
    ctx.scale(size / 512, size / 512)
    plate(ctx, dark)
    cold = [(40, 150), (150, 150), (362, 362), (446, 362)]   # outdoor -> supply
    warm = [(472, 150), (362, 150), (150, 362), (66, 362)]   # extract -> exhaust
    stream(ctx, warm, ORANGE, BLUE)
    # cut a gap in the warm stream where the cold stream passes over it,
    # filled with the plate colour so it reads as over/under
    ctx.save()
    ctx.move_to(220, 220); ctx.line_to(292, 292)
    ctx.set_line_width(W + 2 * GAP); ctx.set_line_cap(cairo.LINE_CAP_BUTT)
    ctx.set_source_rgb(*((0.20, 0.25, 0.33) if dark else (0.89, 0.92, 0.95)))
    ctx.stroke()
    ctx.restore()
    stream(ctx, cold, BLUE, ORANGE)
    surf.write_to_png(path)


if __name__ == "__main__":
    out = sys.argv[1]
    draw(256, False, f"{out}/icon.png")
    draw(512, False, f"{out}/icon@2x.png")
    draw(256, True, f"{out}/dark_icon.png")
    draw(512, True, f"{out}/dark_icon@2x.png")
