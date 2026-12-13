'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');
const g = require('./generate-goal-timetable.cjs');

const SQL = fs.readFileSync(path.join(__dirname, 'goal_demo_seed.sql'), 'utf8');
const source = g.fromSeedSql(SQL);
const tt = g.generate(source);
const clone = () => JSON.parse(JSON.stringify(tt));
const failing = (t, s = source) => g.validate(t, s).checks.filter((c) => !c.ok).map((c) => c.id);

test('source: 18 groups split 6 INF / 12 PRI, 35 educators, 138 teachings, 14 subjects', () => {
  assert.equal(source.groups.length, 18);
  assert.equal(source.groups.filter((x) => x.stage_code === 'DEMO_INF').length, 6);
  assert.equal(source.groups.filter((x) => x.stage_code === 'DEMO_PRI').length, 12);
  assert.equal(source.educators.length, 35);
  assert.equal(source.teachings.length, 138);
  assert.equal(source.subjects.length, 14);
});

test('generated timetable passes all 20 checks', () => {
  const r = g.validate(tt, source);
  assert.equal(r.total, 20);
  assert.equal(r.passed, 20);
  assert.deepEqual(failing(tt), []);
  assert.equal(tt.lessons.length, 450);
});

test('closed grid: five school days, five periods, only grid slots used', () => {
  assert.deepEqual(tt.grid.days, ['MON', 'TUE', 'WED', 'THU', 'FRI']);
  assert.equal(tt.grid.periods.length, 5);
  assert.ok(tt.lessons.every((l) => tt.grid.days.includes(l.day) && l.period >= 1 && l.period <= 5));
});

test('all 35 educators and all 138 teaching assignments are represented', () => {
  assert.equal(new Set(tt.lessons.map((l) => l.teacher_person_id)).size, 35);
  assert.equal(new Set(tt.lessons.map((l) => l.teaching_id)).size, 138);
});

test('no teacher or class overlaps (recomputed independently of validate)', () => {
  const t = new Set(), c = new Set();
  for (const l of tt.lessons) {
    const tk = `${l.teacher_person_id}|${l.day}|${l.period}`, ck = `${l.group_id}|${l.day}|${l.period}`;
    assert.ok(!t.has(tk), `teacher overlap ${tk}`); assert.ok(!c.has(ck), `class overlap ${ck}`);
    t.add(tk); c.add(ck);
  }
});

test('deterministic: two runs byte-identical, CLI output equals library output', () => {
  assert.equal(g.serialize(g.generate(g.fromSeedSql(SQL))), g.serialize(tt));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'goal-tt-'));
  const out = path.join(dir, 'tt.json');
  const r = cp.spawnSync(process.execPath, [path.join(__dirname, 'generate-goal-timetable.cjs'), '--out', out], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.equal(r.stderr, '');
  assert.match(r.stdout, /^GOAL-DEMO-TIMETABLE checks 20\/20 sha256=[0-9a-f]{64} lessons=450\n$/);
  assert.equal(fs.readFileSync(out, 'utf8'), g.serialize(tt));
  assert.ok(r.stdout.includes(g.sha256(g.serialize(tt))));
  fs.unlinkSync(out); fs.rmdirSync(dir);
});

test('JSON adapter yields the same timetable as the SQL adapter', () => {
  const j = g.fromTeachingJson(JSON.stringify(source));
  assert.equal(g.serialize(g.generate(j)), g.serialize(tt));
  assert.throws(() => g.fromTeachingJson('{"groups":[]}'), /missing array/);
});

test('rejects: teacher overlap', () => {
  const t = clone(); const a = t.lessons[0];
  const b = t.lessons.find((l) => l.group_id !== a.group_id && l.teacher_person_id !== a.teacher_person_id && (l.day !== a.day || l.period !== a.period));
  b.teacher_person_id = a.teacher_person_id; b.day = a.day; b.period = a.period;
  assert.ok(failing(t).includes('O1'));
});

test('rejects: class overlap', () => {
  const t = clone(); t.lessons[1].day = t.lessons[0].day; t.lessons[1].period = t.lessons[0].period;
  assert.ok(failing(t).includes('O2'));
});

test('rejects: nonexistent subject / teacher / class', () => {
  let t = clone(); t.lessons[0].subject_id = 1; assert.ok(failing(t).includes('R2'));
  t = clone(); t.lessons[0].teacher_person_id = 1; assert.ok(failing(t).includes('R3'));
  t = clone(); t.lessons[0].group_id = 1; assert.ok(failing(t).includes('R1'));
});

test('rejects: slot outside the closed grid (day or period)', () => {
  let t = clone(); t.lessons[0].day = 'SAT'; assert.ok(failing(t).includes('S4'));
  t = clone(); t.lessons[0].period = 6; assert.ok(failing(t).includes('S4'));
});

test('rejects: missing teaching (unrepresented, group gap)', () => {
  const t = clone(); const id = t.lessons[0].teaching_id;
  t.lessons = t.lessons.filter((l) => l.teaching_id !== id);
  const f = failing(t);
  for (const c of ['T2', 'T3', 'S3', 'S5']) assert.ok(f.includes(c), c);
});

test('rejects: group split not 6/12 or educator missing in source', () => {
  const s = JSON.parse(JSON.stringify(source)); s.groups[0].stage_code = 'DEMO_PRI';
  assert.ok(failing(tt, s).includes('G1'));
  const s2 = JSON.parse(JSON.stringify(source)); s2.educators.pop();
  assert.ok(failing(tt, s2).includes('E1'));
});

test('validate does not throw on malformed input', () => {
  assert.equal(g.validate({}, source).ok, false);
  assert.equal(g.validate(null, source).ok, false);
});

test('Campus projection rows have the Fixtures.java timetable shape for one group', () => {
  const rows = g.toCampusRows(tt, 'PRI-3A');
  assert.equal(rows.length, 25);
  for (const r of rows) assert.deepEqual(Object.keys(r).sort(), ['day', 'group', 'room', 'subject', 'teacherId', 'time']);
});

test('optional: PG export equals SQL adapter (GOAL_TIMETABLE_PG_JSON=<file>)', { skip: !process.env.GOAL_TIMETABLE_PG_JSON }, () => {
  const pg = g.fromTeachingJson(fs.readFileSync(process.env.GOAL_TIMETABLE_PG_JSON, 'utf8'));
  assert.deepEqual(pg, source);
});
