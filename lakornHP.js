/* Do not flash default – wait for server or keep CSS from PHP */
/* LUMI lakornHP.js – home page; per-account background + puppets from server */

const sidebar = document.getElementById("sidebar");
const toggleArrow = document.getElementById("toggleArrow");

function syncSidebarBodyClass() {
    if (!sidebar) return;
    if (sidebar.classList.contains("collapsed")) {
        document.body.classList.add("sidebar-collapsed");
    } else {
        document.body.classList.remove("sidebar-collapsed");
    }
}

function toggleSidebar() {
    if (!sidebar) return;
    sidebar.classList.toggle("collapsed");

    if (sidebar.classList.contains("collapsed")) {
        if (toggleArrow) toggleArrow.textContent = "≫";
        localStorage.setItem("sidebarCollapsed", "true");
    } else {
        if (toggleArrow) toggleArrow.textContent = "≪";
        localStorage.setItem("sidebarCollapsed", "false");
    }
    syncSidebarBodyClass();
    /* Background lives on fixed #pageBg / body — no change when sidebar width changes */
}

if (localStorage.getItem("sidebarCollapsed") === "true") {
    if (sidebar) sidebar.classList.add("collapsed");
    if (toggleArrow) toggleArrow.textContent = "≫";
}
syncSidebarBodyClass();

const profileBtn = document.getElementById("profileBtn");
const profileMenu = document.getElementById("profileMenu");

if (profileBtn) {
    profileBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        if (profileMenu) {
            var rect = profileBtn.getBoundingClientRect();
            profileMenu.style.left = Math.max(8, rect.left) + "px";
            profileMenu.style.bottom = Math.max(12, window.innerHeight - rect.top + 8) + "px";
            profileMenu.classList.toggle("show");
        }
    });
}

document.addEventListener("click", function () {
    if (profileMenu) profileMenu.classList.remove("show");
});

// ======================
// PANELS
// ======================
function openProfilePanel() {
    if (profileMenu) profileMenu.classList.remove("show");
    document.getElementById("profilePanel").classList.add("show");
}

function openSettingsPanel() {
    if (profileMenu) profileMenu.classList.remove("show");
    document.getElementById("settingsPanel").classList.add("show");
}

function closeAllPanels() {
    document.getElementById("profilePanel").classList.remove("show");
    document.getElementById("settingsPanel").classList.remove("show");
}

document.querySelectorAll(".modal").forEach(function (modal) {
    modal.addEventListener("click", function (e) {
        if (e.target === modal) {
            closeAllPanels();
        }
    });
});

// ======================
// FADE LINKS
// ======================
const fadeScreen = document.querySelector(".fade-screen");

document.querySelectorAll(".fade-link").forEach(function (link) {
    /* no fade — browser navigates normally */
});

// ======================
// IMAGE PREVIEW
// ======================
function previewImage(input) {
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function (e) {
            const preview = document.getElementById("previewPic");
            if (preview) {
                if (preview.tagName === "IMG") {
                    preview.src = e.target.result;
                } else {
                    preview.outerHTML =
                        '<img src="' +
                        e.target.result +
                        '" id="previewPic" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">';
                }
            }
        };
        reader.readAsDataURL(input.files[0]);
    }
}

// ======================
// CLEAR OLD SHARED STORAGE
// ======================

function lumiCacheBg(url, mode) {
    try {
        if (url) {
            sessionStorage.setItem("lumi_bg_url", url);
            sessionStorage.removeItem("lumi_bg_mode");
        } else if (mode === "clear") {
            sessionStorage.removeItem("lumi_bg_url");
            sessionStorage.setItem("lumi_bg_mode", "clear");
        } else {
            sessionStorage.removeItem("lumi_bg_url");
            sessionStorage.removeItem("lumi_bg_mode");
        }
    } catch (e) {}
}

function clearOldLocalStorage() {
    try {
        localStorage.removeItem("customBackground");
        localStorage.removeItem("background");
        localStorage.removeItem("savedPuppets");
        localStorage.removeItem("backgroundDesigns");
    } catch (e) {}
}

const DEFAULT_BG =
    "https://cdn.phototourl.com/free/2026-07-02-1ca33f30-460f-4b52-85ab-0fd7c1a21fbf.jpg";
const CLEAR_BG =
    "https://cdn.phototourl.com/member/2026-07-04-eff642af-f424-4398-ac26-336e35c1dea9.png";
const hero = document.querySelector(".hero");
const stage = document.getElementById("stage");
const pageBg = document.getElementById("pageBg");

/**
 * Apply background only on fixed full-viewport layers.
 * Never put background on .hero / .main-content (those resize with sidebar).
 */
function applyPageBackground(url) {
    if (!url) return;
    const safe = String(url).replace(/'/g, "%27");

    if (pageBg) {
        pageBg.style.backgroundImage = "url('" + safe + "')";
        pageBg.style.backgroundSize = "cover";
        pageBg.style.backgroundPosition = "center center";
        pageBg.style.backgroundRepeat = "no-repeat";
    }

    // Keep html/body in sync (fixed attachment = no shift when layout changes)
    document.documentElement.style.backgroundImage = "url('" + safe + "')";
    document.documentElement.style.backgroundSize = "cover";
    document.documentElement.style.backgroundPosition = "center center";
    document.documentElement.style.backgroundRepeat = "no-repeat";
    document.documentElement.style.backgroundAttachment = "fixed";

    document.body.style.backgroundImage = "url('" + safe + "')";
    document.body.style.backgroundSize = "cover";
    document.body.style.backgroundPosition = "center center";
    document.body.style.backgroundRepeat = "no-repeat";
    document.body.style.backgroundAttachment = "fixed";

    // Hero must stay transparent so only the fixed layer shows
    if (hero) {
        hero.style.backgroundImage = "none";
        hero.style.backgroundColor = "transparent";
    }
}

async function loadUserBackground() {
    try {
        const res = await fetch("get_background.php", { credentials: "same-origin" });
        const data = await res.json();
        if (data.customBackground) {
            applyPageBackground(data.customBackground);
            lumiCacheBg(data.customBackground, null);
        } else if (data.background === "clear") {
            lumiCacheBg(null, "clear");
            applyPageBackground(CLEAR_BG);
        } else {
            applyPageBackground(DEFAULT_BG);
            lumiCacheBg(null, null);
        }
    } catch (err) {
        console.error(err);
        applyPageBackground(DEFAULT_BG);
    }
}

/* Designs only show on Background / Puppet pages — not on Home */
async function loadUserPuppets() {
    if (stage) stage.innerHTML = "";
}

function showHomePanel(name) {
    var terms = document.getElementById("panelTerms");
    var about = document.getElementById("panelAbout");
    var btnTerms = document.getElementById("btnTerms");
    var btnAbout = document.getElementById("btnAbout");
    if (!terms || !about) return;

    if (name === "terms") {
        terms.hidden = false;
        about.hidden = true;
        if (btnTerms) btnTerms.classList.add("active");
        if (btnAbout) btnAbout.classList.remove("active");
        setTimeout(function () {
            terms.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 40);
    } else if (name === "about") {
        about.hidden = false;
        terms.hidden = true;
        if (btnAbout) btnAbout.classList.add("active");
        if (btnTerms) btnTerms.classList.remove("active");
        setTimeout(function () {
            about.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 40);
    }
}

(function () {
    var btnTerms = document.getElementById("btnTerms");
    var btnAbout = document.getElementById("btnAbout");
    if (btnTerms) btnTerms.addEventListener("click", function () { showHomePanel("terms"); });
    if (btnAbout) btnAbout.addEventListener("click", function () { showHomePanel("about"); });
})();

// ======================
// ON LOAD
// ======================
window.onload = function () {
    clearOldLocalStorage();

    if (fadeScreen) {
        /* no black fade */
        setTimeout(function () {
            fadeScreen.classList.remove("show");
        }, 100);
    }

    // PHP already painted the correct BG on first paint.
    // Refresh from server without touching layout (sidebar-independent).
    loadUserBackground();
    loadUserPuppets();
};