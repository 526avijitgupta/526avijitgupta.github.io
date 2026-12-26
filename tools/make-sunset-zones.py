#!/usr/bin/env python3
"""Writes static/lab/outrun-the-sunset/zones.js from the IANA time zone database.

zone.tab gives one latitude per time zone and is in the public domain. Aliases
(such as Asia/Calcutta) come from the links in tzdata.zi, because browsers may
report either name.

Run from the repository root: python3 tools/make-sunset-zones.py
"""
import re
from pathlib import Path

TZ = Path("/usr/share/zoneinfo")
OUT = Path("static/lab/outrun-the-sunset/zones.js")


def latitude(coordinates):
    """ISO 6709: +DDMM or +DDMMSS, followed by the longitude."""
    lat = re.match(r"([+-])(\d{2})(\d{2})(\d{2})?[+-]", coordinates)
    sign, degrees, minutes, seconds = lat.groups()
    value = int(degrees) + int(minutes) / 60 + int(seconds or 0) / 3600
    return round(-value if sign == "-" else value, 1)


zones = {}
for line in (TZ / "zone.tab").read_text().splitlines():
    if line and not line.startswith("#"):
        _, coordinates, name = line.split("\t")[:3]
        zones[name] = latitude(coordinates)

aliases = {}
version = ""
for line in (TZ / "tzdata.zi").read_text().splitlines():
    if line.startswith("# version"):
        version = line.split()[-1]
    if line.startswith("L "):
        _, target, alias = line.split()
        if target in zones and alias not in zones and "/" in alias:
            aliases[alias] = target

table = ";".join(f"{name}:{lat:g}" for name, lat in sorted(zones.items()))
links = ";".join(f"{alias}:{target}" for alias, target in sorted(aliases.items()))
OUT.write_text(
    f"// Made by tools/make-sunset-zones.py from IANA tzdata {version} (public domain).\n"
    f'window.OTS_ZONES = "{table}";\n'
    f'window.OTS_ALIASES = "{links}";\n'
)
print(len(zones), "zones,", len(aliases), "aliases")
