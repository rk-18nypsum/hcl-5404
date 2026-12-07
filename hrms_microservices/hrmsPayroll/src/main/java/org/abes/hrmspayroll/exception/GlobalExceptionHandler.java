package org.abes.hrmspayroll.exception;

import feign.FeignException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.NoSuchElementException;

/**
 * Translates payroll validation, lookup, and downstream Feign errors into clear HTTP responses.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<String> handleBadRequest(IllegalArgumentException ex) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(ex.getMessage());
    }

    @ExceptionHandler(NoSuchElementException.class)
    public ResponseEntity<String> handleNotFound(NoSuchElementException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ex.getMessage());
    }

    @ExceptionHandler(FeignException.class)
    public ResponseEntity<String> handleFeignError(FeignException ex) {
        int status = ex.status();
        HttpStatus httpStatus = (status >= 400 && status < 600)
                ? HttpStatus.valueOf(status)
                : HttpStatus.BAD_GATEWAY;
        String detail = ex.contentUTF8();
        if (detail == null || detail.isBlank()) {
            detail = "Attendance service error (" + httpStatus.value() + "): " + ex.getMessage();
        }
        return ResponseEntity.status(httpStatus).body(detail);
    }
}
