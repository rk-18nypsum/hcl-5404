package org.abes.hrmspayroll.controller;

import feign.FeignException;
import feign.Request;
import feign.RequestTemplate;
import org.abes.hrmspayroll.entity.Payroll;
import org.abes.hrmspayroll.entity.SalaryStructure;
import org.abes.hrmspayroll.service.PayrollService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(PayrollController.class)
class PayrollControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private PayrollService payrollService;

    @Test
    void structureAndHistoryEndpointsWork() throws Exception {
        SalaryStructure structure = new SalaryStructure();
        structure.setId(1L);
        structure.setEmployeeId(115L);
        structure.setBasicSalary(new BigDecimal("65000.00"));
        structure.setHra(new BigDecimal("2300.00"));

        when(payrollService.addSalaryStructure(any(SalaryStructure.class))).thenReturn(structure);
        when(payrollService.getSalaryStructure(115L)).thenReturn(structure);

        mockMvc.perform(post("/api/payroll/structure")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"employeeId\":115,\"basicSalary\":65000,\"hra\":2300}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.employeeId").value(115))
                .andExpect(jsonPath("$.basicSalary").value(65000.00));

        mockMvc.perform(get("/api/payroll/structure/115"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hra").value(2300.00));

        Payroll payroll = new Payroll();
        payroll.setId(3L);
        payroll.setEmployeeId(115L);
        payroll.setMonth(12);
        payroll.setYear(2026);
        payroll.setPresentDays(22);
        payroll.setNetSalary(new BigDecimal("59224.00"));
        when(payrollService.getPayrollHistory(115L)).thenReturn(List.of(payroll));

        mockMvc.perform(get("/api/payroll/history/115"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].netSalary").value(59224.00));
    }

    @Test
    void exceptionHandlerTranslatesDomainAndFeignErrors() throws Exception {
        when(payrollService.getSalaryStructure(999L))
                .thenThrow(new NoSuchElementException("Salary structure not found"));

        mockMvc.perform(get("/api/payroll/structure/999"))
                .andExpect(status().isNotFound())
                .andExpect(content().string("Salary structure not found"));

        when(payrollService.calculateSalaryFromAttendance(115L, 12, 2026, 25))
                .thenThrow(new IllegalArgumentException("Payroll already calculated for this month"));

        mockMvc.perform(post("/api/payroll/calculate-from-attendance")
                        .param("empId", "115")
                        .param("month", "12")
                        .param("year", "2026")
                        .param("totalWorkingDays", "25"))
                .andExpect(status().isBadRequest())
                .andExpect(content().string("Payroll already calculated for this month"));

        Request dummyReq = Request.create(
                Request.HttpMethod.GET,
                "http://hrmsDatabase/v1/user/attendance/monthly/404",
                Map.of(),
                null,
                new RequestTemplate()
        );
        when(payrollService.calculateSalaryFromAttendance(404L, 12, 2026, 25))
                .thenThrow(new FeignException.NotFound(
                        "Not found",
                        dummyReq,
                        "Employee not found with id: 404".getBytes(StandardCharsets.UTF_8),
                        Map.of()
                ));

        mockMvc.perform(post("/api/payroll/calculate-from-attendance")
                        .param("empId", "404")
                        .param("month", "12")
                        .param("year", "2026")
                        .param("totalWorkingDays", "25"))
                .andExpect(status().isNotFound())
                .andExpect(content().string("Employee not found with id: 404"));
    }
}
