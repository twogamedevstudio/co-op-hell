# 협동 게임 지옥 공동 작업

믹스독과 Codex는 저장소 `twogamedevstudio/co-op-hell`을 함께 사용한다. 완성된 변경의 기준은 GitHub의 `main`이다. 사용자가 작업 브랜치나 PR을 지정하면 그곳에서 이어간다.

## 작업을 시작할 때

- 새 환경에서는 `git clone https://github.com/twogamedevstudio/co-op-hell.git`으로 작업 사본을 만든다. 기존 사본에서는 `git remote -v`로 대상을 확인한다.
- `git status -sb`와 `git fetch origin`으로 로컬 수정과 원격 변경을 확인한다. 깨끗한 `main`은 `git merge --ff-only origin/main`으로 최신화한다.
- `git log -5 --oneline origin/main`에서 직전 작업을 읽는다. 같은 기능을 개발 중이라면 그 작업의 원격 브랜치와 열린 PR도 확인한다. 빌드와 파일 위치는 [AI 인수인계](AI_HANDOFF.md)에 있다.

## 변경을 공유할 때

- 요청 범위의 파일을 편집하고 관련 빌드·검증을 실행한다. 변경 목적을 드러내는 메시지로 커밋하고 작업 브랜치를 GitHub에 푸시한다.
- 두 곳에서 동시에 편집하거나 로컬에 별도 작업이 남아 있으면 기능별 브랜치나 별도 작업 폴더를 사용한다. 푸시 전에 원격이 앞서 있으면 그 변경을 먼저 통합하고 영향받은 부분을 다시 검증한다.
- 인계할 때는 **브랜치 또는 PR 링크, 커밋, 검증 결과, 남은 일**을 짧게 남긴다. 조작·실행법이나 주요 파일 위치가 달라졌다면 같은 커밋에 인수인계 문서도 갱신한다.
