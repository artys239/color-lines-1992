"""Generate glossy Color Lines game icons for Android mipmap folders and PWA."""
import math
import os
from PIL import Image, ImageDraw


def draw_ball(img, cx, cy, r, base, light, dark):
    px = img.load()
    w, h = img.size
    x0 = max(0, int(cx - r - 2))
    x1 = min(w - 1, int(cx + r + 2))
    y0 = max(0, int(cy - r - 2))
    y1 = min(h - 1, int(cy + r + 2))
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            dx = (x - cx) / r
            dy = (y - cy) / r
            d = math.hypot(dx, dy)
            if d > 1.0:
                continue
            # Specular highlight offset to top-left
            lx = dx + 0.34
            ly = dy + 0.36
            ld = math.hypot(lx, ly)
            if ld < 0.25:
                t = ld / 0.25
                col = tuple(int(255 * (1 - t) + light[i] * t) for i in range(3))
            elif d < 0.72:
                t = min(1.0, ld / 1.15)
                col = tuple(int(light[i] * (1 - t) + base[i] * t) for i in range(3))
            else:
                t = min(1.0, (d - 0.72) / 0.28)
                col = tuple(int(base[i] * (1 - t) + dark[i] * t) for i in range(3))
            # Soft anti-aliased edge
            alpha = 255 if d < 0.92 else int(255 * max(0.0, (1.0 - d) / 0.08))
            bg = px[x, y]
            a = alpha / 255.0
            out = tuple(int(col[i] * a + bg[i] * (1 - a)) for i in range(3)) + (max(bg[3], alpha),)
            px[x, y] = out


def render_icon(size, safe_pad=0.0):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    pad = int(size * safe_pad)
    inner = size - pad * 2
    r_bg = int(inner * 0.18)

    # Outer retro metallic frame
    d.rounded_rectangle([pad, pad, size - pad - 1, size - pad - 1], radius=r_bg, fill=(180, 180, 184, 255))
    b = max(2, int(inner * 0.04))
    d.rounded_rectangle([pad + b, pad + b, size - pad - b - 1, size - pad - b - 1], radius=max(2, r_bg - b), fill=(26, 28, 36, 255))

    # 3x3 beveled board cells
    grid_pad = pad + int(inner * 0.11)
    grid_size = size - grid_pad * 2
    cell = grid_size / 3.0
    for gy in range(3):
        for gx in range(3):
            x0 = int(grid_pad + gx * cell)
            y0 = int(grid_pad + gy * cell)
            x1 = int(grid_pad + (gx + 1) * cell) - 1
            y1 = int(grid_pad + (gy + 1) * cell) - 1
            d.rectangle([x0, y0, x1, y1], fill=(166, 166, 170, 255), outline=(64, 64, 70, 255))
            bv = max(1, int(cell * 0.09))
            d.line([(x0 + 1, y0 + 1), (x1 - 1, y0 + 1)], fill=(238, 238, 240, 255), width=bv)
            d.line([(x0 + 1, y0 + 1), (x0 + 1, y1 - 1)], fill=(238, 238, 240, 255), width=bv)
            d.line([(x0 + 1, y1 - 1), (x1 - 1, y1 - 1)], fill=(96, 96, 102, 255), width=bv)
            d.line([(x1 - 1, y0 + 1), (x1 - 1, y1 - 1)], fill=(96, 96, 102, 255), width=bv)

    # Classic diagonal & corner balls
    balls = [
        (0, 0, (220, 20, 20), (255, 150, 150), (96, 6, 6)),      # Red
        (1, 1, (242, 204, 18), (255, 255, 184), (118, 84, 0)),   # Yellow
        (2, 2, (22, 166, 22), (140, 255, 140), (8, 72, 8)),      # Green
        (2, 0, (20, 196, 240), (180, 244, 255), (6, 82, 118)),   # Cyan
        (0, 2, (217, 34, 217), (255, 168, 255), (94, 6, 94)),    # Magenta
    ]
    br = cell * 0.37
    for gx, gy, base, light, dark in balls:
        cx = grid_pad + (gx + 0.5) * cell
        cy = grid_pad + (gy + 0.5) * cell
        draw_ball(img, cx, cy, br, base, light, dark)

    # Little golden crown on top-center cell
    cx = grid_pad + 1.5 * cell
    cy = grid_pad + 0.58 * cell
    cw = cell * 0.42
    ch = cell * 0.32
    pts = [
        (cx - cw * 0.72, cy),
        (cx - cw * 0.85, cy - ch * 0.9),
        (cx - cw * 0.35, cy - ch * 0.42),
        (cx, cy - ch * 1.05),
        (cx + cw * 0.35, cy - ch * 0.42),
        (cx + cw * 0.85, cy - ch * 0.9),
        (cx + cw * 0.72, cy),
    ]
    d.polygon(pts, fill=(255, 216, 40, 255), outline=(124, 82, 0, 255))
    return img


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    # Render high-res master and downsample cleanly with LANCZOS
    master = render_icon(512, safe_pad=0.04)
    master_fg = render_icon(512, safe_pad=0.18)

    www_dir = os.path.join(root, "www")
    os.makedirs(www_dir, exist_ok=True)
    master.save(os.path.join(www_dir, "icon-512.png"))
    master.resize((192, 192), Image.Resampling.LANCZOS).save(os.path.join(www_dir, "icon-192.png"))

    densities = [
        ("mipmap-mdpi", 48, 108),
        ("mipmap-hdpi", 72, 162),
        ("mipmap-xhdpi", 96, 216),
        ("mipmap-xxhdpi", 144, 324),
        ("mipmap-xxxhdpi", 192, 432),
    ]
    base_out = os.path.join(root, "assets", "android-icons")
    for folder, launcher_px, fg_px in densities:
        out_dir = os.path.join(base_out, folder)
        os.makedirs(out_dir, exist_ok=True)
        icon = master.resize((launcher_px, launcher_px), Image.Resampling.LANCZOS)
        icon.save(os.path.join(out_dir, "ic_launcher.png"))
        icon.save(os.path.join(out_dir, "ic_launcher_round.png"))
        fg = master_fg.resize((fg_px, fg_px), Image.Resampling.LANCZOS)
        fg.save(os.path.join(out_dir, "ic_launcher_foreground.png"))

    print("Generated Android mipmap icons and PWA PNG icons successfully.")


if __name__ == "__main__":
    main()
