"""안녕, 여정연 웹진 빌드 스크립트 (Python 3 표준 라이브러리만 사용)

    python build.py

1) site.json 의 순서대로 pages/*.html 을 이어 붙이고
   공통 헤더 · 목차 · 이전/다음 글 버튼을 자동으로 만들어
2) index.html            : 작업용 (css/ js/ images/ 를 상대경로로 참조)
3) dist/안녕_여정연_웹진.html : 공유용 단일 파일 (CSS·JS·사진을 모두 내장)
을 생성한다.
"""
import base64, html, json, mimetypes, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent
DIST = ROOT / "dist" / "안녕_여정연_웹진.html"

ICON_MENU = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"></path></svg>'
ICON_CLOSE = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"></path></svg>'
ICON_HOME = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2F5E54" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex: 0 0 auto"><path d="M3 11l9-7 9 7"></path><path d="M5 10v10h14V10"></path></svg>'

FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com">\n'
         '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&amp;'
         'family=IBM+Plex+Mono:wght@400;500&amp;family=IBM+Plex+Sans+KR:wght@400;500;600&amp;display=swap">')


def esc(s):
    return html.escape(s, quote=False)


def is_placeholder(title):
    return title.strip().startswith("[")


def toc(site, current):
    m = site["main"]
    cur = ' aria-current="page"' if current == m["id"] else ""
    rows = [f'<a class="toc__item toc__item--home" href="#{m["id"]}"{cur}>{ICON_HOME}'
            f'<span class="toc__text"><span class="toc__title">{esc(site["site_title"])}</span>'
            f'<span class="toc__by">{esc(m.get("toc_sub", "메인"))}</span></span></a>']
    for a in site["articles"]:
        cur = ' aria-current="page"' if current == a["id"] else ""
        ph = " is-placeholder" if is_placeholder(a["title"]) else ""
        rows.append(f'<a class="toc__item" href="#{a["id"]}"{cur}><span class="toc__num">{a["num"]}</span>'
                    f'<span class="toc__text"><span class="toc__title{ph}">{esc(a["title"])}</span>'
                    f'<span class="toc__by">{esc(a["authors"])}</span></span></a>')
    return ('<div class="toc-layer" hidden>\n<div class="toc-wrap">\n<nav class="toc" aria-label="목차">\n'
            f'<div class="toc__head"><span class="toc__label">목차</span>'
            f'<button type="button" class="toc__close" aria-label="목차 닫기" data-menu="close">{ICON_CLOSE}</button></div>\n'
            + "\n".join(rows) +
            '\n</nav>\n<button type="button" class="toc__scrim" aria-label="목차 닫기" data-menu="close"></button>\n</div>\n</div>')


def header(site, is_main):
    btn = f'<button type="button" class="btn-menu" data-menu="open" aria-expanded="false">{ICON_MENU}목차</button>'
    home = "" if is_main else f'\n<a class="home-link" href="#{site["main"]["id"]}">{esc(site["site_title"])}</a>'
    return f'<header class="site-header">\n<div class="site-header__in">\n{btn}{home}\n</div>\n</header>'


def pager(articles, i, home_id="Main"):
    prev = articles[i - 1] if i > 0 else None
    nxt = articles[i + 1] if i + 1 < len(articles) else None   # 마지막 글 → 메인(홈)으로
    links = []
    if prev:
        t = "" if is_placeholder(prev["title"]) else f'<span class="pager__title">{esc(prev["title"])}</span>'
        links.append(f'<a class="pager__link" href="#{prev["id"]}"><span class="pager__arrow" aria-hidden="true">←</span>'
                     f'<span class="pager__num">{prev["num"]}</span>{t}</a>')
    else:   # 첫 글 → 메인(홈)으로 돌아가기
        links.append(f'<a class="pager__link" href="#{home_id}"><span class="pager__arrow" aria-hidden="true">←</span>'
                     f'<span class="pager__title">HOME으로 돌아가기</span></a>')
    if nxt is None:
        links.append(f'<a class="pager__link pager__link--next" href="#{home_id}">'
                     f'<span class="pager__num">HOME</span><span class="pager__title">안녕, 여정연에 답글 남기러 가기</span>'
                     f'<span class="pager__arrow" aria-hidden="true">→</span></a>')
    elif nxt is not articles[i]:
        # 화살표는 제목과 분리해 두어야 제목이 두 줄이 돼도 화살표가 혼자 줄바꿈되지 않는다
        t = "" if is_placeholder(nxt["title"]) else f'<span class="pager__title">{esc(nxt["title"])}</span>'
        links.append(f'<a class="pager__link pager__link--next" href="#{nxt["id"]}">'
                     f'<span class="pager__num">{nxt["num"]}</span>{t}'
                     f'<span class="pager__arrow" aria-hidden="true">→</span></a>')
    label = "이전 글과 다음 글" if prev else "메인과 다음 글"
    return (f'<nav class="pager" aria-label="{label}">\n<div class="pager__in">\n'
            + "\n".join(links) + '\n</div>\n</nav>')


def page(site, pid, bg, body, extra, is_main):
    cls = "page-inner page-inner--main" if is_main else "page-inner"
    style = "" if is_main else f' style="background: {bg}"' if bg else ""
    parts = [header(site, is_main), body.strip("\n")]
    if extra:
        parts.append(extra)
    parts.append(toc(site, pid))
    return (f'<section class="page" id="page-{pid}" data-bg="{bg}" hidden>\n<div class="{cls}"{style}>\n\n'
            + "\n\n".join(parts) + '\n\n</div>\n</section>')


def read(rel):
    p = ROOT / rel
    if not p.exists():
        sys.exit(f"[오류] 파일이 없습니다: {rel}")
    return p.read_text(encoding="utf-8")


def build():
    site = json.loads(read("site.json"))
    ids = [site["main"]["id"]] + [a["id"] for a in site["articles"]]
    if len(set(ids)) != len(ids):
        sys.exit("[오류] site.json 에 중복된 id 가 있습니다.")

    sections = [page(site, site["main"]["id"], site["main"].get("bg", "#F2EBDD"),
                     read(site["main"]["file"]), None, True)]
    for i, a in enumerate(site["articles"]):
        sections.append(page(site, a["id"], a.get("bg", "#F4EFE5"), read(a["file"]),
                             pager(site["articles"], i, site["main"]["id"]), False))
    body = "\n".join(sections)

    # 깨진 내부 링크 / 없는 사진 경고
    for h in sorted(set(re.findall(r'href="#([^"]+)"', body)) - set(ids)):
        print(f"[경고] 없는 페이지로 가는 링크: #{h}")
    imgs = re.findall(r'src="(images/[^"]+)"', body)
    missing = [s for s in imgs if not (ROOT / s).exists()]
    for s in missing:
        print(f"[경고] 사진 파일이 없습니다: {s}")

    def doc(head_assets, script):
        return ('<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n'
                '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
                f'<meta name="site-title" content="{html.escape(site["site_title"])}">\n'
                f'<title>{esc(site["site_title"])}</title>\n{FONTS}\n{head_assets}\n</head>\n<body>\n'
                f'<!-- 이 파일은 build.py 가 생성합니다. 직접 고치지 말고 pages/ · site.json 을 수정하세요. -->\n'
                f'{body}\n{script}\n</body>\n</html>\n')

    # 1) 작업용 index.html
    (ROOT / "index.html").write_text(
        doc('<link rel="stylesheet" href="css/style.css">', '<script src="js/main.js"></script>'),
        encoding="utf-8")

    # 2) 공유용 단일 파일
    css, js = read("css/style.css"), read("js/main.js")
    single = doc(f"<style>\n{css}</style>", f"<script>\n{js}</script>")

    def inline(m):
        p = ROOT / m.group(1)
        if not p.exists():
            return m.group(0)
        mime = mimetypes.guess_type(p.name)[0] or "image/jpeg"
        return f'src="data:{mime};base64,{base64.b64encode(p.read_bytes()).decode()}"'
    single = re.sub(r'src="(images/[^"]+)"', inline, single)
    DIST.parent.mkdir(exist_ok=True)
    DIST.write_text(single, encoding="utf-8")

    print(f"완료: index.html, {DIST.relative_to(ROOT)} "
          f"({len(site['articles'])}개 글, 사진 {len(imgs)}장, 단일 파일 {DIST.stat().st_size / 1e6:.1f}MB)")


if __name__ == "__main__":
    build()
