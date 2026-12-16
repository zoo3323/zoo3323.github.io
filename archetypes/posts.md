---
title: '{{ replace (path.Base .File.Dir) "-" " " | title }}'
date: '{{ .Date }}'
draft: true        # 다 쓰면 false 로 바꾸거나 이 줄을 지운다
topics: []         # 주제 하나(많아야 둘): 수학, 머신러닝, 딥러닝, 컴퓨터 비전, LLM, 개발 도구
series: []         # 연재로 묶을 때 연재 이름 하나. 연재 안의 순서는 쓴 날짜(date) 순
tags: []           # 자잘한 낱말 몇 개
summary: ""        # 목록에 보일 한두 줄 요약(비우면 본문 앞부분)
math: false        # 수식($...$, $$...$$)을 쓰면 true
toc: true          # 목차를 보이려면 true
---

본문을 여기에 쓴다. 그림은 이 폴더에 넣고 `![설명](그림.png "그림 아래에 붙일 설명")` 로 붙인다.
