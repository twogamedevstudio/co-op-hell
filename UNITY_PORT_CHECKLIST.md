# Unity 포팅 체크리스트

실제 C# 구현, Editor 가져오기와 재생 검사는 [Unity 안내](unity/README.md)에 있습니다. 이 표는 웹과 교차 대조하는 용도로 사용합니다. 내보낸 폴더에서는 `README.md`가 같은 안내입니다.

[개발 인수인계](AI_HANDOFF.md)는 어떤 경로와 보상을 옮길지, 이 문서는 **같은 입력을 넣었을 때 무엇이 같아야 하는지**를 설명합니다. 아래에서 JS 파일명만 적은 것은 모두 `work/hellsite/src/` 아래입니다. 수치는 별도 표시가 없으면 초, 분기 경기장의 거리는 논리 좌표, 속도는 논리 거리/초, 각도는 rad입니다.

## 새 관문·물건의 등록 계약

| 붙일 곳 | 반드시 제공할 것 |
| --- | --- |
| 등록표 | [`branch-minigames.js`](work/hellsite/src/branch-minigames.js) `meta/LIST`: 고유 `id`, 스토리 슬롯 `stage`, 회차 `cycle`, 좌석별 허용 ID 배열 `seats`, 관문명 `title`, 경로명 `routeName`, 한 줄 `objective`, `icon`, 좌석 순서의 `briefRoles`. `forms`는 직접 쓰는 후보 목록이 아니라 **각 좌석 첫 ID로 만든 기본 쌍**입니다. 허용하는 두 목록의 모든 조합이 실제로 풀려야 합니다. |
| 모드로 진입 | `endless.js:create`는 `LIST`와 `requiredForms(id)`에서 관문·형태 주머니를 만듭니다. 별도 무한 목록을 추가하지 않습니다. 반대로 스토리의 `pick(stage,state)`는 해당 회차·슬롯의 **첫 일치 항목**만 찾습니다. 같은 칸에 두 번째 항목을 넣는 것만으로 새 스토리 경로가 열리지 않습니다. 어떤 실패가 그 판에 이르는지 `body-parts.js:pickFailureMutation`, `demo-campaign.js:routeBranch`와 맞추세요. 한 판은 등록표와 좌석 조합을 사용하고 보상과 기록을 생성하지 않습니다. |
| 규칙 | `branch-minigames.js:factories/create(branchId,incomingForms,seed,options)`: `duration`(양수), `needed`, `boss`, 공유 `audio`를 받습니다. `g`의 `state/forms/random/audio/parts/actor/notice/score`로 구성하고 `step(dt,[p1,p2],celebrating)`, `prompts()`, `auto(mode,mem,after)`, `tools()`, `nextRound()`, `detail()`, `rule`, `verb`를 반환합니다. `auto`도 승패를 써넣지 말고 이동·탭·홀드 의도를 냅니다. `g.score`는 한 목표를 완수했을 때만 부릅니다. |
| 호출자에게 보이는 것 | 같은 `create`가 `tick`(미결이면 `undefined`, 끝이면 `win/lose`), `view`, `progress`, `cues`, `autoInput`, `draw`, `setForms`, `releaseInputs`를 감쌉니다. `view()`의 `state/mission/prompts/tools/sfxEvents`로 HUD와 보스를 그립니다. `setForms`는 완수 수를 보존하되 바뀐 좌석의 사용법·안내·다음 입력을 즉시 교체합니다. 진행 중인 서리 차지·풀무 추진처럼 형태 전용 상태는 `reform(i)`에서 버립니다. 통과 밧줄이 공유하는 줄 장력은 보존합니다 (`steamSluice/sledGale/ghostTether`, `work/audit-branch-minigames.cjs`의 `after setForms` 검사). |
| 물건과 결계 | `branch-minigames.js:primarySeat/requiredForms/matchForms`에 주역을 맞추고 기본 ID를 마녀가 실제로 부여할 수 있게 합니다. 기본 무기 외 새 물건은 `demo-campaign.js:props`, `demo-form-tools.js:names/inputFor`, 모델·아이콘과 해당 판의 동사를 맞추세요. 실패 변이로도 쓸 때만 `body-parts.js:MUTATIONS`에 소유 좌석이 필요합니다. 저주 후보는 단순 문자열이 아닙니다 (`demo-b.js:bossBattle/startFormFixSpell`). |
| 세 장면 | [`branch-minigames-3d.js`](work/hellsite/src/branch-minigames-3d.js) `settings/scenes/draw`는 독립 실전, `drawDemo`는 해당 **형태 쌍**의 짧은 협동 시연(`stage-demo.js:mount`), `drawSector/focusPoint`는 결계 부채꼴 안의 같은 상태·목표·자리 표시입니다. 미궁은 회전한 판의 빛도 변환합니다(`sectorLights`). 실전 규칙을 셋으로 복사하지 마세요. `work/audit-endless.cjs`의 새 ID 검사는 **추첨 확장**의 증거이지 모델·스토리 경로까지 자동 생성된다는 뜻이 아닙니다. |

## 분기 관문별 판정표

독립 스토리판은 **75초, 목표 3회**. 한 라운드 완수 때 `coopCombo`, 다음 배치까지 1.1초, 최종 득점 뒤 1.25초의 마무리입니다. 결계판은 같은 규칙의 **앞 두 라운드**를 쓰므로 아래 표의 세 번째 배치는 나오지 않습니다. 결계의 시간·정지는 부모가 소유하고 이탈 시 현재 판을 보존합니다. 무한의 일반판은 호출자가 시간·목표를 지정합니다 (`branch-minigames.js:defaultDuration/celebrate/finale/create`, `demo-b.js:bossBattle`, `endless.js:create`). 아래 수치는 버프 없는 기본값입니다.

| 규칙 원본 (`branch-minigames.js`) | 1P의 동사 | 2P의 동사 | 라운드 목표와 실패 비용 |
| --- | --- | --- | --- |
| `barrelBlast` 화약통 볼링 | `barrel`: **굴리기**. Space 홀드로 멈춰 8방향 조준·차지, 놓아 발사 | `wand`: **점화**. 통 곁에서 Enter 탭 | 불붙은 통으로 빛나는 금고문을 하나씩 깹니다. 섞은 문 순서, 무방비 → 느린 철벽 → 빠른 철벽. 불 없이 닿으면 불발, 벽·철벽·빗나간 문에서는 불이 꺼져 돌아가 다시 점화합니다. 철벽 너머로 걸어가 발사를 생략할 수 없습니다. |
| `lanternLabyrinth` 반짝 보석 베기 | `sword`: **베기**. 빛 속 핵에 접근해 Space 탭 | `lantern`: **비추기**. Enter 홀드로 빛 유지, 방향으로 조준하거나 정지해 자동 추적 | 어둠에서 떠다니는 핵을 빛으로 멈춰 모두 벱니다. 느린 핵 1 → 빠른 핵 1 → 핵 2. 빛을 놓으면 안 벤 핵은 다시 움직이고 어둠·사거리 밖의 헛베기는 득점 없이 재사용 대기만 소모합니다. |
| `ghostTether` 한 줄에 유령 꿰기 | `rope` 또는 `barrel`: **당기기**. Space 홀드로 둘 사이 줄/도화선을 팽팽하게, 해제로 풀기 | `wand`: **방전**. Enter 탭으로 줄 따라 번개/도화선 점화 | 일반 유령을 **한 줄에 동시에** 1 → 2 → 2마리 꿰어 터뜨립니다. 매번 목표보다 한 마리 더 등장, 마지막엔 빨간 저주 유령도 등장합니다. 부족하면 처치분 부활, 장력이 바닥나면 줄 풀림. 빨강을 쏘면 줄이 끊기고 일반 유령이 흩어집니다. 빨강이 걸렸을 때는 1P가 놓아 털어야 합니다. |
| `steamSluice` 용암 빗장 풀기 | `sword`: **절단**. 북쪽에서 파란 빗장에 Space 탭 | `bucket`은 Enter 탭, `lantern`은 Enter 홀드로 **냉각** | 둘 다 좌우로만 움직입니다. 남쪽 사람이 자기 바로 위 빗장을 식히면 북쪽 사람이 벱니다. 빗장 1 → 2 → 3개를 전부 절단해야 한 점입니다. 용암을 건너 역할을 바꿀 수 없습니다. 열이 돌아오면 다시 식혀야 하고, 뜨거울 때 베면 밀려납니다. 엉뚱한 열에 던지면 물만 낭비합니다. |
| `shieldVolley` 방패 뒤에서 쏘기 | `shield`: **엄호**. Space 홀드로 발 고정, 정지 시 자동 조준, A/D로 방향 전환 | `wand`: **사격**. 표시된 그늘에서 눈이 열릴 때 Enter 연타(매 발은 탭) | 한쪽 포탑 → 반대쪽 → 양쪽이 번갈아 쏩니다. 앞 두 라운드는 체력 3씩, 마지막은 각 2. 올바른 방패·그늘·열린 눈이 동시에 필요합니다. 타이밍에 맞춘 방어는 다음 반격 피해가 2입니다. 피격 시 밀림·기절, 방패도 내려갑니다. 닫힌 눈이나 그늘 밖에서 쏴도 체력은 줄지 않습니다. |
| `sledGale` 방패 썰매 | `shield`: **조종**. WASD로 올바른 방향을 잡으면 움직이는 중에 기수를 보정하고 Space 홀드는 제동 | `bellows`는 Enter 홀드, `wand`는 Enter 연타로 **추진** | 빛나는 고리를 순서대로 통과합니다. 옆으로 비낀 고리 1 → 기둥 사이 고리 2 → 움직이는 바위 너머 고리 1. 매 라운드 북향·정지로 재출발. 1P만으로는 이동하지 않고 2P만 직진해도 첫 고리를 못 밟습니다. 과속 충돌은 반사·기절, 잘못된 순서의 고리는 무효입니다. |
| `magnetCrane` 병아리 뽑기 | 자석이 좌우로 이동하며 Space를 꾹 눌러 병아리를 들고 별 위에서 놓습니다. | 지팡이가 좌우로 이동해 같은 별에서 Enter를 꾹 누릅니다. | 자석의 낙하 위치와 바닥 둥지 양쪽이 맞아야 합니다. 뒤로 갈수록 병아리가 돌아다닙니다. |
| `ghostDrum` 쿵! 유령 깨우기 | 자석으로 북채를 당기다 금빛에서 Space를 놓습니다. | 북 또는 지팡이로 초록 고리에 맞춰 Enter를 누릅니다. | 세 단계의 속도 변화와 예비음을 확인합니다. 너무 일찍 눌러도 바로 다시 시도할 수 있습니다. |
| `duckParade` 우산 속 오리 행진 | 검으로 오리를 부르고 Space로 구조합니다. | 우산으로 나란히 이동하며 Enter를 눌러 비를 막습니다. | 보호를 오래 잃으면 중간 지점으로 돌아갑니다. 줄지어 따라오는 오리와 바람을 확인합니다. |
| `cakeFlight` 날아라 팬케이크 | 팬 또는 검으로 노릇할 때 Space를 누르고, 떨어지기 직전 한 번 더 살릴 수 있습니다. | 우산의 좌우 이동과 Enter 활공으로 별 접시에 내립니다. | 접시 안에서 착지하기 전에 충분히 펼쳐야 합니다. 혼자 뒤집기만 해서는 성공할 수 없습니다. |

### 분기 수치 원장

좌표를 Unity 월드 미터로 곧장 쓰지 마세요. 논리판은 960×540, 일반 경계는 x=140~820, y=170~465, 북쪽 문 기준 y=155입니다 (`branch-minigames.js:arena`; `branch-minigames-3d.js:W`는 x·y를 바닥 x·z로 환산). 아래에서 `A`는 해당 좌석의 `actionSpeed`, `C`는 `cooldownScale`; 보행 속도에는 `speedScale`을 곱합니다. 배치·허용 오차는 각 함수의 `layout/step`이 기준이며, 외형의 픽셀 크기가 아닙니다.

- **공방 — `barrelBlast:layout/launchSpeed/roll/blocked/step`**. 문 x=250/480/710, 통 반경 20, 문 중심에서 좌우 62 이내, 점화 거리 95, 점화 쿨다운 `0.30×C`. 조준 보정 반각 0.35, 완충 `0.60/A`, 속도 `(430+330×충전율)×(0.92+0.08×A)`, 감속 150/초, 24 미만 정지. 철벽 y=265, 반폭 52, 충돌 반깊이 12, 좌우 왕복 속도 105/150. 철벽·측후벽·북쪽 불발 반사 속도 계수 0.45/0.55/0.42, 성공 반동 `(2×문 중심과의 x차,300)`. 보행 210/232. 대기: 점화 전 1P는 목표 차선, 점화 후 2P는 옆 대기 자리. 철벽을 피해 놓을 시점은 추측 문구가 아니라 궤적 예측입니다.
- **미궁 — `lanternLabyrinth:rounds/inLight/aim/focus/step/prompts`**. 핵 수·속도 `(1,55)/(1,95)/(2,70)`. 빛 길이 300, 반각 0.5, 근거리 원광 반경 70; **홀드 중에만** 둘 다 유효합니다. 정지 시 등 뒤의 가까운 핵도 추적합니다. 빔 회전 보간률 이동 중 20/정지 5. 베기 거리 72, 재사용 `0.22×C`, 보행 240/228. 1P는 빛이 없을 때 대기 자리, 켜지면 벨 핵으로 안내합니다. 더 가까운 어두운 핵이 있어도 배지와 베기는 **같은 밝은 핵**을 봅니다.
- **묘지 — `ghostTether:field/loop/layout/slack/step/plan/stand`**. 일반 유령 영역 x=255~705, y=215~385, 속도 24. 빨강은 (480,300) 중심 반경 105, 각속도 0.42. 줄은 두 좌석을 잇는 **유한 선분**, 폭 판정 거리 26. 파지 `3.2×A`, 빈 장력 재충전 1.1, 소진 잠금 1.1, 저주 산개 잠금 1.4, 부족하게 잡은 유령 부활 1.6, 번개 재사용 `0.45×C`. 팽팽할 때 1P 보행 ×0.55, 기본 밧줄/통 226/205(통은 관성), 2P 232. 목표 너머 자리 여유 100. 줄 풀렸을 때 2P 자리만으로 안 되면 1P 자리도 표시합니다. 빨강을 피하는 선이 없으면 두 사람 모두 대기, 헛된 목적지를 주지 않습니다.
- **수문 — `steamSluice:band/layout/above/chill/targets/step`**. 용암 y=262~346, 좌우 조작만 받으며 반동 뒤에 북쪽 자리를 회복합니다. 섞은 x=250/480/710의 빗장 y=182. 2P 열 폭은 중심에서 좌우 60, 냉각 유지 5, 물 재사용 `0.45×C`, 서리 완충 `0.60/A`(비충전 시 초당 2 감소). 해동 후에도 계속 누르고 올바른 열에 있으면 재냉각합니다. 베기 거리 72·재사용 `0.24×C`, 뜨거운 빗장 반동 34, 보행 238/232. 1P의 대기 표식은 북쪽 절단점, 2P는 남쪽에서 뜨거운 빗장 바로 아래입니다.
- **포대 — `shieldVolley:rounds/layout/cycle/struck/shelter/sheltered/step`**. 기본 닫힘 1.7 → 경고 1.0 → 발사 1.6, 간격 0.4. 첫 활성 포탑은 닫힘을 35% 진행한 상태로 시작합니다. 2점 뒤 마지막 양쪽 포탑은 닫힘 2.56초를 모두 주어 돌아갈 시간을 확보합니다. 엄호 중 그늘 안에서 중심을 향해 더 들어가는 입력(중심까지 벡터와 이동 입력의 내적 > 8)은 2P 속도에 0.38을 곱합니다. 바깥 방향은 원래 속도입니다. 기절 0.85, 반동 62, 반격 쿨다운 `0.22×C`. 방패 올리기 `0.14/A`, 놓으면 0.22에 하강, 올림량 `>0.6`부터 엄호. 방어 반각 0.7, 조준 보정 반각 0.62. 그늘 중심은 포탑 반대쪽 같은 y에서 125 떨어진 곳, 반경 48·최소 횡간격 80. 겹침 방지 반축 60/110, 보행 225/236. 2P 목적지는 **이 그늘 자체**이며 몸에 겹치면 보호되지 않습니다. 그늘 안에서도 눈이 열리기 전에는 사격 대기입니다.
- **빙판 — `sledGale:courses/layout/waypoint/wish/danger/step/passRing`**. 코스는 시드로 좌우 반전. 기본 출발 (250,420), 각 코스의 고리는 `(650,270)` / `(300,250)→(640,415)` / `(300,248)`. 기둥 `(478,262)/(470,348)` 반경 32, 바위 x=480·y=205~435·속도 125·반경 30. 조향 입력 크기 `>0.3`, 최대 회전 3.4 rad/초, 풀무 가속 `290×A`, 지팡이 충격량 `88×A`·간격 `0.2×C`. 기본 저항 0.7·브레이크 추가 5.5·횡미끄럼 감쇠 3.2(모두 지수 감쇠), 최고속 310. 썰매 반경 22, 고리 인정 반경 38, 충돌 법선속도 `>55`면 0.6 기절, 반사 시 법선 성분의 1.5배를 빼고 바위는 속도 170으로 밀어냅니다. 목표 방향과 오차 0.4 미만이면 2P 추진 안내, 아니면 다음 키를 흐리게 둡니다. 1P는 다음 고리로 **갈 방향** 또는 위험 시 브레이크를 봅니다.
- **신규 4판** 수치는 `branch-minigames.js:carnival`과 내보낸 `Source/rules.json`을 대조하세요. 병아리 흡착 64, 둥지 수용 66, 낙하 0.53초, 이동 중 운반 속도 213입니다. 북채는 0.78초 충전의 68%부터 발사하고 비행 1.52/1.29/1.14초에 난수 최대 0.14초를 더합니다. 타이밍 오차 ±0.28초, 정중앙 ±0.105초입니다.
- 오리 구조 반경 58, 그늘 반경 107, 강풍 0/32/58입니다. 팬케이크는 굽기 게이지 0.68~2.75초에 뒤집을 수 있고, 기본 비행 1.75초(1.2~2.1초에 뒤집으면 +0.25초), 접시 반경 72, 착지 쿠션 0.16초입니다. 새 효과음은 `moon-score.js`와 판정의 `audio.emit`을 대조합니다.

**혼자 풀 수 없는지 확인:** `work/audit-branch-minigames.cjs`의 `variants`, `toRound`와 `alone` 검사는 모든 허용 조합에서 한 좌석만 자동 승리 입력 또는 이동+연타로 움직입니다. 시작부터 혼자면 시간 초과 시 `complete===0`; 둘이 첫 라운드를 깬 뒤 혼자가 되면 `complete===1`에서 끝나야 합니다. 썰매는 직전 고리 통과 직후의 기수·속도를 바꿔 다음 라운드를 추진만으로 넘기지 못하는지도 봅니다. 이는 해당 입력·배치에 대한 회귀 검사이지 모든 인간 입력의 수학적 증명은 아닙니다. 설계상 누구의 어떤 동사가 빠져 득점할 수 없는지는 위 표의 두 좌석 열을 기준으로 확인하세요.

## 시계·충돌·안내

- [ ] **렌더 한 번 ≠ 규칙 한 틱.** `app.js:frame`은 원정에 경과 시간 최대 0.25초를 전달합니다. `demo-campaign.js:advanceFrame`은 플레이 중 `ceil(elapsed/0.05)`개로 **균등 분할**합니다. 첫 조각만 버튼·방향의 새 입력을 소비하고 나머지는 유지 상태로 실행합니다. 비플레이 연출은 경과 시간으로 진행합니다. Unity도 `Update`에서 입력을 받아 `FixedUpdate` 또는 누산기 서브스텝으로 넘기세요. `Time.deltaTime` 한 번에 위치를 옮긴 뒤 한 번만 검사하면 통은 철벽을, 썰매는 고리를 건너뛸 수 있습니다 (`barrelBlast:roll`, `sledGale:passRing`). 화면이 끊긴 만큼 타격 횟수를 늘려서도 안 됩니다.
- [ ] **예고와 물리가 같은 시계를 읽는가?** 공방은 바깥 분할과 별도로 남은 `lag`를 보관해 **1/240초마다 철벽 `slide` → 굴러가는 통 `roll`** 순서로 전진합니다. `barrelBlast:step`은 발사를 등록해도 이 격자에서 통을 굴리기 전에 점화 거리와 쿨다운을 판정합니다. 따라서 발사할 만큼 차지한 1P의 **Space 해제**와 점화 조건을 갖춘 2P의 **Enter 탭**이 같은 프레임에 들어오면 프레임률에 상관없이 불붙은 통이 굴러갑니다. `blocked`도 같은 격자·감속·벽 반전·정지 조건으로 놓기 결과를 예측합니다. 충돌은 침투량으로 접촉 시점까지 되감아 반사하고 남은 조각을 진행합니다. 미궁 조준은 최단 각도차에 `1−exp(−dt×rate)`를 곱해 정반대 방향으로도 돌아갑니다. 썰매는 화면 기준 `atan2(y,x)`로 목표 기수를 정해 `turnRate×dt`까지만 회전합니다. `D`는 기수 기준 우회전이 아니라 **화면 오른쪽**입니다. `work/audit-branch-minigames.cjs:scripted/frameScripts` 및 같은 프레임 점화 검사는 30/60/144 Hz를 비교합니다. 서로 다른 틱률에서 모든 좌표가 비트 단위로 같다는 주장은 아닙니다.
- [ ] **마지막 틱은 플레이어의 것.** `branch-minigames.js:create.tick`은 남은 시간까지 이동·사용·충돌을 계산하고 `score`로 `done`이 되었는지 **먼저** 확인한 뒤 시간 초과를 냅니다. 제한 시간이 표시상 0이어도 마지막 고리에 들어섰다면 성공 연출을 마쳐야 합니다. 결계도 현재 판의 진척을 처리한 뒤 `timeLeft===0 && totalDone()<totalNeeded`를 봅니다 (`demo-b.js:bossBattle.tick`). 검사: `work/audit-branch-minigames.cjs`의 `a score on the clock's last tick wins`.
- [ ] **둘의 실루엣과 자리를 지키는가?** 포대는 좌우 벽에서 사격하고 같은 깊이의 옆자리를 엄호합니다. `shieldVolley:step`은 `ceil(dt×240−1e−9)`(최소 1)번 걸음·밀어내기를 계산합니다. 깊게 잡은 타원 안으로 들어온 2P는 경계까지 밀되 벽에서는 **들어온 쪽을 유지하며** 미끄러집니다. 코너에서 정 안 되면 1P가 양보합니다. 반대로 벽에 등을 댄 2P를 밀 공간이 없으면 **1P의 그 걸음을 취소**합니다. 두 캐릭터의 중심점만 떼어 놓거나 벽 반대편으로 순간이동시키면 기울어진 카메라에서 누가 보호받는지 읽을 수 없습니다.
- [ ] **배지가 시키는 입력을 실제로 눌러 보세요.** `branch-minigames.js` 각 `prompts/step`이 같은 대상·거리·쿨다운을 써야 합니다. 예: 밝은 핵이 둘일 때 첫 베기 직후 두 번째 `SPACE`가 작동하기 전에는 대기, 움직이는 철벽일 때는 실제로 막히는 놓기를 예고합니다. 분기 실전과 결계는 같은 `spot`을 쓰고, **이동을 안내하는 동안에는 목적지에 가까워져도 바닥 표식을 지우지 않습니다**. 대기 좌석도 다음 키·자기 색을 잃지 않게 흐린 점선 배지로 표시합니다. 포대 2P는 별도 원을 덧그리지 않고 그늘 원을 씁니다. `branch-minigames-3d.js:spots/badges/drawSector`는 화면에 투영한 몸·다른 배지·HUD를 피해 배지를 배치합니다. `render3d.js:hudFloor`는 헤더와 상단 컨트롤에 더해 **보이는 카운트/「시작!」 배너의 실제 화면 사각형**을 캔버스 좌표로 변환해 배지와 가로로 겹치는 영역을 확보합니다. 숨은 배너는 제외하고, 카운트·시작음·배너·두 좌석 배지는 남깁니다 (`demo-campaign.js:showBeat/hideBeat`). 검사: `work/audit-branch-minigames.cjs`의 `floor spots`, `ward badge`, `right after a cut`. 모든 판·상태의 안내가 검사됐다고 가정하지 마세요.
- [ ] **원정 시드**는 새 스토리에서 한 번 뽑습니다. `body-parts.js:cycleForSeed`와 `stageSeed`는 C# `Rules.cs`와 같은 32비트 연산을 씁니다. 결계 재도전은 시드와 입장 부위를 그대로 씁니다. 연출과 판정 난수를 분리합니다. 실패 대상은 회차와 이전 실패 상태에서 선택합니다. 무한의 추첨 주머니는 별도 난수를 소비합니다.

### 저장과 테스트

| 키 | 기록 경계 |
| --- | --- |
| `hell.run.cycle` | 마지막으로 시작한 스토리 회차 0~4입니다. 다음 시작 순서를 고정하지 않습니다. `body-parts.js:getCycle/setCycle/nextCycle`, `app.js:startCampaign`. 스토리 시연의 명시적 회차 선택도 `setCycle`을 쓸 수 있습니다(`demo-campaign.js:presenter/branchMap`). 무한 진입·종료는 이 키를 바꾸지 않습니다. 부위·변이는 원정 메모리 상태이지 영구 해금이 아닙니다. |
| `hell.story.introSeen` | 스토리 인트로를 처음 완료하거나 건너뛸 때 `yes`를 기억합니다. 이후 스토리 인트로는 재도전 한 줄로 줄어듭니다(자동 넘김 2.54초). 저장소를 못 써도 현재 페이지에서는 유지합니다. 회차·무한 점수와는 별개입니다 (`app.js:start`, `moon-story.js:encore`, `intro.js:startIntro/finish`). |
| `hell.story.normal`, `hell.story.true` | 비보조 결계 승리로 해당 엔딩을 열고 도감에 다시 보기 버튼을 표시합니다. |
| `hell.story.normal.parts` | 비보조 일반 엔딩에 도달한 두 좌석의 부위 목록입니다. 비어 있거나 구형 저장이면 검과 지팡이로 인사합니다. |
| `hell.sound.mix`, `hell.display` | 배경음·효과음·대사 모드, 화질·움직임 선택입니다. 브라우저에 저장하며 실패해도 플레이할 수 있습니다. |
| `hell.endless.bestWins`, `hell.endless.best` | `endless.js:create/finish`: 마지막 목숨을 잃고 **비보조 승수와 가중 점수 각각이 기존 최고보다 높을 때만** 씁니다. 중도 이탈·매 라운드 저장 금지. 시작 때 이미 결과 테스트가 켜짐, 실행 중 켰다 끔, 타이틀/진행 중 강제 결과 또는 자동 플레이, 테스트 봉인 등으로 붙은 `assisted`는 자동 플레이를 꺼도 풀지 않습니다 (`app.js:options`, `demo-campaign.js:startEndless/markAssisted/forceOutcome/startAutoplay/sealBossBoard`). |
| `hell.test.pass`, `hell.audio.v1` | `app.js:options/toggleSound`의 테스트 스위치와 음소거 환경설정입니다. 환경설정 쓰기를 최고점 갱신으로 해석하지 마세요. 구형 원정 기록 `hell-duet.arcade1.best.v2`도 별도이며 `run.js:bestKey/remember`는 보조 플레이에서 쓰지 않습니다. |

### 화면·소리·짧은 문구

- [ ] `display.js`의 자동 화질은 지연이 이어질 때만 3D 버퍼를 줄입니다. 화면 키, 대사, HUD와 논리 판정은 같은 좌표를 유지합니다. 사용자 또는 기기의 모션 감소 설정이 켜져 있으면 움직임을 줄입니다.
- [ ] `sound-mix.js`는 브라우저의 한국어 로컬 음성만 사용합니다. 음성이 없으면 캐릭터음으로 돌아갑니다. 대사를 읽는 동안 배경음을 낮추고, 다음 컷·건너뛰기에서 이전 대사를 끊습니다. Unity 패키지는 기본 대사 박자를 WAV로 제공합니다.
- [ ] 가로 모바일에서는 양끝 조작대와 안전 영역을 먼저 제외합니다. `touch-controls.css:.touch-game`과 가로 미디어 규칙은 세로 길이에 맞춰 버튼을 제한 범위에서 키우고, 좌우 `safe-area-inset`을 더하며, 팝업 위에는 조작대를 겹치지 않습니다. `render3d.js:withPlayfield/playfieldBounds/hudFloor`는 원래 행동 영역을 중앙에 남기고 종횡비가 바뀌면 주변을 더 보여 줍니다. 판 전체를 가로로 늘려 판정 거리까지 바꾸지 마세요. 논리 높이에 대한 실제 화면 높이 비 `css`로 분기 글자 배율 `clamp(12.5/(13×css),1,1.4)`, 보상 판독 배율 `clamp(1/css,1,1.6)`을 정합니다 (`branch-minigames-3d.js:textScale`, `demo-combine-3d.js:uiScale`). 좌표보다 두 좌석의 키·남은 시간·부위 수가 함께 읽히는지가 기준입니다.
- [ ] 화면 안내는 **게임 이름 + 좌석별 동사 + 짧은 시연 + 그 프레임의 키·바닥 표식**입니다. `demo-campaign.js:showBriefing/gateUnlock/quickRoles`, `stage-demo.js:mount`, `branch-minigames.js:wait` 참조. 긴 튜토리얼 단락, 대기 좌석을 채우는 설명, 무작위 선택처럼 보이는 긴 결과 메시지를 더하지 마세요. 마녀의 예고·시선·주문은 별개입니다. `witch-dialogue.js:lines/expression`, `witch-failure.js:sample`, `demo-models-3d.js:witchRig`가 실패 스캔, 회전 예고, 「리버스 인외!」에 맞춰 초상과 몸의 반응을 연결합니다.
- [ ] **로딩·도구·글자:** 시작 자리에 「불러오는 중…」을 상태 텍스트로 표시하고, 초기화 전에는 시작을 숨기고 상단·모드 컨트롤을 포커스 순서에서 뺍니다 (`shell.html:body[data-loading]`, `title-stage.css:.loading-status`, `app.js`의 초기화 끝). 옵션의 「시연자 도구」는 접힌 상태로 시작. 활성 원정에서 마인드맵을 통해 다른 판을 시작할 때는 원정 종료 확인을 표시하고, 「돌아가기」는 맵으로 복귀합니다. 맵을 닫아 옵션으로 돌아가면 해당 도구를 다시 펴고 맵 버튼으로 포커스를 돌립니다 (`app.js:options/launchDemo/openBranchMap/selectMinigame`, `title-stage.css:.presenter-tools`). 웹 기준 안내 목표와 결과 본문·버튼은 최소 14px, 결과 윗줄은 12px, 성문 좌석·형태·역할·홀드 키는 최소 13px입니다. 긴 역할 문구도 가로 화면에서 줄바꿈이 가능해야 합니다 (`demo-campaign.css:[data-layout="brief"]/[data-layout="result"]/.unlock-label/.unlock-role`).
- [ ] 성문 초상·이름은 현재 `run.forms`, 역할은 `quickRoles` 또는 `gateRoles`, 긴 접근성 설명은 `rolesFor`를 따릅니다. 별도 변이 카드 없이 다음 성문에서 `justChanged` 좌석만 강조합니다.
- [ ] 열린 성문의 충전 중에 키보드와 터치를 번갈아 쓰고 키 표시만 바뀌는지 확인합니다. 1P와 2P의 키캡만 길게 누르는 동작과 이동 스틱을 따로 봅니다.
- [ ] 감옥은 짝을 이루는 숫자와 문자를 연결하고 쇠사슬 다리에 다음 모서리를 가리킵니다. 도착한 사람과 두 사람이 모두 끝낸 상태를 구분합니다. `keyCount`는 요구 열쇠 수와 같습니다. 두 사람이 함께 건너는 중이거나 간수를 찾는 중에는 새 회전 예고를 시작하지 않습니다.
- [ ] 소리는 판정 신호입니다. `moon-score.js:play/word`와 `work/render-audio.cjs`가 웹과 Unity의 소리를 공유합니다. 문·카운트 `door/count/go`, 선택·잠금 `confirm/pinLock`, 주문·결속 `spell/hit/note2`, 도킹 `cartUpgrade`, 시간 경고 `dialTick`, 협동 득점 `coopCombo`, 봉인 `wardBreak/cartShut`, 회전 `turnLeft/turnRight`를 같은 사건에 붙이세요. 분기별 예: 공방 `cartDepart/shieldBlock/quenchSteam`, 미궁 `lanternBeam/prismBounce/forgeMiss`, 묘지 `formRope/formBarrel/pinLock/ghostTag/wardBreak`, 수문 `quenchSteam/cartHit/rockBreak`, 포대 `formShield/boltWarn/cartBolt`, 썰매 `formBellows/formWand/cartBrake/soulLatch` (`branch-minigames.js` 해당 `step/score`, `demo-campaign.js:syncBoss/updateCombine/playSound`).
- [ ] `branch-minigames.js:soundFeed/create`의 독립판은 매 틱 자기 큐를 비우지만, **보스 분기판은 부모의 `audio`에 emit만** 합니다. `demo-b.js:bossBattle.tick`이 공유 큐를 시작하고 `view().sfxEvents`에 `{serial,sound}`를 내보냅니다. `demo-campaign.js:update/syncBoss`는 이미 들은 일련번호와 중복 광차음을 걸러냅니다. 하위 판이 큐를 비워 마녀 소리를 지우거나 렌더마다 같은 사건을 재생하지 마세요. 검사: `work/audit-branch-minigames.cjs`의 `boss sectors share the boss audio feed`.

## 신체 부위: 어느 순간에 무엇이 바뀌나

`body-parts.js:PARTS/ORDER/grant/buffs/isComplete`의 보상은 각자 `leftArm/rightArm/leftLeg/rightLeg/torso`, 즉 **5개씩 10개**입니다. 중복 지급하지 않습니다. 머리는 여섯 번째 선택지가 아닙니다. `demo-campaign.js:chooseParts/selectParts/lockPart`는 없는 부위만 자기 키나 터치로 확정하게 하고 두 좌석이 확정될 때까지 기다립니다. 5/5인 좌석은 자동 확정됩니다. 선택 즉시 실제 몸을 덮어쓰지 않고 `reward.after` 사본에 담습니다.

| 부위 | 실제로 바뀌는 판정 | 플레이 중 보이는 단서 |
| --- | --- | --- |
| 팔 | 팔 하나당 가산 +18%: `actionSpeed=1+0.18×팔 수`, `cooldownScale=1/actionSpeed`. 공방 차지·점화 재사용과 발사 속도 보정, 미궁의 베기 재사용, 포대 방패 올리기·연사, 묘지 장력 **유지 시간 연장**·번개 재사용, 수문 서리 차지·물/검 재사용, 썰매 풀무 가속·지팡이 펄스와 재사용에 적용합니다. | 손목 주황 고리가 동작 때 밝아집니다. 도킹 직후 손에 회전 고리가 돕니다. |
| 다리 | `speedScale=1+0.15×다리 수`, 별도로 `dodgeScale=1+0.12×다리 수`. 보행이 빨라지고 광차는 두 좌석 평균으로 선로 전환과 도약 허용 시간을 보정합니다. 방패 **변이**의 이동 ×0.85는 별도입니다. 썰매 엔진을 다리 수로 가속하지 마세요. | 발목 연두 고리와 보행 잔상, 도킹 직후 발밑 바람. |
| 몸통 | 좌석당 해당 시계에서 첫 소유 시 정지 1회. 5초간 **제한 시계만** 멎고 이동·작업은 계속됩니다. 수동 요청 우선, 없으면 남은 15초 이하(결계는 20초 이하)에 사용 가능 좌석 순서로 자동 발동. 중첩 발동하지 않습니다. | 가슴의 연보라 빛과 시계, 정지 중 타이머·오라, 잔여 충전이 있을 때만 터치 정지 버튼. |

원본: `body-parts.js:buffs`, `runaway-cart.js:timeFreeze/loadout/steer/jumpCue/rideInput/beginAttack/advanceAttacks`, `demo-b.js:buildForge/buildPrison/bossBattle`, `branch-minigames.js` 각 `step`, `demo-models-3d.js:buffTints/partTell/bodyParts`, `demo-combine-3d.js:buffFx`, `demo-campaign.js:freezeControls/paint`. 기본판에서는 광차 공격 재사용·검 준비·투사체 이동, 단조의 홀드 작업량·타격 재사용, 감옥 룬 오답 재시도(두 사람 평균 `cooldownScale`)도 확인하세요. 팔을 전역 시간 배속으로 구현하면 안 됩니다. **기절·충돌 경직·넉백, 줄 회복과 재충전, 빗장 해동, 유령 부활, 포탑 단계, 놓은 방패 하강은 그대로**입니다 (`work/audit-branch-minigames.cjs`의 `arm parts speed up every timed seat action`).

### 결합과 뜯김

플레이 중에도 무엇을 되찾았는지 보여 주세요. `demo-campaign.js:updatePartsStrip`은 좌석별 **부위 종류**를 점등하고 팀 합계와 변이를 표시합니다. 결계에서는 원정에 저장된 변이를 **보유 변이: …**로 표기하고 변이의 행동 배지는 붙이지 않습니다. 이 띠를 현재 판의 도구 표시로 쓰지 마세요. 광차의 `cart-hud.js:bodyBadges`는 좌석별 **개수**를 점등하며 시간 정지의 남은 횟수/초를 구분합니다. 결합·손실에서는 아래의 사람 모양 게이지로 바뀝니다.

| 시점 | 전달해야 할 사건 |
| --- | --- |
| 결합 시작 → 0.45 → 0.92초 | `HellDemoCombine3D.create(forms,picks,beforeParts,afterParts)`. 각자 고른 부위가 위에 나타나 자기 소켓으로 감속 접근해 축을 맞춥니다. 아직은 원래 자세입니다. |
| 1.06 접촉 → **1.18 잠금** | 부위가 몸의 소켓을 따라가며 자세가 바뀝니다. 팔은 옆에서 끼워 ¼바퀴 비틀어 잠그고, 다리는 뛰었다 내리밟는 피스톤 클램프, 몸통은 물건 머리가 올라앉는 칼라 고리입니다. **`advance().dockedNow` 한 번만** `reward.after`를 활성화하고 초상·부위 표시·소리(`hit`+`cartUpgrade`)를 갱신합니다. |
| 1.38 반동 → 1.50 포즈 → 2.60 종료 | 새 손·발·몸통에서 해당 효과를 시연합니다. 좌석별 사람 실루엣에 획득 부위와 **n/5**, 두 사람 합계 **n/10**, 완성 여부를 보여 줍니다. 머리 윤곽이 있어도 여기서 사람 머리를 주지 않습니다. |
| 손실 시작 → 0.45 잡기 → **0.72 뜯기** → 1.30 비행 끝 → 1.90 종료 | `HellDemoCombine3D.createLoss(forms,losses,beforeParts,afterParts)`에서 `losses`는 좌석별 부위 ID 또는 `null`, `beforeParts/afterParts`는 좌석별 목록입니다. `kind:'loss'`, `at:loss.tear`로 같은 `advance`를 씁니다. 갈고리가 이전 소켓의 부위를 잡고 몸이 버티다가 부위가 위로 뜯겨 나갑니다. `updateLoss`가 **뜯기는 프레임에만** 새 몸과 HUD를 확정하고 `hit`를 냅니다. 잃은 칸이 붉게 비고 같은 버프 아이콘에 취소선·감소량이 보인 뒤 다음 판/종료로 갑니다. |

원본: `demo-combine-3d.js:timeline/loss/create/createLoss/advance/track/twistOf/clamps/rhythm/figure/readout/torn/drawLoss`, `demo-campaign.js:beginCombine/updateCombine/updateLoss/finishCombine`. 부위가 붙고 떨어지는 방향은 소켓 **로컬 축** 기준입니다. 도킹 메시와 최종 장착 메시를 동시에 두 개 그리거나 먼저 스탯만 바꾸지 마세요.

### 마지막 봉인에서 타이틀까지

- [ ] 첫 판은 광차입니다. `demo-b.js:bossBattle/intervene`와 `BossRoom`에서 방해를 켜고 스토리·단독 90초, 무한 110초를 **활성 플레이 동안** 공유합니다. 세 판에 두 점씩 필요합니다. 강제 회전과 판 교체는 각각 최대 한 번입니다. 16초 미만 또는 시간 정지 중에는 새 방해가 발생하지 않습니다.
- [ ] 광차 첫 득점이나 15초 이상 지난 뒤 재출발에서 1.48초 예고 후 1.34초 동안 판을 돌립니다. 광차의 도구, 난수, 점수, 장애물, 시간과 재사용 대기를 유지합니다. 다른 판을 봉인한 후 같은 광차에 돌아와 1.2초 카운트를 거칩니다. 헤더와 광차에 정지 표식을 붙입니다.
- [ ] 나머지 두 판이 봉인되고 마지막 비광차 판에서 한 점만 남았을 때, 이전 방해 이후 활성 8초 이상이면 1.58초 예고 후 판과 물건을 교체합니다. 시드로 원래 경로에 없던 판을 고릅니다. 획득 수를 넘기고 한 자리 이상을 새 물건으로 바꿉니다. 재도전은 원래 경로와 진입 시 부위를 되찾습니다. 이전 판을 보유한 경로와 실시간 판을 따로 기록하세요.
- [ ] `Omen`은 예고, `Refit`은 판에 맞지 않는 도구 교정, `Rewrite`는 판 자체를 바꾸는 리버스 인외입니다. `demo-b.js:fixTiming`과 `BossRoom`의 충격, 잠금, 결속, 종료는 0.52 / 1.02 / 1.42 / 2.04초입니다. 두 자리 모두 바뀌어도 한 번에 결속합니다. `demo-witch-3d.js:runeWave/swapCues`처럼 좌석별 전후 그림을 보여 주고 카운트가 끝나면 조작 키를 켜세요.
- [ ] **결속된 도구와 보유 변이 분리:** 결계 초상은 `battle.forms`, 분기판의 재개 문구는 결속된 `spell.result.name`을 따릅니다. 예를 들어 2P가 풀무를 보유해도 결속된 도구가 지팡이면 초상과 재개 문구는 지팡이, 부위 띠는 「보유 변이: 풀무」입니다 (`demo-b.js:bossBattle/advanceSpell`, `demo-campaign.js:syncBoss/updateProfiles/updatePartsStrip`, `demo-witch-3d.js:overlay`). 재개 안내를 만들기 위해 원정에 저장된 변이를 덮어쓰지 마세요.
- [ ] **진엔딩 판정은 마지막 보상 후**입니다. `demo-b.js:bossBattle.resumeAfterReward`에서 모든 판이 닫히고 `HellBodyParts.isComplete()`이면 `trueFinale`와 그때의 두 물건 머리 ID를 보관합니다. `demo-witch-3d.js:bodyRollCall/trueActor/trueFinale/finaleClose/finaleFlash` 순서: **10/10 부위 점등과 정면 확인 → 바닥의 검·지팡이로 달려감 → 1.2초 집기 → 1.5초 합동 공격 시작 → 2.6초 검격과 마법이 마녀에게 명중 → 3.1초 진짜 머리가 마녀 쪽에서 날아옴 → 4.2초 자기 목에 착지하며 기존 물건 머리가 바깥으로 튕김 → 4.9초 카메라를 향해 승리 포즈 → 6.2초 종료**. 주운 무기는 교체 뒤에도 손에 있습니다.
- [ ] 새 머리의 착지 후 `demo-models-3d.js:drawHumanHead`는 `moon-cast.json`의 눈과 입, 모자, 머리카락 조각을 사용합니다. 탑승 중 무릎 각도를 포함해 `work/export-unity.cjs:bodyPoses`가 형태 12종과 자세 8종의 소켓을 추출합니다. `ArcadeBody`는 변환된 행렬에 획득한 부위를 붙입니다.
- [ ] **진 엔딩**은 `moon-story.js:restoredShots`의 승리 일러스트 2.84초 → 예배당에서 2.45초간 함께 세기 → 2.66초의 점프와 하이파이브 → 4.60초의 안개 속 매복으로 이어집니다. 하이파이브 접촉은 세 번째 컷 570ms이고 매복 대사는 마지막 그림 1,610ms부터 나옵니다. 결말 카드는 입력을 기다립니다.
- [ ] **일반 엔딩**은 결계를 이겼으나 보상 후 부위가 10개 미만일 때입니다. `victoryTimeline`에 따라 검과 지팡이로 돌아온 뒤 `moon-story.js:outroShots`에서 놀란 마녀 2.88초, 도주 2.8초, 두 물건의 약속 2.27초, 맞부딪힘 3.16초를 거쳐 회수 수를 보여 줍니다. 이때 이미 모은 부위가 보입니다. 1P 왼팔과 2P 오른팔이 있으면 하이파이브하고 나머지는 검과 지팡이로 인사합니다. 접촉점에서 해당 컷 1,190ms에 별과 소리를 맞춥니다.

### 모션 감소와 건너뛰기

| 장면 | 유지할 정보와 조작 |
| --- | --- |
| 인트로·두 아웃트로 | `intro.js`와 `moon-story.js`는 자동 넘김 켜기/끄기, Space·Enter·클릭으로 다음, Esc·건너뛰기로 시퀀스 종료를 지원합니다. 자동 컷 직후 우발 입력은 무시하고, 인트로 주문의 물건 실루엣이 나오기 전 다음 입력은 다음 장이 아니라 변신 완료 컷을 먼저 보여 줍니다. 포커스 상실·팝업·숨김 때는 정지. 모션 감소면 모델은 정적인 프레임, 빔·섬광은 축소, 매복 안개와 마지막 카드 전 페이드는 생략하되 일러스트·대사·결말은 남깁니다 (`intro.js:animateModel/castSpell/next`, `intro.css` 모션 감소 규칙). |
| 성문·관문 시연 | `gate-intro.js:play/skip/cover/finish`에서 열림은 0.08+0.62초, 닫힘은 0.62+0.14초. Esc/버튼 또는 모션 감소로 넘겨도 가려진 시점과 완료 콜백은 각각 한 번입니다. 모션 감소에서도 **두 좌석의 문 열기 입력은 필요**합니다. `stage-demo.js:canvasDemo/mount/mountMutation`은 반복 시연을 대표 정지 장면으로 바꿉니다. 실패한 뒤에는 다음 성문에서 새 형태와 행동을 곧바로 보여 줍니다. |
| 실패·입장 저주 | `witch-failure.js:bounds/sample`의 첫 실패 대화(반복 시 주문으로 단축) → 양쪽을 훑다 대상에 시선 고정 → 주문, 그 뒤 `demo-transform-3d.js:timeline`의 타격·영혼 분리·윤곽 선택·결속입니다. 물리 연출 기준 `cast/impact/roulette/lock/bind/duration`은 1.04/1.34/1.48/3.36/4.05/5.4초이며 실패 대화의 벽시계와 같지 않습니다. `demo-campaign.js:mount/updateSpell`의 「연출 건너뛰기」는 끝까지 전진시켜 형태·초상을 결속하고 이어갈 성문/다음 좌석을 보존합니다. 모션 감소는 스캔·강조를 줄이지 대상자를 바꾸지 않습니다. |
| 결합·손실 | `demo-combine-3d.js:camera/draw/drawLoss`의 모션 감소는 움직이는 카메라·충격 대신 마지막 자세와 읽을 수 있는 게이지를 보여 줍니다. 「연출 건너뛰기」는 남은 시간을 `updateCombine/updateLoss`에 전달해 잠금/뜯김 이벤트를 통과합니다. 보상을 취소하거나 두 번 주는 기능이 아닙니다. |
| 결계 회전·형태 교정·피날레 | `demo-b.js:bossBattle.tick`, `demo-witch-3d.js:draw/trueActor/finaleClose/finaleFlash`: 활성 판 확대에서 전체 결계 예고, 회전 후 다음 판으로 돌아옵니다. 모션 감소에서는 구도·포즈 전환을 남기고 흔들림·이동·섬광을 줄입니다. 위의 독립 주문·도킹과 달리 보스 `finishing`에는 전용 스킵 버튼이 없습니다. Esc는 플레이 일시정지이고 **현재 판 봉인**은 테스트 도구이지 연출 건너뛰기가 아닙니다 (`app.js:options`, `demo-campaign.js:mount/syncBoss`). |

## 온라인 입력 흐름

- [ ] 방 세션마다 `new DuetTimeline(host, epoch, relay, send, apply, digest, fault)`을 양쪽에 하나씩 만듭니다. 시드와 세션 번호는 1P가 정합니다. 키보드, 패드와 터치는 한 기기 한 자리만 채웁니다.
- [ ] 규칙을 직접 Update에서 돌리지 마세요. `Advance(unscaledDeltaTime, DuetInput.Pack(...))`가 입력 쌍을 내면 `apply`에서만 `DuetTimeline.Step`(1/60초)만큼 실행합니다. 마지막 인자가 참일 때만 화면을 갱신해도 됩니다. 부위는 `SelectPart(1..5)`, 장면 이동은 `Next`, 1P의 생략은 `Skip`으로 보냅니다.
- [ ] 신뢰할 수 있는 순서 보장 전송 채널을 연결하고 수신 메시지를 메인 스레드에서 `Receive`로 넘깁니다. `digest`는 저장 기록과 화질을 빼고 양쪽에서 같은 상태 문자열을 반환해야 합니다. 외부 서비스와 방 코드는 웹판 `duet-wire.js`, `duet-relay.js`를 참고하세요.
- [ ] 화면 회전·백그라운드에서 `Seal`로 입력을 내보낸 뒤 둘 중 더 진행한 프레임까지 `Align`합니다. 재접속 시 두 쪽 모두 `Recover()`로 멈춰 반환받은 실행 틱 수를 교환합니다. `Resend(상대 틱 수)`로 입력을 다시 보낸 뒤 `Seal → Align`합니다. 이전 채널의 `Ack`는 이미 취소된 입력을 포함할 수 있습니다. 같은 프레임에 도달하고 두 기기가 준비된 후 `Resume`하세요. 새로 고침으로 참가권을 잃으면 새 방을 엽니다.

## 입력: 장치가 아니라 좌석을 샘플링

- [ ] **키맵:** 1P WASD/Space, 시간 정지 Q 또는 왼쪽 Shift. 2P 방향키/Enter(숫자패드 Enter 포함), 시간 정지 `/` 또는 오른쪽 Shift. `app.js:swordKeys/wandKeys/freezeKeys/player`는 반대 방향을 상쇄하고 키보드 대각선은 정규화합니다. 좌석이나 키가 변신하면서 교체되지는 않습니다.
- [ ] **틱 입력:** 두 좌석 `p1/p2` 각각 `{x,y,action,held,release,freeze}`. `x/y`는 화면 오른쪽/아래가 양수인 현재 축, `action`은 새로 누른 행동, `held`는 이번 틱 유지, `release`는 이전 유지→현재 해제, `freeze`는 정지 요청의 새 입력입니다. `app.js:player`는 방향의 새 입력도 별도로 내고 **`release` 필드 자체를 만들지는 않습니다**. 분기판 `branch-minigames.js:create.tick`이 `heldBefore[i] && !held`로 파생합니다. `releaseInputs`는 결계 재진입 때 이전 홀드 기억을 비웁니다. 키 반복이나 여러 물리 틱을 여러 탭으로 해석하지 마세요.
- [ ] **충격 정지 중에도 새 입력을 잃지 않습니다.** `demo-campaign.js:playSound/update/bufferEdges/applyEdges`에서 `coopCombo`·`wardBreak`는 0.075초 히트스톱. 틱 전체가 멎었으면 좌석별 `action/press/release/freeze/left/right/up/down`의 참 값을 누적하고, 첫 재개 틱의 현재 축·홀드에 **한 번만** 합칩니다. 입력 순서·횟수를 재생하는 큐가 아닙니다. 히트스톱 안에서 이미 결과가 확정됐으면 다음 관문으로 버퍼를 넘기지 않습니다.
- [ ] **성문은 둘이 여는 장치입니다.** `demo-campaign.js:gateUnlock/updateUnlock`은 좌우 행동 키 또는 문 좌우의 독립 포인터를 받습니다. 각 반원이 0→가득 차는 데 0.85초, 놓고 가득→0은 0.45초입니다. 둘이 동시에 가득 차면 잠금 해제, 0.32초 후 개문(모션 감소는 이 대기만 생략). `begin/beginPlay`의 개문·시작 카운트는 해제와 다른 단계입니다. `app.js:gate`는 개문 중 키의 **물리적 유지**는 전달하지만 새 탭으로 재생하지 않습니다.
- [ ] **성문 안내의 메뉴 포커스는 플레이 입력과 다릅니다.** 본문에 포커스가 있을 때 `Tab`으로 상단 옵션에 진입합니다. 상단 버튼에 포커스가 있으면 `Enter`/`Space`는 해당 버튼을 작동시키고 좌석 행동으로 처리하지 않습니다. 버튼이 아니라 관문을 조작할 때만 두 좌석 홀드로 문을 엽니다 (`app.js:keydown`, `demo-campaign.js:gateUnlock/updateUnlock`).
- [ ] **웹 패드**는 `pad-input.js`에서 표준 매핑만 받습니다. 왼쪽 스틱의 축은 절댓값 0.58을 넘을 때 눌리고 0.34 이하에서 풀립니다. A는 행동, X/LB는 시간 정지, 메뉴와 B는 메뉴 및 뒤로 가기입니다. 첫 X/LB 입력으로 2P에 배정할 때 시간 정지는 소모하지 않습니다. `ArcadePlaytest`는 키보드 연결을 제공하며 네이티브 패드 포트는 별도 확인이 필요합니다.
- [ ] **메뉴 안내는 실제 컨트롤과 모드를 따릅니다.** 분기 마인드맵은 드래그로 이동하며 확대·축소 안내는 화면에 보이는 `+` / `−` 버튼을 가리킵니다 (`demo-campaign.js:branchMap`). 조작법의 `1` 돋보기·`2` 모래시계는 기존 원정·기존 미니게임(`run`/`minigame`)에만 노출합니다. 타이틀·스토리·무한 조작법에는 넣지 않습니다 (`app.js:help`).
- [ ] **터치 조건:** `touch-controls.js:connect/bind/rotate`가 기본 포인터 `(pointer: coarse) and (hover: none)`를 보고, 조건·회전 변경 시 다시 동기화합니다. 화면 폭이나 터치 한 번으로 전환하지 마세요. 좌우 좌석에 8방향 스틱과 행동 버튼, 몸통 충전이 있으면 정지 버튼을 둡니다. 스틱 이동 한계는 패드 폭의 0.29, 방향 입력 문턱은 그 이동 한계의 0.36, 대각선 경계는 `√2−1`. 이동과 행동을 **서로 다른 손가락**으로 유지할 수 있게 캡처합니다. 키 표시는 `cue/glyph`에서 ✥/①/②로 바뀝니다. 키보드·터치의 합집합이므로 한쪽을 놓아도 다른 쪽이 누르고 있으면 유지입니다. `pointercancel`/캡처 상실은 고착을 풀고, 세로 모바일에서는 멈추고 회전을 요청합니다. 마우스가 기본인 터치 PC는 키보드 모드입니다.
- [ ] **일시정지 우선순위:** `app.js`의 `keydown(Escape)`는 팝업 뒤로 → 진행 중 성문 스킵 → 인트로/아웃트로 전체 스킵 → 플레이 일시정지 순서입니다. 옵션에서도 일시정지할 수 있습니다. `loseFocus/clearInput`은 포커스 상실·문서 숨김에서 입력을 비우며, 성문 중이었다면 문이 끝난 직후 플레이 입력을 받기 전에 멈춥니다. `work/audit-gate-input.cjs:fixture`가 유지와 새 키의 구분, 두 사람의 이동+행동 동시 입력, 두 번째 손가락 메뉴 탭을 나눠 확인합니다.

## 검증 범위와 남은 확인

**규칙 증거:** 아래 감사는 실제 JS 규칙에 입력을 넣어 승패, 회차 경로, 협동 조건, 시간·기록 경계를 검사합니다. 분기 감사의 `stubs/bossStage`는 시연·실전·결계를 실제 그리기 함수로 호출해 잘못된 수치나 예외를 찾습니다. `work/audit-gate-input.cjs:fixture`와 `work/campaign-fixture.cjs`는 DOM·저장소·입력의 시험용 구현입니다. 화면을 눈으로 보거나 물리 터치패드를 누른 검사가 아닙니다.

**판정과 표시의 남은 경계:** 예를 들어 포대의 `shieldVolley.prompts`는 그늘·열린 눈을 보고 연타를 표시하지만, `step`은 각 발의 재사용 시간도 확인합니다. 미궁의 쿨다운 회귀 검사를 모든 판에 일반화해 「모든 `ready`가 즉시 득점」으로 판정하지 마세요. 계속 연타할 구간을 알리는 표시와 **지금 한 번 누르면 유효한** 표시를 구분해 입력으로 시험하세요.

**브라우저 검사**는 오프라인 단일 파일에 키보드와 터치 이벤트를 보내고 다섯 시드 경로, 도감, 인트로, 두 엔딩과 재도전의 실제 DOM 상태를 읽습니다. `FULL_STORY=only`의 진행 테스트는 중간 컷을 넘기고 의도한 패배와 판정 자동 입력을 사용합니다. 실기기에서 두 사람이 처음 접하는 상황은 추가 검수가 필요합니다.

**Unity 6 테스트**는 Windows의 6000.3.26f1, Built-in, D3D11에서 진행했습니다. 110개 기본 메시와 표정 레이어 12개로 프리팹 64개를 만들었습니다. 실제 플레이 모드에서 15개 조합을 재생해 전부 3점, 기본과 5회차 결계에서 회전·복귀·재변신과 마지막 6점을 확인했습니다. 모션 감소 중에는 회전과 확대를 생략해도 같은 입력으로 끝났습니다. 웹의 두 자리 통신과 UI는 네이티브 샘플에 접속되어 있지 않습니다.

**아직 확정하지 말 것:** 처음 보는 실제 두 사람이 말로 역할을 나누고 배지만으로 풀 수 있는지, 사람의 클리어 시간·실패율·피로도·난이도, 실물 키보드 동시입력과 실제 휴대폰/태블릿(가로 안전 영역·여러 손가락·오디오), 최신 작업 트리의 공개 재배포는 확인되지 않았습니다. `work/audit-branch-minigames.cjs:run`의 `win (s)`와 `work/audit-endless.cjs`의 결계 잔여 시간은 **자동 조종기의 시간이지 사람의 시간이 아닙니다**. 시연자 강제 승리와 엔딩 조회도 플레이 검증에 세지 마세요.

## 채택되지 않은 제안

오너 결정으로 이번 포팅에서 보류한 후보는 **저주받은 문에서 위험·보상을 고르는 선택**, **신체 부위 조합별 세트 보너스**, **영구 해금이 있는 마녀 도감**입니다. 구현 계약이나 다음 작업 목록이 아닙니다. 현재의 문은 협동 입력 장치(`demo-campaign.js:updateUnlock`), 부위는 개별 효과와 완성 판정(`body-parts.js:buffs/isComplete`), 무한의 영구 기록은 최고점(`endless.js:create/finish`)입니다. 이 셋을 로그라이크 성장 시스템으로 확장해서 옮기지 마세요.

## 감사 실행

저장소 **루트**에서 실행합니다. 브라우저용 빌드는 `python work/hellsite/build.py`입니다. 출력은 `work/hellsite/dist/index.html`이며 빌드 자체는 공개 배포가 아닙니다 (`work/hellsite/build.py:build`). 아래 Node 명령은 HTML이 아니라 작업 트리의 규칙 소스를 읽습니다. `work/campaign-fixture.cjs`는 회차·무한 검사가 불러오는 도우미이지 독립 감사가 아닙니다.

아래 스크립트는 개별 실행합니다. Unity 비교에는 .NET 8 SDK, 브라우저 검사에는 `playwright-core`와 Chromium 계열 브라우저가 필요합니다.

| 명령 | 무엇을 확인하는가 |
| --- | --- |
| `node work/audit-cycle-routes.cjs` | `world`와 캠페인 fixture로 새 난수와 고정 시드 재생, 다섯 회차 × 여덟 승패열, 변하지 않는 실패, 방패·풀무의 기본 관문/결계 호환, 양 좌석 형태 교정을 검사합니다. |
| `node work/audit-endless.cjs` | `boot`와 캠페인 fixture로 주머니 한 바퀴와 경계 중복, 새 등록/허용 물건, 실제 짧은 판의 두 난도, 최근 분기의 순서 조합별 보스 완주 여유, 손실·목숨·완성 보너스·최고 승수와 가중 점수 쓰기 횟수·스토리 복원을 확인합니다. 강제 결과를 넣은 UI 연결 검사와 실제 규칙으로 푼 판을 구별하세요. |
| `node work/audit-branch-minigames.cjs` | `contractShape/run/toRound/scripted/playBoss`: 모든 허용 형태 쌍의 승리·실패 자동 입력, 혼자서 진척 불가, 부위별 속도, 마지막 틱, 표식·조준·밀림 및 같은 프레임 놓기·점화의 프레임률 회귀, 좌석 배지가 월드 표식을 가리지 않는 배치, 형태 교체, 실전·시연·결계 렌더 호출 및 보스 공유 시계·소리. |
| `node work/audit-runaway-cart.cjs` | `testBoardingAndTimeout/testDirections/testJumpWindows/testWarningAndDodge/testCompleteRides/testBoardRounds/testStationBraking`: 협동 탑승·선로·도약·엄호, 예고와 공격, 정차, 짧은 결계 노선 및 변신 얼굴·안내. |
| `node work/audit-form-relay.cjs` | `forgeInputs/testJointAlignment/testSimultaneousMash/testStrikeRingRelocation/testBossForge`: 기본 도구 조합이 대장간·감옥에서 풀리는지, 양측 손잡이와 제동, 동시에 타격, 이동하는 원·형태별 타격, 결계 단조를 확인합니다. |
| `node work/audit-prison-keys.cjs` | `formPairs/runeSolutions/shuffleRetry/timeout/bossTrials/cornerCut` 결과: 형태 조합별 열쇠 순서, 룬 연결, 길 모서리 탈선, 간수 오답 후 재시도·시간 초과, 작은 결계판. |
| `node work/audit-witch-battle.cjs` | `testCurseTargets/testFailureDialogue/testBossCartStopAfterRotation/testSealBoardsOneAtATime` 등: 회전·재방문 상태 보존, 플레이 중 형태 결속과 조작 재개, 대사·시선·소리, 판 하나씩 봉인. 기본/이전 규칙을 직접 만든 사례도 포함하므로 모든 랜덤 주문이 스토리에서 발동한다는 증거는 아닙니다. |
| `node work/audit-gate-input.cjs` | `fixture`: 성문을 통과한 홀드와 새 탭의 구분, 포커스 상실, 아웃트로 일시정지에서 타이틀 복귀, 키보드와 복수 터치 합성·취소, 포인터 조건. |
| `node work/fair-relay-check.cjs` | **구형 원정**의 `chapterRoute` 추첨에서 겹치지 않는 배치, `HellFusionBoss.preview/create`의 시연 완료와 탄의 관문 효과 누적 순서. 무한 추첨 검사가 아닙니다. |
| `node work/audit-boss-play.cjs` | `exact`와 자동 입력으로 구형 왕좌전의 반격·승패·시간을 출력하고, `auditFraming/auditPrisonStatus/auditUninterruptedWarden`이 마녀 결계의 구도(모션 감소 포함)·감옥 상태·간수 과제 도중 회전 방지를 검사합니다. |
| `node work/audit-coop-controls.cjs` | 열 판의 허용 조합 15개에 서로 다른 반응 간격과 디지털 방향키를 넣어 안내와 실제 판정을 대조합니다. |
| `node work/audit-classic-guides.cjs` | 대장간과 감옥의 도구별 키, 제동과 중간 모서리 유도를 확인합니다. |
| `node work/audit-gamepads.cjs` | 표준 패드 좌석 배정, 패드와 키보드 혼용, 축 임계값과 해제, 모드 전환과 연결 해제를 검사합니다. |
| `node work/audit-cinema.cjs` | 엔딩의 125개 부분 복구 조합, 완전 복구, 빈 저장에서 손과 물건의 접점·화면 여백·모션 감소를 검사합니다. |
| `node work/audit-display.cjs` | 화질 자동 전환, 설정 저장 실패, 모션 감소와 대사 재생을 검사합니다. |
| `node work/audit-interference.cjs` | 시드·주사율별 광차 일시정지와 복귀, 시계, 방해 횟수·간격, 마지막 판 교체와 점수, 승리와 시간 초과를 검사합니다. |
| `node work/audit-boss-guides.cjs` | 활동 중인 관문의 안내대로 300개 방에서 지연 입력을 보내며, 두 화면의 승리·진행과 방해 이벤트를 확인합니다. |
| `node work/audit-duet-wire.cjs` | 모의 전송에서 입장, 재접속, 외부 참가 거절과 중계 패킷을 검사합니다. |
| `node work/audit-duet-sync.cjs`와 `node work/audit-duet-latency.cjs` | 두 시계, 안내 기반 조작, 지연·정지, 재개와 무결성 검사를 확인합니다. |
| `node work/verify-duet.cjs --live --boards --canvas` | 실제 방에서 양쪽 화면의 안내를 따라갑니다. 저장소 ONLINE.md에서 필요한 패키지와 시나리오를 확인하세요. |
| `node work/audit-unity.cjs` | 변환된 정점·삼각형·표정 UV·부위 관절, WAV, 두 자리 60Hz 시연 15개와 마녀전 시연 6개, 직접·중계 입력 패킷과 재접속, C# 성문, 기록 경계와 원정을 검사합니다. 기본 3종과 분기 10종, 마녀전, 시드별 경로, 무한 모드, 보상과 재도전에 웹과 같은 입력을 사용합니다. |
| `node work/verify-browser.cjs work/hellsite/dist/index.html <외부캡처폴더>` | 키보드와 모바일 4점 터치, 세로 전환, 로컬 글꼴, 단판 승리와 결과 버튼을 검사합니다. `PADS_ONLY=1`은 두 패드의 가상 신호만 검사합니다. `SOUND_ONLY=1`은 기기 음성 모의 재생과 도감의 엔딩 복원을 검사합니다. `BOARDS_ONLY=all`은 캔버스에 표시된 키만 읽어 두 좌석의 브라우저 키보드 입력을 보냅니다. `FULL_STORY=only`로 원정 8경로를 검사합니다. |
