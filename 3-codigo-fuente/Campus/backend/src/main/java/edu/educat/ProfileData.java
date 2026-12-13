package edu.educat;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import org.springframework.http.HttpStatus;

/** Self-service contact/display data. Authentication and authorization remain separate. */
final class ProfileData {
    static final Set<String> EDITABLE = Set.of("displayName", "email", "phone", "locale", "bio", "avatarDataUrl");
    private static final int MAX_IMAGE_BYTES = 128 * 1024;
    private ProfileData() {}

    static Map<String,Object> defaults(String actor) {
        return defaults(actor, ApiController.actor(actor).get("name"));
    }

    private static Map<String,Object> defaults(String actor, Object name) {
        Map<String,Object> result = new LinkedHashMap<>();
        result.put("userId", actor);
        result.put("displayName", name);
        result.put("email", ""); result.put("phone", ""); result.put("locale", "es");
        result.put("bio", ""); result.put("avatarDataUrl", "");
        return result;
    }

    @SuppressWarnings("unchecked")
    static Map<String,Object> own(Map<String,Object> module, String actor) {
        return own(module, actor, ApiController.actor(actor).get("name"));
    }

    static Map<String,Object> own(Map<String,Object> module, String actor, Object name) {
        Map<String,Object> result = defaults(actor, name);
        Object profiles = module.get("profiles");
        if (profiles instanceof Map<?,?> accounts && accounts.get(actor) instanceof Map<?,?> stored) {
            for (String key : EDITABLE) if (stored.containsKey(key)) result.put(key, stored.get(key));
        }
        // Stored/untrusted profile fields can never overwrite the authenticated identity.
        result.put("userId", actor);
        return result;
    }

    @SuppressWarnings("unchecked")
    static void update(Map<String,Object> module, Map<String,Object> input, String actor) {
        if (input.isEmpty() || !EDITABLE.containsAll(input.keySet())) throw invalid("Campos de perfil no permitidos", "invalid_fields");
        Map<String,Object> profile = own(module, actor);
        for (var entry : input.entrySet()) {
            String key = entry.getKey();
            if (!(entry.getValue() instanceof String raw)) throw invalid("Campo de perfil no válido: " + key, "invalid_profile");
            if (key.equals("avatarDataUrl")) { profile.put(key, avatar(raw, profile.get(key))); continue; }
            String value = raw.trim();
            int limit = switch (key) { case "displayName" -> 100; case "email" -> 120; case "phone" -> 25; case "bio" -> 500; default -> 5; };
            if (value.length() > limit || value.codePoints().anyMatch(c -> Character.isISOControl(c) && !(key.equals("bio") && (c == '\n' || c == '\t'))))
                throw invalid("Campo de perfil no válido: " + key, "invalid_profile");
            boolean valid = switch (key) {
                case "displayName" -> !value.isBlank();
                case "email" -> value.isEmpty() || value.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
                case "phone" -> value.isEmpty() || value.matches("[0-9 +()\\-]{7,25}");
                case "locale" -> Set.of("es", "ca", "en").contains(value);
                default -> true;
            };
            if (!valid) throw invalid("Campo de perfil no válido: " + key, "invalid_profile");
            profile.put(key, value);
        }
        Map<String,Object> profiles = module.get("profiles") instanceof Map<?,?> existing
            ? (Map<String,Object>) existing : new LinkedHashMap<>();
        profiles.put(actor, profile);
        module.put("profiles", profiles);
    }

    private static String avatar(String dataUrl, Object storedAvatar) {
        if (dataUrl.isEmpty()) return "";
        if (dataUrl.length() > 180000) throw invalid("La foto supera 128 KiB", "invalid_avatar");
        String format;
        String prefix;
        if (dataUrl.startsWith("data:image/png;base64,")) { format = "png"; prefix = "data:image/png;base64,"; }
        else if (dataUrl.startsWith("data:image/jpeg;base64,")) { format = "jpeg"; prefix = "data:image/jpeg;base64,"; }
        else throw invalid("La foto debe ser PNG o JPEG", "invalid_avatar");
        ImageReader reader = null;
        try {
            byte[] bytes = Base64.getDecoder().decode(dataUrl.substring(prefix.length()));
            if (bytes.length == 0 || bytes.length > MAX_IMAGE_BYTES) throw invalid("La foto supera 128 KiB", "invalid_avatar");
            try (ImageInputStream imageInput = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
                var readers = ImageIO.getImageReaders(imageInput);
                if (!readers.hasNext()) throw invalid("Contenido de foto no válido", "invalid_avatar");
                reader = readers.next();
                if (!reader.getFormatName().equalsIgnoreCase(format)) throw invalid("Formato de foto incoherente", "invalid_avatar");
                reader.setInput(imageInput, true, true);
                int width = reader.getWidth(0), height = reader.getHeight(0);
                if (width < 1 || height < 1 || width > 1024 || height > 1024) throw invalid("La foto admite hasta 1024 × 1024 píxeles", "invalid_avatar");
                BufferedImage image = reader.read(0);
                if (image == null) throw invalid("Contenido de foto no válido", "invalid_avatar");
                // The stored photo has already passed canonicalization on upload. Validate
                // it again, but do not recompress its pixels on an unrelated profile edit.
                if (dataUrl.equals(storedAvatar)) return dataUrl;
                // Every new upload is canonicalized, omitting EXIF/comments/trailing data.
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                if (!ImageIO.write(image, format, out) || out.size() > MAX_IMAGE_BYTES)
                    throw invalid("Foto no válida o demasiado grande", "invalid_avatar");
                return prefix + Base64.getEncoder().encodeToString(out.toByteArray());
            }
        } catch (ApiException ex) { throw ex; }
        catch (Exception ex) { throw invalid("Contenido de foto no válido", "invalid_avatar"); }
        finally { if (reader != null) reader.dispose(); }
    }

    private static ApiException invalid(String text, String code) { return new ApiException(HttpStatus.BAD_REQUEST, text, code); }
}
