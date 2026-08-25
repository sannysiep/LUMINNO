<?php
session_start();
require_once 'config.php';
header('Content-Type: application/json');

if (!isset($_SESSION['email'])) {
    echo json_encode(['success' => false, 'message' => 'Not logged in']);
    exit;
}

$email = $_SESSION['email'];
$data = json_decode(file_get_contents('php://input'), true);

if (!$data || empty($data['img'])) {
    echo json_encode(['success' => false, 'message' => 'No image data']);
    exit;
}

$name   = $data['name'] ?? 'Design';
$img    = $data['img'];
$x      = intval($data['x'] ?? 120);
$y      = intval($data['y'] ?? 80);
$width  = intval($data['width'] ?? 150);
$height = intval($data['height'] ?? 150);
$ratio  = floatval($data['ratio'] ?? 1);
$type   = $data['type'] ?? 'puppet';
$id     = isset($data['id']) ? intval($data['id']) : 0;

if ($id > 0) {
    $stmt = $conn->prepare("UPDATE user_designs SET name = ?, img = ?, x = ?, y = ?, width = ?, height = ?, ratio = ? WHERE id = ? AND user_email = ?");
    $stmt->bind_param("ssiiiidis", $name, $img, $x, $y, $width, $height, $ratio, $id, $email);
    if ($stmt->execute()) {
        echo json_encode(['success' => true, 'id' => $id]);
    } else {
        echo json_encode(['success' => false, 'message' => $stmt->error]);
    }
} else {
    $stmt = $conn->prepare("INSERT INTO user_designs (user_email, design_type, name, img, x, y, width, height, ratio) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
    $stmt->bind_param("ssssiiidi", $email, $type, $name, $img, $x, $y, $width, $height, $ratio);
    if ($stmt->execute()) {
        echo json_encode(['success' => true, 'id' => $conn->insert_id]);
    } else {
        echo json_encode(['success' => false, 'message' => $stmt->error]);
    }
}
?>