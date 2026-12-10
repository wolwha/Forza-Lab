import asyncio
import aiohttp
from bs4 import BeautifulSoup
import json
import os
import re

BASE_URL = "https://forzagarage.com"
CARS_LIST_URL = f"{BASE_URL}/cars"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
}

sem = asyncio.Semaphore(5)

async def fetch_page(session, url):
    async with sem:
        try:
            async with session.get(url, headers=HEADERS, timeout=10) as response:
                if response.status == 200:
                    return await response.text()
        except Exception as e:
            print(f"[요청 실패] {url} - {e}", flush=True)
        return None

def clean_text(text):
    """불필요한 연속 공백과 개행문자를 깔끔하게 정제"""
    if not text:
        return ""
    return re.sub(r'\s+', ' ', text).strip()

def generate_safe_id(text):
    """안전한 고유 ID 생성"""
    text = clean_text(text).lower()
    text = re.sub(r'[^a-z0-9가-힣]', '_', text)
    text = re.sub(r'_+', '_', text)
    return text.strip('_')

async def parse_car_detail(session, car_url):
    html = await fetch_page(session, car_url)
    if not html:
        return None
    
    soup = BeautifulSoup(html, 'html.parser')
    
    # 1. 제조사 추출
    mfg_elem = soup.select_one(".manufacturer-name, [class*='manufacturer'], [class*='brand']")
    manufacturer = clean_text(mfg_elem.get_text()) if mfg_elem else "Unknown"

    # 2. 차량 이름 추출
    car_name_elem = soup.select_one("h1")
    raw_car_name = clean_text(car_name_elem.get_text()) if car_name_elem else "Unknown"

    # 3. 연식(Year) 추출
    year = 2023
    year_match = re.search(r'\b(19\d{2}|20\d{2})\b', raw_car_name)
    if year_match:
        year = int(year_match.group(1))
        raw_car_name = raw_car_name.replace(year_match.group(1), "").strip()

    car_name = raw_car_name
    car_id = generate_safe_id(f"{manufacturer}_{car_name}_{year}")

    # PI 지수 추출
    pi_elem = soup.select_one(".pi-rating, [class*='pi'], [class*='rating']")
    pi_text = "".join(filter(str.isdigit, pi_elem.get_text())) if pi_elem else "0"
    pi_rating = int(pi_text) if pi_text else 0

    # 이미지 태그 추출
    image_url = "https://via.placeholder.com/400x225?text=No+Image"
    img_elem = soup.select_one("img.car-image, img[class*='car'], img[class*='hero'], main img")
    if img_elem:
        raw_img_src = img_elem.get("src") or img_elem.get("data-src")
        if raw_img_src:
            image_url = BASE_URL + raw_img_src if raw_img_src.startswith("/") else raw_img_src

    car_data = {
        "car_id": car_id,
        "name": car_name,
        "manufacturer": manufacturer,
        "year": year,
        "pi_rating": pi_rating,
        "image_url": image_url,
        "specs": {}
    }
    
    # ⚙️ 4. 데이터 손상을 방지하는 정밀 스펙 파싱 로직
    specs = {}
    
    # 세부 항목별 직계 자식 노드나 명확한 키-값 클래스 지정
    spec_candidates = soup.select(".specs-list > *, .spec-row, div[class*='spec-item'], li[class*='spec']")
    for item in spec_candidates:
        key_elem = item.select_one(".spec-key, [class*='key'], [class*='label'], span:first-child")
        val_elem = item.select_one(".spec-value, [class*='value'], [class*='data'], span:last-child")
        
        if key_elem and val_elem:
            k = generate_safe_id(key_elem.get_text())
            v = clean_text(val_elem.get_text())
            # 💡 값이 너무 길거나(컨테이너 통째로 잡힌 경우) 비어있으면 제외하여 손상 방지
            if k and v and len(v) < 80:
                specs[k] = v

    # Fallback B: 테이블 구조 탐색
    if not specs:
        for tr in soup.select("table tr"):
            cols = tr.select("td, th")
            if len(cols) >= 2:
                k = generate_safe_id(cols[0].get_text())
                v = clean_text(cols[1].get_text())
                if k and v and len(v) < 80:
                    specs[k] = v

    # Fallback C: 정의 목록(dt, dd) 구조 탐색
    if not specs:
        for dt, dd in zip(soup.select("dt"), soup.select("dd")):
            k = generate_safe_id(dt.get_text())
            v = clean_text(dd.get_text())
            if k and v and len(v) < 80:
                specs[k] = v

    car_data["specs"] = specs
    return car_data

async def main():
    print("=== [정보] 데이터 정제 강화형 스크래퍼 실행 중 ===", flush=True)
    async with aiohttp.ClientSession() as session:
        list_html = await fetch_page(session, CARS_LIST_URL)
        if not list_html:
            print("[종료] 목록 페이지를 불러오지 못했습니다.", flush=True)
            return

        soup = BeautifulSoup(list_html, 'html.parser')
        
        car_links = set()
        for a_tag in soup.find_all("a", href=True):
            href = a_tag.get("href")
            if href and "/cars/" in href and href.strip("/") != "cars":
                if href.startswith("/"):
                    href = BASE_URL + href
                car_links.add(href)

        print(f"[정보] 총 {len(car_links)}대의 차량 링크를 발견했습니다.", flush=True)
        
        if len(car_links) == 0:
            print("[경고] 수집된 차량 링크가 없습니다.", flush=True)
            return

        tasks = [parse_car_detail(session, link) for link in car_links]
        results = await asyncio.gather(*tasks)

        unique_cars_map = {}
        for car in results:
            if car is not None and car["name"] != "Unknown":
                unique_cars_map[car["car_id"]] = car

        car_database = list(unique_cars_map.values())

        current_dir = os.path.dirname(os.path.abspath(__file__))
        output_file = os.path.join(current_dir, "..", "cars_db.json")

        with open(output_file, "w", encoding="utf-8") as f:
            json.dump(car_database, f, ensure_ascii=False, indent=4)

        print(f"[완료] 총 {len(car_database)}개의 차량 데이터가 깨끗하게 정제되어 저장되었습니다:\n-> {os.path.abspath(output_file)}", flush=True)

if __name__ == "__main__":
    if os.name == 'nt':
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    
    asyncio.run(main())