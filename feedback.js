/* LUMI feedback.js – user feedback form (default BG, no custom designs needed) */

const DEFAULT_BG = "https://cdn.phototourl.com/free/2026-07-02-1ca33f30-460f-4b52-85ab-0fd7c1a21fbf.jpg";
const hero = document.querySelector(".hero");
const fadeScreen = document.querySelector(".fade-screen");

// Force default background (ignore user custom)
if (hero) {
    hero.style.backgroundImage = "url('" + DEFAULT_BG + "')";
}

document.getElementById("fbSubmit").onclick = async function () {
    const msgEl = document.getElementById("fbMsg");
    const message = document.getElementById("fbMessage").value.trim();

    if (!message) {
        msgEl.textContent = "Please write something first.";
        msgEl.className = "msg err";
        return;
    }
    if (message.length < 10) {
        msgEl.textContent = "Please write at least a few words.";
        msgEl.className = "msg err";
        return;
    }

    msgEl.textContent = "Sending…";
    msgEl.className = "msg";

    try {
        const res = await fetch("save_feedback.php", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: message })
        });
        const data = await res.json();
        if (data.success) {
            msgEl.textContent = "Thank you! Your feedback was sent.";
            msgEl.className = "msg ok";
            document.getElementById("fbMessage").value = "";
        } else {
            msgEl.textContent = data.message || "Failed to send. Are you logged in?";
            msgEl.className = "msg err";
        }
    } catch (e) {
        msgEl.textContent = "Network error. Please try again.";
        msgEl.className = "msg err";
    }
};

window.onload = function () {
    if (fadeScreen) {
        setTimeout(function () { fadeScreen.classList.remove("show"); }, 100);
    }
};