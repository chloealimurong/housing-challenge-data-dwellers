"""Keep the Pennsylvania figures in docs/MODEL_AND_ASSUMPTIONS.md in step with public/pa.json.

Figures sit between markers such as <!--pa:baseline.net-->+47,838<!--/pa-->.
`make data` rewrites them. `--check` fails if any figure is stale.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

from .model import YEARS, backtest, breakdown, region_of, regional_rate

ROOT = Path(__file__).resolve().parents[1]
DOC = ROOT / "docs" / "MODEL_AND_ASSUMPTIONS.md"
DOCS = [DOC, ROOT / "README.md", ROOT / "docs" / "DEMO_SCRIPT.md",
        ROOT / "docs" / "POLICY_SCENARIO_COMPARISON.md", ROOT / "docs" / "PRESENTATION_GUIDE.md"]
MARK = re.compile(r"<!--pa:([\w.]+)-->(.*?)<!--/pa-->")


def figures(pa: dict) -> dict[str, str]:
    rows, ref = pa["counties"], pa["reference"]
    parts = [breakdown(r) for r in rows]
    total = lambda k: sum(p[k] for p in parts)  # noqa: E731
    units = sum(r["units"] for r in rows)
    whole = lambda x: f"{x:,.0f}"  # noqa: E731
    signed = lambda x: ("+" if round(x) > 0 else "") + whole(x)  # noqa: E731
    pct = lambda x, d=2: f"{100 * x:.{d}f}%"  # noqa: E731
    population = [p for p in parts if p["growthMethod"] == "population"]
    out = {
        "units": whole(units),
        "built2020": whole(sum(r["built2020"] for r in rows)),
        "builtPerYear": whole(total("builtPerYear")),
        "gross": whole(total("gross")),
        "loss": whole(total("loss")),
        "lossPerYear": whole(total("loss") / YEARS),
        "lossRate": pct(total("loss") / YEARS / units, 3),
        "regionRate": pct(regional_rate(region_of(rows[0]["fips"])), 3),
        "growth": pct(ref["baseline"]["net"] / units),
        "populationCounties": str(len(population)),
        "paceCounties": str(len(parts) - len(population)),
        "counties": str(len(parts)),
        "transitCounties": str(ref["tod"]["covered"]),
    }
    for key, r in ref.items():
        for field in ("net", "low", "high", "delta", "deltaLow", "deltaHigh"):
            out[f"{key}.{field}"] = (signed if field in ("net", "delta") else whole)(r[field])
        for d in r["drivers"]:
            out[f"{key}.{d['key']}.low"], out[f"{key}.{d['key']}.high"] = whole(d["low"]), whole(d["high"])
    for key in ("adu", "tod", "fees"):
        out[f"{key}.share"] = pct(ref[key]["delta"] / ref["baseline"]["net"], 1)
    phl = breakdown(next(r for r in rows if r["fips"] == "42101"))
    out["phl.rough"] = whole(round(phl["rentalPool"]) * (round(phl["feasNew"], 3) - round(phl["feasOld"], 3)))
    out.update({"phl.pool": whole(phl["rentalPool"]), "phl.fees": whole(phl["fees"]),
                "phl.method": "population estimates" if phl["growthMethod"] == "population" else "recent building pace"})
    state = pa["statewide"]
    h = backtest(state)
    out.update({"hist.predicted": whole(h["predicted"] * state["oldUnits"]),
                "hist.actual": whole(h["actual"] * state["oldUnits"]),
                "hist.shortfall": whole(-h["error"] * state["oldUnits"]),
                "hist.points": f"{-100 * h['error']:.2f}"})
    for group, test in (("urban", lambda r: r["ruralShare"] < .5), ("rural", lambda r: r["ruralShare"] >= .5)):
        checks = [backtest(r) for r in rows if test(r)]
        n = len(checks)
        mean = lambda f: sum(map(f, checks)) / n * 100  # noqa: E731
        out.update({f"hist.{group}.n": str(n),
                    f"hist.{group}.signed": f"{mean(lambda c: c['error']):+.2f}".replace("-", "−"),
                    f"hist.{group}.abs": f"{mean(lambda c: abs(c['error'])):.2f}",
                    f"hist.{group}.flat": f"{mean(lambda c: abs(c['actual'])):.2f}"})
    return out


def fill(text: str, values: dict[str, str]) -> str:
    def swap(match):
        if match.group(1) not in values:
            raise KeyError(f"Unknown figure {match.group(1)}")
        return f"<!--pa:{match.group(1)}-->{values[match.group(1)]}<!--/pa-->"
    return MARK.sub(swap, text)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Fail if a figure differs from public/pa.json")
    args = parser.parse_args()
    pa = json.loads((ROOT / "public" / "pa.json").read_text(encoding="utf-8"))
    values = figures(pa)
    for doc in DOCS:
        text = doc.read_text(encoding="utf-8")
        updated = fill(text, values)
        if args.check:
            if updated != text:
                sys.exit(f"{doc.name} has stale Pennsylvania figures. Run python -m dwellers.docnumbers.")
            continue
        doc.write_text(updated, encoding="utf-8")
        print(f"Updated {len(MARK.findall(updated))} figures in {doc.name}")


if __name__ == "__main__":
    main()
