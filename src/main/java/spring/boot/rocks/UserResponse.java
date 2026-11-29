package spring.boot.rocks;


import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;

public record UserResponse(
    Long id,
    String firstName,
    String lastName,
    String email,
    Integer age,
    Set<String> roles,
    String status
) {
    public static UserResponse fromEntity(AppUser user) {
        Set<String> roleNames = user.getRoles().stream()
                .map(Role::getName)
                .collect(Collectors.toCollection(TreeSet::new));

        return new UserResponse(
            user.getId(),
            user.getFirstName(),
            user.getLastName(),
            user.getEmail(),
            user.getAge(),
            roleNames,
            user.getStatus()
        );
    }
}