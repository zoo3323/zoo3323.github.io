# Joo's study

공부한 것을 쌓아 두는 블로그. Hugo 로 만들고 GitHub Pages 에 올린다. 주소: <https://zoo3323.github.io/>
포트폴리오는 <https://zoo3323.github.io/portfolio/> (다른 저장소)에 있다.

테마 없이 이 저장소의 `layouts/`·`assets/` 가 모양을 정한다. 포트폴리오와 같은 타공판 벽, 고리, 포스트잇, 검은 테두리 단추를 쓴다.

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
topics: ["머신러닝"]   # 주제: 글마다 하나(많아야 둘)
series: ["연재 이름"]  # 연재: 순서대로 읽을 글 묶음. 없으면 []
tags: ["softmax", "수식"]
summary: "목록에 보일 한두 줄 요약"
math: true             # 수식을 쓰면 true
toc: true              # 목차
```

### 주제

주제는 `content/topics/<주제>/_index.md` 로 정한다. 지금 있는 것(임시, 바꿔도 된다): 수학, 머신러닝, 딥러닝, 컴퓨터 비전, LLM, 개발 도구.

```yaml
# content/topics/컴퓨터-비전/_index.md  (폴더 이름은 주제 이름의 띄어쓰기를 - 로, 영어는 소문자로)
title: "컴퓨터 비전"
description: "검출, 분할, 영상 처리"   # 포스트잇에 적히는 한 줄
tone: "#d4f2e1"                       # 포스트잇 색
weight: 40                            # 놓이는 순서
```

글 머리말에는 `topics: ["컴퓨터 비전"]` 처럼 `title` 그대로 적는다. 폴더가 없는 주제를 적으면 주제 쪽은 생기지만 색·설명 없이 나온다.
주제를 지우거나 이름을 바꾸면 그 주제를 단 글의 머리말도 함께 고친다.

### 연재

글 머리말에 `series: ["연재 이름"]` 만 적으면 된다. 같은 이름을 단 글이 쓴 날짜 순으로 1편, 2편… 이 되고, 글 끝에 연재 목차가 붙는다.
연재 쪽의 설명을 따로 두고 싶으면 `content/series/<연재-이름>/_index.md` 에 `description` 을 적는다.

### 글 속 서식

- 그림: `![대체 글](그림.png "그림 아래 설명")`. 설명(따옴표 안)이 있으면 그림 아래에 붙는다.
- 수식: 머리말 `math: true` 뒤 `$...$`(줄 안), `$$...$$`(따로 한 줄). 빌드할 때 KaTeX 로 그린다(브라우저 스크립트 없음).
- 코드: ```` ```python ```` 처럼 언어를 적으면 색이 들고, 위에 언어 딱지와 복사 단추가 붙는다.
- 표, 각주(`[^1]`), 인용(`>`)은 마크다운 그대로.
- 메모 상자: `> [!NOTE]`(메모), `> [!TIP]`(팁), `> [!WARNING]`(주의) 를 첫 줄에 쓰면 포스트잇 상자가 된다.

## 쪽 구성

| 주소 | 내용 |
|---|---|
| `/` | 소개 카드·검색, 기록 현황, 연재, 최근 글, 주제 포스트잇, 태그 |
| `/posts/` | 모든 글(해마다 묶음, 12개씩 쪽 넘김), 주제로 좁히기 |
| `/topics/`, `/topics/<주제>/` | 주제 포스트잇, 주제별 글 |
| `/series/`, `/series/<연재>/` | 연재 목록, 연재 글 순서대로 |
| `/tags/`, `/tags/<태그>/` | 태그(많이 쓴 순), 태그별 글 |
| `/archives/` | 보관함(해·달) |
| `/search/` | 검색(`index.json` 을 브라우저에서 찾음) |
| `/index.xml` | RSS (주제·연재·태그마다도 있음) |

## 손볼 곳

| 파일 | 하는 일 |
|---|---|
| `hugo.yaml` | 제목, 맨 위 한 줄(`params.description`), 첫 화면 소개(`params.intro`), 메뉴, KaTeX CSS 버전 |
| `assets/css/main.css` | 모든 모양. 색은 맨 위 `:root` 에 `light-dark(밝은, 어두운)` 으로 한 번씩 |
| `assets/js/site.js` | 밝은/어두운 바꾸기, 코드 복사, 옆 목차 |
| `assets/js/search.js` | 검색 |
| `layouts/` | 쪽 틀(`home`, `page`=글, `section`=글 목록, `taxonomy`·`term`=주제·연재·태그, `archives`, `search`, `404`) |
| `data/moved.yaml` | 옛 주소 옮김(아래) |
| `static/fonts/` | 제목 글꼴 Do Hyeon(OFL, 포트폴리오와 같은 파일) |

Hugo 를 올리면 `hugo.yaml` 의 `params.katex.version` 도 Hugo 에 든 KaTeX 버전에 맞춘다(0.172.3 → 0.18.4). 다르면 아래첨자·분수가 깨진다.

## 옛 주소

`data/moved.yaml` 에 적은 옛 주소마다 빌드가 새 주소로 바로 넘기는 작은 HTML 을 만든다.

- 포트폴리오: 예전에는 사이트 맨 위(`/about/`, `/pocketpet/privacy` …)에 있었다. 지금은 `/portfolio/…`. 이력서·앱 장터·앱 안에 옛 주소가 걸려 있으니 지우지 않는다.
- 블로그: 예전 주소 `/blog/…` → 지금 주소.

이 경로들(`about`, `resume`, `work`, 앱 이름, `blog`)은 블로그 글·쪽 주소로 쓰지 않는다. 그 밖의 없는 주소는 404 쪽이 포트폴리오로 옮겼다고 알리고 새 주소를 짐작해 보여 준다.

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
