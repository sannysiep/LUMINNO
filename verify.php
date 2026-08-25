<?php
require_once 'config.php';

$token = $_GET['token'] ?? '';

if ($token) {
    $stmt = $conn->prepare("UPDATE users SET email_verified = 1, verify_token = NULL WHERE verify_token = ?");
    $stmt->bind_param("s", $token);
    $stmt->execute();

    if ($stmt->affected_rows > 0) {
        echo "<h2>Email verified successfully!</h2>";
        echo "<p><a href='index.php'>Go to Login</a></p>";
    } else {
        echo "<h2>Invalid or expired token.</h2>";
    }
} else {
    echo "No token provided.";
}
?>