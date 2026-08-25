<?php
session_start();
require_once 'config.php';

// Must be logged in
if (!isset($_SESSION['email'])) {
    header("Location: index.php");
    exit();
}

$email = $_SESSION['email'];

// Get user data safely
$stmt = $conn->prepare("SELECT * FROM users WHERE email = ?");
$stmt->bind_param("s", $email);
$stmt->execute();
$result = $stmt->get_result();
$user = $result->fetch_assoc();

// If user not found in database → force logout
if (!$user) {
    session_unset();
    session_destroy();
    header("Location: index.php");
    exit();
}

// Safe variables
$name        = htmlspecialchars($user['name'] ?? 'User');
$username    = htmlspecialchars($user['username'] ?? '');
$bio         = htmlspecialchars($user['bio'] ?? '');
$pronouns    = htmlspecialchars($user['pronouns'] ?? '');
$profile_pic = !empty($user['profile_pic']) ? 'uploads/' . $user['profile_pic'] : '';
$joined      = !empty($user['joined_at']) ? date('F Y', strtotime($user['joined_at'])) : 'Recently';

$profileError   = $_SESSION['profile_error'] ?? '';
$profileSuccess = $_SESSION['profile_success'] ?? '';
unset($_SESSION['profile_error'], $_SESSION['profile_success']);
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>LUMI App</title>
    <link rel="stylesheet" href="lakornHP.css">
    <link rel="stylesheet" href="no_fade.css">
    <script src="bg_early.js"></script>

<?php
$__def = 'https://cdn.phototourl.com/free/2026-07-02-1ca33f30-460f-4b52-85ab-0fd7c1a21fbf.jpg';
$__clr = 'https://cdn.phototourl.com/member/2026-07-04-eff642af-f424-4398-ac26-336e35c1dea9.png';
$__bg = $__def;
if (!empty($user['custom_background'])) {
    $__bg = $user['custom_background'];
} elseif (($user['background_mode'] ?? '') === 'clear') {
    $__bg = $__clr;
}
$__bgCss = str_replace(["\\", "'", "\r", "\n"], ["\\\\", "%27", "", ""], $__bg);
?>
<style>
/* Fixed full-viewport BG — independent of sidebar width (no shift on collapse) */
html, body {
    background-color: #0c0a0b;
    background-image: url('<?php echo $__bgCss; ?>');
    background-size: cover;
    background-position: center center;
    background-repeat: no-repeat;
    background-attachment: fixed;
}
.page-bg {
    background-image: url('<?php echo $__bgCss; ?>');
    background-size: cover;
    background-position: center center;
    background-repeat: no-repeat;
}
.hero {
    background-image: none !important;
    background-color: transparent !important;
}
</style>
</head>
<body>

<!-- Fixed background layer (does not move when sidebar opens/closes) -->
<div class="page-bg" id="pageBg" aria-hidden="true"></div>

<!-- ================= SIDEBAR ================= -->
<div class="sidebar" id="sidebar">
    <div class="sidebar-header">
        <h2 class="logo-text">LUMINNO</h2>
        <button class="toggle-arrow" id="toggleArrow" onclick="toggleSidebar()">≪</button>
    </div>

    <nav class="sidebar-nav">
        <a href="background.html" class="nav-item" title="Background">
            <img src="https://cdn.phototourl.com/free/2026-07-02-5352a4f6-c1be-46d3-9619-4479fc4b013c.png">
            <span class="nav-text">Background</span>
        </a>
        <a href="puppet.html" class="nav-item" title="Puppet">
            <img src="https://cdn.phototourl.com/free/2026-07-02-d04470bf-6d3a-4ed6-97fd-141c7e1a0d14.png">
            <span class="nav-text">Puppet</span>
        </a>
        <div class="nav-item" title="Camera">
            <img src="https://cdn.phototourl.com/free/2026-07-02-ae3b135d-d2ac-4e4a-930a-f70c4fbbcf3e.png">
            <span class="nav-text">Camera</span>
        </div>
        <div class="nav-item" title="Sound">
            <img src="https://cdn.phototourl.com/free/2026-07-02-a5ae688e-4110-4523-88b5-c3a4a438c5e7.png">
            <span class="nav-text">Sound</span>
        </div>
        <a href="lcd.html" class="nav-item" title="LCD">
            <img src="https://cdn.phototourl.com/free/2026-07-02-0fd88277-93ad-4ba9-b52b-49f14b0dbff9.png">
            <span class="nav-text">LCD</span>
        </a>
        <a href="community.php" class="nav-item" title="Community">
            <img src="https://cdn.phototourl.com/free/2026-08-18-ff25d951-b95c-4c71-97ca-4357864c8cd5.png" class="community-icon">
            <span class="nav-text">Community</span>
        </a>
        <a href="feedback.html" class="nav-item" title="Feedback">
            <img src="https://cdn.phototourl.com/free/2026-08-25-2709a956-9763-4da9-9138-c87c924af888.png">
            <span class="nav-text">Feedback</span>
        </a>
    </nav>

    <!-- PROFILE BUTTON -->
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

<!-- PROFILE MINI MENU -->
<div class="profile-menu" id="profileMenu">
    <div class="menu-item" onclick="openProfilePanel()">
        <span class="menu-icon">👤</span> Profile
    </div>
    <div class="menu-item" onclick="openSettingsPanel()">
        <span class="menu-icon">⚙️</span> Settings
    </div>
</div>

<!-- ================= MAIN CONTENT ================= -->
<div class="main-content" id="mainContent">
    <div class="hero">
        <h1>Luminous Innovators Present...</h1>
        <div id="stage"></div>

        <!-- Bottom bar: Terms & Use | About Us | © LUMINNO 2026 -->
        <footer class="home-footer">
            <button type="button" class="footer-link" id="btnTerms">Terms &amp; Use</button>
            <span class="footer-sep">|</span>
            <button type="button" class="footer-link" id="btnAbout">About Us</button>
            <span class="footer-sep">|</span>
            <span class="footer-copy">© LUMINNO 2026</span>
        </footer>
    </div>

    <!-- Terms panel (hidden until clicked) -->
    <div class="content content-panel" id="panelTerms" hidden>
        <h2>Terms &amp; Conditions</h2>
        <h3 class="legal-sub">Terms of Use</h3>
        <p>Welcome to LUMINNO App!</p>
        <p>
            These terms outline the rules and regulations for the use of the LUMINNO website.
            Your use of the website is governed by these terms of use, and by using this Site you consent to these terms of use.
            The terms of use are a legal agreement between us and can only be modified with the prior written consent of Luminous Innovators.
            Luminous Innovators reserves the right to change the terms at its discretion by changing them on this webpage of the Site.
        </p>
        <p>
            If you do not agree with any of the terms and conditions in these terms of use, you should cease using the Site immediately.
        </p>

        <h3 class="legal-sub">Project Ownership</h3>
        <p>
            LUMINNO, including software, design, graphics, logos, and other material, is owned by Luminous Innovators.
        </p>
        <p>
            Unless otherwise stated in these Terms, you may not copy, modify, distribute, sell, license, reproduce, reverse engineer,
            or create derivative works from any part of the App without our prior written permission.
        </p>
        <p>
            Any feedback, suggestions, or ideas you provide regarding the App may be used by Luminous Innovators without restriction or compensation to you.
        </p>
        <p>
            If the App contains third-party materials, those materials remain the property of their respective owners and are subject to their applicable terms and licenses.
        </p>

        <h3 class="legal-sub">User Uploads</h3>
        <p>
            Users may upload, submit, post, or otherwise provide content through the LUMINNO, including images, videos, text, or other materials.
        </p>
        <p>
            You are solely responsible for the User Content you upload. We may remove or restrict access to User Content that we reasonably believe
            violates these Terms, applicable laws, or the rights of others.
        </p>
    </div>

    <!-- About Us panel (old summary + team) -->
    <div class="content content-panel" id="panelAbout" hidden>
        <h2>Project Summary</h2>
        <p>
            The purpose of our project is to bring life into traditional Khmer tales through a combination of light, shadows and technology. Having been inspired by the classical Khmer literature and the lakhorn performances, our project employs the concept of puppet shadow play in conjunction with the use of light to depict scenes through the application of technology and in turn helps to boost their critical thinking skills and problem solving skills among others.
        </p>
        <p>
            Through a combination of puppet synchronization, camera, sounds and coding, we will try to make a traditional story into a visual representation. The purpose of this project is not only to preserve the cultural heritage of the Khmer people but also to ensure that this culture becomes even more accessible and interesting for the future generation through technology.
        </p>

        <h2>Meet Our Team</h2>

        <div class="member">
            <img src="https://cdn.phototourl.com/free/2026-07-02-42aeee0a-2bcb-4fcc-9b25-77f6b6689e59.jpg">
            <div class="text">
                <h3>Sanny Siep (Team Leader)</h3>
                <p>Hi, I am Sanny, the Robotic Design System Engineer of our team. I started my WRO journey back in 2023, where I discovered my full passion for robotics and later on engineering. My main focus is on designing and improving our robotic structure and system, ensuring that it is efficient and reliable. Through WRO, I will continue developing my problem-solving skills, creativity, and teamwork to create innovative and sustainable solutions.</p>
            </div>
        </div>

        <div class="member reverse">
            <img src="https://cdn.phototourl.com/free/2026-07-02-f4d7e1ef-4df1-4cc1-a5bb-a40388b9dcb1.jpg">
            <div class="text">
                <h3>Kolyan Yip</h3>
                <p>Greetings, I am Kolyan, the project designer and builder of Luminous Innovators. I have been working continuously with Sanny since the beginning of my WRO robomission journey in 2023. Thereafter, I have been rooted in robotics to this day. I am the team’s puppet designer, outerstage builder, and coder for both English and Khmer subtitles.</p>
            </div>
        </div>

        <div class="member">
            <img src="https://cdn.phototourl.com/free/2026-07-02-564d8be4-7b6a-411d-9145-33961948d9e2.jpg">
            <div class="text">
                <h3>Youbin Rek</h3>
                <p>Hello, I am Youbin, the project assistant on both building and programming and also the researcher of my team, Luminous Innovators. As a starter, I am new to WRO. My job is to assist my teammates in our project, helping with tasks that sums up together to form our masterpiece. With this opportunity, I will further gain more experience and wisdom from my dear teammates.</p>
            </div>
        </div>

        <h2>More About Us</h2>
        <p>
            This name was inspired by our project, which focuses on using luminous light to create shadows as we shine light toward the puppet characters, bringing them to life to create scenes or stories. An innovation that revolves around our Khmer literature class focusing on lakhorn for Ream Ker. We aim to transform traditional storytelling into a creative experience for future generations through the combination of technology and culture.
        </p>
    </div>
</div>

<!-- ================= PROFILE PANEL ================= -->
<div class="modal" id="profilePanel">
    <div class="modal-content">
        <div class="modal-header">
            <h2>Profile</h2>
            <button class="close-btn" onclick="closeAllPanels()">×</button>
        </div>

        <div class="profile-view">
            <div class="big-avatar" id="previewPic">
                <?php if ($profile_pic && file_exists($profile_pic)): ?>
                    <img src="<?= $profile_pic ?>" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">
                <?php else: ?>
                    <?= strtoupper(substr($name, 0, 1)) ?>
                <?php endif; ?>
            </div>
            <h3><?= $name ?></h3>
            <p class="username">@<?= $username ?></p>
            <?php if ($pronouns): ?><p class="pronouns"><?= $pronouns ?></p><?php endif; ?>
            <p class="joined">Joined LUMINNO · <?= $joined ?></p>
            <?php if ($bio): ?><p class="bio"><?= nl2br($bio) ?></p><?php endif; ?>
        </div>

        <form action="update_profile.php" method="POST" enctype="multipart/form-data">
            <input type="hidden" name="action" value="profile">

            <label>Profile Picture</label>
            <input type="file" name="profile_pic" accept="image/*" onchange="previewImage(this)">

            <label>Bio</label>
            <textarea name="bio" rows="4" placeholder="Tell something about yourself..."><?= $bio ?></textarea>

            <label>Pronouns</label>
            <input type="text" name="pronouns" value="<?= $pronouns ?>" placeholder="e.g. he/him, she/her, they/them">

            <button type="submit" class="save-btn">Save Profile</button>
        </form>
    </div>
</div>

<!-- ================= SETTINGS PANEL ================= -->
<div class="modal" id="settingsPanel">
    <div class="modal-content">
        <div class="modal-header">
            <h2>Settings</h2>
            <button class="close-btn" onclick="closeAllPanels()">×</button>
        </div>

        <?php if ($profileError || $profileSuccess): ?>
            <div class="top-message <?= $profileError ? 'error' : 'success' ?>">
                <?= $profileError ?: $profileSuccess ?>
            </div>
        <?php endif; ?>
        <?php if ($profileSuccess): ?>
            <div class="msg success"><?= $profileSuccess ?></div>
        <?php endif; ?>

        <form action="update_profile.php" method="POST">
            <input type="hidden" name="action" value="settings">

            <label>Name</label>
            <input type="text" name="name" value="<?= $name ?>" required>

            <label>Username</label>
            <input type="text" name="username" value="<?= $username ?>" required>
            <small>Must be unique</small>

            <hr style="border-color:rgba(255,255,255,0.1); margin: 22px 0;">

            <label>Current Password</label>
            <input type="password" name="old_password" placeholder="Required only if changing password">

            <label>New Password</label>
            <input type="password" name="new_password" placeholder="Leave blank if not changing">

            <label>Confirm New Password</label>
            <input type="password" name="confirm_password" placeholder="Leave blank if not changing">

            <button type="submit" class="save-btn">Save Settings</button>
        </form>
    </div>
</div>

<div class="fade-screen"></div>
<script src="lakornHP.js"></script>
</body>
</html>