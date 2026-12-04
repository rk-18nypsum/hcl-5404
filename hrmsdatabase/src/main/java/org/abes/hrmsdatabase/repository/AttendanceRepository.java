package org.abes.hrmsdatabase.repository;

import org.abes.hrmsdatabase.entity.Attendance;
import org.abes.hrmsdatabase.entity.Employee;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface AttendanceRepository extends JpaRepository<Attendance, Long> {

	List<Attendance> findByEmployee(Employee employee);

	List<Attendance> findByEmployee_EmpId(long empId);

	void deleteByEmployee_EmpId(long empId);

	@Query("""
                SELECT COUNT(DISTINCT a.attendancedate)
                FROM attendance a
                WHERE a.employee.empId = :empId
                AND a.attendancedate BETWEEN :startDate AND :endDate
            """)
	long countPresentDays(
			@Param("empId") long empId,
			@Param("startDate") LocalDate startDate,
			@Param("endDate") LocalDate endDate
	);
}