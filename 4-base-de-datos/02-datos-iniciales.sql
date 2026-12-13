-- =====================================================================
-- SLE EDUcaT · Campus · 02 · DATOS INICIALES DE DEMOSTRACIÓN
-- Todos los datos son ficticios (centro, personal, alumnado y familias).
-- Cargar después de 01-esquema.sql:
--       psql -d educat_demo_consulta -f 02-datos-iniciales.sql
-- Las cuentas se incluyen sin contraseña: la aplicación genera las
-- credenciales de demostración al arrancar. No se incluyen las sesiones.
-- =====================================================================
BEGIN;
SET session_replication_role = replica;  -- carga sin depender del orden de las claves ajenas

-- Cuentas de acceso (sin credencial)
INSERT INTO public.users (username, password, enabled) VALUES ('u-admin', '{sin-clave: la aplicación genera la credencial al arrancar}', 'f');
INSERT INTO public.users (username, password, enabled) VALUES ('u-director', '{sin-clave: la aplicación genera la credencial al arrancar}', 'f');
INSERT INTO public.users (username, password, enabled) VALUES ('u-family', '{sin-clave: la aplicación genera la credencial al arrancar}', 'f');
INSERT INTO public.users (username, password, enabled) VALUES ('u-head', '{sin-clave: la aplicación genera la credencial al arrancar}', 'f');
INSERT INTO public.users (username, password, enabled) VALUES ('u-student', '{sin-clave: la aplicación genera la credencial al arrancar}', 'f');
INSERT INTO public.users (username, password, enabled) VALUES ('u-student-normal', '{sin-clave: la aplicación genera la credencial al arrancar}', 'f');
INSERT INTO public.users (username, password, enabled) VALUES ('u-teacher', '{sin-clave: la aplicación genera la credencial al arrancar}', 'f');
INSERT INTO public.users (username, password, enabled) VALUES ('u-tutor', '{sin-clave: la aplicación genera la credencial al arrancar}', 'f');

--
-- PostgreSQL database dump
--

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: academic_center; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.academic_center (id, code) VALUES (9001, 'GOAL-DEMO-01');
INSERT INTO public.academic_center (id, code) VALUES (101, 'SYN-A');
INSERT INTO public.academic_center (id, code) VALUES (102, 'SYN-B');

--
-- Data for Name: academic_educator; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.academic_educator (person_id) VALUES (920001);
INSERT INTO public.academic_educator (person_id) VALUES (920002);
INSERT INTO public.academic_educator (person_id) VALUES (920003);
INSERT INTO public.academic_educator (person_id) VALUES (920004);
INSERT INTO public.academic_educator (person_id) VALUES (920005);
INSERT INTO public.academic_educator (person_id) VALUES (920006);
INSERT INTO public.academic_educator (person_id) VALUES (920007);
INSERT INTO public.academic_educator (person_id) VALUES (920008);
INSERT INTO public.academic_educator (person_id) VALUES (920009);
INSERT INTO public.academic_educator (person_id) VALUES (920010);
INSERT INTO public.academic_educator (person_id) VALUES (920011);
INSERT INTO public.academic_educator (person_id) VALUES (920012);
INSERT INTO public.academic_educator (person_id) VALUES (920013);
INSERT INTO public.academic_educator (person_id) VALUES (920014);
INSERT INTO public.academic_educator (person_id) VALUES (920015);
INSERT INTO public.academic_educator (person_id) VALUES (920016);
INSERT INTO public.academic_educator (person_id) VALUES (920017);
INSERT INTO public.academic_educator (person_id) VALUES (920018);
INSERT INTO public.academic_educator (person_id) VALUES (920019);
INSERT INTO public.academic_educator (person_id) VALUES (920020);
INSERT INTO public.academic_educator (person_id) VALUES (920021);
INSERT INTO public.academic_educator (person_id) VALUES (920022);
INSERT INTO public.academic_educator (person_id) VALUES (920023);
INSERT INTO public.academic_educator (person_id) VALUES (920024);
INSERT INTO public.academic_educator (person_id) VALUES (920025);
INSERT INTO public.academic_educator (person_id) VALUES (920026);
INSERT INTO public.academic_educator (person_id) VALUES (920027);
INSERT INTO public.academic_educator (person_id) VALUES (920028);
INSERT INTO public.academic_educator (person_id) VALUES (920029);
INSERT INTO public.academic_educator (person_id) VALUES (920030);
INSERT INTO public.academic_educator (person_id) VALUES (920031);
INSERT INTO public.academic_educator (person_id) VALUES (920032);
INSERT INTO public.academic_educator (person_id) VALUES (920033);
INSERT INTO public.academic_educator (person_id) VALUES (920034);
INSERT INTO public.academic_educator (person_id) VALUES (920035);
INSERT INTO public.academic_educator (person_id) VALUES (3001);

--
-- Data for Name: academic_educator_center; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920001, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920002, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920003, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920004, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920005, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920006, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920007, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920008, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920009, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920010, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920011, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920012, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920013, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920014, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920015, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920016, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920017, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920018, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920019, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920020, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920021, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920022, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920023, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920024, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920025, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920026, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920027, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920028, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920029, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920030, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920031, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920032, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920033, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920034, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (920035, 9001);
INSERT INTO public.academic_educator_center (person_id, center_id) VALUES (3001, 101);

--
-- Data for Name: academic_stage; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.academic_stage (code) VALUES ('DEMO_INF');
INSERT INTO public.academic_stage (code) VALUES ('DEMO_PRI');
INSERT INTO public.academic_stage (code) VALUES ('PRIMARY');

--
-- Data for Name: academic_grade; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.academic_grade (stage_code, grade_no) VALUES ('DEMO_INF', 1);
INSERT INTO public.academic_grade (stage_code, grade_no) VALUES ('DEMO_INF', 2);
INSERT INTO public.academic_grade (stage_code, grade_no) VALUES ('DEMO_INF', 3);
INSERT INTO public.academic_grade (stage_code, grade_no) VALUES ('DEMO_PRI', 1);
INSERT INTO public.academic_grade (stage_code, grade_no) VALUES ('DEMO_PRI', 2);
INSERT INTO public.academic_grade (stage_code, grade_no) VALUES ('DEMO_PRI', 3);
INSERT INTO public.academic_grade (stage_code, grade_no) VALUES ('DEMO_PRI', 4);
INSERT INTO public.academic_grade (stage_code, grade_no) VALUES ('DEMO_PRI', 5);
INSERT INTO public.academic_grade (stage_code, grade_no) VALUES ('DEMO_PRI', 6);
INSERT INTO public.academic_grade (stage_code, grade_no) VALUES ('PRIMARY', 6);

--
-- Data for Name: academic_year; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.academic_year (center_id, year_code) VALUES (9001, '2026/2027');
INSERT INTO public.academic_year (center_id, year_code) VALUES (101, '2026/2027');
INSERT INTO public.academic_year (center_id, year_code) VALUES (102, '2026/2027');

--
-- Data for Name: academic_group; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9101, 9001, '2026/2027', 'DEMO_INF', 1, 'INF-1A');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9102, 9001, '2026/2027', 'DEMO_INF', 1, 'INF-1B');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9103, 9001, '2026/2027', 'DEMO_INF', 2, 'INF-2A');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9104, 9001, '2026/2027', 'DEMO_INF', 2, 'INF-2B');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9105, 9001, '2026/2027', 'DEMO_INF', 3, 'INF-3A');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9106, 9001, '2026/2027', 'DEMO_INF', 3, 'INF-3B');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9107, 9001, '2026/2027', 'DEMO_PRI', 1, 'PRI-1A');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9108, 9001, '2026/2027', 'DEMO_PRI', 1, 'PRI-1B');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9109, 9001, '2026/2027', 'DEMO_PRI', 2, 'PRI-2A');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9110, 9001, '2026/2027', 'DEMO_PRI', 2, 'PRI-2B');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9111, 9001, '2026/2027', 'DEMO_PRI', 3, 'PRI-3A');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9112, 9001, '2026/2027', 'DEMO_PRI', 3, 'PRI-3B');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9113, 9001, '2026/2027', 'DEMO_PRI', 4, 'PRI-4A');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9114, 9001, '2026/2027', 'DEMO_PRI', 4, 'PRI-4B');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9115, 9001, '2026/2027', 'DEMO_PRI', 5, 'PRI-5A');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9116, 9001, '2026/2027', 'DEMO_PRI', 5, 'PRI-5B');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9117, 9001, '2026/2027', 'DEMO_PRI', 6, 'PRI-6A');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (9118, 9001, '2026/2027', 'DEMO_PRI', 6, 'PRI-6B');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (1001, 101, '2026/2027', 'PRIMARY', 6, 'P6-A');
INSERT INTO public.academic_group (id, center_id, year_code, stage_code, grade_no, code) VALUES (1002, 102, '2026/2027', 'PRIMARY', 6, 'P6-B');

--
-- Data for Name: academic_subject; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.academic_subject (id, center_id, code) VALUES (9201, 9001, 'INF_COM');
INSERT INTO public.academic_subject (id, center_id, code) VALUES (9202, 9001, 'INF_ENT');
INSERT INTO public.academic_subject (id, center_id, code) VALUES (9203, 9001, 'INF_DES');
INSERT INTO public.academic_subject (id, center_id, code) VALUES (9204, 9001, 'INF_ING');
INSERT INTO public.academic_subject (id, center_id, code) VALUES (9205, 9001, 'INF_PSI');
INSERT INTO public.academic_subject (id, center_id, code) VALUES (9206, 9001, 'PRI_LENG');
INSERT INTO public.academic_subject (id, center_id, code) VALUES (9207, 9001, 'PRI_MATE');
INSERT INTO public.academic_subject (id, center_id, code) VALUES (9208, 9001, 'PRI_NATU');
INSERT INTO public.academic_subject (id, center_id, code) VALUES (9209, 9001, 'PRI_SOCI');
INSERT INTO public.academic_subject (id, center_id, code) VALUES (9210, 9001, 'PRI_ING');
INSERT INTO public.academic_subject (id, center_id, code) VALUES (9211, 9001, 'PRI_EF');
INSERT INTO public.academic_subject (id, center_id, code) VALUES (9212, 9001, 'PRI_MUS');
INSERT INTO public.academic_subject (id, center_id, code) VALUES (9213, 9001, 'PRI_ART');
INSERT INTO public.academic_subject (id, center_id, code) VALUES (9214, 9001, 'PRI_REL');
INSERT INTO public.academic_subject (id, center_id, code) VALUES (401, 101, 'MATH');
INSERT INTO public.academic_subject (id, center_id, code) VALUES (402, 102, 'MATH');

--
-- Data for Name: academic_group_subject; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9101, 9205);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9101, 9204);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9101, 9203);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9101, 9202);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9101, 9201);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9102, 9205);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9102, 9204);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9102, 9203);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9102, 9202);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9102, 9201);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9103, 9205);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9103, 9204);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9103, 9203);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9103, 9202);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9103, 9201);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9104, 9205);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9104, 9204);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9104, 9203);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9104, 9202);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9104, 9201);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9105, 9205);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9105, 9204);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9105, 9203);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9105, 9202);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9105, 9201);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9106, 9205);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9106, 9204);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9106, 9203);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9106, 9202);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9106, 9201);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9107, 9214);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9107, 9213);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9107, 9212);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9107, 9211);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9107, 9210);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9107, 9209);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9107, 9208);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9107, 9207);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9107, 9206);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9108, 9214);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9108, 9213);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9108, 9212);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9108, 9211);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9108, 9210);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9108, 9209);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9108, 9208);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9108, 9207);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9108, 9206);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9109, 9214);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9109, 9213);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9109, 9212);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9109, 9211);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9109, 9210);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9109, 9209);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9109, 9208);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9109, 9207);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9109, 9206);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9110, 9214);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9110, 9213);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9110, 9212);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9110, 9211);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9110, 9210);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9110, 9209);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9110, 9208);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9110, 9207);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9110, 9206);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9111, 9214);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9111, 9213);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9111, 9212);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9111, 9211);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9111, 9210);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9111, 9209);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9111, 9208);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9111, 9207);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9111, 9206);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9112, 9214);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9112, 9213);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9112, 9212);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9112, 9211);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9112, 9210);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9112, 9209);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9112, 9208);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9112, 9207);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9112, 9206);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9113, 9214);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9113, 9213);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9113, 9212);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9113, 9211);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9113, 9210);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9113, 9209);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9113, 9208);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9113, 9207);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9113, 9206);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9114, 9214);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9114, 9213);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9114, 9212);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9114, 9211);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9114, 9210);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9114, 9209);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9114, 9208);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9114, 9207);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9114, 9206);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9115, 9214);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9115, 9213);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9115, 9212);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9115, 9211);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9115, 9210);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9115, 9209);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9115, 9208);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9115, 9207);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9115, 9206);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9116, 9214);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9116, 9213);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9116, 9212);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9116, 9211);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9116, 9210);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9116, 9209);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9116, 9208);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9116, 9207);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9116, 9206);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9117, 9214);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9117, 9213);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9117, 9212);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9117, 9211);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9117, 9210);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9117, 9209);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9117, 9208);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9117, 9207);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9117, 9206);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9118, 9214);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9118, 9213);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9118, 9212);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9118, 9211);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9118, 9210);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9118, 9209);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9118, 9208);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9118, 9207);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (9001, 9118, 9206);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (101, 1001, 401);
INSERT INTO public.academic_group_subject (center_id, group_id, subject_id) VALUES (102, 1002, 402);

--
-- Data for Name: academic_occurrence; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: accounts; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.accounts (id, name, role, label, student_id, group_id) VALUES ('u-admin', 'Vera Torres', 'admin', 'Administración', NULL, NULL);
INSERT INTO public.accounts (id, name, role, label, student_id, group_id) VALUES ('u-director', 'Inés Navarro', 'director', 'Dirección', NULL, NULL);
INSERT INTO public.accounts (id, name, role, label, student_id, group_id) VALUES ('u-head', 'Hugo Martín', 'head', 'Jefatura de estudios', NULL, NULL);
INSERT INTO public.accounts (id, name, role, label, student_id, group_id) VALUES ('u-teacher', 'Mateo Soler', 'teacher', 'Profesorado', NULL, '3A');
INSERT INTO public.accounts (id, name, role, label, student_id, group_id) VALUES ('u-tutor', 'Clara Romero', 'tutor', 'Tutoría', NULL, '3A');
INSERT INTO public.accounts (id, name, role, label, student_id, group_id) VALUES ('u-family', 'Elena Vega', 'family', 'Familia', 's1', '3A');
INSERT INTO public.accounts (id, name, role, label, student_id, group_id) VALUES ('u-student', 'Lucía Vega', 'student', 'Alumnado', 's1', '3A');
INSERT INTO public.accounts (id, name, role, label, student_id, group_id) VALUES ('u-student-normal', 'Daniel Ríos', 'student', 'Alumnado', 's2', '3A');

--
-- Data for Name: academic_teacher_account; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: academic_class_record; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: academic_command_receipt; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: academic_demo_grant; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.academic_demo_grant (actor, kind, scope_id, starts_on, ends_on) VALUES ('u-admin', 'CENTER', 101, '2000-01-01', '2100-01-01');
INSERT INTO public.academic_demo_grant (actor, kind, scope_id, starts_on, ends_on) VALUES ('u-admin', 'REGISTRY', 103, '2000-01-01', '2100-01-01');
INSERT INTO public.academic_demo_grant (actor, kind, scope_id, starts_on, ends_on) VALUES ('u-admin', 'REGISTRY', 104, '2000-01-01', '2001-01-01');
INSERT INTO public.academic_demo_grant (actor, kind, scope_id, starts_on, ends_on) VALUES ('u-admin', 'CURRICULUM', 0, '2000-01-01', '2100-01-01');

--
-- Data for Name: academic_student; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.academic_student (id, center_id) VALUES (910001, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910002, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910003, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910004, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910005, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910006, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910007, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910008, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910009, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910010, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910011, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910012, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910013, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910014, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910015, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910016, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910017, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910018, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910019, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910020, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910021, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910022, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910023, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910024, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910025, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910026, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910027, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910028, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910029, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910030, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910031, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910032, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910033, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910034, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910035, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910036, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910037, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910038, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910039, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910040, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910041, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910042, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910043, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910044, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910045, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910046, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910047, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910048, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910049, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910050, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910051, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910052, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910053, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910054, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910055, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910056, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910057, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910058, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910059, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910060, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910061, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910062, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910063, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910064, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910065, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910066, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910067, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910068, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910069, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910070, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910071, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910072, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910073, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910074, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910075, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910076, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910077, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910078, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910079, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910080, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910081, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910082, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910083, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910084, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910085, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910086, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910087, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910088, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910089, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910090, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910091, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910092, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910093, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910094, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910095, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910096, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910097, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910098, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910099, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910100, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910101, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910102, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910103, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910104, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910105, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910106, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910107, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910108, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910109, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910110, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910111, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910112, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910113, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910114, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910115, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910116, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910117, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910118, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910119, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910120, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910121, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910122, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910123, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910124, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910125, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910126, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910127, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910128, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910129, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910130, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910131, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910132, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910133, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910134, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910135, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910136, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910137, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910138, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910139, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910140, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910141, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910142, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910143, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910144, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910145, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910146, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910147, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910148, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910149, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910150, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910151, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910152, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910153, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910154, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910155, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910156, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910157, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910158, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910159, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910160, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910161, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910162, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910163, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910164, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910165, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910166, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910167, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910168, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910169, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910170, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910171, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910172, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910173, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910174, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910175, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910176, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910177, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910178, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910179, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910180, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910181, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910182, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910183, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910184, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910185, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910186, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910187, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910188, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910189, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910190, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910191, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910192, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910193, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910194, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910195, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910196, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910197, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910198, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910199, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910200, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910201, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910202, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910203, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910204, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910205, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910206, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910207, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910208, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910209, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910210, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910211, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910212, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910213, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910214, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910215, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910216, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910217, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910218, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910219, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910220, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910221, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910222, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910223, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910224, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910225, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910226, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910227, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910228, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910229, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910230, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910231, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910232, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910233, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910234, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910235, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910236, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910237, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910238, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910239, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910240, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910241, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910242, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910243, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910244, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910245, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910246, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910247, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910248, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910249, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910250, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910251, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910252, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910253, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910254, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910255, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910256, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910257, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910258, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910259, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910260, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910261, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910262, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910263, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910264, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910265, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910266, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910267, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910268, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910269, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910270, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910271, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910272, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910273, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910274, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910275, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910276, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910277, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910278, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910279, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910280, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910281, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910282, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910283, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910284, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910285, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910286, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910287, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910288, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910289, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910290, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910291, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910292, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910293, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910294, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910295, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910296, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910297, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910298, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910299, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910300, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910301, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910302, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910303, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910304, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910305, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910306, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910307, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910308, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910309, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910310, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910311, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910312, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910313, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910314, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910315, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910316, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910317, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910318, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910319, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910320, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910321, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910322, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910323, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910324, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910325, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910326, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910327, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910328, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910329, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910330, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910331, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910332, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910333, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910334, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910335, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910336, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910337, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910338, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910339, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910340, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910341, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910342, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910343, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910344, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910345, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910346, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910347, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910348, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910349, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910350, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910351, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910352, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910353, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910354, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910355, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910356, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910357, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910358, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910359, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910360, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910361, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910362, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910363, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910364, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910365, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910366, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910367, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910368, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910369, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910370, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910371, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910372, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910373, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910374, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910375, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910376, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910377, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910378, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910379, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910380, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910381, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910382, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910383, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910384, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910385, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910386, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910387, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910388, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910389, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910390, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910391, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910392, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910393, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910394, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910395, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910396, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910397, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910398, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910399, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910400, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910401, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910402, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910403, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910404, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910405, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910406, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910407, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910408, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910409, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910410, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910411, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910412, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910413, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910414, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910415, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910416, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910417, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910418, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910419, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (910420, 9001);
INSERT INTO public.academic_student (id, center_id) VALUES (2001, 101);
INSERT INTO public.academic_student (id, center_id) VALUES (2002, 102);

--
-- Data for Name: academic_enrollment; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930001, 9001, 9101, 910001, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930002, 9001, 9101, 910002, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930003, 9001, 9101, 910003, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930004, 9001, 9101, 910004, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930005, 9001, 9101, 910005, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930006, 9001, 9101, 910006, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930007, 9001, 9101, 910007, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930008, 9001, 9101, 910008, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930009, 9001, 9101, 910009, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930010, 9001, 9101, 910010, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930011, 9001, 9101, 910011, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930012, 9001, 9101, 910012, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930013, 9001, 9101, 910013, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930014, 9001, 9101, 910014, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930015, 9001, 9101, 910015, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930016, 9001, 9101, 910016, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930017, 9001, 9101, 910017, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930018, 9001, 9101, 910018, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930019, 9001, 9101, 910019, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930020, 9001, 9101, 910020, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930021, 9001, 9102, 910021, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930022, 9001, 9102, 910022, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930023, 9001, 9102, 910023, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930024, 9001, 9102, 910024, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930025, 9001, 9102, 910025, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930026, 9001, 9102, 910026, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930027, 9001, 9102, 910027, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930028, 9001, 9102, 910028, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930029, 9001, 9102, 910029, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930030, 9001, 9102, 910030, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930031, 9001, 9102, 910031, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930032, 9001, 9102, 910032, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930033, 9001, 9102, 910033, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930034, 9001, 9102, 910034, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930035, 9001, 9102, 910035, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930036, 9001, 9102, 910036, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930037, 9001, 9102, 910037, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930038, 9001, 9102, 910038, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930039, 9001, 9102, 910039, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930040, 9001, 9102, 910040, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930041, 9001, 9103, 910041, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930042, 9001, 9103, 910042, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930043, 9001, 9103, 910043, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930044, 9001, 9103, 910044, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930045, 9001, 9103, 910045, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930046, 9001, 9103, 910046, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930047, 9001, 9103, 910047, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930048, 9001, 9103, 910048, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930049, 9001, 9103, 910049, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930050, 9001, 9103, 910050, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930051, 9001, 9103, 910051, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930052, 9001, 9103, 910052, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930053, 9001, 9103, 910053, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930054, 9001, 9103, 910054, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930055, 9001, 9103, 910055, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930056, 9001, 9103, 910056, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930057, 9001, 9103, 910057, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930058, 9001, 9103, 910058, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930059, 9001, 9103, 910059, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930060, 9001, 9103, 910060, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930061, 9001, 9104, 910061, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930062, 9001, 9104, 910062, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930063, 9001, 9104, 910063, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930064, 9001, 9104, 910064, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930065, 9001, 9104, 910065, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930066, 9001, 9104, 910066, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930067, 9001, 9104, 910067, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930068, 9001, 9104, 910068, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930069, 9001, 9104, 910069, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930070, 9001, 9104, 910070, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930071, 9001, 9104, 910071, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930072, 9001, 9104, 910072, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930073, 9001, 9104, 910073, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930074, 9001, 9104, 910074, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930075, 9001, 9104, 910075, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930076, 9001, 9104, 910076, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930077, 9001, 9104, 910077, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930078, 9001, 9104, 910078, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930079, 9001, 9104, 910079, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930080, 9001, 9104, 910080, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930081, 9001, 9105, 910081, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930082, 9001, 9105, 910082, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930083, 9001, 9105, 910083, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930084, 9001, 9105, 910084, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930085, 9001, 9105, 910085, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930086, 9001, 9105, 910086, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930087, 9001, 9105, 910087, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930088, 9001, 9105, 910088, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930089, 9001, 9105, 910089, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930090, 9001, 9105, 910090, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930091, 9001, 9105, 910091, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930092, 9001, 9105, 910092, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930093, 9001, 9105, 910093, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930094, 9001, 9105, 910094, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930095, 9001, 9105, 910095, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930096, 9001, 9105, 910096, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930097, 9001, 9105, 910097, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930098, 9001, 9105, 910098, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930099, 9001, 9105, 910099, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930100, 9001, 9105, 910100, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930101, 9001, 9106, 910101, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930102, 9001, 9106, 910102, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930103, 9001, 9106, 910103, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930104, 9001, 9106, 910104, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930105, 9001, 9106, 910105, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930106, 9001, 9106, 910106, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930107, 9001, 9106, 910107, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930108, 9001, 9106, 910108, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930109, 9001, 9106, 910109, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930110, 9001, 9106, 910110, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930111, 9001, 9106, 910111, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930112, 9001, 9106, 910112, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930113, 9001, 9106, 910113, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930114, 9001, 9106, 910114, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930115, 9001, 9106, 910115, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930116, 9001, 9106, 910116, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930117, 9001, 9106, 910117, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930118, 9001, 9106, 910118, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930119, 9001, 9106, 910119, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930120, 9001, 9106, 910120, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930121, 9001, 9107, 910121, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930122, 9001, 9107, 910122, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930123, 9001, 9107, 910123, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930124, 9001, 9107, 910124, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930125, 9001, 9107, 910125, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930126, 9001, 9107, 910126, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930127, 9001, 9107, 910127, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930128, 9001, 9107, 910128, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930129, 9001, 9107, 910129, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930130, 9001, 9107, 910130, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930131, 9001, 9107, 910131, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930132, 9001, 9107, 910132, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930133, 9001, 9107, 910133, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930134, 9001, 9107, 910134, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930135, 9001, 9107, 910135, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930136, 9001, 9107, 910136, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930137, 9001, 9107, 910137, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930138, 9001, 9107, 910138, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930139, 9001, 9107, 910139, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930140, 9001, 9107, 910140, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930141, 9001, 9107, 910141, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930142, 9001, 9107, 910142, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930143, 9001, 9107, 910143, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930144, 9001, 9107, 910144, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930145, 9001, 9107, 910145, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930146, 9001, 9108, 910146, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930147, 9001, 9108, 910147, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930148, 9001, 9108, 910148, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930149, 9001, 9108, 910149, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930150, 9001, 9108, 910150, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930151, 9001, 9108, 910151, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930152, 9001, 9108, 910152, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930153, 9001, 9108, 910153, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930154, 9001, 9108, 910154, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930155, 9001, 9108, 910155, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930156, 9001, 9108, 910156, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930157, 9001, 9108, 910157, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930158, 9001, 9108, 910158, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930159, 9001, 9108, 910159, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930160, 9001, 9108, 910160, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930161, 9001, 9108, 910161, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930162, 9001, 9108, 910162, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930163, 9001, 9108, 910163, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930164, 9001, 9108, 910164, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930165, 9001, 9108, 910165, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930166, 9001, 9108, 910166, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930167, 9001, 9108, 910167, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930168, 9001, 9108, 910168, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930169, 9001, 9108, 910169, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930170, 9001, 9108, 910170, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930171, 9001, 9109, 910171, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930172, 9001, 9109, 910172, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930173, 9001, 9109, 910173, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930174, 9001, 9109, 910174, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930175, 9001, 9109, 910175, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930176, 9001, 9109, 910176, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930177, 9001, 9109, 910177, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930178, 9001, 9109, 910178, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930179, 9001, 9109, 910179, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930180, 9001, 9109, 910180, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930181, 9001, 9109, 910181, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930182, 9001, 9109, 910182, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930183, 9001, 9109, 910183, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930184, 9001, 9109, 910184, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930185, 9001, 9109, 910185, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930186, 9001, 9109, 910186, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930187, 9001, 9109, 910187, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930188, 9001, 9109, 910188, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930189, 9001, 9109, 910189, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930190, 9001, 9109, 910190, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930191, 9001, 9109, 910191, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930192, 9001, 9109, 910192, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930193, 9001, 9109, 910193, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930194, 9001, 9109, 910194, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930195, 9001, 9109, 910195, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930196, 9001, 9110, 910196, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930197, 9001, 9110, 910197, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930198, 9001, 9110, 910198, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930199, 9001, 9110, 910199, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930200, 9001, 9110, 910200, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930201, 9001, 9110, 910201, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930202, 9001, 9110, 910202, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930203, 9001, 9110, 910203, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930204, 9001, 9110, 910204, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930205, 9001, 9110, 910205, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930206, 9001, 9110, 910206, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930207, 9001, 9110, 910207, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930208, 9001, 9110, 910208, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930209, 9001, 9110, 910209, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930210, 9001, 9110, 910210, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930211, 9001, 9110, 910211, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930212, 9001, 9110, 910212, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930213, 9001, 9110, 910213, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930214, 9001, 9110, 910214, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930215, 9001, 9110, 910215, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930216, 9001, 9110, 910216, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930217, 9001, 9110, 910217, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930218, 9001, 9110, 910218, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930219, 9001, 9110, 910219, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930220, 9001, 9110, 910220, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930221, 9001, 9111, 910221, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930222, 9001, 9111, 910222, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930223, 9001, 9111, 910223, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930224, 9001, 9111, 910224, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930225, 9001, 9111, 910225, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930226, 9001, 9111, 910226, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930227, 9001, 9111, 910227, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930228, 9001, 9111, 910228, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930229, 9001, 9111, 910229, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930230, 9001, 9111, 910230, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930231, 9001, 9111, 910231, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930232, 9001, 9111, 910232, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930233, 9001, 9111, 910233, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930234, 9001, 9111, 910234, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930235, 9001, 9111, 910235, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930236, 9001, 9111, 910236, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930237, 9001, 9111, 910237, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930238, 9001, 9111, 910238, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930239, 9001, 9111, 910239, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930240, 9001, 9111, 910240, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930241, 9001, 9111, 910241, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930242, 9001, 9111, 910242, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930243, 9001, 9111, 910243, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930244, 9001, 9111, 910244, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930245, 9001, 9111, 910245, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930246, 9001, 9112, 910246, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930247, 9001, 9112, 910247, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930248, 9001, 9112, 910248, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930249, 9001, 9112, 910249, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930250, 9001, 9112, 910250, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930251, 9001, 9112, 910251, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930252, 9001, 9112, 910252, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930253, 9001, 9112, 910253, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930254, 9001, 9112, 910254, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930255, 9001, 9112, 910255, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930256, 9001, 9112, 910256, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930257, 9001, 9112, 910257, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930258, 9001, 9112, 910258, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930259, 9001, 9112, 910259, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930260, 9001, 9112, 910260, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930261, 9001, 9112, 910261, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930262, 9001, 9112, 910262, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930263, 9001, 9112, 910263, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930264, 9001, 9112, 910264, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930265, 9001, 9112, 910265, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930266, 9001, 9112, 910266, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930267, 9001, 9112, 910267, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930268, 9001, 9112, 910268, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930269, 9001, 9112, 910269, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930270, 9001, 9112, 910270, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930271, 9001, 9113, 910271, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930272, 9001, 9113, 910272, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930273, 9001, 9113, 910273, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930274, 9001, 9113, 910274, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930275, 9001, 9113, 910275, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930276, 9001, 9113, 910276, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930277, 9001, 9113, 910277, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930278, 9001, 9113, 910278, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930279, 9001, 9113, 910279, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930280, 9001, 9113, 910280, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930281, 9001, 9113, 910281, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930282, 9001, 9113, 910282, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930283, 9001, 9113, 910283, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930284, 9001, 9113, 910284, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930285, 9001, 9113, 910285, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930286, 9001, 9113, 910286, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930287, 9001, 9113, 910287, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930288, 9001, 9113, 910288, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930289, 9001, 9113, 910289, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930290, 9001, 9113, 910290, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930291, 9001, 9113, 910291, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930292, 9001, 9113, 910292, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930293, 9001, 9113, 910293, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930294, 9001, 9113, 910294, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930295, 9001, 9113, 910295, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930296, 9001, 9114, 910296, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930297, 9001, 9114, 910297, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930298, 9001, 9114, 910298, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930299, 9001, 9114, 910299, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930300, 9001, 9114, 910300, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930301, 9001, 9114, 910301, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930302, 9001, 9114, 910302, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930303, 9001, 9114, 910303, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930304, 9001, 9114, 910304, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930305, 9001, 9114, 910305, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930306, 9001, 9114, 910306, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930307, 9001, 9114, 910307, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930308, 9001, 9114, 910308, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930309, 9001, 9114, 910309, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930310, 9001, 9114, 910310, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930311, 9001, 9114, 910311, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930312, 9001, 9114, 910312, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930313, 9001, 9114, 910313, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930314, 9001, 9114, 910314, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930315, 9001, 9114, 910315, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930316, 9001, 9114, 910316, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930317, 9001, 9114, 910317, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930318, 9001, 9114, 910318, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930319, 9001, 9114, 910319, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930320, 9001, 9114, 910320, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930321, 9001, 9115, 910321, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930322, 9001, 9115, 910322, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930323, 9001, 9115, 910323, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930324, 9001, 9115, 910324, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930325, 9001, 9115, 910325, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930326, 9001, 9115, 910326, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930327, 9001, 9115, 910327, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930328, 9001, 9115, 910328, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930329, 9001, 9115, 910329, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930330, 9001, 9115, 910330, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930331, 9001, 9115, 910331, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930332, 9001, 9115, 910332, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930333, 9001, 9115, 910333, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930334, 9001, 9115, 910334, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930335, 9001, 9115, 910335, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930336, 9001, 9115, 910336, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930337, 9001, 9115, 910337, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930338, 9001, 9115, 910338, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930339, 9001, 9115, 910339, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930340, 9001, 9115, 910340, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930341, 9001, 9115, 910341, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930342, 9001, 9115, 910342, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930343, 9001, 9115, 910343, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930344, 9001, 9115, 910344, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930345, 9001, 9115, 910345, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930346, 9001, 9116, 910346, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930347, 9001, 9116, 910347, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930348, 9001, 9116, 910348, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930349, 9001, 9116, 910349, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930350, 9001, 9116, 910350, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930351, 9001, 9116, 910351, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930352, 9001, 9116, 910352, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930353, 9001, 9116, 910353, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930354, 9001, 9116, 910354, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930355, 9001, 9116, 910355, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930356, 9001, 9116, 910356, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930357, 9001, 9116, 910357, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930358, 9001, 9116, 910358, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930359, 9001, 9116, 910359, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930360, 9001, 9116, 910360, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930361, 9001, 9116, 910361, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930362, 9001, 9116, 910362, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930363, 9001, 9116, 910363, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930364, 9001, 9116, 910364, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930365, 9001, 9116, 910365, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930366, 9001, 9116, 910366, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930367, 9001, 9116, 910367, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930368, 9001, 9116, 910368, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930369, 9001, 9116, 910369, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930370, 9001, 9116, 910370, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930371, 9001, 9117, 910371, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930372, 9001, 9117, 910372, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930373, 9001, 9117, 910373, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930374, 9001, 9117, 910374, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930375, 9001, 9117, 910375, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930376, 9001, 9117, 910376, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930377, 9001, 9117, 910377, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930378, 9001, 9117, 910378, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930379, 9001, 9117, 910379, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930380, 9001, 9117, 910380, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930381, 9001, 9117, 910381, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930382, 9001, 9117, 910382, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930383, 9001, 9117, 910383, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930384, 9001, 9117, 910384, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930385, 9001, 9117, 910385, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930386, 9001, 9117, 910386, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930387, 9001, 9117, 910387, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930388, 9001, 9117, 910388, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930389, 9001, 9117, 910389, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930390, 9001, 9117, 910390, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930391, 9001, 9117, 910391, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930392, 9001, 9117, 910392, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930393, 9001, 9117, 910393, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930394, 9001, 9117, 910394, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930395, 9001, 9117, 910395, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930396, 9001, 9118, 910396, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930397, 9001, 9118, 910397, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930398, 9001, 9118, 910398, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930399, 9001, 9118, 910399, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930400, 9001, 9118, 910400, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930401, 9001, 9118, 910401, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930402, 9001, 9118, 910402, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930403, 9001, 9118, 910403, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930404, 9001, 9118, 910404, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930405, 9001, 9118, 910405, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930406, 9001, 9118, 910406, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930407, 9001, 9118, 910407, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930408, 9001, 9118, 910408, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930409, 9001, 9118, 910409, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930410, 9001, 9118, 910410, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930411, 9001, 9118, 910411, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930412, 9001, 9118, 910412, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930413, 9001, 9118, 910413, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930414, 9001, 9118, 910414, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930415, 9001, 9118, 910415, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930416, 9001, 9118, 910416, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930417, 9001, 9118, 910417, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930418, 9001, 9118, 910418, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930419, 9001, 9118, 910419, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (930420, 9001, 9118, 910420, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (5001, 101, 1001, 2001, '2026-09-01', '2027-07-01');
INSERT INTO public.academic_enrollment (id, center_id, group_id, student_id, starts_on, ends_on) VALUES (5002, 102, 1002, 2002, '2026-09-01', '2027-07-01');

--
-- Data for Name: academic_student_label; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: academic_teaching; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940001, 920001, 9001, 9101, 9201, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940002, 920001, 9001, 9101, 9202, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940003, 920001, 9001, 9101, 9203, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940004, 920019, 9001, 9101, 9204, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940005, 920034, 9001, 9101, 9205, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940006, 920002, 9001, 9102, 9201, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940007, 920002, 9001, 9102, 9202, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940008, 920002, 9001, 9102, 9203, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940009, 920020, 9001, 9102, 9204, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940010, 920035, 9001, 9102, 9205, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940011, 920003, 9001, 9103, 9201, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940012, 920003, 9001, 9103, 9202, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940013, 920003, 9001, 9103, 9203, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940014, 920021, 9001, 9103, 9204, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940015, 920034, 9001, 9103, 9205, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940016, 920004, 9001, 9104, 9201, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940017, 920004, 9001, 9104, 9202, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940018, 920004, 9001, 9104, 9203, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940019, 920022, 9001, 9104, 9204, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940020, 920035, 9001, 9104, 9205, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940021, 920005, 9001, 9105, 9201, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940022, 920005, 9001, 9105, 9202, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940023, 920005, 9001, 9105, 9203, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940024, 920023, 9001, 9105, 9204, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940025, 920034, 9001, 9105, 9205, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940026, 920006, 9001, 9106, 9201, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940027, 920006, 9001, 9106, 9202, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940028, 920006, 9001, 9106, 9203, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940029, 920019, 9001, 9106, 9204, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940030, 920035, 9001, 9106, 9205, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940031, 920007, 9001, 9107, 9206, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940032, 920007, 9001, 9107, 9207, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940033, 920007, 9001, 9107, 9208, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940034, 920007, 9001, 9107, 9209, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940035, 920020, 9001, 9107, 9210, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940036, 920026, 9001, 9107, 9211, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940037, 920028, 9001, 9107, 9212, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940038, 920030, 9001, 9107, 9213, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940039, 920032, 9001, 9107, 9214, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940040, 920008, 9001, 9108, 9206, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940041, 920008, 9001, 9108, 9207, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940042, 920008, 9001, 9108, 9208, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940043, 920008, 9001, 9108, 9209, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940044, 920021, 9001, 9108, 9210, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940045, 920027, 9001, 9108, 9211, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940046, 920029, 9001, 9108, 9212, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940047, 920031, 9001, 9108, 9213, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940048, 920033, 9001, 9108, 9214, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940049, 920009, 9001, 9109, 9206, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940050, 920009, 9001, 9109, 9207, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940051, 920009, 9001, 9109, 9208, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940052, 920009, 9001, 9109, 9209, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940053, 920022, 9001, 9109, 9210, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940054, 920024, 9001, 9109, 9211, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940055, 920028, 9001, 9109, 9212, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940056, 920030, 9001, 9109, 9213, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940057, 920032, 9001, 9109, 9214, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940058, 920010, 9001, 9110, 9206, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940059, 920010, 9001, 9110, 9207, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940060, 920010, 9001, 9110, 9208, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940061, 920010, 9001, 9110, 9209, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940062, 920023, 9001, 9110, 9210, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940063, 920025, 9001, 9110, 9211, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940064, 920029, 9001, 9110, 9212, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940065, 920031, 9001, 9110, 9213, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940066, 920033, 9001, 9110, 9214, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940067, 920011, 9001, 9111, 9206, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940068, 920011, 9001, 9111, 9207, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940069, 920011, 9001, 9111, 9208, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940070, 920011, 9001, 9111, 9209, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940071, 920019, 9001, 9111, 9210, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940072, 920026, 9001, 9111, 9211, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940073, 920028, 9001, 9111, 9212, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940074, 920030, 9001, 9111, 9213, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940075, 920032, 9001, 9111, 9214, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940076, 920012, 9001, 9112, 9206, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940077, 920012, 9001, 9112, 9207, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940078, 920012, 9001, 9112, 9208, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940079, 920012, 9001, 9112, 9209, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940080, 920020, 9001, 9112, 9210, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940081, 920027, 9001, 9112, 9211, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940082, 920029, 9001, 9112, 9212, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940083, 920031, 9001, 9112, 9213, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940084, 920033, 9001, 9112, 9214, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940085, 920013, 9001, 9113, 9206, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940086, 920013, 9001, 9113, 9207, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940087, 920013, 9001, 9113, 9208, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940088, 920013, 9001, 9113, 9209, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940089, 920021, 9001, 9113, 9210, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940090, 920024, 9001, 9113, 9211, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940091, 920028, 9001, 9113, 9212, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940092, 920030, 9001, 9113, 9213, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940093, 920032, 9001, 9113, 9214, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940094, 920014, 9001, 9114, 9206, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940095, 920014, 9001, 9114, 9207, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940096, 920014, 9001, 9114, 9208, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940097, 920014, 9001, 9114, 9209, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940098, 920022, 9001, 9114, 9210, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940099, 920025, 9001, 9114, 9211, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940100, 920029, 9001, 9114, 9212, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940101, 920031, 9001, 9114, 9213, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940102, 920033, 9001, 9114, 9214, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940103, 920015, 9001, 9115, 9206, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940104, 920015, 9001, 9115, 9207, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940105, 920015, 9001, 9115, 9208, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940106, 920015, 9001, 9115, 9209, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940107, 920023, 9001, 9115, 9210, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940108, 920026, 9001, 9115, 9211, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940109, 920028, 9001, 9115, 9212, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940110, 920030, 9001, 9115, 9213, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940111, 920032, 9001, 9115, 9214, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940112, 920016, 9001, 9116, 9206, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940113, 920016, 9001, 9116, 9207, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940114, 920016, 9001, 9116, 9208, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940115, 920016, 9001, 9116, 9209, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940116, 920019, 9001, 9116, 9210, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940117, 920027, 9001, 9116, 9211, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940118, 920029, 9001, 9116, 9212, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940119, 920031, 9001, 9116, 9213, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940120, 920033, 9001, 9116, 9214, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940121, 920017, 9001, 9117, 9206, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940122, 920017, 9001, 9117, 9207, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940123, 920017, 9001, 9117, 9208, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940124, 920017, 9001, 9117, 9209, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940125, 920020, 9001, 9117, 9210, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940126, 920024, 9001, 9117, 9211, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940127, 920028, 9001, 9117, 9212, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940128, 920030, 9001, 9117, 9213, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940129, 920032, 9001, 9117, 9214, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940130, 920018, 9001, 9118, 9206, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940131, 920018, 9001, 9118, 9207, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940132, 920018, 9001, 9118, 9208, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940133, 920018, 9001, 9118, 9209, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940134, 920021, 9001, 9118, 9210, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940135, 920025, 9001, 9118, 9211, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940136, 920029, 9001, 9118, 9212, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940137, 920031, 9001, 9118, 9213, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (940138, 920033, 9001, 9118, 9214, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_teaching (id, person_id, center_id, group_id, subject_id, starts_on, ends_on) VALUES (6001, 3001, 101, 1001, 401, '2026-09-01', '2027-07-01');

--
-- Data for Name: academic_tutorship; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950001, 920001, 9001, 9101, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950002, 920002, 9001, 9102, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950003, 920003, 9001, 9103, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950004, 920004, 9001, 9104, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950005, 920005, 9001, 9105, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950006, 920006, 9001, 9106, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950007, 920007, 9001, 9107, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950008, 920008, 9001, 9108, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950009, 920009, 9001, 9109, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950010, 920010, 9001, 9110, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950011, 920011, 9001, 9111, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950012, 920012, 9001, 9112, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950013, 920013, 9001, 9113, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950014, 920014, 9001, 9114, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950015, 920015, 9001, 9115, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950016, 920016, 9001, 9116, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950017, 920017, 9001, 9117, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (950018, 920018, 9001, 9118, '2026-09-01', '2027-06-30');
INSERT INTO public.academic_tutorship (id, person_id, center_id, group_id, starts_on, ends_on) VALUES (7001, 3001, 101, 1001, '2026-09-01', '2027-07-01');

--
-- Data for Name: authorities; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: campus_message; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.campus_message (id, sender_id, recipient_id, command_id, body, sent_at, read_at, announcement, subject) OVERRIDING SYSTEM VALUE VALUES (1, 'u-director', 'u-tutor', '7ad8ba8c-3c93-4249-8ca6-5c174f1de3d7', 'kxncpnc', '2026-12-13 14:22:26.06979+01', NULL, NULL, NULL);

--
-- Data for Name: campus_message_delivery; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: campus_message_direction; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: command_receipts; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.command_receipts (actor_id, action, command_id, body_hash, response) VALUES ('u-head', 'academic-coverage-offer', '3eea7201-b490-4887-bb14-60961fe7c709', 'a7cc4c9c65ed8622e7532f51d95022ae9c03b23238456da1525e9f3a501a34b0', '{}');
INSERT INTO public.command_receipts (actor_id, action, command_id, body_hash, response) VALUES ('u-head', 'academic-coverage-offer', '31801835-dec3-4f65-bf2f-2b885c594fd3', 'cd905546bec1d7a00970d8d04e1f50398b5dee5f03a2b8e195eee886b18def68', '{}');
INSERT INTO public.command_receipts (actor_id, action, command_id, body_hash, response) VALUES ('u-teacher', 'academic-class-start', 'cdb1e012-b2a3-4af2-a78b-0793fdaf638d', '8d562595f41f0f0a2ebf7b9fdc0285f58163e73ba05ab37554095802bb6126fd', '{}');
INSERT INTO public.command_receipts (actor_id, action, command_id, body_hash, response) VALUES ('u-teacher', 'academic-class-start', 'a83ea112-a67e-46bf-a54a-b7cecb9a0fbf', '1e4c1cb115fdbc79932ec08faebe907921a90da60642b7d809ff1c3b088bc7b9', '{}');

--
-- Data for Name: coverage_activity; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: coverage_calendar; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: coverage_condition; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: coverage_primary; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: coverage_day; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: coverage_duty; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: coverage_head; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: coverage_offer; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: day_animation; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: module_state; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.module_state (module, revision, payload) VALUES ('lms', 0, '{"plans": [{"id": "plan-1", "title": "Programación anual de Matemáticas · 3.º", "review": "", "status": "Pendiente de revisión", "teacherId": "u-teacher", "submittedAt": ""}], "courses": [{"id": "course-1", "unit": "Multiplicaciones y divisiones", "group": "3A", "title": "Matemáticas", "students": ["s1", "s2", "s3"], "teacherId": "u-teacher"}, {"id": "course-2", "unit": "Ecosistemas", "group": "3A", "title": "Ciencias Naturales", "students": ["s1", "s2", "s3"], "teacherId": "u-teacher"}], "materials": [{"id": "material-1", "body": "Resuelve 24 × 6, 135 × 4 y explica una estrategia para comprobar el resultado.", "type": "Ficha de texto", "title": "Multiplicaciones: práctica guiada", "adapted": false, "courseId": "course-1"}, {"id": "material-2", "body": "Reparte 24 fichas en 4 grupos iguales. Dibuja los grupos y completa: 24 ÷ 4 = __.", "type": "Ejercicio adaptado", "title": "Divisiones paso a paso", "adapted": true, "courseId": "course-1"}, {"id": "material-3", "body": "Describe un ecosistema e identifica un productor, un consumidor y una relación entre ellos.", "type": "Lectura de texto", "title": "Un ecosistema cercano", "adapted": false, "courseId": "course-2"}], "activities": [{"id": "activity-1", "due": "2026-11-13", "title": "Problemas de multiplicación", "courseId": "course-1", "teacherId": "u-teacher", "instructions": "Resuelve dos problemas y explica cómo comprobaste tus resultados."}], "submissions": [{"id": "submission-1", "mark": "", "text": "He resuelto 24 × 6 separando 20 × 6 y 4 × 6.", "feedback": "", "studentId": "s1", "activityId": "activity-1", "submittedAt": "2026-11-09"}, {"id": "submission-2", "mark": "", "text": "Primero multipliqué las decenas.", "feedback": "", "studentId": "s2", "activityId": "activity-1", "submittedAt": "2026-11-09"}]}');
INSERT INTO public.module_state (module, revision, payload) VALUES ('family', 0, '{"slots": [{"id": "slot-1", "date": "2026-11-10", "time": "16:00"}, {"id": "slot-2", "date": "2026-11-11", "time": "16:30"}, {"id": "slot-3", "date": "2026-11-12", "time": "17:00"}], "grades": [], "threads": [{"id": "thread-s1-family-tutor", "tutorId": "u-tutor", "familyId": "u-family", "studentId": "s1", "tutorName": "Clara Romero", "familyName": "Elena Vega"}], "contacts": {"u-family": {"email": "elena.vega@example.test", "phone": "600 000 001"}}, "messages": [{"at": "2026-11-09 09:15", "id": "msg-demo", "from": "Clara Romero (tutora)", "text": "<script>alert(1)</script>", "senderId": "u-tutor", "threadId": "thread-s1-family-tutor", "studentId": "s1"}], "timetable": [], "daySummary": [], "appointments": [], "responseHours": 48}');
INSERT INTO public.module_state (module, revision, payload) VALUES ('erp', 0, '{"orders": [{"id": "po-demo", "itemId": "item-paper", "quantity": 50, "received": false, "supplierId": "supplier-demo"}], "payroll": [{"name": "Nómina de ejemplo · octubre", "status": "Pendiente (ilustrativo)"}], "payments": [{"name": "Factura de material · F-104", "status": "Pendiente (ilustrativo)"}], "inventory": [{"id": "item-paper", "name": "Papel A4", "unit": "paquetes", "quantity": 240, "reorderAt": 80}, {"id": "item-markers", "name": "Rotuladores", "unit": "cajas", "quantity": 36, "reorderAt": 20}], "suppliers": [{"id": "supplier-demo", "name": "Suministros Nube", "email": "pedidos@example.test"}]}');
INSERT INTO public.module_state (module, revision, payload) VALUES ('workspace', 0, '{"books": [{"id": "book-demo-math", "title": "Números en el barrio", "author": "Equipo de demostración EDUcaT", "edition": "Matemáticas para explorar · edición ficticia 2026", "chapters": [{"id": "math-1", "body": "En el mercado de nuestro barrio hay cuatro cajas con seis manzanas cada una. Podemos contar de seis en seis: 6, 12, 18, 24. La multiplicación 4 × 6 expresa esos cuatro grupos iguales. Dibuja tres estantes con cinco libros cada uno y explica cómo has contado el total.", "title": "Agrupar para multiplicar"}, {"id": "math-2", "body": "Una clase prepara 24 tarjetas y las reparte entre cuatro mesas. Cada mesa recibe seis. Comprobamos el reparto con 4 × 6 = 24. Inventa otro reparto exacto con 30 piezas, dibuja los grupos y escribe la división. Describe qué significa cada número.", "title": "Repartos y comprobaciones"}, {"id": "math-3", "body": "Para calcular 23 × 4 podemos separar 20 × 4 y 3 × 4. Después sumamos 80 y 12. Compara esta estrategia con sumar 23 cuatro veces. Ambas representan la misma cantidad. Elige un cálculo, resuélvelo de dos maneras y cuenta cuál te ayuda más.", "title": "Elegir una estrategia"}], "courseId": "course-1", "description": "Libro ficticio con capítulos originales para probar la consulta docente."}, {"id": "book-demo-science", "title": "El patio es un ecosistema", "author": "Equipo de demostración EDUcaT", "edition": "Cuaderno de ciencias · edición ficticia 2026", "chapters": [{"id": "science-1", "body": "Observa una zona del patio desde una distancia tranquila. Anota luz, suelo, plantas y animales que puedas ver sin tocarlos. Una observación cuenta lo que vemos; una explicación propone por qué ocurre. Separa ambas en dos columnas y comparte una pregunta que te gustaría investigar.", "title": "Observar sin alterar"}, {"id": "science-2", "body": "Una planta aprovecha la luz para crecer. Un pequeño insecto puede alimentarse de sus hojas, y un ave del insecto. Estas relaciones forman parte de una red. Dibuja una red imaginaria con tres seres vivos y flechas que expliquen cómo se relacionan. No todos necesitan estar conectados directamente.", "title": "Relaciones entre seres vivos"}, {"id": "science-3", "body": "Imagina que una zona del patio se queda sin sombra. Compara cómo podría cambiar el suelo y dónde buscarían refugio algunos animales. Propón una mejora pequeña, describe qué observarías antes y después y explica cómo evitar molestar a los seres vivos.", "title": "Cuidar un espacio común"}], "courseId": "course-2", "description": "Libro ficticio con capítulos originales para probar la consulta docente."}], "breaks": [{"id": "break-demo-3a", "day": 1, "demo": true, "kind": "break", "room": "Patio", "time": "10:50–11:20", "group": "3A", "subject": "Recreo · horario ficticio"}], "students": [{"id": "s1", "name": "Lucía Vega", "group": "3A", "level": 3, "stage": "Primaria", "tutorName": "Clara Romero", "academicYear": "2026/2027"}, {"id": "s2", "name": "Daniel Ríos", "group": "3A", "level": 3, "stage": "Primaria", "tutorName": "Clara Romero", "academicYear": "2026/2027"}, {"id": "s3", "name": "Nora Vidal", "group": "3A", "level": 3, "stage": "Primaria", "tutorName": "Clara Romero", "academicYear": "2026/2027"}], "limitations": ["Datos ficticios para revisión local. Los libros contienen texto original, no ediciones comerciales.", "El recreo ilustra el horario; no asigna guardias ni establece una política del centro.", "Los permisos y campos de apoyo educativo/ACNEAE siguen pendientes; no se muestran diagnósticos ni marcadores."], "academicYear": "2026/2027"}');
INSERT INTO public.module_state (module, revision, payload) VALUES ('profile', 0, '{"profiles": {}}');
INSERT INTO public.module_state (module, revision, payload) VALUES ('academic', 4, '{"grades": [{"grade": "8,5", "period": "Evaluación 1", "subject": "Matemáticas", "studentId": "s1"}, {"grade": "7,5", "period": "Evaluación 1", "subject": "Matemáticas", "studentId": "s2"}, {"grade": "9", "period": "Evaluación 1", "subject": "Matemáticas", "studentId": "s3"}], "sessions": [{"id": "session-1", "date": "2026-11-09", "room": "Aula 3A", "time": "09:00–09:50", "group": "3A", "closed": false, "lesson": "", "subject": "Matemáticas", "homework": "", "incident": "", "teacherId": "u-teacher", "attendance": [{"status": "Presente", "studentId": "s1"}, {"status": "Presente", "studentId": "s2"}, {"status": "Presente", "studentId": "s3"}], "classAttendanceState": "PENDING"}, {"id": "session-2", "date": "2026-11-09", "room": "Aula 3A", "time": "10:00–10:50", "group": "3A", "closed": true, "lesson": "Comprensión lectora", "subject": "Lengua", "homework": "Lectura breve", "incident": "", "teacherId": "u-tutor", "attendance": [{"status": "Presente", "studentId": "s1"}, {"status": "Tardanza", "studentId": "s2"}, {"status": "Presente", "studentId": "s3"}]}, {"id": "session-3", "date": "2026-11-09", "room": "Laboratorio", "time": "11:20–12:10", "group": "3A", "closed": false, "lesson": "", "subject": "Ciencias", "homework": "", "incident": "", "teacherId": "u-teacher", "attendance": [{"status": "Presente", "studentId": "s1"}, {"status": "Presente", "studentId": "s2"}, {"status": "Presente", "studentId": "s3"}], "classAttendanceState": "PENDING"}], "dayClosed": false, "timetable": [{"room": "Aula 3A", "time": "09:00–09:50", "group": "3A", "subject": "Matemáticas", "teacherId": "u-teacher"}, {"room": "Aula 3A", "time": "10:00–10:50", "group": "3A", "subject": "Lengua", "teacherId": "u-tutor"}, {"room": "Laboratorio", "time": "11:20–12:10", "group": "3A", "subject": "Ciencias", "teacherId": "u-teacher"}], "coverageOffers": [{"id": "e39657b1-2edb-4960-9dfd-a081de11cc34", "date": "2026-11-09", "time": "09:00–09:50", "group": "3A", "status": "PENDING", "centerId": "demo-campus", "offeredBy": "u-head", "sessionId": "session-1", "recipientId": "u-tutor"}, {"id": "b8e8b2c6-13c3-4217-af58-c05a411559c8", "date": "2026-11-09", "time": "11:20–12:10", "group": "3A", "status": "PENDING", "centerId": "demo-campus", "offeredBy": "u-head", "sessionId": "session-3", "recipientId": "u-tutor"}]}');

--
-- Data for Name: outbox; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.outbox (id, event_id, payload, created_at, delivered_at) VALUES ('e39657b1-2edb-4960-9dfd-a081de11cc34', 'e39657b1-2edb-4960-9dfd-a081de11cc34', '{"body": "Matemáticas · 2026-11-09 · 09:00–09:50 · Aula 3A", "title": "Solicitud de cobertura docente", "eventId": "e39657b1-2edb-4960-9dfd-a081de11cc34", "recipientId": "u-tutor"}', '2026-12-13 04:35:46.624166+01', '2026-12-13 04:35:48.009018+01');
INSERT INTO public.outbox (id, event_id, payload, created_at, delivered_at) VALUES ('b8e8b2c6-13c3-4217-af58-c05a411559c8', 'b8e8b2c6-13c3-4217-af58-c05a411559c8', '{"body": "Ciencias · 2026-11-09 · 11:20–12:10 · Laboratorio", "title": "Solicitud de cobertura docente", "eventId": "b8e8b2c6-13c3-4217-af58-c05a411559c8", "recipientId": "u-tutor"}', '2026-12-13 04:35:49.944202+01', '2026-12-13 04:35:50.054718+01');
INSERT INTO public.outbox (id, event_id, payload, created_at, delivered_at) VALUES ('4e385769-b08a-4f12-9c3e-2e36000867bf', '4e385769-b08a-4f12-9c3e-2e36000867bf', '{"body": "Abre Mensajes para consultarlo.", "title": "Nuevo mensaje", "eventId": "4e385769-b08a-4f12-9c3e-2e36000867bf", "recipientId": "u-tutor"}', '2026-12-13 14:22:26.055581+01', '2026-12-13 14:22:27.843328+01');

--
-- Data for Name: pd_assignment; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.pd_assignment (assignment_id, teacher_id, center_id, stage_id, academic_year, level_id, group_id, subject_id, head_revision) VALUES ('QA-PD-ASSIGNMENT-A', 'u-teacher', 'QA-CENTER', 'PRIMARY', '2026-27', '3', '3A', 'QA-SUBJECT', 0);
INSERT INTO public.pd_assignment (assignment_id, teacher_id, center_id, stage_id, academic_year, level_id, group_id, subject_id, head_revision) VALUES ('QA-PD-OTHER-CENTER', 'u-teacher', 'QA-OTHER', 'PRIMARY', '2026-27', '3', '3A', 'QA-SUBJECT', 0);
INSERT INTO public.pd_assignment (assignment_id, teacher_id, center_id, stage_id, academic_year, level_id, group_id, subject_id, head_revision) VALUES ('QA-PD-OTHER-STAGE', 'u-teacher', 'QA-CENTER', 'SECONDARY', '2026-27', '3', '3A', 'QA-SUBJECT', 0);

--
-- Data for Name: pd_event; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: pd_head_grant; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.pd_head_grant (actor_id, center_id, stage_id, active) VALUES ('u-head', 'QA-CENTER', 'PRIMARY', true);

--
-- Data for Name: pd_receipt; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: pd_snapshot; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: pd_teacher_assignment; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.pd_teacher_assignment (actor_id, assignment_id) VALUES ('u-teacher', 'QA-PD-ASSIGNMENT-A');

--
-- Data for Name: staff_audit; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: staff_departures; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Data for Name: teacher_clock_demo; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.teacher_clock_demo (clock_day, entered_at, exited_at) VALUES ('2026-12-12', '2026-12-12 17:53:02.725426+01', NULL);
INSERT INTO public.teacher_clock_demo (clock_day, entered_at, exited_at) VALUES ('2026-12-13', '2026-12-13 04:54:59.961351+01', NULL);

--
-- Data for Name: teacher_workday; Type: TABLE DATA; Schema: public; Owner: -
--

--
-- Name: campus_message_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.campus_message_id_seq', 1, true);

--
-- Name: staff_audit_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.staff_audit_id_seq', 1, false);

--
-- PostgreSQL database dump complete
--

-- Historial de migraciones aplicadas
INSERT INTO public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) VALUES (1, '1', 'baseline core', 'SQL', 'V1__baseline_core.sql', -313471138, 'demo_campus', '2026-12-12 17:51:14.157995', 488, true);
INSERT INTO public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) VALUES (2, '2', 'academic commands', 'SQL', 'V2__academic_commands.sql', -1181555605, 'demo_campus', '2026-12-12 17:51:14.967459', 1426, true);
INSERT INTO public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) VALUES (3, '3', 'pd v1', 'SQL', 'V3__pd_v1.sql', -138683329, 'demo_campus', '2026-12-12 17:51:17.223943', 306, true);
INSERT INTO public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) VALUES (4, '4', 'teacher clock demo', 'SQL', 'V4__teacher_clock_demo.sql', -1566522057, 'demo_campus', '2026-12-12 17:51:17.665015', 91, true);
INSERT INTO public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) VALUES (5, '5', 'registrar baja de asignatura demo', 'SQL', 'V5__registrar_baja_de_asignatura_demo.sql', 1952831403, 'demo_campus', '2026-12-12 17:51:17.899256', 25, true);
INSERT INTO public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) VALUES (6, '6', 'staff directory', 'SQL', 'V6__staff_directory.sql', -700615855, 'demo_campus', '2026-12-13 01:30:22.441299', 150, true);
INSERT INTO public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) VALUES (7, '7', 'campus messages', 'SQL', 'V7__campus_messages.sql', -1529811967, 'demo_campus', '2026-12-13 01:30:22.657183', 250, true);
INSERT INTO public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) VALUES (8, '8', 'teacher schedule', 'SQL', 'V8__teacher_schedule.sql', 660847858, 'demo_campus', '2026-12-13 02:56:15.807274', 73, true);
INSERT INTO public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) VALUES (9, '9', 'coverage schedule', 'SQL', 'V9__coverage_schedule.sql', 2095315135, 'demo_campus', '2026-12-13 05:30:41.652836', 140, true);
INSERT INTO public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) VALUES (10, '10', 'day animation', 'SQL', 'V10__day_animation.sql', 844440161, 'demo_campus', '2026-12-13 11:10:30.037998', 36, true);
INSERT INTO public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) VALUES (11, '11', 'message scope', 'SQL', 'V11__message_scope.sql', 228809947, 'demo_campus', '2026-12-13 11:10:30.231861', 41, true);
INSERT INTO public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) VALUES (12, '12', 'announcement subject', 'SQL', 'V12__announcement_subject.sql', 469987316, 'demo_campus', '2026-12-13 12:17:29.405474', 18, true);

SET session_replication_role = DEFAULT;
COMMIT;
