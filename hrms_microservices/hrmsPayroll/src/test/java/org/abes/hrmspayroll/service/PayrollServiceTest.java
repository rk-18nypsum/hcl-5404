package org.abes.hrmspayroll.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

import org.abes.hrmspayroll.client.AttendanceClient;
import org.abes.hrmspayroll.client.AttendanceResponse;
import org.abes.hrmspayroll.entity.Payroll;
import org.abes.hrmspayroll.entity.SalaryStructure;
import org.abes.hrmspayroll.repository.PayrollRepository;
import org.abes.hrmspayroll.repository.SalaryStructureRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class PayrollServiceTest {

    @Mock
    private SalaryStructureRepository salaryRepository;

    @Mock
    private PayrollRepository payrollRepository;

    @Mock
    private AttendanceClient attendanceClient;

    @InjectMocks
    private PayrollService payrollService;

    @Test
    void addSalaryStructure_savesValidStructure() {
        SalaryStructure structure = buildStructure(101L, "30000.00", "10000.00", "5000.00", "1800.00", "500.00");
        when(salaryRepository.findByEmployeeId(101L)).thenReturn(Optional.empty());
        when(salaryRepository.save(structure)).thenReturn(structure);

        SalaryStructure saved = payrollService.addSalaryStructure(structure);

        assertEquals(101L, saved.getEmployeeId());
        verify(salaryRepository).save(structure);
    }

    @Test
    void addSalaryStructure_throwsWhenBasicSalaryMissing() {
        SalaryStructure structure = new SalaryStructure();
        structure.setEmployeeId(101L);

        assertThrows(IllegalArgumentException.class, () -> payrollService.addSalaryStructure(structure));
    }

    @Test
    void getSalaryStructure_throwsWhenMissing() {
        when(salaryRepository.findByEmployeeId(999L)).thenReturn(Optional.empty());

        assertThrows(NoSuchElementException.class, () -> payrollService.getSalaryStructure(999L));
    }

    @Test
    void calculateSalary_computesGrossDeductionsAndNetSalary() {
        SalaryStructure structure = buildStructure(1L, "20000.00", "5000.00", "5000.00", "1800.00", "200.00");
        when(payrollRepository.findByEmployeeIdAndMonthAndYear(1L, 12, 2026)).thenReturn(Optional.empty());
        when(salaryRepository.findByEmployeeId(1L)).thenReturn(Optional.of(structure));
        when(payrollRepository.save(any(Payroll.class))).thenAnswer(inv -> inv.getArgument(0));

        Payroll payroll = payrollService.calculateSalary(1L, 12, 2026, 30, 28);

        assertEquals(new BigDecimal("30000.00"), payroll.getGrossSalary());
        assertEquals(2, payroll.getAbsentDays());
        assertEquals(new BigDecimal("2000.00"), payroll.getAbsentDeduction());
        assertEquals(new BigDecimal("26000.00"), payroll.getNetSalary());
        assertNotNull(payroll.getCalculatedAt());
    }

    @Test
    void calculateSalary_handlesNullOptionalComponents() {
        SalaryStructure structure = new SalaryStructure();
        structure.setEmployeeId(2L);
        structure.setBasicSalary(new BigDecimal("20000.00"));
        when(payrollRepository.findByEmployeeIdAndMonthAndYear(2L, 12, 2026)).thenReturn(Optional.empty());
        when(salaryRepository.findByEmployeeId(2L)).thenReturn(Optional.of(structure));
        when(payrollRepository.save(any(Payroll.class))).thenAnswer(inv -> inv.getArgument(0));

        Payroll payroll = payrollService.calculateSalary(2L, 12, 2026, 20, 20);

        assertEquals(new BigDecimal("20000.00"), payroll.getGrossSalary());
        assertEquals(new BigDecimal("20000.00"), payroll.getNetSalary());
    }

    @Test
    void calculateSalaryFromAttendance_usesAttendanceClientPresentDays() {
        SalaryStructure structure = buildStructure(5L, "15000.00", "5000.00", "0.00", "1000.00", "0.00");
        AttendanceResponse attendance = new AttendanceResponse();
        attendance.setEmployeeId(5L);
        attendance.setPresentDays(19);

        when(attendanceClient.getMonthlyAttendance(5L, 12, 2026)).thenReturn(attendance);
        when(payrollRepository.findByEmployeeIdAndMonthAndYear(5L, 12, 2026)).thenReturn(Optional.empty());
        when(salaryRepository.findByEmployeeId(5L)).thenReturn(Optional.of(structure));
        when(payrollRepository.save(any(Payroll.class))).thenAnswer(inv -> inv.getArgument(0));

        Payroll payroll = payrollService.calculateSalaryFromAttendance(5L, 12, 2026, 20);

        assertEquals(19, payroll.getPresentDays());
        assertEquals(1, payroll.getAbsentDays());
        assertEquals(new BigDecimal("18000.00"), payroll.getNetSalary());
    }

    @Test
    void getPayrollHistory_returnsListFromRepository() {
        Payroll record = new Payroll();
        record.setEmployeeId(7L);
        when(payrollRepository.findByEmployeeId(7L)).thenReturn(List.of(record));

        List<Payroll> history = payrollService.getPayrollHistory(7L);

        assertEquals(1, history.size());
        assertEquals(7L, history.get(0).getEmployeeId());
    }

    private SalaryStructure buildStructure(
            Long empId,
            String basic,
            String hra,
            String allowance,
            String pf,
            String esi) {
        SalaryStructure structure = new SalaryStructure();
        structure.setEmployeeId(empId);
        structure.setBasicSalary(new BigDecimal(basic));
        structure.setHra(new BigDecimal(hra));
        structure.setOtherAllowance(new BigDecimal(allowance));
        structure.setPf(new BigDecimal(pf));
        structure.setEsi(new BigDecimal(esi));
        return structure;
    }
}
