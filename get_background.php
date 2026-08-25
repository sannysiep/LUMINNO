<?php
session_start();
require_once 'config.php';
header('Content-Type: application/json');

if (!isset($_SESSION['email']) || empty($_SESSION['email'])) {
    echo json_encode(['customBackground' => null, 'background' => null]);
    exit;
}

$email = $_SESSION['email'];
$stmt = $conn->prepare("SELECT custom_background, background_mode FROM users WHERE email = ? LIMIT 1");
$stmt->bind_param("s", $email);
$stmt->execute();
$result = $stmt->get_result();
$row = $result->fetch_assoc();

if (!$row) {
    echo json_encode(['customBackground' => null, 'background' => null]);
    exit;
}

echo json_encode([
    'customBackground' => $row['custom_background'] ?: null,
    'background' => $row['background_mode'] ?: null
]);
?>