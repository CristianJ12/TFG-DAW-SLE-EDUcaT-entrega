# EDUcaT review prototype module contract

Read odd/tasks/educat-review-ui.md until ## Log and the assigned docs. Spanish UI follows the existing prototype. Vanilla JavaScript, no dependencies/imports/external resources. Module loaded after core.js, before app.start(). Each module is an IIFE receiving window.Edu.

## API

- app.register({id, title, area, roles, render, actions}): module navigation entry. area: academic|lms|family|erp. roles: array of role strings. render(): HTML string. actions: object of namespaced action -> function(element, event). Register one or several related pages in your module.
- app.seed(namespace, factory): initialize app.state[namespace] once. factory returns plain JSON records. Namespace ownership: academic.js -> academic; lms.js -> lms; family.js -> family; erp.js -> erp. Do not write other namespaces.
- app.state: shared persisted data. app.user(): current demo person {id,name,role,label,studentId,group}. Roles: admin, director, head, teacher, tutor, family, student. teacher/tutor teach 3A; tutor also group daily close. family/student studentId s1, group 3A.
- app.people: fictional profiles: admin Vera Torres (u-admin), director Inés Navarro (u-director), head Hugo Martín (u-head), teacher Mateo Soler (u-teacher), tutor Clara Romero (u-tutor), family Elena Vega (u-family), student Lucía Vega (u-student).
- app.students: s1 Lucía Vega, s2 Daniel Ríos, s3 Nora Vidal, all 3A. Do not invent conflicting identities.
- app.today = '2026-11-09' (fixed demo Monday, prominently displayed).
- app.esc(value): HTML escaping. Use for every input/user-provided field including attributes. No raw HTML from inputs.
- app.save(): persist state; returns boolean, displays error when unavailable. Only claim persistent saving when true. app.refresh(): rerender current screen. app.toast(message, kind='success'): status feedback. app.nextId(prefix): unique ID.
- app.notify(userId,title,body): adds recipient-specific demo alert to core alert list. Only academic should call this for assignment.
- app.isTeaching(): true for teacher,tutor,head,director; app.isManagement(): admin,director,head. Every mutating handler rechecks role and record scope itself, not just button visibility.

## Events

Use button data-action="academic-close" data-id="...". Core dispatches click to current page's actions. Forms: <form data-action="academic-save"> with named fields, submit handler gets form as element; use new FormData(element). For validation return early with app.toast('...', 'error'); native required/min/max works. Do not nest forms. On successful mutations call app.save(), app.refresh(); feedback must distinguish failure from persisted success. No inline onclick. Navigation: <a href="#page-id">. Do not use dead links or inert controls.

## Shared classes

page-header, eyebrow, muted, demo-note, toolbar, card, grid, grid-2, grid-3, course-card, table-wrap, badge, badge.success, badge.warning, badge.danger, button, button.secondary, button.danger, field, form-grid, empty, stack, notice. Semantic table headings and labeled inputs. CSS owned by parent, modules use common classes. <details>/<summary> for inline editable sections (avoids modal complexity). No external requests, file upload claim, payment call or live websocket claim. If offering an actual file download use safe client-generated content.

## Testing

Your own tests use node:test and node:vm to evaluate your IIFE in a stub window.Edu; test role guard and requested state transition, rejection leaves state unchanged, and rendering escapes text. Write RED first, run, then implement GREEN. Record commands/output. Tests may use stub FormData for action calls; public browser checks later verify real controls. No dependencies. Parent supplies tests/helpers.cjs stub if available; otherwise create local stub inside your own test file, no shared-file edits.

## Ownership

academic worker: ui/modules/academic.js, ui/tests/academic.test.cjs, ui/notes/academic.md.
LMS worker: ui/modules/lms.js, ui/tests/lms.test.cjs, ui/notes/lms.md.
family+ERP worker: ui/modules/family.js, ui/modules/erp.js, ui/tests/family-erp.test.cjs, ui/notes/family-erp.md.
No worker edits core/shell/build/tracking files or commits. Local corrections: at most 2 focused fix/check cycles; report remaining failures. Do not install packages or start servers. Review budget is advisory; do not minify to fit line count.
