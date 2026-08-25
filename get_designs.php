<?php
session_start();
require_once 'config.php';
header('Content-Type: application/json');

if (!isset($_SESSION['email']) || empty($_SESSION['email'])) {
    echo json_encode([]);
    exit;
}

$email = $_SESSION['email'];
$type  = isset($_GET['type']) ? trim($_GET['type']) : 'puppet';

// Only allow known design types (keeps pages isolated)
$allowed = ['puppet', 'background'];
if (!in_array($type, $allowed, true)) {
    $type = 'puppet';
}

// Strict filter: only this user's designs of this type
$stmt = $conn->prepare(
    "SELECT id, name, img, x, y, width, height, ratio
     FROM user_designs
     WHERE user_email = ? AND design_type = ?
     ORDER BY id ASC"
);
$stmt->bind_param("ss", $email, $type);
$stmt->execute();
$result = $stmt->get_result();

$designs = [];
while ($row = $result->fetch_assoc()) {
    $row['id'] = intval($row['id']);
    $row['x'] = intval($row['x']);
    $row['y'] = intval($row['y']);
    $row['width'] = intval($row['width']);
    $row['height'] = intval($row['height']);
    $row['ratio'] = floatval($row['ratio']);
    $designs[] = $row;
}

echo json_encode($designs);
?>