# Build the EDUcaT review interfaces

From the repository root with Node.js 18 or newer:

- `node ui/build.cjs`: regenerate the self-contained **offline mockup** at `design/educat-review/01-campus.html`, used by the Gentle Design canvas.
- `node ui/build.cjs --connected`: regenerate the **connected frontend** at `ui/dist/index.html`, served by the backend at the same origin as its API.
- `node --test ui/tests/*.test.cjs scripts/tests/*.test.cjs`: deterministic frontend and setup checks.

Generated HTML bundles are ignored because they duplicate the reviewed JavaScript/CSS sources. The design manifest, source modules and tests are tracked. Builds require no package installation or remote assets. Do not confuse the obsolete generated `design/educat-review/index.html` with the connected entry point.

## Registration simulation (direct loopback lab only)

Build the connected index with `EDUCAT_REGISTRATION_SIMULATION=true node ui/build.cjs --connected`. Use it only with the [matching direct lab launch](../backend/README.md#local-registration-simulation) at `http://127.0.0.1:8080/`. On the public access screen, select **Registrarse**, enter a fictional centre and select a fictional role, continue to the fictitious gateway, then select **Pagar** to see the simulated error. **Volver al acceso** opens the normal login.

The build flag only adds the entry link; it does not grant access. Do not reuse the lab artifact elsewhere. Rebuild without the flag to remove the link. The normal connected and offline artifacts are unchanged by default.

## Connected synthetic teacher day

On **Inicio**, the signed fixture teacher gets **Mi jornada** and a link to **Asistencia** only when authenticated bootstrap grants `teacherDayDemo` (synthetic calendar enabled). With `EDUCAT_TEACHER_CLOCK_DEMO=true` and demo login enabled on a synthetic database, the connected entry/exit buttons use `/api/teacher-clock/demo`; Flyway V4 stores the marks in PostgreSQL, not browser storage. Without the grant, the normal connected home stays in place.

The connected bundle also includes the class roll call and read-only continuity panel for teacher/tutor **Inicio**. The authenticated server projection controls **Empezar clase** independently of `teacherDayDemo`. See [Inicio de clase conectado](README.md#inicio-de-clase-conectado-t4b5).

## Connected synthetic coverage (D05)

In a connected synthetic deployment, sign in as **Jefatura** and open **Inicio → Cobertura docente** to issue an offer. Sign out and sign in as **Tutoría** to answer it from the same panel. Each role gets its own authenticated projection; a denied projection leaves the panel hidden. The profile switcher remains exclusive to the offline artifact.

## Local coverage demo (D05)

Generate the isolated offline artifact with `node ui/build.cjs --coverage-demo > /tmp/educat-coverage-demo.html`. This flag writes only to stdout and cannot be combined with `--connected`.

1. Open the file locally, select **Jefatura**, and go to **Académico → Cobertura docente · demo**. Offer both synthetic sessions.
2. In the same tab, switch to **Tutoría** through **Perfil** and return to **Académico**. Accept one offer and reject the other. The simulated timetable changes only for the accepted session. Switch back to **Jefatura** to compare the original offer and current session status. Use Tab and Enter at a narrow viewport to check controls and focus after each response.
3. Run `node --test ui/tests/coverage-demo.test.cjs` for the network-free check.

The simulator is in memory; reloading the document clears the offers. It mirrors the command paths, recipient projection and separate issuer projection inspected at backend commit `c0faabc90d391f01a6ccc2dcaadb8311b84c248f`. Neither projection is part of bootstrap. This demo does not call APIs, exercise CSRF, or expose offers in ordinary builds. Jefatura sees only simulated status, not live server data.

The connected mode requires backend sessions and PostgreSQL: opening the generated file directly does not create an operational backend. Offline profiles and persistence are explicitly fictional/local. Neither mode constitutes browser-verified or production-ready acceptance; see the main architecture guide for the recorded limitations.
