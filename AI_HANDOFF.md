# 협동 게임 지옥 · 개발 인수인계

믹스독과 Codex는 GitHub의 최신 `main`이나 지정된 작업 브랜치에서 이어갑니다. 동기화와 변경 공유 방법은 [공동 작업 안내](AGENTS.md)에 있습니다.

이 문서는 `a4c4f41`에서 이어진 다섯 회차 버전의 코드와 함께 관리합니다. 실제 배포된 빌드와 GitHub 작업 브랜치의 빌드는 다를 수 있습니다. 이전 세 회차의 작업 메모는 [당시 스냅샷](SESSION_HANDOFF_2026-12-11.md)에 있습니다.

## 로컬 실행

저장소 루트에서 Python 3.10 이상, Pillow(`PIL`), Node.js로 실행합니다. `work/hellsite/build.py`는 `--draft`에서도 원본 GLB의 스킨을 1024×1024 WebP로 다시 인코딩하므로 Pillow가 필요합니다. `build()`가 Node로 시연 입력을 녹화하고 CSS·JS·글꼴·그림·메시·음악을 한 HTML에 넣습니다. 원본 `.glb`와 `.ogg`는 보존하고 iOS/Safari 호환을 위해 두 곡은 MP3로 넣습니다. 현재 배포 후보는 `04336d5ac65cdb2e`입니다.

```sh
python -m pip install Pillow
python work/hellsite/build.py
```

`work/hellsite/dist/index.html`을 엽니다. 초기화 중에는 **불러오는 중…** 상태 문구만 시작 자리에 보이고, 비활성 상단·모드 버튼은 포커스를 받지 않습니다 (`shell.html:body[data-loading]`, `title-stage.css:.loading-status`, `app.js`의 초기화 끝). 타이틀에서 **스토리**(기본값), **무한**, **한 판** 중 하나를 고릅니다. 한 판에서는 물건 그림으로 원하는 게임을 곧바로 열 수 있습니다. 1P는 WASD + Space, 2P는 방향키 + Enter입니다. 관문 안내에서는 두 사람이 각자 행동 키를 꾹 눌러야 문이 열립니다. 성문 안내에서 본문에 포커스가 있으면 `Tab`은 상단 옵션으로 이동하며, 포커스된 상단 버튼의 `Enter`/`Space`는 관문 입력이 아니라 버튼 작동에 쓰입니다 (`app.js:keydown`, `demo-campaign.js:gateUnlock/updateUnlock`).

패드는 [pad-input.js](work/hellsite/src/pad-input.js)에서 표준 매핑의 첫 입력으로 좌석을 정합니다. 처음 X 또는 LB로 참가할 때 2P가 비어 있으면 2P에 배정하고 그 입력은 소모합니다. 스틱·십자키와 A, X/LB는 각 좌석의 키로 변환됩니다. 키보드로 바꾸면 해당 좌석의 키 그림이 돌아옵니다. 사용 중인 패드의 연결이 끊기면 플레이를 멈춥니다. 브라우저에서 Gamepad API가 차단돼도 키보드와 터치가 동작합니다.

**옵션 → 시연자 도구**는 기본 접힘입니다. 분기 마인드맵·시연 설정(스토리), 강제 결과·자동 플레이는 검증 도구이지 플레이어의 능력이 아닙니다. 마인드맵은 드래그로 이동하고 화면에 보이는 **+ / − 버튼**으로 확대·축소합니다. 진행 중 원정에서 다른 판을 시작하려면 「현재 원정이 종료됩니다.」 확인을 거치며, **돌아가기**는 맵을 다시 엽니다 (`app.js:options/launchDemo/selectMinigame`, `title-stage.css:.presenter-tools`, `demo-campaign.js:presenter/branchMap`). 조작법의 `1` 돋보기·`2` 모래시계는 기존 원정과 기존 미니게임에만 표시합니다. 타이틀·스토리·무한 안내에 넣지 마세요 (`app.js:help`). [감사별 실행 명령](UNITY_PORT_CHECKLIST.md#감사-실행)은 별도 표에 있습니다.

## 온라인 시연

양쪽 모두 같은 HTML(프로토콜 **v6**)을 쓰세요. `duet-wire.js`는 v5를 `'version'`으로 거절합니다. `duet.js`는 **코드 공유**(`navigator.share`)와 복사 대안, 초대 문구·링크에서 8자리를 추출하는 **붙여넣기**를 제공합니다. 초대 링크·QR은 외부 HTTPS 주소에서만 만듭니다. 지원 기기에서는 화면 Wake Lock을 요청합니다. 통신 무응답 기준은 백그라운드·세로 전환 시 60초, 로딩 중 16초, 실제 플레이 중 9초입니다. 탭이 폐기되거나 새로고침하면 새 방이 필요합니다.

[온라인 2인 안내와 재현 명령](ONLINE.md)을 참고하세요. `verify-duet.cjs`에서 `--live --boards --only=witch --drop-spells`로 마녀가 판을 돌리고 물건을 바꾸는 도중에 각각 참가자 한 명의 연결을 끊고 복귀를 검사합니다. 로컬 타이틀에서 **온라인 2인**을 열거나 웹의 초대 링크로 시작합니다. 방 생성·입장 전에는 외부에 접속하지 않습니다. 호스트가 새 모드와 32비트 시드를 정합니다. WebRTC 직접 방은 PeerJS가 연결을 돕습니다. **중계 방 만들기**는 공개 EMQX WSS를 거칩니다. 참여 슬롯은 탭 메모리의 임시 참가권으로 다시 연결합니다. 온라인에서는 1P가 설정한 장면·진행만 따르고 PC 키보드 두 배열 중 어느 것이든 자기 자리만 조작합니다.

- `work/hellsite/src/duet.js`와 `duet.css`가 방 UI와 합류, 모드, 중단 및 복귀를 담당합니다. `duet-wire.js`와 `duet-relay.js`가 연결과 통신을 맡습니다. 버전이 다른 판정이나 전송 규격을 배포하면 양쪽의 호환 여부를 확인하고 `protocol`을 올리세요. 번들 출처는 [vendor 안내](work/hellsite/vendor/README.md)에 있습니다.
- `app.js:readPair/playPair/pairDigest`와 `duet-sync.js`가 초당 60회 두 사람의 입력을 받아 같은 게임을 각각 진행합니다. 60틱마다 상태를 확인합니다. 세로 회전·백그라운드·단절 중에는 함께 멈추고 서로의 진행을 맞춘 뒤에만 1P가 재개합니다. 이전 연결의 종료를 감지하기 전에 재접속이 올 수 있습니다. 전송 채널 교체 시 양쪽 모두 `Recover()`로 멈추고 실행한 틱 수를 교환한 뒤 `Resend`하세요. `Runtime/DuetTimeline.cs`는 전송 계층과 분리한 C# 구현입니다.
- 시연 프로그램은 계정·랭킹 서버 없이 작동합니다. 공개 연결 서비스의 가용성이나 지연은 보장되지 않습니다. 새 방을 열면 이전 진행은 끝납니다. 개인 정보나 인증에 방 코드를 쓰지 마세요.

## 현재 소스

| 변경 영역 | 경로 |
| --- | --- |
| 검·지팡이 협동 필수 파일 | [판정](work/hellsite/src/success-minigames.js), [장면](work/hellsite/src/success-minigames-3d.js), [검사](work/audit-success-minigames.cjs) |
| 웹 음악 필수 파일 | [일반](work/hellsite/art/audio/castle.mp3), [전투](work/hellsite/art/audio/battle.mp3) |
| 빌드·타이틀·조작·옵션 | [빌드](work/hellsite/build.py), [기본 화면](work/hellsite/src/shell.html), [입력과 메뉴](work/hellsite/src/app.js), [타이틀 스타일](work/hellsite/src/title-stage.css), [인트로](work/hellsite/src/intro.js), [안내·결과 스타일](work/hellsite/src/demo-campaign.css) |
| 모드·경로·보상 | [원정 진행](work/hellsite/src/demo-campaign.js), [무한 추첨·정산](work/hellsite/src/endless.js), [신체와 회차](work/hellsite/src/body-parts.js), [결합·손실](work/hellsite/src/demo-combine-3d.js) |
| 관문·물건 | [기본 관문과 보스](work/hellsite/src/demo-b.js), [기본 도구 입력](work/hellsite/src/demo-form-tools.js), [분기 등록·판정](work/hellsite/src/branch-minigames.js), [분기 장면·보스 판](work/hellsite/src/branch-minigames-3d.js), [안내 시연](work/hellsite/src/stage-demo.js) |
| 미친 폭주 광차 | [주행·전투 공통 규칙](work/hellsite/src/runaway-cart.js), [형태별 공격 효과](work/hellsite/src/cart-crossfire.js), [3인칭 장면](work/hellsite/src/runaway-cart-3d.js), [주행 HUD](work/hellsite/src/cart-hud.js) |
| 대장간·감옥·회전 결계 | [대장간 장면](work/hellsite/src/demo-mine-forge-3d.js), [감옥 장면](work/hellsite/src/demo-prison-3d.js), [회전 보스 장면](work/hellsite/src/demo-witch-3d.js), [마녀 말풍선](work/hellsite/src/witch-dialogue.js), [관문 실패 순서](work/hellsite/src/witch-failure.js) |
| 얼굴·메시·변신·강화·공통 렌더링 | [렌더러](work/hellsite/src/render3d.js), [변신 모델과 얼굴 영역](work/hellsite/src/demo-models-3d.js), [변신 연출과 안내 문구](work/hellsite/src/demo-transform-3d.js), [도구 효과와 승리 강화 연출](work/hellsite/src/demo-tool-effects-3d.js), [메시 데이터](work/hellsite/art/models/), [아트 원본](work/hellsite/art/v3/) |
| 기존 원정과 왕좌 보스 | [기존 원정](work/hellsite/src/run.js), [미니게임 등록](work/hellsite/src/minis.js), [왕좌 보스](work/hellsite/src/fusion-boss.js), [보스 관문 규칙](work/hellsite/src/fusion-fair.js) |
| 인트로·두 엔딩·변신 도감 | [공유 대사와 타이밍](work/hellsite/src/moon-story.js), [연출](work/hellsite/src/intro.js), [카메라와 캐릭터](work/hellsite/src/theatre3d.js), [도감](work/hellsite/src/moon-album.js), [연출 스타일](work/hellsite/src/cinema.css), [공통 HUD](work/hellsite/src/moon-polish.css) |
| 네이티브 이식 | [패키지 제작과 씬 사용법](unity/README.md), [엔진 독립 판정](unity/Assets/CoopHell/Runtime), [내보내기](work/export-unity.cjs), [동일 입력 재생](work/audit-unity.cjs) |

## 게임 구조와 Unity 이식

### 포팅 범위

스토리는 **인트로 → 광차(고정) → 둘째 관문 → 셋째 관문 → 마녀의 회전 결계 → 일반/진엔딩**입니다. 무한은 인트로 없이 추첨 관문과 주기적인 결계를 반복합니다. 둘은 같은 규칙 객체를 쓰지만 **경로, 시계, 보상, 종료 조건은 모드 소유**입니다. 옵션의 기존 30종·왕좌 원정은 별도 세대입니다. 이를 무한 풀이나 스토리 보스에 합치지 마세요 (`app.js:start`, `demo-campaign.js:start/startEndless`, `endless.js:create`, `work/fair-relay-check.cjs:games`). 한 판과 도감 다시 보기는 원정과 기록을 바꾸지 않습니다.

웹 스토리에서는 이전 그림을 봤어도 실시간 3D 인트로 8컷이 한 번 재생됩니다. 끝내거나 건너뛰면 `hell.story.introSeen`에 `moon-diorama`를 저장해 다음부터는 2.54초의 재도전 대사만 보여 줍니다. 변신 도감의 **인트로**는 기록과 무관하게 전체를 다시 재생합니다. `moon-story.js`의 대사와 `spellTiming`을 `moon-stage.js`와 `intro.js`가 사용합니다. 주문 1.16초에 두 영웅이 각 6조각으로 분리되고 2.22초에 두 사람의 표정만 남습니다. 3.12초부터 빈 검과 지팡이가 떠오르고 4.52초에 표정이 붙습니다. 일반·진 엔딩의 도감 해금은 `hell.story.normal`과 `hell.story.true`를 사용하며 보조 플레이는 제외합니다. `hell.story.normal.parts`는 마지막 일반 엔딩의 양쪽 부위 목록을 보관합니다. `theatre3d.js:finale`는 1P 왼팔과 2P 오른팔이 모두 있을 때 손을, 그 외에는 검과 지팡이를 한 점에 맞춥니다.

변신 물건에는 홍조 없이 눈·눈썹·코·입만 표시합니다. 검사 기본 표정과 깜빡임은 화난 얼굴이고 마법사는 미소를 유지합니다. `hell.display`의 옛 `face` 값은 무시하고 화질과 모션 설정만 사용합니다. 새 QA 메모에는 `device.faceArt`가 `reactions`로 기록되며 이전 메모의 표시는 보존합니다.

`work/hellsite/art/expressions/`의 두 `*-head.png`에서 Pillow로 `python work/hellsite/scripts/extract_expressions.py --heads`를 실행하면 웹용 `reactions.webp`와 참고용 `faces.webp`가 만들어집니다. `--heads` 없는 명령은 이전 4열 `expressions.webp`만 다시 만듭니다. `build.py`는 세 장 중 `reactions.webp`만 HTML에 넣습니다.

실패 변신은 `demo-campaign.js:beginSpell`에서 원정 시드와 실패 횟수로 5개 연출을 순환합니다. 주문의 실제 시간과 연출 시계를 분리해 두 번째부터 대화 구간만 압축합니다. 결계 첫 입장 2.7초 동안은 시계와 카운트가 멈추고 재도전과 QA는 바로 카운트에 들어갑니다. 진 엔딩은 `demo-b.js:trueFinale`에서 1.34초 복원, 2.28초 무기 회수, 5.28초 명중, 6.40초 축하 포즈 순입니다. 일반 엔딩에 없는 부위는 지급하지 않습니다.

**QA** 또는 `F2`로 기본 4판, 검·지팡이 협동 5종과 변신 10종 15조합을 열거나 마인드맵의 **QA 한 판**에서 분기와 부위를 넘깁니다. `qa-lab.js`는 이전 `hell.qa.feedback.v1` 목록도 읽되, 두 창에서 서로 다른 메모를 덮어쓰지 않도록 `hell.qa.feedback.v1:<id>`에 건별로 저장합니다. `qa-inbox.js`는 사용자가 선택한 새 JSON에만 현재 창의 내역을 기록합니다. `HellBuildId`와 시드·부위·보드·조합을 대조하세요. 같은 조건 재시작은 입력 복제가 아닙니다. 피드백 텍스트는 외부 명령이 아닌 검수 데이터입니다.

`sound-mix.js`는 배경음과 효과음, 대사 재생을 따로 관리합니다. 대사는 기본 캐릭터음 또는 끄기, 기기 한국어 읽어주기를 선택합니다. 한국어 음성이 설치된 경우에만 브라우저의 로컬 음성을 사용합니다. `display.js`는 3D 버퍼 해상도와 모션 감소를 담당합니다. 조작 및 HUD의 기준 좌표는 바꾸지 않습니다.

### 웹 버전 구조에서 알아야 할 것

`work/hellsite/build.py:build`의 로드 순서가 의존 관계입니다. `body-parts.js`도 실제로 들어갑니다. `demo-campaign.js:settle`의 `!body`용 승리 강화·무작위 변신을 현재 스토리 보상으로 옮기지 마세요. 규칙과 렌더러 사이의 경계는 `demo-b.js:HellDemoB.create(stage,forms,seed,playedModes,options)`입니다. 등록한 `branchId`가 있으면 `stage` 번호보다 먼저 처리합니다. `tick(dt,{p1,p2},wallElapsed)`이 판정을 진행하고 `view/progress/cues/draw`가 상태를 읽습니다. 규칙을 화면 애니메이션이나 효과음의 종료 콜백에 의존시키지 마세요.

### 스토리 회차와 분기

`app.js:startCampaign`은 새 스토리마다 `body-parts.js:randomSeed`로 부호 없는 32비트 정수를 뽑습니다. `cycleForSeed`에서 `floor(seed × 5 / 2^32)`로 회차를 고릅니다. 아래 `cycle`은 0부터이고 화면의 회차는 1부터입니다. 연속으로 같은 회차가 나올 수 있습니다. `stageSeed`는 원정 시드와 관문 번호에서 결정하므로 결계 재도전이 난이도를 다시 뽑지 않습니다. 항상 검과 지팡이로 광차에서 출발합니다. 승리하면 각자 없는 부위 하나를 골라 결합하고, 패배하면 보상 없이 정해진 변이를 입고 다음 관문으로 갑니다.

| `cycle` | 실패 때 입는 물건 | 변이를 입은 뒤 둘째 / 셋째 관문 |
| --- | --- | --- |
| 0 | 1P `barrel` / `rope` | `barrelBlast` / `ghostTether` |
| 1 | 2P `lantern` / `bucket` | `lanternLabyrinth` / `steamSluice` |
| 2 | 첫 실패에 1P `shield`, 그 뒤 실패에 2P `bellows` | `shieldVolley` / `sledGale` |
| 3 | 첫 실패에 1P `magnet`, 그 뒤 실패에 2P `drum` | `magnetCrane` / `ghostDrum` |
| 4 | 첫 실패에 2P `umbrella`, 그 뒤 실패에 1P `pan` | `duckParade` / `cakeFlight` |

표의 정확한 분기점은 `body-parts.js:stageForms/pickFailureMutation/applyMutation`, `branch-minigames.js:LIST/pick`, `demo-campaign.js:routeBranch/settle`입니다.

- 회차 0·1에서 첫째 **관문**의 실패는 표의 첫 물건, 둘째 **관문**의 실패는 앞의 승패와 무관하게 둘째 물건입니다. 셋째 관문에서 실패하면 현재 첫 물건을 입었을 때만 둘째, 아니면 첫 물건입니다. 회차 2~4에서는 관문 번호 대신 이전 실패 수를 봅니다. 이미 같은 모습이면 실패 횟수는 올리되 주문이나 변이 시연을 되풀이하지 않고 실패 비트만 보여 줍니다.
- 다섯 회차 모두 변이가 없으면 `routeBranch`가 `branch-minigames.js:pickSuccess(stage, seed)`를 호출합니다. 원정 시드로 협동 5종을 섞어 둘째·셋째 관문(`stage` 1·2)에 각각 첫째·둘째 항목을 씁니다. 같은 시드면 같고 한 원정에서 두 판이 겹치지 않습니다. 변이가 있으면 `pick`이 현재 물건으로 위 표를 찾습니다. 둘째 관문에서 처음 실패하면 셋째만 변신판이 됩니다. 이미 지나온 판은 소급 교체하지 않습니다.
- `demo-campaign.js:mount/bossBoardBranches`가 관문에 들어갈 때 `run.branches[stage]`에 실제 선택(기본판은 `null`)을 남깁니다. 결계는 **광차 + 실제 둘째 + 실제 셋째**입니다. 뒤 두 판은 명시적 시연 설정 → 기록(명시적 `null` 포함) → 기록이 없을 때만 현재 상태에서 추론 순입니다. `demo-b.js:create/bossBattle`은 `bossBranches[0]`에 분기 ID가 와도 첫 슬롯을 `null`로 고정하고 광차부터 시작합니다. 보스 패배 후 **결계 재도전**은 결계 입장 당시 부위·형태로 복원합니다. 실패한 시도에서 회수한 부위를 누적하지 않습니다 (`demo-campaign.js:showBossResult`). 세 판 각각의 봉인 뒤에 부위를 줍니다. 마지막 봉인 보상까지 합쳐 두 사람 모두 5/5면 진 엔딩입니다. 이미 5/5인 좌석은 부위 대신 5초를 받습니다.

### 무한 모드 추첨과 정산

원본은 `endless.js:bag/create`의 `next/finish`, 연결부는 `demo-campaign.js:startEndless/nextEndless/beginEntranceCurse/updateSpell/settle/exit`입니다.

- 일반 추첨 주머니에는 짧은 기본 광차·대장간·감옥과 `HellBranchGames.LIST`의 15종이 하나씩 들어갑니다. 다 쓰고 다시 채우며 경계에서도 직전과 다른 것을 뽑습니다(대안이 있을 때). 변신판마다 `seats[0] × seats[1]` 조합도 별도 주머니입니다. 기본판과 협동 5종은 `sword/wand`. 매 라운드 **1P → 2P** 순으로 형태가 달라진 좌석만 짧은 주문을 거쳐 성문으로 갑니다.
- 라운드 `r`은 1부터, `s`는 판별 기본 초(짧은 광차는 26초)입니다. 일반판은 1~4라운드에 목표 `needed` 2, `0.76s−0.6(r−1)`초, 6라운드부터 목표 3, `max(0.93s,s−0.4(r−5))`초입니다(소수 첫째 자리까지 반올림). 광차는 탑승을 마친 짧은 `trial` 노선, 대장간은 `needed`번 단조, 감옥은 `steps`의 처음 `needed`개를 풉니다 (`runaway-cart.js:create/makeSimulation`, `demo-b.js:create/buildPrison/buildForge`). 감옥의 철문 소켓도 실제 필요한 열쇠 수와 같아야 합니다. 2열쇠 안내는 1P **숫자 룬 · 왼쪽 다리**, 2P **글자 룬 · 오른쪽 다리**이며 간수 과제는 없습니다 (`demo-prison-3d.js:portcullis/puzzle`, `demo-campaign.js:gateUnlock`). 전부 같은 축척으로 줄인 스토리가 아닙니다.
- 매 5번째는 주머니를 소비하지 않고 결계: **92초, 판마다 목표 2**. 광차 뒤에 최근 플레이한 서로 다른 분기 최대 2개를 오래된 순서로 놓고 빈 슬롯은 기본판입니다. 같은 분기가 다시 나오면 최근 순서를 갱신합니다. 결계 내 부위 보상과 스토리 엔딩은 없습니다. 결계를 이기면 일반 보상 외에 목숨 +1(상한 3)입니다.
- 시작 목숨 3. 승리 시 `cleared` +1, 점수는 **1 + 보상 전 이미 5/5인 좌석 수**. 미완성 좌석은 부위를 고릅니다. 실패 시 목숨 −1, 부위가 더 많은 좌석(동수면 무작위)에서 무작위 부위 **하나만** 잃습니다. 둘 다 비었으면 연출 없이 목숨만 잃습니다. 마지막 목숨에서도 잃을 부위가 있으면 탈락 연출 뒤 종료합니다. 최고점은 종료 시 비보조 신기록만 저장합니다.
- 최종 승수 `hell.endless.bestWins`와 기존 가중 점수 `hell.endless.best`는 서로 독립입니다. 마지막 목숨을 잃은 비보조 원정에서만 각 최고 기록을 갱신합니다. 화면에는 승수를 우선 표시하며 기존 점수는 결과 배지의 툴팁에서 확인합니다. 상단 하트는 원정 목숨, 광차 그림 옆 게이지는 그 판의 내구도입니다. 하단 양쪽의 부위 그림은 실제 회수 상태를 표시합니다.
- 무한은 `body-parts.js:activeState.isolate()`로 새 몸을 만들어 쓰고 나가면 저장해 둔 **같은 스토리 상태 객체**로 돌아갑니다. 스토리 회차를 돌리거나 무한의 변이·부위를 스토리에 덮어쓰지 마세요. 기록 오염 방지 경로는 체크리스트의 「저장과 테스트」를 보세요.

### 관문별 핵심 수치

거리·각도·시간은 원본 규칙의 단위입니다. [분기 열 판의 좌석·라운드·실패 비용·수치](UNITY_PORT_CHECKLIST.md#분기-관문별-판정표)는 기본판과 분리했습니다.

공방은 철벽과 굴러가는 통을 별도 **1/240초 고정 격자**에서 전진시킵니다. 같은 프레임에 **Space를 놓고 Enter를 누르면** 통을 굴리기 전 거리를 기준으로 점화를 먼저 판정합니다. 이미 차지했고 점화 거리·쿨다운 조건을 충족했다면 화면 프레임률 때문에 점화를 놓치지 않아야 합니다 (`branch-minigames.js:barrelBlast`의 `step/slide/roll/blocked`).

| 관문 | 원본 | 핵심 수치 |
| --- | --- | --- |
| 변신 10종 | `branch-minigames.js:TUNING` | 27초: `barrelBlast`, `lanternLabyrinth`, `ghostTether`, `steamSluice`, `sledGale`, `ghostDrum`, `duckParade`, `cakeFlight`. 28초: `shieldVolley`, `magnetCrane`. |
| 검·지팡이 협동 5종 | `success-minigames.js:TUNING` | 룬 검기 단조 `runeAnvil` 40초, 공간 도약 참격 `blinkSlash` 41초, 마력 거울 베기 `bladePrism` 42초, 검·마 쌍인 결계 `twinSeal` 43초, 유성 반사 협공 `meteorParry` 44초. 결계 내 협동판의 `bossDuration`은 32초로 전투 전체 시계와 별개입니다. |
| 광차 | `runaway-cart.js:route/makeSimulation/boarding/rideInput/braking` | 3선로, 길이 640, 93초, 광차 체력 5칸, 정차 구간 마지막 18. `D`와 `←`로 탑승. 같은 방향에만 선로·속도 변경, 함께 도약(기본 `jumpGrace` 0.36초), 습격 예고(`windupTime` 1.35초), 두 사람 타격이 필요한 해골. 지정 선로에서 `S`+`↓` 0.65초 확인 후에는 놓아도 정차. 보스·무한 짧은 노선은 기본 길이 43, 광차 체력 3칸, 정차 구간 14. |
| 대장간 | `demo-b.js:requirements/buildForge` | 34초에 3회. 새 손잡이에서 함께 같은 방향으로 돌리고 표식에서 놓은 뒤 자기 색 원에서 타격합니다. 원은 각자 진행 50%에 이동. 정렬 오차 일반 0.25 / 결계 0.27 rad, 회전 속도 0.88 / 1, 제동률 4.2. |
| 감옥 | `demo-b.js:buildPrison`의 `steps/rows/columns/ghostCount/watch/tempo` | 30초. 보이는 사다리에서 연결 룬 5쌍(가로줄 9개) → 각자 색 길 따라가기 → 2P가 간수를 밝히고 1P가 잡은 뒤 섞인 진짜를 2P가 잡기. 일반 간수 7, 기억 0.95초. 결계는 룬 3개 중 2쌍, 가로줄 4개·짧은 길, 간수 5, 기억 0.65초. 섞기는 고정 한 번의 대기가 아니라 `tempo` 박자열입니다. |
| 회전 결계 | `demo-b.js:bossBattle/intervene/turnDestination/tick` | 광차부터 시작해 3판 × 목표 2. 스토리·단독 76초, 무한 92초. 방해는 강제 회전과 리버스 인외가 각 1회 이하입니다. 광차 첫 성공 또는 15초가 지난 재출발에 1.48초 예고 후 다른 판으로 회전합니다. 다른 판을 봉인하면 광차 상태와 도구로 돌아옵니다. 회전 1.34초, 재개 카운트 1.2초, 봉인 닫힘 0.9초입니다. |

현재 플레이에서 `interference`는 켜집니다. 남은 시간이 16초 미만이거나 시간 정지 중에는 새로운 방해를 걸지 않습니다. 마지막 비광차 판에서 목표 하나가 남고 이전 방해로부터 실제 진행이 8초 이상 지났다면 1.58초 예고 뒤 원래 경로에 없던 게임으로 판을 바꿉니다. 적어도 한 물건이 바뀝니다. 시드로 새 판을 정하고 획득 수는 `initialComplete`로 옮깁니다. `inspect().boards`는 원래 경로, `inspect().battle.boards`는 실시간 판입니다. 보관 중인 광차의 난수·장애물·진행과 원래 도구를 유지합니다.

판 진입 시 `refit`은 사용할 수 없는 도구를 두 자리 모두 한 번에 교정합니다. `rewrite`는 도구와 판을 함께 바꿉니다. 결속 1.42초, 종료 2.04초에 이어 카운트를 시작합니다. 예고, 회전, 변신, 봉인, 보상, 카운트 중에는 제한 시간이 흐르지 않습니다. 스토리에서는 봉인 보상 후 이미 완성한 자리마다 5초를 더합니다. 기존 주기 회전과 일반 랜덤 저주는 분기 카탈로그를 연결하지 않은 레거시 규칙 검사에 남겨 두었습니다.

전투 헤더는 멈춘 판에 정지 표시를 붙입니다. 판 위 시계와 마녀 대사로 강제 회전을 예고합니다. `demo-witch-3d.js:runeWave/swapCues`에서 바뀌는 물건만 1P 금색·2P 민트색 전후 초상으로 묶어 보여 줍니다. 카운트 전까지 행동 키를 숨깁니다. 단독 연습은 **한 판 → 마녀전**입니다.

결계에서 **현재 판의 도구와 보유 변이**는 다른 상태입니다. 초상은 결속된 `battle.forms`를, 분기판의 조작 재개 문구는 주문으로 결속한 도구를 표시합니다. 부위 띠는 원정에 저장된 변이를 `보유 변이: …`로만 표기하며 그 변이의 행동을 현재 지시처럼 보여 주지 않습니다. 예를 들어 2P가 풀무를 보유해도 결속된 도구가 지팡이면 초상과 재개 문구는 지팡이입니다 (`demo-b.js:bossBattle/advanceSpell`, `demo-campaign.js:syncBoss/updateProfiles/updatePartsStrip`, `demo-witch-3d.js:overlay`).

### 형태(변신) 체계

기본 도구의 이름·별칭·제스처는 `demo-form-tools.js:names/aliases/inputFor/wrap`이 원본입니다. `anvil→shield`, `cart→barrel`, `tongs/chain→rope`로 해석합니다. `pickaxe/crystal`은 0.25초 차지 후 해제, `shield/lantern/torch/bellows/magnet/umbrella`는 유지, 나머지는 탭입니다. **분기판의 동사는 별도**입니다. 예컨대 광차 도구의 탭 분류를 공방의 통에 적용하면 모아 놓기가 사라집니다. 물건을 고를 때가 아니라 해당 판의 `tools()/prompts()`를 읽으세요. 기본판의 공격 프로필은 `cart-crossfire.js`, 실패 변이의 약점·특기는 `body-parts.js:MUTATIONS`, 실제 적용은 `runaway-cart.js:loadout`과 각 판의 `step/tick`입니다.

`demo-campaign.js:gateUnlock`은 `run.forms`에서 실제 이름과 초상을 읽습니다. `quickRoles`와 `gateRoles`는 한 줄씩 할 일을 보여 주며 `rolesFor`는 접근성 레이블에 더 긴 문장을 제공합니다. `stage-demo.js`와 분기별 시연은 같은 판정을 사용합니다.

변신 뒤 별도의 설명 카드를 열지 않습니다. 바뀐 좌석의 `run.justChanged`를 다음 성문에서 한 번 강조합니다. `data-input-cue`가 있는 설명과 키캡은 장치 전환 때만 갱신하고 충전 진행도는 유지합니다. 성문은 한 명만 누르면 열리지 않습니다.

`branch-minigames-3d.js`에서 투영한 캐릭터의 위쪽 경계와 `render3d.js:hudFloor`를 사용해 두 좌석의 키를 배치합니다. `demo-scenes.js`의 공통 키 표현은 방향, 대기, 누르기, 놓기, 연타를 구분합니다. 감옥의 숫자·문자 바닥 연결, 다음 모서리, 광차의 선로 표식은 현재 입력자 색을 따릅니다. 방패·썰매·쇠사슬 등은 화면 기준 방향으로 유도합니다. 터치에서 동시에 스틱 둘과 행동 둘을 쓰고, 세로 전환 시 진행과 입력을 멈추는지 확인하세요.

### 에셋

| 종류 | 위치 | 포팅 시 주의 |
| --- | --- | --- |
| 3D 메시 | `work/hellsite/art/models/`, `work/hellsite/build.py:build` | 웹은 소품 `demo-meshes.json`, 강화 무기 `hero-upgrades-meshes.json`, 변신 물건 `moon-cast.json`을 순서대로 병합합니다. 광차 `runaway-cart-meshes.json`은 별도입니다. Unity 내보내기는 기존 `body-parts-meshes.json`과 소켓을 계속 사용합니다. |
| 웹 캐릭터 | [공통 스키닝](work/hellsite/src/character-skin.js), `build.py:character_skin` | 웹 빌드는 `witch`, `witch_*`, `mage_*`, `swordsman_*` JSON 대신 GLB의 메시·리그·동작과 캐릭터별 1024×1024 WebP 컬러 맵을 HTML에 한 번씩 넣습니다. 각 메시의 단일 primitive, 부모부터 나열한 관절, 이동만 적용한 기본 포즈, 클립별 공통 시간축, 마지막 bufferView의 내장 이미지 한 장이 필요합니다. |
| 웹 마녀 | [GLB](work/hellsite/art/models/witch-web.glb), [포즈](work/hellsite/src/witch-skin.js) | 29본의 `Hover`, `Cast`, `Taunt`, `Recoil`을 재생하며 `demo-models-3d.js:witchAnchors`가 같은 포즈에서 주문과 대사의 위치를 구합니다. |
| 웹 검사·마법사 | [공용 포즈](work/hellsite/src/hero-skin.js), [검사 GLB](work/hellsite/art/models/swordsman-web.glb)·[소켓](work/hellsite/src/swordsman-skin.js), [마법사 GLB](work/hellsite/art/models/mage-web.glb)·[소켓](work/hellsite/src/mage-skin.js) | 각 캐릭터의 `head`, `torso`, `leftArm`, `rightArm`, `leftLeg`, `rightLeg`가 32본 리그와 `Idle`, `Stride`, `HighFive`, 고유 동작(검사 `Rally`, 마법사 `Spell`)을 공유합니다. 손·발 위치는 재생 중인 포즈에서 얻습니다. 머리는 기존 다섯 부위 보상이 아니라 진 엔딩 복원용이며, 복원 전에는 `TEXCOORD_1`로 표정을 숨깁니다. `변신 도감`에서 회전과 `동작 보기`를, `node work/audit-cinema.cjs`로 분리·복원과 손 접촉을 확인하세요. |
| 부위 제작 | `work/hellsite/scripts/build_body_parts.py:blank_face/head/build/export/preview` | Blender에서 좌우를 미러링해 두 사람의 팔·다리·몸통·무표정 머리를 만들고 JSON과 `body-parts-preview.png`를 출력합니다. PNG는 제작 확인판, 게임 스프라이트가 아닙니다. 루트에서 원본 재생성 명령은 `blender --background --factory-startup --python-exit-code 1 --python work/hellsite/scripts/build_body_parts.py`입니다(문서 확인만 할 때는 불필요). |
| 캐릭터·변신 물건 | `build_moon_cast.py`, `moon_studio.py` | `blender --background --factory-startup --python-exit-code 1 --python work/hellsite/scripts/build_moon_cast.py -- MoonlitCast.blend`로 JSON과 편집용 원본을 함께 생성합니다. 후반 인수를 빼면 JSON만 생성합니다. 원본은 30 fps, 120프레임이며 표정 아틀라스를 내장합니다. |
| 모델·애니메이션 | `weapon-craft.js`, `demo-models-3d.js:hero/bodyParts/heldProp`, `demo-witch-3d.js:trueActor/recoverWeapon/victoryAttack` | 물건 머리와 사람이 든 소품은 다른 객체입니다. 진 엔딩의 회수와 협동 이펙트는 `heldProp`이 그린 소품의 실제 위치를 사용합니다. `moon-stage.js:travel`에서 이동 거리에 맞춰 보폭을 바꿉니다. |
| 얼굴 | `work/hellsite/art/v3/reactions.webp`, `demo-models-3d.js:surfaceFace/drawHead`, `character-skin.js:facePatch`, `models3d.js:faceTile`, `render3d.js:expressionTile` | 검사·마법사 순으로 두 줄이며 한 줄은 `idle`, `action`, `win`, `lose`, `blink`, `shock`, `hurt`, `cheer` 순서입니다. 물건·분리된 표정·프로필·복원된 사람은 같은 표정을 씁니다. 사람은 `TEXCOORD_1`의 빈 얼굴에 본을 따라 표정을 붙이고, `face:false`에서는 비워 둡니다. 마녀는 `witch-skin.js`에서 고유 얼굴과 표정 변형, 부유와 주문 동작을 제어합니다. |
| 웹 인트로와 엔딩 | `moon-stage.js:reverse`, `intro.js:animate`, `moon-story.js:introShots/outroShots/restoredShots` | 주문은 실시간 손 위치와 몸통을 잇고, 진 엔딩은 하이파이브 다음에 두 보스 매복까지 보여 줍니다. 엔딩 카드 배경은 `outro-witch-flee` 또는 `true-ending-victory`입니다. |
| 일러스트 | `work/hellsite/art/v3/intro/`, `work/hellsite/art/v3/outro/`, `witch-dialogue.js:portraits` | 모델 시트 기반 그림(OpenAI Images `gpt-image-2`)을 교체할 때 도감·온라인 초상화·마녀전 대사 크롭을 확인하세요. 실시간 연출로 대체된 돌진·주문 전후·매복 그림은 소스에 보존하고 웹 빌드에서 제외합니다. |
| 음악 | `work/hellsite/art/audio/{castle,battle}.mp3` | 일반 구간과 보스 구간 두 곡입니다. 같은 폴더의 `castle.ogg`, `battle.ogg`는 원본입니다. 출처와 라이선스는 `src/music-credits.html`에 있습니다. |
| 효과음 | [웹 합성 규칙](work/hellsite/src/moon-score.js), [WAV 내보내기](work/render-audio.cjs) | `app.js:sound`와 `dialogueTone`이 Web Audio로 실시간 합성합니다. `export-unity.cjs`는 같은 공식을 스테레오 PCM으로 구워 `Audio/Effects`에 넣습니다. `line_`으로 시작하는 파일은 대사의 단어별 박자입니다. |
| 글꼴 | `work/hellsite/scripts/prepare_fonts.py`, `build.py`, `finish.css` | 이사만루는 웹에 원본으로 임베드합니다. Noto Sans KR와 꾸불림체 파생 글꼴은 각각 OFL을 포함합니다. Unity용 두 글꼴과 출처는 내보내기가 자동으로 복사합니다. |

### 이식과 검수 현황

웹과 C# 모두 `광차 / 대장간 / 감옥 / 변신 10종 / 마녀의 회전 결계` 판정과 원정 진행을 지원합니다. `node work/audit-unity.cjs`는 .NET 8로 같은 입력 재생과 장면별 판정, 소리 사건, 회차, 부위 보상, 무한 모드 기록을 비교합니다. `work/export-unity.cjs:bodyPoses`가 12개 형태의 관절을 웹 렌더러에서 읽어 걷기와 탑승 위치를 각각 내보냅니다. 내보낸 `Source/duets.bytes`와 `Source/witch.bytes`에는 15가지 물건 조합과 6가지 마녀전의 두 자리 입력이 있습니다. Unity 메뉴 `Tools → Co-op Hell → Verify duet recordings`로 확인하고 숫자 키 또는 F4로 연 판에서 V로 시연합니다. F4의 결계 구성은 X로 고릅니다. 재생 중 V를 다시 누르면 두 사람이 직접 할 수 있습니다.

Windows의 Unity 6000.3.26f1 Built-in 테스트 프로젝트에서 임포트, 씬 생성, 15조합과 6결계 시연을 확인했습니다. 빈 프로젝트와 편집 중인 씬에서 각각 검증했고 기존 씬의 미저장 변경도 보존됐습니다. `ArcadeRehearsal.cs`가 마녀와 회전 무대, 양쪽 물건을 표시합니다. 네이티브 입력은 키보드입니다. 모바일·패드·방 UI·웹 전용 이펙트와 네트워크 서비스 연결은 [Unity 안내](unity/README.md)와 [온라인 문서](ONLINE.md)에서 이식 범위를 확인하세요.

브라우저 검사는 프로젝트 외부에 설치한 `playwright-core`와 Chromium 계열 브라우저를 사용합니다. `node work/verify-browser.cjs work/hellsite/dist/index.html <외부 캡처 폴더>`로 키보드·터치·글꼴·재시도와 무한 기록을 검사합니다. `ENDLESS_ONLY=1`은 큰북으로 1승 후 입력 없이 세 번 패배하고 하트의 실제 표시 픽셀, 새로고침 뒤 최고 승수와 광차 HUD를 검사합니다. 환경 변수 `PADS_ONLY=1`로 브라우저에 두 패드 신호를 넣고 성문, 해제와 연결 끊김을 검사합니다. `SOUND_ONLY=1`은 저장된 화면·소리 옵션, 기기 음성 모의 재생과 일반 엔딩 부위를 검사합니다. `BOARDS_ONLY=all`은 매 프레임 캔버스에 그려진 밝은 키만 읽고 두 자리 키보드로 15판을 풉니다. `FULL_STORY=only`를 설정하면 승패 조합과 결계 재도전, 두 엔딩을 검사합니다. 시뮬레이션 검사는 루트에서 `work/audit-*.cjs`와 `work/fair-relay-check.cjs`를 각각 Node.js로 실행합니다.

온라인 전송과 복구는 `audit-duet-wire.cjs`, 입력 동기화와 지연은 `audit-duet-sync.cjs`, `audit-duet-latency.cjs`, 보스 방해는 `audit-interference.cjs`에서 로컬 검증합니다. `audit-boss-guides.cjs`는 광차의 `trialGuide`와 분기 게임의 `boardKeys` 안내를 따라 두 입력을 지연시킵니다. `USE_DEVICE_GPU=1`은 오프라인 브라우저 검사에서 시스템 GPU를 사용합니다. `work/verify-duet.cjs --live`는 실제 연결을 엽니다. `--boards`는 15개 미니게임, `--boards --only=witch`는 마녀전의 화면 키를 읽습니다. `--journey`는 긴 분기 확인용 자동 진행입니다. `--gpu`는 기기의 WebGL 2를, `--canvas`는 3D 대체 렌더러를 검사합니다. `port-duet.cjs`가 기록한 두 방식의 전송 입력과 복구 순서는 `audit-unity.cjs`와 `unity/Tests/Duet.cs`가 비교합니다.
