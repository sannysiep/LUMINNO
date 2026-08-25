<?php
session_start();
require_once 'config.php';
header('Content-Type: application/json');

if (!isset($_SESSION['email']) || empty($_SESSION['email'])) {
    echo json_encode(['success' => false, 'message' => 'Not logged in']);
    exit;
}

$meEmail = $_SESSION['email'];
$stmt = $conn->prepare("SELECT username, role FROM users WHERE email = ? LIMIT 1");
$stmt->bind_param("s", $meEmail);
$stmt->execute();
$me = $stmt->get_result()->fetch_assoc();

if (!$me || strtolower((string)$me['role']) !== 'admin') {
    echo json_encode(['success' => false, 'message' => 'Admins only']);
    exit;
}

$meUsername = $me['username'] ?? 'admin';
$action = $_GET['action'] ?? '';
$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) $input = [];
if (empty($action) && isset($input['action'])) $action = $input['action'];

// List feedbacks
if ($action === 'feedbacks') {
    $res = $conn->query("SELECT * FROM feedbacks ORDER BY created_at DESC LIMIT 100");
    $list = [];
    if ($res) {
        while ($row = $res->fetch_assoc()) {
            $row['id'] = intval($row['id']);
            $list[] = $row;
        }
    }
    echo json_encode(['success' => true, 'feedbacks' => $list]);
    exit;
}

// Mark one feedback read
if ($action === 'feedback_read') {
    $id = intval($input['id'] ?? 0);
    if ($id > 0) {
        $s = $conn->prepare("UPDATE feedbacks SET is_read = 1 WHERE id = ?");
        $s->bind_param("i", $id);
        $s->execute();
    }
    echo json_encode(['success' => true]);
    exit;
}

// Mark all feedbacks read
if ($action === 'feedback_mark_all') {
    $conn->query("UPDATE feedbacks SET is_read = 1");
    echo json_encode(['success' => true]);
    exit;
}

// Remove post + notify user with reason
if ($action === 'remove_post') {
    $id = intval($input['id'] ?? 0);
    $reason = trim($input['reason'] ?? '');
    if ($id <= 0 || $reason === '') {
        echo json_encode(['success' => false, 'message' => 'Invalid data']);
        exit;
    }

    $ps = $conn->prepare("SELECT user_email, username, title FROM community_posts WHERE id = ? LIMIT 1");
    $ps->bind_param("i", $id);
    $ps->execute();
    $post = $ps->get_result()->fetch_assoc();
    if (!$post) {
        echo json_encode(['success' => false, 'message' => 'Post not found']);
        exit;
    }

    // Soft-delete: mark as removed (keeps history) OR hard delete
    $del = $conn->prepare("UPDATE community_posts SET status = 'removed' WHERE id = ?");
    $del->bind_param("i", $id);
    $del->execute();

    // Notify the author
    $msg = 'Your post "' . mb_substr($post['title'], 0, 80) . '" was removed by an admin. Reason: ' . $reason;
    $n = $conn->prepare(
        "INSERT INTO community_notifications (user_email, from_username, type, message, related_post_id)
         VALUES (?, ?, 'moderation', ?, NULL)"
    );
    $n->bind_param("sss", $post['user_email'], $meUsername, $msg);
    $n->execute();

    echo json_encode(['success' => true]);
    exit;
}

// Reply to feedback + notify user
if ($action === 'feedback_reply') {
    $id = intval($input['id'] ?? 0);
    $reply = trim($input['reply'] ?? '');
    if ($id <= 0 || $reply === '') {
        echo json_encode(['success' => false, 'message' => 'Invalid data']);
        exit;
    }
    if (function_exists('mb_strlen') && mb_strlen($reply) > 2000) {
        $reply = mb_substr($reply, 0, 2000);
    } elseif (strlen($reply) > 2000) {
        $reply = substr($reply, 0, 2000);
    }

    $ps = $conn->prepare("SELECT user_email, username, message FROM feedbacks WHERE id = ? LIMIT 1");
    if (!$ps) {
        echo json_encode(['success' => false, 'message' => 'DB error: ' . $conn->error]);
        exit;
    }
    $ps->bind_param("i", $id);
    $ps->execute();
    $fb = $ps->get_result()->fetch_assoc();
    if (!$fb) {
        echo json_encode(['success' => false, 'message' => 'Feedback not found']);
        exit;
    }
    if (empty($fb['user_email'])) {
        echo json_encode(['success' => false, 'message' => 'Feedback has no user email']);
        exit;
    }

    // Ensure reply columns exist (auto-add if missing)
    $colCheck = $conn->query("SHOW COLUMNS FROM feedbacks LIKE 'admin_reply'");
    if (!$colCheck || $colCheck->num_rows === 0) {
        $conn->query("ALTER TABLE feedbacks ADD COLUMN admin_reply TEXT NULL");
        $conn->query("ALTER TABLE feedbacks ADD COLUMN replied_at DATETIME NULL");
        $conn->query("ALTER TABLE feedbacks ADD COLUMN replied_by VARCHAR(100) NULL");
    }

    // Re-read so we see current admin_reply
    $ps2 = $conn->prepare("SELECT user_email, username, message, admin_reply FROM feedbacks WHERE id = ? LIMIT 1");
    if ($ps2) {
        $ps2->bind_param("i", $id);
        $ps2->execute();
        $fb2 = $ps2->get_result()->fetch_assoc();
        if ($fb2) $fb = $fb2;
    }
    if (!empty(trim((string)($fb['admin_reply'] ?? '')))) {
        echo json_encode(['success' => false, 'message' => 'This feedback already has a reply and cannot be edited.']);
        exit;
    }

    $upd = $conn->prepare("UPDATE feedbacks SET admin_reply = ?, replied_at = NOW(), replied_by = ?, is_read = 1 WHERE id = ?");
    if (!$upd) {
        echo json_encode(['success' => false, 'message' => 'Could not prepare reply update: ' . $conn->error . ' (need admin_reply columns on feedbacks)']);
        exit;
    }
    $upd->bind_param("ssi", $reply, $meUsername, $id);
    if (!$upd->execute()) {
        echo json_encode(['success' => false, 'message' => 'Could not save reply: ' . $upd->error]);
        exit;
    }

    // Notify the user in community Inbox
    $preview = function_exists('mb_substr') ? mb_substr($reply, 0, 200) : substr($reply, 0, 200);
    $msg = 'Admin replied to your feedback: ' . $preview;
    $notified = false;
    $n = $conn->prepare(
        "INSERT INTO community_notifications (user_email, from_username, type, message, related_post_id)
         VALUES (?, ?, 'feedback_reply', ?, NULL)"
    );
    if ($n) {
        $n->bind_param("sss", $fb['user_email'], $meUsername, $msg);
        $notified = $n->execute();
    }
    if (!$notified) {
        $n2 = $conn->prepare(
            "INSERT INTO community_notifications (user_email, from_username, type, message)
             VALUES (?, ?, 'feedback_reply', ?)"
        );
        if ($n2) {
            $n2->bind_param("sss", $fb['user_email'], $meUsername, $msg);
            $n2->execute();
        }
    }

    echo json_encode(['success' => true, 'message' => 'Reply saved and user notified']);
    exit;
}

echo json_encode(['success' => false, 'message' => 'Unknown action']);