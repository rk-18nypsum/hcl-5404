
package com.abes.soliddesign.srp;

import org.springframework.stereotype.Repository;

@Repository
public class UserRepository {

    public void save(String email, String password) {

        System.out.println("User saved successfully: " + email);
    }
}
