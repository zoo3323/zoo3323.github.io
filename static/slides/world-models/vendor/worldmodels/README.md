# 논문 웹판 데모 자료

Ha & Schmidhuber 2018 「World Models」 웹판(https://worldmodels.github.io, 저장소 github.com/worldmodels/worldmodels.github.io)에서 가져왔다. 웹판의 글과 그림은 CC BY 4.0 이다(출처를 밝히면 써도 된다). 둠 화면은 VizDoom 환경의 게임 화면이다.

| 파일 | 원본 위치 | 하는 일 |
|---|---|---|
| deeplearn.0.3.10.js, b64tool.js | demo/lib | 브라우저에서 신경망 계산(WebGL) |
| carvae/carrnn/doomvae/doomrnn.min.js | demo/models | 학습된 V·M 가중치(압축) |
| model.js | demo/model.js | V 의 디코더, M 의 한 걸음 계산, 자동차 C(가중치 포함) |
| brains.js | demo/doomrnn_demo.js 에서 배열만 뽑음 | 둠 꿈속에서 진화시킨 C 두 개(t115, r130) |
| shots/*.png, shots.js | demo/cardata, demo/doomdata | 실제 화면 64×64 와 그 화면의 z 평균 |
| ../../media/wm/*.mp4 | assets/mp4 | 논문 웹판 영상 |
