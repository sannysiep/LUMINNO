<?php
session_start();
require_once 'config.php';

if (!isset($_SESSION['email']) || empty($_SESSION['email'])) {
    header('Location: index.php');
    exit;
}

$DEFAULT_BG = 'https://cdn.phototourl.com/free/2026-07-02-1ca33f30-460f-4b52-85ab-0fd7c1a21fbf.jpg';
$CLEAR_BG   = 'https://cdn.phototourl.com/member/2026-07-04-eff642af-f424-4398-ac26-336e35c1dea9.png';

$email  = $_SESSION['email'];
$heroBg = $DEFAULT_BG;
$meRole = 'user';

$stmt = $conn->prepare("SELECT custom_background, background_mode, role, username FROM users WHERE email = ? LIMIT 1");
if ($stmt) {
    $stmt->bind_param("s", $email);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    if ($row) {
        if (!empty($row['custom_background'])) {
            $heroBg = $row['custom_background'];
        } elseif (($row['background_mode'] ?? '') === 'clear') {
            $heroBg = $CLEAR_BG;
        }
        $meRole = $row['role'] ?? 'user';
        if (!empty($row['username'])) {
            $_SESSION['username'] = $row['username'];
        }
    }
}

$heroBgCss = str_replace(["\\", "'", "\r", "\n"], ["\\\\", "%27", "", ""], $heroBg);
$isAdmin = (strtolower((string)$meRole) === 'admin');
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>LUMI - Community</title>
    <link rel="stylesheet" href="community.css">
    <link rel="stylesheet" href="no_fade.css">
    <script src="bg_early.js"></script>
    <style>
        /* First paint = this user's BG (no flash) */
        html, body {
            background-color: #000;
            background-image: url('<?php echo $heroBgCss; ?>');
            background-size: cover;
            background-position: center center;
            background-repeat: no-repeat;
            background-attachment: fixed;
        }
        .bg-layer {
            background-image: url('<?php echo $heroBgCss; ?>');
        }
    </style>
</head>
<body data-role="<?php echo htmlspecialchars($meRole); ?>">

<div class="bg-layer" id="bgLayer" aria-hidden="true"></div>
<div id="stage" aria-hidden="true"></div>

<div class="page">
    <a href="lakornHP.php" class="back-btn" title="Back">
        <img src="https://cdn.phototourl.com/free/2026-07-02-69a261d8-3dde-4014-bc73-028324669c15.png" alt="Back">
    </a>

    <header class="hero-center">
        <h1>Community</h1>
        <p class="sub">Share ideas · help others · grow your contribution</p>
    </header>

    <!-- Square transparent tabs ABOVE content (not fixed to viewport top) -->
    <nav class="icon-row" id="iconRow">
        <button type="button" class="icon-box active" data-panel="home" title="Home">
            <span class="ico">🏠</span><span class="lbl">Home</span>
        </button>
        <button type="button" class="icon-box" data-panel="create" title="Create">
            <span class="ico">➕</span><span class="lbl">Create</span>
        </button>
        <button type="button" class="icon-box" data-panel="inbox" title="Inbox">
            <span class="ico">📬</span><span class="lbl">Inbox</span>
            <span id="badge" class="badge" hidden>0</span>
        </button>
        <button type="button" class="icon-box" data-panel="chat" title="Chat">
            <span class="ico">💬</span><span class="lbl">Chat</span>
        </button>
        <button type="button" class="icon-box" data-panel="profile" title="Profile">
            <span class="ico">👤</span><span class="lbl">Profile</span>
        </button>
    </nav>

    <main class="main">
        <!-- Pinned admin announcements -->
        <div id="announceList" class="announce-list"></div>

        <section id="panel-home" class="panel active">
            <div class="search-row" id="homeSearchRow">
                <input type="search" id="postSearch" placeholder="Search posts or @username…" autocomplete="off">
                <button type="button" id="searchBtn" class="btn-primary">Search</button>
                <button type="button" id="clearSearchBtn" class="btn-ghost" hidden>Clear</button>
            </div>
            <div id="feed" class="feed"></div>
            <div id="detail" class="detail" hidden></div>
        </section>

        <section id="panel-create" class="panel">
            <h2>Create a post</h2>
            <div class="card">
                <label>Title</label>
                <input type="text" id="postTitle" maxlength="300" placeholder="Title">
                <label>Body</label>
                <textarea id="postBody" rows="6" placeholder="Write your post…"></textarea>
                <label>Image (optional)</label>
                <div class="file-row">
                    <label for="postImage" class="file-btn">Choose image</label>
                    <input type="file" id="postImage" accept="image/*">
                    <span class="file-name" id="postImageName">No file chosen</span>
                </div>
                <p id="createMsg" class="msg"></p>
                <button type="button" id="publishBtn" class="btn-primary">Publish</button>
            </div>

            <?php if ($isAdmin): ?>
            <h2 style="margin-top:28px;">Admin · Pin announcement</h2>
            <div class="card">
                <p class="hint">Pinned at the top for everyone (scam warnings, news, etc.). Only admins can post these.</p>
                <label>Announcement title</label>
                <input type="text" id="annTitle" maxlength="200" placeholder="⚠ Beware of scams">
                <label>Message</label>
                <textarea id="annBody" rows="4" placeholder="Details…"></textarea>
                <p id="annMsg" class="msg"></p>
                <button type="button" id="annPublishBtn" class="btn-primary">Pin announcement</button>
            </div>
            <?php endif; ?>
        </section>

        <section id="panel-inbox" class="panel">
            <div class="row-between">
                <h2>Inbox</h2>
                <button type="button" id="markReadBtn" class="btn-ghost">Mark all read</button>
            </div>
            <div id="notifList" class="card"></div>
        </section>

        <section id="panel-chat" class="panel">
            <div class="chat-grid">
                <aside class="chat-side card">
                    <input type="text" id="userSearch" placeholder="Find username…">
                    <div id="userResults" class="user-results"></div>
                    <div id="convList"></div>
                </aside>
                <div class="chat-main card">
                    <div id="chatHeader" class="chat-head">Select a conversation</div>
                    <div id="chatMessages" class="chat-msgs"></div>
                    <div class="chat-input-row">
                        <input type="text" id="chatInput" placeholder="Message…" disabled>
                        <button type="button" id="chatSend" class="btn-primary" disabled>Send</button>
                    </div>
                </div>
            </div>
        </section>

        <section id="panel-profile" class="panel">
            <div id="profileView" class="card"></div>
        </section>
    </main>
</div>

<script>
window.LUMI_IS_ADMIN = <?php echo $isAdmin ? 'true' : 'false'; ?>;
</script>
<script src="community.js"></script>
</body>
</html>