---
title: "softmax와 cross entropy 계산하기"
date: 2026-12-16T12:00:00+09:00
draft: false
categories: ["개념 정리"]
series: ["블로그 서식 예시"]
tags: ["머신러닝", "분류", "손실 함수", "softmax", "예시"]
summary: "로짓을 확률로 바꾸고 정답 클래스의 확률로 손실을 계산한다."
math: true
toc: true
---

이 글은 블로그 서식을 확인하려고 둔 예시 글이다. 내용은 분류 모델에서 흔히 쓰는 softmax와 cross entropy의 표준 정의다.

## softmax

클래스가 $K$ 개인 분류 모델이 마지막 층에서 실수 벡터 $z = (z_1, \dots, z_K)$ 를 내놓는다고 하자. 이 값을 **로짓(logit)** 이라고 부른다. softmax는 로짓을 합이 1인 확률 분포로 바꾼다.

$$
\operatorname{softmax}(z)_i = \frac{e^{z_i}}{\sum_{j=1}^{K} e^{z_j}}, \qquad i = 1, \dots, K
$$

모든 로짓에 같은 상수 $c$ 를 더해도 결과가 같다. 그래서 구현할 때는 $c = -\max_j z_j$ 를 더해 지수가 너무 커지지 않게 한다[^stable].

![로짓 (2.0, 1.0, −1.0)이 softmax를 거쳐 확률 (0.705, 0.259, 0.035)이 되는 막대그래프](softmax.svg "로짓 (2.0, 1.0, −1.0)에 softmax를 적용한 결과")

## cross entropy

정답 분포가 $y$, 모델이 낸 분포가 $p$ 일 때 cross entropy는 다음과 같다.

$$
H(y, p) = -\sum_{i=1}^{K} y_i \log p_i
$$

정답이 클래스 $c$ 하나뿐인 one-hot이면 $H = -\log p_c$ 가 된다. 정답 클래스의 확률이 1에 가까울수록 손실이 0에 가까워진다.

### 손으로 계산해 보기

| 클래스 | 로짓 $z_i$ | $e^{z_i}$ | 확률 $p_i$ |
|:--:|--:|--:|--:|
| 0 (정답) | 2.0 | 7.389 | 0.705 |
| 1 | 1.0 | 2.718 | 0.259 |
| 2 | −1.0 | 0.368 | 0.035 |

정답이 클래스 0이면 반올림하기 전 확률로 계산한 손실은 $-\log 0.7053845 \approx 0.349$ 다.

## 파이썬으로 구현

```python
import numpy as np


def softmax(z: np.ndarray) -> np.ndarray:
    """마지막 축을 따라 softmax를 계산한다. 최댓값을 빼서 넘침을 막는다."""
    z = z - z.max(axis=-1, keepdims=True)
    e = np.exp(z)
    return e / e.sum(axis=-1, keepdims=True)


def cross_entropy(logits: np.ndarray, target: int) -> float:
    """정답 클래스 번호 target에 대한 cross entropy 손실."""
    p = softmax(logits)
    return float(-np.log(p[target]))


logits = np.array([2.0, 1.0, -1.0])
print(softmax(logits).round(3))   # [0.705 0.259 0.035]
print(round(cross_entropy(logits, 0), 3))  # 0.349
```

실제 학습 코드에서는 softmax와 log를 따로 계산하지 않고 log-sum-exp로 한꺼번에 계산하는 함수(예를 들어 PyTorch의 `torch.nn.functional.cross_entropy`)를 쓰는 편이 수치적으로 안정하다.

## 정리

- softmax는 로짓을 확률 분포로 바꾼다.
- cross entropy는 정답 클래스에 준 확률이 낮을수록 커진다.
- 구현할 때는 최댓값 빼기 또는 log-sum-exp로 넘침을 막는다.

[^stable]: $\dfrac{e^{z_i + c}}{\sum_j e^{z_j + c}} = \dfrac{e^c e^{z_i}}{e^c \sum_j e^{z_j}}$ 이므로 $e^c$ 가 약분된다.
