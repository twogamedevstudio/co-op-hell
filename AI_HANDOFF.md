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

빌드가 만든 `work/hellsite/dist/index.html`을 데스크톱 브라우저에서 엽니다. **게임 시작**은 현재 마녀 원정입니다. **옵션 → 미니게임 선택**에서 변신 연습과 기존 30개 관문·왕좌 보스 원정을 열 수 있습니다.

## 현재 소스

| 변경 영역 | 경로 |
| --- | --- |
| 빌드·타이틀·조작·옵션 | [빌드](work/hellsite/build.py), [기본 화면](work/hellsite/src/shell.html), [입력과 메뉴](work/hellsite/src/app.js), [타이틀 스타일](work/hellsite/src/title-stage.css), [인트로](work/hellsite/src/intro.js) |
| 원정·15종 변신·관문 규칙 | [원정 진행과 후보 목록](work/hellsite/src/demo-campaign.js), [관문과 보스 판정](work/hellsite/src/demo-b.js), [물건별 입력과 규칙 선택](work/hellsite/src/demo-form-tools.js) |
| 미친 폭주 광차 | [주행·전투 공통 규칙](work/hellsite/src/runaway-cart.js), [형태별 공격 효과](work/hellsite/src/cart-crossfire.js), [3인칭 장면](work/hellsite/src/runaway-cart-3d.js), [주행 HUD](work/hellsite/src/cart-hud.js) |
| 대장간·감옥·회전 결계 | [대장간 장면](work/hellsite/src/demo-mine-forge-3d.js), [감옥 장면](work/hellsite/src/demo-prison-3d.js), [회전 보스 장면](work/hellsite/src/demo-witch-3d.js), [마녀 말풍선](work/hellsite/src/witch-dialogue.js), [관문 실패 순서](work/hellsite/src/witch-failure.js) |
| 얼굴·메시·변신·강화·공통 렌더링 | [렌더러](work/hellsite/src/render3d.js), [변신 모델과 얼굴 영역](work/hellsite/src/demo-models-3d.js), [변신 연출과 안내 문구](work/hellsite/src/demo-transform-3d.js), [도구 효과와 승리 강화 연출](work/hellsite/src/demo-tool-effects-3d.js), [메시 데이터](work/hellsite/art/models/), [아트 원본](work/hellsite/art/v3/) |
| 기존 원정과 왕좌 보스 | [기존 원정](work/hellsite/src/run.js), [미니게임 등록](work/hellsite/src/minis.js), [왕좌 보스](work/hellsite/src/fusion-boss.js), [보스 관문 규칙](work/hellsite/src/fusion-fair.js) |

기본 조작은 전 구간 **1P WASD + Space**, **2P 방향키 + Enter**입니다.
- **미친 폭주 광차**: 1P `D`, 2P `←`로 탑승하면 3인칭으로 자동 순항합니다. 같은 방향 키를 함께 눌러야 선로 변경·가속·감속이 됩니다. 틈 근처에서는 `SPACE`와 `ENTER`를 함께 눌러 도약합니다(0.36초 이내 어긋난 입력과 미리 누른 채 유지하는 입력도 인정). 중반부터는 다가오는 몬스터의 공격 예고를 보고 각자의 행동 키로 공격하거나 선로를 바꿔 피합니다. 일반 몬스터는 누구나 격파할 수 있고, 금빛·민트 표식의 해골은 각 플레이어가 한 번씩 맞혀야 쓰러집니다. 화살표 선로에서 `S`+`↓`를 눌러 정차를 확인하면 키를 놓아도 멈춥니다. 놓친 정차는 하트 하나를 잃고 다시 시도할 수 있습니다. 회전 결계는 더 짧은 선로를 쓰며, 판이 돌아도 주행 상태를 보존합니다.
- **펄펄 대장간**: 각자 색 손잡이에서 1P `A/D`, 2P `←/→`를 같은 방향으로 눌러 모루판을 돌리고, 표식에서 두 키를 놓습니다. 표식을 지나치면 화살표 방향으로 함께 되돌려 걸림쇠에 맞춘 뒤 놓습니다. 맞춰진 표식이 가로막이 없는 바닥의 새 타격 원 두 곳을 열면 각자 자기 색 원에서 단조합니다. 가끔 아래 화덕은 1P가 부채질하고 위 물통은 2P가 원거리로 기울입니다. 열 관리는 단조를 돕지만 필수가 아니고, 방치해도 진행도가 깎이지 않습니다. 60초 안에 세 번, 회전 결계에서는 같은 규칙으로 두 번 단조합니다.
- **지하 감옥**: 60초 안에 순서와 상관없이 세 과제를 풀어 문의 열쇠구멍 세 개를 채웁니다. **간수 야바위**는 2P가 간수 근처에서 진짜를 밝힌 뒤 1P가 금빛 간수를 잡으면 시작합니다. 둘씩 자리를 교대하는 동안 진짜를 눈으로 따라가고, 교대가 끝나면 2P가 선택합니다. 틀리면 진짜를 잠깐 다시 보여 주고 섞습니다. **룬 사다리**는 가운데 안개가 교차선을 가립니다. 힌트가 알려 주는 첫 교차의 위치와 횟수로 위·아래 교차를 번갈아 머릿속에 그린 뒤, 양쪽에서 이어진 룬을 누릅니다. 틀리면 룬만 잠시 잠깁니다. **쇠사슬 길**은 문 앞에서 나타나는 각자의 색 선을 도착점까지 걷습니다. 모서리에서는 여유 있게 방향을 바꿀 수 있고, 길을 벗어나면 마지막 마디에서 이어갑니다. 회전 결계에서는 간수 4명과 교대 2회, 룬 2쌍과 적은 교차, 더 짧은 길로 같은 규칙을 플레이합니다.
- **캠페인 보상과 변신**: 보스 이전 관문에서 승리하면 두 도구가 모두 `+1` 강화(최대 `+3`)된 뒤 한 플레이어가 강화 수치를 유지한 채 변신합니다. 실패하면 전경에서 두 물건이 떨리는 동안 마녀가 번갈아 바라본 뒤 한 플레이어를 변신시키고 다음 관문으로 진행합니다.
- **형태별 입력 일관성**: `HellFormTools.inputFor` 기준 `pickaxe`·`crystal`은 `0.25초` 차징 후 해제(`charge`), `shield`·`lantern`·`torch`는 유지(`hold`), `sword`·`wand`·`rope`·`hammer`·`bucket`·`barrel`·`key`는 단발 입력(`tap`)으로 통일됩니다(1P 6계열 × 2P 6계열 = 36조합, `bellows`는 진열 전용).
- **마녀와 회전 결계**: `demo-models-3d.js`의 `witchRig`/`witchAnchors`와 `witch-dialogue.js`의 라이브 SVG 초상화·표정(`expression`)·시선(`gaze`)이 연동됩니다. 회전 결계(90초 활성 시간 공유)는 회전 후 `1.2초` 카운트다운 뒤 키 재입력 잠금 없이 즉시 조작이 재개되며, 실시간 저주는 진행도와 강화 수치를 유지한 채 `setForms`로 실제 형태 규칙을 교체합니다. 보스 패배 시 **결계 재도전**(형태·강화 보존)과 **처음부터 다시**를 제공합니다.
