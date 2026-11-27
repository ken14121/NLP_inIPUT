"""元データのダウンロード。

- 厚生労働省「職場のあんぜんサイト」死亡災害データベース（平成3年〜令和6年、年別Excel）
  https://anzeninfo.mhlw.go.jp/anzen_pg/SIB_FND.html
- 労働安全衛生総合研究所「労働災害データベースCSVデータの公開について」
  （労働災害（死亡・休業4日以上）データベース 平成18年〜平成29年のCSVと、コード表）
  https://www.jniosh.johas.go.jp/publication/houkoku/houkoku_2022_01.html

既にあるファイルは取り直さない。サーバーに負荷をかけないよう1件ごとに間を空ける。
使い方: python src/download.py
"""
import re
import time
import urllib.request
from urllib.parse import urljoin

from config import RAW_FATAL, RAW_INJURY

FATAL_PAGE = "https://anzeninfo.mhlw.go.jp/anzen_pg/SIB_FND.html"
JNIOSH_PAGE = "https://www.jniosh.johas.go.jp/publication/houkoku/houkoku_2022_01.html"
UA = {"User-Agent": "Mozilla/5.0 (research data download)"}


def get(url: str) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def fetch_all(page: str, pattern: str, out_dir) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    html = get(page).decode("utf-8", "replace")
    links = sorted(set(re.findall(pattern, html)))
    print(f"{page}: {len(links)} files")
    for href in links:
        url = urljoin(page, href)
        name = url.split("/")[-1].split("?")[0]
        dst = out_dir / name
        if dst.exists() and dst.stat().st_size > 0:
            continue
        dst.write_bytes(get(url))
        print("  saved", name)
        time.sleep(1)


if __name__ == "__main__":
    fetch_all(FATAL_PAGE, r'href="([^"]*sib_xls/sibou_db_[^"]+\.xlsx?)"', RAW_FATAL)
    fetch_all(JNIOSH_PAGE, r'href="(ROUSAIDB/(?:SHISYO_\d{4}\.csv|code\.xlsx[^"]*))"', RAW_INJURY)
