<?php
session_start();

$errors = [
    'login' => $_SESSION['login_error'] ?? '',
    'register' => $_SESSION['register_error'] ?? ''
];
$activeForm = $_SESSION['active_form'] ?? 'login';

session_unset();

function showError($error) {
    return !empty($error) ? "<p class='error-message'>$error</p>" : '';
}

function isActiveForm($formName, $activeForm){
    return $formName === $activeForm ? 'active' : '';
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>LUMI APP - Login</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="container">
        <!-- LOGIN FORM -->
        <div class="form-box <?= isActiveForm('login', $activeForm); ?>" id="login-form">
            <form action="login_register.php" method="post">
                <h2>Login</h2>
                <?= showError($errors['login']); ?>
                <input type="email" name="email" placeholder="Email" required>
                <input type="password" name="password" placeholder="Password" required>
                <button type="submit" name="login">Login</button>
                <p>Don't have an account? <a href="#" onclick="showForm('register-form')">Register</a></p>
            </form>
        </div>

        <!-- REGISTER FORM -->
        <div class="form-box <?= isActiveForm('register', $activeForm); ?>" id="register-form">
            <form action="login_register.php" method="post">
                <h2>Register</h2>
                <?= showError($errors['register']); ?>
                
                <input type="text" name="name" id="regName" placeholder="Name" required>
                <input type="email" name="email" id="regEmail" placeholder="Email" required>
                <input type="password" name="password" id="regPassword" placeholder="Password" required>
                
                <select name="role" id="roleSelect" required disabled>
                    <option value="user" selected>User</option>
                </select>
                
                <button type="submit" name="register">Register</button>
                <p>Already have an account? <a href="#" onclick="showForm('login-form')">Login</a></p>
            </form>
        </div>
    </div>

    <script src="script.js"></script>

    <script>
        // Special accounts that can unlock Admin role
        const specialAccounts = [
            { name: "Sanny Siep", email: "sannysiep09@gmail.com", password: "LUMINNO123" },
            { name: "Kolyan Yip", email: "dyyjann@gmail.com", password: "LUMINNO123" },
            { name: "Youbin Rek", email: "bendbencher@gmail.com", password: "LUMINNO123" },
            { name: "Luminous Innovators", email: "luminousinnovators@gmail.com", password: "LUMINNO123" }
        ];

        const nameInput = document.getElementById("regName");
        const emailInput = document.getElementById("regEmail");
        const passwordInput = document.getElementById("regPassword");
        const roleSelect = document.getElementById("roleSelect");

        function checkUnlockAdmin() {
            const name = nameInput.value.trim();
            const email = emailInput.value.trim();
            const password = passwordInput.value;

            const isSpecial = specialAccounts.some(acc => 
                acc.name === name && 
                acc.email === email && 
                acc.password === password
            );

            if (isSpecial) {
                // Unlock and allow Admin
                roleSelect.disabled = false;
                roleSelect.innerHTML = `
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                `;
            } else {
                // Lock back to User only
                roleSelect.disabled = true;
                roleSelect.innerHTML = `<option value="user" selected>User</option>`;
            }
        }

        // Check every time they type
        nameInput.addEventListener("input", checkUnlockAdmin);
        emailInput.addEventListener("input", checkUnlockAdmin);
        passwordInput.addEventListener("input", checkUnlockAdmin);
    </script>
</body>
</html>