
package com.abes.soliddesign.srp;

import org.springframework.stereotype.Component;

@Component
public class UserValidator {

    public void validate(String email) {

        if (email == null || !email.contains("@")) {

            throw new IllegalArgumentException(
                    "Invalid email address"
            );
        }

        System.out.println("Email validation successful");
    }
}
