# Joo's study

AI 개발 공부 기록을 모아 두는 개인 블로그다. Hugo extended 0.172.3으로 만들고 GitHub Pages에 배포한다.

- 블로그 <https://zoo3323.github.io/>
- 포트폴리오 <https://zoo3323.github.io/portfolio/>

별도 테마 없이 `layouts/`와 `assets/`가 화면을 구성한다. 시스템 고딕으로 메뉴와 제목을 표시하고 글 본문에는 시스템 명조 계열을 사용한다. 외부 글꼴을 내려받지 않는다.

## 시작하기

```bash
git clone https://github.com/zoo3323/zoo3323.github.io.git
cd zoo3323.github.io
hugo version
hugo server -D
```

배포와 같은 Hugo extended 0.172.3을 사용한다. 미리 보기는 <http://localhost:1313/>에서 확인한다. `-D`를 붙이면 초안도 보인다.

배포용 빌드는 다음 명령으로 확인한다.

```bash
hugo --gc --minify
```

## 새 글 쓰기

```bash
hugo new posts/글-주소/index.md
```

`content/posts/글-주소/index.md`에 글을 쓰고 같은 폴더에 그림을 넣는다. 공개 주소는 `/posts/글-주소/`다. `content/posts/softmax-cross-entropy/`에서 수식, 그림, 코드, 표와 각주 예시를 볼 수 있다.

### 머리말 예시

```yaml
---
title: "글 제목"
date: 2026-12-16T12:00:00+09:00
draft: true
series: ["연재 이름"]
tags: ["머신러닝", "수식"]
summary: "목록에 표시할 한두 문장 요약"
cover: "diagram.svg"
math: true
toc: true
---
```

- `draft`를 `false`로 바꾸거나 지우면 발행 날짜가 지난 글이 공개된다.
- `tags`에는 주제를 배열로 적는다. 태그 이름의 대소문자를 유지한다.
- `series`에는 연재 이름을 배열로 적는다. 연재에 속하지 않으면 `[]`로 둔다. 같은 이름의 글은 작성 날짜가 빠른 순서로 묶인다.
- `summary`는 카드와 연재 목록, 검색 및 메타 설명에 사용한다. 비우면 본문에서 요약을 가져온다. 글 제목 아래에는 요약을 반복하지 않는다.
- `cover`는 카드에 사용할 그림이다. 글 폴더의 파일 이름을 권장한다. 비우면 본문 첫 그림을 쓰고 그림이 없으면 제목과 사이트 이름으로 흑백 표지를 만든다.
- `math`를 켜면 빌드할 때 수식을 렌더링하고 해당 글에서 KaTeX CSS를 읽는다.
- `toc`를 켜고 2단계와 3단계 소제목이 합쳐 세 개 이상이면 목차가 생긴다.
- `lastmod`를 직접 적으면 수정일로 사용한다. 비우면 Git 기록과 작성일 순서로 읽는다. 작성일보다 24시간 이상 늦을 때 수정일을 표시한다.

### 그림과 표지

```markdown
![그림의 대체 글](diagram.svg "그림 아래 설명")
```

독립된 줄에 그림을 넣으면 본문 폭 안에서 가운데 정렬한다. 따옴표 안 설명은 그림 아래에 붙는다.

카드의 그림 영역은 2:1이다. 일반 사진은 가운데를 기준으로 잘리므로 중요한 부분을 중앙에 둔다. SVG 도표는 흰 바탕에 전체가 보이도록 맞춘다. `cover`에는 번들 파일 외에도 `static/images/`의 파일을 `/images/파일명.png` 형식으로 지정하거나 절대 HTTP(S) 이미지 주소를 쓸 수 있다. 잘못된 로컬 표지 경로는 본문 첫 그림으로 넘어간다. 공유 미리보기 그림을 확실히 지정하려면 글 폴더의 실제 파일을 `cover`에 적는다.

### 본문 서식

- 줄 안 수식은 `$...$`, 독립 수식은 `$$...$$`로 쓴다. 머리말에 `math: true`가 필요하다.
- 코드 블록에 언어를 적으면 구문을 강조하고 복사 단추를 표시한다. 언어 뒤에 `{title="train.py"}`를 붙이면 파일 이름을 표시한다.
- 표와 인용은 일반 마크다운 문법을 쓴다. 각주는 `[^1]`과 `[^1]: 설명`으로 적는다.
- 인용 첫 줄에 `> [!NOTE]`, `> [!TIP]`, `> [!WARNING]`을 쓰면 메모, 팁, 주의로 표시한다.
- 글 제목은 화면 틀이 출력한다. 본문 소제목은 `##`부터 시작한다.

연재 설명을 따로 표시하려면 `content/series/연재-이름/_index.md`에 `description`을 적는다.

## 화면 구성

| 주소 | 내용 |
|---|---|
| `/` | 사이트 소개, 글쓴이와 글 수, RSS, 분류 탭, 최근 글 최대 12편, 태그별 글과 연재 |
| `/posts/` | 최신순 카드 격자와 18편 단위 쪽 이동 |
| `/posts/글-주소/` | 발행처 이름, 글 머리, 본문, 목차, 글쓴이 소개, 연재와 인접 글 |
| `/tags/` | 사용 빈도순 태그와 태그별 글 제목 |
| `/tags/태그/` | 선택한 태그의 최신순 카드 격자와 RSS |
| `/series/` | 연재 이름, 편수와 시작 날짜 |
| `/series/연재/` | 작성 날짜순 연재 목록과 RSS |
| `/archives/` | 연도별 날짜, 글 제목과 태그 |
| `/search/` | 브라우저에서 `index.json`을 읽어 검색 |
| `/index.xml` | 전체 RSS |
| `/404.html` | 없는 주소 안내, 옮긴 주소 추정과 최근 글 |

첫 화면은 최대 1192px 폭이다. 카드 열 수는 화면 폭에 따라 3열, 2열, 1열로 바뀐다. 글이 한 편이어도 첫 열의 카드 크기를 유지한다. 최근 글이 12편을 넘으면 전체 글 링크가 나타난다.

글이 세 편 이상인 태그 중에서 최대 네 단락을 보여 준다. 같은 세 편을 반복하는 단락은 건너뛴다. 첫 화면 아래에는 두 편 이상인 연재를 모은다. 한 편짜리 연재도 연재 목록과 글 끝에서 볼 수 있다.

본문은 최대 680px 폭이다. 넓은 화면에서는 왼쪽에 블로그 소개를 두고 오른쪽에 목차 눈금을 표시한다. 눈금에 마우스를 올리거나 키보드로 초점을 옮기면 목차가 열린다. Escape로 닫을 수 있다. 좁은 화면과 자바스크립트가 꺼진 환경에서는 글 머리 아래 접이식 목차를 사용한다.

기본 테마는 기기 설정을 따른다. 상단에서 밝게, 어둡게, 시스템 설정 중 하나를 선택할 수 있다. 수동 선택은 브라우저의 `joo-study:theme`에 저장한다.

검색은 제목, 요약, 본문, 태그와 연재를 대상으로 한다. 한글 낱말 일부로도 검색할 수 있다. 띄어 쓴 낱말을 모두 포함하는 글을 보여 주고 제목에 일치하는 글을 우선한다. 검색어는 `?q=`에 남는다.

## 파일 안내

| 파일 | 역할 |
|---|---|
| `hugo.yaml` | 사이트 주소와 이름, 글쓴이, 소개, 메뉴, 분류, 쪽 크기, KaTeX 설정 |
| `layouts/baseof.html` | 건너뛰기 링크와 공통 상단, 본문, 하단 조립 |
| `layouts/home.html` | 옛 주소 처리, 첫 화면과 중복 없는 태그 단락 |
| `layouts/page.html` | 글 본문과 양옆 배치 |
| `layouts/section.html` | 전체 글과 쪽 이동 |
| `layouts/taxonomy.html`, `layouts/term.html` | 태그와 연재 목록 및 상세 |
| `layouts/archives.html`, `layouts/search.html`, `layouts/404.html` | 보관함, 검색, 오류 안내 |
| `layouts/_partials/publication.html`, `tabs.html` | 홈 소개와 분류 탭 |
| `layouts/_partials/cards.html`, `card.html` | 카드 격자와 개별 글 |
| `layouts/_partials/thumb-source.html`, `thumb.html` | 썸네일 선택과 표시 |
| `layouts/_partials/summary-text.html` | 카드와 목록에 사용할 요약 정리 |
| `layouts/_partials/post-head.html`, `post-toc.html`, `post-end.html` | 글 머리, 목차와 글 끝 |
| `layouts/_partials/series-rows.html`, `post-series.html` | 연재 목록과 글 안의 연재 목차 |
| `layouts/_markup/` | 마크다운 그림, 소제목, 코드, 인용, 표와 수식 렌더링 |
| `assets/css/main.css` | 색, 시스템 글꼴, 화면 배치, 반응형과 인쇄 스타일 |
| `assets/js/site.js` | 테마, 메뉴, 복사, 목차와 긴 코드의 키보드 접근 |
| `assets/js/search.js`, `layouts/home.json` | 브라우저 검색과 검색 색인 |
| `static/favicon.svg` | 사이트 표지와 파비콘 |
| `archetypes/posts.md` | 새 글 기본 머리말 |
| `data/moved.yaml` | 옛 주소와 이동할 주소 |
| `.github/workflows/hugo.yml` | GitHub Pages 빌드와 배포 |

`hugo.yaml`의 `params.intro`는 첫 화면 소개다. 비우면 `params.description`을 쓴다. `params.now`는 값이 있을 때만 소개 아래에 표시한다. `params.footerNote`는 하단 소개에 사용한다.

Hugo 버전을 올릴 때는 내장 KaTeX와 `params.katex.version` 및 무결성 값을 함께 확인한다. 현재 Hugo 0.172.3과 KaTeX CSS 0.18.4를 사용한다.

## 옛 주소 유지

홈을 빌드할 때 `layouts/_partials/moved.html`이 `data/moved.yaml`의 각 주소에 이동용 HTML을 만든다. 폴더 주소와 `.html` 주소를 모두 유지한다. 자바스크립트가 켜져 있으면 쿼리와 해시도 전달한다.

- 기존 포트폴리오 주소는 `/portfolio/` 아래로 이동한다.
- 기존 `/blog/` 아래의 블로그 주소는 현재 주소로 이동한다.
- `data/moved.yaml`에 등록된 주소와 `/portfolio/`는 새 글 주소로 사용하지 않는다.

## 배포

```bash
git add .
git commit -m "글: 제목"
git push
```

`main` 브랜치에 올리면 GitHub Actions가 빌드하고 배포한다. 진행 상태는 저장소의 Actions 탭에서 확인한다.
