-- =====================================================================
-- SLE EDUcaT · Campus · 01 · ESQUEMA DE LA BASE DE DATOS PRINCIPAL
-- PostgreSQL 16. Revisión del producto: 6c66a52235ed (V53).
-- Esquema completo resultante de las migraciones Flyway V1 a V12 del
-- núcleo (backend/src/main/resources/db/migration). La aplicación crea
-- este mismo esquema por sí sola al arrancar sobre una base vacía; este
-- fichero lo ofrece consolidado para consultarlo o cargarlo a mano.
-- Uso:  createdb educat_demo_consulta
--       psql -d educat_demo_consulta -f 01-esquema.sql
-- Licencia: CC BY-SA 4.0 (véase LICENCIA.md en la raíz de la entrega).
-- =====================================================================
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
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;

--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: academic_center; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_center (
    id bigint NOT NULL,
    code character varying(40) NOT NULL
);

--
-- Name: academic_class_record; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_class_record (
    occurrence_id uuid NOT NULL,
    account_id character varying(100) NOT NULL,
    person_id bigint NOT NULL,
    center_id bigint NOT NULL,
    group_id bigint NOT NULL,
    subject_id bigint NOT NULL,
    class_day date NOT NULL,
    starts_at time without time zone NOT NULL,
    ends_at time without time zone NOT NULL,
    payload jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT academic_class_record_payload_check CHECK ((jsonb_typeof(payload) = 'object'::text))
);

--
-- Name: academic_command_receipt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_command_receipt (
    actor character varying(100) NOT NULL,
    identity_source character varying(10) NOT NULL,
    request_key character varying(100) NOT NULL,
    fingerprint character(64) NOT NULL,
    resource character varying(20) NOT NULL,
    operation character varying(6) NOT NULL,
    center_id bigint,
    target_key text NOT NULL,
    recorded_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT academic_command_receipt_identity_source_check CHECK (((identity_source)::text = ANY ((ARRAY['DEMO'::character varying, 'NOMINAL'::character varying])::text[]))),
    CONSTRAINT academic_command_receipt_operation_check CHECK (((operation)::text = ANY ((ARRAY['CREATE'::character varying, 'UPDATE'::character varying, 'DELETE'::character varying])::text[])))
);

--
-- Name: academic_demo_grant; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_demo_grant (
    actor character varying(100) NOT NULL,
    kind character varying(12) NOT NULL,
    scope_id bigint NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    CONSTRAINT academic_demo_grant_check CHECK ((starts_on < ends_on)),
    CONSTRAINT academic_demo_grant_check1 CHECK (((((kind)::text = 'CURRICULUM'::text) AND (scope_id = 0)) OR (((kind)::text = ANY ((ARRAY['CENTER'::character varying, 'REGISTRY'::character varying])::text[])) AND (scope_id > 0))))
);

--
-- Name: academic_educator; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_educator (
    person_id bigint NOT NULL
);

--
-- Name: academic_educator_center; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_educator_center (
    person_id bigint NOT NULL,
    center_id bigint NOT NULL
);

--
-- Name: academic_enrollment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_enrollment (
    id bigint NOT NULL,
    center_id bigint NOT NULL,
    group_id bigint NOT NULL,
    student_id bigint NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    CONSTRAINT academic_enrollment_check CHECK ((starts_on < ends_on))
);

--
-- Name: academic_grade; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_grade (
    stage_code character varying(20) NOT NULL,
    grade_no integer NOT NULL,
    CONSTRAINT academic_grade_grade_no_check CHECK ((grade_no > 0))
);

--
-- Name: academic_group; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_group (
    id bigint NOT NULL,
    center_id bigint NOT NULL,
    year_code character varying(9) NOT NULL,
    stage_code character varying(20) NOT NULL,
    grade_no integer NOT NULL,
    code character varying(40) NOT NULL
);

--
-- Name: academic_group_subject; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_group_subject (
    center_id bigint NOT NULL,
    group_id bigint NOT NULL,
    subject_id bigint NOT NULL
);

--
-- Name: academic_occurrence; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_occurrence (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    center_id bigint NOT NULL,
    group_id bigint NOT NULL,
    subject_id bigint NOT NULL,
    teacher_id bigint NOT NULL,
    substitute_id bigint,
    effective_id bigint GENERATED ALWAYS AS (COALESCE(substitute_id, teacher_id)) STORED,
    class_day date NOT NULL,
    starts_at time without time zone NOT NULL,
    ends_at time without time zone NOT NULL,
    room character varying(100) NOT NULL,
    CONSTRAINT academic_occurrence_check CHECK ((substitute_id <> teacher_id)),
    CONSTRAINT academic_occurrence_check1 CHECK (((starts_at < ends_at) AND (ends_at < '24:00:00'::time without time zone) AND (EXTRACT(second FROM starts_at) = (0)::numeric) AND (EXTRACT(second FROM ends_at) = (0)::numeric))),
    CONSTRAINT academic_occurrence_room_check CHECK ((btrim((room)::text) <> ''::text))
);

--
-- Name: academic_teaching; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_teaching (
    id bigint NOT NULL,
    person_id bigint NOT NULL,
    center_id bigint NOT NULL,
    group_id bigint NOT NULL,
    subject_id bigint NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    CONSTRAINT academic_teaching_check CHECK ((starts_on < ends_on))
);

--
-- Name: academic_tutorship; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_tutorship (
    id bigint NOT NULL,
    person_id bigint NOT NULL,
    center_id bigint NOT NULL,
    group_id bigint NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    CONSTRAINT academic_tutorship_check CHECK ((starts_on < ends_on))
);

--
-- Name: academic_scheduled_lesson; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.academic_scheduled_lesson AS
 SELECT id,
    center_id,
    group_id,
    subject_id,
    teacher_id,
    substitute_id,
    effective_id,
    class_day,
    starts_at,
    ends_at,
    room
   FROM public.academic_occurrence o
  WHERE ((EXISTS ( SELECT 1
           FROM public.academic_teaching t
          WHERE ((t.person_id = o.teacher_id) AND (t.center_id = o.center_id) AND (t.group_id = o.group_id) AND (t.subject_id = o.subject_id) AND (t.starts_on <= o.class_day) AND (t.ends_on > o.class_day)))) OR (EXISTS ( SELECT 1
           FROM public.academic_tutorship t
          WHERE ((t.person_id = o.teacher_id) AND (t.center_id = o.center_id) AND (t.group_id = o.group_id) AND (t.starts_on <= o.class_day) AND (t.ends_on > o.class_day)))));

--
-- Name: academic_stage; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_stage (
    code character varying(20) NOT NULL
);

--
-- Name: academic_student; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_student (
    id bigint NOT NULL,
    center_id bigint NOT NULL
);

--
-- Name: academic_student_label; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_student_label (
    student_id bigint NOT NULL,
    display_name character varying(120) NOT NULL,
    CONSTRAINT academic_student_label_display_name_check CHECK ((btrim((display_name)::text) <> ''::text))
);

--
-- Name: academic_subject; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_subject (
    id bigint NOT NULL,
    center_id bigint NOT NULL,
    code character varying(40) NOT NULL
);

--
-- Name: academic_teacher_account; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_teacher_account (
    account_id character varying(100) NOT NULL,
    person_id bigint NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    CONSTRAINT academic_teacher_account_check CHECK ((starts_on < ends_on))
);

--
-- Name: academic_year; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.academic_year (
    center_id bigint NOT NULL,
    year_code character varying(9) NOT NULL
);

--
-- Name: accounts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.accounts (
    id character varying(100) NOT NULL,
    name character varying(120) NOT NULL,
    role character varying(30) NOT NULL,
    label character varying(80) NOT NULL,
    student_id character varying(100),
    group_id character varying(30)
);

--
-- Name: authorities; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.authorities (
    username character varying(100) NOT NULL,
    authority character varying(50) NOT NULL
);

--
-- Name: campus_message; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campus_message (
    id bigint NOT NULL,
    sender_id character varying(100) NOT NULL,
    recipient_id character varying(100),
    command_id uuid NOT NULL,
    body text NOT NULL,
    sent_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    read_at timestamp with time zone,
    announcement character varying(180),
    subject character varying(80),
    CONSTRAINT campus_message_body_check CHECK (((char_length(body) >= 1) AND (char_length(body) <= 2000))),
    CONSTRAINT campus_message_check CHECK (((sender_id)::text <> (recipient_id)::text)),
    CONSTRAINT message_destination CHECK (((recipient_id IS NULL) = (announcement IS NOT NULL))),
    CONSTRAINT message_subject_for_announcements CHECK (((subject IS NULL) OR ((announcement IS NOT NULL) AND (btrim((subject)::text) <> ''::text))))
);

--
-- Name: campus_message_delivery; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campus_message_delivery (
    message_id bigint NOT NULL,
    recipient_id character varying(100) NOT NULL,
    read_at timestamp with time zone
);

--
-- Name: campus_message_direction; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campus_message_direction (
    account_id character varying(100) NOT NULL,
    center_id bigint NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    CONSTRAINT campus_message_direction_check CHECK ((starts_on < ends_on))
);

--
-- Name: campus_message_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.campus_message ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.campus_message_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: coverage_head; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coverage_head (
    account_id character varying(100) NOT NULL,
    center_id bigint NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    CONSTRAINT coverage_head_check CHECK ((starts_on < ends_on))
);

--
-- Name: coverage_primary; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coverage_primary (
    center_id bigint NOT NULL,
    stage_code character varying(20) NOT NULL
);

--
-- Name: campus_message_scope; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.campus_message_scope AS
 WITH local_day AS (
         SELECT ((statement_timestamp() AT TIME ZONE 'Europe/Madrid'::text))::date AS today
        ), assignments AS (
         SELECT t.person_id,
            t.center_id,
            t.group_id,
            'teacher'::text AS role
           FROM public.academic_teaching t,
            local_day d
          WHERE ((t.starts_on <= d.today) AND (d.today < t.ends_on))
        UNION
         SELECT t.person_id,
            t.center_id,
            t.group_id,
            'tutor'::text
           FROM public.academic_tutorship t,
            local_day d
          WHERE ((t.starts_on <= d.today) AND (d.today < t.ends_on))
        )
 SELECT a.account_id,
    t.role,
    g.center_id,
    g.stage_code,
    g.id AS group_id
   FROM (((assignments t
     JOIN public.academic_teacher_account a ON ((a.person_id = t.person_id)))
     JOIN public.academic_group g ON (((g.id = t.group_id) AND (g.center_id = t.center_id))))
     CROSS JOIN local_day d)
  WHERE ((a.starts_on <= d.today) AND (d.today < a.ends_on))
UNION ALL
 SELECT h.account_id,
    'head'::text AS role,
    h.center_id,
    p.stage_code,
    NULL::bigint AS group_id
   FROM ((public.coverage_head h
     JOIN public.coverage_primary p ON ((p.center_id = h.center_id)))
     CROSS JOIN local_day d)
  WHERE ((h.starts_on <= d.today) AND (d.today < h.ends_on))
UNION ALL
 SELECT a.account_id,
    'director'::text AS role,
    a.center_id,
    NULL::character varying AS stage_code,
    NULL::bigint AS group_id
   FROM public.campus_message_direction a,
    local_day d
  WHERE ((a.starts_on <= d.today) AND (d.today < a.ends_on));

--
-- Name: command_receipts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.command_receipts (
    actor_id character varying(100) NOT NULL,
    action character varying(100) NOT NULL,
    command_id uuid NOT NULL,
    body_hash character varying(64) NOT NULL,
    response jsonb NOT NULL
);

--
-- Name: staff_departures; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.staff_departures (
    account_id character varying(100) NOT NULL,
    departed_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    departed_by character varying(100) NOT NULL
);

--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    username character varying(100) NOT NULL,
    password character varying(100) NOT NULL,
    enabled boolean NOT NULL
);

--
-- Name: coverage_active_account; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.coverage_active_account AS
 SELECT a.id,
    a.name,
    a.role
   FROM ((public.accounts a
     JOIN public.users u ON ((((u.username)::text = (a.id)::text) AND u.enabled)))
     JOIN public.authorities r ON ((((r.username)::text = (a.id)::text) AND ((r.authority)::text = ('ROLE_'::text || upper((a.role)::text))))))
  WHERE (((a.role)::text = ANY ((ARRAY['head'::character varying, 'teacher'::character varying, 'tutor'::character varying])::text[])) AND (NOT (EXISTS ( SELECT 1
           FROM public.staff_departures d
          WHERE ((d.account_id)::text = (a.id)::text)))));

--
-- Name: coverage_activity; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coverage_activity (
    occurrence_id uuid NOT NULL,
    block_id uuid,
    kind character varying(12) DEFAULT 'LESSON'::character varying NOT NULL,
    CONSTRAINT coverage_activity_kind_check CHECK (((kind)::text = ANY ((ARRAY['LESSON'::character varying, 'SUPPORT'::character varying, 'COMPANION'::character varying, 'REVIEW'::character varying, 'TRIP'::character varying])::text[])))
);

--
-- Name: coverage_calendar; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coverage_calendar (
    occurrence_id uuid NOT NULL,
    priority character varying(20) DEFAULT 'GREEN,BLACK,PT'::character varying NOT NULL,
    consult boolean DEFAULT false NOT NULL,
    CONSTRAINT coverage_calendar_priority_check CHECK (((priority)::text = ANY ((ARRAY['GREEN,BLACK,PT'::character varying, 'GREEN,PT,BLACK'::character varying, 'BLACK,GREEN,PT'::character varying, 'BLACK,PT,GREEN'::character varying, 'PT,GREEN,BLACK'::character varying, 'PT,BLACK,GREEN'::character varying])::text[])))
);

--
-- Name: coverage_day; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coverage_day (
    center_id bigint NOT NULL,
    class_day date NOT NULL,
    teaching boolean NOT NULL
);

--
-- Name: coverage_duty; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coverage_duty (
    center_id bigint NOT NULL,
    class_day date NOT NULL,
    person_id bigint NOT NULL,
    starts_at time without time zone NOT NULL,
    ends_at time without time zone NOT NULL,
    kind character varying(12) NOT NULL,
    CONSTRAINT coverage_duty_check CHECK (((starts_at < ends_at) AND (ends_at < '24:00:00'::time without time zone) AND (EXTRACT(second FROM starts_at) = (0)::numeric) AND (EXTRACT(second FROM ends_at) = (0)::numeric))),
    CONSTRAINT coverage_duty_kind_check CHECK (((kind)::text = ANY ((ARRAY['GREEN'::character varying, 'BLACK'::character varying, 'PT'::character varying, 'PROTECTED'::character varying, 'ABSENT'::character varying])::text[])))
);

--
-- Name: coverage_offer; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coverage_offer (
    id uuid NOT NULL,
    occurrence_id uuid NOT NULL,
    center_id bigint NOT NULL,
    issuer character varying(100) NOT NULL,
    recipient character varying(100) NOT NULL,
    person_id bigint NOT NULL,
    original_id bigint NOT NULL,
    group_id bigint NOT NULL,
    subject_id bigint NOT NULL,
    class_day date NOT NULL,
    starts_at time without time zone NOT NULL,
    ends_at time without time zone NOT NULL,
    offered_at timestamp with time zone NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    advanced boolean DEFAULT false NOT NULL,
    status character varying(12) NOT NULL,
    responded_at timestamp with time zone,
    CONSTRAINT coverage_offer_check CHECK (((offered_at < expires_at) AND (starts_at < ends_at) AND (person_id <> original_id))),
    CONSTRAINT coverage_offer_check1 CHECK ((((status)::text = 'PENDING'::text) = (responded_at IS NULL))),
    CONSTRAINT coverage_offer_status_check CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'ACCEPTED'::character varying, 'REJECTED'::character varying, 'EXPIRED'::character varying])::text[])))
);

--
-- Name: coverage_load; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.coverage_load AS
 SELECT academic_occurrence.id AS occurrence_id,
    academic_occurrence.center_id,
    academic_occurrence.substitute_id AS person_id,
    academic_occurrence.class_day,
    academic_occurrence.starts_at,
    academic_occurrence.ends_at,
    ((EXTRACT(epoch FROM (academic_occurrence.ends_at - academic_occurrence.starts_at)) / (60)::numeric))::integer AS minutes,
    true AS confirmed
   FROM public.academic_occurrence
  WHERE (academic_occurrence.substitute_id IS NOT NULL)
UNION ALL
 SELECT coverage_offer.occurrence_id,
    coverage_offer.center_id,
    coverage_offer.person_id,
    coverage_offer.class_day,
    coverage_offer.starts_at,
    coverage_offer.ends_at,
    ((EXTRACT(epoch FROM (coverage_offer.ends_at - coverage_offer.starts_at)) / (60)::numeric))::integer AS minutes,
    false AS confirmed
   FROM public.coverage_offer
  WHERE ((coverage_offer.status)::text = 'PENDING'::text);

--
-- Name: coverage_slot; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.coverage_slot AS
 SELECT o.id,
    o.center_id,
    o.group_id,
    o.subject_id,
    o.teacher_id,
    o.substitute_id,
    o.effective_id,
    o.class_day,
    o.starts_at,
    o.ends_at,
    o.room,
    g.code AS group_code,
    s.code AS subject,
    COALESCE(c.priority, 'GREEN,BLACK,PT'::character varying) AS priority,
    COALESCE(c.consult, false) AS consult,
    (d.teaching AND ((c.occurrence_id IS NOT NULL) OR absent.found)) AS teaching,
    COALESCE(detail.kind, 'LESSON'::character varying) AS activity,
    (EXISTS ( SELECT 1
           FROM public.academic_class_record r
          WHERE (r.occurrence_id = o.id))) AS started
   FROM (((((((public.academic_scheduled_lesson o
     LEFT JOIN public.coverage_calendar c ON ((o.id = c.occurrence_id)))
     LEFT JOIN public.coverage_activity detail ON ((detail.occurrence_id = o.id)))
     JOIN public.coverage_primary p ON ((p.center_id = o.center_id)))
     JOIN public.academic_group g ON (((g.id = o.group_id) AND (g.center_id = p.center_id) AND ((g.stage_code)::text = (p.stage_code)::text))))
     JOIN public.academic_subject s ON (((s.id = o.subject_id) AND (s.center_id = o.center_id))))
     JOIN public.coverage_day d ON (((d.center_id = o.center_id) AND (d.class_day = o.class_day))))
     CROSS JOIN LATERAL ( SELECT (EXISTS ( SELECT 1
                   FROM public.coverage_duty b
                  WHERE ((b.center_id = o.center_id) AND (b.person_id = o.teacher_id) AND ((b.kind)::text = 'ABSENT'::text) AND (b.class_day = o.class_day) AND (((b.starts_at < o.ends_at) AND (o.starts_at < b.ends_at)) OR ((detail.block_id IS NOT NULL) AND (EXISTS ( SELECT 1
                           FROM (public.coverage_activity part
                             JOIN public.academic_scheduled_lesson span ON ((span.id = part.occurrence_id)))
                          WHERE ((part.block_id = detail.block_id) AND (span.class_day = o.class_day) AND (span.teacher_id = o.teacher_id) AND (span.center_id = o.center_id) AND (span.group_id = o.group_id) AND (span.subject_id = o.subject_id) AND (b.starts_at < span.ends_at) AND (span.starts_at < b.ends_at))))))))) AS found) absent)
  WHERE ((c.occurrence_id IS NOT NULL) OR absent.found OR (EXISTS ( SELECT 1
           FROM public.coverage_offer f
          WHERE (f.occurrence_id = o.id))));

--
-- Name: coverage_candidate; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.coverage_candidate AS
 SELECT o.id AS occurrence_id,
    d.person_id,
    a.id AS account_id,
    a.name,
    d.kind,
    COALESCE(sum(l.minutes) FILTER (WHERE (l.class_day = o.class_day)), (0)::bigint) AS day_minutes,
    COALESCE(sum(l.minutes) FILTER (WHERE ((l.class_day >= (o.class_day - ((EXTRACT(isodow FROM o.class_day))::integer - 1))) AND (l.class_day <= (o.class_day + (7 - (EXTRACT(isodow FROM o.class_day))::integer))))), (0)::bigint) AS week_minutes,
    max((l.class_day + l.starts_at)) FILTER (WHERE (l.confirmed AND ((l.class_day + l.starts_at) < (o.class_day + o.starts_at)))) AS last_turn
   FROM ((((public.coverage_slot o
     CROSS JOIN LATERAL ( SELECT DISTINCT duty.person_id,
            duty.kind
           FROM public.coverage_duty duty
          WHERE ((duty.center_id = o.center_id) AND (duty.class_day = o.class_day) AND (duty.starts_at <= o.starts_at) AND (duty.ends_at >= o.ends_at) AND ((duty.kind)::text = ANY ((ARRAY['GREEN'::character varying, 'BLACK'::character varying, 'PT'::character varying])::text[])))) d)
     JOIN public.academic_teacher_account t ON (((t.person_id = d.person_id) AND (t.starts_on <= o.class_day) AND (t.ends_on > o.class_day))))
     JOIN public.coverage_active_account a ON ((((a.id)::text = (t.account_id)::text) AND ((a.role)::text = ANY ((ARRAY['teacher'::character varying, 'tutor'::character varying])::text[])))))
     LEFT JOIN public.coverage_load l ON (((l.center_id = o.center_id) AND (l.person_id = d.person_id) AND (l.occurrence_id <> o.id))))
  WHERE (o.teaching AND ((o.activity)::text = 'LESSON'::text) AND (NOT o.started) AND (o.substitute_id IS NULL) AND (d.person_id <> o.teacher_id) AND (NOT (EXISTS ( SELECT 1
           FROM public.coverage_duty b
          WHERE ((b.person_id = d.person_id) AND (b.class_day = o.class_day) AND ((b.kind)::text = ANY ((ARRAY['ABSENT'::character varying, 'PROTECTED'::character varying])::text[])) AND (b.starts_at < o.ends_at) AND (o.starts_at < b.ends_at))))) AND (NOT (EXISTS ( SELECT 1
           FROM public.academic_occurrence b
          WHERE ((b.class_day = o.class_day) AND ((b.effective_id = d.person_id) OR ((b.group_id = o.group_id) AND (b.id <> o.id))) AND (b.starts_at < o.ends_at) AND (o.starts_at < b.ends_at))))) AND (NOT (EXISTS ( SELECT 1
           FROM public.coverage_offer b
          WHERE ((b.person_id = d.person_id) AND (((b.occurrence_id = o.id) AND ((b.status)::text = ANY ((ARRAY['REJECTED'::character varying, 'EXPIRED'::character varying])::text[]))) OR ((b.occurrence_id <> o.id) AND ((b.status)::text = 'PENDING'::text) AND (b.class_day = o.class_day) AND (b.starts_at < o.ends_at) AND (o.starts_at < b.ends_at))))))))
  GROUP BY o.id, o.class_day, o.starts_at, d.person_id, a.id, a.name, d.kind;

--
-- Name: coverage_condition; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coverage_condition (
    occurrence_id uuid NOT NULL,
    person_id bigint NOT NULL,
    step smallint DEFAULT 0 NOT NULL,
    requirement character varying(16) DEFAULT 'NONE'::character varying NOT NULL,
    consult_tie boolean DEFAULT false NOT NULL,
    answer boolean,
    answered_by character varying(100),
    answer_key character varying(64),
    CONSTRAINT coverage_condition_check CHECK ((((answer IS NULL) AND (answered_by IS NULL) AND (answer_key IS NULL)) OR ((answer IS NOT NULL) AND (answered_by IS NOT NULL) AND (answer_key IS NOT NULL)))),
    CONSTRAINT coverage_condition_requirement_check CHECK (((requirement)::text = ANY ((ARRAY['NONE'::character varying, 'FAMILY'::character varying, 'PRESENCE'::character varying, 'AUTHORIZATION'::character varying])::text[]))),
    CONSTRAINT coverage_condition_step_check CHECK ((step >= 0))
);

--
-- Name: day_animation; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.day_animation (
    account_id character varying(100) NOT NULL,
    enabled boolean NOT NULL
);

--
-- Name: flyway_schema_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.flyway_schema_history (
    installed_rank integer NOT NULL,
    version character varying(50),
    description character varying(200) NOT NULL,
    type character varying(20) NOT NULL,
    script character varying(1000) NOT NULL,
    checksum integer,
    installed_by character varying(100) NOT NULL,
    installed_on timestamp without time zone DEFAULT now() NOT NULL,
    execution_time integer NOT NULL,
    success boolean NOT NULL
);

--
-- Name: module_state; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.module_state (
    module character varying(40) NOT NULL,
    revision bigint NOT NULL,
    payload jsonb NOT NULL
);

--
-- Name: outbox; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.outbox (
    id uuid NOT NULL,
    event_id uuid NOT NULL,
    payload jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    delivered_at timestamp with time zone
);

--
-- Name: pd_assignment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pd_assignment (
    assignment_id character varying(120) NOT NULL,
    teacher_id character varying(120) NOT NULL,
    center_id character varying(120) NOT NULL,
    stage_id character varying(120) NOT NULL,
    academic_year character varying(20) NOT NULL,
    level_id character varying(80) NOT NULL,
    group_id character varying(80) NOT NULL,
    subject_id character varying(120) NOT NULL,
    head_revision integer DEFAULT 0 NOT NULL
);

--
-- Name: pd_event; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pd_event (
    assignment_id character varying(120) NOT NULL,
    sequence bigint NOT NULL,
    revision integer NOT NULL,
    action character varying(30) NOT NULL,
    actor_id character varying(120) NOT NULL,
    occurred_at timestamp with time zone NOT NULL
);

--
-- Name: pd_head_grant; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pd_head_grant (
    actor_id character varying(120) NOT NULL,
    center_id character varying(120) NOT NULL,
    stage_id character varying(120) NOT NULL,
    active boolean NOT NULL
);

--
-- Name: pd_receipt; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pd_receipt (
    actor_id character varying(120) NOT NULL,
    assignment_id character varying(120) NOT NULL,
    operation_id character varying(120) NOT NULL,
    fingerprint character varying(64) NOT NULL,
    response_json text NOT NULL
);

--
-- Name: pd_snapshot; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pd_snapshot (
    assignment_id character varying(120) NOT NULL,
    revision integer NOT NULL,
    state character varying(20) NOT NULL,
    draft_text character varying(4000) NOT NULL,
    conformed boolean DEFAULT false NOT NULL
);

--
-- Name: pd_teacher_assignment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pd_teacher_assignment (
    actor_id character varying(120) NOT NULL,
    assignment_id character varying(120) NOT NULL
);

--
-- Name: spring_session; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.spring_session (
    primary_id character(36) NOT NULL,
    session_id character(36) NOT NULL,
    creation_time bigint NOT NULL,
    last_access_time bigint NOT NULL,
    max_inactive_interval integer NOT NULL,
    expiry_time bigint NOT NULL,
    principal_name character varying(100)
);

--
-- Name: spring_session_attributes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.spring_session_attributes (
    session_primary_id character(36) NOT NULL,
    attribute_name character varying(200) NOT NULL,
    attribute_bytes bytea NOT NULL
);

--
-- Name: staff_audit; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.staff_audit (
    id bigint NOT NULL,
    account_id character varying(100) NOT NULL,
    actor_id character varying(100) NOT NULL,
    action character varying(10) NOT NULL,
    occurred_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT staff_audit_action_check CHECK (((action)::text = ANY ((ARRAY['create'::character varying, 'update'::character varying, 'depart'::character varying])::text[])))
);

--
-- Name: staff_audit_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.staff_audit ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.staff_audit_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: teacher_clock_demo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.teacher_clock_demo (
    clock_day date NOT NULL,
    entered_at timestamp with time zone NOT NULL,
    exited_at timestamp with time zone,
    CONSTRAINT teacher_clock_demo_check CHECK ((((entered_at AT TIME ZONE 'UTC'::text))::date = clock_day)),
    CONSTRAINT teacher_clock_demo_check1 CHECK (((exited_at IS NULL) OR ((exited_at >= entered_at) AND (((exited_at AT TIME ZONE 'UTC'::text))::date = clock_day))))
);

--
-- Name: teacher_workday; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.teacher_workday (
    account_id character varying(100) NOT NULL,
    work_day date NOT NULL,
    entered_at timestamp with time zone NOT NULL,
    exited_at timestamp with time zone,
    CONSTRAINT teacher_workday_check CHECK ((exited_at >= entered_at))
);

--
-- Name: academic_center academic_center_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_center
    ADD CONSTRAINT academic_center_code_key UNIQUE (code);

--
-- Name: academic_center academic_center_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_center
    ADD CONSTRAINT academic_center_pkey PRIMARY KEY (id);

--
-- Name: academic_class_record academic_class_record_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_class_record
    ADD CONSTRAINT academic_class_record_pkey PRIMARY KEY (occurrence_id);

--
-- Name: academic_command_receipt academic_command_receipt_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_command_receipt
    ADD CONSTRAINT academic_command_receipt_pkey PRIMARY KEY (actor, identity_source, request_key);

--
-- Name: academic_demo_grant academic_demo_grant_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_demo_grant
    ADD CONSTRAINT academic_demo_grant_pkey PRIMARY KEY (actor, kind, scope_id, starts_on);

--
-- Name: academic_educator_center academic_educator_center_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_educator_center
    ADD CONSTRAINT academic_educator_center_pkey PRIMARY KEY (person_id, center_id);

--
-- Name: academic_educator academic_educator_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_educator
    ADD CONSTRAINT academic_educator_pkey PRIMARY KEY (person_id);

--
-- Name: academic_enrollment academic_enrollment_center_id_group_id_student_id_starts_on_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_enrollment
    ADD CONSTRAINT academic_enrollment_center_id_group_id_student_id_starts_on_key UNIQUE (center_id, group_id, student_id, starts_on);

--
-- Name: academic_enrollment academic_enrollment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_enrollment
    ADD CONSTRAINT academic_enrollment_pkey PRIMARY KEY (id);

--
-- Name: academic_grade academic_grade_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_grade
    ADD CONSTRAINT academic_grade_pkey PRIMARY KEY (stage_code, grade_no);

--
-- Name: academic_group academic_group_center_id_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_group
    ADD CONSTRAINT academic_group_center_id_id_key UNIQUE (center_id, id);

--
-- Name: academic_group academic_group_center_id_year_code_stage_code_grade_no_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_group
    ADD CONSTRAINT academic_group_center_id_year_code_stage_code_grade_no_code_key UNIQUE (center_id, year_code, stage_code, grade_no, code);

--
-- Name: academic_group academic_group_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_group
    ADD CONSTRAINT academic_group_pkey PRIMARY KEY (id);

--
-- Name: academic_group_subject academic_group_subject_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_group_subject
    ADD CONSTRAINT academic_group_subject_pkey PRIMARY KEY (center_id, group_id, subject_id);

--
-- Name: academic_occurrence academic_occurrence_effective_id_class_day_starts_at_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_occurrence
    ADD CONSTRAINT academic_occurrence_effective_id_class_day_starts_at_key UNIQUE (effective_id, class_day, starts_at);

--
-- Name: academic_occurrence academic_occurrence_group_id_class_day_starts_at_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_occurrence
    ADD CONSTRAINT academic_occurrence_group_id_class_day_starts_at_key UNIQUE (group_id, class_day, starts_at);

--
-- Name: academic_occurrence academic_occurrence_id_effective_id_center_id_group_id_subj_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_occurrence
    ADD CONSTRAINT academic_occurrence_id_effective_id_center_id_group_id_subj_key UNIQUE (id, effective_id, center_id, group_id, subject_id, class_day, starts_at, ends_at);

--
-- Name: academic_occurrence academic_occurrence_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_occurrence
    ADD CONSTRAINT academic_occurrence_pkey PRIMARY KEY (id);

--
-- Name: academic_stage academic_stage_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_stage
    ADD CONSTRAINT academic_stage_pkey PRIMARY KEY (code);

--
-- Name: academic_student academic_student_center_id_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_student
    ADD CONSTRAINT academic_student_center_id_id_key UNIQUE (center_id, id);

--
-- Name: academic_student_label academic_student_label_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_student_label
    ADD CONSTRAINT academic_student_label_pkey PRIMARY KEY (student_id);

--
-- Name: academic_student academic_student_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_student
    ADD CONSTRAINT academic_student_pkey PRIMARY KEY (id);

--
-- Name: academic_subject academic_subject_center_id_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_subject
    ADD CONSTRAINT academic_subject_center_id_code_key UNIQUE (center_id, code);

--
-- Name: academic_subject academic_subject_center_id_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_subject
    ADD CONSTRAINT academic_subject_center_id_id_key UNIQUE (center_id, id);

--
-- Name: academic_subject academic_subject_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_subject
    ADD CONSTRAINT academic_subject_pkey PRIMARY KEY (id);

--
-- Name: academic_teacher_account academic_teacher_account_account_id_person_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_teacher_account
    ADD CONSTRAINT academic_teacher_account_account_id_person_id_key UNIQUE (account_id, person_id);

--
-- Name: academic_teacher_account academic_teacher_account_person_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_teacher_account
    ADD CONSTRAINT academic_teacher_account_person_id_key UNIQUE (person_id);

--
-- Name: academic_teacher_account academic_teacher_account_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_teacher_account
    ADD CONSTRAINT academic_teacher_account_pkey PRIMARY KEY (account_id);

--
-- Name: academic_teaching academic_teaching_person_id_center_id_group_id_subject_id_s_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_teaching
    ADD CONSTRAINT academic_teaching_person_id_center_id_group_id_subject_id_s_key UNIQUE (person_id, center_id, group_id, subject_id, starts_on);

--
-- Name: academic_teaching academic_teaching_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_teaching
    ADD CONSTRAINT academic_teaching_pkey PRIMARY KEY (id);

--
-- Name: academic_tutorship academic_tutorship_person_id_center_id_group_id_starts_on_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_tutorship
    ADD CONSTRAINT academic_tutorship_person_id_center_id_group_id_starts_on_key UNIQUE (person_id, center_id, group_id, starts_on);

--
-- Name: academic_tutorship academic_tutorship_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_tutorship
    ADD CONSTRAINT academic_tutorship_pkey PRIMARY KEY (id);

--
-- Name: academic_year academic_year_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_year
    ADD CONSTRAINT academic_year_pkey PRIMARY KEY (center_id, year_code);

--
-- Name: accounts accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);

--
-- Name: authorities authorities_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.authorities
    ADD CONSTRAINT authorities_unique UNIQUE (username, authority);

--
-- Name: campus_message_delivery campus_message_delivery_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campus_message_delivery
    ADD CONSTRAINT campus_message_delivery_pkey PRIMARY KEY (message_id, recipient_id);

--
-- Name: campus_message_direction campus_message_direction_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campus_message_direction
    ADD CONSTRAINT campus_message_direction_pkey PRIMARY KEY (account_id, center_id, starts_on);

--
-- Name: campus_message campus_message_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campus_message
    ADD CONSTRAINT campus_message_pkey PRIMARY KEY (id);

--
-- Name: campus_message campus_message_sender_id_command_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campus_message
    ADD CONSTRAINT campus_message_sender_id_command_id_key UNIQUE (sender_id, command_id);

--
-- Name: command_receipts command_receipts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.command_receipts
    ADD CONSTRAINT command_receipts_pkey PRIMARY KEY (actor_id, action, command_id);

--
-- Name: coverage_activity coverage_activity_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_activity
    ADD CONSTRAINT coverage_activity_pkey PRIMARY KEY (occurrence_id);

--
-- Name: coverage_calendar coverage_calendar_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_calendar
    ADD CONSTRAINT coverage_calendar_pkey PRIMARY KEY (occurrence_id);

--
-- Name: coverage_condition coverage_condition_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_condition
    ADD CONSTRAINT coverage_condition_pkey PRIMARY KEY (occurrence_id, person_id);

--
-- Name: coverage_day coverage_day_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_day
    ADD CONSTRAINT coverage_day_pkey PRIMARY KEY (center_id, class_day);

--
-- Name: coverage_duty coverage_duty_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_duty
    ADD CONSTRAINT coverage_duty_pkey PRIMARY KEY (center_id, class_day, person_id, starts_at, kind);

--
-- Name: coverage_head coverage_head_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_head
    ADD CONSTRAINT coverage_head_pkey PRIMARY KEY (account_id);

--
-- Name: coverage_offer coverage_offer_occurrence_id_person_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_offer
    ADD CONSTRAINT coverage_offer_occurrence_id_person_id_key UNIQUE (occurrence_id, person_id);

--
-- Name: coverage_offer coverage_offer_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_offer
    ADD CONSTRAINT coverage_offer_pkey PRIMARY KEY (id);

--
-- Name: coverage_primary coverage_primary_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_primary
    ADD CONSTRAINT coverage_primary_pkey PRIMARY KEY (center_id);

--
-- Name: day_animation day_animation_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.day_animation
    ADD CONSTRAINT day_animation_pkey PRIMARY KEY (account_id);

--
-- Name: flyway_schema_history flyway_schema_history_pk; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.flyway_schema_history
    ADD CONSTRAINT flyway_schema_history_pk PRIMARY KEY (installed_rank);

--
-- Name: module_state module_state_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.module_state
    ADD CONSTRAINT module_state_pkey PRIMARY KEY (module);

--
-- Name: outbox outbox_event_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.outbox
    ADD CONSTRAINT outbox_event_id_key UNIQUE (event_id);

--
-- Name: outbox outbox_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.outbox
    ADD CONSTRAINT outbox_pkey PRIMARY KEY (id);

--
-- Name: pd_assignment pd_assignment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pd_assignment
    ADD CONSTRAINT pd_assignment_pkey PRIMARY KEY (assignment_id);

--
-- Name: pd_event pd_event_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pd_event
    ADD CONSTRAINT pd_event_pkey PRIMARY KEY (assignment_id, sequence);

--
-- Name: pd_head_grant pd_head_grant_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pd_head_grant
    ADD CONSTRAINT pd_head_grant_pkey PRIMARY KEY (actor_id, center_id, stage_id);

--
-- Name: pd_receipt pd_receipt_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pd_receipt
    ADD CONSTRAINT pd_receipt_pkey PRIMARY KEY (actor_id, assignment_id, operation_id);

--
-- Name: pd_snapshot pd_snapshot_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pd_snapshot
    ADD CONSTRAINT pd_snapshot_pkey PRIMARY KEY (assignment_id, revision);

--
-- Name: pd_teacher_assignment pd_teacher_assignment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pd_teacher_assignment
    ADD CONSTRAINT pd_teacher_assignment_pkey PRIMARY KEY (actor_id, assignment_id);

--
-- Name: spring_session_attributes spring_session_attributes_pk; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.spring_session_attributes
    ADD CONSTRAINT spring_session_attributes_pk PRIMARY KEY (session_primary_id, attribute_name);

--
-- Name: spring_session spring_session_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.spring_session
    ADD CONSTRAINT spring_session_pkey PRIMARY KEY (primary_id);

--
-- Name: staff_audit staff_audit_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_audit
    ADD CONSTRAINT staff_audit_pkey PRIMARY KEY (id);

--
-- Name: staff_departures staff_departures_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_departures
    ADD CONSTRAINT staff_departures_pkey PRIMARY KEY (account_id);

--
-- Name: teacher_clock_demo teacher_clock_demo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.teacher_clock_demo
    ADD CONSTRAINT teacher_clock_demo_pkey PRIMARY KEY (clock_day);

--
-- Name: teacher_workday teacher_workday_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.teacher_workday
    ADD CONSTRAINT teacher_workday_pkey PRIMARY KEY (account_id, work_day);

--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (username);

--
-- Name: campus_message_announcement; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX campus_message_announcement ON public.campus_message USING btree (announcement, id DESC) WHERE (announcement IS NOT NULL);

--
-- Name: campus_message_pair; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX campus_message_pair ON public.campus_message USING btree (sender_id, recipient_id, id DESC);

--
-- Name: campus_message_received; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX campus_message_received ON public.campus_message_delivery USING btree (recipient_id, message_id DESC);

--
-- Name: campus_message_unread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX campus_message_unread ON public.campus_message USING btree (recipient_id, sender_id) WHERE (read_at IS NULL);

--
-- Name: coverage_due; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX coverage_due ON public.coverage_offer USING btree (expires_at) WHERE ((status)::text = 'PENDING'::text);

--
-- Name: coverage_issuer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX coverage_issuer ON public.coverage_offer USING btree (issuer, class_day);

--
-- Name: coverage_recipient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX coverage_recipient ON public.coverage_offer USING btree (recipient, class_day);

--
-- Name: coverage_single_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX coverage_single_active ON public.coverage_offer USING btree (occurrence_id) WHERE ((status)::text = ANY ((ARRAY['PENDING'::character varying, 'ACCEPTED'::character varying])::text[]));

--
-- Name: flyway_schema_history_s_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX flyway_schema_history_s_idx ON public.flyway_schema_history USING btree (success);

--
-- Name: spring_session_ix1; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX spring_session_ix1 ON public.spring_session USING btree (session_id);

--
-- Name: spring_session_ix2; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX spring_session_ix2 ON public.spring_session USING btree (expiry_time);

--
-- Name: spring_session_ix3; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX spring_session_ix3 ON public.spring_session USING btree (principal_name);

--
-- Name: academic_class_record academic_class_record_account_id_person_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_class_record
    ADD CONSTRAINT academic_class_record_account_id_person_id_fkey FOREIGN KEY (account_id, person_id) REFERENCES public.academic_teacher_account(account_id, person_id);

--
-- Name: academic_class_record academic_class_record_occurrence_id_person_id_center_id_gr_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_class_record
    ADD CONSTRAINT academic_class_record_occurrence_id_person_id_center_id_gr_fkey FOREIGN KEY (occurrence_id, person_id, center_id, group_id, subject_id, class_day, starts_at, ends_at) REFERENCES public.academic_occurrence(id, effective_id, center_id, group_id, subject_id, class_day, starts_at, ends_at);

--
-- Name: academic_educator_center academic_educator_center_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_educator_center
    ADD CONSTRAINT academic_educator_center_center_id_fkey FOREIGN KEY (center_id) REFERENCES public.academic_center(id);

--
-- Name: academic_educator_center academic_educator_center_person_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_educator_center
    ADD CONSTRAINT academic_educator_center_person_id_fkey FOREIGN KEY (person_id) REFERENCES public.academic_educator(person_id);

--
-- Name: academic_enrollment academic_enrollment_center_id_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_enrollment
    ADD CONSTRAINT academic_enrollment_center_id_group_id_fkey FOREIGN KEY (center_id, group_id) REFERENCES public.academic_group(center_id, id);

--
-- Name: academic_enrollment academic_enrollment_center_id_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_enrollment
    ADD CONSTRAINT academic_enrollment_center_id_student_id_fkey FOREIGN KEY (center_id, student_id) REFERENCES public.academic_student(center_id, id);

--
-- Name: academic_grade academic_grade_stage_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_grade
    ADD CONSTRAINT academic_grade_stage_code_fkey FOREIGN KEY (stage_code) REFERENCES public.academic_stage(code);

--
-- Name: academic_group academic_group_center_id_year_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_group
    ADD CONSTRAINT academic_group_center_id_year_code_fkey FOREIGN KEY (center_id, year_code) REFERENCES public.academic_year(center_id, year_code);

--
-- Name: academic_group academic_group_stage_code_grade_no_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_group
    ADD CONSTRAINT academic_group_stage_code_grade_no_fkey FOREIGN KEY (stage_code, grade_no) REFERENCES public.academic_grade(stage_code, grade_no);

--
-- Name: academic_group_subject academic_group_subject_center_id_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_group_subject
    ADD CONSTRAINT academic_group_subject_center_id_group_id_fkey FOREIGN KEY (center_id, group_id) REFERENCES public.academic_group(center_id, id);

--
-- Name: academic_group_subject academic_group_subject_center_id_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_group_subject
    ADD CONSTRAINT academic_group_subject_center_id_subject_id_fkey FOREIGN KEY (center_id, subject_id) REFERENCES public.academic_subject(center_id, id);

--
-- Name: academic_occurrence academic_occurrence_center_id_group_id_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_occurrence
    ADD CONSTRAINT academic_occurrence_center_id_group_id_subject_id_fkey FOREIGN KEY (center_id, group_id, subject_id) REFERENCES public.academic_group_subject(center_id, group_id, subject_id);

--
-- Name: academic_occurrence academic_occurrence_substitute_id_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_occurrence
    ADD CONSTRAINT academic_occurrence_substitute_id_center_id_fkey FOREIGN KEY (substitute_id, center_id) REFERENCES public.academic_educator_center(person_id, center_id);

--
-- Name: academic_occurrence academic_occurrence_teacher_id_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_occurrence
    ADD CONSTRAINT academic_occurrence_teacher_id_center_id_fkey FOREIGN KEY (teacher_id, center_id) REFERENCES public.academic_educator_center(person_id, center_id);

--
-- Name: academic_student academic_student_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_student
    ADD CONSTRAINT academic_student_center_id_fkey FOREIGN KEY (center_id) REFERENCES public.academic_center(id);

--
-- Name: academic_student_label academic_student_label_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_student_label
    ADD CONSTRAINT academic_student_label_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.academic_student(id);

--
-- Name: academic_subject academic_subject_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_subject
    ADD CONSTRAINT academic_subject_center_id_fkey FOREIGN KEY (center_id) REFERENCES public.academic_center(id);

--
-- Name: academic_teacher_account academic_teacher_account_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_teacher_account
    ADD CONSTRAINT academic_teacher_account_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id);

--
-- Name: academic_teacher_account academic_teacher_account_person_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_teacher_account
    ADD CONSTRAINT academic_teacher_account_person_id_fkey FOREIGN KEY (person_id) REFERENCES public.academic_educator(person_id);

--
-- Name: academic_teaching academic_teaching_center_id_group_id_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_teaching
    ADD CONSTRAINT academic_teaching_center_id_group_id_subject_id_fkey FOREIGN KEY (center_id, group_id, subject_id) REFERENCES public.academic_group_subject(center_id, group_id, subject_id);

--
-- Name: academic_teaching academic_teaching_person_id_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_teaching
    ADD CONSTRAINT academic_teaching_person_id_center_id_fkey FOREIGN KEY (person_id, center_id) REFERENCES public.academic_educator_center(person_id, center_id);

--
-- Name: academic_teaching academic_teaching_person_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_teaching
    ADD CONSTRAINT academic_teaching_person_id_fkey FOREIGN KEY (person_id) REFERENCES public.academic_educator(person_id);

--
-- Name: academic_tutorship academic_tutorship_center_id_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_tutorship
    ADD CONSTRAINT academic_tutorship_center_id_group_id_fkey FOREIGN KEY (center_id, group_id) REFERENCES public.academic_group(center_id, id);

--
-- Name: academic_tutorship academic_tutorship_person_id_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_tutorship
    ADD CONSTRAINT academic_tutorship_person_id_center_id_fkey FOREIGN KEY (person_id, center_id) REFERENCES public.academic_educator_center(person_id, center_id);

--
-- Name: academic_tutorship academic_tutorship_person_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_tutorship
    ADD CONSTRAINT academic_tutorship_person_id_fkey FOREIGN KEY (person_id) REFERENCES public.academic_educator(person_id);

--
-- Name: academic_year academic_year_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.academic_year
    ADD CONSTRAINT academic_year_center_id_fkey FOREIGN KEY (center_id) REFERENCES public.academic_center(id);

--
-- Name: accounts accounts_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_id_fkey FOREIGN KEY (id) REFERENCES public.users(username);

--
-- Name: authorities authorities_username_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.authorities
    ADD CONSTRAINT authorities_username_fkey FOREIGN KEY (username) REFERENCES public.users(username);

--
-- Name: campus_message_delivery campus_message_delivery_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campus_message_delivery
    ADD CONSTRAINT campus_message_delivery_message_id_fkey FOREIGN KEY (message_id) REFERENCES public.campus_message(id);

--
-- Name: campus_message_delivery campus_message_delivery_recipient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campus_message_delivery
    ADD CONSTRAINT campus_message_delivery_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES public.accounts(id);

--
-- Name: campus_message_direction campus_message_direction_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campus_message_direction
    ADD CONSTRAINT campus_message_direction_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id);

--
-- Name: campus_message_direction campus_message_direction_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campus_message_direction
    ADD CONSTRAINT campus_message_direction_center_id_fkey FOREIGN KEY (center_id) REFERENCES public.academic_center(id);

--
-- Name: campus_message campus_message_recipient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campus_message
    ADD CONSTRAINT campus_message_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES public.accounts(id);

--
-- Name: campus_message campus_message_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campus_message
    ADD CONSTRAINT campus_message_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.accounts(id);

--
-- Name: coverage_activity coverage_activity_occurrence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_activity
    ADD CONSTRAINT coverage_activity_occurrence_id_fkey FOREIGN KEY (occurrence_id) REFERENCES public.academic_occurrence(id);

--
-- Name: coverage_calendar coverage_calendar_occurrence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_calendar
    ADD CONSTRAINT coverage_calendar_occurrence_id_fkey FOREIGN KEY (occurrence_id) REFERENCES public.academic_occurrence(id);

--
-- Name: coverage_condition coverage_condition_answered_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_condition
    ADD CONSTRAINT coverage_condition_answered_by_fkey FOREIGN KEY (answered_by) REFERENCES public.accounts(id);

--
-- Name: coverage_condition coverage_condition_occurrence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_condition
    ADD CONSTRAINT coverage_condition_occurrence_id_fkey FOREIGN KEY (occurrence_id) REFERENCES public.academic_occurrence(id);

--
-- Name: coverage_condition coverage_condition_person_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_condition
    ADD CONSTRAINT coverage_condition_person_id_fkey FOREIGN KEY (person_id) REFERENCES public.academic_educator(person_id);

--
-- Name: coverage_day coverage_day_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_day
    ADD CONSTRAINT coverage_day_center_id_fkey FOREIGN KEY (center_id) REFERENCES public.coverage_primary(center_id);

--
-- Name: coverage_duty coverage_duty_center_id_class_day_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_duty
    ADD CONSTRAINT coverage_duty_center_id_class_day_fkey FOREIGN KEY (center_id, class_day) REFERENCES public.coverage_day(center_id, class_day);

--
-- Name: coverage_duty coverage_duty_person_id_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_duty
    ADD CONSTRAINT coverage_duty_person_id_center_id_fkey FOREIGN KEY (person_id, center_id) REFERENCES public.academic_educator_center(person_id, center_id);

--
-- Name: coverage_head coverage_head_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_head
    ADD CONSTRAINT coverage_head_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id);

--
-- Name: coverage_head coverage_head_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_head
    ADD CONSTRAINT coverage_head_center_id_fkey FOREIGN KEY (center_id) REFERENCES public.coverage_primary(center_id);

--
-- Name: coverage_offer coverage_offer_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_offer
    ADD CONSTRAINT coverage_offer_center_id_fkey FOREIGN KEY (center_id) REFERENCES public.coverage_primary(center_id);

--
-- Name: coverage_offer coverage_offer_issuer_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_offer
    ADD CONSTRAINT coverage_offer_issuer_fkey FOREIGN KEY (issuer) REFERENCES public.accounts(id);

--
-- Name: coverage_offer coverage_offer_occurrence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_offer
    ADD CONSTRAINT coverage_offer_occurrence_id_fkey FOREIGN KEY (occurrence_id) REFERENCES public.academic_occurrence(id);

--
-- Name: coverage_offer coverage_offer_person_id_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_offer
    ADD CONSTRAINT coverage_offer_person_id_center_id_fkey FOREIGN KEY (person_id, center_id) REFERENCES public.academic_educator_center(person_id, center_id);

--
-- Name: coverage_offer coverage_offer_recipient_person_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_offer
    ADD CONSTRAINT coverage_offer_recipient_person_id_fkey FOREIGN KEY (recipient, person_id) REFERENCES public.academic_teacher_account(account_id, person_id);

--
-- Name: coverage_primary coverage_primary_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_primary
    ADD CONSTRAINT coverage_primary_center_id_fkey FOREIGN KEY (center_id) REFERENCES public.academic_center(id);

--
-- Name: coverage_primary coverage_primary_stage_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coverage_primary
    ADD CONSTRAINT coverage_primary_stage_code_fkey FOREIGN KEY (stage_code) REFERENCES public.academic_stage(code);

--
-- Name: day_animation day_animation_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.day_animation
    ADD CONSTRAINT day_animation_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id);

--
-- Name: pd_event pd_event_assignment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pd_event
    ADD CONSTRAINT pd_event_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES public.pd_assignment(assignment_id);

--
-- Name: pd_snapshot pd_snapshot_assignment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pd_snapshot
    ADD CONSTRAINT pd_snapshot_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES public.pd_assignment(assignment_id);

--
-- Name: pd_teacher_assignment pd_teacher_assignment_assignment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pd_teacher_assignment
    ADD CONSTRAINT pd_teacher_assignment_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES public.pd_assignment(assignment_id);

--
-- Name: spring_session_attributes spring_session_attributes_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.spring_session_attributes
    ADD CONSTRAINT spring_session_attributes_fk FOREIGN KEY (session_primary_id) REFERENCES public.spring_session(primary_id) ON DELETE CASCADE;

--
-- Name: staff_audit staff_audit_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_audit
    ADD CONSTRAINT staff_audit_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id);

--
-- Name: staff_audit staff_audit_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_audit
    ADD CONSTRAINT staff_audit_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.accounts(id);

--
-- Name: staff_departures staff_departures_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_departures
    ADD CONSTRAINT staff_departures_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id);

--
-- Name: staff_departures staff_departures_departed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_departures
    ADD CONSTRAINT staff_departures_departed_by_fkey FOREIGN KEY (departed_by) REFERENCES public.accounts(id);

--
-- Name: teacher_workday teacher_workday_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.teacher_workday
    ADD CONSTRAINT teacher_workday_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id);

--
-- PostgreSQL database dump complete
--

