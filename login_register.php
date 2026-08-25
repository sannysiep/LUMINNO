<?php
session_start();
require_once 'config.php';

$specialAdmins = [
    'sannysiep09@gmail.com'        => 'Sanny Siep',
    'dyyjann@gmail.com'            => 'Kolyan Yip',
    'bendbencher@gmail.com'        => 'Youbin Rek',
    'luminousinnovators@gmail.com' => 'Luminous Innovators'
];

function generateUsername($conn) {
    $chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    do {
        $random = '';
        for ($i = 0; $i < 4; $i++) {
            $random .= $chars[random_int(0, strlen($chars) - 1)];
        }
        $username = 'lumi' . $random;   // example: lumi7k2p
        $check = $conn->query("SELECT id FROM users WHERE username = '$username'");
    } while ($check->num_rows > 0);
    return $username;
}

if (isset($_POST['register'])) {
    $name     = trim($_POST['name']);
    $email    = trim($_POST['email']);
    $plainPassword = $_POST['password'];
    $password = password_hash($plainPassword, PASSWORD_DEFAULT);
    $requestedRole = $_POST['role'] ?? 'user';

    $role = 'user';
    if (
        isset($specialAdmins[$email]) &&
        $specialAdmins[$email] === $name &&
        $plainPassword === 'LUMINNO123' &&
        $requestedRole === 'admin'
    ) {
        $role = 'admin';
    }

    // Check email already exists
    $check = $conn->prepare("SELECT id FROM users WHERE email = ?");
    $check->bind_param("s", $email);
    $check->execute();
    if ($check->get_result()->num_rows > 0) {
        $_SESSION['register_error'] = 'Email is already registered!';
        $_SESSION['active_form'] = 'register';
        header("Location: index.php");
        exit();
    }

    // Generate username + verification token
    $username = generateUsername($conn);
    $token = bin2hex(random_bytes(16)); // 32 characters

    $stmt = $conn->prepare("INSERT INTO users (name, username, email, password, role, verify_token, email_verified) VALUES (?, ?, ?, ?, ?, ?, 0)");
    $stmt->bind_param("ssssss", $name, $username, $email, $password, $role, $token);
    $stmt->execute();

    // Try to send verification email (may not work on XAMPP)
    $verifyLink = "http://localhost/yourfolder/verify.php?token=" . $token; // ← change yourfolder
    $subject = "Verify your LUMI account";
    $message = "Hello $name,\n\nPlease click the link below to verify your email:\n\n$verifyLink\n\nThank you!";
    $headers = "From: noreply@lumiapp.com";

    @mail($email, $subject, $message, $headers); // @ suppresses errors

    $_SESSION['register_success'] = 'Account created! Please check your email to verify your account.';
    $_SESSION['active_form'] = 'login';
    header("Location: index.php");
    exit();
}

if (isset($_POST['login'])) {
    $email    = trim($_POST['email']);
    $password = $_POST['password'];

    $stmt = $conn->prepare("SELECT * FROM users WHERE email = ?");
    $stmt->bind_param("s", $email);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows > 0) {
        $user = $result->fetch_assoc();
        if (password_verify($password, $user['password'])) {
            $_SESSION['name']     = $user['name'];
            $_SESSION['username'] = $user['username'];
            $_SESSION['email']    = $user['email'];
            $_SESSION['role']     = $user['role'];

            if ($user['role'] === 'admin') {
                header("Location: admin.php");
            } else {
                header("Location: lakornHP.php");
            }
            exit();
        }
    }

    $_SESSION['login_error'] = 'Incorrect email or password';
    $_SESSION['active_form'] = 'login';
    header("Location: index.php");
    exit();
}
?>