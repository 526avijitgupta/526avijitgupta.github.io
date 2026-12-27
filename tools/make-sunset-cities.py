#!/usr/bin/env python3
"""Writes static/lab/outrun-the-sunset/cities.js: cities the visitor can pick.

Names and latitudes come from GeoNames (https://www.geonames.org), CC BY 4.0,
as packaged in the geonamescache Python package. Only the game's search loads
the file, and only when someone opens it.

Run from the repository root:
    pip install geonamescache && python3 tools/make-sunset-cities.py
"""
import json
from pathlib import Path

import geonamescache

OUT = Path("static/lab/outrun-the-sunset/cities.js")
SMALLEST = 100_000

# Other spellings people may type, for the name GeoNames uses.
ALSO = {
    ("Bengaluru", "IN"): ["Bangalore"],
    ("Mumbai", "IN"): ["Bombay"],
    ("Kolkata", "IN"): ["Calcutta"],
    ("Chennai", "IN"): ["Madras"],
    ("Gurugram", "IN"): ["Gurgaon"],
    ("Mysuru", "IN"): ["Mysore"],
    ("Pune", "IN"): ["Poona"],
    ("Vadodara", "IN"): ["Baroda"],
    ("Kochi", "IN"): ["Cochin"],
    ("Thiruvananthapuram", "IN"): ["Trivandrum"],
    ("Varanasi", "IN"): ["Benares"],
    ("Mangaluru", "IN"): ["Mangalore"],
    ("Prayagraj", "IN"): ["Allahabad"],
    ("Munich", "DE"): ["München"],
    ("Köln", "DE"): ["Cologne"],
    ("Nuremberg", "DE"): ["Nürnberg"],
    ("Hannover", "DE"): ["Hanover"],
    ("Beijing", "CN"): ["Peking"],
    ("Guangzhou", "CN"): ["Canton"],
    ("Kyiv", "UA"): ["Kiev"],
    ("Ho Chi Minh City", "VN"): ["Saigon"],
    ("Yangon", "MM"): ["Rangoon"],
}

cities = geonamescache.GeonamesCache(min_city_population=15000).get_cities().values()
# Largest first, so the search can list matches in the order it finds them.
cities = sorted((c for c in cities if c["population"] >= SMALLEST),
                key=lambda c: (-c["population"], c["name"]))

used = set()
rows = []
for city in cities:
    key = (city["name"], city["countrycode"])
    # US states tell apart the many places that share a name.
    where = city["countrycode"]
    if where == "US":
        where += "-" + city["admin1code"]
    fields = [city["name"], where, f"{round(city['latitude'], 1):g}"]
    if key in ALSO and key not in used:
        used.add(key)
        fields.append(",".join(ALSO[key]))
    assert not any(mark in field for field in fields for mark in ";|"), fields
    rows.append("|".join(fields))

for key in ALSO.keys() - used:
    print("No city for", key)

OUT.write_text(
    "// Made by tools/make-sunset-cities.py from GeoNames data, CC BY 4.0.\n"
    f"window.OTS_CITIES = {json.dumps(';'.join(rows), ensure_ascii=False)};\n",
    encoding="utf-8",
)
print(len(rows), "cities")
