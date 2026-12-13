import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.DriverManager;
import java.util.List;

public class BasesDemo {
    public static void main(String[] args) throws Exception {
        String base = "jdbc:postgresql://127.0.0.1:" + Integer.parseInt(args[0]) + "/";
        String database = args[1];
        if (!List.of("educat_demo_campus", "educat_demo_avisos").contains(database)) {
            throw new IllegalArgumentException("Base ajena a la demostración");
        }
        boolean create = args[2].equals("crear");
        try (var connection = DriverManager.getConnection(base + (create ? "postgres" : database),
                     System.getenv("DB_USERNAME"), System.getenv("DB_PASSWORD"));
             var sql = connection.createStatement()) {
            if (create) {
                sql.execute("CREATE DATABASE " + database);
                return;
            }
            if (args[2].equals("jornada-variable") || args[2].equals("sustituciones")) {
                boolean coverage = args[2].equals("sustituciones");
                if (!database.equals("educat_demo_campus") || !("demo_campus").equals(System.getenv("DB_USERNAME"))
                        || !(base + database).equals(System.getenv("DB_URL")) || args.length != (coverage ? 7 : 5))
                    throw new IllegalStateException("Solo en el laboratorio de Campus");
                connection.setAutoCommit(false);
                try (var params = connection.prepareStatement("""
                        SELECT set_config('educat.teacher', ?, true), set_config('educat.tutor', ?, true),
                               set_config('educat.today', (now() at time zone 'Europe/Madrid')::date::text, true)
                        """)) {
                    params.setString(1, args[3]);
                    params.setString(2, args[4]);
                    params.execute();
                }
                sql.execute(Files.readString(Path.of("backend/src/test/resources/teacher-schedule.sql")));
                if (coverage) {
                    sql.execute("INSERT INTO academic_teacher_account SELECT * FROM muestra_cuentas");
                    sql.execute("INSERT INTO academic_student_label SELECT * FROM muestra_alumnos");
                    sql.execute("""
                        INSERT INTO academic_occurrence(id,center_id,group_id,subject_id,teacher_id,substitute_id,class_day,starts_at,ends_at,room)
                        SELECT id,center_id,group_id,subject_id,teacher_id,substitute_id,class_day,starts_at,ends_at,room
                        FROM muestra_clases
                        """);
                    sql.execute("INSERT INTO academic_educator VALUES (86301)");
                    sql.execute("INSERT INTO academic_educator_center VALUES (86301,86000)");
                    sql.execute("INSERT INTO coverage_primary VALUES (86000,'JORNADA')");
                    try (var params=connection.prepareStatement("""
                        INSERT INTO academic_teacher_account SELECT ?,86301,d-10,d+10 FROM prueba_dia
                        """)) {
                        params.setString(1,args[5]);
                        params.execute();
                    }
                    try (var params=connection.prepareStatement("""
                        INSERT INTO coverage_head SELECT ?,86000,d-10,d+10 FROM prueba_dia
                        """)) {
                        params.setString(1,args[6]);
                        params.execute();
                    }
                    sql.execute("INSERT INTO coverage_day SELECT 86000,d+1,true FROM prueba_dia");
                    sql.execute("""
                        INSERT INTO coverage_duty
                        SELECT 86000,d+1,86006,time '08:00',time '09:00','GREEN' FROM prueba_dia
                        UNION ALL SELECT 86000,d+1,86301,time '08:00',time '09:00','BLACK' FROM prueba_dia
                        """);
                    sql.execute("""
                        INSERT INTO coverage_condition(occurrence_id,person_id,requirement)
                        SELECT id,86006,'FAMILY' FROM academic_occurrence WHERE room='Aula siguiente'
                        """);
                    connection.commit();
                    return;
                }
                try (var rows = sql.executeQuery("""
                        SELECT jsonb_build_object(
                            'cuentas',(SELECT jsonb_agg(to_jsonb(c)) FROM muestra_cuentas c),
                            'clases',(SELECT jsonb_agg(to_jsonb(c)-'effective_id') FROM muestra_clases c),
                            'alumnos',(SELECT jsonb_agg(to_jsonb(a)) FROM muestra_alumnos a))
                        """)) {
                    rows.next();
                    System.out.println(rows.getString(1));
                }
                connection.commit();
                return;
            }
            if (args[2].equals("programacion")) {
                if (!database.equals("educat_demo_campus")) throw new IllegalStateException("Solo Campus");
                sql.execute(Files.readString(Path.of("backend/src/test/resources/pd-v1-demo-seed.sql")));
                System.out.println("Programación Didáctica · muestra aislada de la demo");
                return;
            }
            if (args[2].equals("defensa") || args[2].equals("comprobar-crud")) {
                if (!database.equals("educat_demo_campus")) throw new IllegalStateException("Solo Campus");
                connection.setReadOnly(true);
                connection.setTransactionIsolation(java.sql.Connection.TRANSACTION_REPEATABLE_READ);
                connection.setAutoCommit(false);
                boolean original = false, practica = false;
                var operations = new java.util.TreeMap<String, Long>();
                try (var rs = sql.executeQuery("""
                        SELECT id, code FROM academic_subject
                        WHERE center_id = 101 AND id IN (401, 970025) ORDER BY id
                        """)) {
                    while (rs.next()) {
                        original |= rs.getLong(1) == 401;
                        practica |= rs.getLong(1) == 970025;
                        System.out.printf("PostgreSQL · asignatura %d · %s%n",rs.getLong(1),rs.getString(2));
                    }
                }
                try (var rs = sql.executeQuery("""
                        SELECT operation, count(*) FROM academic_command_receipt
                        WHERE center_id = 101 AND resource = 'SUBJECT'
                          AND identity_source = 'DEMO' AND actor = 'u-admin'
                          AND (operation, target_key) IN (('CREATE','[[],[970025]]'),
                              ('UPDATE','[[970025],[970025]]'),('DELETE','[970025]'))
                        GROUP BY operation
                        """)) {
                    while (rs.next()) operations.put(rs.getString(1),rs.getLong(2));
                }
                try (var rs = sql.executeQuery("""
                        SELECT a.role, count(*) FROM accounts a JOIN users u ON a.id=u.username
                        WHERE a.id LIKE 'practica-%' AND NOT u.enabled AND u.password='!'
                        GROUP BY a.role ORDER BY a.role
                        """)) {
                    while (rs.next()) System.out.printf("Usuarios de práctica · %s · %d%n", rs.getString(1), rs.getLong(2));
                }
                connection.rollback();
                System.out.printf("Asignatura 970025 · %s · recibos %s%n", practica ? "presente" : "ausente", operations);
                if (args[2].equals("comprobar-crud")) {
                    if (!original || practica || !operations.equals(java.util.Map.of("CREATE",1L,"UPDATE",1L,"DELETE",1L)))
                        throw new IllegalStateException("Contrastar la baja y los recibos de 970025");
                    System.out.println("PASS PostgreSQL · original presente, baja efectiva y tres recibos únicos");
                }
                return;
            }
            if (!args[2].equals("verificar")) throw new IllegalArgumentException("Acción desconocida");
            int expected = database.equals("educat_demo_campus") ? 12 : 1;
            try (var rs = sql.executeQuery("SELECT version, success FROM flyway_schema_history ORDER BY installed_rank")) {
                for (int i = 1; i <= expected; i++) {
                    if (!rs.next() || !String.valueOf(i).equals(rs.getString(1)) || !rs.getBoolean(2)) {
                        throw new IllegalStateException("Migración pendiente en " + database);
                    }
                }
                if (rs.next()) throw new IllegalStateException("Revisar el inventario de migraciones");
            }
            System.out.printf("%s · PostgreSQL %s · %d %s%n",database,
                              connection.getMetaData().getDatabaseProductVersion(),expected,
                              expected == 1 ? "migración correcta" : "migraciones correctas");
            if (database.equals("educat_demo_campus")) {
                Path dir = Path.of("infrastructure", "demo-fixtures", "academic");
                for (String name : List.of("goal_demo_seed.sql", "verify_goal_demo_seed.sql", "campus_demo_seed.sql")) {
                    sql.execute(Files.readString(dir.resolve(name)));
                }
                String query = """
                    SELECT json_build_object(
                     'groups',(SELECT json_agg(g ORDER BY id) FROM
                       (SELECT id,code,stage_code FROM academic_group WHERE center_id=9001) g),
                     'subjects',(SELECT json_agg(s ORDER BY id) FROM
                       (SELECT id,code FROM academic_subject WHERE center_id=9001) s),
                     'educators',(SELECT json_agg(person_id ORDER BY person_id)
                       FROM academic_educator_center WHERE center_id=9001),
                     'teachings',(SELECT json_agg(t ORDER BY id) FROM
                       (SELECT id,person_id,group_id,subject_id FROM academic_teaching WHERE center_id=9001) t))
                    """;
                try (var rs = sql.executeQuery(query)) {
                    if (!rs.next()) throw new IllegalStateException("Falta el centro sintético");
                    Files.writeString(Path.of(System.getenv("TMPDIR"),"horario.json"),rs.getString(1));
                }
                for (String table : List.of("academic_student","academic_educator_center","academic_group","academic_enrollment")) {
                    try (var rs = sql.executeQuery("SELECT COUNT(*) FROM " + table + " WHERE center_id=9001")) {
                        rs.next();
                        System.out.println(table + " " + rs.getLong(1));
                    }
                }
            }
        }
    }
}
