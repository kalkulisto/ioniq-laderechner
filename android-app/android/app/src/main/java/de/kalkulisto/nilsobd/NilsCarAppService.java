package de.kalkulisto.nilsobd;

import androidx.annotation.NonNull;
import androidx.car.app.CarAppService;
import androidx.car.app.Session;
import androidx.car.app.validation.HostValidator;

/** Einstieg für Android Auto: liefert die Sitzung mit dem Akku-Bildschirm. */
public class NilsCarAppService extends CarAppService {
    @NonNull
    @Override
    public HostValidator createHostValidator() {
        // Private App ohne Play Store – jeder Android-Auto-Host darf sich verbinden
        return HostValidator.ALLOW_ALL_HOSTS_VALIDATOR;
    }

    @NonNull
    @Override
    public Session onCreateSession() {
        return new NilsSession();
    }
}
