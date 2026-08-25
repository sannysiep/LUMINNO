/* LUMI puppet.js – 3D viewer + silhouette (per-account, optimised) */

const $ = id => document.getElementById(id);

const uploadPuppetIcon = $("uploadPuppetIcon");
const designPanel      = $("designPanel");
const fileUploadContainer = $("fileUploadContainer");
const puppetFile       = $("puppetFile");
const screenInfo       = $("screenInfo");
const fileWarning      = $("fileWarning");
const puppetControls   = $("puppetControls");
const puppetName       = $("puppetName");
const posX             = $("posX");
const posY             = $("posY");
const puppetWidth      = $("puppetWidth");
const puppetHeight     = $("puppetHeight");
const suggestSizeBtn   = $("suggestSizeBtn");
const savePuppetBtn    = $("savePuppetBtn");
let   modelViewer      = $("modelViewer");
const emptyViewer      = $("emptyViewer");
const clear3DBtn       = $("clear3DBtn");
const planePreview     = $("planePreview");
const viewerContainer  = $("viewerContainer");
const designsToggle    = $("designsToggle");
const rightDesignsPanel= $("rightDesignsPanel");
const designsList      = $("designsList");
const closeDesigns     = $("closeDesigns");
const fadeScreen       = document.querySelector(".fade-screen");
const hero             = document.querySelector(".hero");
const stage            = $("stage");

const DEFAULT_BG = "https://cdn.phototourl.com/free/2026-07-02-1ca33f30-460f-4b52-85ab-0fd7c1a21fbf.jpg";
const CLEAR_BG   = "https://cdn.phototourl.com/member/2026-07-04-eff642af-f424-4398-ac26-336e35c1dea9.png";

let current2DImage = null;
let currentModelURL = null;
let lockedRatio = 1;
let editingId = null;
let lastEdited = "width";
let lastPlacedId = null;
let capturing = false;
let puppets = [];
let designsLoaded = false;

/* ---------- helpers ---------- */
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
        ["customBackground","background","savedPuppets","backgroundDesigns"]
            .forEach(k => localStorage.removeItem(k));
    } catch (e) {}
}

function isImageFile(file) {
    if (!file) return false;
    const t = (file.type || "").toLowerCase();
    if (t.startsWith("image/")) return true;
    return /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);
}

function is3DFile(file) {
    return file && /\.(glb|gltf)$/i.test(file.name);
}

function getRatio() {
    return (lockedRatio && isFinite(lockedRatio) && lockedRatio > 0) ? lockedRatio : 1;
}

/* ---------- Background ---------- */
async function loadUserBackground() {
    if (!hero) return;
    try {
        const res  = await fetch("get_background.php", { credentials: "same-origin" });
        const data = await res.json();
        if (data.customBackground) {
            hero.style.backgroundImage = `url('${data.customBackground}')`;
            lumiCacheBg(data.customBackground, null);
        } else if (data.background === "clear") {
            lumiCacheBg(null, "clear");
            hero.style.backgroundImage = `url('${CLEAR_BG}')`;
        } else {
            lumiCacheBg(null, null);
            hero.style.backgroundImage = `url('${DEFAULT_BG}')`;
        }
    } catch (err) {
        console.error(err);
        hero.style.backgroundImage = `url('${DEFAULT_BG}')`;
    }
}

/* ---------- Designs (lazy panel) ---------- */
async function loadDesignsFromServer() {
    try {
        const res  = await fetch("get_designs.php?type=puppet", { credentials: "same-origin" });
        const data = await res.json();
        puppets = Array.isArray(data) ? data : [];
    } catch (err) {
        console.error(err);
        puppets = [];
    }
    designsLoaded = true;
    displayPuppets();
    renderStage();
}

async function saveDesignToServer(design) {
    try {
        const payload = { ...design, type: "puppet" };
        if (design.id != null) payload.id = design.id;
        const res = await fetch("save_design.php", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        const result = await res.json();
        if (!result.success) return null;
        return result.id ?? design.id ?? null;
    } catch (err) {
        console.error(err);
        return null;
    }
}

async function deleteDesignFromServer(id) {
    try {
        await fetch("delete_design.php", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id })
        });
    } catch (err) { console.error(err); }
}

/* ---------- Ratio from model ---------- */
function updateRatioFromModel() {
    try {
        if (!modelViewer?.getDimensions) return false;
        const d = modelViewer.getDimensions();
        if (!d) return false;
        const hx = Math.abs(d.x || 0), hy = Math.abs(d.y || 0), hz = Math.abs(d.z || 0);
        const horiz = Math.max(hx, hz);
        const vert  = hy > 0 ? hy : horiz;
        if (horiz > 0 && vert > 0) {
            lockedRatio = horiz / vert;
            return true;
        }
    } catch (e) {}
    return false;
}

/* ---------- Upload panel ---------- */
uploadPuppetIcon?.addEventListener("click", () => {
    rightDesignsPanel?.classList.remove("open");
    if (designPanel?.style.display !== "block") clearForm();
    if (designPanel) {
        designPanel.style.display =
            designPanel.style.display === "block" ? "none" : "block";
    }
});

puppetFile?.addEventListener("change", function () {
    const file = this.files[0];
    if (fileWarning) fileWarning.textContent = "";
    if (!file) {
        if (screenInfo) screenInfo.textContent = "No file selected";
        if (puppetControls) puppetControls.style.display = "none";
        return;
    }
    if (isImageFile(file)) {
        fileWarning.textContent = "Images are not allowed. Upload a GLB or GLTF file.";
        this.value = "";
        return;
    }
    if (!is3DFile(file)) {
        fileWarning.textContent = "Unsupported file. Please upload a GLB or GLTF file.";
        this.value = "";
        return;
    }

    screenInfo.textContent = "Selected: " + file.name + " – loading…";
    puppetName.value = "";
    current2DImage = null;
    lastPlacedId = editingId = null;
    lockedRatio = 1;
    hidePlanePreview();
    load3DModel(file);
    puppetControls.style.display = "block";
    savePuppetBtn.textContent = "Place Puppet";
});

/* ---------- 3D model ---------- */
function load3DModel(fileOrUrl, { skipCapture = false } = {}) {
    fullyClear3DViewer(false);
    hidePlanePreview();
    if (!modelViewer) return;

    if (typeof fileOrUrl === "string") {
        currentModelURL = null;
        modelViewer.src = fileOrUrl;
    } else {
        currentModelURL = URL.createObjectURL(fileOrUrl);
        modelViewer.src = currentModelURL;
    }

    if (emptyViewer) {
        emptyViewer.style.display = "block";
        emptyViewer.innerHTML = "Loading model…";
    }

    const onLoad = () => {
        emptyViewer && (emptyViewer.style.display = "none");
        modelViewer.removeEventListener("load", onLoad);
        try {
            modelViewer.autoRotate = false;
            modelViewer.cameraOrbit = "0deg 75deg 105%";
        } catch (e) {}
        updateRatioFromModel();
        setTimeout(updateRatioFromModel, 500);
        if (!skipCapture) setTimeout(startCapture, 1500);
    };
    const onError = () => {
        if (emptyViewer) {
            emptyViewer.style.display = "block";
            emptyViewer.innerHTML = 'Could not load this file.<br><span style="font-size:14px;color:#666;">Use GLB format.</span>';
        }
        modelViewer.removeEventListener("error", onError);
        if (fileWarning) fileWarning.textContent = "Could not load this 3D file. Try GLB.";
    };
    modelViewer.addEventListener("load", onLoad);
    modelViewer.addEventListener("error", onError);
}

/* ---------- Silhouette capture (capped size) ---------- */
function startCapture() {
    if (capturing) return;
    capturing = true;
    if (screenInfo) screenInfo.textContent = "Making silhouette…";
    updateRatioFromModel();
    const emptyWas = emptyViewer ? emptyViewer.style.display : "none";
    if (emptyViewer) emptyViewer.style.display = "none";
    hidePlanePreview();

    const finish = ok => {
        if (emptyViewer) emptyViewer.style.display = emptyWas;
        hidePlanePreview();
        capturing = false;
        if (ok) {
            fillDefaults();
            if (screenInfo) screenInfo.textContent = "Silhouette ready. Click Place Puppet.";
        } else if (screenInfo) {
            screenInfo.textContent = "Could not snapshot model – try rotating it, then Place again.";
        }
    };

    if (typeof html2canvas === "function") {
        html2canvas(viewerContainer, {
            backgroundColor: "#ffffff", useCORS: true, allowTaint: true, logging: false, scale: 1
        }).then(shot => finish(processShotToSilhouette(shot) || captureFromWebGL()))
          .catch(() => finish(captureFromWebGL()));
    } else {
        finish(captureFromWebGL());
    }
}

function processShotToSilhouette(shotCanvas) {
    try {
        if (!shotCanvas || shotCanvas.width < 8 || shotCanvas.height < 8) return false;
        let w = shotCanvas.width, h = shotCanvas.height;

        // Cap max dimension → far smaller base64
        const MAX = 400;
        if (w > MAX || h > MAX) {
            if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
            else       { w = Math.round(w * MAX / h); h = MAX; }
        }

        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(shotCanvas, 0, 0, w, h);

        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;
        let solid = 0;
        for (let i = 0; i < data.length; i += 4) {
            const bright = (data[i] + data[i+1] + data[i+2]) / 3;
            if (data[i+3] < 20 || bright > 200) {
                data[i+3] = 0;
            } else {
                data[i] = data[i+1] = data[i+2] = 0;
                data[i+3] = 255;
                solid++;
            }
        }
        if (solid < 80) return false;
        ctx.putImageData(imageData, 0, 0);

        const bounds = getBlackBounds(data, w, h);
        if (bounds) {
            const cw = bounds.maxX - bounds.minX + 1;
            const ch = bounds.maxY - bounds.minY + 1;
            if (cw > 4 && ch > 4) {
                const cropped = document.createElement("canvas");
                cropped.width = cw; cropped.height = ch;
                cropped.getContext("2d").drawImage(canvas, bounds.minX, bounds.minY, cw, ch, 0, 0, cw, ch);
                current2DImage = cropped.toDataURL("image/png");
                if (!updateRatioFromModel()) lockedRatio = cw / ch;
                return true;
            }
        }
        current2DImage = canvas.toDataURL("image/png");
        return true;
    } catch (e) {
        console.error(e);
        return false;
    }
}

function getBlackBounds(data, w, h) {
    let minX = w, minY = h, maxX = 0, maxY = 0, found = false;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            if (data[i+3] > 200 && data[i] < 30) {
                found = true;
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
            }
        }
    }
    return found ? { minX, minY, maxX, maxY } : null;
}

function captureFromWebGL() {
    try {
        if (!modelViewer?.shadowRoot) return false;
        const canvases = modelViewer.shadowRoot.querySelectorAll("canvas");
        let best = null, bestArea = 0;
        canvases.forEach(c => {
            const area = (c.width || 0) * (c.height || 0);
            if (area > bestArea) { bestArea = area; best = c; }
        });
        if (!best || best.width < 8) return false;
        const canvas = document.createElement("canvas");
        canvas.width = best.width; canvas.height = best.height;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(best, 0, 0);
        return processShotToSilhouette(canvas);
    } catch (e) {
        console.error(e);
        return false;
    }
}

/* ---------- Defaults & size controls ---------- */
function fillDefaults() {
    const ratio = getRatio();
    if (!puppetWidth.value) {
        puppetWidth.value = 150;
        puppetHeight.value = Math.max(1, Math.round(150 / ratio));
    }
    if (!posX.value) posX.value = 120;
    if (!posY.value) posY.value = 80;
}

puppetWidth?.addEventListener("input",  () => lastEdited = "width");
puppetHeight?.addEventListener("input", () => lastEdited = "height");

suggestSizeBtn?.addEventListener("click", () => {
    const ratio = getRatio();
    if (lastEdited === "height" && puppetHeight.value) {
        puppetWidth.value = Math.max(1, Math.round(Number(puppetHeight.value) * ratio));
    } else if (puppetWidth.value) {
        puppetHeight.value = Math.max(1, Math.round(Number(puppetWidth.value) / ratio));
    } else if (puppetHeight.value) {
        puppetWidth.value = Math.max(1, Math.round(Number(puppetHeight.value) * ratio));
    } else {
        puppetWidth.value = 150;
        puppetHeight.value = Math.max(1, Math.round(150 / ratio));
    }
});

/* ---------- Place / Save ---------- */
savePuppetBtn?.addEventListener("click", () => {
    if (!current2DImage) {
        if (screenInfo) screenInfo.textContent = "Capturing…";
        startCapture();
        setTimeout(() => {
            if (!current2DImage && editingId) {
                const existing = puppets.find(p => String(p.id) === String(editingId));
                if (existing) current2DImage = existing.img;
            }
            if (!current2DImage) {
                if (fileWarning) fileWarning.textContent =
                    "No silhouette yet. Wait until model is visible, then Place again.";
                return;
            }
            placeSilhouetteOnStage();
        }, 2000);
        return;
    }
    placeSilhouetteOnStage();
});

async function placeSilhouetteOnStage() {
    const name = puppetName.value.trim() || "Custom Character";
    const ratio = getRatio();
    let w = Number(puppetWidth.value) || 150;
    let h = Number(puppetHeight.value) || Math.max(1, Math.round(w / ratio));

    if (lastEdited === "width") {
        h = Math.max(1, Math.round(w / ratio));
        puppetHeight.value = h;
    } else if (lastEdited === "height") {
        w = Math.max(1, Math.round(h * ratio));
        puppetWidth.value = w;
    }

    let x = Number(posX.value); if (isNaN(x)) x = 120;
    let y = Number(posY.value); if (isNaN(y)) y = 80;

    const data = { name, img: current2DImage, x, y, width: w, height: h, ratio };
    if (editingId != null) data.id = editingId;

    const savedId = await saveDesignToServer(data);
    if (savedId == null) {
        if (fileWarning) fileWarning.textContent =
            "Failed to save design. Please try again (are you logged in?).";
        return;
    }
    lastPlacedId = editingId = savedId;
    await loadDesignsFromServer();
    if (designPanel) designPanel.style.display = "none";
    hidePlanePreview();
    clearFormKeepModel();
}

/* ---------- Clear forms ---------- */
function clearFormKeepModel() {
    editingId = null;
    [puppetFile, puppetName, posX, posY, puppetWidth, puppetHeight]
        .forEach(el => el && (el.value = ""));
    if (screenInfo) screenInfo.textContent = "";
    if (fileWarning) fileWarning.textContent = "";
    if (puppetControls) puppetControls.style.display = "none";
    if (savePuppetBtn) savePuppetBtn.textContent = "Place Puppet";
    if (fileUploadContainer) fileUploadContainer.style.display = "block";
}

function clearForm() {
    current2DImage = null;
    editingId = lastPlacedId = null;
    lockedRatio = 1;
    lastEdited = "width";
    clearFormKeepModel();
}

/* ---------- Stage ---------- */
function renderStage() {
    if (!stage) return;
    stage.innerHTML = "";
    puppets.forEach(p => {
        if (!p?.img) return;
        const img = document.createElement("img");
        img.src = p.img;
        img.alt = p.name || "puppet";
        img.loading = "lazy";
        img.decoding = "async";
        img.style.cssText = `
            position:absolute; left:${p.x||120}px; bottom:${p.y||80}px;
            width:${p.width||150}px; height:${p.height||150}px;
            z-index:8; pointer-events:none; object-fit:contain;
            filter:drop-shadow(0 0 1px rgba(255,255,255,0.4));
        `;
        stage.appendChild(img);
    });
}

/* ---------- Designs panel ---------- */
function displayPuppets() {
    if (!designsList) return;
    designsList.innerHTML = "";
    if (!puppets.length) {
        designsList.innerHTML = "<p>No puppet designs yet. Upload a GLB file.</p>";
        return;
    }
    puppets.forEach(puppet => {
        const card = document.createElement("div");
        card.className = "puppet-card";
        card.innerHTML = `
            <img src="${puppet.img}" alt="${puppet.name||'puppet'}" loading="lazy" decoding="async">
            <h4>${puppet.name || "Custom Character"}</h4>
            <p>Pos: (${puppet.x??120}, ${puppet.y??80})</p>
            <p>Size: ${puppet.width??150} × ${puppet.height??150}</p>
        `;
        const editBtn = document.createElement("button");
        editBtn.className = "load-puppet-button";
        editBtn.textContent = "Edit";
        editBtn.onclick = () => editPuppet(puppet.id);

        const delBtn = document.createElement("button");
        delBtn.className = "delete-button";
        delBtn.textContent = "Delete";
        delBtn.onclick = async () => {
            await deleteDesignFromServer(puppet.id);
            if (String(lastPlacedId) === String(puppet.id)) lastPlacedId = null;
            if (String(editingId) === String(puppet.id)) editingId = null;
            await loadDesignsFromServer();
        };
        card.append(editBtn, delBtn);
        designsList.appendChild(card);
    });
}

function showPlanePreview(url) {
    if (!planePreview || !url) return;
    planePreview.src = url;
    planePreview.style.display = "block";
    if (emptyViewer) emptyViewer.style.display = "none";
}
function hidePlanePreview() {
    if (!planePreview) return;
    planePreview.style.display = "none";
    planePreview.removeAttribute("src");
}

/* ---------- Edit ---------- */
function editPuppet(id) {
    const puppet = puppets.find(p => String(p.id) === String(id));
    if (!puppet) return;

    editingId = lastPlacedId = puppet.id;
    current2DImage = puppet.img;
    lockedRatio = (puppet.ratio && isFinite(+puppet.ratio) && +puppet.ratio > 0)
        ? +puppet.ratio : 1;
    lastEdited = "width";

    if (designPanel) designPanel.style.display = "block";
    if (fileUploadContainer) fileUploadContainer.style.display = "none";
    if (puppetControls) puppetControls.style.display = "block";
    if (screenInfo) screenInfo.textContent = "Editing: " + (puppet.name || "Custom Character");
    puppetName.value = puppet.name || "";
    posX.value = puppet.x ?? 120;
    posY.value = puppet.y ?? 80;
    puppetWidth.value = puppet.width ?? 150;
    puppetHeight.value = puppet.height ?? 150;
    if (savePuppetBtn) savePuppetBtn.textContent = "Place Puppet";
    rightDesignsPanel?.classList.remove("open");
    hidePlanePreview();
    fullyClear3DViewer(true);

    if (emptyViewer) {
        emptyViewer.style.display = "block";
        emptyViewer.innerHTML =
            "3D model is not stored on the server for this design.<br>" +
            '<span style="font-size:14px;color:#666;">Re-upload a GLB to view the real model here.<br>Silhouette on the stage is unchanged.</span>';
    }
    if (fileWarning) {
        fileWarning.textContent = "No 3D file stored. Re-upload GLB to see the real model in the viewer.";
    }
    renderStage();
}

/* ---------- Clear 3D ---------- */
function fullyClear3DViewer(showEmpty = true) {
    if (currentModelURL) {
        try { URL.revokeObjectURL(currentModelURL); } catch (e) {}
        currentModelURL = null;
    }
    const old = $("modelViewer");
    if (old?.parentNode) {
        const fresh = document.createElement("model-viewer");
        fresh.id = "modelViewer";
        fresh.setAttribute("camera-controls", "");
        fresh.setAttribute("shadow-intensity", "1");
        fresh.setAttribute("exposure", "1");
        fresh.setAttribute("interaction-prompt", "none");
        fresh.style.cssText = "background-color:transparent;width:100%;height:100%;position:relative;z-index:1;";
        old.parentNode.replaceChild(fresh, old);
        modelViewer = fresh;
    }
    hidePlanePreview();
    if (showEmpty && emptyViewer) {
        emptyViewer.style.display = "block";
        emptyViewer.innerHTML =
            'Upload a GLB or GLTF file to see it here.<br>' +
            '<span style="font-size:14px;color:#666;">(Best results with .glb)</span>';
    }
}

clear3DBtn?.addEventListener("click", () => {
    fullyClear3DViewer(true);
    current2DImage = null;
    if (screenInfo) screenInfo.textContent = "";
    if (fileWarning) fileWarning.textContent = "";
});

/* ---------- Panel toggle (lazy) ---------- */
designsToggle?.addEventListener("click", () => {
    if (rightDesignsPanel) {
        rightDesignsPanel.classList.toggle("open");
        if (rightDesignsPanel.classList.contains("open") && !designsLoaded) {
            loadDesignsFromServer();
        }
    }
    if (designPanel) designPanel.style.display = "none";
});
closeDesigns?.addEventListener("click", () => rightDesignsPanel?.classList.remove("open"));

/* ---------- Click outside ---------- */
document.addEventListener("click", e => {
    if (designPanel?.style.display === "block" &&
        !designPanel.contains(e.target) &&
        !uploadPuppetIcon?.contains(e.target) &&
        !rightDesignsPanel?.contains(e.target) &&
        !designsToggle?.contains(e.target)) {
        designPanel.style.display = "none";
    }
    if (rightDesignsPanel?.classList.contains("open") &&
        !rightDesignsPanel.contains(e.target) &&
        !designsToggle?.contains(e.target)) {
        rightDesignsPanel.classList.remove("open");
    }
});

/* ---------- Init ---------- */
document.addEventListener("DOMContentLoaded", () => {
    clearOldLocalStorage();
    if (fadeScreen) setTimeout(() => fadeScreen.classList.remove("show"), 100);
    if (emptyViewer) emptyViewer.style.display = "block";
    loadUserBackground();
    // Stage still needs designs early; panel list is lazy
    loadDesignsFromServer();
});