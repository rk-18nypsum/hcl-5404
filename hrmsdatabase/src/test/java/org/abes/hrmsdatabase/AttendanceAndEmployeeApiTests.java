package org.abes.hrmsdatabase;

import org.abes.hrmsdatabase.controller.AttendanceController;
import org.abes.hrmsdatabase.controller.EmployeeController;
import org.abes.hrmsdatabase.dto.MonthlyAttendanceResponse;
import org.abes.hrmsdatabase.entity.Attendance;
import org.abes.hrmsdatabase.entity.Employee;
import org.abes.hrmsdatabase.repository.AttendanceRepository;
import org.abes.hrmsdatabase.repository.EmployeeRepository;
import org.abes.hrmsdatabase.service.AttendanceService;
import org.abes.hrmsdatabase.service.EmployeeService;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AttendanceAndEmployeeApiTests {

    @Nested
    @ExtendWith(MockitoExtension.class)
    class ServiceUnitTests {

        @Mock
        private AttendanceRepository attendanceRepository;

        @Mock
        private EmployeeRepository employeeRepository;

        @InjectMocks
        private AttendanceService attendanceService;

        @InjectMocks
        private EmployeeService employeeService;

        @Test
        void markAttendanceRejectsMissingEmployeeId() {
            Attendance att = new Attendance();
            att.setAttendancedate(LocalDate.of(2026, 12, 4));

            IllegalArgumentException ex = assertThrows(
                    IllegalArgumentException.class,
                    () -> attendanceService.markAttendance(att)
            );
            assertEquals("Employee ID is required", ex.getMessage());
            verifyNoInteractions(attendanceRepository);
        }

        @Test
        void markAttendanceRejectsMissingDate() {
            Employee emp = new Employee();
            emp.setEmpId(1L);
            Attendance att = new Attendance();
            att.setEmployee(emp);

            IllegalArgumentException ex = assertThrows(
                    IllegalArgumentException.class,
                    () -> attendanceService.markAttendance(att)
            );
            assertEquals("Attendance date is required", ex.getMessage());
            verifyNoInteractions(attendanceRepository);
        }

        @Test
        void markAttendanceRejectsUnknownEmployee() {
            Employee emp = new Employee();
            emp.setEmpId(99L);
            Attendance att = new Attendance();
            att.setEmployee(emp);
            att.setAttendancedate(LocalDate.of(2026, 12, 4));

            when(employeeRepository.findById(99L)).thenReturn(Optional.empty());

            NoSuchElementException ex = assertThrows(
                    NoSuchElementException.class,
                    () -> attendanceService.markAttendance(att)
            );
            assertEquals("Employee not found with id: 99", ex.getMessage());
            verify(attendanceRepository, never()).save(any());
        }

        @Test
        void markAttendanceAttachesManagedEmployeeAndClearsId() {
            Employee inputEmp = new Employee();
            inputEmp.setEmpId(1L);
            Attendance att = new Attendance(
                    55L,
                    inputEmp,
                    LocalDate.of(2026, 12, 4),
                    LocalDateTime.of(2026, 12, 4, 9, 30),
                    LocalDateTime.of(2026, 12, 4, 18, 0),
                    "Present"
            );
            Employee managedEmp = new Employee(1L, "Rahul", "SDE", "Java", "r@example.com", "secret");
            when(employeeRepository.findById(1L)).thenReturn(Optional.of(managedEmp));

            String result = attendanceService.markAttendance(att);

            assertEquals("Attendance marked successfully!!!", result);
            ArgumentCaptor<Attendance> captor = ArgumentCaptor.forClass(Attendance.class);
            verify(attendanceRepository).save(captor.capture());
            assertNull(captor.getValue().getAttendanceId());
            assertSame(managedEmp, captor.getValue().getEmployee());
        }

        @Test
        void deleteEmployeeClearsAttendanceFirst() {
            when(employeeRepository.existsById(1L)).thenReturn(true);

            String result = employeeService.deletebyid(1L);

            assertEquals("Done", result);
            var inOrder = inOrder(attendanceRepository, employeeRepository);
            inOrder.verify(attendanceRepository).deleteByEmployee_EmpId(1L);
            inOrder.verify(employeeRepository).deleteById(1L);
        }

        @Test
        void createNewEmployeeClearsIncomingEmpId() {
            Employee emp = new Employee(999L, "Rahul", "SDE", "Java", "r@example.com", "pw");

            String result = employeeService.createNewEmployee(emp);

            assertEquals("Employee is added succsessfuly", result);
            assertNull(emp.getEmpId());
            verify(employeeRepository).save(emp);
        }

        @Test
        void verificationHandlesNullEmpIdSafely() {
            Employee emp = new Employee();
            emp.setPassword("secret");

            assertEquals("Employee data missing", employeeService.verification(emp));
        }

        @Test
        void deleteAllClearsAttendanceBeforeEmployees() {
            assertEquals("Done", employeeService.deleteall());

            var inOrder = inOrder(attendanceRepository, employeeRepository);
            inOrder.verify(attendanceRepository).deleteAll();
            inOrder.verify(employeeRepository).deleteAll();
        }

        @Test
        void getMonthlyAttendanceComputesPresentDaysAndValidatesInputs() {
            assertThrows(IllegalArgumentException.class,
                    () -> attendanceService.getMonthlyAttendance(1L, 13, 2026));

            Employee emp = new Employee(1L, "Rahul", "SDE", "Java", "r@example.com", "pw");
            when(employeeRepository.findById(1L)).thenReturn(Optional.of(emp));
            when(attendanceRepository.countPresentDays(
                    1L, LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31)))
                    .thenReturn(18L);

            MonthlyAttendanceResponse res = attendanceService.getMonthlyAttendance(1L, 12, 2026);
            assertEquals(1L, res.getEmpId());
            assertEquals("Rahul", res.getEmpName());
            assertEquals(18, res.getPresentDays());
        }

        @Test
        void updateAndDeleteAttendanceValidateExistence() {
            Employee emp = new Employee(1L, "Rahul", "SDE", "Java", "r@example.com", "pw");
            Attendance existing = new Attendance(
                    10L, emp, LocalDate.of(2026, 12, 4),
                    LocalDateTime.of(2026, 12, 4, 9, 0), null, "In");
            when(attendanceRepository.findById(10L)).thenReturn(Optional.of(existing));
            when(attendanceRepository.save(any(Attendance.class))).thenAnswer(inv -> inv.getArgument(0));

            Attendance patch = new Attendance();
            patch.setOutTime(LocalDateTime.of(2026, 12, 4, 18, 0));
            patch.setComment("Done");

            Attendance updated = attendanceService.updateAttendance(10L, patch);
            assertEquals(LocalDateTime.of(2026, 12, 4, 18, 0), updated.getOutTime());
            assertEquals("Done", updated.getComment());

            when(attendanceRepository.existsById(99L)).thenReturn(false);
            assertThrows(NoSuchElementException.class, () -> attendanceService.deleteById(99L));
        }
    }

    @Nested
    @WebMvcTest({EmployeeController.class, AttendanceController.class})
    class ControllerMockMvcTests {

        @Autowired
        private MockMvc mockMvc;

        @MockitoBean
        private EmployeeService employeeService;

        @MockitoBean
        private AttendanceService attendanceService;

        @Test
        void markAttendanceAcceptsAliasesAndReturnsOk() throws Exception {
            when(attendanceService.markAttendance(any(Attendance.class)))
                    .thenReturn("Attendance marked successfully!!!");

            String json = """
                    {
                      "employee": { "empid": 1 },
                      "attendanceDate": "2026-12-04",
                      "inTime": "2026-12-04T09:30:00",
                      "outTime": "2026-12-04T18:00:00",
                      "comment": "Present"
                    }
                    """;

            mockMvc.perform(post("/v1/user/attendance/markattendance")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(json))
                    .andExpect(status().isOk())
                    .andExpect(content().string("Attendance marked successfully!!!"));

            ArgumentCaptor<Attendance> captor = ArgumentCaptor.forClass(Attendance.class);
            verify(attendanceService).markAttendance(captor.capture());
            assertEquals(1L, captor.getValue().getEmployee().getEmpId());
            assertEquals(LocalDate.of(2026, 12, 4), captor.getValue().getAttendancedate());
        }

        @Test
        void markAttendanceReturns400OnValidationErrorAnd404WhenEmployeeMissing() throws Exception {
            when(attendanceService.markAttendance(any(Attendance.class)))
                    .thenThrow(new IllegalArgumentException("Attendance date is required"))
                    .thenThrow(new NoSuchElementException("Employee not found with id: 99"));

            mockMvc.perform(post("/v1/user/attendance/markattendance")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"employee\":{\"empId\":1}}"))
                    .andExpect(status().isBadRequest())
                    .andExpect(content().string("Attendance date is required"));

            mockMvc.perform(post("/v1/user/attendance/markattendance")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"employee\":{\"empId\":99},\"attendancedate\":\"2026-12-04\"}"))
                    .andExpect(status().isNotFound())
                    .andExpect(content().string("Employee not found with id: 99"));
        }

        @Test
        void getMonthlyAttendanceReturnsDto() throws Exception {
            MonthlyAttendanceResponse dto = new MonthlyAttendanceResponse(1L, "Rahul", "SDE", 12, 2026, 20);
            when(attendanceService.getMonthlyAttendance(1L, 12, 2026)).thenReturn(dto);

            mockMvc.perform(get("/v1/user/attendance/monthly/1")
                            .param("month", "12")
                            .param("year", "2026"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.empId").value(1))
                    .andExpect(jsonPath("$.empName").value("Rahul"))
                    .andExpect(jsonPath("$.presentDays").value(20));
        }

        @Test
        void updateAndDeleteAttendanceEndpointsWork() throws Exception {
            Employee emp = new Employee(1L, "Rahul", "SDE", "Java", "r@example.com", "secret123");
            Attendance updated = new Attendance(
                    10L,
                    emp,
                    LocalDate.of(2026, 12, 4),
                    LocalDateTime.of(2026, 12, 4, 9, 30),
                    LocalDateTime.of(2026, 12, 4, 18, 15),
                    "Checked out"
            );
            when(attendanceService.updateAttendance(eq(10L), any(Attendance.class))).thenReturn(updated);
            when(attendanceService.deleteById(10L)).thenReturn("Attendance deleted successfully");

            mockMvc.perform(put("/v1/user/attendance/update/10")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"outTime\":\"2026-12-04T18:15:00\",\"comment\":\"Checked out\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.attendanceId").value(10))
                    .andExpect(jsonPath("$.comment").value("Checked out"))
                    .andExpect(content().string(not(containsString("secret123"))));

            mockMvc.perform(delete("/v1/user/attendance/deletebyid/10"))
                    .andExpect(status().isOk())
                    .andExpect(content().string("Attendance deleted successfully"));
        }

        @Test
        void employeeEndpointsHidePasswordAndSupportBothLoginModes() throws Exception {
            Employee emp = new Employee(1L, "Rahul", "SDE", "Java", "r@example.com", "secret123");
            when(employeeService.getAllEmployee()).thenReturn(List.of(emp));
            when(employeeService.getById(99L)).thenThrow(new NoSuchElementException("Employee not found with id: 99"));
            when(employeeService.login(1L, "secret123")).thenReturn("Login Successful");
            when(employeeService.verification(any(Employee.class))).thenReturn("Login Successful");
            when(employeeService.createNewEmployee(any(Employee.class))).thenReturn("Employee is added succsessfuly");

            mockMvc.perform(get("/v1/user"))
                    .andExpect(status().isOk());
            mockMvc.perform(get("/v1/user/"))
                    .andExpect(status().isOk());

            mockMvc.perform(get("/v1/user/getall"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[0].empName").value("Rahul"))
                    .andExpect(content().string(not(containsString("secret123"))));

            mockMvc.perform(get("/v1/user/getbyid/99"))
                    .andExpect(status().isNotFound())
                    .andExpect(content().string("Employee not found with id: 99"));

            mockMvc.perform(post("/v1/user/addemp")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"empName\":\"Rahul\",\"password\":\"secret123\"}"))
                    .andExpect(status().isOk());
            ArgumentCaptor<Employee> addCaptor = ArgumentCaptor.forClass(Employee.class);
            verify(employeeService).createNewEmployee(addCaptor.capture());
            assertEquals("secret123", addCaptor.getValue().getPassword());

            mockMvc.perform(post("/v1/user/login")
                            .param("empid", "1")
                            .param("password", "secret123"))
                    .andExpect(status().isOk())
                    .andExpect(content().string("Login Successful"));

            mockMvc.perform(post("/v1/user/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"empid\":1,\"password\":\"secret123\"}"))
                    .andExpect(status().isOk())
                    .andExpect(content().string("Login Successful"));

            mockMvc.perform(post("/v1/user/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"empId\":1,\"password\":\"secret123\"}"))
                    .andExpect(status().isOk())
                    .andExpect(content().string("Login Successful"));

            mockMvc.perform(post("/v1/user/login")
                            .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                            .param("empid", "1")
                            .param("password", "secret123"))
                    .andExpect(status().isOk())
                    .andExpect(content().string("Login Successful"));
        }
    }
}
