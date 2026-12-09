import json
import sqlite3
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.request import urlopen

DB_PATH = Path("mobile-app/assets/db/pokedex.db")
CACHE_JSON = Path("scripts/gen1_9_cache.json")
MAX_DEX = 1025

FALLBACK_ROWS = [
    (1, 1, "Bulbasaur", "Grass", "Poison", "Seed Pokémon", 0.7, 6.9,
     "There is a plant seed on its back right from the day this Pokémon is born.",
     45, 49, 49, 65, 65, 45),
    (25, 1, "Pikachu", "Electric", None, "Mouse Pokémon", 0.4, 6.0,
     "When it is angered, it immediately discharges the energy stored in the pouches in its cheeks.",
     35, 55, 40, 50, 50, 90),
    (906, 9, "Sprigatito", "Grass", None, "Grass Cat Pokémon", 0.4, 4.1,
     "Its fluffy fur composition is similar to that of plants. It grooms itself often to prevent its fur from drying out.",
     40, 61, 54, 45, 45, 65),
    (1025, 9, "Pecharunt", "Poison", "Ghost", "Subjugation Pokémon", 0.3, 0.3,
     "It feeds others toxic mochi that make them obey its every wish. It can use this power to build a loyal following.",
     88, 88, 160, 88, 88, 88),
]


def dex_to_generation(dex_num: int) -> int:
    if dex_num <= 151:
        return 1
    if dex_num <= 251:
        return 2
    if dex_num <= 386:
        return 3
    if dex_num <= 493:
        return 4
    if dex_num <= 649:
        return 5
    if dex_num <= 721:
        return 6
    if dex_num <= 809:
        return 7
    if dex_num <= 905:
        return 8
    return 9


def fetch_json(url: str, retries: int = 3) -> dict:
    for attempt in range(retries):
        try:
            with urlopen(url, timeout=15) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception:
            if attempt == retries - 1:
                raise
            time.sleep(0.5 * (attempt + 1))
    return {}


def fetch_single_pokemon(dex_num: int) -> tuple:
    species = fetch_json(f"https://pokeapi.co/api/v2/pokemon-species/{dex_num}/")
    default_variety = next(
        (v["pokemon"]["name"] for v in species.get("varieties", []) if v.get("is_default")),
        str(dex_num),
    )
    poke = fetch_json(f"https://pokeapi.co/api/v2/pokemon/{default_variety}/")

    en_names = [n["name"] for n in species.get("names", []) if n.get("language", {}).get("name") == "en"]
    name = en_names[0] if en_names else poke.get("name", str(dex_num)).replace("-", " ").title()

    genera = [g["genus"] for g in species.get("genera", []) if g.get("language", {}).get("name") == "en"]
    category = genera[0] if genera else "Pokémon"

    flavors = [
        f["flavor_text"].replace("\n", " ").replace("\f", " ").strip()
        for f in species.get("flavor_text_entries", [])
        if f.get("language", {}).get("name") == "en"
    ]
    description = flavors[-1] if flavors else f"{name} (#{dex_num:04d})."

    types_sorted = sorted(poke.get("types", []), key=lambda t: t.get("slot", 1))
    type_primary = types_sorted[0]["type"]["name"].title() if types_sorted else "Normal"
    type_secondary = types_sorted[1]["type"]["name"].title() if len(types_sorted) > 1 else None

    stat_map = {s["stat"]["name"]: s["base_stat"] for s in poke.get("stats", [])}
    height_m = round((poke.get("height") or 0) / 10.0, 1)
    weight_kg = round((poke.get("weight") or 0) / 10.0, 1)

    return (
        dex_num,
        dex_to_generation(dex_num),
        name,
        type_primary,
        type_secondary,
        category,
        height_m,
        weight_kg,
        description,
        stat_map.get("hp", 50),
        stat_map.get("attack", 50),
        stat_map.get("defense", 50),
        stat_map.get("special-attack", 50),
        stat_map.get("special-defense", 50),
        stat_map.get("speed", 50),
    )


def load_all_gen1_9_rows() -> list[tuple]:
    if CACHE_JSON.exists():
        cached = json.loads(CACHE_JSON.read_text(encoding="utf-8"))
        if len(cached) >= MAX_DEX:
            return [tuple(item) for item in cached]

    rows = []
    try:
        with ThreadPoolExecutor(max_workers=12) as pool:
            futures = {pool.submit(fetch_single_pokemon, d): d for d in range(1, MAX_DEX + 1)}
            for fut in as_completed(futures):
                rows.append(fut.result())
        rows.sort(key=lambda r: r[0])
        CACHE_JSON.write_text(json.dumps([list(r) for r in rows]), encoding="utf-8")
        return rows
    except Exception as exc:
        print(f"Network fetch incomplete ({exc}); writing fallback Gen 1-9 sample rows.")
        return FALLBACK_ROWS


def build_db():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    if DB_PATH.exists():
        DB_PATH.unlink()

    rows = load_all_gen1_9_rows()
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()

    cur.executescript("""
    CREATE TABLE pokemon (
        dex_number INTEGER PRIMARY KEY,
        generation INTEGER NOT NULL,
        name TEXT NOT NULL,
        type_primary TEXT NOT NULL,
        type_secondary TEXT,
        category TEXT NOT NULL,
        height_m REAL NOT NULL,
        weight_kg REAL NOT NULL,
        description TEXT NOT NULL,
        hp INTEGER NOT NULL,
        attack INTEGER NOT NULL,
        defense INTEGER NOT NULL,
        sp_attack INTEGER NOT NULL,
        sp_defense INTEGER NOT NULL,
        speed INTEGER NOT NULL
    );

    CREATE INDEX idx_pokemon_gen ON pokemon(generation);
    CREATE INDEX idx_pokemon_name ON pokemon(name);
    """)

    cur.executemany("""
    INSERT INTO pokemon VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    """, rows)

    conn.commit()
    conn.close()
    print(f"Built {DB_PATH} with {len(rows)} Pokémon (Generations 1-9)")


if __name__ == "__main__":
    build_db()
