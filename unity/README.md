# 협동 게임 지옥 · Unity 가져오기

이 패키지로 Windows 또는 macOS의 Unity 프로젝트에서 스토리와 무한 원정, 기본 관문 3종과 변신 게임 10종, 마녀의 회전 결계, 캐릭터 전시와 이야기 컷을 시험할 수 있습니다. 브라우저용 전체 연출은 별도 `index.html`에서 실행합니다.

## 압축 파일을 받았다면

1. Unity의 빈 3D 프로젝트를 엽니다. 샘플 셰이더는 Built-in Render Pipeline을 기준으로 작성했습니다. 새 프로젝트라면 3D Core 템플릿으로 시작하세요.
2. 압축을 풀고 `Assets/CoopHell` 디렉터리를 프로젝트의 `Assets` 아래에 복사합니다. 기존에 같은 이름의 디렉터리가 있으면 먼저 다른 테스트 프로젝트에서 확인하세요.
3. 컴파일과 미디어 임포트가 끝나면 Unity 메뉴의 **Tools → Co-op Hell → Build assets and playtest scene**을 누릅니다.
4. Project 창에서 선택된 `Assets/CoopHell/Generated/ArcadePlaytest.unity`를 열고 16:9 Game 뷰에서 Play를 누릅니다. 처음에는 병아리 뽑기가 열립니다.

처음 연 프로젝트에 비어 있는 이름 없는 씬 하나만 있으면 그 씬에 생성합니다. 다른 작업이 있는 이름 없는 씬은 먼저 저장 위치를 묻습니다. 취소하면 생성이 중단됩니다. 이미 저장한 씬은 미저장 수정이 있어도 그대로 유지하고 테스트 씬을 별도로 만듭니다. 다시 실행하면 생성한 메시·재질·프리팹은 갱신하고 같은 이름의 씬은 새 이름으로 저장합니다. 직접 수정할 프리팹과 재질은 `Generated` 밖으로 복제하거나 Variant로 만드세요.

### 미리보기 키

| 키 | 동작 |
| --- | --- |
| F1 / F2 / F3 / F4 | 광차 / 대장간 / 감옥 / 마녀 결계 연습. F4에서 X로 기본과 다섯 회차 구성을 순환 |
| F5 / F6 | 새 무작위 스토리 / 무한 시작. 이미 시작한 원정은 끝납니다 |
| 1 / 2 / 3 / 4 | 병아리 뽑기 / 유령 깨우기 / 오리 행진 / 팬케이크 |
| 5 / 6 / 7 / 8 / 9 / 0 | 보석 베기 / 용암 빗장 / 방패 반격 / 썰매 / 화약통 볼링 / 유령 꿰기 |
| WASD + Space / 방향키 + Enter | 1P 이동과 행동 / 2P 이동과 행동 |
| Q 또는 왼쪽 Shift / 슬래시 또는 오른쪽 Shift | 1P / 2P 몸통으로 시간 정지 |
| X / R / Esc | 연습 조합 전환 / 연습 또는 종료한 무한 다시 시작 / 일시정지·재개 |
| A·D + Space / 좌우 방향키 + Enter | 각자 부위 선택 및 확정. 통과와 결계 재도전은 둘 중 하나의 행동 키 |
| Space + Enter | 두 사람이 함께 성문 충전 |
| V | 숫자 키로 연 판이나 F4 결계에서 두 자리 시연 시작. 한 번 더 누르면 직접 하기 |
| Tab | 캐릭터 전시. 두 사람의 행동 키를 함께 누르면 하이파이브 |
| I / C / O / P | 첫 인트로 / 짧은 재도전 / 일반 엔딩 / 진 엔딩 |
| F / Space 또는 Enter / Esc | 연출 자동 넘김 / 다음 컷 / 연출 건너뛰기 |

씬의 `ArcadePlaytest`에서 `seed`와 `reducedMotion`을 지정할 수 있습니다. 표준 입력 관리자 또는 Input System의 키보드를 읽습니다. 터치·게임패드의 웹 조작과 네이티브 샘플 키보드 연결은 별개입니다.

### 가져온 프로젝트에서 검증하기

1. **Tools → Co-op Hell → Verify duet recordings**를 실행합니다. Console에서 `15 recordings and 6 boss rehearsals verified`가 포함된 검증 결과를 확인합니다. 씬을 열지 않아도 가져온 규칙과 입력이 일치하는지 확인할 수 있습니다.
2. 테스트 씬의 숫자 키로 판을 고르고 V로 시연합니다. X로 대체 조합을 고른 뒤 다시 V를 누르면 바뀐 물건의 해법을 볼 수 있습니다. 원정에서는 이 시연이 꺼져 있고 기록에 반영되지 않습니다.
3. **F4 → X로 결계 선택 → V**로 마녀전을 재생합니다. 첫 광차를 보류하고 다른 판을 끝낸 뒤 복귀합니다. 마지막 판의 물건과 규칙이 바뀌어도 1점은 남습니다. 이 시연은 봉인마다 두 사람의 첫 번째 미복구 부위를 골라 계속합니다. 도중에 Esc로 멈추거나 V로 직접 조작으로 돌아갈 수 있습니다.
4. `Source/duets.bytes`와 `Source/witch.bytes`에는 웹에서 생성한 60Hz 입력과 시드, 판 구성 식별자가 있습니다. `MatchExample`이 `Match` 또는 `Expedition`에 입력을 주면 C#에서 승패를 계산합니다. 변신 판정이 달라졌다면 새 소스에서 패키지를 다시 만드세요.

## 소스에서 패키지 다시 만들기

저장소의 `unity/Assets`에는 편집할 코드와 셰이더가 있습니다. 먼저 내보내기로 모델·그림·사운드·글꼴·규칙을 합쳐야 합니다. Node.js 22 이상, FFmpeg, Python 3.10 이상과 fontTools의 WOFF2 지원을 준비하고 저장소 루트에서 실행합니다.

```sh
python -m pip install "fonttools[woff]"
node work/export-unity.cjs ../CoopHell-Unity
```

완성된 `../CoopHell-Unity/Assets/CoopHell`을 위의 2번부터 사용합니다. 대상은 비어 있는 새 폴더를 권장합니다. `--core`는 코드와 판정, 메시 검사만 할 때 사용하는 옵션입니다. 그림·글꼴·소리가 빠져 있어 이 옵션으로 만든 폴더는 씬 생성에 사용할 수 없습니다.

### 판정과 연출의 경계

- `Runtime/Rules.cs`의 `Rules`에 `Source/rules.json`을 역직렬화하고 `Validate()`를 부릅니다. `Story`의 시드는 부호 없는 32비트입니다. `FinishGate`가 실제 통과 경로와 변이를 보관합니다. `RetryBoss`가 입장 시점을 복원하고 각 봉인 때 `SealReward`의 반환값만큼 남은 초를 더합니다. 마지막 보상 후 `TrueEnding`을 읽습니다.
- `Expedition`은 한 원정에 한 번 생성합니다. `ReadyGate`의 두 좌석 충전 후에만 `Tick`을 부릅니다. `JourneyPhase.Reward`에서는 좌석별 선택을 `Claim`에 넘기고 `Continue`와 `Retry`에서 `Advance`를 호출합니다. 현재 판은 `ActiveCart`, `ActiveClassic`, `ActiveBranch`로 구별합니다. 결계의 회전과 형태 보정은 `BossRoom`이 관리합니다. 마녀는 광차를 보관하고 이웃 판을 강제하거나 마지막 판을 다른 게임으로 교체합니다. `Omen`, `Refit`, `Rewrite` 상태에서 규칙 시계는 멎습니다.
- `DuetTimeline.cs`에서 웹과 같은 16비트 입력을 60Hz로 묶습니다. 직접 연결과 중계 묶음, 지연 시 속도 조절, 상태 확인과 재접속을 지원합니다. 웹의 방 만들기와 QR 및 통신 UI는 HTML에 있습니다. 네이티브에서 사용하려면 순서가 보장되는 전송 채널과 방 수명 관리를 연결하세요. 통신 채널이 바뀌면 두 기기에서 `Recover()`의 반환값을 교환하고 `Resend`에 상대 값을 넘깁니다. 패키지의 `UNITY_PORT_CHECKLIST.md`에 호출 순서가 있습니다.
- `CartRoom`과 `CartCourse`, `CartTools`가 광차·선로·도구를, `ForgeRoom`과 `PrisonRoom`은 대장간과 감옥을 담당합니다. 웹과 같은 경과 시간과 좌석 입력으로 테스트할 수 있습니다.
- `Endless.Next()`와 `Finish()`가 추첨 주머니, 목숨, 다섯 번째 결계, 두 최고 기록을 관리합니다. 저장 위치와 저장소 오류 처리는 호스트가 결정합니다. 비보조 원정 종료 시 최고 승수와 최고 점수를 각각 기록하세요.
- `Match*.cs`는 열 가지 분기 판정을 C#만으로 실행합니다. 좌표는 논리 화면 960 × 540에서 오른쪽·아래쪽이 양수입니다. `InputFrame`의 `Held`는 지속 상태이고 `Pressed`와 `Freeze`는 새 눌림입니다. 긴 프레임을 나눌 때 새 눌림은 첫 틱에만 넣습니다. `ReleaseInputs()`는 일시정지 및 재진입에 사용합니다.
- `StoryReel.cs`는 그림, 단어, 말하는 역할, 신호, 자동 넘김과 페이드를 밀리초로 처리합니다. 연속된 같은 세트는 카메라 시간 `SetTime`이 이어집니다. 다음 컷의 몸짓과 입 모양은 `Current`와 `Mouth`에서 읽습니다. `transform`, `combine`, `tear`, `trueFinale`는 **초** 단위입니다.
- `Source/lowpoly.bytes`는 CHM2 메시 스트림입니다. 내보낼 때 Z축과 삼각형 순서를 뒤집었습니다. Unity 쪽에서 다시 뒤집지 마세요. RGB는 면 색, A는 발광량입니다. `Source/manifest.json`에 모델별 삼각형 수와 표정 패치 수가 있습니다. `MoonActor`는 분리된 관절과 표정 메시를 움직이고 `MoonExpression` 셰이더는 검·지팡이·물건의 표정 4종씩을 두 줄로 읽습니다.
- `Rules.GetPose(form, torso, boots, boarded)`가 12개 형태와 8개 자세에 맞는 3×4 소켓 행렬을 반환합니다. `ArcadeBody`의 피벗 아래에 획득한 부위만 붙입니다. 웹 좌표 반전은 내보낼 때 끝납니다. `ArcadeCinema`는 손바닥 또는 검과 지팡이의 접점을 읽습니다.
- `Audio/Effects`의 WAV는 웹에서 쓰는 음 높이·리듬·잡음 공식에서 만들었습니다. `line_*`은 대사 박자에 맞춘 짧은 합성음입니다. 실제 배우의 음성 녹음은 포함하지 않습니다. `Expedition.Sound`, `ReadyGate.Sound`, `Match.Sound`와 `StoryReel.Signal`이 재생할 클립 이름을 전달합니다. `Credits`에 음악 출처와 두 OFL 글꼴의 고지가 있습니다. 이사만루 원본은 웹 빌드에만 포함합니다.

```csharp
var rules = UnityEngine.JsonUtility.FromJson<CoopHell.Rules>(rulesFile.text);
rules.Validate();
var round = new CoopHell.Match(rules, "ghostDrum", 71u,
    left: "magnet", right: "drum");
round.Sound += PlayEffect;
var state = round.Tick(1.0 / 60.0,
    new CoopHell.InputFrame(0, 0, true, true),
    new CoopHell.InputFrame(0, 0, false, false));
```

### 검수 범위

저장소 루트에서 `node work/audit-unity.cjs`를 실행합니다. .NET 8 SDK가 필요합니다. 웹과 같은 입력을 넣고 열 판의 상태와 소리 사건, 다섯 회차의 승패 조합, 결계 보상과 재도전, 무한 모드 기록, 대사와 효과음 시점, UV와 WAV 구조를 검사합니다. `work/port-duet.cjs`로 생성한 웹의 두 입력열을 C#에 다시 넣어 프레임, 패킷 순서와 해시를 확인합니다. 이 검사는 인터넷에 연결하지 않습니다.

Windows Unity 6000.3.26f1 Built-in 프로젝트에서 110개 기본 메시와 표정 레이어 12개, 프리팹 64개, 삽화와 표정 19장, 효과음 96개, 배경음 2곡과 두 글꼴의 연결을 확인했습니다. 플레이 모드에서 열 판의 15조합과 마녀전 6구성, 모션 감소 마녀전을 재생했습니다. 실기기에서 두 사람이 플레이하는 검사는 남아 있습니다.

`ArcadeRehearsal.cs`에서 `BossRoom`의 단계와 진행률에 맞춰 마녀를 소환하고 판을 회전합니다. 물건을 바꾸는 동안에는 해당 조합을 원형 문양 안에 표시합니다. 모션 감소를 켜면 회전과 확대를 생략합니다.

네이티브 샘플은 키보드 기준이며 스토리 인트로 여부와 무한 기록을 PlayerPrefs에 저장합니다. 웹판의 터치·패드, 도감 해금과 일반 엔딩 조합 저장, 음성 읽어주기, 해상도 적응, 메뉴와 디버그 도구는 웹에서 확인하세요. 게임 판정은 C#에서 구동하며 결계 회전, 부위 결합·뜯김·변신, 안개와 화면 분할 등은 웹 전용 카메라와 이펙트가 더 많습니다. 세부 판정과 검수 순서는 `UNITY_PORT_CHECKLIST.md`를 보세요.
