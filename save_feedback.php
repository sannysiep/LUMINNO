<?php
session_start();
require_once 'config.php';
header('Content-Type: application/json');

if (!isset($_SESSION['email']) || empty($_SESSION['email'])) {
    echo json_encode(['success' => false, 'message' => 'Please log in first.']);
    exit;
}

$email = $_SESSION['email'];
$input = json_decode(file_get_contents('php://input'), true);
$message = trim($input['message'] ?? '');

if ($message === '' || mb_strlen($message) < 5) {
    echo json_encode(['success' => false, 'message' => 'Message is too short.']);
    exit;
}
if (mb_strlen($message) > 2000) {
    $message = mb_substr($message, 0, 2000);
}

// Get name + username from DB
$stmt = $conn->prepare("SELECT name, username FROM users WHERE email = ? LIMIT 1");
$stmt->bind_param("s", $email);
$stmt->execute();
$user = $stmt->get_result()->fetch_assoc();
$name     = $user['name'] ?? ($_SESSION['name'] ?? 'User');
$username = $user['username'] ?? ($_SESSION['username'] ?? '');

$ins = $conn->prepare(
    "INSERT INTO feedbacks (user_email, username, name, email, message) VALUES (?, ?, ?, ?, ?)"
);
$ins->bind_param("sssss", $email, $username, $name, $email, $message);

if ($ins->execute()) {
    echo json_encode(['success' => true]);
} else {
    echo json_encode(['success' => false, 'message' => 'Database error.']);
}