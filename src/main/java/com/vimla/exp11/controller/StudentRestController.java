package com.vimla.exp11.controller;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@RestController
@RequestMapping("/api/students")
@CrossOrigin(origins = "*")
public class StudentRestController {

    private final Map<Long, StudentDto> store = new ConcurrentHashMap<>();
    private final AtomicLong idGen = new AtomicLong(1);

    public static class StudentDto {
        public Long id;
        public String rollNumber;
        public String firstName;
        public String lastName;
        public String email;

        public StudentDto() {}

        public StudentDto(Long id, String rollNumber, String firstName, String lastName, String email) {
            this.id = id;
            this.rollNumber = rollNumber;
            this.firstName = firstName;
            this.lastName = lastName;
            this.email = email;
        }
    }

    // ---- Helpers ----
    private boolean rollExists(String roll, Long excludeId) {
        return store.values().stream().anyMatch(s ->
                s.rollNumber != null
                        && s.rollNumber.equalsIgnoreCase(roll)
                        && !Objects.equals(s.id, excludeId));
    }

    private Map<String, Object> err(String msg) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("error", msg);
        return m;
    }

    // ---- Endpoints ----
    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public List<StudentDto> list() {
        return store.values().stream()
                .sorted(Comparator.comparingLong(s -> s.id))
                .toList();
    }

    @GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> getOne(@PathVariable Long id) {
        StudentDto s = store.get(id);
        if (s == null) return ResponseEntity.status(404).body(err("Student not found"));
        return ResponseEntity.ok(s);
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> create(@RequestBody StudentDto input) {
        // Basic validation
        if (input.rollNumber == null || input.rollNumber.isBlank()
                || input.firstName == null || input.firstName.isBlank()
                || input.lastName == null || input.lastName.isBlank()) {
            return ResponseEntity.badRequest().body(err("rollNumber, firstName, lastName are required"));
        }
        // Unique rollNumber
        if (rollExists(input.rollNumber.trim(), null)) {
            return ResponseEntity.status(409).body(err("Roll number already exists"));
        }

        long id = idGen.getAndIncrement();
        StudentDto s = new StudentDto(
                id,
                input.rollNumber.trim(),
                input.firstName.trim(),
                input.lastName.trim(),
                input.email == null ? null : input.email.trim()
        );
        store.put(id, s);
        return ResponseEntity.status(201).body(s);
    }

    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> update(@PathVariable Long id, @RequestBody StudentDto input) {
        StudentDto existing = store.get(id);
        if (existing == null) return ResponseEntity.status(404).body(err("Student not found"));

        // Validate
        if (input.rollNumber == null || input.rollNumber.isBlank()
                || input.firstName == null || input.firstName.isBlank()
                || input.lastName == null || input.lastName.isBlank()) {
            return ResponseEntity.badRequest().body(err("rollNumber, firstName, lastName are required"));
        }
        // Unique rollNumber excluding this id
        if (rollExists(input.rollNumber.trim(), id)) {
            return ResponseEntity.status(409).body(err("Roll number already exists"));
        }

        existing.rollNumber = input.rollNumber.trim();
        existing.firstName  = input.firstName.trim();
        existing.lastName   = input.lastName.trim();
        existing.email      = (input.email == null ? null : input.email.trim());

        return ResponseEntity.ok(existing);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        StudentDto removed = store.remove(id);
        if (removed == null) return ResponseEntity.status(404).body(err("Student not found"));
        return ResponseEntity.noContent().build();
    }
}
