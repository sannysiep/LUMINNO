<?php
session_start();
require_once 'config.php';

if (!isset($_SESSION['email'])) {
    header("Location: index.php");
    exit();
}

$currentEmail = $_SESSION['email'];
$action = $_POST['action'] ?? '';

// After save, send admins back to admin.php (no password change for admin settings)
$redirectTo = 'lakornHP.php';
$roleCheck = $conn->prepare("SELECT role FROM users WHERE email = ? LIMIT 1");
$roleCheck->bind_param("s", $currentEmail);
$roleCheck->execute();
$roleRow = $roleCheck->get_result()->fetch_assoc();
if ($roleRow && strtolower((string)$roleRow['role']) === 'admin') {
    $redirectTo = 'admin.php';
}

if ($action === 'profile') {
    $bio      = trim($_POST['bio'] ?? '');
    $pronouns = trim($_POST['pronouns'] ?? '');

    $picName = null;
    if (!empty($_FILES['profile_pic']['name'])) {
        $ext = strtolower(pathinfo($_FILES['profile_pic']['name'], PATHINFO_EXTENSION));
        $allowed = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
        if (in_array($ext, $allowed)) {
            if (!is_dir('uploads')) {
                mkdir('uploads', 0777, true);
            }
            $picName = uniqid('avatar_') . '.' . $ext;
            move_uploaded_file($_FILES['profile_pic']['tmp_name'], 'uploads/' . $picName);
        }
    }

    if ($picName) {
        $stmt = $conn->prepare("UPDATE users SET bio = ?, pronouns = ?, profile_pic = ? WHERE email = ?");
        $stmt->bind_param("ssss", $bio, $pronouns, $picName, $currentEmail);
    } else {
        $stmt = $conn->prepare("UPDATE users SET bio = ?, pronouns = ? WHERE email = ?");
        $stmt->bind_param("sss", $bio, $pronouns, $currentEmail);
    }
    $stmt->execute();
    $_SESSION['profile_success'] = 'Profile updated successfully!';
}

if ($action === 'settings') {
    $name     = trim($_POST['name'] ?? '');
    $username = trim($_POST['username'] ?? '');
    $oldPass  = $_POST['old_password'] ?? '';
    $newPass  = $_POST['new_password'] ?? '';
    $confirm  = $_POST['confirm_password'] ?? '';

    // 1. Check if username is already taken by someone else
    $stmt = $conn->prepare("SELECT id FROM users WHERE username = ? AND email != ?");
    $stmt->bind_param("ss", $username, $currentEmail);
    $stmt->execute();
    if ($stmt->get_result()->num_rows > 0) {
        $_SESSION['profile_error'] = 'Username already exists!';
        header("Location: " . $redirectTo);
        exit();
    }

    // 2. Update name and username
    $stmt = $conn->prepare("UPDATE users SET name = ?, username = ? WHERE email = ?");
    $stmt->bind_param("sss", $name, $username, $currentEmail);
    $stmt->execute();

    // 3. Handle password change only if user typed something (admins skip — no password fields)
    $adminNoPass = !empty($_POST['admin_no_password']);
    if (!$adminNoPass && ($oldPass !== '' || $newPass !== '' || $confirm !== '')) {

        // All three fields must be filled
        if ($oldPass === '' || $newPass === '' || $confirm === '') {
            $_SESSION['profile_error'] = 'Please fill in Current Password, New Password and Confirm Password.';
            header("Location: " . $redirectTo);
            exit();
        }

        // New passwords must match
        if ($newPass !== $confirm) {
            $_SESSION['profile_error'] = 'New password and Confirm password do not match!';
            header("Location: " . $redirectTo);
            exit();
        }

        // Minimum length
        if (strlen($newPass) < 6) {
            $_SESSION['profile_error'] = 'New password must be at least 6 characters.';
            header("Location: " . $redirectTo);
            exit();
        }

        // Get current hashed password from database
        $stmt = $conn->prepare("SELECT password FROM users WHERE email = ?");
        $stmt->bind_param("s", $currentEmail);
        $stmt->execute();
        $result = $stmt->get_result();
        $row = $result->fetch_assoc();

        if (!$row) {
            $_SESSION['profile_error'] = 'User not found.';
            header("Location: " . $redirectTo);
            exit();
        }

        // IMPORTANT: Check if the old password is correct
        if (!password_verify($oldPass, $row['password'])) {
            $_SESSION['profile_error'] = 'Current password is incorrect!';
            header("Location: " . $redirectTo);
            exit();
        }

        // Everything is correct → save the new password
        $hashed = password_hash($newPass, PASSWORD_DEFAULT);
        $stmt = $conn->prepare("UPDATE users SET password = ? WHERE email = ?");
        $stmt->bind_param("ss", $hashed, $currentEmail);
        $stmt->execute();

        $_SESSION['profile_success'] = 'Password changed successfully! Please login again with the new password.';
    } else {
        $_SESSION['profile_success'] = 'Settings saved successfully!';
    }

    // Update session
    $_SESSION['name'] = $name;
    $_SESSION['username'] = $username;
}

header("Location: " . $redirectTo);
exit();
?>