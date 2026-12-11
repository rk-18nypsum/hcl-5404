
package com.abes.soliddesign.srp;

import org.springframework.stereotype.Service;

@Service
public class UserService {

    private final UserValidator validator;
    private final UserRepository repository;
    private final EmailNotifier notifier;

    public UserService(
            UserValidator validator,
            UserRepository repository,
            EmailNotifier notifier) {

        this.validator = validator;
        this.repository = repository;
        this.notifier = notifier;
    }

    public void register(String email, String password) {

        // Step 1: Validate email
        validator.validate(email);

        // Step 2: Save user
        repository.save(email, password);

        // Step 3: Send welcome email
        notifier.sendEmail(email);

        System.out.println("User registration completed!");
    }
}
