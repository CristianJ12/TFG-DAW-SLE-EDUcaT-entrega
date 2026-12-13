package edu.educat;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.JdbcUserDetailsManager;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.SimpleTransactionStatus;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class DemoAccountBootstrapTest {
    private final SecurityConfiguration security = new SecurityConfiguration();
    private final JdbcUserDetailsManager users = mock(JdbcUserDetailsManager.class);
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final PlatformTransactionManager transactions = mock(PlatformTransactionManager.class);
    private final DemoAccounts demos = mock(DemoAccounts.class);

    @Test void disabledDemoDoesNotAccessFixtureAccountsOrRequireDemoCredentials() throws Exception {
        security.seedAccounts(users, jdbc, encoder, demos, transactions).run();
        verifyNoInteractions(users, jdbc, encoder, transactions);
    }

    @Test void enabledDemoRejectsDatabasesOutsideItsDedicatedNamespace() {
        when(demos.enabled()).thenReturn(true);
        when(jdbc.queryForObject("SELECT current_database()", String.class)).thenReturn("educat_core");

        assertThrows(IllegalStateException.class, () -> security.seedAccounts(users, jdbc, encoder, demos, transactions));
        verifyNoInteractions(users, encoder, transactions);
        verify(jdbc).queryForObject("SELECT current_database()", String.class);
        verifyNoMoreInteractions(jdbc);
    }

    @Test void dedicatedDatabaseGetsDomainAccountsWithoutPermanentLogin() throws Exception {
        useDedicatedDatabase();
        when(encoder.encode(any())).thenReturn("unused-fixture-test-hash");

        security.seedAccounts(users, jdbc, encoder, demos, transactions).run();

        var seeded = ArgumentCaptor.forClass(UserDetails.class);
        verify(users, times(8)).createUser(seeded.capture());
        assertTrue(seeded.getAllValues().stream().allMatch(user -> !user.isEnabled() && user.getAuthorities().isEmpty()));
        assertTrue(seeded.getAllValues().stream().anyMatch(user -> user.getUsername().equals("u-student-normal")));
    }

    @Test void enabledLegacyFixtureIsNotOverwritten() {
        useDedicatedDatabase();
        when(users.userExists("u-admin")).thenReturn(true);
        when(jdbc.queryForObject("SELECT enabled FROM users WHERE username=?", Boolean.class, "u-admin")).thenReturn(true);

        assertThrows(IllegalStateException.class,
            () -> security.seedAccounts(users, jdbc, encoder, demos, transactions).run());
        verify(users, never()).updateUser(any());
        verify(users, never()).createUser(any());
        verify(jdbc).queryForObject("SELECT current_database()", String.class);
        verify(jdbc).queryForObject("SELECT enabled FROM users WHERE username=?", Boolean.class, "u-admin");
        verifyNoMoreInteractions(jdbc);
    }

    @Test void restartPreservesExistingDisabledFixtures() throws Exception {
        useDedicatedDatabase();
        when(users.userExists(anyString())).thenReturn(true);
        when(jdbc.queryForObject(eq("SELECT enabled FROM users WHERE username=?"), eq(Boolean.class), anyString()))
            .thenReturn(false);

        security.seedAccounts(users, jdbc, encoder, demos, transactions).run();

        verify(users, never()).loadUserByUsername(anyString());
        verify(users, never()).createUser(any());
        verify(users, never()).updateUser(any());
    }

    private void useDedicatedDatabase() {
        when(demos.enabled()).thenReturn(true);
        when(jdbc.queryForObject("SELECT current_database()", String.class)).thenReturn("educat_demo_rec08");
        when(transactions.getTransaction(any(TransactionDefinition.class)))
            .thenReturn(new SimpleTransactionStatus());
    }
}
