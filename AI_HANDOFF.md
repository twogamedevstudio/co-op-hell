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
node work/audit-gate-input.cjs
```

빌드가 만든 `work/hellsite/dist/index.html`을 데스크톱이나 모바일 브라우저에서 엽니다. **게임 시작**은 현재 마녀 원정입니다. **옵션 → 미니게임 선택**에서 변신 연습과 기존 30개 관문·왕좌 보스 원정을 열 수 있습니다.

모바일 모드는 `(pointer: coarse) and (hover: none)`일 때만 적용됩니다. 화면 크기나 개별 터치 여부로 모드를 바꾸지 않으며, 마우스가 기본인 터치스크린 PC는 키보드 모드를 유지합니다. 마녀 원정에서 왼쪽 1P와 오른쪽 2P가 각각 ✥ 조이스틱과 ①·② 행동 버튼을 씁니다. [터치 입력과 조작 기호](work/hellsite/src/touch-controls.js)는 포인터별 이동·행동을 [공통 입력](work/hellsite/src/app.js)의 키보드 유지 상태와 합칩니다. [터치 레이아웃](work/hellsite/src/touch-controls.css)은 경기장 양옆에 조작 공간을 확보하고 모바일 모드의 세로 화면에서만 회전을 안내합니다.

마녀 원정은 타이틀에서 바로 인트로를 시작합니다. 각 관문은 안내 카드에서 **시작**을 누르면 성문이 열리고, 아웃트로로 바로 이어지는 최종 결계 승리를 제외하면 결과 연출 뒤 성문이 닫힙니다. 연습과 결계 재도전에도 같은 연출을 사용하며, 닫힌 관문에서 타이틀로 돌아갈 때는 반복하지 않습니다. 성문은 `Esc`나 건너뛰기 버튼으로 넘길 수 있고, 동작 줄이기 설정에서는 즉시 전환됩니다. 성문이 열리는 동안 누른 키는 계속 누르고 있으면 플레이가 시작될 때 유지 입력으로만 적용됩니다. 창이 포커스를 잃으면 성문 연출이 끝난 뒤 일시정지합니다.

최종 결계에서 **옵션 → 현재 판 봉인 (테스트)**을 누르면 정면의 판 하나를 실제 봉인과 같은 순서로 닫습니다. **결과 테스트**는 켤 필요가 없습니다. 원정에서는 세 판이 닫히면 검과 지팡이가 돌아와 마녀를 함께 공격하고, 성문 연출 없이 아웃트로가 이어집니다. 인트로와 같은 자동 넘김, `Space`/`Enter`, `Esc`를 사용합니다. **TO BE CONTINUED...**에서는 **타이틀로**를 누릅니다. 아웃트로 그림은 `work/hellsite/art/v3/outro/`의 `outro-witch-shock.webp`와 `outro-witch-flee.webp`를 빌드에서 읽으며, 검과 지팡이는 그림 양쪽 아래에서 게임 모델로 표시됩니다.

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
- **미친 폭주 광차**: 1P `D`, 2P `←`로 탑승하면 3인칭으로 자동 순항합니다. 같은 방향 키를 함께 눌러야 선로 변경·가속·감속이 됩니다. 틈에 금빛 도약 표식이 켜지면 `SPACE`+`ENTER`로 함께 뛰어넘습니다(0.36초 이내 어긋난 입력과 미리 누른 채 유지하는 입력도 인정). 전반에는 각 캐릭터 아래에 필요한 키가 표시되며, 곡괭이·망치는 첫 바위에서 1P의 분쇄 조작도 표시합니다. 일반 몬스터는 어느 쪽이든 격파할 수 있고, 금빛·민트 표식이 붙은 유령 해골은 각자 한 번씩 맞혀야 쓰러집니다. 후반에는 두 선로를 막는 바위에 이어 틈과 습격이 나오므로 선로와 공격 예고를 읽어야 합니다. 화살표 선로에서 `S`+`↓`를 눌러 정차를 확인하면 키를 놓아도 멈춥니다. 놓친 정차는 하트 하나를 잃고 다시 시도할 수 있습니다. 회전 결계에서는 같은 규칙으로 짧은 선로를 두 번 달려 한 방문에 봉인을 깰 수 있으며, 판이 돌아도 주행 상태를 보존합니다.
- **펄펄 대장간**: 바닥 화살표가 각자의 새 손잡이와 이동한 타격 원까지 안내합니다. 손잡이에서 1P `A/D`, 2P `←/→`를 같은 방향으로 눌러 모루판을 돌리고, 표식에서 두 키를 놓습니다. 지나쳤다면 안내 방향으로 함께 되돌립니다. 자기 색 원에 들어서면 테두리가 밝아집니다. 원 안에서 행동 키로 타격하다가 원이 옮겨지면 따라가 마저 단조합니다. 60초 안에 세 번, 회전 결계에서는 같은 규칙으로 더 짧게 두 번 단조합니다.
- **지하 감옥**: 60초 안에 **룬 사다리 → 쇠사슬 길 → 간수 야바위** 순서로 열쇠를 하나씩 얻어 철문을 엽니다. 현재 과제와 다음 과제가 화면에 표시됩니다. **룬 사다리**의 연결은 모두 보입니다. 각자 자기 쪽 룬에 다가가 연결된 다섯 쌍을 누릅니다. 틀리면 잠깐 쉬고 다시 누릅니다. **쇠사슬 길**은 문 앞에서 시작하는 각자의 색 선을 도착점까지 걷습니다. 길을 벗어나면 마지막 마디에서 이어갑니다. **간수 야바위**에서는 떠도는 간수 중 아무 간수에게 2P가 행동 키를 써서 열쇠 든 간수를 밝히고, 1P가 금빛 간수를 한 번 잡습니다. 간수들이 계속 돌아다니며 섞이는 동안 진짜를 눈으로 따라가 2P가 잡습니다. 틀리면 다시 금빛으로 드러나고 섞입니다. 회전 결계에서는 룬 세 개씩 중 두 쌍, 짧은 길과 네 간수로 같은 순서와 규칙을 플레이합니다.
- **캠페인 보상과 변신**: 보스 이전 관문에서 승리하면 두 도구가 모두 `+1` 강화(최대 `+3`)된 뒤 한 플레이어가 강화 수치를 유지한 채 변신합니다. 실패하면 전경에서 두 물건이 떨리는 동안 마녀가 번갈아 바라본 뒤 한 플레이어를 변신시키고 다음 관문으로 진행합니다.
- **형태별 입력 일관성**: `HellFormTools.inputFor` 기준 `pickaxe`·`crystal`은 `0.25초` 차징 후 해제(`charge`), `shield`·`lantern`·`torch`는 유지(`hold`), `sword`·`wand`·`rope`·`hammer`·`bucket`·`barrel`·`key`는 단발 입력(`tap`)으로 통일됩니다(1P 6계열 × 2P 6계열 = 36조합, `bellows`는 진열 전용).
- **마녀와 회전 결계**: `demo-models-3d.js`의 `witchRig`/`witchAnchors`와 `witch-dialogue.js`의 라이브 SVG 초상화·표정(`expression`)·시선(`gaze`)이 연동됩니다. 플레이 중에는 각 판에 맞춰 확대하고, 마녀의 예고부터 결계 전체를 보여 준 뒤 다음 플레이 위치로 돌아옵니다. 모션 감소 설정에서는 카메라가 이동하지 않고 구도만 전환됩니다. 회전 결계(90초 활성 시간 공유)는 회전 후 `1.2초` 카운트다운 뒤 키 재입력 잠금 없이 즉시 조작이 재개되며, 실시간 저주는 진행도와 강화 수치를 유지한 채 `setForms`로 실제 형태 규칙을 교체합니다. 보스 패배 시 **결계 재도전**(형태·강화 보존)과 **처음부터 다시**를 제공합니다.
