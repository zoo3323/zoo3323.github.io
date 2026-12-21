# Joo'study

논문을 읽으며 공부한 내용과 관련 개념을 정리하는 개인 블로그다. Hugo extended 0.172.3과 GitHub Pages를 사용한다.

- 블로그 <https://zoo3323.github.io/>
- 포트폴리오 <https://zoo3323.github.io/portfolio/>

## 시작하기

```bash
git clone https://github.com/zoo3323/zoo3323.github.io.git
cd zoo3323.github.io
hugo version
hugo server -D
```

`-D`를 붙이면 초안도 보인다. 미리 보기는 <http://localhost:1313/>에서 확인한다. 배포용 빌드는 `hugo --gc --minify`로 확인한다.

## 논문 정리 쓰기

`hugo new content --kind paper posts/논문-주소/index.md`로 논문 정리 초안을 만든다.  
`paper`에 원제, 저자 배열, 학회 또는 공개처, 연도와 원문 주소를 적고 `summary`에 목록용 요약을 쓴다.  
직접 그린 도식이 있으면 같은 폴더에 넣고 `cover`를 지정한다. 발행할 때 `draft`를 `false`로 바꾼다.

```yaml
categories: ["Vision"]
tags: ["자연어 처리", "트랜스포머", "어텐션"]
paper:
  title: "논문 원제"
  authors: ["첫 번째 저자", "두 번째 저자"]
  venue: "학회명"
  year: 2017
  url: "https://example.org/paper"
```

논문 제목과 블로그 글 제목은 따로 적는다. `paper.title`을 비우면 논문 정보 영역을 표시하지 않는다. `year`는 표시한 논문 판본의 발표 또는 공개 연도이고 `date`는 블로그 작성일이다. 원문 주소는 HTTP(S)만 사용한다.

## 개념 정리 쓰기

```bash
hugo new content posts/글-주소/index.md
```

`content/posts/글-주소/index.md`에 글을 쓰고 같은 폴더에 그림을 넣는다. 공개 주소는 `/posts/글-주소/`다. `content/posts/scaled-dot-product-attention/`에서 수식, 그림, 코드, 표와 각주 예시를 볼 수 있다.

```yaml
---
title: "글 제목"
date: 2026-12-16T12:00:00+09:00
draft: true
categories: ["LLM"]
series: ["연재 이름"]
tags: ["머신러닝", "분류", "손실 함수"]
summary: "목록에 표시할 한두 문장 요약"
cover: "diagram.svg"
math: true
toc: true
---
```

- `categories`에는 `Vision` 또는 `LLM` 하나를 배열로 적는다.
- `tags`에는 분야와 개념을 적는다. 예시 글에는 첫 문단의 예시 안내와 `예시` 태그를 모두 둔다.
- `series`에는 연재 이름을 배열로 적는다. 비우면 `[]`로 둔다. 연재 순서는 작성일이 빠른 순이다.
- `summary`는 카드, 연재 목록, 검색과 메타 설명에 쓴다. 비우면 본문에서 가져온다.
- `cover`는 글 폴더의 파일 이름을 권장한다. 지정한 그림을 찾지 못하면 본문 첫 그림, 제목 자리표시 순으로 사용한다. 카드 비율은 2:1이다. SVG 도표는 전체를 표시한다. 공유용 그림은 래스터 표지를 우선하고 그 외에는 공통 OG 그림을 사용한다.
- `math: true`는 빌드 시 수식을 렌더링한다. `toc: true`이고 2·3단계 소제목이 합쳐 세 개 이상이면 목차를 표시한다.
- `lastmod`를 비우면 Git 기록과 작성일 순으로 읽는다. 작성일보다 24시간 이상 늦을 때 수정일을 표시한다.
- `draft`를 `false`로 바꾸거나 지우면 발행 날짜가 지난 글이 공개된다.

## 본문 서식

```markdown
![그림의 대체 글](diagram.svg "그림 아래 설명")
```

독립된 줄의 그림은 가운데 정렬하고 설명을 붙인다. 줄 안 수식은 `$...$`, 독립 수식은 `$$...$$`로 쓴다. 코드 블록의 언어 뒤에 `{title="train.py"}`를 붙이면 파일 이름을 표시한다. 표와 각주는 일반 마크다운 문법을 쓴다. 인용 첫 줄의 `> [!NOTE]`, `> [!TIP]`, `> [!WARNING]`은 메모, 팁, 주의가 된다. 본문 소제목은 `##`부터 시작한다.

영상은 글 폴더에 넣고 `video`로 부른다. 소리 없이 반복 재생하며 둘을 나란히 놓을 수 있다.

```markdown
{{< video src="a.mp4" ratio="16 / 9" alt="영상 설명" caption="영상 아래 설명" >}}
{{< video src="a.mp4" label="왼쪽 이름" src2="b.mp4" label2="오른쪽 이름" ratio="1 / 1" caption="영상 아래 설명" >}}
```

발표자료는 `static/slides/이름/`에 두고 글에서 `slides`로 연결한다.

```markdown
{{< slides url="/slides/world-models/" image="slides.png" title="발표자료 보기" note="19장" >}}
```

`static/slides/world-models/`는 발표용 원본에서 자동으로 만든 공개판이다. 여기서 직접 고치지 말고 원본을 고친 뒤 다시 만든다.

연재 설명은 `content/series/연재-이름/_index.md`의 `description`에 적는다.

## 블로그에서 바로 고치기

맨 아래 `로그인`에 비밀번호를 넣으면 그 브라우저에서는 30일 동안 글마다 `글 고치기`가 보인다. 누른 뒤 고칠 문단이나 제목을 누르면 그 자리에서 원고를 고칠 수 있고, `저장`하면 1분쯤 뒤 반영된다. 원고에 잘못된 부분이 있어 배포가 실패하면 되돌리기 단추가 나온다.

로그인과 저장은 `server/`의 Cloudflare Pages 서버(`https://joo-study.pages.dev`)가 맡는다. 비밀번호와 GitHub 토큰은 Cloudflare에만 있다. 처음 정하거나 바꿀 때는 터미널에서 `server/setup.sh`를 실행한다. GitHub 토큰은 1년마다 새로 넣어야 한다.

## 화면과 주소

| 주소 | 내용 |
|---|---|
| `/` | 배너, 탭, 전체 글 |
| `/posts/` | 첫 화면과 같은 전체 글. `?tag=`, `?q=` 로 고른 상태를 담는다 |
| `/posts/글-주소/` | 글 머리, 논문 정보, 본문, 목차, 소개, 연재와 인접 글 |
| `/categories/vision/`, `/categories/llm/` | 분류 탭 |
| `/tags/태그/` | 전체 글에서 그 태그를 고른 화면으로 이동 |
| `/series/` | 연재 이름, 편수와 시작 날짜 |
| `/index.xml` | 전체 글 RSS |
| `/slides/이름/` | 전체 화면 발표자료 |
| `/404.html` | 없는 주소 안내와 최근 글 |

홈은 최대 1192px 폭의 3·2·1열 격자다. 메뉴는 모든 화면에서 탭 한 줄(`tabs.html`)뿐이다. 첫 화면, 전체 글, 분류는 윗부분(`front.html`)이 같고, 탭을 누르면 `data-tab-body` 안의 목록만 바뀐다. 분류 탭은 공개된 글이 있는 항목만 표시한다. 태그 단추는 탭 줄의 「+ 태그」를 눌러야 펼쳐지고, 접으면 고른 태그만 남는다. 그 탭의 글에 붙은 태그만 표시하고, 여러 개를 고르면 하나라도 가진 글이 모두 나온다. 탭과 겹치는 넓은 태그는 `hugo.yaml` 의 `broadTags` 에 적어 단추와 글 끝에서 뺀다. 연재는 메뉴와 홈에 표시하지 않고, 연재에 속한 글의 아래에만 이어지는 글 목록으로 나온다.

본문은 최대 680px 폭이다. 글 머리에 분류와 논문 정보를 두고 글 끝에 전체 태그를 표시한다. 넓은 화면에서는 오른쪽 목차 눈금을 사용하고 좁은 화면이나 자바스크립트가 꺼진 환경에서는 접이식 목차를 사용한다. 기본 테마는 기기 설정을 따르며 수동 선택은 `joo-study:theme`에 저장한다.

검색은 글 제목과 논문 원제, 저자, 학회, 발표 연도, 종류, 요약, 본문, 태그와 연재를 대상으로 한다. 띄어 쓴 낱말을 모두 포함하는 글을 지금 보는 목록에서 바로 걸러 낸다. 글 화면에서 검색하면 전체 글로 이동한다.

## 파일 안내

| 파일 | 역할 |
|---|---|
| `hugo.yaml` | 주소, 이름, 작성자, 소개, 분류와 KaTeX 설정 |
| `layouts/baseof.html` | 공통 화면과 건너뛰기 링크 |
| `layouts/home.html`, `layouts/page.html` | 홈과 글 화면 |
| `layouts/section.html`, `layouts/taxonomy.html`, `layouts/term.html` | 글과 분류 목록 |
| `layouts/_partials/` | 카드, 글 머리, 논문 정보, 목차, 연재와 탐색 |
| `layouts/_shortcodes/` | 글 속 영상과 발표자료 카드 |
| `layouts/_markup/` | 그림, 표, 인용, 코드와 수식 렌더링 |
| `assets/css/main.css`, `assets/css/reading.css` | 공통 배치와 읽기 화면 |
| `assets/js/site.js` | 테마, 메뉴, 복사와 목차 |
| `assets/js/list.js`, `layouts/home.json` | 탭, 태그, 검색과 색인 |
| `static/images/brand/` | 배너, 표지, 글쓴이 그림과 OG 그림 |
| `static/favicon-16.png`, `static/favicon-32.png`, `static/apple-touch-icon.png` | 브라우저와 홈 화면 아이콘 |
| `archetypes/posts.md`, `archetypes/paper.md` | 개념 정리와 논문 정리 초안 |
| `data/moved.yaml` | 옛 주소와 이동할 주소 |
| `.github/workflows/hugo.yml` | 빌드와 배포 |

`params.intro`는 검색 엔진에 보이는 첫 화면 설명이고, `params.footerNote`는 값이 있을 때만 맨 아래에 표시한다. `params.now`는 값이 있을 때만 표시한다. Hugo 버전을 올릴 때 내장 KaTeX와 CSS 버전 및 무결성 값을 함께 확인한다. 현재 CSS는 0.18.4다.

## 옛 주소와 배포

홈을 빌드할 때 `layouts/_partials/moved.html`이 `data/moved.yaml`에 있는 각 주소의 이동용 HTML을 만든다. 자바스크립트가 켜져 있으면 쿼리와 해시도 전달한다. 기존 포트폴리오는 `/portfolio/` 아래로, 기존 `/blog/` 주소는 현재 블로그로 연결한다. 이동용 주소는 새 글에 사용하지 않는다.

`main` 브랜치에 올리면 GitHub Actions가 빌드하고 배포한다. 진행 상태는 저장소의 Actions 탭에서 확인한다.
