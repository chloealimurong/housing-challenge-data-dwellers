"""Check the locked software inventory and produce notices for distribution.

After a dependency change, inspect its license, run with --online --write and
review the diff. A fresh GitHub SPDX export is still required for submission.
"""
import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
import tomllib
from urllib.request import urlopen

from .geo import ISC

ROOT = Path(__file__).resolve().parents[1]
ALLOWED = {"MIT", "ISC", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0", "Apache-2.0 OR BSD-2-Clause"}
# uv.lock omits license expressions. Bind reviewed PyPI metadata to versions.
# Colorama uses the generic BSD classifier. Its tagged LICENSE.txt has 3 clauses.
PYPI = {
    "colorama": ("0.4.6", "BSD-3-Clause", "Tests on Windows"),
    "et-xmlfile": ("2.0.0", "MIT", "Data"),
    "iniconfig": ("2.3.1", "MIT", "Tests"),
    "openpyxl": ("3.1.5", "MIT", "Data"),
    "packaging": ("26.4", "Apache-2.0 OR BSD-2-Clause", "Tests"),
    "pluggy": ("1.7.0", "MIT", "Tests"),
    "polars": ("1.44.2", "MIT", "Data"),
    "polars-runtime-32": ("1.44.2", "MIT", "Data"),
    "pygments": ("2.21.0", "BSD-2-Clause", "Tests"),
    "pytest": ("9.2.0", "MIT", "Tests"),
}
# Pinned GitHub Actions wrappers. The CodeQL scanning service has separate terms.
ACTIONS = {
    "actions/cache": "55cc8345863c7cc4c66a329aec7e433d2d1c52a9",
    "actions/checkout": "3d3c42e5aac5ba805825da76410c181273ba90b1",
    "actions/setup-node": "8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce",
    "actions/setup-python": "6d4fd22b20465ccc0f7354476588e8df7c9ca0e0",
    "astral-sh/setup-uv": "36300bab3f61b84e19f32b6bd26b7897f3c7e951",
    "github/codeql-action": "819595899d1cfe1cc8699600736abce75d59edb3",
}


def require(ok, name):
    if not ok:
        raise ValueError(f"Review required for {name}. Check version, upstream terms and lock metadata.")


def get(url):
    with urlopen(url, timeout=30) as response:
        return json.load(response)


def verify_npm(item):
    path, meta = item
    name = path.split("node_modules/")[-1]
    pkg = get(f"https://registry.npmjs.org/{name.replace('/', '%2f')}/{meta['version']}")
    require(pkg.get("license") == meta["license"] and
            pkg["dist"]["integrity"] == meta["integrity"], path)


def npm_inventory(lines, online):
    packages = json.loads((ROOT / "package-lock.json").read_text())["packages"]
    project = packages.pop("")
    require(project.get("license") == "Apache-2.0", "first-party license")
    direct = project["dependencies"] | project["devDependencies"]
    software = {}
    notices = defaultdict(list)
    for path, meta in sorted(packages.items()):
        name, version = path.split("node_modules/")[-1], meta["version"]
        license_id = meta.get("license")
        require(license_id in ALLOWED and meta.get("integrity"), path)
        key = (name, version)
        if key in software:
            first = software[key][1]
            require(first["integrity"] == meta["integrity"] and first["license"] == license_id, path)
            if meta.get("dev"):
                continue
        software[key] = (path, meta)
    if online:
        with ThreadPoolExecutor(max_workers=6) as pool:
            list(pool.map(verify_npm, software.values()))

    lines.extend(["## JavaScript and TypeScript", "",
                  f"{len(software)} distinct releases across {len(packages)} locked paths, including optional platform builds. "
                  "The app group covers the npm production dependency tree, including supporting types. "
                  "The build and test group includes CSS generation. A lock entry alone does not mean a package ships to the browser.", "",
                  "| Package | Version | License | Use | Relationship |", "| --- | --- | --- | --- | --- |"])
    for (name, version), (path, meta) in sorted(software.items()):
        url = f"https://www.npmjs.com/package/{name}/v/{version}"
        relationship = "Direct" if direct.get(name) == version else "Transitive"
        use = "Build and test" if meta.get("dev") else "App"
        lines.append(f"| [{name}]({url}) | {version} | {meta['license']} | {use} | {relationship} |")
        # Retain upstream notices for the full production tree and the Vite
        # runtime helper and Tailwind base CSS that can reach a static build.
        if use == "App" or name in {"tailwindcss", "vite"}:
            folder = ROOT / path
            require(json.loads((folder / "package.json").read_text())["version"] == version, path)
            file = folder / ("LICENSE.md" if name == "vite" else "LICENSE")
            text = file.read_text().split("# Licenses of bundled dependencies")[0].strip()
            notices[text].append(f"{name} {version}")
    return notices


def python_inventory(lines, online):
    packages = tomllib.loads((ROOT / "uv.lock").read_text())["package"]
    lines.extend(["", "## Python", "",
                  "The lockfile pins packages and artifacts. License names come from the corresponding PyPI releases. "
                  "For Colorama the [upstream text](https://github.com/tartley/colorama/blob/0.4.6/LICENSE.txt) "
                  "identifies the BSD variant.", "",
                  "| Package | Version | License | Use |", "| --- | --- | --- | --- |"])
    for item in packages:
        if item["source"] == {"virtual": "."}:
            continue
        name = item["name"]
        require(name in PYPI and item["source"] == {"registry": "https://pypi.org/simple"}, name)
        version, license_id, role = PYPI[name]
        require(item["version"] == version and license_id in ALLOWED, name)
        if online:
            info = get(f"https://pypi.org/pypi/{name}/{version}/json")["info"]
            expression = info.get("license_expression") or info.get("license")
            label = "BSD" if name == "colorama" else license_id
            require(expression == license_id or f"License :: OSI Approved :: {label} License" in
                    info.get("classifiers", []), name)
        url = f"https://pypi.org/project/{name}/{version}/"
        lines.append(f"| [{name}]({url}) | {version} | {license_id} | {role} |")


def workflow_inventory(lines, online):
    actions = {}
    for file in sorted((ROOT / ".github/workflows").glob("*.y*ml")):
        for ref in re.findall(r"(?m)^\s*(?:- )?uses:\s*([^\s]+)", file.read_text()):
            path, _, sha = ref.partition("@")
            repo = "/".join(path.split("/")[:2])
            require(repo in ACTIONS and sha == ACTIONS[repo], ref)
            actions[repo] = sha
    lines.extend(["", "## GitHub Actions", "",
                  "Each workflow action is pinned to a reviewed commit. These links open the license at that commit. "
                  "Service and scanner terms appear in [Disclosures](DISCLOSURES.md).", "",
                  "| Repository | Commit | License |", "| --- | --- | --- |"])
    for repo, sha in sorted(actions.items()):
        if online:
            data = get(f"https://api.github.com/repos/{repo}/license?ref={sha}")
            require(data["license"]["spdx_id"] == "MIT", repo)
        lines.append(f"| [{repo}](https://github.com/{repo}/blob/{sha}/LICENSE) | `{sha}` | MIT |")


def generate(online):
    lines = ["# Software inventory", "",
             "This inventory covers the [npm lock](../package-lock.json), [uv lock](../uv.lock) "
             "and [workflows](../.github/workflows). The final GitHub SPDX export remains pending. "
             "Reconcile that export with these entries before submission.", "",
             "Run `uv run --frozen python -m dwellers.licenses` after setup to check this file and [NOTICE](../NOTICE). "
             "Add `--online` to compare against npm, PyPI and GitHub. After a reviewed change, add `--write` "
             "to update both files. See [Disclosures](DISCLOSURES.md) for bundled components and data rights.", ""]
    notices = npm_inventory(lines, online)
    python_inventory(lines, online)
    workflow_inventory(lines, online)
    notice = [
        "Data Dwellers\nCopyright 2026 Data Dwellers contributors",
        "This product includes software developed for the Housing Data and Technology\nInnovation Challenge.",
        "The project adapts The Turnout's Apache-2.0 starter and the team's prototype.\n"
        "https://github.com/theturnout/housing-challenge-starter-template\n"
        "https://github.com/chloealimurong/housing-challenge-data-dwellers/tree/033019189d5db91c072a2f479b1a6229ef0a13f6",
        "The LICENSE file covers the team's software. Source datasets and third-party\n"
        "components retain their own terms. See docs/DISCLOSURES.md for details.",
        "U.S. Census Bureau. ACS, Building Permits Survey, Census 2020 and TIGERweb.\n"
        "This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau.",
        "U.S. Department of Transportation, Bureau of Transportation Statistics.\n"
        "National Transit Map Stops, September 23, 2026. Filtered, grouped and\n"
        "aggregated for Pennsylvania by Data Dwellers. No endorsement implied.\n"
        "https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_National_Transit_Map_Stops/FeatureServer/0\n"
        "CC BY 3.0 US https://creativecommons.org/licenses/by/3.0/us/",
        "U.S. Atlas 3.0.1 · County and state display outlines\n\n" + ISC,
    ]
    for text, names in notices.items():
        notice.append(", ".join(names) + "\n\n" + text)
    return {"docs/DEPENDENCIES.md": "\n".join(lines) + "\n", "NOTICE": "\n\n".join(notice) + "\n"}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="Refresh files after reviewing licenses.")
    parser.add_argument("--online", action="store_true", help="Verify upstream package and action metadata.")
    args = parser.parse_args()
    for name, text in generate(args.online).items():
        file = ROOT / name
        if args.write:
            file.write_text(text, encoding="utf-8")
        elif not file.exists() or file.read_text(encoding="utf-8") != text:
            raise SystemExit(f"Stale {name}. Review and regenerate with python -m dwellers.licenses --write.")
        print(f"Verified {name}")
