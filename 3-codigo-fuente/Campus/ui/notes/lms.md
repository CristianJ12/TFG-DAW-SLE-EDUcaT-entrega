# LMS review module

Offline, fictional LMS prototype registered as `#lms`; owns only `app.state.lms`. The teacher view includes assigned 3A courses, reusable text materials (including one adapted exercise), locally generated text downloads, activity creation, text submissions with teacher feedback/marking, and annual-plan submission status. Student and family views are deliberately scoped to student `s1`; the student sees only their own submission and feedback. All rendered user/state strings are escaped.

Materials and activities are demo data. External files/upload, copyrighted/digital book licensing, public deadlines and criteria, AI grading, APIs, messaging and external integrations are explicitly not connected. Annual plan is a local fictional status, not an official submission/review service. The course page is a listing; no cross-namespace writes or core notifications occur.

## Verification record

- Initial preparation attempt was blocked because the supplied composition/adaptive design references were unreadable at the first derived paths; zero files and tests were changed/run then. The parent supplied exact Windows paths; all three skill/reference files were subsequently read successfully.
- RED: `node --test ui/tests/lms.test.cjs` before `ui/modules/lms.js` existed: 5 failing tests, each with `ENOENT` for the not-yet-created implementation module. This was the intended pre-implementation failure.
- First implementation test run exposed five issues in expectations/fixture input and scope validation; follow-up test run: 4 passed, 1 failed due mismatch in expected demo copy. After aligning the assertion to the actual truthful copy, focused suite passed.
- GREEN: `node --test ui/tests/lms.test.cjs` — 5 passed, 0 failed.
- No browser verification was run; shell integration, narrow viewport behavior, runtime HTML download and end-to-end persistence remain for the parent integration checks.
