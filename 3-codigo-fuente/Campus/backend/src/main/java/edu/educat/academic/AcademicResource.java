package edu.educat.academic;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Arrays;
import java.util.List;

enum AcademicResource {
    CENTER("center", "id code", "id"),
    YEAR("year", "center_id year_code", "center_id year_code"),
    STAGE("stage", "code", "code"),
    GRADE("grade", "stage_code grade_no", "stage_code grade_no"),
    GROUP("group", "id center_id year_code stage_code grade_no code", "id"),
    STUDENT("student", "id center_id", "id"),
    SUBJECT("subject", "id center_id code", "id"),
    OFFER("group_subject", "center_id group_id subject_id", "center_id group_id subject_id"),
    ENROLLMENT("enrollment", "id center_id group_id student_id starts_on ends_on", "id"),
    TEACHING("teaching", "id person_id center_id group_id subject_id starts_on ends_on", "id");

    final String table;
    final List<String> columns;
    final List<String> keys;

    AcademicResource(String table, String columns, String keys) {
        this.table = "academic_" + table;
        this.columns = List.of(columns.split(" "));
        this.keys = List.of(keys.split(" "));
    }

    static AcademicResource resolve(String name) {
        return Arrays.stream(values())
            .filter(resource -> resource.name().toLowerCase(java.util.Locale.ROOT).equals(name))
            .findFirst().orElseThrow(() -> new IllegalArgumentException("Invalid resource"));
    }

    boolean curriculum() { return this == STAGE || this == GRADE; }

    List<Object> parse(JsonNode values, List<String> fields) {
        if (values == null || !values.isArray() || values.size() != fields.size())
            throw new IllegalArgumentException("Invalid row or key");
        return java.util.stream.IntStream.range(0, fields.size())
            .mapToObj(index -> parseValue(fields.get(index), values.get(index))).toList();
    }

    private Object parseValue(String field, JsonNode value) {
        if (field.equals("id") || field.endsWith("_id") || field.equals("grade_no")) {
            if (!value.isIntegralNumber() || !value.canConvertToLong() || value.longValue() <= 0)
                throw new IllegalArgumentException("Invalid identifier");
            if (field.equals("grade_no")) {
                if (!value.canConvertToInt()) throw new IllegalArgumentException("Invalid grade");
                return value.intValue();
            }
            return value.longValue();
        }
        if (!value.isTextual() || value.textValue().isBlank() || value.textValue().length() > 40)
            throw new IllegalArgumentException("Invalid text");
        String text = value.textValue();
        if (field.endsWith("_on")) {
            try {
                LocalDate date = LocalDate.parse(text);
                if (text.length() != 10 || date.getYear() < 1) throw new DateTimeParseException("Invalid date", text, 0);
                return date;
            } catch (DateTimeParseException error) {
                throw AcademicCommands.invalidLink();
            }
        }
        return text;
    }
}
