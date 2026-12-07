package org.abes.hrmsdatabase;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class HrmsDatabaseApplication {

    public static void main(String[] args) {
        SpringApplication.run(HrmsDatabaseApplication.class, args);
        System.out.println("hrmsDatabase service started");
    }
}