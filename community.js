/* LUMI Community v7 – full-screen BG (server-set, no flash), top nav, search in hero */

const DEFAULT_BG = "https://cdn.phototourl.com/free/2026-07-02-1ca33f30-460f-4b52-85ab-0fd7c1a21fbf.jpg";
const CLEAR_BG = "https://cdn.phototourl.com/member/2026-07-04-eff642af-f424-4398-ac26-336e35c1dea9.png";

const bgLayer = document.getElementById("bgLayer");
const stage = document.getElementById("stage");
const fade = document.getElementById("fade");

let meUsername = "";
let chatPartner = null;
let pendingImage = null;
let currentSearch = "";

function esc(s) {
    if (s == null) return "";
    return String(s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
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
    } catch (e) {
        return str;
    }
}

async function api(action, opts) {
    opts = opts || {};
    let url = "community_api.php?action=" + encodeURIComponent(action);
    if (opts.query) {
        Object.keys(opts.query).forEach(function (k) {
            if (opts.query[k] !== undefined && opts.query[k] !== "") {
                url += "&" + encodeURIComponent(k) + "=" + encodeURIComponent(opts.query[k]);
            }
        });
    }
    const conf = { method: opts.body ? "POST" : "GET", credentials: "same-origin", headers: {} };
    if (opts.body) {
        conf.headers["Content-Type"] = "application/json";
        conf.body = JSON.stringify(Object.assign({ action: action }, opts.body));
    }
    const res = await fetch(url, conf);
    return res.json();
}

/* Background is already set by PHP on first paint.
   Only refresh silently if server returns something different — never flash default. */
/* Background is painted by PHP. Do not change it in JS (prevents flash/black). */
async function syncBackgroundQuiet() {
    return;
}

/* Designs only show on Background / Puppet pages — not here */
async function loadPuppets() {
    if (stage) stage.innerHTML = "";
}
function showPanel(name) {
    document.querySelectorAll(".panel").forEach(function (p) {
        p.classList.toggle("active", p.id === "panel-" + name);
    });
    document.querySelectorAll(".icon-box").forEach(function (t) {
        t.classList.toggle("active", t.getAttribute("data-panel") === name);
    });
    if (name === "home") {
        document.getElementById("feed").hidden = false;
        document.getElementById("detail").hidden = true;
        document.getElementById("detail").innerHTML = "";
        document.getElementById("homeSearchRow").hidden = false;
        loadFeed(currentSearch);
    } else {
        document.getElementById("homeSearchRow").hidden = true;
    }
    if (name === "inbox") loadInbox();
    if (name === "chat") loadChats();
    if (name === "profile") loadProfile();
}

document.querySelectorAll(".icon-box").forEach(function (btn) {
    btn.addEventListener("click", function () {
        showPanel(btn.getAttribute("data-panel"));
    });
});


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
        data.announcements.forEach(function (a) {
            const div = document.createElement("div");
            div.className = "announce";
            let unpin = "";
            if (window.LUMI_IS_ADMIN) {
                unpin = '<button type="button" class="btn-ghost unpin" data-id="' + a.id + '">Unpin</button>';
            }
            div.innerHTML =
                '<div class="a-head"><span class="a-title">📌 ' + esc(a.title) + "</span>" + unpin + "</div>" +
                '<div class="a-body">' + esc(a.body) + "</div>" +
                '<div class="a-meta">By @' + esc(a.admin_username) + " · " + timeAgo(a.created_at) + "</div>";
            const ub = div.querySelector(".unpin");
            if (ub) {
                ub.onclick = async function () {
                    await api("announce_unpin", { body: { id: a.id } });
                    loadAnnouncements();
                };
            }
            box.appendChild(div);
        });
    } catch (e) {}
}

async function loadFeed(q) {
    const feed = document.getElementById("feed");
    feed.innerHTML = '<p class="empty">Loading posts…</p>';
    try {
        const data = await api("feed", { query: q ? { q: q } : {} });
        if (!data.success) {
            feed.innerHTML = '<p class="empty">' + esc(data.message || "Failed to load") + "</p>";
            return;
        }
        const posts = data.posts || [];
        if (!posts.length) {
            feed.innerHTML = '<p class="empty">No posts yet. Tap Create to write the first one!</p>';
            return;
        }
        feed.innerHTML = "";
        posts.forEach(function (p) {
            const card = document.createElement("article");
            card.className = "feed-card feed-item";
            let top = "";
            if (p.top_comment) {
                top =
                    '<div class="top-c fi-top-comment"><strong>@' +
                    esc(p.top_comment.username) +
                    ":</strong> " +
                    esc(p.top_comment.body) +
                    "</div>";
            }
            card.innerHTML =
                '<div class="meta"><span class="user">@' +
                esc(p.username) +
                '</span><span class="when">' +
                timeAgo(p.created_at) +
                "</span></div>" +
                '<h3 class="fi-title">' +
                esc(p.title) +
                "</h3>" +
                '<div class="preview fi-preview">' +
                esc(p.body_preview || p.body || "") +
                "</div>" +
                top +
                '<div class="stats fi-stats"><span>👍 ' +
                (p.likes || 0) +
                "</span><span>👎 " +
                (p.dislikes || 0) +
                "</span><span>💬 " +
                (p.comment_count || 0) +
                "</span></div>";
            card.addEventListener("click", function () {
                openPost(p.id);
            });
            feed.appendChild(card);
        });
    } catch (e) {
        feed.innerHTML = '<p class="empty">Could not load posts. Are you logged in?</p>';
    }
}

async function openPost(id) {
    document.getElementById("feed").hidden = true;
    document.getElementById("homeSearchRow").hidden = true;
    const detail = document.getElementById("detail");
    detail.hidden = false;
    detail.innerHTML = '<p class="empty">Loading…</p>';

    const data = await api("feed", { query: { post_id: id } });
    if (!data.success || !data.post) {
        detail.innerHTML = '<p class="empty">Post not found.</p>';
        return;
    }
    const post = data.post;
    const likeOn = post.my_reaction === "like" ? " on-like" : "";
    const disOn = post.my_reaction === "dislike" ? " on-dislike" : "";
    let comments = "";
    (post.comments || []).forEach(function (c) {
        const cl = c.my_reaction === "like" ? " on-like" : "";
        const cd = c.my_reaction === "dislike" ? " on-dislike" : "";
        const ch = c.my_helpful === "helpful" ? " on-helpful" : "";
        comments +=
            '<div class="comment">' +
            '<div class="cu" data-u="' +
            esc(c.username) +
            '">@' +
            esc(c.username) +
            "</div>" +
            '<div class="cb">' +
            esc(c.body) +
            "</div>" +
            '<div class="reacts">' +
            '<button type="button" class="rbtn' +
            cl +
            '" data-t="comment" data-id="' +
            c.id +
            '" data-r="like">👍 ' +
            (c.likes || 0) +
            "</button>" +
            '<button type="button" class="rbtn' +
            cd +
            '" data-t="comment" data-id="' +
            c.id +
            '" data-r="dislike">👎 ' +
            (c.dislikes || 0) +
            "</button>" +
            '<button type="button" class="rbtn' +
            ch +
            '" data-t="comment" data-id="' +
            c.id +
            '" data-r="helpful">✨ Helpful ' +
            (c.helpful || 0) +
            "</button></div></div>";
    });

    // User-requested detail markup
    detail.innerHTML =
        '<button type="button" class="btn-ghost back" id="backFeed">← All posts</button>' +
        '<div class="card">' +
        '<div class="meta"><span class="user">@' +
        esc(post.username) +
        '</span><span class="when">' +
        timeAgo(post.created_at) +
        '</span></div>' +
        '<div class="title">' +
        esc(post.title) +
        '</div>' +
        '<div class="body">' +
        esc(post.body) +
        '</div>' +
        (post.image_data ? '<img class="post-img" src="' + post.image_data + '" alt="">' : '') +
        '<div class="reacts">' +
        '<button type="button" class="rbtn' +
        likeOn +
        '" data-t="post" data-id="' +
        post.id +
        '" data-r="like">👍 ' +
        (post.likes || 0) +
        '</button>' +
        '<button type="button" class="rbtn' +
        disOn +
        '" data-t="post" data-id="' +
        post.id +
        '" data-r="dislike">👎 ' +
        (post.dislikes || 0) +
        '</button></div>' +
        '<h3>Comments</h3>' +
        (comments || '<p class="empty">No comments yet.</p>') +
        '<div class="comment-form">' +
        '<input type="text" id="cInput" placeholder="Write a comment…">' +
        '<button type="button" class="btn-primary" id="cBtn">Post</button>' +
        '</div></div>';

    document.getElementById("backFeed").onclick = function () {
        document.getElementById("detail").hidden = true;
        document.getElementById("detail").innerHTML = "";
        document.getElementById("feed").hidden = false;
        document.getElementById("homeSearchRow").hidden = false;
        loadFeed(currentSearch);
    };

    detail.querySelectorAll(".rbtn").forEach(function (btn) {
        btn.onclick = async function (e) {
            e.preventDefault();
            e.stopPropagation();
            let r = btn.getAttribute("data-r");
            const type = btn.getAttribute("data-t");
            const id = parseInt(btn.getAttribute("data-id"), 10);
            if (btn.classList.contains("on-like") || btn.classList.contains("on-dislike") || btn.classList.contains("on-helpful")) {
                r = "none";
            }
            const data = await api("react", {
                body: { target_type: type, target_id: id, reaction: r }
            });
            if (!data.success) return;
            // Soft update — no full screen reload
            if (type === "post") {
                const row = detail.querySelector(".reacts");
                if (!row) return;
                const likeBtn = row.querySelector('[data-r="like"]');
                const disBtn = row.querySelector('[data-r="dislike"]');
                if (likeBtn) {
                    likeBtn.classList.toggle("on-like", data.my_reaction === "like");
                    likeBtn.classList.remove("on-dislike");
                    likeBtn.textContent = "👍 " + (data.likes || 0);
                }
                if (disBtn) {
                    disBtn.classList.toggle("on-dislike", data.my_reaction === "dislike");
                    disBtn.classList.remove("on-like");
                    disBtn.textContent = "👎 " + (data.dislikes || 0);
                }
            } else if (r === "helpful" || btn.getAttribute("data-r") === "helpful") {
                btn.classList.toggle("on-helpful", data.my_helpful === "helpful");
                btn.textContent = "✨ Helpful " + (data.helpful || 0);
            } else {
                const parent = btn.closest(".comment");
                if (!parent) return;
                const likeBtn = parent.querySelector('[data-r="like"]');
                const disBtn = parent.querySelector('[data-r="dislike"]');
                if (likeBtn && data.likes !== undefined) {
                    likeBtn.classList.toggle("on-like", data.my_reaction === "like");
                    likeBtn.classList.remove("on-dislike");
                    likeBtn.textContent = "👍 " + data.likes;
                }
                if (disBtn && data.dislikes !== undefined) {
                    disBtn.classList.toggle("on-dislike", data.my_reaction === "dislike");
                    disBtn.classList.remove("on-like");
                    disBtn.textContent = "👎 " + data.dislikes;
                }
            }
        };
    });

    document.getElementById("cBtn").onclick = async function () {
        const body = document.getElementById("cInput").value.trim();
        if (!body) return;
        const res = await api("comment", { body: { post_id: post.id, body: body } });
        if (res.success) openPost(post.id);
        else alert(res.message || "Failed");
    };
}

document.getElementById("searchBtn").onclick = function () {
    currentSearch = document.getElementById("postSearch").value.trim();
    document.getElementById("clearSearchBtn").style.display = currentSearch ? "" : "none";
    loadFeed(currentSearch);
};
document.getElementById("clearSearchBtn").onclick = function () {
    document.getElementById("postSearch").value = "";
    currentSearch = "";
    this.style.display = "none";
    loadFeed();
};
document.getElementById("postSearch").addEventListener("keydown", function (e) {
    if (e.key === "Enter") document.getElementById("searchBtn").click();
});

document.getElementById("postImage").onchange = function () {
    pendingImage = null;
    const nameEl = document.getElementById("postImageName");
    const f = this.files[0];
    if (!f) {
        if (nameEl) nameEl.textContent = "No file chosen";
        return;
    }
    if (nameEl) nameEl.textContent = f.name;
    if (!f.type.startsWith("image/")) {
        document.getElementById("createMsg").textContent = "Images only.";
        document.getElementById("createMsg").className = "msg err";
        return;
    }
    const r = new FileReader();
    r.onload = function (ev) {
        pendingImage = ev.target.result;
    };
    r.readAsDataURL(f);
};

document.getElementById("publishBtn").onclick = async function () {
    const title = document.getElementById("postTitle").value.trim();
    const body = document.getElementById("postBody").value.trim();
    const msg = document.getElementById("createMsg");
    if (!title || !body) {
        msg.textContent = "Title and body required.";
        msg.className = "msg err";
        return;
    }
    const res = await api("create_post", { body: { title: title, body: body, image: pendingImage } });
    if (res.success) {
        msg.textContent = "Published!";
        msg.className = "msg ok";
        document.getElementById("postTitle").value = "";
        document.getElementById("postBody").value = "";
        document.getElementById("postImage").value = "";
        var pn = document.getElementById("postImageName");
        if (pn) pn.textContent = "No file chosen";
        pendingImage = null;
        showPanel("home");
    } else {
        msg.textContent = res.message || "Failed";
        msg.className = "msg err";
    }
};

async function loadInbox() {
    const box = document.getElementById("notifList");
    box.innerHTML = '<p class="empty">Loading…</p>';
    const data = await api("notifications");
    if (!data.success || !(data.notifications || []).length) {
        box.innerHTML = '<p class="empty">No notifications.</p>';
        document.getElementById("badge").style.display = "none";
        return;
    }
    let unread = 0;
    box.innerHTML = "";
    data.notifications.forEach(function (n) {
        if (!parseInt(n.is_read, 10)) unread++;
        const div = document.createElement("div");
        div.className = "notif " + (parseInt(n.is_read, 10) ? "read" : "unread");
        div.innerHTML =
            '<div class="dot"></div><div><div>' +
            esc(n.message) +
            '</div><div class="ntime">' +
            timeAgo(n.created_at) +
            "</div></div>";
        div.onclick = async function () {
            await api("mark_one_read", { body: { id: n.id } });
            if (n.type === "message") {
                showPanel("chat");
                openChat(n.from_username);
            } else if (n.related_post_id) {
                showPanel("home");
                openPost(n.related_post_id);
            }
            loadInbox();
        };
        box.appendChild(div);
    });
    const badge = document.getElementById("badge");
    if (unread > 0) {
        badge.textContent = unread;
        badge.style.display = "";
    } else badge.style.display = "none";
}
document.getElementById("markReadBtn").onclick = async function () {
    await api("mark_notifications_read", { body: {} });
    loadInbox();
};

async function loadChats() {
    const data = await api("chat_list");
    const list = document.getElementById("convList");
    if (!data.success || !(data.conversations || []).length) {
        list.innerHTML = '<p class="empty" style="padding:8px;">No chats yet.</p>';
        return;
    }
    list.innerHTML = "";
    data.conversations.forEach(function (c) {
        const d = document.createElement("div");
        d.className = "conv" + (chatPartner === c.partner_username ? " active" : "");
        d.innerHTML =
            "<span>@" +
            esc(c.partner_username) +
            "</span>" +
            (parseInt(c.unread, 10) > 0 ? "<span>" + c.unread + "</span>" : "");
        d.onclick = function () {
            openChat(c.partner_username);
        };
        list.appendChild(d);
    });
}

async function openChat(username) {
    chatPartner = username;
    document.getElementById("chatHeader").textContent = "@" + username;
    document.getElementById("chatInput").disabled = false;
    document.getElementById("chatSend").disabled = false;
    loadChats();
    const data = await api("chat_thread", { query: { with: username } });
    const box = document.getElementById("chatMessages");
    box.innerHTML = "";
    if (!data.success) {
        box.innerHTML = '<p class="empty">' + esc(data.message) + "</p>";
        return;
    }
    (data.messages || []).forEach(function (m) {
        const b = document.createElement("div");
        b.className = "bubble " + (m.mine ? "me" : "them");
        b.innerHTML = esc(m.body) + "<small>" + timeAgo(m.created_at) + "</small>";
        box.appendChild(b);
    });
    box.scrollTop = box.scrollHeight;
}

document.getElementById("chatSend").onclick = sendMsg;
document.getElementById("chatInput").addEventListener("keydown", function (e) {
    if (e.key === "Enter") sendMsg();
});
async function sendMsg() {
    if (!chatPartner) return;
    const input = document.getElementById("chatInput");
    const body = input.value.trim();
    if (!body) return;
    const res = await api("chat_send", { body: { to: chatPartner, body: body } });
    if (res.success) {
        input.value = "";
        openChat(chatPartner);
    }
}

let searchT = null;
document.getElementById("userSearch").addEventListener("input", function () {
    const q = this.value.trim();
    const box = document.getElementById("userResults");
    clearTimeout(searchT);
    if (!q) {
        box.innerHTML = "";
        return;
    }
    searchT = setTimeout(async function () {
        const data = await api("user_search", { query: { q: q } });
        box.innerHTML = "";
        (data.users || []).forEach(function (u) {
            const d = document.createElement("div");
            d.textContent = "@" + u.username;
            d.onclick = function () {
                document.getElementById("userSearch").value = "";
                box.innerHTML = "";
                openChat(u.username);
            };
            box.appendChild(d);
        });
    }, 250);
});

async function loadProfile(user) {
    const view = document.getElementById("profileView");
    view.innerHTML = '<p class="empty">Loading…</p>';
    const data = await api("profile", user ? { query: { user: user } } : {});
    if (!data.success) {
        view.innerHTML = '<p class="empty">' + esc(data.message) + "</p>";
        return;
    }
    const p = data.profile;
    let posts = "";
    (p.posts || []).forEach(function (x) {
        posts +=
            '<div class="ppost"><strong>' +
            esc(x.title) +
            "</strong><div style='font-size:12px;opacity:0.7;'>👍 " +
            x.likes +
            " · 👎 " +
            x.dislikes +
            " · 💬 " +
            x.comment_count +
            " · " +
            timeAgo(x.created_at) +
            "</div></div>";
    });
    view.innerHTML =
        '<div class="profile-head"><h2>@' +
        esc(p.username) +
        "</h2>" +
        (p.name ? "<div>" + esc(p.name) + "</div>" : "") +
        '<div style="opacity:0.65;font-size:13px;">Joined · ' +
        esc(p.joined || "Recently") +
        '</div><div class="score">Contribution: ' +
        (p.contribution_score || 0) +
        "</div>" +
        (p.bio ? '<p style="margin-top:10px;">' + esc(p.bio) + "</p>" : "") +
        "</div><h3>Posts</h3>" +
        (posts || '<p class="empty">No posts.</p>');
}

window.onload = async function () {
    // BG already painted by PHP — do not change it
    // Puppets load in background (non-blocking feel)
    loadPuppets();

    try {
        const me = await api("me");
        if (!me.success) {
            alert("Please log in first.");
            location.href = "index.php";
            return;
        }
        meUsername = me.username;
    } catch (e) {
        alert("Please log in first.");
        location.href = "index.php";
        return;
    }

    loadAnnouncements();
    loadFeed();
    loadInbox();
};


(function () {
    var btn = document.getElementById("annPublishBtn");
    if (!btn) return;
    btn.onclick = async function () {
        var title = document.getElementById("annTitle").value.trim();
        var body = document.getElementById("annBody").value.trim();
        var msg = document.getElementById("annMsg");
        if (!title || !body) {
            msg.textContent = "Title and message required.";
            msg.className = "msg err";
            return;
        }
        var res = await api("announce_create", { body: { title: title, body: body } });
        if (res.success) {
            msg.textContent = "Pinned!";
            msg.className = "msg ok";
            document.getElementById("annTitle").value = "";
            document.getElementById("annBody").value = "";
            loadAnnouncements();
            showPanel("home");
        } else {
            msg.textContent = res.message || "Failed";
            msg.className = "msg err";
        }
    };
})();