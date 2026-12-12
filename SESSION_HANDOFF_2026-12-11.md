# 협동 게임 지옥 · 폴리싱 작업 인수인계 (2026-12-11)

이 문서는 2026-12-11에 진행한 웹 프로토타입 폴리싱·검수·문서 작업의 인수인계입니다. 게임 규칙·파일 구조·포팅 기준은 [AI 인수인계](AI_HANDOFF.md), [README](README.md), [Unity 포팅 체크리스트](UNITY_PORT_CHECKLIST.md)가 기준이고, 이 문서는 **무엇이 바뀌었고 어디까지 확인됐는지**만 정리합니다.

## 현재 상태 한눈에

| 항목 | 값 |
|---|---|
| 작업 폴더 | 저장소 루트 기준으로 표기 |
| 저장소 | `twogamedevstudio/co-op-hell` (`origin`) |
| 브랜치 / 기준 커밋 | `main` / `a4c4f41` |
| 커밋·푸시 | **안 함.** 변경 40개 항목(수정 35, 새 파일 5)이 이 PC에만 있음 |
| 최종 빌드 | `work/hellsite/dist/index.html` (17,840,415 bytes, 2026-12-11 14:19) |
| 공개 배포 | **안 함.** 루트 `dist/index.html`은 12-09 빌드 그대로 |
| 최종 판정 | 독립 검수 합격, Node 감사 10/10 통과 |

## 로컬에서 플레이하기

아래 파일을 브라우저로 엽니다. 그래픽과 소리가 한 파일에 들어 있어 서버가 필요 없습니다.

```
work/hellsite/dist/index.html
```

1P는 WASD + Space, 2P는 방향키 + Enter. 터치 기기(가로)에서는 좌석별 스틱과 ①/② 버튼이 나옵니다.

## 이번에 바뀐 것

밸런스·시간·승패 규칙은 바꾸지 않았습니다. 안내·가독성·입력 장치 표시만 고쳤고, 화약통 공방만 프레임률과 무관하게 같은 결과가 나오도록 계산 방식을 고쳤습니다.

| 영역 | 내용 | 주요 파일 |
|---|---|---|
| 화면 흐름 | 첫 로딩 "불러오는 중…" 표시·비활성 버튼 포커스 차단, 키보드 Tab/Enter/Space 탐색, 시연자 도구 접기, 마인드맵 실행 시 원정 종료 확인, 반복 스토리의 인트로를 짧은 마무리 장면(약 4.4초)으로 단축, 브리핑·결과 글자 확대 | `app.js`, `intro.js`, `shell.html`, `title-stage.css`, `demo-campaign.css` |
| 관문 | 터치/키보드에 맞는 안내(탭·홀드·연타 구분), 변신 광차의 공격 표시와 좌석 표식, 감옥 체인 시작 바닥 라벨, 스토리 감옥 "함께 도착!", 무한 감옥 열쇠 구멍 수 = 필요한 열쇠 수, 무한 2열쇠 감옥 역할 `숫자 룬 · 왼쪽 다리` / `글자 룬 · 오른쪽 다리` | `demo-campaign.js`, `branch-minigames.js`, `demo-b.js`, `runaway-cart*.js`, `demo-prison-3d.js` |
| 화약통 공방 | 철벽·굴러가는 통을 1/240초 고정 단계로 계산, 같은 프레임의 `SPACE` 놓기와 `ENTER` 점화를 이동 전에 판정 | `branch-minigames.js:barrelBlast` |
| 보스전 | 첫 판(항상 광차)의 선로 변경·도약 안내, 현재 판 이름과 회전 목적지 예고, 말풍선이 판 이름을 피함, 승리 이유 배너, 저주 좌석·새 형태·조작 복귀 안내, 보스 안 분기 판 좌석별 임무 | `demo-witch-3d.js`, `witch-dialogue.js`, `demo-campaign.js` |
| 최종 검수 수정 9건 | 광차·방패 사격 안내가 실제 든 도구 이름을 읽음, 보스의 "지금 쓰는 도구"와 `보유 변이: …` 구분, 변이 카드·열린 안내·열린 도움말이 입력 장치 전환을 바로 따라감, 마인드맵은 `+ / −` 버튼 안내·예전 `1`/`2` 키는 예전 방식에서만 표시, 좌석 배지가 "시작!" 배너와 월드 표식(예: "베기!")을 피함 | `demo-campaign.js`, `branch-minigames.js`, `branch-minigames-3d.js`, `body-parts.js`, `touch-controls.js`, `app.js`, `render3d.js` |
| 문서 | 위 변경을 출처(파일:함수)와 함께 반영 | `AI_HANDOFF.md`, `README.md`, `UNITY_PORT_CHECKLIST.md` |

새 파일: `UNITY_PORT_CHECKLIST.md`, `work/audit-cycle-routes.cjs`, `work/audit-endless.cjs`, `work/campaign-fixture.cjs`, `work/hellsite/src/endless.js`.

## 검증한 것

저장소 루트에서 실행합니다.

```
python work/hellsite/build.py
node work/audit-cycle-routes.cjs
node work/audit-endless.cjs
node work/audit-branch-minigames.cjs
node work/audit-runaway-cart.cjs
node work/audit-form-relay.cjs
node work/audit-prison-keys.cjs
node work/audit-witch-battle.cjs
node work/audit-gate-input.cjs
node work/fair-relay-check.cjs
node work/audit-boss-play.cjs
```

- 10개 모두 종료 코드 0. 주요 집계: 분기 307/307(배지 배치 회귀 1건 추가), 무한 8/8·결계 296회 클리어, 마녀 513승, 구형 왕좌전 120/120. 검사 기대값은 고치지 않았습니다.
- 수정과 분리된 작업자가 브라우저에서 확인: 1280×720 키보드, 844×390 가로 터치 에뮬레이션. 무한 2열쇠 감옥, 관문→보스 전환, 무한 5→6라운드 점수·목숨 전이, 스토리 3회차 방패·풀무 경로, 입력 장치 전환, 증기 수문 배지 배치. 콘솔 오류 없음.
- 스토리 보스와 무한 5라운드 보스는 결과를 강제하지 않고 시연자 자동 풀이로 승리. 무한 1~4라운드는 준비용으로 결과를 강제했습니다.

## 확인하지 않은 것

- 실제 휴대폰·태블릿 터치(여러 손가락, 가로 안전 영역, 소리)
- 처음 하는 두 사람의 난이도·클리어 시간·실패율 (자동 검사의 시간은 사람 시간이 아님)
- 보스 안 분기 판 6종 전체의 화면 배치 (일부 표본만 확인)
- GitHub 원격의 최신 상태 (`git fetch` 미실행)

## 다음에 할 일

1. 공유 여부 결정: `AGENTS.md`대로 `git fetch origin`으로 원격을 확인한 뒤 작업 브랜치에 커밋·푸시하고 PR을 엽니다. 이 문서도 같은 커밋에 넣습니다.
2. 배포: `.openai/hosting.json`은 루트 `dist` 폴더를 배포합니다. `work/hellsite/dist/index.html`을 `dist/index.html`로 복사하고 해시를 비교한 뒤, 기존 `project_id`로 배포합니다.
3. 실기기·2인 플레이 시험을 위 "확인하지 않은 것" 기준으로 진행합니다.

미커밋 변경은 이 PC에만 있으므로, 다른 PC나 원격 Codex는 1번이 끝나기 전까지 이 작업을 볼 수 없습니다. 기존 변경을 `stash`·`reset`·`checkout`·`clean`으로 지우지 마세요.

## 작업 방식 메모

작업이 반복적으로 끊겨서 다음 방식으로 진행했습니다. 이어받을 때도 같은 방식을 권장합니다.

- 브라우저를 쓰는 작업은 한 번에 하나만 실행하고, 10~15분 단위로 나눕니다.
- 수정 1건마다 진행 기록을 남깁니다.
- 수정과 검수는 다른 작업자가 맡습니다.

세부 재현 절차·스크린샷 경로는 아래 세션 기록에 있습니다. 세션용 임시 폴더라 정리될 수 있으며, 필요한 결론은 이 문서에 모두 옮겼습니다.

- 진행 기록은 당시 작업 환경에 보관한 로컬 파일입니다.
- 당시 검수 스크린샷 40개는 저장소 외부에 보관했습니다.
