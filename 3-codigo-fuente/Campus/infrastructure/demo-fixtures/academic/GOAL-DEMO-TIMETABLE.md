# GOAL-DEMO-TIMETABLE (T5, S9/S21)

Deterministic, dependency-free generator of a full **synthetic** weekly timetable for the GOAL-DEMO-SEED-01 center (9001). Pure Node (no packages, no clock, no randomness). It does not touch the schema, the UI, `goal_demo_seed.sql`, `campus_demo_seed.sql` or the `arq_d04_01_*` files, and it creates no users, roles or grants.

## What comes from the seed vs. what is synthetic
| From the committed seed (`academic_teaching`) | Synthetic assumption (this generator) |
|---|---|
| 18 groups (6 `DEMO_INF`, 12 `DEMO_PRI`), 14 subjects, 35 educators (`person_id` 920001–920035), 138 teachings: who teaches which subject to which group | The grid: Mon–Fri, 5 periods/day (09:00–09:50, 09:50–10:40, 10:40–11:30, recreo 11:30–12:00 not a slot, 12:00–12:50, 12:50–13:40) |
| | Weekly lessons per subject (INF: COM 7, ENT 6, DES 6, ING 3, PSI 3; PRI: LENG 5, MATE 4, NATU 3, SOCI 2, ING 3, EF 2, MUS 2, ART 2, REL 2); each group = 25 lessons = full grid |
| | Placement: depth-first, deterministic candidate order (≤2 lessons of a subject per day when possible, avoids back-to-back repeats), per-group day rotation |

The timetable is **not** derived from, copied from or calibrated against any real school timetable, name or personal datum (S9: real timetables are structural reference only). Ids are numeric; no rooms beyond `Aula <group>` in the projection.

## Use
```
node generate-goal-timetable.cjs [--out timetable.json]                 # reads sibling goal_demo_seed.sql
node generate-goal-timetable.cjs --teaching-json export.json [--out f]  # JSON exported from PostgreSQL
node --test generate-goal-timetable.test.cjs
GOAL_TIMETABLE_PG_JSON=export.json node --test generate-goal-timetable.test.cjs   # also checks PG export == SQL adapter
```
Exit 0 only if all 20 checks pass; failed checks go to stderr; stdout is `GOAL-DEMO-TIMETABLE checks N/20 sha256=<hash> lessons=450`. Output JSON is byte-reproducible (current sha256 `f7fea9116e4c44311f85f453b34c5e4c3443f832a0bacf8ab46b1a72914be3a9`).

JSON export shape (from a DB loaded with V1–V3 + `goal_demo_seed.sql`): `{groups:[{id,code,stage_code}], subjects:[{id,code}], educators:[person_id], teachings:[{id,person_id,group_id,subject_id}]}`, all `WHERE center_id = 9001`.

## Validation proof (20 checks, `validate()`)
G1/G2 6 INF + 12 PRI groups · G3 18 groups with lessons · E1 35 educators in source · E2 35 with lessons · T1 138 teachings · T2 all 138 represented · T3 each teaching's lesson count = its weekly hours · T4 every lesson matches a real teaching (teacher/group/subject) · S1 days = MON–FRI · S2 5 periods · S3 450 lessons · S4 every lesson inside the closed grid · S5 25 lessons per group · O1 teacher overlaps = 0 · O2 class overlaps = 0 · R1/R2/R3 no nonexistent group/subject/teacher · R4 subject stage = group stage.

## Campus: read-only synthetic preview, not runtime integration
`EDUCAT_SYNTHETIC_TIMETABLE_PREVIEW=true` opts in (off by default). With demo login enabled, the existing calendar card in Inicio can show the 25 `PRI-3A` lessons as a weekly sample for group `3A`. The server requires the real demo-session marker and the existing synthetic teacher `u-teacher` with an effective `session-1` teaching assignment in demo 3A. Reassignment removes the preview; no other actor or group gets it. The sample describes the group, not the teacher's own lessons, and contains only weekday, start, end and subject code. It does not replace the current calendar event, date, session list or timetable.

From the repository root, regenerate with Node 24:
```sh
node - <<'NODE' > backend/src/main/resources/demo/goal-timetable-3a.json
const fs = require('node:fs');
const dir = './infrastructure/demo-fixtures/academic/';
const g = require(dir + 'generate-goal-timetable.cjs');
const source = g.fromSeedSql(fs.readFileSync(dir + 'goal_demo_seed.sql', 'utf8'));
const tt = g.generate(source);
if (!g.validate(tt, source).ok) process.exit(1);
const rows = tt.lessons.filter(r => r.group_code === 'PRI-3A')
  .map(({ day, start, end, subject_code: subject }) => ({ day, start, end, subject }));
if (rows.length !== 25) process.exit(1);
console.log('[\n' + rows.map(row => '  ' + JSON.stringify(row)).join(',\n') + '\n]');
NODE
node --test --test-name-pattern='synthetic timetable resource' ui/tests/p0.test.cjs
```

`toCampusRows(tt, groupCode)` remains an unused adapter; `person-<id>` does not map to Campus accounts. No lesson or timetable rows, permissions or identities are created by the preview.

**Still open in DEMO-SEED-01:** 630 family links (target; not seeded), relational population of the generated lessons, an operational timetable/time model with educator jornadas, and verified Campus integration with authorized account/group mappings and real calendar/session semantics. The 450 generated weekly placements and this 25-row sample prove neither persisted class sessions nor a dated, all-school calendar. The academic seed and the Campus demo fixture remain separate.
