# 협동 게임 지옥 · 개발 인수인계

믹스독과 Codex는 GitHub의 최신 `main`이나 지정된 작업 브랜치에서 이어갑니다. 동기화와 변경 공유 방법은 [공동 작업 안내](AGENTS.md)에 있습니다.

이 문서는 `main`의 커밋 `ff5ba21`(모바일 터치 조작 통합) 기준입니다. 웹 버전은 이 시점에서 시연 가능한 상태이며, 다음 작업은 **Unity 1차 포팅**입니다. 웹 버전을 이어서 고칠 때는 아래 「로컬 실행」과 「현재 소스」를, 포팅을 시작할 때는 맨 아래 「Unity 1차 포팅 인수인계」를 먼저 읽으세요.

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

## Unity 1차 포팅 인수인계

### 포팅 범위

포팅 대상은 타이틀의 **게임 시작**으로 들어가는 **마녀 원정** 하나입니다. 흐름은 타이틀 → 인트로(7장) → 미친 폭주 광차 → 펄펄 대장간 → 지하 감옥 → 마녀의 회전 결계 → 승리 연출 → 아웃트로(2장 + `TO BE CONTINUED...`) → 타이틀입니다.

**옵션 → 미니게임 선택**의 기존 30개 미니게임과 왕좌 보스 원정(`run.js`, `minis.js`, `arcade-*.js`, `fusion-boss.js`, `fusion-fair.js`, `lessons.js` 등)은 이전 세대 콘텐츠로, 마녀 원정과 규칙을 공유하지 않습니다. 1차 포팅에서는 제외해도 원정이 완결됩니다. `demo-a.js`는 빌드에 포함되지 않는 파일입니다.

### 웹 버전 구조에서 알아야 할 것

- **단일 HTML**: [빌드 스크립트](work/hellsite/build.py)가 `src/`의 CSS·JS, 글꼴, 그림(`art/v3/**/*.webp`), 메시 JSON, 음악을 한 파일(`work/hellsite/dist/index.html`)에 넣습니다. 모듈 시스템 없이 각 JS가 `window.Hell*` 전역을 등록하며, 로드 순서는 `build.py`의 목록 순서입니다.
- **규칙과 그리기가 분리되어 있습니다.** 규칙 모듈은 DOM 없이 동작하고, `work/audit-*.cjs`와 `work/fair-relay-check.cjs`가 Node에서 같은 규칙 코드를 직접 돌려 검사합니다. 포팅할 때 **규칙 모듈을 사양서로, 감사 스크립트를 기대 동작 목록으로** 쓰는 것이 가장 정확합니다.
- **관문 객체 계약**: `HellDemoB.create(stage, forms, seed, playedModes)`가 관문 하나를 만듭니다(`stage` 0 광차, 1 대장간, 2 감옥, 3 회전 결계). 반환 객체는 `tick(dt, {p1, p2}, wall)`(결과 `'win'`/`'lose'` 또는 없음), `view()`(그리기·HUD용 상태 스냅샷), `progress()`, `setForms(next)`(보스 저주로 형태 교체), `duration`, `draw(ctx, …)`를 가집니다. 형태별 입력 해석은 [`HellFormTools.wrap`](work/hellsite/src/demo-form-tools.js)이 이 객체를 감싸서 처리합니다.
- **결정적 난수**: 관문은 정수 `seed`로 만든 xorshift 난수(`seeded`)만 씁니다. 같은 시드와 같은 입력이면 같은 판이 나옵니다. Unity에서도 같은 생성기를 쓰면 웹 버전과 판 배치를 맞춰 비교할 수 있습니다.
- **시간 단계**: [`HellDemoCampaign.advanceFrame`](work/hellsite/src/demo-campaign.js)이 한 프레임의 경과 시간을 최대 0.05초 단계로 나눠 `tick`을 호출합니다. 키를 한 번 누른 입력(edge)은 첫 단계에서만 소비합니다.
- **입력 형식**: [`app.js`의 `player(n)`](work/hellsite/src/app.js)이 플레이어마다 `{x, y, left, right, up, down, action, held}`를 만듭니다. `x`/`y`는 누르고 있는 방향(대각선은 정규화), `left`~`down`과 `action`은 이번 프레임에 새로 눌린 것, `held`는 행동 키를 누르고 있는지입니다. 1P는 `KeyA/KeyD/KeyW/KeyS/Space`, 2P는 `ArrowLeft/Right/Up/Down`과 `Enter`/`NumpadEnter`입니다.
- **원정 상태 기계**: [`demo-campaign.js`](work/hellsite/src/demo-campaign.js)의 `phase`가 `idle` → `brief`(안내 카드) → `opening`(1.2초 카운트) → `play` → `upgrade`(승리 강화) → `transform`(변신 주문) → 다음 관문 `brief` … → `summary`(결과 카드) 순으로 움직입니다. 안내 카드는 0.32초, 결과 카드는 0.9초 뒤의 새 입력만 받습니다. 성문 연출은 [`gate-intro.js`](work/hellsite/src/gate-intro.js)이며 열림·닫힘 각 약 0.7초입니다.

### 관문별 핵심 수치

수치의 원본은 아래 파일의 상수입니다. 표와 코드가 다르면 코드가 맞습니다.

| 관문 | 원본 | 핵심 수치 |
| --- | --- | --- |
| 광차 | [`runaway-cart.js`](work/hellsite/src/runaway-cart.js) | 선로 3개, 길이 432, 제한 88초, 하트 5, 정차 구간 마지막 18. 도약 입력 허용 오차 0.36초, 몬스터 공격 예고 1.35초. 장애물 배치는 `route()`에 거리순으로 적혀 있고 일부 위치·선로만 시드로 바뀝니다. 종류는 `rock`, `pit`, `monster`, `ward`(유령), `skeleton`(유령 해골, 두 사람 모두 타격), `bolt`입니다. |
| 대장간 | [`demo-b.js` `buildForge`](work/hellsite/src/demo-b.js) | 제한 60초, 3회 단조. 모루판 정지 허용 각도 0.25rad, 타격 진행 50%에서 원 이동(`shiftAt`). 손잡이 후보 자리(`handleSites`)와 타격 원 후보 자리(`spots`)는 좌우 대칭 좌표 목록입니다. |
| 감옥 | [`demo-b.js` `buildPrison`](work/hellsite/src/demo-b.js) | 제한 60초. 룬 5쌍, 사다리 가로줄 9개, 간수 5명(기억 0.85초, 섞기 2.45초). 좌표는 가로 960 기준의 논리 좌표이고 2P 쪽은 `960 - x`로 대칭입니다. |
| 회전 결계 | [`demo-b.js` `bossBattle`](work/hellsite/src/demo-b.js) | 제한 90초, 판 3개 × 봉인 2회 = 6회. 판 방문 시간은 감옥 11.5초, 대장간 17초, 광차는 조건부 22초. 회전 1.34초, 재개 카운트 1.2초, 회전 예고 1.82초, 저주 예고 1.76초. 보스용 간략판은 광차 길이 43·하트 3, 대장간 2회, 감옥 룬 3개 중 2쌍·간수 4명입니다. |

### 형태(변신) 체계

- 시작 형태는 1P `sword`(검), 2P `wand`(지팡이)입니다. 관문별 변신 후보는 `demo-campaign.js`의 `props`와 `failures` 표에 있습니다.
- 플레이 규칙상 형태는 12계열이고, 겉모습만 다른 형태는 `demo-form-tools.js`의 `aliases`로 같은 계열에 묶입니다(`anvil`→`shield`, `cart`→`barrel`, `tongs`·`chain`→`rope`).
- 입력 방식은 계열로 정해집니다: `pickaxe`·`crystal`은 0.25초 모았다 놓기, `shield`·`lantern`·`torch`는 누르고 있기, 나머지는 한 번 누르기.
- 강화 수치는 0~3이며 승리마다 두 플레이어 모두 +1입니다. 변신해도 유지됩니다.
- 광차에서의 형태별 사거리·효과는 [`cart-crossfire.js`](work/hellsite/src/cart-crossfire.js)에 있습니다.

### 에셋

| 종류 | 위치 | 포팅 시 주의 |
| --- | --- | --- |
| 3D 메시 | `work/hellsite/art/models/*.json` | 형식은 `{vertices:[[x,y,z]], faces:[[a,b,c]], colors:["#rrggbb"]}`입니다. **면마다 단색**이고 UV·법선·본이 없습니다. `demo-meshes.json`(변신 소품 15종 + `witch`), `runaway-cart-meshes.json`(광차·레일·바위·몬스터 9종), `hero-upgrades-meshes.json`(검·지팡이 강화 1~3단계). Unity에서는 정점 색 메시로 가져오는 변환기가 필요합니다. |
| 기본 검·지팡이 | [`weapon-craft.js`](work/hellsite/src/weapon-craft.js) | 메시 파일이 아니라 **코드로 만든 도형**입니다. Unity용 모델을 새로 만들거나 이 코드의 도형을 옮겨야 합니다. |
| 애니메이션 | `demo-models-3d.js`, `demo-witch-3d.js`, `runaway-cart-3d.js` 등 | 키프레임 데이터가 없습니다. 모든 움직임(걷기, 공격, 마녀 표정·팔 동작, 카메라)은 시간 함수로 변환 행렬을 계산하는 **절차적 애니메이션**입니다. |
| 캐릭터 얼굴 | `work/hellsite/art/v3/expressions.webp` (2048×1024) | 4열 타일 아틀라스입니다. 1P가 0~3번, 2P가 4~7번 타일을 쓰고 표정별로 고릅니다(`demo-models-3d.js`의 `faceTile`). |
| 일러스트 | `work/hellsite/art/v3/intro/`, `outro/`, `title/`, `demo/`, `cover.webp` | 인트로 9장, 아웃트로 2장(각 1672×941), 타이틀 배경 1장 등. 16:9 또는 3:2입니다. 아웃트로 두 장은 GPT 이미지 모델(`gpt-image-2`)로 인트로 그림을 참조해 생성했습니다. |
| 음악 | `work/hellsite/art/audio/castle.ogg`, `battle.ogg` | 일반 구간과 보스 구간 두 곡입니다. 출처와 라이선스는 `src/music-credits.html`에 있습니다. |
| 효과음 | [`app.js`의 `sound(name)`](work/hellsite/src/app.js) | **음원 파일이 없습니다.** Web Audio로 실시간 합성합니다. Unity에서는 새로 제작하거나 합성 파라미터를 옮겨야 합니다. |
| 글꼴 | `work/hellsite/art/fonts/` | 갈무리11 Regular/Bold(SIL OFL 1.1, `OFL.md`). |

렌더러는 자체 WebGL 구현([`render3d.js`](work/hellsite/src/render3d.js))이며 좌표계는 **오른손 좌표계, +Y가 위, 캐릭터 정면이 +Z**입니다. Unity는 왼손 좌표계이므로 메시와 위치를 옮길 때 한 축을 뒤집어야 합니다. HUD는 DOM/CSS와 2D 캔버스 오버레이를 섞어 그립니다.

### 대사와 화면 문구

- 인트로·아웃트로의 대사, 화자, 장면 이름, 자동 넘김 시간(ms), 그림 ID는 [`intro.js`](work/hellsite/src/intro.js)의 `introShots`와 `outroShots`에 있습니다. 인트로의 「리버스 인외!」 장면에서 용사들이 검과 지팡이로 변합니다.
- 플레이 중 마녀의 변신 주문 대사는 「리버스 인외!」 한 줄뿐입니다([`witch-dialogue.js`](work/hellsite/src/witch-dialogue.js)).
- 안내 카드는 관문 이름, 짧은 한 줄, 키 표시만 남겼습니다. 화면 문구는 의도적으로 최소화했으니 포팅에서 설명 문구를 늘리지 마세요.

### 모바일 조작

- 기기 판별은 `(pointer: coarse) and (hover: none)` 한 번입니다. Unity에서는 터치 기기 여부로 같은 분기를 만들면 됩니다.
- 플레이어마다 8방향 조이스틱 하나와 누르고 있을 수 있는 행동 버튼 하나를 쓰며, 키보드와 같은 입력 상태로 합쳐집니다([`touch-controls.js`](work/hellsite/src/touch-controls.js)). 조이스틱은 반지름의 약 36%를 넘겨야 방향이 입력됩니다.
- 모바일에서는 안내의 키 글자를 ✥(조이스틱)와 ①·②(행동 버튼) 기호로 바꿉니다.

### 권장 포팅 순서 (제안)

1. 입력 계층: 두 플레이어의 `{x, y, 방향 edge, action, held}`를 키보드·터치에서 만드는 부분.
2. 규칙 계층: `runaway-cart.js`, `demo-b.js`(대장간·감옥·보스), `demo-form-tools.js`, `cart-crossfire.js`를 C#으로 옮기고, 감사 스크립트의 검사 항목을 Unity 테스트로 옮겨 웹과 같은 시드에서 같은 결과가 나오는지 확인.
3. 원정 진행: `demo-campaign.js`의 상태 기계, 강화·변신 선택, 성문 연출.
4. 표현 계층: 메시 변환기, 절차적 애니메이션, 카메라(보스전 줌인·줌아웃), HUD.
5. 인트로·아웃트로, 음악, 효과음 제작.

### 확인되지 않은 것

- 모든 플레이 검증은 스크립트로 넣은 키·터치 입력입니다. **사람 두 명이 느끼는 난이도와 재미는 측정되지 않았습니다.** 수치는 스크립트 플레이 기준으로 맞춘 것이라 포팅 후 실제 플레이로 다시 조정해야 할 수 있습니다.
- 실제 휴대폰·태블릿에서의 동작(특히 iOS Safari의 첫 터치 소리 켜기)과 물리 키보드의 동시 입력 한계는 확인하지 못했습니다.
- 초광폭 화면(21:9 이상)에서의 배치는 검증하지 않았습니다.
- 테스트 도구에서 스크립트가 시간 초과로 끊기면 게임의 프레임 루프도 함께 멈추는 현상이 있었습니다. 실제 플레이 경로가 아닌 도구 문제로 판단해 게임 코드는 고치지 않았습니다.

### 배포

웹 버전은 Codex Sites에 정적 사이트로 올립니다. 설정은 `.openai/hosting.json`(`static.directory`가 `dist`)이며, 빌드 결과 `work/hellsite/dist/index.html`을 저장소 루트의 `dist/index.html`로 복사해 배포합니다. 두 `dist` 폴더는 모두 `.gitignore` 대상입니다.
