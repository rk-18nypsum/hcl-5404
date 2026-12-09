
package com.abes.basicmockito;

import com.abes.basicmockito.Entity.Student;
import com.abes.basicmockito.Repository.StudentRepository;
import com.abes.basicmockito.Service.StudentService;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.mockito.Mockito.when;
import static org.junit.jupiter.api.Assertions.*;

@ExtendWith(MockitoExtension.class)
class BasicMockitoApplicationTests {

    @Mock
    StudentRepository studentRepository;

    @InjectMocks
    StudentService studentService;

    @Test
    void testAddStudent() {

        // Create Student Object
        Student student = new Student("Rahul", "rahul@gmail.com");

        // Mock Repository Behaviour
        when(studentRepository.save(student))
                .thenReturn(student);

        // Call Service Method
        Student result = studentService.saveStudent(student);

        // Assertions
        assertNotNull(result);
        assertEquals("Rahul", result.getName());
        assertEquals("rahul@gmail.com", result.getEmail());
    }

    @Test
    void testGetStudentById() {

        // 1. Create Student Object
        Student student = new Student(
                1L,
                "Rahul",
                "rahul@gmail.com",
                "Java",
                22
        );

        // 2. Mock Repository Behaviour
        when(studentRepository.findById(1L))
                .thenReturn(Optional.of(student));

        // 3. Call Service Method
        Student result = studentService.getStudentById(1L);

        // 4. Verify Result
        assertNotNull(result);
        assertEquals(1L, result.getId());
        assertEquals("Rahul", result.getName());
        assertEquals("rahul@gmail.com", result.getEmail());
        assertEquals("Java", result.getCourse());
        assertEquals(22, result.getAge());

    }

}
