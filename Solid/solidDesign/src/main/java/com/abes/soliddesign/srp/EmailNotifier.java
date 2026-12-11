
package com.abes.soliddesign.srp;

import org.springframework.stereotype.Component;

@Component
public class EmailNotifier {

    public void sendEmail(String email) {

        System.out.println(
                "Welcome email sent successfully to: " + email
        );
    }
}
