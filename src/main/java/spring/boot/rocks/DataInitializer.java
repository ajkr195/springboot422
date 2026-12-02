package spring.boot.rocks;

import java.util.List;
import java.util.Set;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class DataInitializer {

	@Bean
    CommandLineRunner initDatabase(AppUserRepository userRepository, RoleRepository roleRepository, PasswordEncoder encoder) {
        return args -> {
            Role adminRole = roleRepository.findByNameIgnoreCase("ADMIN")
                    .orElseGet(() -> roleRepository.save(new Role("ADMIN")));
            Role editorRole = roleRepository.findByNameIgnoreCase("EDITOR")
                    .orElseGet(() -> roleRepository.save(new Role("EDITOR")));
            Role userRole = roleRepository.findByNameIgnoreCase("USER")
                    .orElseGet(() -> roleRepository.save(new Role("USER")));

            if (userRepository.count() == 0) {
                String defaultPass = encoder.encode("password123");
                List<AppUser> seedUsers = List.of(
                    new AppUser("Alice", "Admin", "admin@example.com", 34, defaultPass, Set.of(adminRole, editorRole, userRole), "ENABLED"),
                    new AppUser("Eddie", "Editor", "editor@example.com", 29, defaultPass, Set.of(editorRole, userRole), "ENABLED"),
                    new AppUser("Una", "User", "user@example.com", 25, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Bob", "Pending", "pending@example.com", 31, defaultPass, Set.of(userRole), "DISABLED"),
                    new AppUser("Charlie", "Brown", "charlie@example.com", 22, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Diana", "Prince", "diana@example.com", 30, defaultPass, Set.of(editorRole), "ENABLED"),
                    new AppUser("Evan", "Wright", "evan@example.com", 41, defaultPass, Set.of(userRole), "DISABLED"),
                    new AppUser("Fiona", "Gallagher", "fiona@example.com", 27, defaultPass, Set.of(editorRole,userRole), "ENABLED"),
                    new AppUser("George", "Miller", "george@example.com", 38, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Hannah", "Abbott", "hannah@example.com", 24, defaultPass, Set.of(userRole), "DISABLED"),
                    new AppUser("Ian", "Malcolm", "ian@example.com", 45, defaultPass, Set.of(editorRole, userRole), "ENABLED"),
                    new AppUser("Julia", "Roberts", "julia@example.com", 33, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Kevin", "Hart", "kevin@example.com", 36, defaultPass, Set.of(editorRole,userRole), "ENABLED"),
                    new AppUser("Liam", "Neeson", "liam@example.com", 52, defaultPass, Set.of(userRole), "DISABLED"),

                    new AppUser("Alice", "Admin", "admin2@example.com", 34, defaultPass, Set.of(editorRole,userRole), "ENABLED"),
                    new AppUser("Eddie", "Editor", "editor2@example.com", 29, defaultPass, Set.of(editorRole,userRole), "ENABLED"),
                    new AppUser("Una", "User", "user2@example.com", 25, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Bob", "Pending", "pending2@example.com", 31, defaultPass, Set.of(userRole), "DISABLED"),
                    new AppUser("Charlie", "Brown", "charlie2@example.com", 22, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Diana", "Prince", "diana2@example.com", 30, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Evan", "Wright", "evan2@example.com", 41, defaultPass, Set.of(userRole), "DISABLED"),
                    new AppUser("Fiona", "Gallagher", "fiona2@example.com", 27, defaultPass, Set.of(editorRole,userRole), "ENABLED"),
                    new AppUser("George", "Miller", "george2@example.com", 38, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Hannah", "Abbott", "hannah2@example.com", 24, defaultPass, Set.of(editorRole,userRole), "DISABLED"),
                    new AppUser("Ian", "Malcolm", "ian2@example.com", 45, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Julia", "Roberts", "julia2@example.com", 33, defaultPass, Set.of(editorRole,userRole), "ENABLED"),
                    new AppUser("Kevin", "Hart", "kevin2@example.com", 36, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Liam", "Neeson", "liam2@example.com", 52, defaultPass, Set.of(editorRole,userRole), "DISABLED"),
                    
                    new AppUser("Alice", "Admin", "admin3@example.com", 34, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Eddie", "Editor", "editor3@example.com", 29, defaultPass, Set.of(editorRole), "ENABLED"),
                    new AppUser("Una", "User", "user3@example.com", 25, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Bob", "Pending", "pending3@example.com", 31, defaultPass, Set.of(userRole), "DISABLED"),
                    new AppUser("Charlie", "Brown", "charlie3@example.com", 22, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Diana", "Prince", "diana3@example.com", 30, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Evan", "Wright", "evan3@example.com", 41, defaultPass, Set.of(adminRole,userRole), "DISABLED"),
                    new AppUser("Fiona", "Gallagher", "fiona3@example.com", 27, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("George", "Miller", "george3@example.com", 38, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Hannah", "Abbott", "hannah3@example.com", 24, defaultPass, Set.of(userRole), "DISABLED"),
                    new AppUser("Ian", "Malcolm", "ian3@example.com", 45, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Julia", "Roberts", "julia3@example.com", 33, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Kevin", "Hart", "kevin3@example.com", 36, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Liam", "Neeson", "liam3@example.com", 52, defaultPass, Set.of(userRole), "DISABLED"),

                    new AppUser("Alice", "Admin", "admin4@example.com", 34, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Eddie", "Editor", "editor4@example.com", 29, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Una", "User", "user4@example.com", 25, defaultPass, Set.of(adminRole,userRole), "ENABLED"),
                    new AppUser("Bob", "Pending", "pending4@example.com", 31, defaultPass, Set.of(userRole), "DISABLED"),
                    new AppUser("Charlie", "Brown", "charlie4@example.com", 22, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Diana", "Prince", "diana4@example.com", 30, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Evan", "Wright", "evan4@example.com", 41, defaultPass, Set.of(adminRole,userRole), "DISABLED"),
                    new AppUser("Fiona", "Gallagher", "fiona4@example.com", 27, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("George", "Miller", "george4@example.com", 38, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Hannah", "Abbott", "hannah4@example.com", 24, defaultPass, Set.of(userRole), "DISABLED"),
                    new AppUser("Ian", "Malcolm", "ian4@example.com", 45, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Julia", "Roberts", "julia4@example.com", 33, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Kevin", "Hart", "kevin4@example.com", 36, defaultPass, Set.of(userRole), "ENABLED"),
                    new AppUser("Liam", "Neeson", "liam4@example.com", 52, defaultPass, Set.of(adminRole,userRole), "DISABLED")
                
                	);
                userRepository.saveAll(seedUsers);
            }
        };
    }
}
