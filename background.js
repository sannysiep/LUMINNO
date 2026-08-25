/* LUMI background.js – per-account background + designs (server only) – optimised */

const DEFAULT_BG = "https://cdn.phototourl.com/free/2026-07-02-1ca33f30-460f-4b52-85ab-0fd7c1a21fbf.jpg";
const CLEAR_BG  = "https://cdn.phototourl.com/member/2026-07-04-eff642af-f424-4398-ac26-336e35c1dea9.png";

const hero            = document.querySelector(".hero");
const uploadIcon      = document.getElementById("uploadIcon");
const uploadBox       = document.getElementById("uploadBox");
const imageFileInput  = document.getElementById("imageFile");
const fileStatusText  = document.getElementById("fileStatus");
const fadeScreen      = document.querySelector(".fade-screen");
const bgFileWarning   = document.getElementById("bgFileWarning");
const designFileWarning = document.getElementById("designFileWarning");

let currentImage = null;
let editingId = null;
let originalImgRatio = 1;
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

/* ---------- Background (first priority) ---------- */
async function loadBackgroundFromServer() {
    if (!hero) return;
    try {
        const res  = await fetch("get_background.php", { credentials: "same-origin" });
        const data = await res.json();
        if (data.customBackground) {
            hero.style.backgroundImage = "url('" + data.customBackground + "')";
            lumiCacheBg(data.customBackground, null);
        } else if (data.background === "clear") {
            lumiCacheBg(null, "clear");
            hero.style.backgroundImage = "url('" + CLEAR_BG + "')";
        } else {
            hero.style.backgroundImage = "url('" + DEFAULT_BG + "')";
        }
    } catch (err) {
        console.error("Failed to load background:", err);
        hero.style.backgroundImage = "url('" + DEFAULT_BG + "')";
    }
}

/* ---------- Designs ---------- */
async function loadDesignsFromServer() {
    try {
        const res  = await fetch("get_designs.php?type=background", { credentials: "same-origin" });
        const data = await res.json();
        puppets = Array.isArray(data) ? data : [];
        renderStage();
        renderDesignsList();
    } catch (err) {
        console.error("Failed to load designs:", err);
        puppets = [];
        renderStage();
        renderDesignsList();
    }
}

async function saveDesignToServer(design) {
    try {
        const res = await fetch("save_design.php", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...design, type: "background" })
        });
        const result = await res.json();
        return result.success ? result.id : null;
    } catch (err) {
        console.error("Save failed:", err);
        return null;
    }
}

async function deleteDesignFromServer(id) {
    try {
        await fetch("delete_design.php", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: id })
        });
    } catch (err) {
        console.error("Delete failed:", err);
    }
}

document.querySelectorAll(".fade-link").forEach(function () { /* no fade */ });

/* Clear / Restore */
(function () {
    var el = document.getElementById("clearBackground");
    if (!el) return;
    el.onclick = function () {
        lumiCacheBg(null, "clear");
        if (hero) {
            hero.style.backgroundImage = "url('" + CLEAR_BG + "')";
            hero.style.backgroundSize = "cover";
            hero.style.backgroundPosition = "center center";
            hero.style.backgroundRepeat = "no-repeat";
        }
        fetch("save_background.php", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "clear" })
        }).catch(function (e) { console.error(e); });
    };
})();

(function () {
    var el = document.getElementById("restoreBackground");
    if (!el) return;
    var restoring = false;
    el.onclick = async function () {
        if (restoring) return;
        restoring = true;
        // Apply default immediately so UI feels instant
        if (hero) {
            hero.style.backgroundImage = "url('" + DEFAULT_BG + "')";
            hero.style.backgroundSize = "cover";
            hero.style.backgroundPosition = "center center";
            hero.style.backgroundRepeat = "no-repeat";
        }
        try {
            const res = await fetch("save_background.php", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "restore" })
            });
            const result = await res.json().catch(function () { return { success: false }; });
            if (result && result.success) {
                // Only clear cache after server confirmed — avoids "sometimes" mismatch
                lumiCacheBg(null, null);
            } else {
                // Retry once
                const res2 = await fetch("save_background.php", {
                    method: "POST",
                    credentials: "same-origin",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "restore" })
                });
                const result2 = await res2.json().catch(function () { return { success: false }; });
                if (result2 && result2.success) {
                    lumiCacheBg(null, null);
                } else {
                    console.error("Restore default failed", result2 || result);
                    lumiCacheBg(null, null);
                }
            }
        } catch (e) {
            console.error(e);
            lumiCacheBg(null, null);
        } finally {
            restoring = false;
        }
    };
})();

function isImageFile(file) {
    if (!file) return false;
    const name = file.name.toLowerCase();
    const type = (file.type || "").toLowerCase();
    if (type.indexOf("image/") === 0) return true;
    return (
        name.endsWith(".png") || name.endsWith(".jpg") || name.endsWith(".jpeg") ||
        name.endsWith(".webp") || name.endsWith(".gif") || name.endsWith(".bmp")
    );
}

function is3DFile(file) {
    if (!file) return false;
    const name = file.name.toLowerCase();
    return (
        name.endsWith(".glb") || name.endsWith(".gltf") || name.endsWith(".obj") ||
        name.endsWith(".stl") || name.endsWith(".fbx") || name.endsWith(".3ds")
    );
}

/* Upload background UI */
if (imageFileInput) {
    imageFileInput.addEventListener("change", function () {
        if (bgFileWarning) bgFileWarning.textContent = "";
        if (this.files && this.files.length > 0) {
            const file = this.files[0];
            if (is3DFile(file) || !isImageFile(file)) {
                if (bgFileWarning) {
                    bgFileWarning.textContent =
                        "This is not an image file. Please upload PNG, JPG, or similar image only.";
                }
                this.value = "";
                if (fileStatusText) fileStatusText.textContent = "No file selected";
                return;
            }
            if (fileStatusText) fileStatusText.textContent = "Selected: " + file.name;
        } else {
            if (fileStatusText) fileStatusText.textContent = "No file selected";
        }
    });
}

if (uploadIcon) {
    uploadIcon.onclick = function () {
        if (uploadBox) {
            uploadBox.style.display = uploadBox.style.display === "block" ? "none" : "block";
        }
        var dp = document.getElementById("designPanel");
        if (dp) dp.style.display = "none";
        var rdp = document.getElementById("rightDesignsPanel");
        if (rdp) rdp.classList.remove("open");
    };
}

/* Add Design panel */
(function () {
    var addBtn = document.getElementById("addDesigns");
    if (!addBtn) return;
    addBtn.onclick = function () {
        const panel = document.getElementById("designPanel");
        const fileContainer = document.getElementById("fileUploadContainer");
        if (!panel) return;

        if (panel.style.display !== "block") {
            if (fileContainer) fileContainer.style.display = "block";
            var pf = document.getElementById("puppetFile");
            if (pf) pf.value = "";
            var si = document.getElementById("screenInfo");
            if (si) si.textContent = "";
            if (designFileWarning) designFileWarning.textContent = "";
            var pn = document.getElementById("puppetName");
            if (pn) pn.value = "";
            var px = document.getElementById("posX");
            if (px) px.value = "";
            var py = document.getElementById("posY");
            if (py) py.value = "";
            var pw = document.getElementById("puppetWidth");
            if (pw) pw.value = "";
            var ph = document.getElementById("puppetHeight");
            if (ph) ph.value = "";
            var pc = document.getElementById("puppetControls");
            if (pc) pc.style.display = "none";
            var sp = document.getElementById("savePuppet");
            if (sp) sp.textContent = "Place Design";
            currentImage = null;
            editingId = null;
        }

        panel.style.display = panel.style.display === "block" ? "none" : "block";
        if (uploadBox) uploadBox.style.display = "none";
        var rdp = document.getElementById("rightDesignsPanel");
        if (rdp) rdp.classList.remove("open");
    };
})();

/* Designs toggle */
(function () {
    var btn = document.getElementById("designsToggle");
    if (!btn) return;
    btn.onclick = function () {
        var rdp = document.getElementById("rightDesignsPanel");
        if (rdp) rdp.classList.toggle("open");
        if (uploadBox) uploadBox.style.display = "none";
        var dp = document.getElementById("designPanel");
        if (dp) dp.style.display = "none";
    };
})();

/* Upload background button */
(function () {
    var btn = document.getElementById("uploadButton");
    if (!btn) return;
    btn.onclick = function () {
        var imgInput = document.getElementById("imageFile");
        const file = imgInput && imgInput.files ? imgInput.files[0] : null;

        if (!file) {
            if (bgFileWarning) bgFileWarning.textContent = "Please select an image file first.";
            return;
        }
        if (is3DFile(file) || !isImageFile(file)) {
            if (bgFileWarning) {
                bgFileWarning.textContent =
                    "This is not an image file. Please upload PNG, JPG, or similar image only.";
            }
            return;
        }
        if (bgFileWarning) bgFileWarning.textContent = "";

        const reader = new FileReader();
        reader.onload = async function (e) {
            const dataUrl = e.target.result;
            try {
                const res = await fetch("save_background.php", {
                    method: "POST",
                    credentials: "same-origin",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "upload", img: dataUrl })
                });
                const result = await res.json();
                if (result.success) {
                    if (hero) hero.style.backgroundImage = "url('" + dataUrl + "')";
                    if (uploadBox) uploadBox.style.display = "none";
                } else {
                    if (bgFileWarning) {
                        bgFileWarning.textContent =
                            result.message || "Failed to save background. Are you logged in?";
                    }
                }
            } catch (err) {
                if (bgFileWarning) bgFileWarning.textContent = "Failed to save background.";
                console.error(err);
            }
        };
        reader.readAsDataURL(file);
    };
})();

/* Click outside */
document.addEventListener("click", function (event) {
    const uploadBoxEl      = document.getElementById("uploadBox");
    const designPanel      = document.getElementById("designPanel");
    const rightDesignsPanel = document.getElementById("rightDesignsPanel");
    const uploadBtn        = document.getElementById("uploadIcon");
    const addDesignsBtn    = document.getElementById("addDesigns");
    const designsToggleBtn = document.getElementById("designsToggle");

    if (
        uploadBoxEl && uploadBoxEl.style.display === "block" &&
        !uploadBoxEl.contains(event.target) &&
        uploadBtn && !uploadBtn.contains(event.target)
    ) {
        uploadBoxEl.style.display = "none";
    }

    if (
        designPanel && designPanel.style.display === "block" &&
        !designPanel.contains(event.target) &&
        addDesignsBtn && !addDesignsBtn.contains(event.target) &&
        rightDesignsPanel && !rightDesignsPanel.contains(event.target) &&
        designsToggleBtn && !designsToggleBtn.contains(event.target)
    ) {
        designPanel.style.display = "none";
    }

    if (
        rightDesignsPanel && rightDesignsPanel.classList.contains("open") &&
        !rightDesignsPanel.contains(event.target) &&
        designsToggleBtn && !designsToggleBtn.contains(event.target)
    ) {
        rightDesignsPanel.classList.remove("open");
    }
});

/* Design image processing – SIZE CAPPED (main speed fix) */
(function () {
    var pf = document.getElementById("puppetFile");
    if (!pf) return;
    pf.onchange = function () {
        const file = this.files[0];
        if (designFileWarning) designFileWarning.textContent = "";
        if (!file) return;

        if (is3DFile(file) || !isImageFile(file)) {
            if (designFileWarning) {
                designFileWarning.textContent =
                    "3D files are not allowed here. Please upload a PNG or JPG image only.";
            }
            this.value = "";
            var pc = document.getElementById("puppetControls");
            if (pc) pc.style.display = "none";
            return;
        }

        var si = document.getElementById("screenInfo");
        if (si) si.textContent = "Selected: " + file.name;

        const reader = new FileReader();
        reader.onload = function (e) {
            const img = new Image();
            img.onload = function () {
                originalImgRatio = img.width / img.height;

                // Cap to 400 px max side → much smaller base64, faster load everywhere
                const MAX = 400;
                let w = img.width, h = img.height;
                if (w > MAX || h > MAX) {
                    if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
                    else       { w = Math.round(w * MAX / h); h = MAX; }
                }

                const canvas = document.createElement("canvas");
                canvas.width  = w;
                canvas.height = h;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, w, h);

                const imageData = ctx.getImageData(0, 0, w, h);
                const data = imageData.data;

                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
                    if (r > 180 && g > 180 && b > 180) {
                        data[i + 3] = 0;
                    } else if (a > 0) {
                        data[i] = data[i + 1] = data[i + 2] = 0;
                    }
                }

                ctx.putImageData(imageData, 0, 0);
                currentImage = canvas.toDataURL("image/png");
                var controls = document.getElementById("puppetControls");
                if (controls) controls.style.display = "block";
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    };
})();

/* Size suggest */
let lastEdited = "width";
const widthInput  = document.getElementById("puppetWidth");
const heightInput = document.getElementById("puppetHeight");

if (widthInput)  widthInput.addEventListener("input",  function () { lastEdited = "width";  });
if (heightInput) heightInput.addEventListener("input", function () { lastEdited = "height"; });

(function () {
    var btn = document.getElementById("suggestSizeBtn");
    if (!btn) return;
    btn.onclick = function () {
        if (lastEdited === "width" && widthInput && widthInput.value) {
            if (heightInput) heightInput.value = Math.round(widthInput.value / originalImgRatio);
        } else if (lastEdited === "height" && heightInput && heightInput.value) {
            if (widthInput) widthInput.value = Math.round(heightInput.value * originalImgRatio);
        } else if (widthInput && heightInput && !widthInput.value && !heightInput.value) {
            widthInput.value  = 150;
            heightInput.value = Math.round(150 / originalImgRatio);
        }
    };
})();

/* Save design */
(function () {
    var btn = document.getElementById("savePuppet");
    if (!btn) return;
    btn.onclick = async function () {
        if (!currentImage && !editingId) {
            if (designFileWarning) designFileWarning.textContent = "Please upload an image first.";
            return;
        }

        var nameEl = document.getElementById("puppetName");
        var posXEl = document.getElementById("posX");
        var posYEl = document.getElementById("posY");
        var wEl    = document.getElementById("puppetWidth");
        var hEl    = document.getElementById("puppetHeight");

        const designData = {
            name:   (nameEl && nameEl.value) || "Custom Design",
            img:    currentImage,
            x:      parseInt(posXEl && posXEl.value, 10) || 0,
            y:      parseInt(posYEl && posYEl.value, 10) || 0,
            width:  parseInt(wEl && wEl.value, 10) || 150,
            height: parseInt(hEl && hEl.value, 10) || 150,
            ratio:  originalImgRatio
        };
        if (editingId) designData.id = editingId;

        const newId = await saveDesignToServer(designData);
        if (newId) {
            await loadDesignsFromServer();
            resetPuppetForm();
        } else {
            if (designFileWarning) {
                designFileWarning.textContent =
                    "Failed to save design. Please try again (are you logged in?).";
            }
        }
    };
})();

/* Stage – lazy decode */
function renderStage() {
    const stage = document.getElementById("stage");
    if (!stage) return;
    stage.innerHTML = "";

    puppets.forEach(function (p) {
        if (!p || !p.img) return;
        const img = document.createElement("img");
        img.src = p.img;
        img.loading = "lazy";
        img.decoding = "async";
        img.style.position = "absolute";
        img.style.left   = (p.x || 0) + "px";
        img.style.bottom = (p.y || 0) + "px";
        img.style.width  = (p.width  || 150) + "px";
        img.style.height = (p.height || 150) + "px";
        img.style.zIndex = 5;
        img.style.pointerEvents = "none";
        img.style.objectFit = "contain";
        stage.appendChild(img);
    });
}

function resetPuppetForm() {
    currentImage = null;
    editingId = null;
    var pn = document.getElementById("puppetName");
    if (pn) pn.value = "";
    var px = document.getElementById("posX");
    if (px) px.value = "";
    var py = document.getElementById("posY");
    if (py) py.value = "";
    var pw = document.getElementById("puppetWidth");
    if (pw) pw.value = "";
    var ph = document.getElementById("puppetHeight");
    if (ph) ph.value = "";
    var pf = document.getElementById("puppetFile");
    if (pf) pf.value = "";
    var si = document.getElementById("screenInfo");
    if (si) si.textContent = "";
    if (designFileWarning) designFileWarning.textContent = "";
    var dp = document.getElementById("designPanel");
    if (dp) dp.style.display = "none";
    var sp = document.getElementById("savePuppet");
    if (sp) sp.textContent = "Place Design";
    var pc = document.getElementById("puppetControls");
    if (pc) pc.style.display = "none";
    var fuc = document.getElementById("fileUploadContainer");
    if (fuc) fuc.style.display = "block";
}

function renderDesignsList() {
    const list = document.getElementById("designsList");
    if (!list) return;
    list.innerHTML = "";

    puppets.forEach(function (p) {
        const card = document.createElement("div");
        card.className = "design-card";
        card.innerHTML =
            '<img src="' + p.img + '" loading="lazy" decoding="async">' +
            "<h4>" + (p.name || "Design") + "</h4>";

        const editBtn = document.createElement("button");
        editBtn.textContent = "Edit";
        editBtn.onclick = function (e) {
            e.stopPropagation();
            editPuppet(p.id);
        };

        const delBtn = document.createElement("button");
        delBtn.className = "del-btn";
        delBtn.textContent = "Delete";
        delBtn.onclick = async function (e) {
            e.stopPropagation();
            await deleteDesignFromServer(p.id);
            await loadDesignsFromServer();
        };

        card.appendChild(editBtn);
        card.appendChild(delBtn);
        list.appendChild(card);
    });
}

function editPuppet(id) {
    const p = puppets.find(function (x) {
        return String(x.id) === String(id);
    });
    if (!p) return;

    editingId = p.id;
    currentImage = p.img;
    originalImgRatio = p.ratio || 1;

    var fuc = document.getElementById("fileUploadContainer");
    if (fuc) fuc.style.display = "none";
    var rdp = document.getElementById("rightDesignsPanel");
    if (rdp) rdp.classList.remove("open");
    var dp = document.getElementById("designPanel");
    if (dp) dp.style.display = "block";
    var pc = document.getElementById("puppetControls");
    if (pc) pc.style.display = "block";

    var si = document.getElementById("screenInfo");
    if (si) si.textContent = "Editing: " + p.name;
    var pn = document.getElementById("puppetName");
    if (pn) pn.value = p.name;
    var px = document.getElementById("posX");
    if (px) px.value = p.x;
    var py = document.getElementById("posY");
    if (py) py.value = p.y;
    var pw = document.getElementById("puppetWidth");
    if (pw) pw.value = p.width;
    var ph = document.getElementById("puppetHeight");
    if (ph) ph.value = p.height;
    var sp = document.getElementById("savePuppet");
    if (sp) sp.textContent = "Update Design";
}

/* Init – background first, then designs */
window.onload = function () {
    clearOldLocalStorage();
    if (fadeScreen) {
        setTimeout(function () {
            fadeScreen.classList.remove("show");
        }, 100);
    }
    // Background paints immediately, designs follow right after
    loadBackgroundFromServer().then(function () {
        loadDesignsFromServer();
    });
};