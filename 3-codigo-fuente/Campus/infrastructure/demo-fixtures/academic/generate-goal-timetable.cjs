#!/usr/bin/env node
'use strict';
/*
 * Deterministic synthetic weekly timetable for GOAL-DEMO-SEED-01 (center 9001).
 * Source of truth for "who teaches what to whom": the academic_teaching relation of the committed seed.
 * Two input adapters yield the same "source" model:
 *   --teaching-json <file>  JSON exported from PostgreSQL (see GOAL-DEMO-TIMETABLE.md)
 *   --seed-sql <file>       parses goal_demo_seed.sql (default: the sibling file); needs no database
 * Everything else (grid, weekly hours, placement) is SYNTHETIC and not derived from any real timetable.
 * No dependencies, no clock, no randomness: same input => byte-identical output.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI'];
const PERIODS = [
  { period: 1, start: '09:00', end: '09:50' },
  { period: 2, start: '09:50', end: '10:40' },
  { period: 3, start: '10:40', end: '11:30' },
  { period: 4, start: '12:00', end: '12:50' }, // 11:30-12:00 recreo, not a slot
  { period: 5, start: '12:50', end: '13:40' },
];
const GRID = { days: DAYS, periods: PERIODS, slotsPerGroupWeek: DAYS.length * PERIODS.length };
// Synthetic weekly lessons per subject; each stage must sum to 25 (= full grid, no free slot).
const WEEKLY_HOURS = {
  INF_COM: 7, INF_ENT: 6, INF_DES: 6, INF_ING: 3, INF_PSI: 3,
  PRI_LENG: 5, PRI_MATE: 4, PRI_NATU: 3, PRI_SOCI: 2, PRI_ING: 3, PRI_EF: 2, PRI_MUS: 2, PRI_ART: 2, PRI_REL: 2,
};

// ---------- adapters ----------
function sourceFromRows({ groups, subjects, educators, teachings }) {
  return {
    groups: [...groups].sort((a, b) => a.id - b.id),
    subjects: [...subjects].sort((a, b) => a.id - b.id),
    educators: [...educators].sort((a, b) => a - b),
    teachings: [...teachings].sort((a, b) => a.id - b.id),
  };
}

function fromTeachingJson(text) {
  const j = JSON.parse(text);
  for (const k of ['groups', 'subjects', 'educators', 'teachings']) {
    if (!Array.isArray(j[k])) throw new Error(`teaching JSON: missing array "${k}"`);
  }
  return sourceFromRows(j);
}

/** Re-reads the seed's own definitions (goal_sub VALUES, group/educator formulas) without a database. */
function fromSeedSql(sql) {
  const subs = [];
  const re = /\((\d+),'([A-Z_]+)','(DEMO_INF|DEMO_PRI)',(NULL|\d+),(NULL|\d+)\)/g;
  let m;
  while ((m = re.exec(sql))) subs.push({ ord: +m[1], code: m[2], stage: m[3], poolStart: m[4] === 'NULL' ? null : +m[4], poolSize: m[5] === 'NULL' ? null : +m[5] });
  if (subs.length !== 14) throw new Error(`seed SQL: expected 14 subjects, found ${subs.length}`);
  const groups = [];
  for (let k = 1; k <= 18; k++) {
    const inf = k <= 6;
    const grade = inf ? Math.floor((k + 1) / 2) : Math.floor((k - 6 + 1) / 2);
    groups.push({ id: 9100 + k, code: `${inf ? 'INF-' : 'PRI-'}${grade}${k % 2 === 1 ? 'A' : 'B'}`, stage_code: inf ? 'DEMO_INF' : 'DEMO_PRI' });
  }
  const teachings = [];
  let n = 0;
  for (const g of groups) {
    const k = g.id - 9100;
    for (const s of subs.filter((x) => x.stage === g.stage_code).sort((a, b) => a.ord - b.ord)) {
      n += 1;
      const person = 920000 + (s.poolStart === null ? k : s.poolStart + ((k - 1) % s.poolSize));
      teachings.push({ id: 940000 + n, person_id: person, group_id: g.id, subject_id: 9200 + s.ord });
    }
  }
  return sourceFromRows({
    groups,
    subjects: subs.map((s) => ({ id: 9200 + s.ord, code: s.code })),
    educators: Array.from({ length: 35 }, (_, i) => 920001 + i),
    teachings,
  });
}

// ---------- generator ----------
function generate(source) {
  const subjectById = new Map(source.subjects.map((s) => [s.id, s]));
  const groupById = new Map(source.groups.map((g) => [g.id, g]));
  const teacherBusy = new Set(); // `${person}|${day}|${period}`
  const lessons = [];
  const order = source.subjects.map((s) => s.id);
  const groups = [...source.groups].sort((a, b) => a.id - b.id);
  for (const g of groups) {
    const todo = source.teachings
      .filter((t) => t.group_id === g.id)
      .map((t) => {
        const sub = subjectById.get(t.subject_id);
        if (!sub || WEEKLY_HOURS[sub.code] === undefined) throw new Error(`no weekly hours for subject ${t.subject_id}`);
        return { t, sub, left: WEEKLY_HOURS[sub.code], perDay: Object.fromEntries(DAYS.map((d) => [d, 0])) };
      })
      .sort((a, b) => order.indexOf(a.sub.id) - order.indexOf(b.sub.id));
    const need = todo.reduce((a, x) => a + x.left, 0);
    if (need !== GRID.slotsPerGroupWeek) throw new Error(`group ${g.code}: ${need} lessons, grid has ${GRID.slotsPerGroupWeek}`);
    // Depth-first placement (25 slots, tiny search): deterministic candidate order, backtracks on teacher clashes.
    const slots = [];
    for (let pi = 0; pi < PERIODS.length; pi++) for (let di = 0; di < DAYS.length; di++) slots.push({ day: DAYS[(di + g.id) % DAYS.length], p: PERIODS[pi] });
    const placed = [];
    const place = (i, prev) => {
      if (i === slots.length) return true;
      const { day, p } = slots[i];
      const cands = todo.filter((x) => x.left > 0 && !teacherBusy.has(`${x.t.person_id}|${day}|${p.period}`));
      cands.sort((a, b) =>
        (a.perDay[day] >= 2) - (b.perDay[day] >= 2) ||
        (prev === a) - (prev === b) ||
        a.perDay[day] - b.perDay[day] || b.left - a.left || order.indexOf(a.sub.id) - order.indexOf(b.sub.id));
      for (const pick of cands) {
        pick.left -= 1; pick.perDay[day] += 1; teacherBusy.add(`${pick.t.person_id}|${day}|${p.period}`);
        placed.push({ pick, day, p });
        if (place(i + 1, pick)) return true;
        placed.pop(); teacherBusy.delete(`${pick.t.person_id}|${day}|${p.period}`); pick.perDay[day] -= 1; pick.left += 1;
      }
      return false;
    };
    if (!place(0, null)) throw new Error(`no feasible placement for group ${g.code}`);
    for (const { pick, day, p } of placed) {
      lessons.push({
        group_id: g.id, group_code: groupById.get(g.id).code, day, period: p.period, start: p.start, end: p.end,
        subject_id: pick.sub.id, subject_code: pick.sub.code, teaching_id: pick.t.id, teacher_person_id: pick.t.person_id,
      });
    }
    if (todo.some((x) => x.left !== 0)) throw new Error(`group ${g.code}: lessons left unplaced`);
  }
  lessons.sort((a, b) => a.group_id - b.group_id || DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.period - b.period);
  return {
    meta: {
      kind: 'GOAL-DEMO-TIMETABLE', center_id: 9001, year_code: '2026/2027', synthetic: true,
      source: 'academic_teaching of goal_demo_seed.sql (ids/relations); grid, hours and placement are synthetic',
    },
    grid: GRID,
    weekly_hours: WEEKLY_HOURS,
    lessons,
  };
}

// ---------- validation ----------
/** Returns { ok, total, passed, checks:[{id,name,expected,actual,ok}] }. Never throws on bad data. */
function validate(tt, source) {
  const checks = [];
  const add = (id, name, expected, actual) => checks.push({ id, name, expected, actual, ok: JSON.stringify(expected) === JSON.stringify(actual) });
  const L = Array.isArray(tt && tt.lessons) ? tt.lessons : [];
  const groupIds = new Set(source.groups.map((g) => g.id));
  const subjectIds = new Set(source.subjects.map((s) => s.id));
  const eduIds = new Set(source.educators);
  const days = new Set((tt && tt.grid && tt.grid.days) || []);
  const periods = new Set(((tt && tt.grid && tt.grid.periods) || []).map((p) => p.period));
  const stageOf = (id) => (source.groups.find((g) => g.id === id) || {}).stage_code;

  add('G1', 'groups in source: DEMO_INF', 6, source.groups.filter((g) => g.stage_code === 'DEMO_INF').length);
  add('G2', 'groups in source: DEMO_PRI', 12, source.groups.filter((g) => g.stage_code === 'DEMO_PRI').length);
  add('G3', 'groups with lessons', 18, new Set(L.map((l) => l.group_id)).size);
  add('E1', 'educators in source', 35, source.educators.length);
  add('E2', 'educators with lessons', 35, new Set(L.map((l) => l.teacher_person_id)).size);
  add('T1', 'teachings in source', 138, source.teachings.length);
  const perTeaching = new Map();
  for (const l of L) perTeaching.set(l.teaching_id, (perTeaching.get(l.teaching_id) || 0) + 1);
  add('T2', 'teachings represented (>=1 lesson)', 138, source.teachings.filter((t) => perTeaching.get(t.id) > 0).length);
  add('T3', 'teachings whose lesson count equals weekly hours', 138,
    source.teachings.filter((t) => { const s = source.subjects.find((x) => x.id === t.subject_id); return s && perTeaching.get(t.id) === WEEKLY_HOURS[s.code]; }).length);
  add('T4', 'lessons match their teaching (teacher/group/subject)', L.length,
    L.filter((l) => source.teachings.some((t) => t.id === l.teaching_id && t.person_id === l.teacher_person_id && t.group_id === l.group_id && t.subject_id === l.subject_id)).length);
  add('S1', 'grid: school days', ['MON', 'TUE', 'WED', 'THU', 'FRI'], (tt && tt.grid && tt.grid.days) || []);
  add('S2', 'grid: periods per day', 5, periods.size);
  add('S3', 'lessons total (18 groups x 25 slots)', 450, L.length);
  add('S4', 'lessons inside the closed grid (day, period)', L.length, L.filter((l) => days.has(l.day) && periods.has(l.period)).length);
  add('S5', 'lessons per group = 25 (full grid, no gaps)', 18,
    [...groupIds].filter((id) => L.filter((l) => l.group_id === id).length === 25).length);
  const dup = (keyf) => { const seen = new Set(); let d = 0; for (const l of L) { const k = keyf(l); if (seen.has(k)) d += 1; else seen.add(k); } return d; };
  add('O1', 'teacher overlaps (same teacher, day, period)', 0, dup((l) => `${l.teacher_person_id}|${l.day}|${l.period}`));
  add('O2', 'class overlaps (same group, day, period)', 0, dup((l) => `${l.group_id}|${l.day}|${l.period}`));
  add('R1', 'lessons referencing a nonexistent group', 0, L.filter((l) => !groupIds.has(l.group_id)).length);
  add('R2', 'lessons referencing a nonexistent subject', 0, L.filter((l) => !subjectIds.has(l.subject_id)).length);
  add('R3', 'lessons referencing a nonexistent teacher', 0, L.filter((l) => !eduIds.has(l.teacher_person_id)).length);
  add('R4', 'subject stage matches group stage (INF_*/PRI_*)', L.length,
    L.filter((l) => (stageOf(l.group_id) === 'DEMO_INF' ? 'INF_' : 'PRI_') === String(l.subject_code).slice(0, 4)).length);
  const passed = checks.filter((c) => c.ok).length;
  return { ok: passed === checks.length, total: checks.length, passed, checks };
}

// ---------- Campus projection (NOT consumed by Campus yet) ----------
/** Maps one group's lessons to the shape of Fixtures.java academic.timetable rows ({time,subject,room,group,teacherId}) plus day. */
function toCampusRows(tt, groupCode) {
  return tt.lessons.filter((l) => l.group_code === groupCode).map((l) => ({
    day: l.day, time: `${l.start}–${l.end}`, subject: l.subject_code, room: `Aula ${l.group_code}`,
    group: l.group_code, teacherId: `person-${l.teacher_person_id}`,
  }));
}

function serialize(tt) { return JSON.stringify(tt, null, 2) + '\n'; }
function sha256(s) { return crypto.createHash('sha256').update(s).digest('hex'); }

function loadSource(opts) {
  if (opts.teachingJson) return fromTeachingJson(fs.readFileSync(opts.teachingJson, 'utf8'));
  return fromSeedSql(fs.readFileSync(opts.seedSql || path.join(__dirname, 'goal_demo_seed.sql'), 'utf8'));
}

function main(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--teaching-json') opts.teachingJson = argv[++i];
    else if (argv[i] === '--seed-sql') opts.seedSql = argv[++i];
    else if (argv[i] === '--out') opts.out = argv[++i];
    else throw new Error(`unknown argument ${argv[i]}`);
  }
  const source = loadSource(opts);
  const tt = generate(source);
  const res = validate(tt, source);
  const text = serialize(tt);
  if (opts.out) fs.writeFileSync(opts.out, text);
  for (const c of res.checks) if (!c.ok) console.error(`FAIL ${c.id} ${c.name}: expected ${JSON.stringify(c.expected)}, got ${JSON.stringify(c.actual)}`);
  console.log(`GOAL-DEMO-TIMETABLE checks ${res.passed}/${res.total} sha256=${sha256(text)} lessons=${tt.lessons.length}`);
  return res.ok ? 0 : 1;
}

module.exports = { GRID, WEEKLY_HOURS, fromSeedSql, fromTeachingJson, generate, validate, toCampusRows, serialize, sha256, main };
if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 2; }
}
