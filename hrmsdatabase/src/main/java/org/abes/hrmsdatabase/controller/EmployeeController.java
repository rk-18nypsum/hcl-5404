package org.abes.hrmsdatabase.controller;

import org.abes.hrmsdatabase.entity.Employee;
import org.abes.hrmsdatabase.service.EmployeeService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@CrossOrigin(origins = {"http://localhost:5173", "http://localhost:5173/"})
@RequestMapping("/v1/user")
public class EmployeeController {
    @Autowired
    private EmployeeService employeeService;

    @GetMapping({"", "/"})
    public String msg() {
        return "Chal gya project!! Khush ho jaaa";
    }

    @PostMapping("/addemp")
    public String addnewEmployee(@RequestBody Employee emp) {
        return employeeService.createNewEmployee(emp);
    }

    @GetMapping("/getall")
    public List<Employee> getallEmployee() {
        return employeeService.getAllEmployee();
    }

    @GetMapping("/getbyid/{empid}")
    public Employee getbyId(@PathVariable Long empid) {
        return employeeService.getById(empid);
    }

    @DeleteMapping("/deletebyid/{empid}")
    public String deleteById(@PathVariable Long empid) {
        return employeeService.deletebyid(empid);
    }

    @DeleteMapping("/deleteall")
    public String deleteall() {
        return employeeService.deleteall();
    }

    @PostMapping(value = "/login", consumes = MediaType.APPLICATION_JSON_VALUE, params = "!empid")
    public String loginWithJson(@RequestBody Employee emp) {
        return employeeService.verification(emp);
    }

    @PostMapping(value = "/login", params = {"empid", "password"})
    public String login(@RequestParam long empid, @RequestParam String password) {
        return employeeService.login(empid, password);
    }
}
