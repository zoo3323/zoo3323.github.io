-- 로그인 시도 횟수(10분 단위). IP 는 서명한 값으로만 남기고, 지난 기록은 다음 로그인 때 지운다.
CREATE TABLE IF NOT EXISTS tries (who TEXT NOT NULL, span INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (who, span));
