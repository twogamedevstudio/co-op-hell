# 온라인으로 둘이 하기

두 기기에서 같은 버전의 HTML을 엽니다. PC와 휴대폰을 섞어도 됩니다. 휴대폰은 **HTTPS 주소를 기본 브라우저에서 열고 가로로** 놓으세요. 파일 미리보기나 메신저 내장 브라우저에서는 전체 화면, 터치, 네트워크가 제한될 수 있습니다. PC에서 파일을 직접 열면 숫자 코드로 연결할 수 있습니다.

현재 후보는 `04336d5ac65cdb2e`(프로토콜 **v6**)입니다. `duet-wire.js`는 v5 클라이언트를 `'version'`으로 거절합니다. 두 기기에서 같은 HTML을 다시 열어 시작하세요.

1. 1P가 타이틀 왼쪽 위의 **온라인 2인 → 방 만들기**를 누릅니다. **코드 공유**(`navigator.share`)로 8자리를 보내세요. 미지원 기기에서는 **코드 복사**를 쓰고, 공유 오류 시에는 취소한 경우를 제외하고 복사를 시도합니다. 초대 링크와 QR은 외부 HTTPS 주소에서만 만듭니다.
2. 2P가 **온라인 2인 → 붙여넣기**를 누르면 클립보드의 초대 문구나 `#join=` 링크에서 8자리를 추출합니다. 클립보드 읽기가 막히면 입력칸을 길게 눌러 붙여넣거나 직접 입력하세요. 링크를 열거나 QR을 읽어도 코드만 채워집니다. 마지막 **입장**은 직접 누릅니다.
3. 1P가 **스토리**, **무한**, **한 판**, **마녀전** 중 하나를 고릅니다. **한 판**은 검·지팡이 협동 5종과 변신 미니게임 10종으로 총 15종입니다. 짧은 첫 시연은 **쿵! 유령 깨우기**를 추천합니다.
4. 각자 자기 색 문양을 길게 눌러 문을 엽니다. 호박색 검사는 1P, 민트색 마법사는 2P입니다. 손을 뗀 뒤 머리 위에 뜨는 다음 조작을 따라갑니다.

| 동작 | PC | 휴대폰 |
| --- | --- | --- |
| 이동 | WASD 또는 방향키 | 왼쪽 스틱 |
| 준비 · 행동 | Space 또는 Enter | 자기 문양 길게 · 오른쪽 행동 버튼 |
| 몸통 능력 | Q 또는 Shift | 시간 정지 |
| 부위 선택 | 자기 쪽 카드 클릭 또는 이동 후 행동 | 자기 카드 터치 |
| 함께 멈추기 | Esc 또는 일시정지 | 오른쪽 위 일시정지 |

한 기기의 키 배열 두 가지는 **자기 자리 하나**에만 적용됩니다. 상대의 준비나 부위 선택을 대신할 수 없습니다. 대사 한 줄은 누구나 넘길 수 있습니다. 장면 건너뛰기, 재개, 다음 판 선택과 재도전은 1P가 합니다. 2P가 명시적으로 나가면 1P는 같은 방에서 다른 친구를 받을 수 있습니다.

## 연결이 불안할 때

- **직접 연결을 먼저 권합니다.** 양쪽이 같은 빌드인지 확인하고, 회사·학교·셀룰러 환경에서 연결이 막히면 1P가 **중계 방 만들기**를 눌러 새 코드를 보내세요. 9로 시작하면 중계 방입니다. 응답이 늦어 움직임이 무거울 수 있습니다. 둘 다 어려우면 한 기기에서 로컬 2인으로 플레이할 수 있습니다.
- 앱·탭을 전환하거나 화면을 세우면 함께 멈춥니다. 이때는 상대의 통신을 60초까지 기다립니다. 실제 플레이 중에는 무응답 9초, 로딩 중에는 16초가 지나면 연결 복구로 넘어갑니다. 이는 연결 판단 기준이지 그동안 게임 시간이 흐른다는 뜻은 아닙니다.
- 일시적인 단절이면 탭을 유지하고 자동 재접속을 기다립니다. 실패하면 **다시 연결**을 누릅니다. 두 장면 중 더 진행한 시점까지 입력을 맞추고 양쪽이 가로 화면과 게임 탭으로 돌아오면 1P가 **계속하기**를 누릅니다.
- 지원 기기에서는 화면이 켜져 있도록 Wake Lock을 요청합니다. 탭 보존을 보장하지는 않습니다. **새로고침·탭 종료·운영체제의 탭 폐기 후에는 새 방이 필요합니다.** 메모리의 참가권이 사라지며 새 방에서 이전 판을 이어갈 수 없습니다.
- 각 브라우저가 최고 승수와 엔딩을 따로 저장합니다. 온라인 순위표나 계정 간 저장 동기화는 없습니다. 시연 자동 플레이와 강제 승패는 기록에 넣지 않습니다.

## 시연에 쓰는 서비스

입장 전까지 모든 그림·모델·음향·글꼴과 두 연결 라이브러리를 HTML 안에서 읽습니다. 초대 주소의 `#join=` 뒷부분은 읽은 직후 주소 표시줄에서 지웁니다. 새 방 만들기나 입장을 누른 뒤에만 해당 연결을 엽니다.

| 방식 | 서비스와 전송 | 제한 |
| --- | --- | --- |
| 방 만들기 | [PeerJS](https://peerjs.com/client/faq)의 공개 연결 서비스와 WebRTC 데이터 채널. 방 찾기에 코드가 포함된 Peer ID를 이용합니다. | 서비스와 상대에게 통신 주소 등 연결 정보가 보일 수 있습니다. 공유기나 방화벽에 따라 연결되지 않을 수 있습니다. |
| 중계 방 만들기 | [EMQX 공개 브로커](https://www.emqx.com/en/mqtt/public-mqtt5-broker)로 WSS 연결. 코드로 유도한 임시 주제 하나에서 키를 교환하고 참가권·게임 입력은 ECDH, AES-GCM으로 처리합니다. | 공용 테스트 서비스입니다. 지연, 중단, 접속 제한이 있을 수 있습니다. 브로커에는 연결 주소, 주제와 트래픽 등의 메타데이터가 노출됩니다. |

방 코드는 본인 확인 수단이 아닙니다. 신뢰하는 친구와만 공유하세요. 닉네임·채팅·카메라·음성·화면을 전송하지 않습니다. 별도 서버에서 참가자를 인증하거나 장시간 방을 유지하지 않습니다. 상용 서비스 전에는 자체 인증·접속 제한, 관리 가능한 시그널링·TURN 또는 전용 중계와 운영 정책을 마련하세요.

HTTPS 배포 시 `0.peerjs.com`에 대한 HTTPS/WSS, 선택 중계용 `wss://broker.emqx.io:8084/mqtt`, WebRTC의 ICE 연결 가능 여부를 실제 서비스 환경에서 확인하세요. 정적 HTML 한 파일로 동작합니다. 외부 스크립트 CDN이나 API 키를 추가할 필요가 없습니다.

## 엔진 연결 지점

- `work/hellsite/src/duet.js`는 방·초대·준비와 중단을, `duet-wire.js`는 두 자리 연결과 재입장을, `duet-relay.js`는 선택한 중계를 담당합니다. 포함한 배포물과 라이선스는 `work/hellsite/vendor/`에 있습니다.
- 1P가 판마다 모드, 32비트 시드, 새 세션 번호를 보냅니다. 양쪽이 동시에 준비된 뒤 `app.js:playPair`가 인트로·성문·게임의 공통 규칙에 초당 60회씩 두 입력을 함께 넣습니다. 입력이 오지 않으면 시간도 앞서가지 않습니다.
- `duet-sync.js`와 Unity의 `Runtime/DuetTimeline.cs`는 한 프레임에 좌석당 16비트를 씁니다. 0–3은 좌우상하, 4는 행동 유지, 5–8은 방향 누름, 9는 행동 누름, 10은 시간 정지, 11–13은 부위 번호(1–5), 14는 1P 장면 생략, 15는 다음 대사입니다. 매 60틱마다 게임 상태의 요약값을 대조합니다. 불일치하면 진행을 중단합니다.
- 순서가 보장되는 채널을 연결하고 `[f, epoch, start, ack, inputs, check, hash]`를 주고받습니다. 직접 연결은 입력이 생기면 즉시, 중계는 기본 6틱 묶음으로 전송합니다. 지연이 높을 때 양쪽을 같은 속도로 늦추고, 보내기 전에 쌓이는 입력 수를 제한합니다. 함께 멈추기는 `Seal → Align`, 재개는 `Resume`을 사용합니다.
- 탭이 유지된 채 통신 채널이 바뀔 때는 이전 연결이 아직 살아 보여도 두 쪽 모두 `Recover()`로 멈춥니다. 반환값은 실제 실행한 틱 수입니다. 이 값을 교환해 `Resend(상대 값)`로 필요한 입력부터 다시 보낸 뒤 `Seal → Align`으로 더 진행한 장면까지 맞춥니다. 이전 채널이 받았다고 알린 입력 중에는 재개하면서 취소한 조작이 섞일 수 있어 예전 확인 번호를 그대로 쓰면 안 됩니다. 두 기기가 준비되면 호스트가 재개합니다.
- Unity 패키지에 포함한 것은 입력·검증·복구 로직입니다. 방 UI와 통신 서비스를 여는 부분은 HTML에 구현했습니다.

## 검수 재현

Python 3.10 이상, Pillow와 Node.js를 준비하고 저장소 루트에서 로컬 검사를 실행합니다. 마지막 명령에는 .NET 8 SDK가 필요합니다.

```sh
python work/hellsite/build.py
node work/audit-interference.cjs
node work/audit-boss-guides.cjs
node work/audit-duet-wire.cjs
node work/audit-duet-sync.cjs
node work/audit-duet-latency.cjs
node work/audit-unity.cjs
```

아래 명령은 `--live`를 지정해야만 외부 시연 서비스에 접속합니다. 일회용 브라우저 프로필 두 개와 임시 방 하나를 사용합니다. `playwright-core`와 Chrome을 준비하고 필요하면 `CHROME_PATH`를 지정하세요. QR 사진 판독에는 `sharp`, `jsqr`이 추가로 필요합니다. 선택한 Firefox와 WebKit은 Playwright에 맞는 엔진을 설치하세요. `--out` 경로에 초대 코드 화면도 저장되므로 방을 닫은 뒤만 보관·공유하세요.

```sh
node work/verify-duet.cjs --live --file --pair=pc-pc --games=ghostDrum,story,endless,witch --third --drop
node work/verify-duet.cjs --live --canvas --pair=pc-touch --reseat --score
node work/verify-duet.cjs --live --pair=pc-touch --qr --portrait --sizes --rotate --drop-host --games=ghostDrum
node work/verify-duet.cjs --live --pair=pc-touch --guest=webkit --gpu --qr --long --relay --rotate --portrait --drop --games=ghostDrum,witch,witch,witch
node work/verify-duet.cjs --live --pair=touch-pc --guest=firefox --canvas --boards
node work/verify-duet.cjs --live --pair=pc-touch --gpu --qr --paste --boards
node work/verify-duet.cjs --live --pair=pc-touch --gpu --qr --paste --boards --drop-spells --only=bladePrism,runeAnvil,blinkSlash,meteorParry,twinSeal,witch
node work/verify-duet.cjs --live --pair=pc-touch --gpu --long --qr --paste --boards --drop-spells --only=barrelBlast,lanternLabyrinth,shieldVolley,ghostTether,steamSluice,sledGale,magnetCrane,ghostDrum,duckParade,cakeFlight,witch
node work/verify-duet.cjs --live --pair=touch-touch --canvas --relay --boards --only=witch --drop-spells
node work/verify-duet.cjs --live --pair=touch-touch --canvas --relay --boards
node work/verify-duet.cjs --live --pair=pc-touch --canvas --journey --games=story,witch,endless --path=WWW --retry
node work/verify-duet.cjs --live --pair=pc-touch --canvas --journey --games=story --path=LLW --retry
```

- 브라우저 검사는 배포된 사이트를 바꾸지 않습니다. HTTPS 검사는 빌드한 HTML을 테스트 주소에 로컬로 제공하고 연결만 실제 서비스에 보냅니다. `--file`은 PC 로컬 파일의 코드 입력을 검사합니다.
- `--boards`는 15종의 화면에 그려진 안내를 읽어 키보드나 터치로 조작합니다. 위의 `--only` 목록으로 협동 5종 또는 변신 10종에 마녀전을 더해 검사합니다. `--only=witch`만 지정하면 광차 복귀와 물건 교체 후 여섯 점을 얻는지 확인합니다. `--gpu`는 하드웨어 WebGL 2를 요구합니다.
- `--boards --only=witch --drop-spells`는 강제 회전 도중 게스트 연결을, 물건 교체 도중 호스트 연결을 끊습니다. 재입장 시 남은 시간과 봉인 점수, 판과 물건이 일치해야 합니다. 재개한 뒤에도 화면에 그려진 안내만 따라 여섯 점을 얻는지 검사합니다.
- `--score`는 별도 프로필에서 추첨된 분기판을 안내대로 한 번 이긴 뒤 일반 패배 세 번과 새로 고침 후의 두 최고 기록을 확인합니다. `--reseat`는 2P가 도중 나간 뒤 새 탭이 재입장하는 검사입니다. `--journey`는 동기화된 시점에 개발용 자동 플레이와 강제 결과를 사용해 긴 분기와 두 엔딩을 검증합니다. `--canvas`는 WebGL이 없는 기기용 렌더러를 씁니다.
- 모바일은 브라우저 에뮬레이션입니다. 실제 서로 다른 기기, Wi-Fi와 이동통신, iPhone Safari와 Android Chrome에서 성능과 복귀 동작을 다시 확인하세요.
