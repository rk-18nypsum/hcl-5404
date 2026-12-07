package org.abes.hrmsdatabase.controller;

import org.abes.hrmsdatabase.dto.MonthlyAttendanceResponse;
import org.abes.hrmsdatabase.entity.Attendance;
import org.abes.hrmsdatabase.service.AttendanceService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@CrossOrigin(origins = {"http://localhost:5173", "http://localhost:5173/"})
@RequestMapping("/v1/user/attendance")
public class AttendanceController {
    @Autowired
    private AttendanceService attendanceService;

    @PostMapping("/markattendance")
    public String markAttendance(@RequestBody Attendance attendance) {
        return attendanceService.markAttendance(attendance);
    }

    @GetMapping("/getall")
    public List<Attendance> getAllAttendance() {
        return attendanceService.getAllAttendance();
    }

    @GetMapping("/getbyid/{id}")
    public Attendance getById(@PathVariable Long id) {
        return attendanceService.getById(id);
    }

    @GetMapping("/getbyemp/{empid}")
    public List<Attendance> getByEmployeeId(@PathVariable Long empid) {
        return attendanceService.getByEmployeeId(empid);
    }

    @GetMapping({"/monthly/{empid}", "/employee/{empid}/monthly"})
    public MonthlyAttendanceResponse getMonthlyAttendance(
            @PathVariable Long empid,
            @RequestParam int month,
            @RequestParam int year) {
        return attendanceService.getMonthlyAttendance(empid, month, year);
    }

    @PutMapping("/update/{id}")
    public Attendance updateAttendance(@PathVariable Long id, @RequestBody Attendance attendance) {
        return attendanceService.updateAttendance(id, attendance);
    }

    @DeleteMapping("/deletebyid/{id}")
    public String deleteById(@PathVariable Long id) {
        return attendanceService.deleteById(id);
    }
}
