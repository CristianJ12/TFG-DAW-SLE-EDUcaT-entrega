# EDUcaT local review backend

Spring Boot serves the connected frontend and same-origin API. The connected review covers login, attendance, family access, the synthetic calendar and the didactic-programming trial. Use fictional review identities and records.

## Runtime

Start from the repository root and follow the [Compose and synthetic fixtures guide](../infrastructure/demo-fixtures/README.md). Prepare a private env file with `CORE_DB_USERNAME`, `CORE_DB_PASSWORD`, `NOTIFICATIONS_DB_NAME`, `NOTIFICATIONS_DB_USERNAME`, `NOTIFICATIONS_DB_PASSWORD` and `SERVICE_TOKEN`. Compose sets the database URL and internal notifications URL for the backend. Build with `node ui/build.cjs --connected` so Compose can mount `ui/dist` at `/app/static`.

## Local development login

Compose binds the frontend to loopback. Demo login defaults to off and requires `EDUCAT_DEVELOPMENT_LOGIN=true` and a dedicated `EDUCAT_CORE_DB_NAME=educat_demo_<suffix>`. The review screen offers a selector for fictional profiles and a separate username/password form. The other synthetic features have explicit flags in the [startup guide](../infrastructure/demo-fixtures/README.md).

## Local registration simulation

Off by default and independent of demo login. In an isolated lab with the existing synthetic database settings, build the opt-in connected index as described in [BUILDING.md](../ui/BUILDING.md). Use the existing direct backend launch with that index in the normal static location and these invocation-only settings:

```sh
EDUCAT_REGISTRATION_SIMULATION=true java -jar <lab-jar> --server.address=127.0.0.1 --server.forward-headers-strategy=none
```

Open `http://127.0.0.1:8080/` directly; do not use a proxy, tunnel, or deployment configuration. Without the opt-in and explicit loopback bind, the simulation route is denied even if the lab index was built. The only new anonymous route is `GET /alta-simulacion/index.html`. The simulation makes no API requests, creates no accounts, accepts no credentials or banking data, sends no email, and does not persist inputs or charge anything. Returning to access runs the existing connected login as before.

## Data and security

PostgreSQL persists accounts and password hashes, JDBC sessions, idempotency receipts and the outbox. Flyway applies the Core, academic and didactic-programming migrations. Some domain modules use versioned JSONB aggregates. The server validates commands and family relationships and protects browser requests with sessions and CSRF. The [notifications service](../services/notifications/README.md) runs on the private Compose network with its own PostgreSQL database.

## Synthetic coverage offer

`POST /api/commands/academic-coverage-offer` takes `sessionId` and `teacherId` plus the standard `X-Command-Id`. The signed demo head can offer an open fixture session in `demo-campus` / `3A` to the explicitly granted `u-tutor` recipient. The server rejects unauthorized scope and overlapping civil slots. A successful command records one pending offer and one recipient-only outbox event with the same ID; it does not change the teaching assignment.

Only the signed demo recipient can `GET /api/academic/coverage-offers` (no-store) or send `POST /api/commands/academic-coverage-respond` with `offerId`, `decision` (`ACCEPTED` or `REJECTED`), and `X-Command-Id`. Acceptance revalidates the open SIS session and slot before changing the assignment; rejection leaves it intact. The same offer retains the terminal status and emits one correlated notice to the original head through the existing outbox. Identical retries return without another mutation; any new response to a resolved offer conflicts. The coverage card uses scoped reads; there are no shared bootstrap offer projections.

The signed demo head can `GET /api/academic/coverage-offers/issued` (no-store). The response contains only offers made by that head within the current SIS grant. Each item has the same `id` (use it as `offerId`), `sessionId`, original `date` and `time`, and `status` as the recipient view. The extra `schedule` object describes the current SIS session: `status` (`OPEN`, `CLOSED`, or `UNAVAILABLE`), `assignedToRecipient`, and current `date` and `time` when the slot is available. The recipient cannot call the issuer endpoint and neither projection is embedded in bootstrap. For an accepted offer whose current SIS slot still matches the offered date and time and is assigned to the demo recipient, the issued row can also include `acceptance: { teacherName, subject }`. These are display values from the authorized demo recipient and session. If the same session, date and time were offered and accepted again after reassignment, only the latest eligible acceptance carries these labels; older responses remain in issued history. The read does not send notifications or update read state.

## Synthetic class start and roll call (API only)

Use the existing authenticated, CSRF-protected `POST /api/commands/{action}` and a UUID `X-Command-Id`. The two commands require a signed demo teaching session and the current teacher assignment, including accepted coverage. Both take `centerId`, `group`, `sessionId` and explicit `date` (`YYYY-MM-DD`); the backend currently supports only the known dated `demo-campus` / `3A` fixtures with a verified full roster. For example:

```json
{"centerId":"demo-campus","group":"3A","sessionId":"session-1","date":"2026-11-09"}
```

- `academic-class-start` starts the academic session, independently of labor clock-in. It rejects closed sessions and sessions with previously recorded attendance instead of reusing those marks.
- `academic-roll-call-confirm` takes the same fields plus `marks`, a complete object keyed by student ID, for example `{"s1":"P","s2":"F","s3":"R"}`. Allowed codes are `P` (Presente), `F` (Ausente), `R` (Tardanza) and `S` (Se ha ido); legacy `J` is not accepted here. Missing, foreign or invalid marks reject the whole command. Confirmation writes the existing attendance rows atomically. An identical command retry uses the same UUID; a second confirmation with a new UUID is rejected.

- `academic-class-disruption-draft` takes the same dated occurrence fields, a `category`, and an optional `description` (nonblank if supplied, at most 500 characters, trimmed). Local demo examples: `equipment`, `drill`, `special-activity`, `external`, `other`; this is not the final catalogue. Only the exact signed demo assignee can save a draft, after full roll call is confirmed and while the session is open. Retry with the same command UUID and body to avoid another write. The author sees their drafts in `state.academic.sessions[].disruptionDrafts` while still assigned to the open occurrence; other viewers do not receive the field. The command accepts no student fields and does not change attendance, the existing incident field, official PD, family content, or session closure, and sends no notifications.

The bootstrap projection includes `state.academic.sessions[].startClassAvailable: true` only for an open, not-yet-started exact dated fixture assigned to the signed demo teacher, with a complete roster and no recorded attendance. Otherwise the field is omitted. It adds no roster data and is informational: the command rechecks the current state and may reject a stale indication.

Command responses and `GET /api/bootstrap` expose `state.academic.sessions[].rollCall` only to the current signed demo assignee. Its `roster` entries contain `studentId` and `status` (`null` until confirmation); `readyToContinue` is true only after confirmation and while open. A started class cannot close while attendance is pending or be edited via the legacy per-student command. Sessions outside this flow still use the existing behavior. Bulk marking and undo before confirmation are client-side draft operations; there is no draft-write command.

## Verification

`docker build -t educat-backend:review backend` from the repository root runs Maven tests. The [synthetic startup guide](../infrastructure/demo-fixtures/README.md) links to the academic and didactic-programming checks. The Campus candidate report records the commands, checks and scope verified in QA.
