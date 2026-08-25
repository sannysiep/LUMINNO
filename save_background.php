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
$action = $data['action'] ?? '';

if ($action === 'upload') {
    $img = $data['img'] ?? '';
    if (empty($img) || strpos($img, 'data:image/') !== 0) {
        echo json_encode(['success' => false, 'message' => 'Invalid image']);
        exit;
    }
    $stmt = $conn->prepare("UPDATE users SET custom_background = ?, background_mode = NULL WHERE email = ?");
    $stmt->bind_param("ss", $img, $email);
    echo json_encode(['success' => (bool)$stmt->execute()]);
    exit;
}

if ($action === 'clear') {
    $stmt = $conn->prepare("UPDATE users SET custom_background = NULL, background_mode = 'clear' WHERE email = ?");
    $stmt->bind_param("s", $email);
    echo json_encode(['success' => (bool)$stmt->execute()]);
    exit;
}

if ($action === 'restore') {
    // Clear custom BG + mode back to default (NULL = use default image)
    $stmt = $conn->prepare("UPDATE users SET custom_background = NULL, background_mode = NULL WHERE email = ?");
    if (!$stmt) {
        echo json_encode(['success' => false, 'message' => $conn->error]);
        exit;
    }
    $stmt->bind_param("s", $email);
    $ok = $stmt->execute();
    if (!$ok) {
        $stmt2 = $conn->prepare("UPDATE users SET background_mode = NULL WHERE email = ?");
        if ($stmt2) {
            $stmt2->bind_param("s", $email);
            $stmt2->execute();
        }
        $stmt3 = $conn->prepare("UPDATE users SET custom_background = NULL WHERE email = ?");
        if ($stmt3) {
            $stmt3->bind_param("s", $email);
            $ok = $stmt3->execute();
        }
    }
    $verified = false;
    $check = $conn->prepare("SELECT custom_background, background_mode FROM users WHERE email = ? LIMIT 1");
    if ($check) {
        $check->bind_param("s", $email);
        $check->execute();
        $row = $check->get_result()->fetch_assoc();
        $verified = $row && empty($row['custom_background']) && empty($row['background_mode']);
    }
    echo json_encode([
        'success' => (bool)$ok || $verified,
        'verified' => $verified,
        'message' => ($ok || $verified) ? null : ($stmt->error ?? 'Restore failed')
    ]);
    exit;
}

echo json_encode(['success' => false, 'message' => 'Unknown action']);
?>