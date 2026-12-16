# NamJuKim 블로그

Hugo + [PaperMod](https://github.com/adityatelange/hugo-PaperMod) 로 만든 블로그. 주소: <https://zoo3323.github.io/blog/>

## 처음 받을 때

```bash
git clone --recurse-submodules https://github.com/zoo3323/blog.git
```

Hugo extended **0.172.3** 이 필요하다(배포 워크플로와 같은 버전).

## 새 글 쓰기

```bash
hugo new posts/글-주소/index.md
```

`content/posts/글-주소/` 폴더가 생긴다. 글은 `index.md` 에 쓰고, 그림은 같은 폴더에 넣어 `![설명](그림.png)` 로 붙인다.
수식(`$...$`, `$$...$$`)을 쓰려면 머리말에 `math: true` 를 둔다. 서식 예시는 `content/posts/softmax-cross-entropy/` 를 보면 된다.

## 초안

새 글은 머리말이 `draft: true` 로 시작한다. 초안은 사이트에 올라가지 않는다. 공개하려면 `draft: false` 로 바꾸거나 그 줄을 지운다.

## 로컬에서 미리 보기

```bash
hugo server -D        # -D: 초안도 보여 준다
```

브라우저에서 <http://localhost:1313/blog/> 를 연다. 저장하면 바로 고쳐진다.

## 올리기

```bash
git add .
git commit -m "글: 제목"
git push
```

`main` 에 올리면 GitHub Actions 가 빌드해 1~2분 뒤 사이트에 반영된다(저장소의 Actions 탭에서 진행 상황을 볼 수 있다).
