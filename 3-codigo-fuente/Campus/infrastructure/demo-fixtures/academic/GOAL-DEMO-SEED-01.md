# GOAL-DEMO-SEED-01 (DEMO-SEED-01 companion seed)

Opt-in, synthetic-only, SQL-only companion to the D04 `campus_demo_seed.sql`. It targets the Flyway V1–V3 schema and **never** runs from Flyway. `campus_demo_seed.sql` and the `arq_d04_01_*` files are untouched.

## Validation contract (written before the implementation)

`verify_goal_demo_seed.sql` is a read-only PL/pgSQL assertion script (raises on first failure, `NOTICE 'GOAL-DEMO-SEED-01 verify OK'` on success). Against a database after V1–V3 it MUST:

| # | Assertion |
|---|---|
| C1 | database name matches `^educat_demo_[a-z0-9_]+$` |
| C2 | exactly 1 center `GOAL-DEMO-01` (id 9001), year `2026/2027`; stages `DEMO_INF`,`DEMO_PRI` |
| C3 | 420 students, 35 educators, 18 groups in center 9001 |
| C4 | 6 `DEMO_INF` groups of exactly 20 students and 12 `DEMO_PRI` groups of exactly 25 (grades 1–3 ×A/B; 1–6 ×A/B) |
| C5 | every student has exactly 1 enrollment, in a group of the same center |
| C6 | every group has exactly 1 tutorship; 18 distinct tutors; each tutor teaches ≥1 subject in their own group |
| C7 | offers: 6×5 Infantil + 12×9 Primaria = 138; each offer has exactly one teaching (138 rows); every subject belongs to the group's stage (`INF_*`/`PRI_*`) |
| C8 | every one of the 35 educators is linked to center 9001 and has ≥1 teaching |
| C9 | no rows of the seed in `users`, `authorities`, `accounts`, `academic_demo_grant`, `academic_command_receipt`, `module_state`, `pd_*` (no profiles, no permissions) |
| C10 | no seed rows outside the reserved id/code ranges (no pollution of center 9001) |

Expected on an empty prepared DB or after only the D04 fixture: FAIL (C2). Expected after `goal_demo_seed.sql`: PASS; after a second load: PASS with counts unchanged.

## Operation

```
# disposable database named educat_demo_<suffix>, Flyway V1–V3 applied, backend stopped or idle
psql -v ON_ERROR_STOP=1 -f goal_demo_seed.sql  <db>
psql -v ON_ERROR_STOP=1 -f verify_goal_demo_seed.sql <db>
```
Any SQL client that sends the files as-is works (no psql meta-commands are used).

Guards (all raise, leaving nothing committed): non-`educat_demo_<suffix>` database or suffix containing `live`, `prod`, `retain`; V3 tables missing; any pre-existing row in the seed's reserved ranges/codes that is not the complete seed. Complete seed already present ⇒ `NOTICE` and no-op (repeat load safe). Partial/foreign state ⇒ exception.

Reserved keys (disjoint from D04's 101/102/1001/…): center 9001; groups 9101–9118; subjects 9201–9214; students 910001–910420; educators 920001–920035; enrollments 930001–930420; teachings 940001–940138; tutorships 950001–950018; stages `DEMO_INF`,`DEMO_PRI`.

## Shape
Infantil groups `INF-1A…INF-3B` (3 subjects by tutor: `INF_COM`,`INF_ENT`,`INF_DES`; `INF_ING`,`INF_PSI` by specialists). Primaria `PRI-1A…PRI-6B` (tutor: `PRI_LENG`,`PRI_MATE`,`PRI_NATU`,`PRI_SOCI`; specialists: `PRI_ING`,`PRI_EF`,`PRI_MUS`,`PRI_ART`,`PRI_REL`). Educators 1–18 are tutors of groups 1–18; 19–35 specialists (ING 5, EF 4, MUS 2, ART 2, REL 2, PSI 2) assigned round-robin. Enrollment and teaching/tutorship run 2026-09-01 → 2027-06-30. Identifiers are numeric only; no names or personal data.

## Limits / unsupported by V3 (flagged, not faked)
V1–V3 have no tables for: family/guardian links, weekly schedules/hours, class sessions, work-day (jornada) records, or levels beyond stage/grade. Therefore the seed does **not** provide family links, educator schedules, sessions or jornadas, and subject/hour constraints cannot be stored or compared; they need a future migration (schema change is outside this task). `module_state` is deliberately not used (the app reads every row). No `users`/`accounts`/grants are created: no live profiles, no permissions; identities are numeric `person_id`/student ids only. D04 `academic_demo_grant` rows are not extended. Never load on a live or retained database.
