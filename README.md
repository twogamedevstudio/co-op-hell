# Co-op Hell · 협동 게임 지옥

[Play in your browser · 바로 플레이](https://co-op-hell.goldenacorn4096.chatgpt.site/) · [Report a bug · 버그 제보](https://github.com/twogamedevstudio/co-op-hell/issues)

Two players share one keyboard or touchscreen. Start with **게임 시작**. On the mine cart, both players must steer in the same direction and jump together. Open **옵션 → 미니게임 선택** to practice a specific challenge.

| Player | Move | Action |
| --- | --- | --- |
| 1 | W A S D | Space |
| 2 | Arrow keys | Enter |

On a phone or tablet, turn the device sideways. Each player uses one half of the screen.

## Run and test locally

From the repository root, use Python 3.10+ and Node.js 18+. No package installation is needed.

```sh
python3 work/hellsite/build.py
node work/audit-runaway-cart.cjs
node work/audit-gate-input.cjs
```

Open `work/hellsite/dist/index.html` in a browser. The build bundles scripts, styles, artwork, fonts and music into one HTML file. The full check list appears under **빌드와 확인** below.

## Reproduce a gameplay issue

Include the stage, both players’ forms, browser and input method. List what each player pressed and whether the inputs were simultaneous. Describe the expected and actual result. For timing issues, a short recording helps.

See the [source guide and gameplay notes](AI_HANDOFF.md) for the files behind each stage. Music and font credits are available in the game. See the license scope below.

## License · 라이선스

The [MIT License](LICENSE) applies only to original source code authored for Co-op Hell, including game logic, UI code, build scripts and tests. It does not cover artwork, models, audio, fonts, story text, logos, names or other branding. Third-party materials remain under their own terms. Bundling files into a single HTML page does not change these boundaries.

이 프로젝트에서 직접 작성한 게임 로직, UI 코드, 빌드 스크립트와 테스트 등 원본 소스 코드에만 [MIT 라이선스](LICENSE)를 적용합니다. 그림, 모델, 음원, 글꼴, 스토리 문구, 로고, 명칭과 브랜드는 제외합니다. 외부 자료는 각 자료의 이용 조건을 따릅니다. 단일 HTML 빌드에 포함된 자료에도 같은 구분이 적용됩니다.

## 한국어 안내


믹스독과 Codex에서 개발을 이어갈 때는 [공동 작업 안내](AGENTS.md)에서 최신 변경을 받는 방법을, [개발 인수인계](AI_HANDOFF.md)에서 기능별 소스 위치를 확인하세요.

로컬 2인용 협동 게임입니다. 타이틀의 **게임 시작**을 누르면 광산, 대장간, 지하 감옥을 지나 마녀의 회전 결계에 도전합니다.

- 전 구간 기본 조작은 **1P WASD + Space**, **2P 방향키 + Enter** 하나로 통일되어 있습니다. 형태가 바뀌어도 이동 키나 역할 자리는 바뀌지 않으며, 형태 고유 액션(단발 탭 / 유지 홀드 / 0.25초 차징 후 놓기)과 사거리·협동 효과만 달라집니다.
- 관문에서 **승리**하면 두 도구가 모두 **+1 강화**(최대 +3)된 뒤 마녀의 저주로 한 플레이어가 새 소품에 변신하며 **강화 수치가 그대로 유지**됩니다. 관문에서 **실패**하면 마녀가 전경의 두 물건을 번갈아 살피다 한 플레이어를 변신시키고 다음 관문으로 넘어갑니다.
- 우측 상단 **옵션 → 미니게임 선택**에서 마녀 원정 4개 관문과 12종 플레이어블 형태(36개 조합) 연습, 기존 30개 미니게임과 왕좌 원정을 열 수 있습니다. 인트로는 `ESC` 또는 **건너뛰기** 버튼으로 즉시 넘길 수 있습니다.
- 1단계 **미친 폭주 광차**는 1P `D`, 2P `←`로 탑승한 뒤 끝까지 3인칭으로 자동 순항합니다. 두 사람이 같은 방향을 눌러야 선로 변경과 가속·감속이 됩니다. 끊어진 선로에서는 `SPACE`+`ENTER`로 함께 도약하고, 중반 이후에는 몬스터의 공격 예고를 보고 각자의 행동 키로 맞서거나 선로를 바꿔 피하세요. 해골은 두 사람 모두 맞혀야 쓰러집니다. 화살표 선로에서 `S`+`↓`를 정차 확인까지 누르면 키를 놓아도 멈춥니다. 회전 결계에서도 같은 조작으로 더 짧은 선로를 달립니다.
- **펄펄 대장간**은 60초 안에 세 번 단조합니다. 매번 새 위치에 놓이는 손잡이에서 1P `A/D`, 2P `←/→`를 같은 방향으로 눌러 모루판을 돌리고 표식에서 함께 놓은 뒤, 자기 색 원에서 행동 키로 타격합니다. 치는 도중 원이 옮겨지면 따라갑니다.
- **지하 감옥**은 60초 안에 **룬 사다리 → 쇠사슬 길 → 간수 야바위** 순서로 열쇠 세 개를 모읍니다. 사다리로 이어진 룬 다섯 쌍을 누르고, 문 앞에서 시작하는 색 선을 따라 걷고, 2P가 밝힌 열쇠 간수를 1P가 한 번 잡은 뒤 떠돌며 섞이는 간수들 사이에서 2P가 진짜를 붙잡습니다.
- **마녀의 회전 결계**는 90초 동안 광산·대장간·감옥 세 구역을 돌며 구역마다 목표를 두 번 달성해 봉인하는 최종전입니다. 회전 직후 1.2초 카운트다운 뒤 키를 다시 떼지 않아도 즉시 조작이 이어지며, 마녀의 실시간 저주는 진행 상태와 강화 수치를 보존한 채 새 형태의 실제 능력과 조작 특성을 즉시 반영합니다. 패배 시 현재 모습과 강화를 유지하는 **결계 재도전** 또는 **처음부터 다시**를 고를 수 있습니다.
- 메인 캐릭터 마녀의 3D 모델·표정·입 모양과 초상화 말풍선이 실시간으로 연동되어 회전 예고, 저주 주문, 관문 실패 대사를 전달합니다.

브라우저가 기본 포인터를 터치처럼 정밀도가 낮고 호버할 수 없는 입력으로 감지하면 모바일 조작을 사용합니다. 휴대폰·태블릿 한 대를 가로로 놓고, 왼쪽은 1P, 오른쪽은 2P가 맡으세요. **✥** 조이스틱으로 이동하고, **①** / **②** 행동 버튼은 필요에 따라 길게 누른 뒤 놓으세요. 터치스크린이 있어도 마우스가 기본 포인터인 PC에서는 키보드 조작을 유지합니다.

## 빌드와 확인

저장소 루트에서 Python 3와 Node.js 18 이상으로 실행합니다. 의존성 설치는 필요 없습니다.

    python3 work/hellsite/build.py
    node work/fair-relay-check.cjs
    node work/audit-boss-play.cjs
    node work/audit-witch-battle.cjs
    node work/audit-form-relay.cjs
    node work/audit-prison-keys.cjs
    node work/audit-runaway-cart.cjs
    node work/audit-gate-input.cjs

Windows에서 Python 명령은 `python`을 사용하세요. 플레이 파일은
`work/hellsite/dist/index.html`이고, 데스크톱이나 모바일 브라우저에서 열면 됩니다.

게임 기믹과 HUD는 `work/hellsite/src/`에 있습니다. `run.js`는 원정·상점·NPC,
`fusion-boss.js`와 `fusion-fair.js`는 왕좌전, `minis.js`와 `arcade-*.js`는
미니게임 조작과 판정을 담습니다. `art/`에는 빌드가 참조하는 이미지·음악·글꼴이 들어 있고,
게임 화면의 음악·글꼴 크레딧에서 출처와 라이선스를 확인할 수 있습니다.
