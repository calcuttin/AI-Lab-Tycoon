"""Street footprints in Blender units. X runs along the freeway."""
AVENUES = tuple(range(-165, 166, 30))
ROADS = {y: 14 if y == -31 else 7 for y in (-75, -53, -31, -15, 15, 45, 75, 105)}
HALF_AVENUE = 3.4
SIGN = (-60, -39.1, 5.9)
PIERS = tuple(x for x in range(-160, 161, 10))

def off_road(x, y, rx, ry, margin=.25):
    return (all(abs(x-a) >= HALF_AVENUE+rx+margin for a in AVENUES)
            and all(abs(y-b) >= w/2+ry+margin for b,w in ROADS.items()))

def sidewalk_sites():
    for center in range(-120, 151, 30):
        for dx in (-8, -2.6, 2.6, 8):
            x = center+dx
            yield 'palm', x, -9.15
            yield 'tree', x, -23.14
            if center != -60 or abs(dx) < 6:
                yield 'tree', x, -38.92

def segments():
    # Terminate painted lines before the pedestrian crossings.
    edges = [-190, *AVENUES, 190]
    for left, right in zip(edges, edges[1:]):
        yield left+5.65, right-5.65
