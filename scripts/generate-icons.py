"""Rasterize Nook's existing geometric brand mark; no third-party packages required."""
from pathlib import Path
import struct
import zlib

OUT = Path(__file__).resolve().parents[1] / 'public'
GREEN = (46, 100, 79)

def inside_round_rect(x, y, left, top, right, bottom, radius):
    cx = min(max(x, left + radius), right - radius)
    cy = min(max(y, top + radius), bottom - radius)
    return (x - cx)**2 + (y - cy)**2 <= radius**2

def render(size, square=False):
    samples = 4
    rows = []
    for py in range(size):
        row = bytearray([0])
        for px in range(size):
            sums = [0, 0, 0, 0]
            for sy in range(samples):
                for sx in range(samples):
                    x = (px + (sx + .5) / samples) * 64 / size
                    y = (py + (sy + .5) / samples) * 64 / size
                    if not square and not inside_round_rect(x, y, 0, 0, 64, 64, 16):
                        continue
                    outer = inside_round_rect(x, y, 15.5, 15.5, 48.5, 48.5, 4.5)
                    inner = inside_round_rect(x, y, 18.5, 18.5, 45.5, 45.5, 1.5)
                    seams = (abs(x-32) <= 1.5 and 18 <= y <= 46) or (abs(y-32) <= 1.5 and 18 <= x <= 46)
                    color = (255, 255, 255) if (outer and not inner) or seams else GREEN
                    for i, c in enumerate(color):
                        sums[i] += c
                    sums[3] += 255
            count = samples * samples
            alpha = round(sums[3] / count)
            # Unpremultiplied colors preserve clean transparent outer edges.
            row.extend([round(c * 255 / sums[3]) if sums[3] else 0 for c in sums[:3]] + [alpha])
        rows.append(row)
    def chunk(name, data):
        return struct.pack('>I', len(data)) + name + data + struct.pack('>I', zlib.crc32(name + data) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(b''.join(rows), 9)) + chunk(b'IEND', b'')

OUT.mkdir(exist_ok=True)
for name, size, square in [
    ('apple-touch-icon.png', 180, True),
    ('icon-192.png', 192, False),
    ('icon-512.png', 512, False),
    ('icon-maskable-512.png', 512, True),
]:
    (OUT / name).write_bytes(render(size, square))
images = [(size, render(size)) for size in (16, 32, 48)]
header = struct.pack('<HHH', 0, 1, len(images))
offset = 6 + 16 * len(images)
entries = []
for size, data in images:
    entries.append(struct.pack('<BBBBHHII', size, size, 0, 0, 1, 32, len(data), offset))
    offset += len(data)
(OUT / 'favicon.ico').write_bytes(header + b''.join(entries) + b''.join(data for _, data in images))
print('Generated Nook favicon, Apple touch icon and manifest icons.')
