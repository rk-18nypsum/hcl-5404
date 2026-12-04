package org.abes.hrmspayroll;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

@SpringBootApplication
@EnableFeignClients
public class HrmsPayrollApplication {

	public static void main(String[] args) {
		SpringApplication.run(HrmsPayrollApplication.class, args);
	}

}
