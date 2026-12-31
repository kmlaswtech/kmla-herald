# Minjok Herald

herald.kmla.online 신문 사이트와 그 안의 기사 편집기 저장소입니다. 본 사이트(kmla.online)는
`kmlaswtech/kmla-online`에 있습니다. 설계와 규칙은 [docs/DESIGN.md](docs/DESIGN.md), 작업 규칙은
[AGENTS.md](AGENTS.md)를 보세요.

## 기사 쓰기

https://herald.kmla.online/editor 에서 기사, 투표, 학기 신문을 쓰고 발행합니다. 저장하면 바로
사이트에 반영됩니다. 처음에는 다른 편집자가 **People**에서 만들어 준 링크로 로그인합니다. 링크는
7일 안에 한 번만 쓸 수 있고, 로그인한 기기에서는 로그인이 유지됩니다. 지운 글이나 예전 내용은
**History**에서 되살릴 수 있습니다.

편집자가 아무도 없거나 모두 로그인할 수 없게 되면 Cloudflare 권한이 있는 사람이 첫 링크를 만듭니다.

```bash
npm run invite -- "이름"
```

## 폴더

| 폴더             | 내용                                             |
| ---------------- | ------------------------------------------------ |
| `app/`           | 사이트와 편집기 코드 (React Router, 서버 렌더링) |
| `migrations/`    | D1 데이터베이스 구조                             |
| `public/herald/` | 과월호 24개 PDF·표지·디자인 이미지               |
| `test/fixtures/` | 테스트용 예시 신문                               |

기사와 투표는 저장소가 아니라 Cloudflare D1에, 올린 사진과 PDF는 R2에 있습니다.

## 시작하기

Node 버전은 `.nvmrc`를 따릅니다.

```bash
npm ci
npm run dev
```

http://127.0.0.1:5174 에서 열립니다. Cloudflare 계정 없이 로컬 D1과 R2로 돌아가고, 처음에는 비어
있습니다. 편집기에 들어가려면 `npm run invite -- "이름" --local`이 출력하는 링크를 엽니다. 설정은
모두 선택이며 `.env.example`을 `.env.local`로 복사해 씁니다.

| 명령            | 하는 일                                                              |
| --------------- | -------------------------------------------------------------------- |
| `npm run check` | 타입, ESLint, Prettier, 단위 테스트                                  |
| `npm run e2e`   | 빌드한 사이트를 예시 신문(`test/fixtures/`)으로 띄워 브라우저 테스트 |
| `npm run build` | `build/`에 서버·클라이언트 빌드                                      |
| `npm start`     | 빌드한 사이트를 로컬 Workers 환경에서 실행 (포트 4174)               |

## 배포

`main`에 올리면 Cloudflare가 데이터베이스 구조를 갱신하고 사이트를 배포합니다(1~2분).

`.github/workflows/sync-archive-to-r2.yml`은 과월호 PDF를 R2로 복사합니다. 저장소 설정의 변수
`R2_BUCKET`(`herald-kmla`), `R2_ACCOUNT_ID`와 비밀값 `R2_ACCESS_KEY_ID`,
`R2_SECRET_ACCESS_KEY`를 씁니다. 편집기에서 올린 파일은 바로 R2로 갑니다.
