<div align="center">

<br>

# needu-to-know

<h3>NeedU를 만들며 쓴 기술, 겪은 문제, 그리고 배운 것들을 정리합니다.</h3>

<p>
  <sub>카카오테크 부트캠프 4기 팀 프로젝트 <b>NeedU(니쥬)</b> 백엔드 개인 기술 정리 · 회고 블로그</sub>
</p>

<br>

<a href="https://jynoh00.github.io/needu-to-know/"><img src="https://img.shields.io/badge/BLOG-needu--to--know-3182F6?style=for-the-badge&labelColor=1A1A1A" alt="Blog" /></a>
&nbsp;
<a href="https://github.com/100-hours-a-week/KTB4-4th-BE"><img src="https://img.shields.io/badge/CODE-KTB4--4th--BE-EDEDED?style=for-the-badge&labelColor=1A1A1A" alt="BE Repository" /></a>

<br>
<br>

</div>

---

## 이 레포는

NeedU 서비스의 백엔드를 약 3달 동안 만들면서 처음 제대로 써 본 기술들이 많았습니다. 마감에 맞추느라 일단 동작하게 만들고 넘어간 것도 많았습니다. 이 레포는 그간의 모든 경험을 다시 꺼내 두 가지 목적으로 정리하는 블로그입니다.

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>기술을 다시 정리</h3>
      <p>프로젝트에서 쓴 기술을 <b>개념과 동작 원리부터</b> 다시 공부합니다.</p>
    </td>
    <td width="50%" valign="top">
      <h3>겪은 문제를 돌아보기</h3>
      <p>문제를 발견하고, 원인을 찾고, 선택지를 비교해 고치고, <b>숫자로 확인한 과정</b>을 남깁니다.</p>
    </td>
  </tr>
</table>

<br>

---

## 블로그 카테고리

| 카테고리 | 다루는 것 | 글의 순서 |
|---|---|---|
| **기술 정리** | 기술의 개념과 동작 원리 | 무엇인가 → 어떻게 동작하나 → NeedU에서는 → 헷갈렸던 것 → 참고 자료 |
| **문제 해결** | 실제로 겪은 문제 | 문제 → 원인 → 선택지 → 해결 → 측정 → 남은 것 |
| **회고** | 협업적 경험 | Keep → Problem → Try |

<br>

---

## 프로젝트 한눈에

| 항목 | 내용 |
|---|---|
| 서비스 | **NeedU(니쥬)** : AI와 나누는 대화로 나와 친구의 취향을 찾아 선물을 추천하는 서비스 |
| 기간 | 2026.08 ~ 2026.11 (V1 → V2 → V3) |
| 팀 | 6명 (백엔드 2명, 프론트엔드 1명, AI 1명, 클라우드 2명) |
| 맡은 일 | 추천 상품 조회, AI 대화(SSE · 비동기 · 답변 작업 큐), 인증/보안, 부하 테스트, 익명대화, 알림 |
| 기술 | Java 25 · Spring Boot 4.1 · Spring Security · JPA · MySQL 8.4 · Redis(Pub/Sub · Streams) · SSE · WebSocket(STOMP) |
| 검증 · 운영 | k6 · Prometheus · Grafana · Testcontainers · Docker · ECS → Kubernetes(GitOps) |

<br>

---

## 타임라인

```mermaid
timeline
    title NeedU 백엔드 타임라인
    V1 (2026.08 ~ 09) : 카카오 로그인 · 쿠키 인증 · CSRF
                      : AI 취향 대화 · 추천 상품 조회
                      : 조회 API 부하 테스트 (2,050 → 2,750 RPS)
                      : "대화 중 차단됐다" CSRF 문제 3건 수정
    V2 (2026.10)      : 메시지 전송 202 비동기 + SSE 스트리밍
                      : Redis Pub/Sub 으로 서버 간 답변 전달
                      : 알림 SSE · 웹 푸시 · 친구 생일 배치(ShedLock)
                      : AI 재대화 하루 한도 · Redis 요청 제한
    V3 (2026.11)      : 익명대화 WebSocket(STOMP) · 캘린더
                      : AI 답변 유실 장애 테스트 (548건 유실 발견)
                      : Redis Streams 답변 작업 큐 (유실 548 → 0)
                      : AI 워커 서버 분리 · Kubernetes GitOps 배포
```

<br>

---

## 기술 정리

### Spring · Java

| 주제 | 정리할 내용 | 상태 |
|---|---|:---:|
| Spring Security 필터 체인 | 요청이 필터를 지나는 순서, 인증 실패(401)와 인가 실패(403)가 갈리는 지점 | ⬜ |
| CSRF와 쿠키 기반 인증 | `CookieCsrfTokenRepository`, Double Submit Cookie, `BearerTokenResolver` | ⬜ |
| JWT 액세스 · 리프레시 토큰 | HttpOnly 쿠키 발급, 토큰 교체(rotation)와 동시 재발급 | ⬜ |
| 트랜잭션과 커넥션 | `@Transactional(readOnly)`, autocommit 전환이 DB에 보내는 명령, HikariCP | ⬜ |
| JPA 조회 최적화 | 엔티티 조회 vs DTO 프로젝션, N+1, 영속성 컨텍스트 | ⬜ |
| 가상 스레드 | 플랫폼 스레드와의 차이, 블로킹 I/O에서 OS 스레드를 반납하는 방식, 세마포어로 동시 실행 제한 | ⬜ |
| Spring 스케줄러와 ShedLock | 여러 서버에서 배치를 한 번만 실행하기, chunk 단위 트랜잭션 | ⬜ |
| Graceful Shutdown | SIGTERM 이후 Spring이 하는 일, 처리 중인 작업 반환 | ⬜ |

### Redis

| 주제 | 정리할 내용 | 상태 |
|---|---|:---:|
| Redis 분산 락 | `SET NX PX` + 소유자 토큰, Lua로 확인 후 삭제, 락을 다른 스레드에 넘기기 | ⬜ |
| Redis Pub/Sub | at-most-once 전달, 구독 스레드 모델, 채널 분리 | ⬜ |
| Redis Streams | 컨슈머 그룹, PEL, `XACK`, `XAUTOCLAIM`, 배달 횟수 | ⬜ |
| Sorted Set + Lua 원자 연산 | 만료 시각을 점수로 쓰는 허가 관리, 카운터(INCR) 대신 ZSET을 쓰는 이유 | ⬜ |
| Redis 영속성과 운영 | RDB · AOF, ElastiCache에서 AOF를 못 쓸 때 원본을 어디에 둘 것인가 | ⬜ |

### 실시간 통신

| 주제 | 정리할 내용 | 상태 |
|---|---|:---:|
| SSE와 `SseEmitter` | 연결 수명, `send()`가 블로킹되는 이유, 프록시 버퍼링(`X-Accel-Buffering`) | ⬜ |
| SSE vs WebSocket vs Polling | 단방향 · 양방향, 재연결, 인프라 제약 비교 | ⬜ |
| WebSocket과 STOMP | 핸드셰이크, 하트비트, 사용자 목적지(`convertAndSendToUser`), 다중 서버 브로드캐스트 | ⬜ |
| Web Push | VAPID, Push Service, Service Worker, 구독 만료 처리 | ⬜ |

### 분산 시스템 개념

| 주제 | 정리할 내용 | 상태 |
|---|---|:---:|
| 메시지 전달 보장 | at-most-once · at-least-once · exactly-once, 그리고 "사실상 한 번"을 만드는 법 | ⬜ |
| 멱등성 | `clientMessageId` 재전송, 유니크 제약으로 중복 막기 | ⬜ |
| 펜싱 토큰 | 같은 작업을 두 워커가 처리할 때 마지막 워커만 저장하게 하기 | ⬜ |
| 작업 원본을 DB에 두기 | 트랜잭셔널 아웃박스 패턴과 비교, 재투입 스케줄러 | ⬜ |
| 요청 제한 알고리즘 | 고정 윈도우 · 슬라이딩 윈도우 · 토큰 버킷, Caffeine(W-TinyLFU) 인메모리 카운터 | ⬜ |

### 검증 · 운영

| 주제 | 정리할 내용 | 상태 |
|---|---|:---:|
| k6 부하 테스트 | 시나리오, VU와 RPS, 단계별 부하, 결과 읽는 법 | ⬜ |
| Prometheus · Grafana | 지표 수집, PromQL로 구간 평균 내기, 대시보드 | ⬜ |
| Testcontainers | 실제 MySQL · Redis로 통합 테스트하기 | ⬜ |
| Kubernetes 배포 기본 | Probe(`/livez`, `/readyz`), preStop, 종료 유예 시간, ALB 연결 정리 | ⬜ |
| GitOps | 배포와 롤백을 PR로 남기는 흐름 | ⬜ |

<br>

---

## 문제 해결

| # | 주제 | 핵심 질문 | 관련 기술 정리 | 상태 |
|:---:|---|---|---|:---:|
| 01 | 조회 API 처리량 34% 개선 | 앱 CPU가 99%인데 SELECT 하나에 왜 명령이 8개나 나가는가? | 트랜잭션과 커넥션, JPA 조회 최적화, k6 | ⬜ |
| 02 | "대화 중 차단됐다" : 원인은 권한이 아닌 CSRF | 401이어야 할 응답이 왜 403이었나? 겹쳐 있던 문제 3가지와 배포 순서 | Security 필터 체인, CSRF | ⬜ |
| 03 | AI 서버와 DB 사이의 불일치 | 되돌릴 수 없는 외부 호출 뒤에 DB 저장이 실패하면 사용자는 어떤 상태에 갇히는가? | 분산 락, 트랜잭션 | ⬜ |
| 04 | 메시지 전송 202 비동기 전환 | 90초짜리 요청이 Tomcat 스레드를 붙잡으면 상관없는 API는 어떻게 되는가? | 가상 스레드, 분산 락 | ⬜ |
| 05 | 여러 서버로 SSE 답변 전달하기 | 답변을 만든 서버와 연결을 가진 서버가 다르면? 조각 순서는 어떻게 지키는가? | SSE, Redis Pub/Sub | ⬜ |
| 06 | SSE 느린 연결 격리 | 느린 연결 하나가 다른 연결까지 멈추게 하는 이유와 CAS 플래그 + 가상 스레드 해법 | SSE, 가상 스레드 | ⬜ |
| 07 | AI 서버 처리 한계 측정 | 병목은 CPU가 아니라 HTTP 연결 풀이었다. 한계를 넘으면 왜 조용히 느려지기만 하는가? | k6, Prometheus | ⬜ |
| 08 | BE 대수와 상관없이 AI 동시 요청 96 지키기 | 인스턴스별 세마포어는 왜 BE를 늘리면 깨지는가? | Sorted Set + Lua | ⬜ |
| 09 | AI 답변 유실 548건 → 0건 | 서버가 죽으면 답변 작업은 어디로 가는가? `dispatchToken` · `attempt` 펜싱 두 겹 | Redis Streams, 펜싱 토큰, 작업 원본을 DB에 | ⬜ |
| 10 | 유실을 어떻게 셀 것인가 | DB에 답이 있으면 "잃지 않았다"고 말해도 되는가? 화면 전달 유실까지 세기 | 메시지 전달 보장 | ⬜ |
| 11 | 리프레시 토큰 동시 재발급 | 탭 여러 개가 동시에 재발급하면? 교체된 토큰의 유예 시간 | JWT 토큰 | ⬜ |
| 12 | 익명대화 입력 중 표시와 연결 끊김 | 키 입력마다 이벤트를 보내면? 끊긴 동안 놓친 메시지는? | WebSocket과 STOMP | ⬜ |
| 13 | 알림 : 알림함 · SSE · 웹 푸시 | 세 경로가 모두 유실될 수 있다면 원본은 어디에 둬야 하는가? | Web Push, SSE | ⬜ |
| 14 | 친구 생일 알림 배치 | 대상 조회 인덱스, chunk 트랜잭션, 일괄 INSERT | ShedLock | ⬜ |
| 15 | 서버 종료와 처리 중인 작업 | preStop · SIGTERM · 유예 시간 사이에 처리 중인 답변은 어떻게 되는가? | Graceful Shutdown, Kubernetes | ⬜ |

<br>

---

## 회고

| 주제 | 한 줄 | 상태 |
|---|---|:---:|
| needu-to-know를 시작하며 | 이 블로그를 만든 이유와 글의 종류 | ⬜ |
| 측정하기 전에 결론 내리지 않기 | 기준선, 같은 쿼리, 같은 장애 계획. 비교할 수 있는 숫자를 만드는 법 | ⬜ |
| FE와의 계약 맞추기 | SSE 이벤트 순서, 202 응답, 오류 문구를 문서로 먼저 합의하기 | ⬜ |
| PR을 잘게 나누기 | 1,000줄 넘는 PR이 리뷰를 어떻게 망가뜨렸는지, 커밋마다 빌드되게 쪼개기 | ⬜ |
| 인수인계 문서 습관 | 작업이 끊겨도 다음 사람이(혹은 다음 날의 내가) 이어받을 수 있게 | ⬜ |
| AI 코딩 도구와 협업하기 | 프로젝트 규칙을 문서로 만들어 AI에게 맡길 일과 직접 판단할 일 나누기 | ⬜ |
| V1 · V2 · V3 회고 | 버전마다 Keep · Problem · Try | ⬜ |

<br>

## 레포 구조

정적 블로그입니다. Markdown으로 글을 쓰고 `main`에 올리면 GitHub Actions가 빌드해 GitHub Pages로 배포합니다.

```
needu-to-know/
├── content/
│   ├── posts/           # 글 (YYYY-MM-DD-slug.md)
│   └── images/<slug>/   # 글별 이미지
├── templates/           # 카테고리별 글 틀 (tech · troubleshooting · retro)
├── scripts/             # build · dev 서버 · 새 글 생성
├── src/                 # 스타일, 파비콘
├── blog.config.json     # 블로그 이름, 소개, 카테고리
└── .github/workflows/   # GitHub Pages 배포
```

<br>

## 참고

- 서비스(현재 운영 X) : [needu.gift](https://needu.gift)
- 백엔드 레포 : [100-hours-a-week/KTB4-4th-BE](https://github.com/100-hours-a-week/KTB4-4th-BE)
- 팀 위키 : [100-hours-a-week/KTB4-4th-wiki](https://github.com/100-hours-a-week/KTB4-4th-wiki)
- 팀 기술 블로그 : [needu-developer-team.github.io/tech-blog](https://needu-developer-team.github.io/tech-blog/)
- 개인 블로그 : [velog.io/@zayn_noh](https://velog.io/@zayn_noh)
