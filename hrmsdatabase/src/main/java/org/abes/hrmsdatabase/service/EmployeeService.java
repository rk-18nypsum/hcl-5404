package org.abes.hrmsdatabase.service;

import org.abes.hrmsdatabase.entity.Employee;
import org.abes.hrmsdatabase.repository.AttendanceRepository;
import org.abes.hrmsdatabase.repository.EmployeeRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

@Service
public class EmployeeService {
    @Autowired
    private EmployeeRepository employeeRepository;

    @Autowired
    private AttendanceRepository attendanceRepository;

    public String createNewEmployee(Employee newEmp) {
        if (newEmp == null) {
            throw new IllegalArgumentException("Employee data is required");
        }
        newEmp.setEmpId(null);
        employeeRepository.save(newEmp);
        return "Employee is added succsessfuly";
    }

    public List<Employee> getAllEmployee() {
        return employeeRepository.findAll();
    }

    public String verification(Employee emp) {
        if (emp == null || emp.getEmpId() == null || emp.getPassword() == null) {
            return "Employee data missing";
        }
        return login(emp.getEmpId(), emp.getPassword());
    }

    public Employee getById(long id) {
        return employeeRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Employee not found with id: " + id));
    }

    @Transactional
    public String deletebyid(long id) {
        if (!employeeRepository.existsById(id)) {
            throw new NoSuchElementException("Employee not found with id: " + id);
        }
        attendanceRepository.deleteByEmployee_EmpId(id);
        employeeRepository.deleteById(id);
        return "Done";
    }

    @Transactional
    public String deleteall() {
        attendanceRepository.deleteAll();
        employeeRepository.deleteAll();
        return "Done";
    }

    public String login(long empid, String password) {
        Optional<Employee> empOpt = employeeRepository.findById(empid);
        if (empOpt.isPresent()) {
            Employee emp = empOpt.get();
            if (emp.getPassword() != null && emp.getPassword().equals(password)) {
                return "Login Successful";
            } else {
                return "Invalid Password";
            }
        }
        return "Employee not found";
    }
}
