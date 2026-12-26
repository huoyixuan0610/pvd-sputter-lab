"""Independent verification of the rotating wafer lab. Python 3.10+, stdlib."""
import csv
import io
import json
import math
import random
from pathlib import Path

DOCS = Path(__file__).resolve().parents[1] / "docs"
DATA = DOCS / "data"
SEED = 771042


def plans():
    edge = 80 / math.sqrt(2)
    core = [(0.0, 0.0)] + [(a*edge, b*edge) for a in (-1, 1) for b in (-1, 1)]
    def ring(r):
        return [(r, 0), (-r, 0), (0, r), (0, -r)]
    grid = [(i*13.5, j*13.5) for i in range(-10, 11)
            for j in range(-10, 11) if i*i+j*j <= 100]
    return {"nine": core + ring(120), "nine135": core + ring(135), "dense": grid}


SITES = plans()


def reference(point, rate, seconds, rpm, phase=0):
    """Direct 3D distances and projection factors, independent of the JS reduction."""
    x, y = point
    angle = math.atan2(y, x) + phase
    radius = math.hypot(x, y)
    span = seconds * rpm / 60 * math.tau
    # Regular rotation repeats for every complete cycle. A non-integer case
    # instead traverses its entire exposure using a finer quadrature.
    if span and math.isclose(rpm*seconds/60, round(rpm*seconds/60), abs_tol=1e-12):
        span = math.tau
    n = 1 if span == 0 or not radius else math.ceil(2048 * max(1, abs(span/math.tau)))
    def incident(q):
        d = math.hypot(110-radius*math.cos(q), radius*math.sin(q), 280)
        return (280/d)**2 / d**2
    norm = (280/math.hypot(110, 280))**2 / (110**2 + 280**2)
    return rate*seconds * math.fsum(incident(angle+span*(i+.5)/n) for i in range(n))/(n*norm)


def measure(values):
    avg, low, high = math.fsum(values)/len(values), min(values), max(values)
    nu = 50*(high-low)/avg if avg > 0 else math.inf
    return avg, low, high, nu, int(84 <= avg <= 92 and low >= 78 and nu < 13.5)


def save(name, rows):
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=rows[0].keys(), lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    (DATA / ("film-"+name+".csv")).write_bytes(buf.getvalue().encode("ascii"))


def oracle():
    rows = []
    for rpm, rate, seconds, phase in [(12, 1.02, 100, 0), (0, 1.02, 100, 0),
                                       (12, .97, 100, 0), (7, .96, 7, .23),
                                       (-2.5, 1.09, 13.4, -.85)]:
        for mode in ("dense", "nine"):
            for x, y in SITES[mode]:
                rows.append(dict(rpm=rpm, rate=rate, seconds=seconds, phase=phase,
                                 mode=mode, x=x, y=y,
                                 thickness_nm=round(reference((x,y), rate, seconds, rpm, phase), 10)))
    save("oracle", rows)


def trial():
    rng = random.Random(SEED)
    all_points = list(dict.fromkeys(p for sites in SITES.values() for p in sites))
    # Keep all plans paired, including coincident sites. 0.2 nm white
    # noise per site and a single common 0.2% gain deviation per map.
    baseline = {p: reference(p, 1, 100, 12) for p in all_points}
    result = []
    for rate in (.97, 1, 1.005, 1.01, 1.02):
        truth = measure([baseline[p]*rate for p in SITES["dense"]])[-1]
        tally = dict.fromkeys(SITES, 0)
        for _ in range(1000):
            gain = rng.gauss(1,.002)
            reading = {p: gain*rate*baseline[p]+rng.gauss(0,.2) for p in all_points}
            for name, points in SITES.items():
                tally[name] += measure([reading[p] for p in points])[-1]
        result.append(dict(rate=rate, reference_pass=truth, trials=1000, **tally))
    save("audit", result)
    js = "window.filmAudit="+json.dumps(result,separators=(",",":"))+";\n"
    (DOCS / "assets/filmstudy.audit.js").write_bytes(js.encode("ascii"))
    return result


def design():
    """3x3 orthogonal randomized complete blocks with independent held-out wafers."""
    rng = random.Random(SEED+1)
    base = [reference(p,1,100,12) for p in SITES["dense"]]
    settings = [(t,r) for t in (90,100,110) for r in (.92,1.02,1.12)]
    rows = []
    for block in range(1,24):
        gain = rng.gauss(1,.003)
        sequence = settings[:] if block<=3 else [(100,1.02)]
        rng.shuffle(sequence)
        for seconds, rate in sequence:
            actual = rate*rng.gauss(1,.003)
            ref = 100*gain + rng.gauss(0,.2)
            readings = [gain*v*seconds/100*actual+rng.gauss(0,.2) for v in base]
            avg, low, high, nu, passed = measure(readings)
            rows.append(dict(run=len(rows)+1, block=block, kind="train" if block<=3 else "holdout",
                             seconds=seconds, rate=rate, actual_rate=round(actual,8), gain=round(gain,8),
                             standard_nm=round(ref,6), mean_nm=round(avg,6), min_nm=round(low,6),
                             max_nm=round(high,6), nu_pct=round(nu,6), passed=passed))
    save("doe", rows)
    train, test = rows[:27], rows[27:]
    def factors(row):
        x, y = (row["seconds"]-100)/10, round((row["rate"]-1.02)/.10)
        return (1,x,y,x*y)
    coeff = []
    for i in range(4):
        coeff.append(sum(factors(q)[i]*q["mean_nm"] for q in train) /
                     sum(factors(q)[i]**2 for q in train))
    # Constant is the grand mean, so holdout error is evaluated at nominal dose only.
    rmse = math.sqrt(sum((q["mean_nm"]-coeff[0])**2 for q in test)/len(test))
    assert all(x > 0 for x in coeff) and abs(coeff[3]-.88443)<.25
    print("DOE mean, time, rate, interaction", [round(v,5) for v in coeff])
    print("Nominal holdout RMSE",round(rmse,5),"nm, map passes",sum(q["passed"] for q in test),"/20")


if __name__ == "__main__":
    DATA.mkdir(exist_ok=True)
    oracle()
    print(trial())
    design()
