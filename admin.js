/* LUMINNO Admin – Feedbacks + Community moderation */

const sidebar = document.getElementById("sidebar");
const toggleArrow = document.getElementById("toggleArrow");

function toggleSidebar() {
    sidebar.classList.toggle("collapsed");
    toggleArrow.textContent = sidebar.classList.contains("collapsed") ? "≫" : "≪";
}

function showPanel(name) {
    document.querySelectorAll(".panel").forEach(p => {
        p.classList.toggle("active", p.id === "panel-" + name);
    });
    document.querySelectorAll(".nav-item[data-panel]").forEach(t => {
        t.classList.toggle("active", t.getAttribute("data-panel") === name);
    });
    if (name === "feedbacks") loadFeedbacks();
    if (name === "community") {
        loadAnnouncements();
        loadFeed();
    }
}

document.querySelectorAll(".nav-item[data-panel]").forEach(btn => {
    btn.addEventListener("click", () => showPanel(btn.getAttribute("data-panel")));
});

function esc(s) {
    if (s == null) return "";
    return String(s)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function timeAgo(str) {
    if (!str) return "";
    try {
        const d = new Date(String(str).replace(" ", "T"));
        const s = Math.floor((Date.now() - d.getTime()) / 1000);
        if (s < 45) return "just now";
        if (s < 3600) return Math.floor(s / 60) + "m ago";
        if (s < 86400) return Math.floor(s / 3600) + "h ago";
        if (s < 604800) return Math.floor(s / 86400) + "d ago";
        return d.toLocaleDateString();
    } catch (e) { return str; }
}

async function api(action, opts) {
    opts = opts || {};
    let url = "community_api.php?action=" + encodeURIComponent(action);
    if (opts.query) {
        Object.keys(opts.query).forEach(k => {
            if (opts.query[k] !== undefined && opts.query[k] !== "") {
                url += "&" + encodeURIComponent(k) + "=" + encodeURIComponent(opts.query[k]);
            }
        });
    }
    const conf = { method: opts.body ? "POST" : "GET", credentials: "same-origin", headers: {} };
    if (opts.body) {
        conf.headers["Content-Type"] = "application/json";
        conf.body = JSON.stringify(Object.assign({ action }, opts.body));
    }
    const res = await fetch(url, conf);
    return res.json();
}

/* ---------- Feedbacks ---------- */
async function loadFeedbacks() {
    const box = document.getElementById("feedbackList");
    box.innerHTML = '<p class="empty">Loading…</p>';
    try {
        const res = await fetch("admin_api.php?action=feedbacks", { credentials: "same-origin" });
        const data = await res.json();
        if (!data.success || !(data.feedbacks || []).length) {
            box.innerHTML = '<p class="empty">No feedback yet.</p>';
            document.getElementById("fbBadge").hidden = true;
            return;
        }
        let unread = 0;
        box.innerHTML = "";
        data.feedbacks.forEach(f => {
            if (!parseInt(f.is_read, 10)) unread++;
            const card = document.createElement("div");
            card.className = "fb-card" + (parseInt(f.is_read, 10) ? "" : " unread");
            const repliedNote = f.admin_reply
                ? ' <span style="opacity:0.7;font-size:12px;">· replied by @' + esc(f.replied_by || "admin") + "</span>"
                : "";
            card.innerHTML =
                '<div class="fb-head">' +
                '<span class="fb-name">' + esc(f.name) + ' (@' + esc(f.username) + ')</span>' +
                '<span>' + timeAgo(f.created_at) + repliedNote + '</span></div>' +
                '<div class="fb-preview">' + esc(f.message) + '</div>';
            card.onclick = () => openFeedback(f);
            box.appendChild(card);
        });
        const badge = document.getElementById("fbBadge");
        if (unread > 0) {
            badge.textContent = unread;
            badge.hidden = false;
        } else badge.hidden = true;
    } catch (e) {
        box.innerHTML = '<p class="empty">Could not load feedbacks.</p>';
    }
}

let currentFeedbackId = null;

function openFeedback(f) {
    currentFeedbackId = f.id;
    const detail = document.getElementById("fbDetail");
    const replySection = document.getElementById("fbReplySection");
    let replyHtml = "";

    if (f.admin_reply) {
        // Already replied — show read-only block with who replied; no edit form
        const by = f.replied_by ? ("@" + esc(f.replied_by)) : "an admin";
        const when = f.replied_at ? (" · " + esc(f.replied_at)) : "";
        replyHtml =
            '<div class="fb-reply-existing"><strong>Reply by ' + by + "</strong>" + when +
            '<div style="margin-top:6px;white-space:pre-wrap;">' + esc(f.admin_reply) + "</div>" +
            '<p style="margin:10px 0 0;opacity:0.75;font-size:12px;">This feedback already has a reply. Editing is disabled.</p></div>';
        if (replySection) replySection.hidden = true;
    } else {
        if (replySection) replySection.hidden = false;
    }

    detail.innerHTML =
        '<p><strong>Name:</strong> ' + esc(f.name) + '</p>' +
        '<p><strong>Username:</strong> @' + esc(f.username) + '</p>' +
        '<p><strong>Email:</strong> ' + esc(f.email) + '</p>' +
        '<p><strong>When:</strong> ' + esc(f.created_at) + '</p>' +
        '<hr style="border-color:rgba(255,255,255,0.1);margin:14px 0;">' +
        '<p style="white-space:pre-wrap;line-height:1.5;">' + esc(f.message) + '</p>' +
        replyHtml;

    const replyBox = document.getElementById("fbReplyText");
    const replyMsg = document.getElementById("fbReplyMsg");
    if (replyBox) replyBox.value = "";
    if (replyMsg) { replyMsg.textContent = ""; replyMsg.className = "msg"; }

    document.getElementById("fbModal").classList.add("show");
    // mark read
    fetch("admin_api.php", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "feedback_read", id: f.id })
    }).then(() => loadFeedbacks());
}

document.getElementById("fbClose").onclick = () => {
    document.getElementById("fbModal").classList.remove("show");
};
document.getElementById("markAllRead").onclick = async () => {
    await fetch("admin_api.php", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "feedback_mark_all" })
    });
    loadFeedbacks();
};

/* ---------- Community (admin) ---------- */
async function loadAnnouncements() {
    const box = document.getElementById("announceList");
    if (!box) return;
    try {
        const data = await api("announcements");
        if (!data.success || !(data.announcements || []).length) {
            box.innerHTML = "";
            return;
        }
        box.innerHTML = "";
        data.announcements.forEach(a => {
            const div = document.createElement("div");
            div.className = "announce";
            div.innerHTML =
                '<div class="a-head"><span class="a-title">📌 ' + esc(a.title) +
                '</span> <button type="button" class="btn-ghost unpin" data-id="' + a.id + '">Unpin</button></div>' +
                '<div class="a-body">' + esc(a.body) + '</div>' +
                '<div class="a-meta">By @' + esc(a.admin_username) + ' · ' + timeAgo(a.created_at) + '</div>';
            div.querySelector(".unpin").onclick = async () => {
                await api("announce_unpin", { body: { id: a.id } });
                loadAnnouncements();
            };
            box.appendChild(div);
        });
    } catch (e) {}
}

document.getElementById("annPublishBtn").onclick = async () => {
    const title = document.getElementById("annTitle").value.trim();
    const body  = document.getElementById("annBody").value.trim();
    const msg   = document.getElementById("annMsg");
    if (!title || !body) {
        msg.textContent = "Title and message required.";
        msg.className = "msg err";
        return;
    }
    const res = await api("announce_create", { body: { title, body } });
    if (res.success) {
        msg.textContent = "Pinned!";
        msg.className = "msg ok";
        document.getElementById("annTitle").value = "";
        document.getElementById("annBody").value = "";
        loadAnnouncements();
    } else {
        msg.textContent = res.message || "Failed";
        msg.className = "msg err";
    }
};

let currentSearch = "";
async function loadFeed(q) {
    const feed = document.getElementById("feed");
    feed.innerHTML = '<p class="empty">Loading posts…</p>';
    try {
        const data = await api("feed", { query: q ? { q } : {} });
        if (!data.success) {
            feed.innerHTML = '<p class="empty">' + esc(data.message || "Failed") + '</p>';
            return;
        }
        const posts = data.posts || [];
        if (!posts.length) {
            feed.innerHTML = '<p class="empty">No posts.</p>';
            return;
        }
        feed.innerHTML = "";
        posts.forEach(p => {
            const card = document.createElement("article");
            card.className = "feed-card";
            card.innerHTML =
                '<div class="meta"><span class="user">@' + esc(p.username) +
                '</span><span>' + timeAgo(p.created_at) + '</span></div>' +
                '<h3>' + esc(p.title) + '</h3>' +
                '<div class="preview">' + esc(p.body_preview || p.body || "") + '</div>' +
                '<div class="stats"><span>👍 ' + (p.likes||0) + '</span><span>👎 ' +
                (p.dislikes||0) + '</span><span>💬 ' + (p.comment_count||0) + '</span></div>';
            card.onclick = () => openPost(p.id);
            feed.appendChild(card);
        });
    } catch (e) {
        feed.innerHTML = '<p class="empty">Could not load posts.</p>';
    }
}

let removePostId = null;
async function openPost(id) {
    document.getElementById("feed").hidden = true;
    const detail = document.getElementById("detail");
    detail.hidden = false;
    detail.innerHTML = '<p class="empty">Loading…</p>';

    const data = await api("feed", { query: { post_id: id } });
    if (!data.success || !data.post) {
        detail.innerHTML = '<p class="empty">Post not found.</p>';
        return;
    }
    const post = data.post;
    detail.innerHTML =
        '<button type="button" class="btn-ghost back" id="backFeed">← All posts</button>' +
        '<div class="card">' +
        '<div class="meta"><span class="user">@' + esc(post.username) +
        '</span><span>' + timeAgo(post.created_at) + '</span></div>' +
        '<div class="title">' + esc(post.title) + '</div>' +
        '<div class="body">' + esc(post.body) + '</div>' +
        (post.image_data ? '<img src="' + post.image_data + '" style="max-height:280px;display:block;margin:10px auto;border-radius:8px;">' : '') +
        '<div class="admin-actions">' +
        '<button type="button" class="btn-danger" id="btnRemove">Remove post</button>' +
        '</div></div>';

    document.getElementById("backFeed").onclick = () => {
        detail.hidden = true;
        detail.innerHTML = "";
        document.getElementById("feed").hidden = false;
        loadFeed(currentSearch);
    };
    document.getElementById("btnRemove").onclick = () => {
        removePostId = post.id;
        document.getElementById("removeReason").value = "";
        document.getElementById("removeMsg").textContent = "";
        document.getElementById("removeModal").classList.add("show");
    };
}

document.getElementById("removeClose").onclick = () => {
    document.getElementById("removeModal").classList.remove("show");
    removePostId = null;
};
document.getElementById("removeConfirm").onclick = async () => {
    const reason = document.getElementById("removeReason").value.trim();
    const msg = document.getElementById("removeMsg");
    if (!reason) {
        msg.textContent = "Please give a reason.";
        msg.className = "msg err";
        return;
    }
    const res = await fetch("admin_api.php", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "remove_post", id: removePostId, reason })
    });
    const data = await res.json();
    if (data.success) {
        document.getElementById("removeModal").classList.remove("show");
        document.getElementById("detail").hidden = true;
        document.getElementById("detail").innerHTML = "";
        document.getElementById("feed").hidden = false;
        loadFeed(currentSearch);
    } else {
        msg.textContent = data.message || "Failed";
        msg.className = "msg err";
    }
};

document.getElementById("searchBtn").onclick = () => {
    currentSearch = document.getElementById("postSearch").value.trim();
    document.getElementById("clearSearchBtn").hidden = !currentSearch;
    loadFeed(currentSearch);
};
document.getElementById("clearSearchBtn").onclick = () => {
    document.getElementById("postSearch").value = "";
    currentSearch = "";
    document.getElementById("clearSearchBtn").hidden = true;
    loadFeed();
};

/* Close modals on backdrop click */
document.querySelectorAll(".modal").forEach(m => {
    m.addEventListener("click", e => {
        if (e.target === m) m.classList.remove("show");
    });
});

window.onload = () => {
    loadFeedbacks();
};



/* ---------- Feedback reply ---------- */
(function () {
    var btn = document.getElementById("fbReplyBtn");
    if (!btn) return;
    var sending = false;
    btn.onclick = async function (e) {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        if (sending) return;
        // Guard: do not allow reply if section is hidden (already replied)
        var section = document.getElementById("fbReplySection");
        if (section && section.hidden) {
            return;
        }
        const text = (document.getElementById("fbReplyText").value || "").trim();
        const msg = document.getElementById("fbReplyMsg");
        if (!msg) return;
        if (!currentFeedbackId) {
            msg.textContent = "No feedback selected.";
            msg.className = "msg err";
            return;
        }
        if (!text) {
            msg.textContent = "Please write a reply.";
            msg.className = "msg err";
            return;
        }
        sending = true;
        btn.disabled = true;
        msg.textContent = "Sending…";
        msg.className = "msg";
        try {
            const res = await fetch("admin_api.php", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "feedback_reply",
                    id: parseInt(currentFeedbackId, 10) || currentFeedbackId,
                    reply: text
                })
            });
            let data = null;
            try {
                data = await res.json();
            } catch (parseErr) {
                msg.textContent = "Server returned invalid response.";
                msg.className = "msg err";
                return;
            }
            if (data && data.success) {
                msg.textContent = "Reply sent! User was notified in their Inbox.";
                msg.className = "msg ok";
                // Lock the form — treat as already replied (current admin)
                if (section) section.hidden = true;
                const detail = document.getElementById("fbDetail");
                if (detail) {
                    const existing = detail.querySelector(".fb-reply-existing");
                    const block =
                        '<div class="fb-reply-existing"><strong>Reply by you</strong> · just now' +
                        '<div style="margin-top:6px;white-space:pre-wrap;">' +
                        esc(text) +
                        '</div><p style="margin:10px 0 0;opacity:0.75;font-size:12px;">This feedback already has a reply. Editing is disabled.</p></div>';
                    if (existing) {
                        existing.outerHTML = block;
                    } else {
                        detail.insertAdjacentHTML("beforeend", block);
                    }
                }
                loadFeedbacks();
            } else {
                msg.textContent = (data && data.message) ? data.message : "Failed to send reply.";
                msg.className = "msg err";
            }
        } catch (err) {
            console.error(err);
            msg.textContent = "Network error. Please try again.";
            msg.className = "msg err";
        } finally {
            sending = false;
            btn.disabled = false;
        }
    };
})();