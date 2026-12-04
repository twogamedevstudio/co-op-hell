# 협동 게임 지옥

로컬 2인용 WebGL 게임의 현재 버전입니다. 관문 30종, 관문별 게임 화면 튜토리얼,
세 관문을 잇는 왕좌 보스, 상점·NPC·유물·공동 소모품, 플레이 판정 개선 사항을 포함합니다.
검은 WASD와 Space, 지팡이는 방향키와 마우스 왼쪽 버튼을 사용합니다.

## 빌드와 확인

저장소 루트에서 Python 3와 Node.js 18 이상으로 실행합니다. 의존성 설치는 필요 없습니다.

    python3 work/hellsite/build.py
    node work/fair-relay-check.cjs
    node work/audit-boss-play.cjs

Windows에서 Python 명령은 `python`을 사용하세요. 플레이 파일은
`work/hellsite/dist/index.html`이고, 데스크톱 브라우저에서 열면 됩니다.

게임 기믹과 HUD는 `work/hellsite/src/`에 있습니다. `run.js`는 원정·상점·NPC,
`fusion-boss.js`와 `fusion-fair.js`는 왕좌전, `minis.js`와 `arcade-*.js`는
미니게임 조작과 판정을 담습니다. `art/`에는 빌드가 참조하는 이미지·음악·글꼴이 들어 있고,
게임 화면의 음악·글꼴 크레딧에서 출처와 라이선스를 확인할 수 있습니다.

## 클라우드 Codex 첫 작업

현재 버전을 기준으로 빌드와 두 검증 스크립트를 실행하고, 30종 관문과 왕좌전이 등록되는지
확인하세요. 결과와 관련 파일 위치를 한국어로 정리한 뒤 이후 변경을 이 상태에서 이어가세요.
