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
import java.util.NoSuchElementException;

@Service
public class AttendanceService {

    @Autowired
    private AttendanceRepository attendanceRepository;

    @Autowired
    private EmployeeRepository employeeRepository;

    public String markAttendance(Attendance attendance) {
        if (attendance == null || attendance.getEmployee() == null || attendance.getEmployee().getEmpId() == null) {
            throw new IllegalArgumentException("Employee ID is required");
        }
        if (attendance.getAttendancedate() == null) {
            throw new IllegalArgumentException("Attendance date is required");
        }

        long empId = attendance.getEmployee().getEmpId();
        Employee employee = employeeRepository.findById(empId)
                .orElseThrow(() -> new NoSuchElementException("Employee not found with id: " + empId));

        attendance.setAttendanceId(null);
        attendance.setEmployee(employee);
        attendanceRepository.save(attendance);
        return "Attendance marked successfully!!!";
    }

    public MonthlyAttendanceResponse getMonthlyAttendance(long empId, int month, int year) {
        if (month < 1 || month > 12) {
            throw new IllegalArgumentException("Invalid month");
        }
        if (year < 1) {
            throw new IllegalArgumentException("Invalid year");
        }

        YearMonth yearMonth = YearMonth.of(year, month);
        LocalDate startDate = yearMonth.atDay(1);
        LocalDate endDate = yearMonth.atEndOfMonth();

        Employee employee = employeeRepository.findById(empId)
                .orElseThrow(() -> new NoSuchElementException("Employee not found with id: " + empId));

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

    public Attendance getById(Long id) {
        return attendanceRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Attendance record not found with id: " + id));
    }

    public List<Attendance> getByEmployeeId(Long empId) {
        if (!employeeRepository.existsById(empId)) {
            throw new NoSuchElementException("Employee not found with id: " + empId);
        }
        return attendanceRepository.findByEmployee_EmpId(empId);
    }

    public Attendance updateAttendance(Long id, Attendance updated) {
        if (updated == null) {
            throw new IllegalArgumentException("Attendance data is required");
        }

        Attendance existing = getById(id);

        if (updated.getEmployee() != null && updated.getEmployee().getEmpId() != null) {
            long empId = updated.getEmployee().getEmpId();
            Employee employee = employeeRepository.findById(empId)
                    .orElseThrow(() -> new NoSuchElementException("Employee not found with id: " + empId));
            existing.setEmployee(employee);
        }
        if (updated.getAttendancedate() != null) {
            existing.setAttendancedate(updated.getAttendancedate());
        }
        if (updated.getInTime() != null) {
            existing.setInTime(updated.getInTime());
        }
        if (updated.getOutTime() != null) {
            existing.setOutTime(updated.getOutTime());
        }
        if (updated.getComment() != null) {
            existing.setComment(updated.getComment());
        }

        return attendanceRepository.save(existing);
    }

    public String deleteById(Long id) {
        if (!attendanceRepository.existsById(id)) {
            throw new NoSuchElementException("Attendance record not found with id: " + id);
        }
        attendanceRepository.deleteById(id);
        return "Attendance deleted successfully";
    }
}
