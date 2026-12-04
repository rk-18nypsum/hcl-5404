package org.abes.hrmsdatabase;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.netflix.eureka.server.EnableEurekaServer;

@SpringBootApplication
@EnableEurekaServer
public class HrmsDatabaseApplication {

    public static void main(String[] args) {
        SpringApplication.run(HrmsDatabaseApplication.class, args);
        System.out.println("hii there  i am executing ");
    }
}