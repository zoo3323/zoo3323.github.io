# Joo's study

공부한 것을 쌓아 두는 블로그. Hugo 로 만들고 GitHub Pages 에 올린다. 주소: <https://zoo3323.github.io/>
포트폴리오는 <https://zoo3323.github.io/portfolio/> (다른 저장소)에 있다.

테마 없이 이 저장소의 `layouts/`·`assets/` 가 모양을 정한다. 가운데 한 단의 담백한 블로그이고, 포트폴리오와는 제목 글꼴(Do Hyeon)·검은 테두리 단추·옅은 종이색 바탕만 같다. 색은 회색 단계와 형광펜(레몬) 하나뿐이다. 위계는 글자 크기, 굵은 선(2px 검정)·가는 선(1px 회색), 간격, 실제로 센 숫자(글 수·날짜)로 만든다. 레몬은 평소에 "지금 있는 곳"(메뉴·탭의 지금 쪽) 한 곳에만 칠한다. 배치는 발행처형 기술 블로그(첫 화면 = 발행처 머리 → 분류 탭 → 카드 격자, 글 = 왼쪽 소개 · 가운데 본문 680px · 오른쪽 목차)를 참고했다. 사이트·단락 이름과 자리표시는 Do Hyeon, 글 제목·소제목은 고딕 굵게.

## 처음 받을 때

```bash
git clone https://github.com/zoo3323/zoo3323.github.io.git
```

Hugo extended **0.172.3** 이 필요하다(배포 워크플로와 같은 버전).

## 새 글 쓰기

```bash
hugo new posts/글-주소/index.md
```

`content/posts/글-주소/` 폴더가 생기고 주소는 `/posts/글-주소/` 가 된다. 글은 `index.md` 에 쓰고, 그림은 같은 폴더에 넣어 붙인다.
서식 예시는 `content/posts/softmax-cross-entropy/` 에 있다.

머리말:

```yaml
title: "글 제목"
date: 2026-12-16T12:00:00+09:00
draft: true            # 다 쓰면 false 로 바꾸거나 지운다(초안은 사이트에 올라가지 않는다)
tags: ["머신러닝", "수식"]   # 태그: 주제 낱말 몇 개
series: ["연재 이름"]  # 연재: 순서대로 읽을 글 묶음. 없으면 []
summary: "목록에 보일 한두 줄 요약"
math: true             # 수식을 쓰면 true
toc: true              # 목차
```

### 태그

글을 묶는 큰 갈래도 태그로 한다(예: 머신러닝, 딥러닝, 컴퓨터 비전, LLM, 수학, 개발 도구). 이름은 적은 그대로 나온다(대문자로 바꾸지 않음).

### 연재

글 머리말에 `series: ["연재 이름"]` 만 적으면 된다. 같은 이름을 단 글이 쓴 날짜 순으로 1편, 2편… 이 되고, 글 끝에 연재 목차가 붙는다.
연재 쪽의 설명을 따로 두고 싶으면 `content/series/<연재-이름>/_index.md` 에 `description` 을 적는다.

### 글 속 서식

- 그림: `![대체 글](그림.png "그림 아래 설명")`. 설명(따옴표 안)이 있으면 그림 아래에 붙는다.
- 수식: 머리말 `math: true` 뒤 `$...$`(줄 안), `$$...$$`(따로 한 줄). 빌드할 때 KaTeX 로 그린다(브라우저 스크립트 없음).
- 코드: ```` ```python ```` 처럼 언어를 적으면 낱말 굵기·회색으로 강조되고, 위 띠에 언어 이름과 복사 단추가 붙는다. ```` ```python {title="train.py"} ```` 처럼 쓰면 언어 대신 파일 이름이 보인다.
- 표, 각주(`[^1]`), 인용(`>`)은 마크다운 그대로.
- 메모 상자: `> [!NOTE]`(메모), `> [!TIP]`(팁), `> [!WARNING]`(주의) 를 첫 줄에 쓰면 테두리 상자가 된다.
- 머리말 `cover: "그림.png"`(이 폴더의 파일)는 카드 썸네일과 공유 미리보기(og:image)가 된다. 비우면 본문의 첫 그림, 그것도 없으면 제목 글자로 만든 흑백 자리표시가 쓰인다. 썸네일은 가로:세로 2:1 로 잘리므로(도표 SVG 는 자르지 않고 통째로) 중요한 것은 가운데에 둔다.
- 머리말 `summary` 는 목록의 요약과 글 제목 아래 한 줄 소개로 쓴다. `toc: true` 이고 소제목이 셋 이상이면 목차가 붙는다.
- 고친 날은 git 기록에서 읽는다(머리말 `lastmod` 를 쓰면 그것이 먼저). 쓴 날과 하루 넘게 차이 나면 글 머리와 끝에 보인다.

## 쪽 구성

| 주소 | 내용 |
|---|---|
| `/` | 발행처 머리(표지, 이름, 소개, `요즘`, 글 수·마지막 글·태그·연재 수, RSS), 분류 탭(전체·글 많은 태그 넷·보관함·바깥 링크), 최근 글 9편 카드(글 1편이면 넓은 카드 하나, 2편이면 2단, 3편부터 3단), 3편 이상 모인 태그 단락(셋까지), 연재 |
| `/posts/` | 모든 글 카드 격자(18개씩 쪽 넘김) |
| `/tags/`, `/tags/<태그>/` | 태그 모음과 태그마다 글 제목, 태그별 글 |
| `/series/`, `/series/<연재>/` | 연재 모음(메뉴에는 없음, 첫 화면·바닥·글 안의 연재 링크로 들어감), 연재 글 순서대로 |
| `/archives/` | 보관함(해마다 날짜·제목) |
| `/search/` | 검색(`index.json` 을 브라우저에서 찾음) |
| `/index.xml` | RSS (태그·연재마다도 있음) |

## 손볼 곳

| 파일 | 하는 일 |
|---|---|
| `hugo.yaml` | 제목, 설명(`params.description`), 메뉴, KaTeX CSS 버전. **직접 채울 곳**: `params.intro`(첫 화면 소개 두세 문장), `params.now`(요즘 공부하는 것, 비우면 숨김), `params.footerNote`(바닥 소개, 비우면 description) |
| `assets/css/main.css` | 모든 모양. 색은 맨 위 `:root` 의 여덟 개(`light-dark(밝은, 어두운)`)뿐 |
| `assets/js/site.js` | 밝은/어두운 바꾸기, 코드 복사 |
| `assets/js/search.js` | 검색 |
| `layouts/` | 쪽 틀(`home`, `page`=글, `section`=글 목록, `taxonomy`·`term`=태그·연재, `archives`, `search`, `404`). 카드는 `_partials/card.html`·`cards.html`·`thumb.html`, 분류 탭은 `tabs.html`, 목록 쪽 머리는 `_partials/page-head.html`, 끝 마감은 `list-end.html`, 글 한 항목은 `post-item.html`, 코드 상자는 `_markup/render-codeblock.html` |
| `data/moved.yaml` | 옛 주소 옮김(아래) |
| `static/fonts/` | 제목 글꼴 Do Hyeon(OFL, 포트폴리오와 같은 파일) |

Hugo 를 올리면 `hugo.yaml` 의 `params.katex.version` 도 Hugo 에 든 KaTeX 버전에 맞춘다(0.172.3 → 0.18.4). 다르면 아래첨자·분수가 깨진다.

## 옛 주소

`data/moved.yaml` 에 적은 옛 주소마다 빌드가 새 주소로 바로 넘기는 작은 HTML 을 만든다.

- 포트폴리오: 예전에는 사이트 맨 위(`/about/`, `/pocketpet/privacy` …)에 있었다. 지금은 `/portfolio/…`. 이력서·앱 장터·앱 안에 옛 주소가 걸려 있으니 지우지 않는다.
- 블로그: 예전 주소 `/blog/…` → 지금 주소.

이 경로들(`about`, `resume`, `work`, 앱 이름, `blog`, `portfolio`)은 블로그 글·쪽 주소로 쓰지 않는다. 그 밖의 없는 주소는 404 쪽이 포트폴리오로 옮겼다고 알리고 새 주소를 짐작해 보여 준다.

## 로컬에서 미리 보기

```bash
hugo server -D        # -D: 초안도 보여 준다
```

브라우저에서 <http://localhost:1313/> 를 연다. 저장하면 바로 고쳐진다.

## 올리기

```bash
git add .
git commit -m "글: 제목"
git push
```

`main` 에 올리면 GitHub Actions 가 빌드해 1~2분 뒤 사이트에 반영된다(저장소의 Actions 탭에서 진행 상황을 볼 수 있다).
