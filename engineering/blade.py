"""Rebuild and check the nominal cold shutter layout in mm with CadQuery 2.8.0."""
import math
from pathlib import Path
import re
from itertools import combinations
import cadquery as cq

OUT = Path(__file__).resolve().parents[1] / 'docs' / 'cad'
OUT.mkdir(exist_ok=True)
P = (0, 0, -100)
U = (0, 1, -100)


def cyl(x, z, y, r, h):
    return cq.Solid.makeCylinder(r, h, (x, y, z), (0, 1, 0))


def assembly(a, probe=180):
    # Rigid rotation about +Y by -a. Adjacent faces touch without overlap.
    bar = cq.Solid.makeBox(math.hypot(110, 100), 4, 20, (0, 246.5, -110))
    bar = bar.rotate(P, U, -math.degrees(math.atan2(100, 110)) - a)
    return {
        'shield': cyl(110, 0, 243.5, 82, 3).rotate(P, U, -a),
        'arm': bar,
        'shaft': cyl(0, -100, 250.5, 12, 79.5),
        'probe': cyl(0, probe, 226, 22, 104),
        'target': cyl(110, 0, 280, 50, 8),
        'wafer': cyl(0, 0, -.775, 150, .775),
        'wall': cyl(0, 0, -35, 310, 360).cut(cyl(0, 0, -36, 300, 362)),
    }


def save(label, angle):
    parts = assembly(angle)
    for a, b in combinations(parts.values(), 2):
        assert a.intersect(b).Volume() < 1e-5
    for solid in parts.values():
        assert solid.isValid() and len(solid.Solids()) == 1
    path = OUT / ('BLADE-' + label + '.step')
    assy = cq.Assembly(name='Shutter_' + label)
    for k, s in parts.items():
        assy.add(s, name=k)
    assy.export(str(path))
    # Use a fixed export header in the reproducible example.
    txt = re.sub(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d", "2000-01-01T00:00:00", path.read_text('ascii'))
    path.write_text(txt, encoding='ascii', newline='\n')
    check = cq.importers.importStep(str(path)).solids().vals()
    assert len(check) == len(parts) and all(s.isValid() for s in check)
    assert abs(sum(s.Volume() for s in check) - sum(s.Volume() for s in parts.values())) < 1e-3
    print(label, len(check), 'valid solids, no pairwise penetration')


if __name__ == '__main__':
    save('closed', 0)
    save('open', 95)
    mid = math.degrees(math.atan2(110, 100))
    good = assembly(mid)
    sep = good['shield'].distance(good['probe'])
    assert abs(sep - (280-math.hypot(110, 100)-82-22)) < 1e-5
    bad = assembly(mid, 145)
    clash = bad['shield'].intersect(bad['probe']).Volume()
    assert clash > 0
    for a in [0, 95]:
        end = assembly(a, 145)
        assert end['shield'].distance(end['probe']) > 74
    print(f'critical {mid:.6f} deg | z180 gap {sep:.6f} mm | z145 overlap {clash:.4f} mm^3')
