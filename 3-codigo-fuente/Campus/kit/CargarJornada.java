import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.sql.DriverManager;
import java.util.HexFormat;
import java.util.Set;

/** Importación administrativa de un lote autorizado. Comprueba y revierte por defecto. */
public class CargarJornada {
    public static void main(String[] args) throws Exception {
        if (args.length < 1 || args.length > 2 || (args.length == 2 && !args[1].equals("--aplicar"))) {
            throw new IllegalArgumentException("Uso: CargarJornada.java lote.json [--aplicar]");
        }
        for (String key : Set.of("DB_URL","DB_USERNAME","DB_PASSWORD")) {
            if (System.getenv(key)==null || System.getenv(key).isBlank()) throw new IllegalArgumentException("Falta " + key);
        }
        String url = System.getenv("DB_URL");
        if (!url.startsWith("jdbc:postgresql:")) throw new IllegalArgumentException("Se requiere PostgreSQL");
        Path input = Path.of(args[0]);
        String data = Files.readString(input);
        String digest = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(data.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        try (var db = DriverManager.getConnection(url,System.getenv("DB_USERNAME"),System.getenv("DB_PASSWORD"))) {
            db.setAutoCommit(false);
            try (var bind = db.prepareStatement("SELECT set_config('educat.jornada',?,true)");
                 var sql = db.createStatement()) {
                bind.setString(1,data);
                bind.execute();
                sql.execute(Files.readString(Path.of("kit/cargar-jornada.sql")));
                try (var result = sql.executeQuery("""
                        SELECT (SELECT count(*) FROM lote_cuentas), (SELECT count(*) FROM lote_clases),
                               (SELECT count(*) FROM lote_alumnos)
                        """)) {
                    result.next();
                    System.out.printf("Cuentas %d, clases %d, nombres %d. SHA-256 %s%n",
                            result.getInt(1),result.getInt(2),result.getInt(3),digest);
                }
                if (args.length == 2) db.commit();
                else db.rollback();
                System.out.println(args.length == 2 ? "Lote aplicado." : "Lote válido. Comprobación sin cambios.");
            } catch (java.sql.SQLException ex) {
                db.rollback();
                // No volcar datos personales ni parámetros de conexión al informe.
                throw new IllegalArgumentException("Lote rechazado. Transacción revertida. SQLSTATE " + ex.getSQLState());
            }
        }
    }
}
