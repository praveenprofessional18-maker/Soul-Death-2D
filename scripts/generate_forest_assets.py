import math
import os
import random
import struct
import zlib


ROOT = os.path.join("public", "assets", "forest")
os.makedirs(ROOT, exist_ok=True)


class PixelImage:
    def __init__(self, width, height, color=(0, 0, 0, 0)):
        self.width = width
        self.height = height
        self.data = bytearray(color * (width * height))

    def pixel(self, x, y, color):
        if 0 <= x < self.width and 0 <= y < self.height:
            i = (y * self.width + x) * 4
            self.data[i:i + 4] = bytes(color)

    def rect(self, x, y, width, height, color):
        for py in range(max(0, y), min(self.height, y + height)):
            start = (py * self.width + max(0, x)) * 4
            end = (py * self.width + min(self.width, x + width)) * 4
            if end > start:
                self.data[start:end] = bytes(color) * ((end - start) // 4)

    def circle(self, cx, cy, radius, color, pixel=1):
        r2 = radius * radius
        for y in range(cy - radius, cy + radius + 1, pixel):
            for x in range(cx - radius, cx + radius + 1, pixel):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r2:
                    self.rect(x, y, pixel, pixel, color)

    def polygon(self, points, color):
        low = max(0, min(y for _, y in points))
        high = min(self.height - 1, max(y for _, y in points))
        for y in range(low, high + 1):
            cuts = []
            for i, (x1, y1) in enumerate(points):
                x2, y2 = points[(i + 1) % len(points)]
                if y1 == y2 or y < min(y1, y2) or y >= max(y1, y2):
                    continue
                cuts.append(int(x1 + (y - y1) * (x2 - x1) / (y2 - y1)))
            cuts.sort()
            for i in range(0, len(cuts) - 1, 2):
                self.rect(cuts[i], y, cuts[i + 1] - cuts[i] + 1, 1, color)

    def save(self, name):
        raw = bytearray()
        for y in range(self.height):
            raw.append(0)
            start = y * self.width * 4
            raw.extend(self.data[start:start + self.width * 4])

        def chunk(kind, payload):
            body = kind + payload
            return struct.pack(">I", len(payload)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)

        output = b"\x89PNG\r\n\x1a\n"
        output += chunk(b"IHDR", struct.pack(">IIBBBBB", self.width, self.height, 8, 6, 0, 0, 0))
        output += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        output += chunk(b"IEND", b"")
        with open(os.path.join(ROOT, name), "wb") as file:
            file.write(output)


def blend(a, b, amount):
    return tuple(round(a[i] + (b[i] - a[i]) * amount) for i in range(3)) + (255,)


def make_sky():
    image = PixelImage(1280, 720)
    stops = [
        (0, (25, 49, 88)),
        (190, (65, 81, 131)),
        (360, (142, 98, 137)),
        (520, (229, 128, 104)),
        (719, (255, 180, 103)),
    ]
    for y in range(image.height):
        start = next(i for i in range(len(stops) - 1) if stops[i][0] <= y <= stops[i + 1][0])
        ya, ca = stops[start]
        yb, cb = stops[start + 1]
        color = blend(ca, cb, (y - ya) / (yb - ya))
        band = (y // 12) % 4
        color = tuple(max(0, channel - band * 2) for channel in color[:3]) + (255,)
        image.rect(0, y, image.width, 1, color)

    image.circle(918, 236, 92, (242, 144, 91, 48), 8)
    image.circle(918, 236, 72, (255, 177, 105, 255), 4)
    image.circle(918, 236, 58, (255, 207, 135, 255), 4)
    image.rect(861, 228, 112, 8, (255, 194, 125, 255))
    for x, y, width in [(62, 154, 96), (250, 106, 114), (1090, 126, 84), (600, 188, 54)]:
        image.rect(x + 16, y, width - 32, 8, (85, 90, 133, 255))
        image.rect(x + 8, y + 8, width - 16, 8, (93, 92, 136, 255))
        image.rect(x, y + 16, width, 8, (105, 96, 139, 255))
        image.rect(x + 20, y + 24, width - 40, 8, (118, 101, 140, 255))
    for x in range(18, 1280, 47):
        image.rect(x, 312 + (x * 7 % 48), 3, 3, (255, 225, 169, 180))
    image.save("sunset-sky.png")


def make_mountains():
    image = PixelImage(1280, 384)
    for x in range(0, 1280, 8):
        ridge = 88 + int(22 * math.sin(x * math.tau / 640) + 17 * math.sin(x * math.tau / 320))
        image.rect(x, ridge, 8, 384 - ridge, (46, 74, 112, 255))
        for y in range(ridge + 16, 384, 32):
            if (x // 8 + y // 32) % 3:
                image.rect(x + 2, y, 4, 8, (58, 89, 124, 255))
    for x in range(0, 1280, 8):
        ridge = 158 + int(26 * math.sin(x * math.tau / 830 + 2) + 15 * math.sin(x * math.tau / 410))
        image.rect(x, ridge, 8, 384 - ridge, (34, 79, 91, 255))
        if x % 24 == 0:
            image.rect(x + 2, ridge + 8, 4, 38, (46, 103, 95, 255))
    image.save("distant-mountains.png")


def make_forest_layers():
    back = PixelImage(1280, 384)
    rng = random.Random(12)
    for x in range(-10, 1300, 46):
        trunk_width = rng.choice([8, 12, 16])
        top = rng.randint(55, 142)
        color = rng.choice([(25, 67, 69, 255), (27, 77, 78, 255), (33, 84, 82, 255)])
        back.rect(x + 14, top + 55, trunk_width, 330, (34, 62, 57, 255))
        back.rect(x + 10, top + 50, trunk_width + 8, 12, (50, 93, 78, 255))
        for row in range(7):
            width = max(16, 76 - row * 7 + rng.randint(-7, 7))
            back.rect(x + 38 - width // 2, top + row * 12, width, 18, color)
        back.rect(x + 20, top + 84, 4, 60, (63, 99, 78, 255))
        back.rect(x + 32, top + 126, 3, 42, (44, 80, 68, 255))
    for i in range(65):
        x = rng.randrange(1280)
        y = rng.randrange(175, 360)
        back.rect(x, y, rng.choice([2, 3, 4]), rng.choice([5, 8, 11]), rng.choice([(66, 111, 87, 255), (46, 99, 82, 255)]))
    back.save("forest-canopy-back.png")

    front = PixelImage(1280, 720)
    for x in range(0, 1280, 5):
        base = 642 + int(25 * math.sin(x * .045) + 12 * math.sin(x * .11))
        height = 720 - base
        front.rect(x, base, 5, height, (16, 45, 37, 255))
        if x % 15 == 0:
            front.rect(x - 6, base - 12, 16, 10, (30, 75, 52, 255))

    for anchor, drop in [(68, 338), (247, 188), (528, 390), (882, 262), (1136, 390), (1255, 310)]:
        sway = 0
        for y in range(0, drop, 8):
            sway = int(5 * math.sin(y * .025 + anchor))
            front.rect(anchor + sway, y, 4, 8, (37, 72, 53, 255))
            if y % 32 == 0:
                for side in (-1, 1):
                    lx = anchor + sway + side * 9
                    front.rect(lx, y + 5, 10, 4, (45, 93, 60, 255))
                    front.rect(lx + side * 5, y + 1, 7, 4, (65, 116, 67, 255))
        front.rect(anchor - 6, 0, 18, 10, (42, 78, 56, 255))
    for x in range(0, 1280, 32):
        front.rect(x + 3, 690 - (x * 13 % 25), 18, 8, (42, 89, 54, 255))
        front.rect(x + 10, 680 - (x * 11 % 19), 12, 7, (66, 116, 63, 255))
    front.save("forest-foreground.png")

    tree = PixelImage(192, 384)
    tree.polygon([(82, 384), (99, 384), (116, 112), (106, 52), (89, 39), (73, 83)], (67, 55, 42, 255))
    tree.polygon([(93, 384), (100, 384), (109, 113), (101, 57), (91, 46)], (116, 88, 52, 255))
    tree.polygon([(94, 164), (58, 119), (37, 97), (52, 91), (88, 128)], (76, 63, 45, 255))
    tree.polygon([(107, 184), (138, 132), (164, 101), (152, 94), (111, 139)], (73, 60, 42, 255))
    for cx, cy, radius, color in [
        (52, 74, 55, (27, 73, 52, 255)), (109, 55, 63, (37, 91, 58, 255)),
        (157, 89, 49, (30, 78, 53, 255)), (72, 116, 43, (47, 105, 62, 255)),
        (127, 120, 45, (49, 108, 63, 255)), (106, 36, 34, (58, 120, 66, 255)),
    ]:
        tree.circle(cx, cy, radius, color, 5)
    for x, y in [(40, 56), (67, 30), (111, 54), (142, 72), (83, 91), (123, 102), (48, 101)]:
        tree.rect(x, y, 13, 5, (102, 144, 73, 255))
    tree.save("jungle-tree.png")


def make_ground():
    image = PixelImage(256, 128, (49, 53, 42, 255))
    image.rect(0, 0, 256, 12, (78, 111, 61, 255))
    image.rect(0, 8, 256, 8, (112, 130, 67, 255))
    image.rect(0, 15, 256, 9, (74, 94, 54, 255))
    rng = random.Random(45)
    for _ in range(230):
        x, y = rng.randrange(256), rng.randrange(12, 128)
        color = rng.choice([(67, 70, 53, 255), (60, 62, 49, 255), (89, 82, 58, 255), (107, 101, 70, 255)])
        image.rect(x, y, rng.choice([2, 3, 4, 6]), rng.choice([2, 3, 5]), color)
    for x in range(4, 256, 23):
        image.rect(x, 20 + x % 17, 7, 3, (105, 130, 69, 255))
    image.save("forest-ground.png")

    platform = PixelImage(128, 48)
    platform.rect(5, 12, 118, 28, (60, 65, 55, 255))
    platform.rect(11, 6, 107, 12, (87, 103, 65, 255))
    platform.rect(2, 13, 124, 8, (115, 132, 75, 255))
    platform.rect(9, 22, 107, 4, (76, 80, 63, 255))
    platform.rect(18, 30, 19, 5, (81, 82, 65, 255))
    platform.rect(73, 28, 26, 4, (81, 82, 65, 255))
    for x in range(13, 120, 17):
        platform.rect(x, 7 + (x % 3), 4, 4, (145, 153, 85, 255))
    platform.save("moss-platform.png")

    waterfall = PixelImage(64, 128)
    waterfall.rect(8, 0, 48, 128, (31, 98, 128, 210))
    for x in range(12, 58, 8):
        waterfall.rect(x, (x * 7) % 20, 3, 128, (82, 169, 183, 210))
        waterfall.rect(x + 3, (x * 11) % 27, 2, 128, (142, 208, 203, 210))
    waterfall.rect(4, 0, 4, 128, (47, 134, 153, 180))
    waterfall.rect(56, 0, 5, 128, (21, 76, 110, 220))
    waterfall.save("waterfall.png")

    river = PixelImage(256, 32, (27, 75, 96, 220))
    rng = random.Random(22)
    for _ in range(60):
        x, y = rng.randrange(256), rng.randrange(32)
        river.rect(x, y, rng.choice([4, 8, 12, 20]), 2, rng.choice([(79, 159, 174, 230), (120, 194, 196, 220), (48, 119, 147, 220)]))
    river.save("river-reflection.png")


def make_world_roads():
    city = PixelImage(256, 128, (22, 32, 34, 255))
    city.rect(0, 3, 256, 5, (54, 72, 70, 255))
    city.rect(0, 12, 256, 4, (39, 51, 49, 255))
    city.rect(0, 96, 256, 5, (56, 70, 67, 255))
    city.rect(0, 105, 256, 23, (16, 25, 27, 255))
    for x in range(5, 256, 38):
        city.rect(x, 58, 22, 3, (143, 132, 90, 255))
        city.rect(x + 4, 20, 2, 8, (43, 61, 58, 255))
        city.rect(x + 13, 36, 2, 7, (35, 54, 54, 255))
        city.rect(x + 6, 82, 4, 3, (94, 126, 112, 255))
    city.save("city-road.png")

    road = PixelImage(256, 128, (40, 47, 49, 255))
    road.rect(0, 0, 256, 10, (63, 76, 77, 255))
    road.rect(0, 15, 256, 5, (51, 61, 62, 255))
    road.rect(0, 103, 256, 6, (87, 94, 83, 255))
    road.rect(0, 114, 256, 14, (25, 32, 34, 255))
    for x in range(0, 256, 42):
        road.rect(x + 6, 57, 22, 4, (193, 169, 102, 255))
        road.rect(x + 17, 26, 3, 10, (72, 81, 77, 255))
        road.rect(x + 3, 84, 5, 3, (103, 128, 113, 255))
    road.save("chase-road.png")

    stone = PixelImage(256, 128, (41, 42, 43, 255))
    stone.rect(0, 0, 256, 13, (71, 72, 64, 255))
    stone.rect(0, 10, 256, 9, (109, 109, 85, 255))
    for y in range(21, 128, 24):
        offset = 0 if (y // 24) % 2 else 32
        for x in range(-32 + offset, 256, 64):
            stone.rect(x, y, 62, 2, (24, 28, 29, 255))
            stone.rect(x + 60, y, 2, 22, (24, 28, 29, 255))
            stone.rect(x + 10, y + 8, 7, 3, (84, 87, 72, 255))
            stone.rect(x + 31, y + 14, 11, 3, (61, 67, 59, 255))
    stone.save("ruins-ground.png")


def make_tileset():
    image = PixelImage(256, 256)
    palette = [
        ((74, 105, 60, 255), (115, 135, 68, 255)),
        ((70, 75, 63, 255), (122, 132, 79, 255)),
        ((80, 72, 59, 255), (133, 116, 80, 255)),
        ((31, 94, 118, 255), (111, 194, 192, 255)),
    ]
    for index, (base, detail) in enumerate(palette):
        ox, oy = (index % 4) * 64, 0
        image.rect(ox, oy, 64, 64, base)
        rng = random.Random(index + 2)
        for _ in range(24):
            x, y = ox + rng.randrange(64), oy + rng.randrange(64)
            image.rect(x, y, rng.choice([2, 4, 6]), rng.choice([2, 4]), detail)
    image.save("forest-tileset.png")


def make_firefly():
    image = PixelImage(12, 12)
    image.rect(4, 1, 4, 2, (255, 236, 153, 80))
    image.rect(2, 3, 8, 6, (255, 233, 137, 130))
    image.rect(4, 4, 4, 4, (255, 249, 198, 255))
    image.save("firefly.png")


def make_hero_sheet(name, colors):
    cloth, dark, skin, accent, glow = colors
    states = ["idle0", "idle1"] + [f"walk{i}" for i in range(4)] + [f"run{i}" for i in range(4)]
    states += ["jump", "fall", "attack0", "attack1", "block", "dodge", "hit", "transform", "death"]
    states += ["awakened0", "awakened1", "ultimate0", "ultimate1"]
    states += ["windup0", "windup1", "recover0", "recover1", "land0", "land1"]
    sheet = PixelImage(len(states) * 32, 64)
    for frame, state in enumerate(states):
        ox = frame * 32
        bob = 1 if state in ("idle1", "walk1", "walk3", "run1", "run3") else 0
        lean = state in ("dodge", "run0", "run2")
        crouch = state == "death"
        head_y = 9 + (8 if crouch else 0) + bob
        torso_y = 27 + (7 if crouch else 0) + bob
        sheet.rect(ox + 5, 54, 22, 5, (16, 24, 28, 150))
        if state == "transform":
            sheet.rect(ox + 3, 7, 26, 46, (*glow[:3], 65))
            sheet.rect(ox + 7, 4, 18, 5, (*glow[:3], 125))
        if state == "dodge":
            sheet.rect(ox + 7, 32, 18, 12, dark)
            sheet.rect(ox + 12, 25, 14, 11, cloth)
            sheet.rect(ox + 21, 22, 9, 10, skin)
            sheet.rect(ox + 22, 20, 9, 5, dark)
            sheet.rect(ox + 4, 43, 16, 5, accent)
        else:
            sheet.rect(ox + 11, torso_y, 13, 21 if not crouch else 14, cloth)
            sheet.rect(ox + 8, torso_y + 3, 5, 15, accent)
            sheet.rect(ox + 13, torso_y + 2, 9, 3, (*glow[:3], 255))
            sheet.rect(ox + 11, head_y, 14, 14, skin)
            sheet.rect(ox + 8, head_y - 4, 18, 7, dark)
            sheet.rect(ox + 7, head_y, 5, 10, dark)
            sheet.rect(ox + 15, head_y + 7, 2, 2, (236, 222, 186, 255))
            sheet.rect(ox + 18, head_y + 12, 6, 2, dark)
            arm_x = 22 if state in ("attack0", "attack1", "recover0", "recover1") else 7
            sheet.rect(ox + arm_x, torso_y + 4, 5, 13, skin)
            if state == "block":
                sheet.rect(ox + 23, torso_y - 4, 5, 18, accent)
                sheet.rect(ox + 25, torso_y - 10, 2, 11, (*glow[:3], 255))
            elif state.startswith("attack"):
                sheet.rect(ox + 22, torso_y + 6, 8, 4, accent)
                sheet.rect(ox + 27, torso_y - 3, 3, 18, (*glow[:3], 255))
                sheet.rect(ox + 26, torso_y - 5, 5, 3, (222, 228, 205, 255))
            else:
                sheet.rect(ox + 24, torso_y + 6, 3, 13, accent)
                sheet.rect(ox + 26, torso_y + 4, 2, 10, (*glow[:3], 255))
            if state.startswith("windup"):
                sheet.rect(ox + 5, torso_y + 8, 8, 4, skin)
                sheet.rect(ox + 5, torso_y + 11, 3, 7, accent)
            if state.startswith("recover"):
                sheet.rect(ox + 24, torso_y + 13, 9, 3, accent)
            if state.startswith("land"):
                sheet.rect(ox + 8, torso_y + 21, 17, 7, dark)

            if state in ("jump", "fall"):
                sheet.rect(ox + 9, torso_y + 18, 8, 11, dark)
                sheet.rect(ox + 18, torso_y + 18, 8, 8, dark)
                sheet.rect(ox + 7, torso_y + 25, 8, 4, accent)
            else:
                phase = (frame % 2) * 3
                left_leg = phase if state.startswith(("walk", "run")) else 0
                right_leg = -phase if state.startswith(("walk", "run")) else 0
                sheet.rect(ox + 11 + left_leg, torso_y + 18, 6, 13 - left_leg // 2, dark)
                sheet.rect(ox + 20 + right_leg, torso_y + 18, 6, 13 + right_leg // 2, dark)
                sheet.rect(ox + 9 + left_leg, torso_y + 29 - left_leg // 2, 8, 4, accent)
                sheet.rect(ox + 19 + right_leg, torso_y + 29 + right_leg // 2, 8, 4, accent)
        if state == "hit":
            sheet.rect(ox + 6, 13, 3, 3, (255, 219, 180, 255))
            sheet.rect(ox + 25, 30, 3, 3, (245, 180, 174, 255))
        if state == "death":
            sheet.rect(ox + 5, 49, 23, 4, dark)
            sheet.rect(ox + 3, 52, 27, 3, accent)
        if state.startswith(("awakened", "ultimate")):
            shift = state.startswith("ultimate")
            form = (255, 166, 69, 255) if name.startswith("blade") else (148, 88, 244, 255)
            form_light = (255, 239, 167, 255) if name.startswith("blade") else (213, 176, 255, 255)
            sheet.rect(ox + 7, 25, 4, 19, form)
            sheet.rect(ox + 24, 26, 5, 17, form)
            sheet.rect(ox + 12, 24, 11, 5, form_light)
            sheet.rect(ox + 8, 8, 4, 8, form)
            sheet.rect(ox + 25, 8, 4, 8, form)
            sheet.rect(ox + 13, 17, 2, 2, form_light)
            if shift:
                sheet.rect(ox + 4, 30, 3, 13, form_light)
                sheet.rect(ox + 26, 45, 4, 7, form_light)

    sheet.save(name)


def make_combat_sheet(name, style):
    sheet = PixelImage(1024, 7 * 64)
    rng = random.Random(112 if style == "fire" else 224)
    if style == "fire":
        palette = [(255, 247, 171, 255), (255, 213, 87, 255), (255, 151, 42, 255), (225, 75, 28, 255)]
    else:
        palette = [(231, 207, 255, 255), (187, 124, 255, 255), (115, 64, 210, 255), (46, 37, 113, 255)]

    def dot(cx, cy, radius, color, cell=3):
        radius2 = radius * radius
        for y in range(max(0, cy - radius), min(64, cy + radius + 1), cell):
            for x in range(max(0, cx - radius), min(64, cx + radius + 1), cell):
                if (x - cx) ** 2 + (y - cy) ** 2 <= radius2:
                    sheet.rect(x, y, cell, cell, color)

    for row in range(7):
        for frame in range(16):
            ox, oy = frame * 64, row * 64
            progress = frame / 15
            pulse = int(3 * math.sin(frame * .9))
            if row in (0, 2, 3, 6):
                center_x = 10 + int(progress * 44)
                center_y = 33 if row != 3 else 50
                dot(ox + center_x, oy + center_y, max(4, int(8 + progress * 15) + pulse), palette[3])
                dot(ox + center_x, oy + center_y, max(3, int(5 + progress * 10)), palette[2])
                dot(ox + center_x - 1, oy + center_y - 2, max(2, int(3 + progress * 6)), palette[1])
                dot(ox + center_x - 2, oy + center_y - 3, max(1, int(2 + progress * 3)), palette[0])
                for bit in range(8):
                    bx = ox + center_x + rng.randint(-24, 24)
                    by = oy + center_y + rng.randint(-22, 22)
                    length = rng.randint(2, 7)
                    sheet.rect(bx, by, 2, length, palette[rng.randrange(4)])
                if row == 0:
                    sheet.polygon([(ox + 34, oy + 14), (ox + 50, oy + 18), (ox + 58, oy + 29),
                                   (ox + 52, oy + 42), (ox + 36, oy + 45), (ox + 31, oy + 35)], palette[2])
                    sheet.rect(ox + 38, oy + 23, 13, 12, palette[1])
                    sheet.rect(ox + 43, oy + 26, 7, 7, palette[0])
                if row == 3:
                    for tongue in range(3):
                        x = center_x - 12 + tongue * 11
                        sway = int(math.sin(frame + tongue) * 5)
                        sheet.polygon([(ox + x, oy + 60), (ox + x + 3, oy + 43 - sway),
                                       (ox + x + 5, oy + 35 - sway), (ox + x + 8, oy + 48),
                                       (ox + x + 11, oy + 60)], palette[tongue % 3 + 1])
            elif row in (1, 5):
                reach = 8 + int(progress * 45)
                for link in range(0, reach, 6):
                    curve_y = int(32 + 11 * math.sin(link * .12 + frame * .3))
                    col = palette[link // 6 % 3]
                    sheet.rect(ox + 6 + link, oy + curve_y, 5, 3, col)
                    sheet.rect(ox + 8 + link, oy + curve_y - 2, 2, 7, palette[1])
                if frame > 7:
                    dot(ox + 8 + reach, oy + 32, 7 + pulse, palette[1])
                    dot(ox + 8 + reach, oy + 32, 3, palette[0])
                for spark in range(4):
                    sx = ox + rng.randint(4, 60)
                    sy = oy + rng.randint(15, 50)
                    sheet.rect(sx, sy, 2, 5, palette[spark % 3])
            elif row == 4:
                radius = 4 + int(progress * 27)
                for angle in range(0, 360, 20):
                    radians = math.radians(angle + frame * 11)
                    px = 32 + int(math.cos(radians) * radius)
                    py = 32 + int(math.sin(radians) * radius * .68)
                    sheet.rect(ox + px, oy + py, 5, 3, palette[angle // 20 % 3])
                sheet.rect(30 + ox, 9 + oy, 4, 45, palette[3])
                sheet.rect(17 + ox, 29 + oy, 30, 4, palette[2])
    sheet.save(name)


make_sky()
make_mountains()
make_forest_layers()
make_ground()
make_world_roads()
make_tileset()
make_firefly()
make_hero_sheet("blade-spritesheet.png", ((45, 104, 119, 255), (24, 46, 55, 255), (193, 157, 125, 255), (181, 136, 80, 255), (125, 224, 222, 255)))
make_hero_sheet("phantom-spritesheet.png", ((89, 62, 128, 255), (34, 29, 52, 255), (210, 183, 183, 255), (137, 95, 183, 255), (202, 151, 240, 255)))
make_combat_sheet("inferno-effects.png", "fire")
make_combat_sheet("shadow-effects.png", "shadow")
