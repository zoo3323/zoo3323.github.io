---
title: '{{ replace (path.Base .File.Dir) "-" " " | title }}'
date: '{{ .Date }}'
draft: true        # 다 쓰면 false 로 바꾸거나 이 줄을 지운다
series: []         # 연재로 묶을 때 연재 이름 하나. 연재 안의 순서는 쓴 날짜(date) 순
tags: []           # 주제 낱말 몇 개(예: 머신러닝, 수식)
summary: ""        # 목록에 보일 한두 줄 요약(비우면 본문 앞부분)
cover: ""          # 카드 썸네일 그림(이 폴더의 파일 이름). 비우면 본문 첫 그림, 그것도 없으면 제목 글자 자리표시
math: false        # 수식($...$, $$...$$)을 쓰면 true
toc: true          # 목차를 보이려면 true
---

본문을 여기에 쓴다. 그림은 이 폴더에 넣고 `![설명](그림.png "그림 아래에 붙일 설명")` 로 붙인다.
