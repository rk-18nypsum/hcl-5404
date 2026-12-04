package org.abes.hrmspayroll.repository;

import org.abes.hrmspayroll.*;

import java.util.Optional;

import org.abes.hrmspayroll.entity.SalaryStructure;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SalaryStructureRepository
        extends JpaRepository<SalaryStructure, Long> {

    Optional<SalaryStructure> findByEmployeeId(Long employeeId);
}