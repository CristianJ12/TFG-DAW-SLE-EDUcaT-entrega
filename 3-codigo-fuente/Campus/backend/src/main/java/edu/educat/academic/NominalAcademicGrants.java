package edu.educat.academic;

/**
 * Trusted deployment port. Implementations resolve Administration identity and effective
 * scope using the relevant server civil date; no production implementation ships here.
 */
public interface NominalAcademicGrants {
    enum Scope { CENTER, REGISTRY, CURRICULUM }
    boolean permits(String authenticatedName, Scope scope, Long centerId);
}
