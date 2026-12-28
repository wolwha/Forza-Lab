import json
import re
from urllib.parse import urljoin

from bs4 import BeautifulSoup


BASE_URL = "https://forzagarage.com"


# ==================================================
# 숫자 변환
# ==================================================

def parse_number(value):
    """숫자 문자열을 숫자로 변환"""

    cleaned = value.replace(",", "").strip()

    try:
        if re.fullmatch(r"-?\d+", cleaned):
            return int(cleaned)

        if re.fullmatch(r"-?\d+\.\d+", cleaned):
            return float(cleaned)

    except ValueError:
        pass

    return value


# ==================================================
# 텍스트 정규화
# ==================================================

def normalize_text(value):

    return re.sub(
        r"\s+",
        " ",
        value
    ).strip()


# ==================================================
# 차량 상세 페이지 파싱
# ==================================================

def parse_car_detail(html, url):

    soup = BeautifulSoup(html, "lxml")

    specs = {}

    section = soup.select_one("section.specs-sec")

    if not section:
        raise ValueError(
            "상세 제원 영역을 찾을 수 없습니다."
        )

    for group in section.select("details.spec-group"):

        title_element = group.select_one(
            ":scope > summary.spec-group-name"
        )

        if not title_element:
            continue

        count_element = title_element.select_one(
            ".spec-group-count"
        )

        if count_element:
            count_element.extract()

        group_name = title_element.get_text(
            " ",
            strip=True
        )

        group_data = {}

        for row in group.select(".spec-row"):

            dt = row.select_one("dt")
            dd = row.select_one("dd")

            if not dt or not dd:
                continue

            key = dt.get_text(" ", strip=True)
            value = dd.get_text(" ", strip=True)

            group_data[key] = {
                "value": parse_number(
                    re.sub(r"\s+", " ", value)
                ),
                "raw": value
            }

        specs[group_name] = group_data

    # 제조사 로고 이미지 추출 (현재 차량 헤더 배지 우선, 추천 카드 제외)
    manufacturer_logo_url = None

    logo_img = soup.select_one(
        "a.ch-badge img[src*='/logos/'], .ch-lead a.ch-badge img"
    )

    if not logo_img:
        for img in soup.select("img[src*='/logos/']"):
            if "cc-logo-bar" not in (img.get("class") or []):
                logo_img = img
                break

    if logo_img and logo_img.get("src"):
        manufacturer_logo_url = urljoin(url, logo_img.get("src"))

    # 차량 이미지 추출
    image_url = None

    for img in soup.select(
        "section.specs-sec ~ img"
    ):
        if img.get("alt"):
            image_url = img.get("src")
            break

    if not image_url:

        img = soup.select_one(
            "img[src*='/heros/']"
        )

        if img:
            image_url = img.get("src")

    if image_url:
        image_url = urljoin(url, image_url)

    return {
        "source_url": url,
        "image_url": image_url,
        "manufacturer_logo_url": manufacturer_logo_url,
        "specifications": specs
    }


# ==================================================
# 차량 목록 페이지 제조사 로고 매핑 파싱
# ==================================================

def parse_car_list_logos(html, base_url=BASE_URL):
    """차량 목록 HTML에서 {차량 상세 URL: 제조사 로고 URL} 매핑 추출"""

    soup = BeautifulSoup(html, "lxml")
    logo_map = {}

    for a in soup.select("a[href]"):
        href = urljoin(base_url, a["href"])

        if "/cars/" not in href:
            continue

        path = href.split("?", 1)[0].split("#", 1)[0].rstrip("/")
        prefix = f"{base_url.rstrip('/')}/cars/"

        if not path.startswith(prefix.rstrip("/") + "/"):
            continue

        slug = path.removeprefix(prefix)
        if not slug or "/" in slug:
            continue

        logo_img = a.select_one("img.cc-logo-bar, img[src*='/logos/']")
        if not logo_img or not logo_img.get("src"):
            continue

        normalized_url = f"{path}/"
        logo_map.setdefault(
            normalized_url,
            urljoin(base_url, logo_img.get("src"))
        )

    return logo_map


# ==================================================
# Garage build-data JSON 파싱 상수
# ==================================================

# 사이트 JS 번들(garage.astro)과 동일한 표준 카테고리명 매핑
AREA_LABELS = {
    "engine": "Engine",
    "platform-handling": "Platform and Handling",
    "drivetrain": "Drivetrain",
    "tires-rims": "Tires and Rims",
    "aero-appearance": "Aero and Appearance",
    "body-kits-conversions": "Body Kits and Conversions",
}

# 페이지 JS 렌더링 시 제외하는 내부 ID성 노이즈 키 필터
NOISE_STAT_KEY_PATTERN = re.compile(
    r"(_id$|profile_id|parts_string_id|model_name)"
)

NO_CATALOG_TEXT = "no upgrade catalog for this car"

TIER_PREFIX_PATTERN = re.compile(
    r"^(Stock|Street|Sport|Race|Rally|Drift|Offroad|"
    r"Level\s+\d+|Upgraded)\b",
    re.IGNORECASE
)

COMPOUND_TIER_PATTERNS = [
    (re.compile(r"\bSemi-Slick\b", re.IGNORECASE), "Semi-Slick"),
    (re.compile(r"\bSlick\b", re.IGNORECASE), "Slick"),
    (re.compile(r"\bOffroad\b", re.IGNORECASE), "Offroad"),
    (re.compile(r"\bRally\b", re.IGNORECASE), "Rally"),
    (re.compile(r"\bDrift\b", re.IGNORECASE), "Drift"),
    (re.compile(r"\bSnow\b", re.IGNORECASE), "Snow"),
    (re.compile(r"\bDrag\b", re.IGNORECASE), "Drag"),
    (re.compile(r"\bVintage\b", re.IGNORECASE), "Vintage"),
]


# ==================================================
# 헬퍼 함수
# ==================================================

def extract_tier(option_name):
    """부품 이름에서 등급(Stock/Street/Sport/Race 등) 추출"""

    if not option_name:
        return None

    name = normalize_text(str(option_name))

    prefix_match = TIER_PREFIX_PATTERN.match(name)
    if prefix_match:
        return prefix_match.group(1)

    for pattern, label in COMPOUND_TIER_PATTERNS:
        if pattern.search(name):
            return label

    return None


def parse_price(raw_price):
    """가격 필드를 정수(CR)로 변환"""

    if raw_price is None:
        return 0

    if isinstance(raw_price, (int, float)):
        return int(raw_price)

    text = str(raw_price).strip()
    if not text or text.lower() in {"stock", "free"}:
        return 0

    digits = re.sub(r"[^0-9]", "", text)
    return int(digits) if digits else 0


def clean_physics_stats(raw_stats):
    """원시 물리 파라미터(stats)에서 내부 ID성 노이즈 키만 제거하고 원본 값 보존"""

    if not isinstance(raw_stats, dict):
        return {}

    cleaned = {}

    for key, value in raw_stats.items():
        if value is None:
            continue

        if NOISE_STAT_KEY_PATTERN.search(str(key)):
            continue

        cleaned[key] = value

    return cleaned


def is_catalog_unavailable(soup):
    """차량에 업그레이드 카탈로그 자체가 등록되지 않은 페이지인지 판별"""

    for empty in soup.select(".panel-empty"):
        text = normalize_text(empty.get_text(" ", strip=True)).lower()
        if NO_CATALOG_TEXT in text:
            return True

    page_text = normalize_text(soup.get_text(" ", strip=True)).lower()
    return NO_CATALOG_TEXT in page_text


# ==================================================
# 전체 Upgrade Shop 파싱 (<script id="build-data">)
# ==================================================

def parse_upgrade_shop(html, url):
    """
    Garage 페이지의 <script id="build-data" type="application/json">에서
    전체 업그레이드 슬롯·부품·물리 파라미터(stats)·프리셋을 직접 파싱한다.
    """

    soup = BeautifulSoup(html, "lxml")

    data_script = soup.select_one(
        'script#build-data[type="application/json"]'
    ) or soup.find("script", id="build-data")

    if not data_script:
        if is_catalog_unavailable(soup):
            return {
                "status": "unavailable",
                "reason": "no_upgrade_catalog",
                "source_url": url,
                "category_count": 0,
                "slot_count": 0,
                "collected_slot_count": 0,
                "option_count": 0,
                "physics_option_count": 0,
                "empty_free_option_count": 0,
                "slot_order": [],
                "presets": [],
                "base_unlocked": {},
                "categories": {},
                "missing_slots": [],
            }

        raise ValueError(
            "Garage build-data JSON 스크립트를 찾을 수 없습니다."
        )

    raw_json = (data_script.string or data_script.get_text() or "").strip()

    if not raw_json:
        raise ValueError(
            "Garage build-data JSON 내용이 비어 있습니다."
        )

    try:
        build_data = json.loads(raw_json)
    except json.JSONDecodeError as error:
        raise ValueError(
            f"Garage build-data JSON 파싱 실패: {error}"
        ) from error

    areas = build_data.get("areas") or []

    categories = {}
    missing_slots = []

    total_slots = 0
    collected_slots = 0
    total_options = 0
    physics_option_count = 0
    empty_free_option_count = 0

    for area in areas:
        if not isinstance(area, dict):
            continue

        area_key = area.get("key") or ""
        area_name = (
            AREA_LABELS.get(area_key)
            or area.get("label")
            or area.get("name")
            or area.get("title")
            or area_key
            or "Unknown"
        )

        category_data = categories.setdefault(area_name, {})

        for slot_obj in area.get("slots") or []:
            if not isinstance(slot_obj, dict):
                continue

            total_slots += 1

            slot_key = slot_obj.get("slot") or slot_obj.get("key") or ""
            slot_label = (
                slot_obj.get("label")
                or slot_obj.get("name")
                or slot_key
                or "Unknown"
            )
            stock_idx = slot_obj.get("stockIdx")

            parsed_options = []

            for idx, opt in enumerate(slot_obj.get("opts") or []):
                if not isinstance(opt, dict):
                    continue

                # build-data의 opt["tier"]에 실제 옵션 전체 이름이 들어 있음
                option_name = normalize_text(
                    str(opt.get("name") or opt.get("tier") or "")
                )
                tier = extract_tier(option_name)
                price = parse_price(opt.get("price"))

                if isinstance(stock_idx, int):
                    is_stock = (idx == stock_idx)
                else:
                    is_stock = (
                        price == 0
                        and tier is not None
                        and tier.lower() == "stock"
                    )

                stats = clean_physics_stats(opt.get("stats"))
                has_physics = len(stats) > 0
                is_free_duplicate = (
                    not is_stock
                    and price == 0
                    and not has_physics
                )

                if has_physics:
                    physics_option_count += 1
                if is_free_duplicate:
                    empty_free_option_count += 1

                parsed_options.append({
                    "id": opt.get("id"),
                    "slot_key": slot_key,
                    "index": idx,
                    "name": option_name,
                    "tier": tier,
                    "price": price,
                    "is_stock": is_stock,
                    "mfr": opt.get("mfr"),
                    "stats": stats,
                    "has_physics": has_physics,
                    "is_free_duplicate": is_free_duplicate,
                })

            category_data[slot_label] = parsed_options

            if parsed_options:
                collected_slots += 1
                total_options += len(parsed_options)
            else:
                missing_slots.append({
                    "category": area_name,
                    "slot": slot_label,
                    "slot_key": slot_key,
                })

    # 수집 결과 상태 판정
    if total_slots > 0 and collected_slots == total_slots:
        status = "success"
    elif collected_slots > 0:
        status = "partial"
    else:
        status = "failed"

    return {
        "status": status,
        "source_url": url,
        "parser_version": "build-data-v2",
        "category_count": len(categories),
        "slot_count": total_slots,
        "collected_slot_count": collected_slots,
        "option_count": total_options,
        "physics_option_count": physics_option_count,
        "empty_free_option_count": empty_free_option_count,
        "slot_order": build_data.get("slotOrder") or [],
        "presets": build_data.get("presets") or [],
        "base_unlocked": build_data.get("baseUnlocked") or {},
        "categories": categories,
        "missing_slots": missing_slots,
    }
