package spring.boot.rocks;


import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;

@Service
public class AppUserService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "firstName", "lastName", "email", "age", "status");

    private final AppUserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;

    public AppUserService(AppUserRepository userRepository, RoleRepository roleRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public UserResponse registerUser(UserRegistrationRequest req) {
        if (userRepository.existsByEmailIgnoreCase(req.email().trim())) {
            throw new IllegalArgumentException("email:Email address is already registered");
        }

        Role defaultUserRole = roleRepository.findByNameIgnoreCase("USER")
                .orElseThrow(() -> new IllegalStateException("Default USER role not initialized"));

        AppUser user = new AppUser();
        user.setFirstName(req.firstName().trim());
        user.setLastName(req.lastName().trim());
        user.setEmail(req.email().trim().toLowerCase());
        user.setAge(req.age());
        user.setPassword(passwordEncoder.encode(req.password()));
        user.setRoles(new HashSet<>(Set.of(defaultUserRole)));
        user.setStatus("DISABLED");

        return UserResponse.fromEntity(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public PageResponse<UserResponse> getUsers(
            int page,
            int size,
            String sortBy,
            String sortDir,
            String search,
            String status,
            String role
    ) {
        String validSortField = ALLOWED_SORT_FIELDS.contains(sortBy) ? sortBy : "id";
        Sort.Direction direction = "desc".equalsIgnoreCase(sortDir) ? Sort.Direction.DESC : Sort.Direction.ASC;
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50), Sort.by(direction, validSortField));

        Specification<AppUser> spec = (root, query, cb) -> {
            if (query != null) {
                query.distinct(true);
            }
            List<Predicate> predicates = new ArrayList<>();

            if (search != null && !search.isBlank()) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                Predicate firstNameMatch = cb.like(cb.lower(root.get("firstName")), pattern);
                Predicate lastNameMatch = cb.like(cb.lower(root.get("lastName")), pattern);
                Predicate emailMatch = cb.like(cb.lower(root.get("email")), pattern);
                predicates.add(cb.or(firstNameMatch, lastNameMatch, emailMatch));
            }

            if (status != null && !status.isBlank() && !status.equalsIgnoreCase("ALL")) {
                predicates.add(cb.equal(cb.upper(root.get("status")), status.trim().toUpperCase()));
            }

            if (role != null && !role.isBlank() && !role.equalsIgnoreCase("ALL")) {
                Join<AppUser, Role> rolesJoin = root.join("roles", JoinType.LEFT);
                predicates.add(cb.equal(cb.upper(rolesJoin.get("name")), role.trim().toUpperCase()));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<UserResponse> resultPage = userRepository.findAll(spec, pageable).map(UserResponse::fromEntity);

        return new PageResponse<>(
                resultPage.getContent(),
                resultPage.getNumber(),
                resultPage.getSize(),
                resultPage.getTotalElements(),
                resultPage.getTotalPages(),
                resultPage.isFirst(),
                resultPage.isLast()
        );
    }

    @Transactional(readOnly = true)
    public UserResponse getUserById(Long id) {
        AppUser user = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found with ID: " + id));
        return UserResponse.fromEntity(user);
    }

    @Transactional
    public UserResponse updateUserDetails(Long id, UserUpdateRequest req) {
        AppUser user = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found with ID: " + id));

        if (userRepository.existsByEmailIgnoreCaseAndIdNot(req.email().trim(), id)) {
            throw new IllegalArgumentException("email:Email address is already used by another user");
        }

        Set<Role> resolvedRoles = new HashSet<>();
        for (String roleName : req.roles()) {
            Role found = roleRepository.findByNameIgnoreCase(roleName.trim())
                    .orElseThrow(() -> new IllegalArgumentException("roles:Invalid role '" + roleName + "'"));
            resolvedRoles.add(found);
        }

        user.setFirstName(req.firstName().trim());
        user.setLastName(req.lastName().trim());
        user.setEmail(req.email().trim().toLowerCase());
        user.setAge(req.age());
        user.setRoles(resolvedRoles);

        return UserResponse.fromEntity(userRepository.save(user));
    }

    @Transactional
    public UserResponse updateUserStatus(Long id, String newStatus) {
        if (!"ENABLED".equalsIgnoreCase(newStatus) && !"DISABLED".equalsIgnoreCase(newStatus)) {
            throw new IllegalArgumentException("status:Status must be ENABLED or DISABLED");
        }

        AppUser user = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found with ID: " + id));

        user.setStatus(newStatus.toUpperCase());
        return UserResponse.fromEntity(userRepository.save(user));
    }
}