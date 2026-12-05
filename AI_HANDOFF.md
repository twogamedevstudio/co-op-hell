# 협동 게임 지옥 · 개발 인수인계

믹스독과 Codex는 GitHub의 최신 `main`이나 지정된 작업 브랜치에서 이어갑니다. 동기화와 변경 공유 방법은 [공동 작업 안내](AGENTS.md)에 있습니다.

아래 소스 지도는 웹 프로토타입 v8 배포 커밋 `83e8d483868db20b8bb97ea2d522063afcf711be`에서 작성했고, 이후 광차 조작·대장간·감옥 재설계·변신 안내·강화 연출 변경을 반영했습니다.

## 로컬 실행

Python 3와 Node.js 18 이상을 사용합니다. 별도 패키지 설치 없이 저장소 루트에서 실행합니다. macOS·Linux에서는 `python3`를 사용해도 됩니다.

```sh
python work/hellsite/build.py
node work/fair-relay-check.cjs
node work/audit-boss-play.cjs
node work/audit-witch-battle.cjs
node work/audit-form-relay.cjs
node work/audit-prison-keys.cjs
node work/audit-runaway-cart.cjs
```

빌드가 만든 `work/hellsite/dist/index.html`을 데스크톱 브라우저에서 엽니다. **게임 시작**은 현재 마녀 원정입니다. **옵션 → 미니게임 선택**에서 변신 연습과 기존 30개 관문·왕좌 보스 원정을 열 수 있습니다. 옵션의 **1인칭 구간 연습**은 광차 후반 전투로 바로 이동합니다.

## 현재 소스

| 변경 영역 | 경로 |
| --- | --- |
| 빌드·타이틀·조작·옵션 | [빌드](work/hellsite/build.py), [기본 화면](work/hellsite/src/shell.html), [입력과 메뉴](work/hellsite/src/app.js), [타이틀 스타일](work/hellsite/src/title-stage.css), [인트로](work/hellsite/src/intro.js) |
| 원정·15종 변신·관문 규칙 | [원정 진행과 후보 목록](work/hellsite/src/demo-campaign.js), [관문과 보스 판정](work/hellsite/src/demo-b.js), [물건별 입력과 규칙 선택](work/hellsite/src/demo-form-tools.js) |
| 미친 폭주 광차와 1인칭 | [주행·충돌·외부 시점 전투](work/hellsite/src/runaway-cart.js), [두 조준점과 약점 판정](work/hellsite/src/cart-crossfire.js), [장면](work/hellsite/src/runaway-cart-3d.js), [주행 HUD](work/hellsite/src/cart-hud.js), [조준 HUD](work/hellsite/src/cart-aim-hud.js) |
| 대장간·감옥·회전 결계 | [대장간 장면](work/hellsite/src/demo-mine-forge-3d.js), [감옥 장면](work/hellsite/src/demo-prison-3d.js), [회전 보스 장면](work/hellsite/src/demo-witch-3d.js), [마녀 말풍선](work/hellsite/src/witch-dialogue.js), [관문 실패 순서](work/hellsite/src/witch-failure.js) |
| 얼굴·메시·변신·강화·공통 렌더링 | [렌더러](work/hellsite/src/render3d.js), [변신 모델과 얼굴 영역](work/hellsite/src/demo-models-3d.js), [변신 연출과 안내 문구](work/hellsite/src/demo-transform-3d.js), [도구 효과와 승리 강화 연출](work/hellsite/src/demo-tool-effects-3d.js), [메시 데이터](work/hellsite/art/models/), [아트 원본](work/hellsite/art/v3/) |
| 기존 원정과 왕좌 보스 | [기존 원정](work/hellsite/src/run.js), [미니게임 등록](work/hellsite/src/minis.js), [왕좌 보스](work/hellsite/src/fusion-boss.js), [보스 관문 규칙](work/hellsite/src/fusion-fair.js) |

기본 조작은 1P WASD·Space, 2P 방향키·Enter입니다. 광차 외부 시점은 1P W·S 가속·감속과 2P ←·→ 선로 전환을 사용하고, 끊긴 선로에서 SPACE 표지가 켜질 때 Space를 누르면 점프합니다. 1인칭에서 1P는 W·S로 화면 아래쪽의 가로 슬래시 띠를 움직여 Space로 베고, 2P는 방향키로 조준해 Enter로 쏩니다. 이 구간의 속도 조절은 Q·E, 선로 전환은 Page Up·Page Down 또는 I·K입니다.

대장간은 60초 동안 세 개를 완성합니다. 매번 작업대 위 카드에 표시된 광석 세 개를 교대로 넣습니다. 1P는 왼쪽 금색 광석을 Space로, 2P는 오른쪽 민트색 광석을 Enter로 집고 자기 작업대 자리에서 같은 키로 넣습니다. 순서가 틀려도 들고 있던 광석은 잃지 않습니다. 기본 단조는 2P가 금빛 온도에서 불을 끄고, 1P가 무작위로 표시되는 첫 굽은 곳과 반대편을 차례로 친 뒤, 2P가 물통 자리에서 다시 눌러 담그는 방식입니다. 과열되면 식힌 뒤 다시 달궈야 합니다. 회전 보스의 대장간에서도 순서와 들고 있는 광석은 판이 멈춘 동안 유지됩니다.

지하 감옥은 60초를 공유하고, 세 게임을 무작위 순서로 한 번씩 이겨야 합니다. 도깨비 야바위는 어느 쪽이든 유령을 쳐 열쇠를 드러내고, 섞인 뒤 열쇠를 든 유령을 다시 칩니다. 맞물림 금고는 1P가 금빛 홈에 맞추고 2P가 민트 타이밍에 두 번 핀을 꽂습니다. 통통 성벽 격파단은 1P가 발사하고 2P가 ↑·↓로 높이를 맞춰 두 번 터뜨립니다. 광산·대장간·감옥 모두 승리할 때 두 도구가 한 단계씩 강화됩니다(최대 +3).

실패 변신은 관문별로 고정됩니다. 광차 실패는 1P 곡괭이/밧줄, 대장간 실패는 2P 풀무/양동이, 감옥 실패는 1P 방패/나무통을 번갈아 적용합니다. 이미 예정된 형태라면 다른 형태를 고릅니다. 스포트라이트만 무작위이며 다음 관문으로 바로 진행합니다.

| 형태 | 광차 | 대장간 | 감옥 (유령 / 금고 / 성벽) |
| --- | --- | --- | --- |
| 곡괭이 | 더 먼 거리에서 걸기 | 광석 떼기, 굽은 곳에 걸어 놓으며 펴기 | 걸기 / 30°씩 돌리기 / 장전 후 다시 눌러 발사 |
| 밧줄 | 가장 먼 거리에서 던지기 | 더 먼 광석 집기, 달굴 때 걸고 금빛에 당기기 | 눌렀다 떼어 먼 유령 잡기 / 22.5°씩 당기기 / 감은 뒤 다시 눌러 발사 |
| 풀무 | 빠른 바람 발사 | 광석을 빨아들여 내보내기, 불 한 번에 ¼, 새 바람으로 담그기 | 바람 불기 / 모았다 떼어 핀 꽂기 / 모았다 떼어 폭발 |
| 양동이 | 느리고 넓은 물 발사 | 눌렀다 떼어 퍼 담고 붓기, 한 번에 ¼ | 물 뿌리기 / 채운 뒤 기울여 핀 꽂기 / 넓게 폭발 |
| 방패 | 짧고 넓게 밀기 | 꾹 눌러 광석 받치기, 금빛에 잠깐 눌러 펴기 | 멈추기 / 눌러 돌리고 다시 눌러 고정 / 준비 동작 뒤 포탄 밀기 |
| 나무통 | 좁고 길게 돌진 | 담아 나르고 넓은 자리에서 꺼내기, 한쪽을 굴려 펴기 | 밀기 / 30°씩 굴리기 / 준비 동작 뒤 포탄 던지기 |

회전 보스의 각 판은 시작할 때 정해진 규칙, 기본 검·지팡이 조작과 입장 시 강화 수치를 유지합니다. 변신은 외형과 초상만 바꾸므로 장전·투사체·핀 타이밍도 유지됩니다. 실제 회전과 3·2·1 카운트다운 동안 판이 멈춥니다.
