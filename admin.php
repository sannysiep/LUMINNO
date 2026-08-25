<?php
session_start();
require_once 'config.php';

if (!isset($_SESSION['email']) || empty($_SESSION['email'])) {
    header('Location: index.php');
    exit;
}

$email = $_SESSION['email'];
$stmt = $conn->prepare("SELECT * FROM users WHERE email = ? LIMIT 1");
$stmt->bind_param("s", $email);
$stmt->execute();
$user = $stmt->get_result()->fetch_assoc();

if (!$user || strtolower((string)$user['role']) !== 'admin') {
    header('Location: lakornHP.php');
    exit;
}

$name        = htmlspecialchars($user['name'] ?? 'Admin');
$username    = htmlspecialchars($user['username'] ?? '');
$bio         = htmlspecialchars($user['bio'] ?? '');
$pronouns    = htmlspecialchars($user['pronouns'] ?? '');
$profile_pic = !empty($user['profile_pic']) ? 'uploads/' . $user['profile_pic'] : '';
$joined      = !empty($user['joined_at']) ? date('F Y', strtotime($user['joined_at'])) : 'Recently';

$profileError   = $_SESSION['profile_error'] ?? '';
$profileSuccess = $_SESSION['profile_success'] ?? '';
unset($_SESSION['profile_error'], $_SESSION['profile_success']);

// Admin always uses the fixed default background (cannot change)
$DEFAULT_BG = 'https://cdn.phototourl.com/free/2026-07-02-1ca33f30-460f-4b52-85ab-0fd7c1a21fbf.jpg';
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>LUMINNO Admin</title>
    <link rel="stylesheet" href="admin.css">
    <style>
        html, body {
            background-color: #0c0a0b;
            background-image: url('<?php echo $DEFAULT_BG; ?>');
            background-size: cover;
            background-position: center center;
            background-repeat: no-repeat;
            background-attachment: fixed;
        }
    </style>
</head>
<body>
<div class="sidebar" id="sidebar">
    <div class="sidebar-header">
        <h2 class="logo-text">LUMINNO<br><small>(Admin)</small></h2>
        <button class="toggle-arrow" id="toggleArrow" onclick="toggleSidebar()">≪</button>
    </div>

    <nav class="sidebar-nav">
        <button type="button" class="nav-item active" data-panel="feedbacks" title="Feedbacks">
            <span class="nav-ico">📬</span>
            <span class="nav-text">Feedbacks</span>
            <span id="fbBadge" class="badge" hidden>0</span>
        </button>
        <button type="button" class="nav-item" data-panel="community" title="Community">
            <span class="nav-ico">💬</span>
            <span class="nav-text">Community</span>
        </button>
    </nav>

    <div class="sidebar-footer">
        <div class="profile" id="profileBtn">
            <div class="profile-avatar">
                <?php if ($profile_pic && file_exists($profile_pic)): ?>
                    <img src="<?= $profile_pic ?>" alt="Avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">
                <?php else: ?>
                    <?= strtoupper(substr($name, 0, 1)) ?>
                <?php endif; ?>
            </div>
            <div class="profile-info">
                <div class="profile-name"><?= $name ?></div>
                <div class="profile-email">@<?= $username ?></div>
            </div>
        </div>
        <a href="logout.php" class="logout-link">Log out</a>
    </div>
</div>

<div class="main-content" id="mainContent">
    <!-- FEEDBACKS PANEL -->
    <section id="panel-feedbacks" class="panel active">
        <header class="page-header">
            <h1>User Feedbacks</h1>
            <button type="button" id="markAllRead" class="btn-ghost">Mark all read</button>
        </header>
        <div id="feedbackList" class="feedback-list">
            <p class="empty">Loading…</p>
        </div>
    </section>

    <!-- COMMUNITY PANEL (admin) -->
    <section id="panel-community" class="panel">
        <header class="page-header">
            <h1>Community (Admin)</h1>
        </header>

        <div class="card" style="margin-bottom:18px;">
            <h3 style="margin-top:0;">Pin announcement</h3>
            <p class="hint">Pinned at the top for everyone (scam warnings, news, etc.).</p>
            <label>Title</label>
            <input type="text" id="annTitle" maxlength="200" placeholder="⚠ Beware of scams">
            <label>Message</label>
            <textarea id="annBody" rows="3" placeholder="Details…"></textarea>
            <p id="annMsg" class="msg"></p>
            <button type="button" id="annPublishBtn" class="btn-primary">Pin announcement</button>
        </div>

        <div id="announceList" class="announce-list"></div>

        <div class="search-row">
            <input type="search" id="postSearch" placeholder="Search posts…">
            <button type="button" id="searchBtn" class="btn-primary">Search</button>
            <button type="button" id="clearSearchBtn" class="btn-ghost" hidden>Clear</button>
        </div>
        <div id="feed" class="feed"></div>
        <div id="detail" class="detail" hidden></div>
    </section>
</div>

<!-- Feedback detail popup -->
<div id="fbModal" class="modal">
    <div class="modal-content">
        <div class="modal-header">
            <h2>Feedback</h2>
            <button type="button" class="close-btn" id="fbClose">×</button>
        </div>
        <div id="fbDetail"></div>
        <hr style="border-color:rgba(255,255,255,0.1);margin:16px 0;">
        <div id="fbReplySection">
            <label>Reply to user</label>
            <textarea id="fbReplyText" rows="3" placeholder="Thank you for your feedback! …"></textarea>
            <p id="fbReplyMsg" class="msg"></p>
            <button type="button" id="fbReplyBtn" class="btn-primary">Send reply</button>
        </div>
    </div>
</div>

<!-- Remove post reason popup -->
<div id="removeModal" class="modal">
    <div class="modal-content">
        <div class="modal-header">
            <h2>Remove post</h2>
            <button type="button" class="close-btn" id="removeClose">×</button>
        </div>
        <p class="hint">The user will be notified with this reason.</p>
        <label>Reason</label>
        <textarea id="removeReason" rows="4" placeholder="Why is this post being removed?"></textarea>
        <p id="removeMsg" class="msg"></p>
        <button type="button" id="removeConfirm" class="btn-danger">Remove & notify user</button>
    </div>
</div>

<script>
window.LUMI_IS_ADMIN = true;
</script>
<script src="admin.js"></script>
</body>
</html>