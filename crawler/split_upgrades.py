import json
from pathlib import Path
from urllib.parse import urlparse


ROOT_DIR = Path(__file__).resolve().parent.parent
INPUT_FILE = Path(__file__).resolve().parent / "output" / "cars.jsonl"
PUBLIC_UPGRADES_DIR = ROOT_DIR / "public" / "upgrades"


def extract_slug(source_url: str) -> str:
    path = urlparse(source_url).path.rstrip("/")
    if "/cars/" in path:
        return path.split("/cars/", 1)[1].strip("/")
    return path.split("/")[-1].strip()


def main() -> None:
    if not INPUT_FILE.exists():
        raise FileNotFoundError(f"입력 파일을 찾을 수 없습니다: {INPUT_FILE}")

    PUBLIC_UPGRADES_DIR.mkdir(parents=True, exist_ok=True)

    total = 0
    written = 0
    skipped = 0
    index_map: dict[str, dict] = {}

    with open(INPUT_FILE, "r", encoding="utf-8") as f:
        for line in f:
            if not line.strip():
                continue
            total += 1
            car = json.loads(line)
            source_url = car.get("source_url") or ""
            slug = extract_slug(source_url)
            upgrades = car.get("upgrades")

            if not slug or not isinstance(upgrades, dict):
                skipped += 1
                continue

            out_file = PUBLIC_UPGRADES_DIR / f"{slug}.json"
            payload = {
                "slug": slug,
                "source_url": source_url,
                "upgrades": upgrades,
            }
            with open(out_file, "w", encoding="utf-8") as out:
                json.dump(payload, out, ensure_ascii=False, separators=(",", ":"))

            index_map[slug] = {
                "source_url": source_url,
                "status": upgrades.get("status"),
                "category_count": upgrades.get("category_count", 0),
                "slot_count": upgrades.get("slot_count", 0),
                "option_count": upgrades.get("option_count", 0),
                "physics_option_count": upgrades.get("physics_option_count", 0),
            }
            written += 1

    index_file = PUBLIC_UPGRADES_DIR / "index.json"
    with open(index_file, "w", encoding="utf-8") as idx:
        json.dump(index_map, idx, ensure_ascii=False, separators=(",", ":"))

    print(f"총 차량: {total}개")
    print(f"분리 저장 완료: {written}개")
    print(f"건너뜀: {skipped}개")
    print(f"저장 위치: {PUBLIC_UPGRADES_DIR}")


if __name__ == "__main__":
    main()
