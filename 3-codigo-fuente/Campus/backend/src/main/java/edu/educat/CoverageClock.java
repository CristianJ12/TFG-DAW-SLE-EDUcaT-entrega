package edu.educat;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
class CoverageClock {
    private final ScheduledCoverage service;

    CoverageClock(ScheduledCoverage service) { this.service=service; }

    @Scheduled(fixedDelay=2000)
    public void advance() {
        service.advanceDue();
    }
}
