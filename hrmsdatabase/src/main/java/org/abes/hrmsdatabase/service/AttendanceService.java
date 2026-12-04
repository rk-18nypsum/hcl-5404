package org.abes.hrmsdatabase.service;

import org.abes.hrmsdatabase.dto.MonthlyAttendanceResponse;
import org.abes.hrmsdatabase.entity.Attendance;
import org.abes.hrmsdatabase.entity.Employee;
import org.abes.hrmsdatabase.repository.AttendanceRepository;
import org.abes.hrmsdatabase.repository.EmployeeRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;

@Service
public class AttendanceService {

    @Autowired
    private AttendanceRepository attendanceRepository;

    @Autowired
    private EmployeeRepository employeeRepository;

    public String markAttendance(Attendance attendance) {
        long empId = attendance.getEmployee().getEmpId();
        if (employeeRepository.existsById(empId)) {
            attendanceRepository.save(attendance);
        }
        return "Attendance marked successfully!!!";
    }

    public MonthlyAttendanceResponse getMonthlyAttendance(long empId, int month, int year) {
        System.out.println("Attendance: " + empId + " " + month + " " + year);
        if (month < 1 || month > 12) {
            throw new IllegalArgumentException("Invalid month");
        }

        YearMonth yearMonth = YearMonth.of(year, month);
        LocalDate startDate = yearMonth.atDay(1);
        LocalDate endDate = yearMonth.atEndOfMonth();

        Employee employee = employeeRepository.findById(empId)
                .orElseThrow(() -> new RuntimeException("Employee not found"));

        long presentDays = attendanceRepository.countPresentDays(empId, startDate, endDate);

        return new MonthlyAttendanceResponse(
                employee.getEmpId(),
                employee.getEmpName(),
                employee.getDesignation(),
                month,
                year,
                Math.toIntExact(presentDays)
        );
    }

    public List<Attendance> getAllAttendance() {
        return attendanceRepository.findAll();
    }

    public Optional<Attendance> getById(Long id) {
        return attendanceRepository.findById(id);
    }

    public List<Attendance> getByEmployeeId(Long empId) {
        Optional<Employee> empOpt = employeeRepository.findById(empId);
        if (empOpt.isPresent()) {
            return attendanceRepository.findByEmployee(empOpt.get());
        }
        return List.of();
    }
}
