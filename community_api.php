<?php
session_start();
require_once 'config.php';
header('Content-Type: application/json');

if (!isset($_SESSION['email']) || empty($_SESSION['email'])) {
    echo json_encode(['success' => false, 'message' => 'Not logged in']);
    exit;
}

$meEmail = $_SESSION['email'];
$meName  = $_SESSION['username'] ?? $_SESSION['name'] ?? 'user';
$meRole  = $_SESSION['role'] ?? 'user';

$stmt = $conn->prepare("SELECT username, name, role, contribution_score, bio, pronouns, profile_pic, joined_at FROM users WHERE email = ? LIMIT 1");
$stmt->bind_param("s", $meEmail);
$stmt->execute();
$me = $stmt->get_result()->fetch_assoc();
if (!$me) {
    echo json_encode(['success' => false, 'message' => 'User not found']);
    exit;
}
$meUsername = $me['username'] ?: $meName;
$meRole = $me['role'] ?? 'user';

$action = $_GET['action'] ?? '';
$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) $input = [];
if (empty($action) && isset($input['action'])) $action = $input['action'];

function notify($conn, $toEmail, $fromUsername, $type, $message, $postId = null) {
    if (!$toEmail) return;
    $stmt = $conn->prepare("INSERT INTO community_notifications (user_email, from_username, type, message, related_post_id) VALUES (?, ?, ?, ?, ?)");
    $stmt->bind_param("ssssi", $toEmail, $fromUsername, $type, $message, $postId);
    $stmt->execute();
}

function bumpContribution($conn, $email, $delta) {
    if ($delta == 0 || !$email) return;
    $stmt = $conn->prepare("UPDATE users SET contribution_score = GREATEST(0, contribution_score + ?) WHERE email = ?");
    $stmt->bind_param("is", $delta, $email);
    $stmt->execute();
}

// FEED list + single post detail
if ($action === 'feed') {
    $forceId = intval($_GET['post_id'] ?? 0);

    if ($forceId > 0) {
        $stmt = $conn->prepare("SELECT * FROM community_posts WHERE status = 'approved' AND id = ? LIMIT 1");
        $stmt->bind_param("i", $forceId);
        $stmt->execute();
        $post = $stmt->get_result()->fetch_assoc();
        if (!$post) {
            echo json_encode(['success' => true, 'post' => null]);
            exit;
        }
        $rid = intval($post['id']);
        $rstmt = $conn->prepare("SELECT reaction FROM community_reactions WHERE user_email = ? AND target_type = 'post' AND target_id = ?");
        $rstmt->bind_param("si", $meEmail, $rid);
        $rstmt->execute();
        $myReact = $rstmt->get_result()->fetch_assoc();
        $post['my_reaction'] = $myReact ? $myReact['reaction'] : null;
        $post['id'] = $rid;

        $cstmt = $conn->prepare("SELECT c.*,
            (SELECT reaction FROM community_reactions WHERE user_email = ? AND target_type = 'comment' AND target_id = c.id AND reaction IN ('like','dislike') LIMIT 1) AS my_vote,
            (SELECT reaction FROM community_reactions WHERE user_email = ? AND target_type = 'comment' AND target_id = c.id AND reaction = 'helpful' LIMIT 1) AS my_helpful
            FROM community_comments c WHERE c.post_id = ? ORDER BY c.helpful DESC, c.likes DESC, c.created_at ASC");
        $cstmt->bind_param("ssi", $meEmail, $meEmail, $rid);
        $cstmt->execute();
        $comments = [];
        $cres = $cstmt->get_result();
        while ($row = $cres->fetch_assoc()) {
            $row['id'] = intval($row['id']);
            $row['helpful'] = intval($row['helpful'] ?? 0);
            $row['my_reaction'] = $row['my_vote'] ?: null;
            $row['my_helpful'] = $row['my_helpful'] ? 'helpful' : null;
            unset($row['my_vote']);
            $comments[] = $row;
        }
        $post['comments'] = $comments;
        echo json_encode(['success' => true, 'post' => $post]);
        exit;
    }

    // list feed (optional search) — partial / multi-word: any word match in title, body, or username
    $q = trim($_GET['q'] ?? '');
    if ($q !== '') {
        $words = preg_split('/\s+/', $q, -1, PREG_SPLIT_NO_EMPTY);
        $words = array_slice($words, 0, 8); // safety cap
        if (!$words) {
            $stmt = $conn->prepare("SELECT id, user_email, username, title, body, image_data, likes, dislikes, comment_count, created_at FROM community_posts WHERE status = 'approved' ORDER BY id DESC LIMIT 50");
        } else {
            $conds = [];
            $params = [];
            $types = '';
            foreach ($words as $w) {
                $like = '%' . $w . '%';
                $conds[] = '(title LIKE ? OR body LIKE ? OR username LIKE ?)';
                $params[] = $like;
                $params[] = $like;
                $params[] = $like;
                $types .= 'sss';
            }
            // OR between words so "scam warning" finds posts with either word
            $sql = "SELECT id, user_email, username, title, body, image_data, likes, dislikes, comment_count, created_at FROM community_posts WHERE status = 'approved' AND (" . implode(' OR ', $conds) . ") ORDER BY id DESC LIMIT 50";
            $stmt = $conn->prepare($sql);
            $stmt->bind_param($types, ...$params);
        }
    } else {
        $stmt = $conn->prepare("SELECT id, user_email, username, title, body, image_data, likes, dislikes, comment_count, created_at FROM community_posts WHERE status = 'approved' ORDER BY id DESC LIMIT 50");
    }
    $stmt->execute();
    $res = $stmt->get_result();
    $posts = [];
    while ($row = $res->fetch_assoc()) {
        $pid = intval($row['id']);
        $row['id'] = $pid;
        // top comment
        $tc = $conn->prepare("SELECT id, username, body, likes, dislikes, helpful FROM community_comments WHERE post_id = ? ORDER BY helpful DESC, likes DESC, created_at ASC LIMIT 1");
        $tc->bind_param("i", $pid);
        $tc->execute();
        $top = $tc->get_result()->fetch_assoc();
        $row['top_comment'] = $top ?: null;
        // trim body for list
        $row['body_preview'] = mb_substr($row['body'], 0, 180);
        unset($row['image_data']); // keep list light; detail loads full
        $posts[] = $row;
    }
    echo json_encode(['success' => true, 'posts' => $posts]);
    exit;
}

if ($action === 'create_post') {
    $title = trim($input['title'] ?? '');
    $body  = trim($input['body'] ?? '');
    $image = $input['image'] ?? null;
    if ($title === '' || $body === '') {
        echo json_encode(['success' => false, 'message' => 'Title and body are required']);
        exit;
    }
    if (strlen($title) > 300) $title = substr($title, 0, 300);
    if ($image && strpos($image, 'data:image/') !== 0) $image = null;
    $status = 'approved';
    $stmt = $conn->prepare("INSERT INTO community_posts (user_email, username, title, body, image_data, status) VALUES (?, ?, ?, ?, ?, ?)");
    $stmt->bind_param("ssssss", $meEmail, $meUsername, $title, $body, $image, $status);
    if ($stmt->execute()) {
        echo json_encode(['success' => true, 'id' => $conn->insert_id, 'status' => $status]);
    } else {
        echo json_encode(['success' => false, 'message' => $stmt->error]);
    }
    exit;
}

if ($action === 'react') {
    $targetType = $input['target_type'] ?? '';
    $targetId   = intval($input['target_id'] ?? 0);
    $reaction   = $input['reaction'] ?? '';

    if ($targetType === 'post') {
        if (!in_array($reaction, ['like', 'dislike', 'none'], true) || $targetId <= 0) {
            echo json_encode(['success' => false, 'message' => 'Invalid']);
            exit;
        }
        $prev = null;
        $stmt = $conn->prepare("SELECT reaction FROM community_reactions WHERE user_email = ? AND target_type = 'post' AND target_id = ?");
        $stmt->bind_param("si", $meEmail, $targetId);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        if ($row) $prev = $row['reaction'];

        if ($prev === 'like') $conn->query("UPDATE community_posts SET likes = GREATEST(0, likes - 1) WHERE id = $targetId");
        if ($prev === 'dislike') $conn->query("UPDATE community_posts SET dislikes = GREATEST(0, dislikes - 1) WHERE id = $targetId");

        $del = $conn->prepare("DELETE FROM community_reactions WHERE user_email = ? AND target_type = 'post' AND target_id = ?");
        $del->bind_param("si", $meEmail, $targetId);
        $del->execute();

        if ($reaction !== 'none') {
            $ins = $conn->prepare("INSERT INTO community_reactions (user_email, target_type, target_id, reaction) VALUES (?, 'post', ?, ?)");
            $ins->bind_param("sis", $meEmail, $targetId, $reaction);
            $ins->execute();
            if ($reaction === 'like') $conn->query("UPDATE community_posts SET likes = likes + 1 WHERE id = $targetId");
            if ($reaction === 'dislike') $conn->query("UPDATE community_posts SET dislikes = dislikes + 1 WHERE id = $targetId");
        }
        $q = $conn->query("SELECT likes, dislikes FROM community_posts WHERE id = $targetId");
        $rr = $q ? $q->fetch_assoc() : ['likes'=>0,'dislikes'=>0];
        echo json_encode(['success' => true, 'my_reaction' => $reaction === 'none' ? null : $reaction, 'likes' => intval($rr['likes']), 'dislikes' => intval($rr['dislikes'])]);
        exit;
    }

    // comment vote (like/dislike) — no contribution
    if ($targetType === 'comment' && in_array($reaction, ['like', 'dislike', 'none'], true)) {
        if ($targetId <= 0) {
            echo json_encode(['success' => false, 'message' => 'Invalid']);
            exit;
        }
        $prev = null;
        $stmt = $conn->prepare("SELECT reaction FROM community_reactions WHERE user_email = ? AND target_type = 'comment' AND target_id = ? AND reaction IN ('like','dislike')");
        $stmt->bind_param("si", $meEmail, $targetId);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        if ($row) $prev = $row['reaction'];

        if ($prev === 'like') $conn->query("UPDATE community_comments SET likes = GREATEST(0, likes - 1) WHERE id = $targetId");
        if ($prev === 'dislike') $conn->query("UPDATE community_comments SET dislikes = GREATEST(0, dislikes - 1) WHERE id = $targetId");

        $del = $conn->prepare("DELETE FROM community_reactions WHERE user_email = ? AND target_type = 'comment' AND target_id = ? AND reaction IN ('like','dislike')");
        $del->bind_param("si", $meEmail, $targetId);
        $del->execute();

        if ($reaction !== 'none') {
            $ins = $conn->prepare("INSERT INTO community_reactions (user_email, target_type, target_id, reaction) VALUES (?, 'comment', ?, ?)");
            $ins->bind_param("sis", $meEmail, $targetId, $reaction);
            @$ins->execute();
            if ($reaction === 'like') $conn->query("UPDATE community_comments SET likes = likes + 1 WHERE id = $targetId");
            if ($reaction === 'dislike') $conn->query("UPDATE community_comments SET dislikes = dislikes + 1 WHERE id = $targetId");
        }
        $q = $conn->query("SELECT likes, dislikes FROM community_comments WHERE id = $targetId");
        $rr = $q ? $q->fetch_assoc() : ['likes'=>0,'dislikes'=>0];
        echo json_encode(['success' => true, 'my_reaction' => $reaction === 'none' ? null : $reaction, 'likes' => intval($rr['likes']), 'dislikes' => intval($rr['dislikes'])]);
        exit;
    }

    // comment helpful — contribution once per post
    if ($targetType === 'comment' && in_array($reaction, ['helpful', 'none'], true)) {
        if ($targetId <= 0) {
            echo json_encode(['success' => false, 'message' => 'Invalid']);
            exit;
        }
        $cs = $conn->prepare("SELECT user_email, post_id FROM community_comments WHERE id = ?");
        $cs->bind_param("i", $targetId);
        $cs->execute();
        $crow = $cs->get_result()->fetch_assoc();
        if (!$crow) {
            echo json_encode(['success' => false, 'message' => 'Comment not found']);
            exit;
        }
        $ownerEmail = $crow['user_email'];
        $postId = intval($crow['post_id']);

        $prev = null;
        $stmt = $conn->prepare("SELECT id FROM community_reactions WHERE user_email = ? AND target_type = 'comment_helpful' AND target_id = ?");
        $stmt->bind_param("si", $meEmail, $targetId);
        $stmt->execute();
        if ($stmt->get_result()->fetch_assoc()) $prev = 'helpful';

        if ($prev === 'helpful') {
            $conn->query("UPDATE community_comments SET helpful = GREATEST(0, helpful - 1) WHERE id = $targetId");
        }
        $del = $conn->prepare("DELETE FROM community_reactions WHERE user_email = ? AND target_type = 'comment_helpful' AND target_id = ?");
        $del->bind_param("si", $meEmail, $targetId);
        $del->execute();

        $awarded = false;
        if ($reaction === 'helpful') {
            $ins = $conn->prepare("INSERT INTO community_reactions (user_email, target_type, target_id, reaction) VALUES (?, 'comment_helpful', ?, 'helpful')");
            $ins->bind_param("si", $meEmail, $targetId);
            $ins->execute();
            $conn->query("UPDATE community_comments SET helpful = helpful + 1 WHERE id = $targetId");

            if ($ownerEmail && $ownerEmail !== $meEmail) {
                $check = $conn->prepare("SELECT id FROM community_post_contrib WHERE giver_email = ? AND post_id = ? LIMIT 1");
                $check->bind_param("si", $meEmail, $postId);
                $check->execute();
                if (!$check->get_result()->fetch_assoc()) {
                    $insC = $conn->prepare("INSERT INTO community_post_contrib (giver_email, post_id, receiver_email) VALUES (?, ?, ?)");
                    $insC->bind_param("sis", $meEmail, $postId, $ownerEmail);
                    if ($insC->execute()) {
                        bumpContribution($conn, $ownerEmail, 1);
                        $awarded = true;
                        notify($conn, $ownerEmail, $meUsername, 'helpful', $meUsername . ' marked your comment helpful (+1 contribution)', $postId);
                    }
                } else {
                    notify($conn, $ownerEmail, $meUsername, 'helpful', $meUsername . ' marked your comment helpful', $postId);
                }
            }
        }
        $q = $conn->query("SELECT helpful FROM community_comments WHERE id = $targetId");
        $rr = $q ? $q->fetch_assoc() : ['helpful' => 0];
        echo json_encode(['success' => true, 'my_helpful' => $reaction === 'none' ? null : 'helpful', 'helpful' => intval($rr['helpful']), 'contribution_awarded' => $awarded]);
        exit;
    }

    echo json_encode(['success' => false, 'message' => 'Invalid target']);
    exit;
}

if ($action === 'comment') {
    $postId = intval($input['post_id'] ?? 0);
    $body = trim($input['body'] ?? '');
    if ($postId <= 0 || $body === '') {
        echo json_encode(['success' => false, 'message' => 'Invalid comment']);
        exit;
    }
    $stmt = $conn->prepare("INSERT INTO community_comments (post_id, user_email, username, body) VALUES (?, ?, ?, ?)");
    $stmt->bind_param("isss", $postId, $meEmail, $meUsername, $body);
    if ($stmt->execute()) {
        $cid = $conn->insert_id;
        $conn->query("UPDATE community_posts SET comment_count = comment_count + 1 WHERE id = $postId");
        $ps = $conn->prepare("SELECT user_email FROM community_posts WHERE id = ?");
        $ps->bind_param("i", $postId);
        $ps->execute();
        $prow = $ps->get_result()->fetch_assoc();
        if ($prow && $prow['user_email'] !== $meEmail) {
            notify($conn, $prow['user_email'], $meUsername, 'comment', $meUsername . ' commented on your post', $postId);
        }
        echo json_encode(['success' => true, 'comment' => [
            'id' => $cid, 'post_id' => $postId, 'username' => $meUsername, 'body' => $body,
            'likes' => 0, 'dislikes' => 0, 'helpful' => 0, 'my_reaction' => null,
            'created_at' => date('Y-m-d H:i:s')
        ]]);
    } else {
        echo json_encode(['success' => false, 'message' => $stmt->error]);
    }
    exit;
}

if ($action === 'notifications') {
    $stmt = $conn->prepare("SELECT * FROM community_notifications WHERE user_email = ? ORDER BY created_at DESC LIMIT 50");
    $stmt->bind_param("s", $meEmail);
    $stmt->execute();
    $res = $stmt->get_result();
    $list = [];
    while ($row = $res->fetch_assoc()) {
        $row['id'] = intval($row['id']);
        $list[] = $row;
    }
    echo json_encode(['success' => true, 'notifications' => $list]);
    exit;
}

if ($action === 'mark_notifications_read') {
    $stmt = $conn->prepare("UPDATE community_notifications SET is_read = 1 WHERE user_email = ?");
    $stmt->bind_param("s", $meEmail);
    $stmt->execute();
    echo json_encode(['success' => true]);
    exit;
}

if ($action === 'mark_one_read') {
    $nid = intval($input['id'] ?? 0);
    if ($nid > 0) {
        $stmt = $conn->prepare("UPDATE community_notifications SET is_read = 1 WHERE id = ? AND user_email = ?");
        $stmt->bind_param("is", $nid, $meEmail);
        $stmt->execute();
    }
    echo json_encode(['success' => true]);
    exit;
}

if ($action === 'chat_list') {
    $sql = "SELECT 
        CASE WHEN from_email = ? THEN to_email ELSE from_email END AS partner_email,
        CASE WHEN from_email = ? THEN to_username ELSE from_username END AS partner_username,
        MAX(created_at) AS last_at,
        SUM(CASE WHEN to_email = ? AND is_read = 0 THEN 1 ELSE 0 END) AS unread
      FROM community_messages
      WHERE from_email = ? OR to_email = ?
      GROUP BY partner_email, partner_username
      ORDER BY last_at DESC";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("sssss", $meEmail, $meEmail, $meEmail, $meEmail, $meEmail);
    $stmt->execute();
    $res = $stmt->get_result();
    $list = [];
    while ($row = $res->fetch_assoc()) $list[] = $row;
    echo json_encode(['success' => true, 'conversations' => $list]);
    exit;
}

if ($action === 'user_search') {
    $q = trim($_GET['q'] ?? $input['q'] ?? '');
    if (strlen($q) < 1) {
        echo json_encode(['success' => true, 'users' => []]);
        exit;
    }
    $like = '%' . $q . '%';
    $stmt = $conn->prepare("SELECT username, email FROM users WHERE username LIKE ? AND email != ? LIMIT 15");
    $stmt->bind_param("ss", $like, $meEmail);
    $stmt->execute();
    $res = $stmt->get_result();
    $users = [];
    while ($row = $res->fetch_assoc()) $users[] = ['username' => $row['username'], 'email' => $row['email']];
    echo json_encode(['success' => true, 'users' => $users]);
    exit;
}

if ($action === 'chat_thread') {
    $partner = trim($_GET['with'] ?? $input['with'] ?? '');
    if ($partner === '') {
        echo json_encode(['success' => false, 'message' => 'Missing partner']);
        exit;
    }
    $ustmt = $conn->prepare("SELECT email, username FROM users WHERE username = ? OR email = ? LIMIT 1");
    $ustmt->bind_param("ss", $partner, $partner);
    $ustmt->execute();
    $partnerRow = $ustmt->get_result()->fetch_assoc();
    if (!$partnerRow) {
        echo json_encode(['success' => false, 'message' => 'User not found']);
        exit;
    }
    $pEmail = $partnerRow['email'];
    $pUser = $partnerRow['username'];
    $stmt = $conn->prepare(
        "SELECT id, from_email, to_email, from_username, to_username, body, is_read, created_at
         FROM community_messages
         WHERE (from_email = ? AND to_email = ?) OR (from_email = ? AND to_email = ?)
         ORDER BY created_at ASC LIMIT 200"
    );
    $stmt->bind_param("ssss", $meEmail, $pEmail, $pEmail, $meEmail);
    $stmt->execute();
    $res = $stmt->get_result();
    $msgs = [];
    while ($row = $res->fetch_assoc()) {
        $row['mine'] = ($row['from_email'] === $meEmail);
        $msgs[] = $row;
    }
    $mark = $conn->prepare("UPDATE community_messages SET is_read = 1 WHERE to_email = ? AND from_email = ?");
    $mark->bind_param("ss", $meEmail, $pEmail);
    $mark->execute();
    echo json_encode(['success' => true, 'partner_username' => $pUser, 'partner_email' => $pEmail, 'messages' => $msgs]);
    exit;
}

if ($action === 'chat_send') {
    $to = trim($input['to'] ?? '');
    $body = trim($input['body'] ?? '');
    if ($to === '' || $body === '') {
        echo json_encode(['success' => false, 'message' => 'Missing data']);
        exit;
    }
    $ustmt = $conn->prepare("SELECT email, username FROM users WHERE username = ? OR email = ? LIMIT 1");
    $ustmt->bind_param("ss", $to, $to);
    $ustmt->execute();
    $partnerRow = $ustmt->get_result()->fetch_assoc();
    if (!$partnerRow) {
        echo json_encode(['success' => false, 'message' => 'User not found']);
        exit;
    }
    $pEmail = $partnerRow['email'];
    $pUser = $partnerRow['username'];
    $stmt = $conn->prepare("INSERT INTO community_messages (from_email, to_email, from_username, to_username, body) VALUES (?, ?, ?, ?, ?)");
    $stmt->bind_param("sssss", $meEmail, $pEmail, $meUsername, $pUser, $body);
    if ($stmt->execute()) {
        notify($conn, $pEmail, $meUsername, 'message', $meUsername . ' sent you a message', null);
        echo json_encode(['success' => true, 'id' => $conn->insert_id]);
    } else {
        echo json_encode(['success' => false, 'message' => $stmt->error]);
    }
    exit;
}

if ($action === 'profile') {
    $who = trim($_GET['user'] ?? $input['user'] ?? '');
    if ($who === '') $who = $meUsername;
    $stmt = $conn->prepare("SELECT username, name, bio, pronouns, profile_pic, joined_at, contribution_score, email FROM users WHERE username = ? OR email = ? LIMIT 1");
    $stmt->bind_param("ss", $who, $who);
    $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc();
    if (!$user) {
        echo json_encode(['success' => false, 'message' => 'User not found']);
        exit;
    }
    $email = $user['email'];
    $pstmt = $conn->prepare("SELECT id, title, body, likes, dislikes, comment_count, created_at, status FROM community_posts WHERE user_email = ? AND status = 'approved' ORDER BY created_at DESC LIMIT 30");
    $pstmt->bind_param("s", $email);
    $pstmt->execute();
    $posts = [];
    $pres = $pstmt->get_result();
    while ($row = $pres->fetch_assoc()) $posts[] = $row;
    unset($user['email']);
    $user['is_me'] = ($email === $meEmail);
    $user['posts'] = $posts;
    $user['joined'] = !empty($user['joined_at']) ? date('F Y', strtotime($user['joined_at'])) : 'Recently';
    $user['contribution_score'] = intval($user['contribution_score']);
    echo json_encode(['success' => true, 'profile' => $user]);
    exit;
}

if ($action === 'me') {
    echo json_encode([
        'success' => true,
        'username' => $meUsername,
        'role' => $meRole,
        'contribution_score' => intval($me['contribution_score'] ?? 0)
    ]);
    exit;
}


// ---------- ANNOUNCEMENTS (admin pin) ----------
if ($action === 'announcements') {
    $res = $conn->query("SELECT * FROM community_announcements WHERE is_active = 1 ORDER BY id DESC LIMIT 20");
    $list = [];
    if ($res) {
        while ($row = $res->fetch_assoc()) {
            $row['id'] = intval($row['id']);
            $list[] = $row;
        }
    }
    echo json_encode(['success' => true, 'announcements' => $list, 'is_admin' => (strtolower((string)$meRole) === 'admin')]);
    exit;
}

if ($action === 'announce_create') {
    if (strtolower((string)$meRole) !== 'admin') {
        echo json_encode(['success' => false, 'message' => 'Admins only']);
        exit;
    }
    $title = trim($input['title'] ?? '');
    $body  = trim($input['body'] ?? '');
    if ($title === '' || $body === '') {
        echo json_encode(['success' => false, 'message' => 'Title and message required']);
        exit;
    }
    $stmt = $conn->prepare("INSERT INTO community_announcements (admin_email, admin_username, title, body, is_active) VALUES (?, ?, ?, ?, 1)");
    $stmt->bind_param("ssss", $meEmail, $meUsername, $title, $body);
    if ($stmt->execute()) {
        echo json_encode(['success' => true, 'id' => $conn->insert_id]);
    } else {
        echo json_encode(['success' => false, 'message' => $stmt->error]);
    }
    exit;
}

if ($action === 'announce_unpin') {
    if (strtolower((string)$meRole) !== 'admin') {
        echo json_encode(['success' => false, 'message' => 'Admins only']);
        exit;
    }
    $id = intval($input['id'] ?? 0);
    if ($id <= 0) {
        echo json_encode(['success' => false, 'message' => 'Invalid']);
        exit;
    }
    $stmt = $conn->prepare("UPDATE community_announcements SET is_active = 0 WHERE id = ?");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    echo json_encode(['success' => true]);
    exit;
}


echo json_encode(['success' => false, 'message' => 'Unknown action']);
?>