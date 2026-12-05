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

기본 조작은 1P WASD·Space, 2P 방향키·Enter입니다. 광차 외부 시점은 1P W·S 가속·감속과 2P ←·→ 선로 전환을 사용하고, 끊긴 선로에서 SPACE 표지가 켜질 때 Space를 누르면 점프합니다. 1인칭에서 1P는 W·S로 금색 가로 베기 띠를 움직여 Space로 베고, 2P는 방향키로 민트색 조준점을 움직여 Enter로 쏩니다. 현재 형태의 공격 범위가 표시되며, 적은 범위에 들어오기 전부터 예고됩니다. 1인칭의 속도 조절은 Q·E, 선로 전환은 Page Up·Page Down 또는 I·K입니다. 적을 격파하거나 장애물을 안전하게 통과하면 잠시 가속되며, 충돌하면 하트 하나를 잃고 부스트가 해제됩니다.

펄펄 대장간은 60초 동안 원형 모루 위 쇳판을 세 번 쳐 검으로 만듭니다. 모루와 가운데 난간 때문에 1P는 금색 왼쪽, 2P는 민트색 오른쪽만 걸을 수 있습니다. 각자 자기 손잡이에서 1P **Space + A/D**, 2P **Enter + ←/→**를 꾹 눌러 같은 방향으로 돌립니다. 불붙은 곳이 색 표식에 들어오도록 둘 다 방향키를 놓습니다. 늦게 놓으면 지나치므로 다시 맞춰야 합니다. 해당 플레이어가 타격 원으로 달려가 5.4초(+단계당 0.2초) 안에 칩니다. 도구 키를 계속 누른 채 도착해도 타격 동작이 시작됩니다. 양동이는 도착하면 먼저 물을 채우며, 다시 눌러 칩니다. 성공할수록 쇳판이 검 모양에 가까워지고, 헛치거나 식히면 찌그러집니다. 다음 부분을 달구거나 다시 시도할 때도 쇳판의 각도는 유지됩니다. 동작 줄이기 설정에서는 몸체·카메라 흔들림과 불꽃 이동을 줄입니다.

지하 감옥은 60초를 공유하고, 세 게임을 무작위 순서로 한 번씩 이겨야 합니다. 도깨비 야바위는 어느 쪽이든 유령을 쳐 열쇠를 드러내고, 섞인 뒤 열쇠를 든 유령을 다시 칩니다. 맞물림 금고는 1P가 금빛 홈에 맞추고 2P가 민트 타이밍에 두 번 핀을 꽂습니다. 영혼 올가미는 기존 `minis.js`의 `aegis`를 관문용으로 각색했습니다. 검·지팡이·방패는 자기 색 고리에서 도구 키를 새로 누르거나, 키를 누른 채 멈춰 잡습니다. 짝을 기다릴 때도 키를 유지해야 합니다. 두 줄을 잡고 WASD/방향키로 같은 방향을 입력하면 핵이 움직입니다. 각 홈에 접근할 때 주황색 경로가 예고된 뒤 영혼탄이 한 발 지나갑니다. 맞으면 핵 이동이 2.1초 멈추지만 줄과 이미 밝힌 홈은 유지됩니다. 안전한 쪽으로 함께 돌아가는 편이 더 빠릅니다. 홈 두 곳을 차례로 밝히면 열쇠 하나를 받습니다. 광산·대장간·감옥 모두 승리할 때 두 도구가 한 단계씩 강화됩니다(최대 +3).

실패 변신은 관문별로 고정됩니다. 광차 실패는 1P 곡괭이/밧줄, 대장간 실패는 2P 횃불/양동이, 감옥 실패는 1P 방패/나무통을 번갈아 적용합니다. 이미 예정된 형태라면 다른 형태를 고릅니다. 스포트라이트만 무작위이며 다음 관문으로 바로 진행합니다. 풀무는 진열 전용이며 보스도 풀무로 변신시키지 않습니다.

| 형태 | 광차 | 대장간 | 감옥 (유령 / 금고 / 올가미) |
| --- | --- | --- | --- |
| 곡괭이 | 더 먼 거리에서 걸기 | 꾹 눌러 걸고 놓아 내리치기 | 걸기 / 30°씩 돌리기 / 꾹 눌러 걸고 놓아 잠그기 |
| 밧줄 | 가장 먼 거리에서 던지기 | 눌렀다 떼어 넓은 범위에서 채찍질 | 눌렀다 떼어 먼 유령 잡기 / 22.5°씩 당기기 / 눌렀다 떼어 먼 고리 묶기 |
| 횃불 | 사거리가 짧고 폭이 넓은 불꽃 발사 | 불꽃을 모아 놓으면 불꽃 망치 | 불꽃으로 비추기 / 모은 불꽃을 민트 칸에서 놓아 핀 꽂기 / 모았다 놓아 불꽃 고리 잠그기 |
| 양동이 | 느리고 넓은 물 발사 | 한 번 눌러 채우고 다시 눌러 물 망치 | 물 뿌리기 / 채운 뒤 기울여 핀 꽂기 / 채웠다가 다시 눌러 물추로 고리 잠그기 |
| 방패 | 짧고 넓게 밀기 | 타격 원 가까이에서 꾹 눌러 치기 | 멈추기 / 눌러 돌리고 다시 눌러 고정 / 꾹 눌러 고리 유지 |
| 나무통 | 좁고 길게 돌진 | 한 번 눌러 굴러 들어가 치기 | 밀기 / 30°씩 굴리기 / 눌러 굴러 고리에 끼우기 |

회전 보스는 정면 판만 조작하고 90초의 활성 시간을 공유합니다. 실제 회전과 3·2·1 카운트다운 중엔 모든 판과 시간이 멈춥니다. 대장간은 같은 모루에서 타격 두 번, 감옥은 같은 세 게임 중 두 개를 이기면 닫힙니다. 판은 기본 검·지팡이 조작과 입장 시 강화 수치를 유지합니다. 저주는 외형과 초상만 바꾸므로 쇳판 모양, 단조 타이머, 금고 핀 타이밍, 영혼 핵과 홈 진행이 그대로입니다.
