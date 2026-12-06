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

기본 조작은 전 구간 **1P WASD + Space**, **2P 방향키 + Enter**입니다.
- **미친 폭주 광차**: 출발 시 1P `D`, 2P `←`로 탑승 후 자동 순항합니다. 외부 시점은 두 플레이어가 같은 방향 키(1P `WASD`, 2P `방향키`)를 함께 눌러야 선로 변경·가속·감속이 되고, `SPACE`와 `ENTER`를 함께(0.36초 이내 어긋남 허용) 눌러야 도약합니다. 회전 결계의 광차 시련도 같은 규칙입니다. 1인칭 구간은 선로 변경 없이 각자 조준점(1P 가로로 조금 긴 근접 조준점, 2P 원거리 조준점)을 움직여 `SPACE`/`ENTER`로 공격하며, 적은 공격 전에 준비 동작을 보입니다. 마지막에는 화살표가 흐르는 선로에 맞추고 둘 다 감속 키를 유지해 정차합니다. 적 격파 시 부스트가 걸리고, 충돌 시 하트 1개와 부스트를 잃습니다.
- **펄펄 대장간**: 가로막이 없는 방에서 모루 둘레에 플레이어마다 다른 위치로 새로 뜨는 내 색 타격 원으로 이동해 타격합니다. 타격 도중 불규칙한 간격으로 열 관리가 겹쳐 나옵니다. 아래 화덕이 식으면 1P가 부채질하고, 쇠가 과열되면 2P가 위 물통을 원거리로 조작합니다. 방치하면 타격이 약해지지만 진행도는 깎이지 않습니다. 자기 타격을 끝낸 플레이어는 짝을 도울 수 있으나 혼자서 한 판을 끝낼 수는 없습니다.
- **지하 감옥**: 60초 동안 동시에 열려 있는 세 과제를 풀어 열쇠 3개를 모으며, 과제 하나를 끝낼 때마다 문의 열쇠구멍 세 개 중 하나가 채워집니다. **간수 추적**은 순찰하며 금빛 흔적을 남기는 진짜 간수를 2P가 붙들고 1P가 잡습니다. 가짜를 붙들면 잠시 붙들기를 못 씁니다. **쌍둥이 룬**은 두 플레이어가 표시된 순서대로 룬을 이어 새깁니다. **쇠사슬**은 두 플레이어가 각자 고리를 바깥으로 당겨 함께 장력을 유지합니다. 회전 결계의 감옥 시련은 세 번째 열쇠를 얻는 즉시 완료됩니다.
- **캠페인 보상과 변신**: 보스 이전 관문에서 승리하면 두 도구가 모두 `+1` 강화(최대 `+3`)된 뒤 한 플레이어가 강화 수치를 유지한 채 변신합니다. 실패하면 전경에서 두 물건이 떨리는 동안 마녀가 번갈아 바라본 뒤 한 플레이어를 변신시키고 다음 관문으로 진행합니다.
- **형태별 입력 일관성**: `HellFormTools.inputFor` 기준 `pickaxe`·`crystal`은 `0.25초` 차징 후 해제(`charge`), `shield`·`lantern`·`torch`는 유지(`hold`), `sword`·`wand`·`rope`·`hammer`·`bucket`·`barrel`·`key`는 단발 입력(`tap`)으로 통일됩니다(1P 6계열 × 2P 6계열 = 36조합, `bellows`는 진열 전용).
- **마녀와 회전 결계**: `demo-models-3d.js`의 `witchRig`/`witchAnchors`와 `witch-dialogue.js`의 라이브 SVG 초상화·표정(`expression`)·시선(`gaze`)이 연동됩니다. 회전 결계(90초 활성 시간 공유)는 회전 후 `1.2초` 카운트다운 뒤 키 재입력 잠금 없이 즉시 조작이 재개되며, 실시간 저주는 진행도와 강화 수치를 유지한 채 `setForms`로 실제 형태 규칙을 교체합니다. 보스 패배 시 **결계 재도전**(형태·강화 보존)과 **처음부터 다시**를 제공합니다.
