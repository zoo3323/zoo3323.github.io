---
title: '{{ replace (path.Base .File.Dir) "-" " " | title }}'
date: '{{ .Date }}'
draft: true        # 다 쓰면 false 로 바꾸거나 이 줄을 지운다
tags: []
summary: ""        # 목록에 보일 한두 줄 요약(비우면 본문 앞부분)
math: false        # 수식($...$, $$...$$)을 쓰면 true
ShowToc: true
---

본문을 여기에 쓴다. 그림은 이 폴더에 넣고 `![설명](그림.png)` 로 붙인다.
