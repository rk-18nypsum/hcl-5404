
package srp;

import com.abes.soliddesign.SolidDesignApplication;
import com.abes.soliddesign.srp.UserService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import static org.junit.jupiter.api.Assertions.assertThrows;

@SpringBootTest(classes = SolidDesignApplication.class)
class SrpImplementationTest {

    @Autowired
    private UserService userService;

    // Test 1: Successful user registration
    @Test
    void shouldRegisterUserSuccessfully() {

        userService.register(
                "raj@gmail.com",
                "password123"
        );
    }

    // Test 2: Reject invalid email
    @Test
    void shouldRejectInvalidEmail() {

        assertThrows(
                IllegalArgumentException.class,
                () -> userService.register(
                        "invalid-email",
                        "password123"
                )
        );
    }
}
