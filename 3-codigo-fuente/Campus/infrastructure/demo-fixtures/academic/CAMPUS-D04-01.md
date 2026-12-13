# Campus D04-01: academic writes

Flyway core V2 adds an academic graph, a demo-only grants table and successful command receipts. It neither backfills nor changes V1 data. The academic IDs are independent of the legacy workspace, calendar, attendance, profile and PD. An exact-record query is available through the authenticated API. The connected P0 shell does not expose the legacy Académico page; this slice does not reopen it or add a new navigation surface.

## Command interface

Use the existing session login and CSRF flow. `POST /api/academic/commands/{resource}` requires an `Idempotency-Key` header (1–100 ASCII letters, digits or `._:-`) and a JSON object with `centerId`, `values` (complete row in the following order) and optional `key` (old primary key in the listed order). Omit `key` or send `null` to create. IDs are positive JSON integers; dates are `YYYY-MM-DD` and intervals are half-open. Programmatic clients must preserve integer precision. For example:

```json
{"centerId":101,"values":[101,"SYN-A2"],"key":[101]}
```

| Resource | Values | Key |
|---|---|---|
| `center` | id, code | id |
| `year` | center ID, year code | center ID, year code |
| `stage` | code | code |
| `grade` | stage code, grade number | stage code, grade number |
| `group` | id, center ID, year code, stage code, grade number, code | id |
| `student` | id, center ID | id |
| `subject` | id, center ID, code | id |
| `offer` | center ID, group ID, subject ID | same as values |
| `enrollment` | id, center ID, group ID, student ID, start, end | id |
| `teaching` | id, person ID, center ID, group ID, subject ID, start, end | id |

`200 {"replayed":false}` means committed; `200 {"replayed":true}` means the same authorized actor/source and request key already committed that command. A different command for the same key returns `409 idempotency_conflict`. Authorization is checked before replay. Bad shape returns 400, invalid database links or constraints 422, and denied or out-of-scope targets 403. Failed work leaves no receipt. Successful writes and receipts commit together; the receipt records actor, source, resource, action, scope, keys, time and a fingerprint, not the full row. Denial logging, retention policy and extraction are outside this slice.

The authenticated server principal is the only actor. Center creation needs a `REGISTRY` grant for that exact new ID; a center write grant cannot register one. Shared stage/grade commands use `centerId: null` and an independent `CURRICULUM` grant. Teaching, tutorship, Jefatura and family roles do not supply write authority. The schema requires consistent center/group/year/offer/student/educator links. No deletes, cross-center transfers, educator provisioning, temporal overlap policy or nominal center time-zone rules are provided.

## Exact-record query

`GET /api/academic/records/{resource}?centerId=101&key=%5B101%5D` uses the resource and key vocabulary above (`key` is one URL-encoded JSON array). It returns `200 {"values":[101,"SYN-A2"]}` for the matching center record, with `Cache-Control: no-store`. Keys and row values use the same types and positions as the command interface. No listing, arbitrary selection, related rows, or cross-center joins are exposed. A missing row and a foreign row under an authorized center are indistinguishable (`404 not_found`); requests for a center without a current grant return `403 forbidden`. The center itself requires `CENTER`; a `REGISTRY` grant alone cannot read it. For shared `stage` and `grade`, omit `centerId`; the separate `CURRICULUM` grant is required. Each request resolves the server principal and rechecks the effective grant, independently of prior commands or reads.

Physical deletion remains pending a retention and audit policy; neither the query nor the command API performs it.

## Synthetic verification

Use a disposable PostgreSQL database named `educat_demo_<suffix>`. Let the existing backend apply V1 and V2 through Flyway. With the backend configured with `EDUCAT_DEVELOPMENT_LOGIN=true`, enable `EDUCAT_ACADEMIC_DEMO_ENABLED=true` separately for the synthetic command entry point. Explicitly load `campus_demo_seed.sql` with `psql -v ON_ERROR_STOP=1`; Flyway never loads this data. Run `python3 -B check_campus_http.py http://<test-backend>` once, then run `check_campus_receipts.sql` with `psql -v ON_ERROR_STOP=1` from a new connection. An instance with demo login enabled and academic demo disabled supports `check_campus_http.py <url> --disabled` without mutating state. Synthetic grant dates use the server's UTC civil date. The HTTP runner verifies reads after creating and updating each supported resource and denies foreign-center and registry-only reads. After it passes, expire the synthetic center grant with `UPDATE academic_demo_grant SET ends_on = DATE '2001-01-01' WHERE actor = 'u-admin' AND kind = 'CENTER' AND scope_id = 101 AND starts_on = DATE '2000-01-01';` in the same disposable database, then run `check_campus_http.py <url> --read-revoked`. The legacy `arq_d04_01_*` files remain standalone architecture evidence.

## Nominal boundary

`NominalAcademicGrants` is the server composition port; there is no nominal implementation or provisioning in this delivery. With no unique adapter, nominal requests are denied even if the request has an Administration role or uses a name found in the demo directory. Demo sessions never fall back to a nominal adapter. Before enabling nominal writes, certify the account-to-person mapping, registry and curriculum policy, center civil calendar, grant revocation and transaction consistency, and audit/retention policy.
