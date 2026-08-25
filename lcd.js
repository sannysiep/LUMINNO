/* LUMI lcd.js – Starter Code + LCD line layout; per-account BG + puppets from server */

const starterCodeIcon = document.getElementById("starterCodeIcon");
const scriptIcon = document.getElementById("scriptIcon");
const workspace = document.getElementById("workspace");
const workspaceTitle = document.getElementById("workspaceTitle");
const workspaceDesc = document.getElementById("workspaceDesc");
const starterPanel = document.getElementById("starterPanel");
const scriptPanel = document.getElementById("scriptPanel");
const lcdGrid = document.getElementById("lcdGrid");
const scriptInputSection = document.getElementById("scriptInputSection");
const scriptInput = document.getElementById("scriptInput");
const generateBtn = document.getElementById("generateBtn");
const generatedSection = document.getElementById("generatedSection");
const starterCodeDisplay = document.getElementById("starterCodeDisplay");
const copyStarterBtn = document.getElementById("copyStarterBtn");
const copyLinesBtn = document.getElementById("copyLinesBtn");
const linesDisplay = document.getElementById("linesDisplay");
const lcdPreview = document.getElementById("lcdPreview");
const fadeScreen = document.querySelector(".fade-screen");
const hero = document.querySelector(".hero");
const stage = document.getElementById("stage");

const DEFAULT_BG =
    "https://cdn.phototourl.com/free/2026-07-02-1ca33f30-460f-4b52-85ab-0fd7c1a21fbf.jpg";
const CLEAR_BG =
    "https://cdn.phototourl.com/member/2026-07-04-eff642af-f424-4398-ac26-336e35c1dea9.png";

let puppets = [];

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

async function loadUserBackground() {
    if (!hero) return;

    try {
        const res = await fetch("get_background.php", {
            credentials: "same-origin"
        });

        const data = await res.json();

        if (data.customBackground) {
            hero.style.backgroundImage =
                "url('" + data.customBackground + "')";
            lumiCacheBg(data.customBackground, null);
        } else if (data.background === "clear") {
            lumiCacheBg(null, "clear");
            hero.style.backgroundImage = "url('" + CLEAR_BG + "')";
        } else {
            hero.style.backgroundImage = "url('" + DEFAULT_BG + "')";
        }
    } catch (err) {
        console.error(err);
        hero.style.backgroundImage = "url('" + DEFAULT_BG + "')";
    }
}

/* Designs only show on Background / Puppet pages — not on LCD */
async function loadUserPuppets() {
    puppets = [];
    if (stage) stage.innerHTML = "";
}

function renderStage() {
    if (stage) stage.innerHTML = "";
}

function unlockPage() {
    document.body.classList.remove("locked");
    if (workspace) workspace.style.display = "block";
}

const LCD_TYPES = [
    { cols: 8, rows: 1, label: "8×1", desc: "Very compact · small handheld" },
    { cols: 8, rows: 2, label: "8×2", desc: "Very compact · 2 rows" },
    { cols: 16, rows: 1, label: "16×1", desc: "Single long row of 16 chars" },
    { cols: 16, rows: 2, label: "16×2", desc: "Most common · 2 rows × 16" },
    { cols: 16, rows: 4, label: "16×4", desc: "Four rows × 16 characters" },
    { cols: 20, rows: 2, label: "20×2", desc: "Two rows × 20" },
    { cols: 24, rows: 2, label: "24×2", desc: "Mid-size · 2 rows × 24" },
    { cols: 24, rows: 4, label: "24×4", desc: "Mid-size · 4 rows × 24" },
    { cols: 40, rows: 2, label: "40×2", desc: "Extra-large · 2 rows × 40" },
    { cols: 40, rows: 4, label: "40×4", desc: "Extra-large · 4 rows × 40" }
];

let selectedLcd = null;

function buildLcdGrid() {
    if (!lcdGrid) return;
    lcdGrid.innerHTML = "";

    LCD_TYPES.forEach(function (t) {
        const card = document.createElement("div");
        card.className = "lcd-card";

        card.innerHTML =
            '<div class="size">' +
            t.label +
            '</div><div class="desc">' +
            t.desc +
            "</div>";

        card.addEventListener("click", function () {
            document.querySelectorAll(".lcd-card").forEach(function (c) {
                c.classList.remove("selected");
            });

            card.classList.add("selected");
            selectedLcd = t;
            if (scriptInputSection) scriptInputSection.style.display = "block";
            if (generatedSection) generatedSection.style.display = "none";
        });

        lcdGrid.appendChild(card);
    });
}

const STARTER_CODE = `#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);

void setup() {
  lcd.init();
  lcd.backlight();
}

void loop() {
  lcd.setCursor(0, 0);
  lcd.print("Introduction");
  lcd.setCursor(0, 1);
  lcd.print("Music");
  delay(2000);
  lcd.clear();

  lcd.setCursor(0, 0);
  lcd.print("(Pinpeat music");
  lcd.setCursor(0, 1);
  lcd.print("playing)");
  delay(16500);
  lcd.clear();

  lcd.setCursor(0, 0);
  lcd.print("Yii! been ");
  lcd.setCursor(0, 1);
  lcd.print("walking for a");
  delay(1500);
  lcd.clear();

  lcd.setCursor(0, 0);
  lcd.print("long time and");
  lcd.setCursor(0, 1);
  lcd.print("haven't arrived");
  delay(1500);
  lcd.clear();

  lcd.setCursor(0, 0);
  lcd.print("at the pond yet.");
  lcd.setCursor(0, 1);
  lcd.print("Hmm Today feels");
  delay(2000);
  lcd.clear();
}`;

function highlightCpp(src) {
    var s = src
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    var placeholders = [];

    function protect(match) {
        var i = placeholders.length;
        placeholders.push(match);
        return "\u0000PH" + i + "\u0000";
    }

    s = s.replace(/(\/\/[^\n]*)/g, protect);
    s = s.replace(/(&quot;.*?&quot;|"[^"\n]*")/g, protect);

    s = s.replace(/#include/g, '<span class="tok-pre">#include</span>');
    s = s.replace(/#define/g, '<span class="tok-pre">#define</span>');

    s = s.replace(/\b(\d+)\b/g, '<span class="tok-num">$1</span>');

    var kws = [
        "void", "int", "char", "long", "float", "double", "bool",
        "true", "false", "if", "else", "for", "while", "return",
        "const", "static"
    ];

    for (var k = 0; k < kws.length; k++) {
        s = s.replace(
            new RegExp("\\b(" + kws[k] + ")\\b", "g"),
            '<span class="tok-kw">$1</span>'
        );
    }

    var types = ["LiquidCrystal_I2C", "Wire", "String", "byte"];

    for (var t = 0; t < types.length; t++) {
        s = s.replace(
            new RegExp("\\b(" + types[t] + ")\\b", "g"),
            '<span class="tok-type">$1</span>'
        );
    }

    s = s.replace(
        /\b(setup|loop|init|backlight|setCursor|print|clear|delay)\b/g,
        '<span class="tok-fn">$1</span>'
    );

    s = s.replace(/\u0000PH(\d+)\u0000/g, function (_, i) {
        var original = placeholders[Number(i)];

        if (original.indexOf("//") === 0) {
            return '<span class="tok-cm">' + original + "</span>";
        }

        return '<span class="tok-str">' + original + "</span>";
    });

    return s;
}

function showStarter() {
    unlockPage();

    if (starterCodeIcon) starterCodeIcon.classList.add("active");
    if (scriptIcon) scriptIcon.classList.remove("active");

    if (workspaceTitle) workspaceTitle.textContent = "Arduino Starter Code";
    if (workspaceDesc) {
        workspaceDesc.textContent =
            "Basic LiquidCrystal_I2C setup for a 16×2 LCD. Copy and adapt for your project.";
    }

    if (starterPanel) starterPanel.style.display = "block";
    if (scriptPanel) scriptPanel.style.display = "none";

    if (starterCodeDisplay) {
        const codeEl = starterCodeDisplay.querySelector("code");
        if (codeEl) codeEl.innerHTML = highlightCpp(STARTER_CODE);
    }

    setTimeout(function () {
        if (workspace) workspace.scrollIntoView({ behavior: "smooth" });
    }, 50);
}

function showScript() {
    unlockPage();

    if (scriptIcon) scriptIcon.classList.add("active");
    if (starterCodeIcon) starterCodeIcon.classList.remove("active");

    if (workspaceTitle) workspaceTitle.textContent = "LCD Line Layout";
    if (workspaceDesc) {
        workspaceDesc.textContent =
            "Pick your LCD size and type a message. We show how lines fit — you write the Arduino code yourself.";
    }

    if (starterPanel) starterPanel.style.display = "none";
    if (scriptPanel) scriptPanel.style.display = "block";

    setTimeout(function () {
        if (workspace) workspace.scrollIntoView({ behavior: "smooth" });
    }, 50);
}

function wrapToScreens(text, cols, rows) {
    const paragraphs = text.replace(/\r\n/g, "\n").split(/\n+/);
    const allWords = [];

    paragraphs.forEach(function (para, pi) {
        const words = para.trim().split(/\s+/).filter(Boolean);

        if (words.length) {
            if (pi > 0 && allWords.length) {
                allWords.push("__PARA__");
            }

            words.forEach(function (w) {
                allWords.push(w);
            });
        }
    });

    const screens = [];
    let screen = [];
    let line = "";

    function pushLine() {
        screen.push(line);
        line = "";

        if (screen.length >= rows) {
            screens.push(screen);
            screen = [];
        }
    }

    function flushScreen() {
        if (line) pushLine();

        if (screen.length) {
            while (screen.length < rows) {
                screen.push("");
            }

            screens.push(screen);
            screen = [];
        }
    }

    for (let i = 0; i < allWords.length; i++) {
        const word = allWords[i];

        if (word === "__PARA__") {
            flushScreen();
            continue;
        }

        if (word.length > cols) {
            if (line) pushLine();

            let remaining = word;

            while (remaining.length > cols) {
                line = remaining.slice(0, cols);
                pushLine();
                remaining = remaining.slice(cols);
            }

            line = remaining;
            continue;
        }

        if (!line) {
            line = word;
        } else if (line.length + 1 + word.length <= cols) {
            line += " " + word;
        } else {
            pushLine();
            line = word;
        }
    }

    flushScreen();

    while (screens.length > 1) {
        const last = screens[screens.length - 1];

        if (
            last.every(function (l) {
                return !l.trim();
            })
        ) {
            screens.pop();
        } else {
            break;
        }
    }

    return screens;
}

function renderPreview(screens, cols, rows) {
    if (!lcdPreview) return;
    lcdPreview.innerHTML = "";

    screens.forEach(function (screen, si) {
        const block = document.createElement("div");
        block.className = "lcd-screen";

        const label = document.createElement("div");
        label.className = "screen-label";
        label.textContent =
            "Screen " + (si + 1) + "  (" + cols + "×" + rows + ")";

        block.appendChild(label);

        for (let r = 0; r < rows; r++) {
            const row = document.createElement("div");
            row.className = "lcd-row";

            let text = screen[r] || "";

            if (text.length < cols) {
                text = text + " ".repeat(cols - text.length);
            } else if (text.length > cols) {
                text = text.slice(0, cols);
            }

            row.textContent = text;
            block.appendChild(row);
        }

        lcdPreview.appendChild(block);
    });
}

function renderPlainLines(screens) {
    if (!linesDisplay) return;
    const parts = [];

    screens.forEach(function (screen, si) {
        screen.forEach(function (line) {
            parts.push(line);
        });

        if (si < screens.length - 1) {
            parts.push("");
        }
    });

    var codeEl = linesDisplay.querySelector("code");
    if (codeEl) codeEl.textContent = parts.join("\n");
}

if (generateBtn) {
generateBtn.addEventListener("click", function () {
    if (!selectedLcd) {
        alert("Please select an LCD type first.");
        return;
    }

    const text = scriptInput ? scriptInput.value.trim() : "";

    if (!text) {
        alert("Please type or paste a message.");
        return;
    }

    const screens = wrapToScreens(
        text,
        selectedLcd.cols,
        selectedLcd.rows
    );

    if (!screens.length) {
        alert("Nothing to display.");
        return;
    }

    if (generatedSection) generatedSection.style.display = "block";
    renderPreview(screens, selectedLcd.cols, selectedLcd.rows);
    renderPlainLines(screens);

    if (generatedSection) {
        generatedSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }
});
}

function copyText(text, btn) {
    function done() {
        btn.textContent = "Copied!";
        btn.classList.add("copied");

        setTimeout(function () {
            btn.textContent =
                btn.id === "copyLinesBtn" ? "Copy Lines" : "Copy Code";
            btn.classList.remove("copied");
        }, 1800);
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done);
    } else {
        const ta = document.createElement("textarea");
        ta.value = text;

        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);

        done();
    }
}

if (copyStarterBtn) {
    copyStarterBtn.addEventListener("click", function () {
        copyText(STARTER_CODE, copyStarterBtn);
    });
}

if (copyLinesBtn) {
    copyLinesBtn.addEventListener("click", function () {
        copyText(linesDisplay ? linesDisplay.textContent : "", copyLinesBtn);
    });
}

if (starterCodeIcon) starterCodeIcon.addEventListener("click", showStarter);
if (scriptIcon) scriptIcon.addEventListener("click", showScript);

document.querySelectorAll(".fade-link").forEach(function (link) {
    /* no fade — browser navigates normally */
});

window.onload = function () {
    clearOldLocalStorage();

    if (fadeScreen) {
        /* no black fade */
        setTimeout(function () {
            fadeScreen.classList.remove("show");
        }, 100);
    }

    loadUserBackground();
    loadUserPuppets();
    buildLcdGrid();
};