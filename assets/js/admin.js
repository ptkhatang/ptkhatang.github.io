/* PTK Hạ Tầng — chế độ quản trị: đăng nhập, sửa trực tiếp trên trang, lưu vào GitHub.
   Mã đăng nhập (GitHub token) chỉ nằm trong trình duyệt của người quản trị, không ghi vào website. */
(function () {
  if (window.PTK_ADMIN) return;
  var API = "https://api.github.com";
  var KEY = "ptk-admin-token", CONFIG_PATH = "assets/js/config.js", MAX_FILE = 40 * 1024 * 1024;
  var C = window.PTK_CONFIG || {};
  var root = document.body.getAttribute("data-root") || "";
  var base = new URL(root || "./", location.href).pathname;
  var pagePath = decodeURIComponent(location.pathname.slice(base.length)) || "index.html";
  if (!/\.html?$/.test(pagePath)) pagePath += ".html";
  var site = detectSite();
  var branch = site.branch || "main", token = "", user = "", editing = false, dirty = false, busy = false;
  var main = document.getElementById("main"), bar, sel = null, undo = [], lastSnap = 0, lastEl = null, lastRange = null;
  var source = "", sourceSha = "", meta = {}, pending = {}, tocFollow = {};

  function detectSite() {
    var s = C.site || {}, m = location.hostname.match(/^([^.]+)\.github\.io$/i);
    if (!m) return { owner: s.owner || C.githubOwner, repo: s.repo || C.githubRepo, branch: s.branch };
    var first = base.split("/").filter(Boolean)[0];
    return { owner: m[1], repo: first || m[1] + ".github.io", branch: s.branch };
  }

  // ---------- Tiện ích ----------
  function h(tag, attrs) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") e.textContent = attrs[k];
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]);
      else if (typeof attrs[k] !== "string") e[k] = attrs[k];
      else e.setAttribute(k, attrs[k]);
    });
    [].slice.call(arguments, 2).forEach(function (c) { if (c != null) e.append(c); });
    return e;
  }
  function all(s, el) { return [].slice.call((el || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function lf(s) { return s.replace(/\r\n/g, "\n").trim(); }
  function slug(s) {
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  }
  function safeUrl(u) {
    u = (u || "").trim();
    if (/^(www\.|[a-z0-9.-]+\.(com|vn|net|org|be)(\/|$))/i.test(u)) u = "https://" + u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u.replace(/[\s\u0000-\u001f]/g, "")) && !/^(https?|mailto|tel):/i.test(u)) return "";
    return u;
  }
  var toastTimer;
  function toast(msg, kind, stay) {
    var t = document.getElementById("ptk-toast") || document.body.appendChild(h("div", { id: "ptk-toast", role: "status" }));
    t.className = kind || ""; t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    if (!stay) toastTimer = setTimeout(hideToast, 7000);
  }
  function hideToast() { var t = document.getElementById("ptk-toast"); if (t) t.hidden = true; }
  function fail(e) { toast(e.message, "bad"); }
  // submit: {text, run}; run trả về Promise, lỗi hiện ngay trong hộp thoại
  function dialog(title, body, submit) {
    var err = h("p", { class: "ptk-err", role: "alert" }), foot = h("footer", {}, err);
    var form = h("form", {}, h("header", {}, h("h2", { text: title }), h("button", { type: "button", class: "ptk-x", "aria-label": "Đóng", text: "×", onclick: function () { d.close(); } })),
      h("div", { class: "ptk-dbody" }, body), foot);
    var d = h("dialog", { class: "ptk-dialog", "aria-label": title }, form);
    d.showError = function (e) { err.textContent = e.message; };
    if (submit) foot.append(h("button", { type: "submit", class: "ptk-b ptk-main", text: submit.text }));
    form.addEventListener("submit", function (e) {
      e.preventDefault(); if (!submit) return;
      var btn = foot.querySelector("[type=submit]"); btn.disabled = true; err.textContent = "";
      Promise.resolve().then(submit.run).then(function () { d.close(); }).catch(d.showError).then(function () { btn.disabled = false; });
    });
    d.addEventListener("close", function () { d.remove(); });
    document.body.append(d); d.showModal();
    return d;
  }
  function field(label, input, help) { return h("label", { class: "ptk-field" }, h("span", { text: label }), input, help ? h("small", { text: help }) : null); }
  function check(input, label) { return h("label", { class: "ptk-check" }, input, " " + label); }
  function inp(value, attrs) { var i = h("input", Object.assign({ type: "text" }, attrs)); i.value = value == null ? "" : value; return i; }

  // ---------- GitHub ----------
  function gh(path, method, body) {
    return fetch(API + path, {
      method: method || "GET", cache: "no-store",
      headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + token },
      body: body ? JSON.stringify(body) : undefined
    }).catch(function () { throw new Error("Không kết nối được GitHub. Kiểm tra mạng rồi thử lại."); }).then(function (r) {
      if (r.ok) return r.json();
      return r.json().catch(function () { return {}; }).then(function (j) {
        var e = new Error({
          401: "Mã đăng nhập sai hoặc đã hết hạn.",
          403: "GitHub từ chối: mã cần quyền Contents (Read and write), hoặc bạn thao tác quá nhanh.",
          404: "Không tìm thấy kho " + site.owner + "/" + site.repo + ", hoặc mã không có quyền với kho này."
        }[r.status] || "GitHub báo lỗi " + r.status + ": " + (j.message || ""));
        e.status = r.status; throw e;
      });
    });
  }
  function repo(p) { return "/repos/" + encodeURIComponent(site.owner) + "/" + encodeURIComponent(site.repo) + p; }
  function enc(p) { return p.split("/").map(encodeURIComponent).join("/"); }
  function readFile(path, ref) {
    return gh(repo("/contents/" + enc(path) + "?ref=" + encodeURIComponent(ref || branch))).then(function (j) {
      var bytes = Uint8Array.from(atob((j.content || "").replace(/\s/g, "")), function (c) { return c.charCodeAt(0); });
      return { text: new TextDecoder().decode(bytes), sha: j.sha };
    });
  }
  function toBase64(blob) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(",")[1] || ""); };
      r.onerror = function () { no(new Error("Không đọc được file.")); };
      r.readAsDataURL(blob);
    });
  }
  // files: [{path, text | blob | remove}] — tất cả vào một lần lưu, hoặc không có gì thay đổi
  function commit(files, message) {
    var head, tree;
    // Ghi rõ tác giả chung: nếu bỏ trống, GitHub tự lấy tên và có thể cả email của người đăng nhập
    var who = { name: C.productName || "Website", email: site.owner + "@users.noreply.github.com" };
    return gh(repo("/git/ref/heads/" + enc(branch))).then(function (r) { head = r.object.sha; return gh(repo("/git/commits/" + head)); })
      .then(function (c) {
        tree = c.tree.sha;
        return files.reduce(function (p, f) {
          return p.then(function (list) {
            var item = { path: f.path, mode: "100644", type: "blob" };
            if (f.remove) { item.sha = null; return list.concat(item); }
            if (f.text != null) { item.content = f.text; return list.concat(item); }
            return toBase64(f.blob).then(function (x) { return gh(repo("/git/blobs"), "POST", { content: x, encoding: "base64" }); })
              .then(function (x) { item.sha = x.sha; return list.concat(item); });
          });
        }, Promise.resolve([]));
      })
      .then(function (items) { return gh(repo("/git/trees"), "POST", { base_tree: tree, tree: items }); })
      .then(function (t) { return gh(repo("/git/commits"), "POST", { message: message, tree: t.sha, parents: [head], author: who, committer: who }); })
      .then(function (c) { return gh(repo("/git/refs/heads/" + enc(branch)), "PATCH", { sha: c.sha }); });
  }
  // GitHub Pages cần khoảng 1–2 phút để dựng lại trang; chờ rồi báo khi đã lên mạng
  function waitLive(path, text, done) {
    var n = 0, url = base + enc(path);
    toast("Đã lưu. Website sẽ cập nhật sau khoảng 1–2 phút…", "ok", true);
    (function poll() {
      fetch(url + "?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : null; }).catch(function () { return null; }).then(function (t) {
        if (t != null && lf(t) === lf(text)) {
          return fetch(url, { cache: "reload" }).catch(function () { }).then(function () {
            toast("Thay đổi đã lên mạng.", "ok");
            if (!editing && !document.querySelector(".ptk-dialog[open]")) setTimeout(function () { if (!editing && !document.querySelector(".ptk-dialog[open]")) done(); }, 1200);
          });
        }
        if (++n < 30) setTimeout(poll, 8000);
        else toast("Đã lưu, nhưng website cập nhật chậm hơn thường lệ. Hãy tải lại trang sau vài phút.", "ok");
      });
    })();
  }
  function reload() { location.reload(); }
  function readConfig() {
    return readFile(CONFIG_PATH).then(function (f) {
      var w = {}; new Function("window", f.text)(w); // chính là file mà mọi trang vẫn nạp
      return w.PTK_CONFIG;
    });
  }
  function saveConfig(c, extra, msg) {
    var text = "/* CẤU HÌNH WEBSITE PTK — sửa bằng nút Đăng nhập › Cài đặt web, hoặc sửa trực tiếp file này */\nwindow.PTK_CONFIG = " + JSON.stringify(c, null, 2) + ";\n";
    return commit(extra.concat({ path: CONFIG_PATH, text: text }), msg).then(function () { C = window.PTK_CONFIG = c; return text; });
  }

  // ---------- Đăng nhập ----------
  function verify(t) {
    token = t;
    return gh(repo("")).then(function (r) {
      branch = site.branch || r.default_branch || "main";
      // Tạo thử một blob không gắn vào đâu: cách duy nhất biết chắc mã có quyền ghi
      return gh(repo("/git/blobs"), "POST", { content: "ptk", encoding: "utf-8" });
    }).then(function () { return gh("/user").catch(function () { return {}; }); })
      .then(function (u) { user = u.login || "đã đăng nhập"; }).catch(function (e) { token = ""; throw e; });
  }
  function login() {
    if (token) return;
    var code = inp("", { type: "password", name: "password", autocomplete: "current-password", required: true, placeholder: "github_pat_…" });
    var keep = h("input", { type: "checkbox" });
    dialog("Đăng nhập quản trị", h("div", {},
      h("p", { text: "Dành cho người quản lý website. Sau khi đăng nhập, bạn sửa chữ, ảnh, video ngay trên trang." }),
      inp("quan-tri", { name: "username", autocomplete: "username", hidden: true }),
      field("Mã đăng nhập", code, "Mã do người bàn giao website cấp cho bạn."),
      check(keep, "Ghi nhớ trên máy này (không chọn nếu dùng máy chung)")),
      { text: "Đăng nhập", run: function () {
        var t = code.value.trim();
        return verify(t).then(function () {
          sessionStorage.setItem(KEY, t);
          if (keep.checked) localStorage.setItem(KEY, t);
          showBar(); toast("Đã đăng nhập.", "ok");
        });
      } });
    code.focus();
  }
  function logout() {
    if (dirty && !confirm("Thay đổi chưa lưu sẽ mất. Vẫn đăng xuất?")) return;
    dirty = false; sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); reload();
  }

  // ---------- Thanh công cụ ----------
  function b(text, title, run, cls) {
    return h("button", { type: "button", class: "ptk-b " + (cls || ""), title: title, text: text, onmousedown: function (e) { e.preventDefault(); }, onclick: function () { if (!busy) run(); } });
  }
  function group() { var g = h("span", { class: "ptk-group" }); g.append.apply(g, arguments); return g; }
  function showBar() {
    if (!bar) { bar = h("div", { id: "ptk-bar", role: "toolbar", "aria-label": "Công cụ quản trị" }); document.body.append(bar); document.body.classList.add("ptk-admin"); }
    bar.textContent = "";
    all("[data-ptk-login]").forEach(function (a) { a.hidden = true; });
    if (!editing) {
      bar.append(h("span", { class: "ptk-who", text: "Quản trị: " + user }), b("Sửa trang này", "Sửa chữ, ảnh, video trên trang đang xem", startEdit, "ptk-main"),
        b("Các trang", "Tạo trang mới, sắp xếp menu", pagesDialog), b("Cài đặt web", "Liên hệ, màu sắc, logo, phiên bản", settingsDialog),
        b("Lịch sử", "Xem và khôi phục bản cũ", historyDialog), b("Đăng xuất", "", logout));
      return;
    }
    var add = h("select", { "aria-label": "Thêm khối", onchange: function () { var v = add.value; add.value = ""; if (v) addBlock(v); } }, h("option", { value: "", text: "+ Thêm khối…" }));
    Object.keys(BLOCKS).forEach(function (k) { add.append(h("option", { value: k, text: BLOCKS[k][0] })); });
    var style = h("select", { "aria-label": "Kiểu đoạn", onchange: function () { var v = style.value; style.value = ""; if (v) format("formatBlock", v); } },
      h("option", { value: "", text: "Kiểu chữ…" }), h("option", { value: "h2", text: "Tiêu đề lớn" }), h("option", { value: "h3", text: "Tiêu đề nhỏ" }), h("option", { value: "p", text: "Đoạn thường" }));
    function f(name) { return function () { format(name); }; }
    var end = group(b("Tên trang", "Tiêu đề và mô tả hiện trên Google", metaDialog), b("Hoàn tác", "Ctrl+Z", undoOnce), b("Huỷ", "Bỏ mọi thay đổi chưa lưu", cancelEdit), b("Lưu và đăng", "Ctrl+S", save, "ptk-main"));
    end.classList.add("ptk-end");
    bar.append(group(add),
      group(style, b("B", "Chữ đậm", f("bold"), "ptk-bold"), b("I", "Chữ nghiêng", f("italic"), "ptk-ital"), b("• Danh sách", "Danh sách gạch đầu dòng", f("insertUnorderedList")), b("Liên kết", "Gắn hoặc đổi liên kết", editLink)),
      group(b("↑", "Đưa khối đang chọn lên", function () { move(-1); }), b("↓", "Đưa khối đang chọn xuống", function () { move(1); }), b("Rộng hơn", "Chọn khối lớn hơn bao ngoài", widen),
        b("Nhân bản", "Chép thêm một khối giống khối đang chọn", duplicate), b("Đổi ảnh/video", "Thay ảnh hoặc video đang chọn", replaceMedia), b("Cỡ gốc", "Bỏ co giãn của khối đang chọn", resetSize), b("Xoá khối", "Xoá khối đang chọn", removeSel, "ptk-danger")),
      end);
  }
  function format(name, value) {
    if (!lastRange || !main.contains(lastRange.startContainer)) return toast("Hãy đặt con trỏ vào chữ cần định dạng trước.");
    var el = editable(lastRange.startContainer), block = /^(formatBlock|insertUnorderedList)$/.test(name);
    if (block && !(el && el.matches(".prose,.ptk-text,ul,ol"))) return toast("Kiểu này chỉ dùng trong khối văn bản. Hãy thêm khối “Văn bản” trước.");
    snap(); el.focus(); var g = getSelection(); g.removeAllRanges(); g.addRange(lastRange);
    document.execCommand(name, false, value); touched();
  }
  function editable(n) { return (n.nodeType === 1 ? n : n.parentNode).closest("[contenteditable=true]"); }

  // ---------- Sửa trang ----------
  var SKIP = "svg,input,select,textarea,iframe,video,img,.toc,#timeline,#dl-assets,#dl-version,#dl-date,#dl-hint,#dl-status,.chooser,[data-cfg]";
  function mainRange(s) {
    var a = s.indexOf("<main"), o = s.indexOf(">", a) + 1, c = s.lastIndexOf("</main>");
    if (a < 0 || c < o) throw new Error("Trang này không có vùng nội dung để sửa.");
    return [o, c];
  }
  function startEdit() {
    busy = true; toast("Đang mở trang để sửa…", "", true);
    readFile(pagePath).then(function (f) {
      var r = mainRange(f.text), doc = new DOMParser().parseFromString(f.text, "text/html"), d = doc.querySelector("meta[name=description]");
      source = f.text; sourceSha = f.sha; pending = {}; undo = []; dirty = false; sel = null; lastRange = null;
      meta = { title: doc.title, desc: d ? d.content : "" };
      main.innerHTML = f.text.slice(r[0], r[1]); // bản gốc, chưa bị script của trang chèn thêm
      tocFollow = {};
      all(".toc a[href^='#']", main).forEach(function (a) { var t = document.getElementById(a.getAttribute("href").slice(1)); if (t && t.textContent.trim() === a.textContent.trim()) tocFollow[t.id] = 1; });
      all(".prose h2:not([id]),.prose h3:not([id])", main).forEach(function (x) { x.setAttribute("data-ptk-plain", ""); }); // tiêu đề cũ vốn không nằm trong mục lục
      editing = true; document.body.classList.add("ptk-editing"); buildFrame(); prepare(); showBar();
      document.execCommand("defaultParagraphSeparator", false, "p");
      toast("Bấm vào chữ để sửa. Bấm vào một khối rồi kéo các góc để co giãn, cầm nút ✥ Kéo để di chuyển.", "ok");
    }).catch(fail).then(function () { busy = false; });
  }
  function prepare() {
    all("[data-cfg]", main).forEach(function (el) {
      el.textContent = el.getAttribute("data-cfg").split(".").reduce(function (o, p) { return o ? o[p] : ""; }, C) || "";
      el.contentEditable = "false"; el.title = "Sửa trong Cài đặt web";
    });
    all("details:not([open])", main).forEach(function (d) { d.open = true; d.setAttribute("data-ptk-opened", ""); });
    [].forEach.call(main.children, function walk(el) {
      if (el.matches(SKIP)) return;
      var text = [].some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); });
      if (text || el.matches(".prose,.ptk-text,ul,ol,p,h1,h2,h3,h4,figcaption,td,th")) { el.contentEditable = "true"; el.spellcheck = false; }
      else [].forEach.call(el.children, walk);
    });
    all(".ptk-embed", main).forEach(function (e) { e.contentEditable = "false"; });
  }
  function touched() { dirty = true; setTimeout(place, 0); }
  function snap() { undo.push(main.innerHTML); if (undo.length > 60) undo.shift(); lastSnap = Date.now(); }
  function undoOnce() {
    if (!undo.length) return toast("Không còn gì để hoàn tác.");
    main.innerHTML = undo.pop(); lastEl = null; lastRange = null; sel = main.querySelector(".ptk-sel"); prepare(); touched();
  }
  function select(el) {
    if (sel) { sel.classList.remove("ptk-sel"); if (!sel.className) sel.removeAttribute("class"); }
    sel = el; if (el) el.classList.add("ptk-sel");
    place();
  }
  var ITEM = "img,figure,.btn,.card,.mod,.note,.c-item,.feature-block,.pill,tr,details,li,.pal-group,.stats>div,.prose>*,.ptk-text>*,.wrap>*,.grid-2>*,.grid-3>*,.ptk-cols>*,.module-top>*,.feature-block>*";
  function pick(t) {
    var el = t.closest(ITEM);
    if (el && main.contains(el)) return el;
    for (el = t; el && el.parentNode !== main; el = el.parentNode);
    return el;
  }
  function need() { if (sel && main.contains(sel)) return sel; toast("Hãy bấm vào một khối trên trang trước."); return null; }
  function widen() {
    var s = need(); if (!s || s.parentNode === main) return;
    var p = s.parentNode; while (p.matches(".wrap") && p.parentNode !== main && p.parentNode.children.length === 1) p = p.parentNode;
    select(p);
  }
  function move(d) {
    var s = need(); if (!s) return;
    var o = d < 0 ? s.previousElementSibling : s.nextElementSibling;
    if (!o) return toast("Khối đã ở " + (d < 0 ? "đầu" : "cuối") + ". Bấm “Rộng hơn” để di chuyển cả phần.");
    snap(); if (d < 0) o.before(s); else o.after(s); touched(); s.scrollIntoView({ block: "nearest" });
  }
  function duplicate() {
    var s = need(); if (!s) return; snap();
    var c = s.cloneNode(true); [c].concat(all("[id]", c)).forEach(function (e) { e.removeAttribute("id"); });
    s.after(c); select(c); touched();
  }
  function removeSel() {
    var s = need(); if (!s) return;
    if ((s.matches(".page-hero,.hero,.doc,.prose") || s.querySelector("#timeline,#dl-assets,#contact-form")) && !confirm("Đây là phần chính của trang. Vẫn xoá?")) return;
    snap(); select(null); s.remove(); touched();
  }
  function editLink() {
    var r = lastRange && main.contains(lastRange.startContainer) ? lastRange.cloneRange() : null, n = r && r.startContainer;
    var a = n && (n.nodeType === 1 ? n : n.parentNode).closest("a");
    if (!a && sel && sel.matches("a")) a = sel;
    if (!a && (!r || r.collapsed)) return toast("Hãy bôi đen chữ cần gắn liên kết, hoặc bấm vào nút/liên kết có sẵn.");
    var url = inp(a ? a.getAttribute("href") : "", { placeholder: "https://… hoặc lien-he.html" }), nt = h("input", { type: "checkbox" });
    nt.checked = !!a && a.target === "_blank";
    dialog("Liên kết", h("div", {}, field("Địa chỉ", url, "Để trống nếu muốn bỏ liên kết."), check(nt, "Mở ở thẻ mới")), { text: "Đồng ý", run: function () {
      var u = safeUrl(url.value); if (!u && url.value.trim()) throw new Error("Địa chỉ này không dùng được.");
      if (!a && !u) return;
      snap();
      if (!u) a.replaceWith.apply(a, [].slice.call(a.childNodes));
      else {
        if (!a) { a = document.createElement("a"); a.append(r.extractContents()); r.insertNode(a); }
        a.setAttribute("href", u); a.removeAttribute("data-href");
        if (nt.checked) { a.target = "_blank"; a.rel = "noopener"; } else a.removeAttribute("target");
      }
      touched();
    } });
  }

  // ---------- Ảnh, video ----------
  function chooseFile(accept) {
    return new Promise(function (ok) { var i = h("input", { type: "file", accept: accept, onchange: function () { if (i.files[0]) ok(i.files[0]); } }); i.click(); });
  }
  function shrink(file) { // ảnh lớn được thu về tối đa 1800px để trang tải nhanh
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return Promise.resolve(file);
    return createImageBitmap(file).then(function (im) {
      var k = Math.min(1, 1800 / Math.max(im.width, im.height)); if (k === 1 && file.size < 700000) return file;
      var c = h("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      return new Promise(function (ok) { c.toBlob(function (o) { ok(o && o.type === "image/webp" && o.size < file.size ? new File([o], file.name.replace(/\.\w+$/, "") + ".webp", { type: o.type }) : file); }, "image/webp", .86); });
    }, function () { throw new Error("Không đọc được ảnh này. Hãy dùng ảnh JPG, PNG hoặc WebP."); });
  }
  function hold(file) {
    if (file.size > MAX_FILE) throw new Error("File quá lớn (tối đa 40 MB). Với video dài, hãy đưa lên YouTube rồi dán liên kết.");
    var m = file.name.match(/^(.*?)(\.[a-z0-9]+)?$/i), u = URL.createObjectURL(file);
    pending[u] = { path: "assets/uploads/" + Date.now().toString(36) + "-" + (slug(m[1]) || "file") + (m[2] || "").toLowerCase(), blob: file };
    return u;
  }
  function pickImage() { return chooseFile("image/*").then(shrink).then(hold); }
  function embed(u) {
    var m, url; try { url = new URL(safeUrl(u)); } catch (e) { return null; }
    if (!/^https?:$/.test(url.protocol)) return null;
    var host = url.hostname.replace(/^(www|m)\./, ""), id = "";
    if (host === "youtu.be") id = url.pathname.slice(1);
    else if (/^youtube(-nocookie)?\.com$/.test(host)) id = url.searchParams.get("v") || (url.pathname.match(/\/(?:shorts|embed|live)\/([\w-]+)/) || [])[1] || "";
    if ((m = id.match(/^[\w-]{6,}/))) return { src: "https://www.youtube-nocookie.com/embed/" + m[0] };
    if (host === "vimeo.com" && (m = url.pathname.match(/\/(\d+)/))) return { src: "https://player.vimeo.com/video/" + m[1] };
    if (host === "drive.google.com" && (id = (url.pathname.match(/\/d\/([\w-]+)/) || [])[1] || url.searchParams.get("id"))) return { src: "https://drive.google.com/file/d/" + encodeURIComponent(id) + "/preview" };
    if (/(^|\.)facebook\.com$|^fb\.watch$/.test(host)) return { src: "https://www.facebook.com/plugins/video.php?show_text=false&href=" + encodeURIComponent(url.href) };
    if (/\.(mp4|webm|ogv)$/i.test(url.pathname)) return { src: url.href, file: true };
    return null;
  }
  function videoHtml(v) {
    return '<div class="ptk-embed">' + (v.file ? '<video controls="" preload="metadata" src="' + esc(v.src) + '"></video>'
      : '<iframe src="' + esc(v.src) + '" title="Video" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen="" referrerpolicy="strict-origin-when-cross-origin"></iframe>') + "</div>";
  }
  function askVideo() {
    return new Promise(function (ok) {
      var url = inp("", { placeholder: "https://www.youtube.com/watch?v=…" }), f = h("input", { type: "file", accept: "video/mp4,video/webm" });
      dialog("Thêm video", h("div", {}, field("Dán liên kết video", url, "YouTube, Facebook, Vimeo, Google Drive (đã bật chia sẻ công khai) hoặc file .mp4."), field("Hoặc chọn file từ máy (MP4, WebM, tối đa 40 MB)", f, "Video dài nên đưa lên YouTube để xem mượt hơn.")),
        { text: "Dùng video này", run: function () {
          var v = f.files[0] ? { src: hold(f.files[0]), file: true } : embed(url.value);
          if (!v) throw new Error("Chưa nhận ra liên kết video. Hãy chép lại địa chỉ từ YouTube, Facebook, Vimeo hoặc Google Drive.");
          ok(videoHtml(v));
        } });
    });
  }
  function replaceMedia() {
    var s = need(); if (!s) return;
    var v = s.closest(".ptk-embed") || s.querySelector(".ptk-embed"), im = s.matches("img") ? s : s.querySelector("img");
    if (v) return askVideo().then(function (x) { snap(); v.outerHTML = x; prepare(); touched(); });
    if (!im) return toast("Hãy bấm vào ảnh hoặc video cần thay.");
    pickImage().then(function (u) { snap(); im.src = u; touched(); }).catch(fail);
  }

  // ---------- Kéo góc để co giãn, cầm kéo để di chuyển ----------
  var FIXED = ".toc,.chooser,#timeline,#dl-assets,form,.palette,svg,.ptk-embed"; // cụm có cấu trúc riêng: chỉ di chuyển nguyên cụm
  var ROWS = "li,tr,.pal-group,.c-item,.stats>div";                                // chỉ đổi chỗ với các mục cùng danh sách
  var INLINE = "a,img,span,b,i,em,strong";
  var frame, grip, sizeTag, dropMark, chip, acting = false, skipClick = false;
  function buildFrame() {
    if (frame) return;
    frame = h("div", { id: "ptk-frame", hidden: true });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
      frame.append(h("i", { class: "ptk-h" + (c[1] < 0 ? "t" : "b") + (c[0] < 0 ? "l" : "r"), title: "Kéo để co giãn", onpointerdown: function (e) { startResize(e, c[0], c[1]); } }));
    });
    grip = h("b", { class: "ptk-grip", title: "Cầm và kéo để di chuyển khối", text: "✥ Kéo", onpointerdown: function (e) { if (!e.button && !busy && sel) startDrag(e, sel); } });
    sizeTag = h("span", { class: "ptk-size", hidden: true }); frame.append(grip, sizeTag);
    dropMark = h("div", { id: "ptk-drop", hidden: true }); chip = h("div", { id: "ptk-chip", hidden: true });
    document.body.append(frame, dropMark, chip);
    window.addEventListener("scroll", place, { passive: true }); window.addEventListener("resize", place);
    if (window.ResizeObserver) new ResizeObserver(place).observe(main);
  }
  function place() {
    if (!frame) return;
    var on = editing && sel && main.contains(sel); frame.hidden = !on; if (!on) return;
    var r = sel.getBoundingClientRect(), max = document.documentElement.clientWidth - 12, l = Math.max(12, r.left), w = Math.min(max, r.right) - l;
    frame.style.left = l + scrollX + "px"; frame.style.top = r.top + scrollY + "px"; frame.style.width = w + "px"; frame.style.height = r.height + "px";
    frame.classList.toggle("ptk-nosize", sel.matches(ROWS));
    grip.style.top = Math.min(Math.max(0, 80 - r.top), Math.max(0, r.height - 30)) - 14 + "px"; // luôn thấy nút cầm dù khối cao hơn màn hình
  }
  function px(v) { return parseFloat(v) || 0; }
  function inner(el) { // vùng chứa nội dung, không tính lề trong
    var r = el.getBoundingClientRect(), c = getComputedStyle(el), l = r.left + px(c.borderLeftWidth) + px(c.paddingLeft);
    return { left: l, width: r.right - px(c.borderRightWidth) - px(c.paddingRight) - l };
  }
  function inFlow(el) { return /^(block|flow-root|list-item|table-cell)$/.test(getComputedStyle(el.parentNode).display) && !/^inline/.test(getComputedStyle(el).display); }
  function columns(p) { // lưới có các cột bằng nhau: {n, w, gap}
    var c = getComputedStyle(p); if (c.display !== "grid") return null;
    var t = c.gridTemplateColumns.split(" ").map(px).filter(Boolean);
    return { n: t.length, w: t[0], gap: px(c.columnGap), even: t.length > 1 && t.every(function (x) { return Math.abs(x - t[0]) < 2; }) };
  }
  function unsize(el, names) {
    (names || ["w", "h", "span"]).forEach(function (n) { el.classList.remove("ptk-" + n); ({ w: ["--w", "--x"], h: ["--h"], span: ["--s"] })[n].forEach(function (p) { el.style.removeProperty(p); }); });
    if (!el.getAttribute("style")) el.removeAttribute("style"); if (!el.className) el.removeAttribute("class");
  }
  function sizeBox(s) { return s.parentNode === main && s.querySelector(":scope>.wrap") || s; } // phần trải hết màn hình: co giãn nội dung bên trong
  function resetSize() { var s = need(); if (!s) return; snap(); unsize(sizeBox(s)); unsize(s); touched(); }
  function session(move, end) { // theo dõi con trỏ tới khi thả; Esc để bỏ
    acting = true; document.body.classList.add("ptk-acting");
    function stop(ok) { return function (e) {
      if (e.type === "keydown") { if (e.key !== "Escape") return; e.preventDefault(); }
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", no); window.removeEventListener("keydown", no, true);
      acting = false; document.body.classList.remove("ptk-acting"); skipClick = true; setTimeout(function () { skipClick = false; }, 0);
      end(ok && e.type === "pointerup"); place();
    }; }
    var up = stop(true), no = stop(false);
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", no); window.addEventListener("keydown", no, true);
  }
  function startResize(e, cx, cy) {
    if (e.button || busy || !sel) return; e.preventDefault();
    var s = sel, box = sizeBox(s), whole = box !== s, media = s.matches("img,figure"), flow = !whole && inFlow(box), P = inner(box.parentNode), grid = whole ? null : columns(box.parentNode);
    var R = box.getBoundingClientRect(), H = s.getBoundingClientRect().height, x0 = e.clientX, y0 = e.clientY, moved = false, cell = 0;
    if (grid) { cell = grid.w; if (!grid.even) { var keep = box.classList.contains("ptk-w"); box.classList.remove("ptk-w"); cell = box.getBoundingClientRect().width; if (keep) box.classList.add("ptk-w"); } }
    function put(k, v) { box.style.setProperty(k, v); }
    session(function (ev) {
      var dx = (ev.clientX - x0) * cx * (whole ? 2 : 1), dy = (ev.clientY - y0) * cy, tag;
      if (!moved) { if (Math.abs(dx) + Math.abs(dy) < 4) return; moved = true; snap(); }
      if (media && Math.abs(dy) * R.width / R.height > Math.abs(dx)) dx = dy * R.width / R.height;
      if (media || Math.abs(dx) > 5 || box.classList.contains("ptk-w")) {
        var w = Math.max(60, R.width + dx);
        if (grid && grid.even && w > cell * 1.2) { // kéo rộng quá một ô: chiếm thêm cột
          var n = Math.min(grid.n, Math.max(2, Math.round((w + grid.gap) / (grid.w + grid.gap)))); unsize(box, ["w"]);
          box.classList.add("ptk-span"); put("--s", n); tag = n + "/" + grid.n + " cột";
        } else {
          if (grid) unsize(box, ["span"]);
          var full = grid ? cell : P.width, room = flow ? (cx > 0 ? P.left + P.width - R.left : R.right - P.left) : full; w = Math.min(w, room);
          var p = Math.min(100, Math.round(w / full * 100)); box.classList.add("ptk-w"); put("--w", p + "%"); tag = p + "%";
          if (whole) put("--x", "auto"); else if (grid) put("--x", cx < 0 ? "auto" : "0");
          else if (flow) put("--x", Math.max(0, Math.min(100 - p, Math.round((cx > 0 ? R.left - P.left : R.right - P.left - w) / full * 100))) + "%");
        }
      }
      if (!media && (Math.abs(dy) > 5 || s.classList.contains("ptk-h"))) { s.classList.add("ptk-h"); s.style.setProperty("--h", Math.max(20, Math.round(H + dy)) + "px"); }
      place(); sizeTag.hidden = false; sizeTag.textContent = (tag ? "Rộng " + tag + " · " : "") + "Cao " + Math.round(s.getBoundingClientRect().height) + "px";
    }, function (ok) {
      sizeTag.hidden = true; if (!moved) return;
      if (!ok) return undoOnce();
      if (s.classList.contains("ptk-h") && s.getBoundingClientRect().height > px(s.style.getPropertyValue("--h")) + 2) unsize(s, ["h"]); // thấp hơn nội dung thì không có tác dụng
      touched();
    });
  }
  function dragUnit(s) {
    var only = s.parentNode === main && s.matches(".ptk-block") && s.children.length === 1 && s.firstElementChild; // khối tự thêm: kéo nội dung, không kéo cả dải ngang
    if (only && only.matches(".wrap") && only.children.length === 1) s = only.firstElementChild;
    s = s.matches("img,.ptk-embed") && s.closest("figure") || s;
    if (s.matches(ROWS) && !s.closest(".toc")) return s;
    for (var z; s.parentNode !== main && (z = s.parentNode.closest(FIXED)) && main.contains(z);) s = z;
    return s;
  }
  function topOf(t) { while (t && t.parentNode !== main) t = t.parentNode; return t; }
  // Tìm chỗ thả: đi từ khối ngoài vào khối trong; sát mép thì đặt cạnh khối ngoài, còn lại đặt vào bên trong
  var TEXT = "p,h1,h2,h3,h4,h5,h6,a,span,b,i,em,strong,figcaption,summary,code";
  function findDrop(s, x, y) {
    var t = document.elementFromPoint(x, y), inl = s.matches(INLINE), small = inl || s.matches("figure"), el, r, z, i, e;
    if (!t || t === main || !main.contains(t)) return null;
    if (s.contains(t)) return { self: true };
    if (s.parentNode === main) return side(topOf(t), y, "y");
    if (s.matches(ROWS)) { for (el = t; el !== main && el.parentNode !== s.parentNode;) el = el.parentNode; return el === main ? null : side(el, across(el) ? x : y, across(el) ? "x" : "y"); }
    var sec = topOf(t); r = sec.getBoundingClientRect();
    if (y - r.top < 16 || r.bottom - y < 16) return side(sec, y, "y", true);
    var solid = FIXED + ",table,ul,ol,details,figure,.c-item,.stats,.btn,.pill" + (small ? "" : ",.card,.mod,.note"); // không thả vào bên trong các khối này
    var box = t.closest(".wrap"), list = [], up = []; if (!box || !main.contains(box)) box = sec;
    for (e = t; e !== box; e = e.parentNode) up.unshift(e);
    for (i = 0; i < up.length; i++) {
      e = up[i]; if (e.parentNode.matches(TEXT) && !(inl && e.matches("img,.btn,.pill") && !e.parentNode.matches("a"))) break;
      list.push(e); if (e.matches(solid)) break;
    }
    for (i = 0; i < list.length; i++) {
      el = list[i]; r = el.getBoundingClientRect(); var last = i === list.length - 1;
      if (last) break;
      if (across(el)) { z = Math.min(70, r.width * .14); if (x - r.left < z || r.right - x < z) return cell(el, x, s); }
      else if (y - r.top < 8 || r.bottom - y < 8) return side(el, y, "y");
    }
    el = list.length ? list[list.length - 1] : box;
    if (el === box || (el === t && !el.matches(solid + "," + TEXT) && el.children.length)) { // đang ở khoảng trống của một khối chứa
      e = nearest(el, s, x, y); if (!e) return el.contains(s) ? { self: true } : el === box ? side(sec, y, "y", true) : side(el, y, "y");
      if (across(e)) return cell(e, x, s);
      r = e.getBoundingClientRect(); z = inner(el);
      if (!inl && y > r.top - 12 && y < r.bottom + 12) { // cạnh một khối hẹp: lấp khoảng trống bên trái/phải
        if (x > r.right + 10 && z.left + z.width - r.right > 140) return { el: e, after: true, axis: "x", cols: true, area: [r.right + 12, r.top, z.left + z.width - r.right - 12, r.height] };
        if (x < r.left - 10 && r.left - z.left > 140) return { el: e, after: false, axis: "x", cols: true, area: [z.left, r.top, r.left - z.left - 12, r.height] };
      }
      return side(e, y, "y");
    }
    if (el === s || (el.contains(s) && el.children.length === 1)) return { self: true };
    if (across(el)) return cell(el, x, s);
    r = el.getBoundingClientRect(); // sát mép trái/phải của một khối: xếp hai khối cạnh nhau
    if (!inl && !el.matches(INLINE) && innerWidth > 900 && r.width > 320 && (x - r.left < r.width * .16 || r.right - x < r.width * .16)) return { el: el, after: x > r.left + r.width / 2, axis: "x", cols: true };
    return side(el, y, "y");
  }
  function cell(el, x, s) { // cạnh một khối trong lưới; nếu ô kế bên đang trống thì tô cả ô
    var to = side(el, x, "x"), g = columns(el.parentNode); if (!g || g.n < 2) return to;
    var c = getComputedStyle(el.parentNode).gridTemplateColumns.split(" ").map(px), P = inner(el.parentNode), r = el.getBoundingClientRect(), l = P.left, k = 0;
    if (to.after) for (; k < c.length && l < r.right - 2; k++) l += c[k] + g.gap; else for (; k < c.length && l + c[k] + g.gap < r.left - 2; k++) l += c[k] + g.gap;
    if (k >= c.length || (!to.after && l > r.left - 10)) return to;
    var used = [].some.call(el.parentNode.children, function (o) { var q = o.getBoundingClientRect(); return o !== s && o !== el && q.left < l + c[k] - 5 && q.right > l + 5 && q.top < r.bottom - 5 && q.bottom > r.top + 5; });
    if (!used) to.area = [l, r.top, c[k], r.height];
    return to;
  }
  function nearest(p, s, x, y) {
    return [].filter.call(p.children, function (c) { return c !== s && c.offsetHeight; }).sort(function (a, b) { return far(a) - far(b); })[0];
    function far(c) { var r = c.getBoundingClientRect(), dy = Math.max(r.top - y, y - r.bottom, 0), dx = Math.max(r.left - x, x - r.right, 0); return dy * 4 + dx; }
  }
  function across(el) { // các khối cùng cấp có đang xếp ngang không
    var c = getComputedStyle(el.parentNode), g = columns(el.parentNode);
    return g ? g.n > 1 : /flex/.test(c.display) ? !/column/.test(c.flexDirection) : /^inline/.test(getComputedStyle(el).display);
  }
  function side(el, v, axis, section) { var r = el.getBoundingClientRect(); return { el: el, axis: axis, section: section, after: v > (axis === "x" ? r.left + r.width / 2 : r.top + r.height / 2) }; }
  function shiftTo(s, dx) { // khối đã thu hẹp: kéo ngang để đặt trái, giữa, phải
    if (!s.classList.contains("ptk-w") || !inFlow(s)) return null;
    var P = inner(s.parentNode), R = s.getBoundingClientRect(), w = R.width / P.width * 100, p = Math.max(0, Math.min(100 - w, (R.left + dx - P.left) / P.width * 100));
    [0, (100 - w) / 2, 100 - w].forEach(function (k) { if (Math.abs(p - k) < 3) p = k; });
    return { p: Math.round(p * 10) / 10, left: P.left + p / 100 * P.width, r: R };
  }
  function mark(l, t, w, hh, box) { dropMark.hidden = false; dropMark.className = box ? "ptk-box" : ""; dropMark.style.cssText = "left:" + l + "px;top:" + t + "px;width:" + w + "px;height:" + hh + "px"; }
  function startDrag(e, from) {
    e.preventDefault();
    var s = dragUnit(from), x0 = e.clientX, y0 = e.clientY, x = x0, y = y0, scroll0 = scrollY, to = null, shift = null, on = false, timer;
    function look() {
      to = findDrop(s, x, y); shift = to && to.self && Math.abs(y - y0 + scrollY - scroll0) < 60 ? shiftTo(s, x - x0) : null; dropMark.hidden = true;
      if (shift) return mark(shift.left, shift.r.top, shift.r.width, shift.r.height, true);
      if (!to || to.self) return;
      if (to.area) return mark(to.area[0], to.area[1], to.area[2], to.area[3], true);
      var r = to.el.getBoundingClientRect();
      if (to.axis === "x") mark((to.after ? r.right + 4 : r.left - 8), r.top, 4, r.height); else mark(Math.max(0, r.left), (to.after ? r.bottom + 2 : r.top - 6), r.width, 4);
    }
    session(function (ev) {
      x = ev.clientX; y = ev.clientY;
      if (!on) {
        if (Math.abs(x - x0) + Math.abs(y - y0) < 6) return;
        on = true; select(s); getSelection().removeAllRanges(); frame.classList.add("ptk-moving"); chip.hidden = false;
        chip.textContent = (s.textContent.trim().replace(/\s+/g, " ").slice(0, 40) || (s.querySelector("iframe,video") ? "Video" : "Ảnh")) + "…";
        timer = setInterval(function () { var v = y < 100 ? y - 100 : y > innerHeight - 130 ? y - innerHeight + 130 : 0; if (v) { scrollBy(0, v / 5); look(); } }, 16);
      }
      chip.style.left = x + 14 + "px"; chip.style.top = y + 14 + "px"; look();
    }, function (ok) {
      clearInterval(timer); frame.classList.remove("ptk-moving"); chip.hidden = dropMark.hidden = true;
      if (!on || !ok) return;
      if (shift) { snap(); s.style.setProperty("--x", shift.p + "%"); return touched(); }
      if (to && !to.self) drop(s, to);
    });
  }
  function drop(s, to) {
    var el = to.el, old = s.parentNode;
    if (!to.cols && !(to.section && old !== main) && (to.after ? el.nextElementSibling : el.previousElementSibling) === s) return;
    snap();
    if (to.section && old !== main) {
      var sec = h("section", { class: "ptk-block" }, h("div", { class: "wrap" })); if (to.after) el.after(sec); else el.before(sec);
      (s.matches(INLINE) ? sec.firstChild.appendChild(document.createElement("p")) : sec.firstChild).append(s);
    } else if (to.cols) {
      var c = h("div", { class: "ptk-cols" }); el.before(c); unsize(el, ["w", "span"]); c.append(el); if (to.after) c.append(s); else c.prepend(s);
    } else if (to.after) el.after(s); else el.before(s);
    if (s.parentNode !== old) { unsize(s, ["span"]); if (!inFlow(s)) unsize(s, ["w"]); }
    for (var p = old; p !== main && main.contains(p) && p.matches("p,.wrap,.ptk-cols,section") && !p.children.length && !p.textContent.trim();) { var up = p.parentNode; p.remove(); p = up; }
    if (old.matches(".ptk-cols") && old.children.length === 1 && main.contains(old)) { unsize(old.firstElementChild, ["w", "span"]); old.replaceWith(old.firstElementChild); }
    prepare(); select(s); touched();
  }
  main.addEventListener("pointerdown", function (e) { // ảnh và video: cầm thẳng vào để kéo
    if (!editing || e.button || busy || e.pointerType === "touch") return;
    var m = e.target.closest("img,.ptk-embed"); if (m && !m.closest(".palette")) startDrag(e, m);
  });
  main.addEventListener("dragstart", function (e) { if (editing) e.preventDefault(); });

  // ---------- Khối mới ----------
  var NEWTEXT = "<h2>Tiêu đề mới</h2><p>Bấm vào đây để viết nội dung.</p>";
  function html(s) { return function () { return Promise.resolve(s); }; }
  function img(u) { return '<img src="' + u + '" alt="" loading="lazy">'; }
  function figure(inner, cap) { return '<figure class="ptk-fig">' + inner + "<figcaption>" + cap + "</figcaption></figure>"; }
  var BLOCKS = {
    text: ["Văn bản", html('<div class="ptk-text">' + NEWTEXT + "</div>")],
    image: ["Ảnh", function () { return pickImage().then(function (u) { return figure(img(u), "Chú thích ảnh"); }); }],
    video: ["Video", function () { return askVideo().then(function (v) { return figure(v, "Chú thích video"); }); }],
    media: ["Ảnh kèm chữ", function () { return pickImage().then(function (u) { return '<div class="grid-2 ptk-media"><div>' + img(u) + '</div><div class="ptk-text">' + NEWTEXT + "</div></div>"; }); }],
    cards: ["3 thẻ nội dung", html('<div class="grid-3">' + [1, 2, 3].map(function (i) { return '<div class="card"><h3>Mục ' + i + "</h3><p>Nội dung mục " + i + ".</p></div>"; }).join("") + "</div>")],
    note: ["Khung ghi chú", html('<div class="note info"><p>Nội dung ghi chú.</p></div>')],
    faq: ["Hỏi đáp", html('<details class="faq"><summary>Câu hỏi?</summary><p>Câu trả lời.</p></details>')],
    table: ["Bảng", html('<div class="table-wrap"><table><tbody><tr><th>Cột 1</th><th>Cột 2</th><th>Cột 3</th></tr>' + "<tr><td>…</td><td>…</td><td>…</td></tr>".repeat(2) + "</tbody></table></div>")],
    button: ["Nút bấm", html('<p><a class="btn btn-primary" href="' + root + 'lien-he.html">Liên hệ ngay</a></p>')]
  };
  function addBlock(kind) {
    BLOCKS[kind][1]().then(function (x) {
      var at = sel && main.contains(sel) ? sel : null, prose = at && at.closest(".prose,.ptk-text"), el;
      snap();
      if (prose && at !== prose) {
        while (at.parentNode !== prose) at = at.parentNode;
        at.insertAdjacentHTML("afterend", kind === "text" ? NEWTEXT : x); el = at.nextElementSibling;
      } else {
        if (at) while (at.parentNode !== main) at = at.parentNode;
        el = h("section", { class: "ptk-block" }, h("div", { class: "wrap" })); el.firstChild.innerHTML = x;
        if (at) at.after(el); else main.append(el);
      }
      prepare(); select(el); touched(); el.scrollIntoView({ behavior: "smooth", block: "center" });
    }).catch(fail);
  }

  // ---------- Lưu ----------
  function syncToc() { // tiêu đề mới trong bài hướng dẫn tự vào mục lục, tiêu đề đã xoá thì bỏ ra
    var toc = main.querySelector(".toc"), prose = main.querySelector(".prose"); if (!toc || !prose) return;
    var list = toc.querySelector("ol"), prev = null;
    all("h2,h3", prose).forEach(function (x) {
      var link = x.id && toc.querySelector('a[href="#' + CSS.escape(x.id) + '"]');
      if (x.hasAttribute("data-ptk-plain")) return;
      if (!x.id) {
        var s = slug(x.textContent) || "muc", id = s, n = 1; while (document.getElementById(id)) id = s + "-" + (++n);
        x.id = id; link = h("a", { href: "#" + id, text: x.textContent.trim() }); var li = h("li", {}, link);
        if (x.tagName === "H2" || !prev) { if (prev) prev.after(li); else list.prepend(li); }
        else (prev.querySelector("ol") || prev.appendChild(document.createElement("ol"))).append(li);
      } else if (!link) return;
      else if (tocFollow[x.id]) link.textContent = x.textContent.trim();
      if (x.tagName === "H2") prev = link.closest(".toc>ol>li");
    });
    all("a[href^='#']", toc).forEach(function (a) { if (!document.getElementById(a.getAttribute("href").slice(1))) { var li = a.closest("li"); if (li) li.remove(); } });
  }
  function serialize(uploads) {
    syncToc();
    var m = main.cloneNode(true);
    all("[contenteditable]", m).forEach(function (e) { e.removeAttribute("contenteditable"); e.removeAttribute("spellcheck"); });
    all(".ptk-sel", m).forEach(function (e) { e.classList.remove("ptk-sel"); if (!e.className) e.removeAttribute("class"); });
    all("[data-cfg]", m).forEach(function (e) { e.textContent = ""; e.removeAttribute("title"); });
    all("[data-ptk-plain]", m).forEach(function (e) { e.removeAttribute("data-ptk-plain"); });
    all("[data-ptk-opened]", m).forEach(function (e) { e.removeAttribute("data-ptk-opened"); e.removeAttribute("open"); });
    all(".palette", m).forEach(function (p) { showTab(p, 0); });
    all("script", m).forEach(function (e) { e.remove(); });
    all("img,video", m).forEach(function (e) { var p = pending[e.getAttribute("src")]; if (p) { e.setAttribute("src", root + p.path); if (uploads.indexOf(p) < 0) uploads.push(p); } });
    var r = mainRange(source), out = source.slice(0, r[0]) + m.innerHTML + source.slice(r[1]);
    return out.replace(/<title>[\s\S]*?<\/title>/, function () { return "<title>" + esc(meta.title) + "</title>"; })
      .replace(/(<meta name="description" content=")[^"]*"/, function (x, a) { return a + esc(meta.desc) + '"'; });
  }
  function showTab(p, i) {
    all(".palette-tabs button", p).forEach(function (x, j) { x.setAttribute("aria-selected", String(i === j)); });
    all(".palette-pane", p).forEach(function (x, j) { x.hidden = i !== j; });
  }
  function save() {
    if (!dirty) return toast("Chưa có thay đổi nào để lưu.");
    var uploads = [], text;
    busy = true; toast("Đang lưu…", "", true);
    Promise.resolve().then(function () { text = serialize(uploads); return readFile(pagePath); }).then(function (f) {
      if (f.sha !== sourceSha && !confirm("Trang này vừa được sửa ở nơi khác. Lưu bây giờ sẽ thay thế bản đó (vẫn khôi phục được trong Lịch sử). Tiếp tục?")) throw new Error("Bản của bạn vẫn còn trên màn hình.");
      return commit(uploads.concat({ path: pagePath, text: text }), "Sửa trang " + pagePath);
    }).then(function () {
      dirty = false; editing = false; select(null); document.body.classList.remove("ptk-editing");
      all("[contenteditable]", main).forEach(function (e) { e.removeAttribute("contenteditable"); });
      showBar(); waitLive(pagePath, text, reload);
    }).catch(function (e) { toast("Chưa lưu được. " + e.message, "bad"); }).then(function () { busy = false; });
  }
  function cancelEdit() { if (dirty && !confirm("Bỏ mọi thay đổi chưa lưu?")) return; dirty = false; reload(); }
  function metaDialog() {
    var ti = inp(meta.title, { required: true }), de = h("textarea", { rows: 3 }); de.value = meta.desc;
    dialog("Tên trang", h("div", {}, field("Tiêu đề (hiện trên thẻ trình duyệt và Google)", ti), field("Mô tả ngắn", de)), { text: "Đồng ý", run: function () { meta = { title: ti.value.trim(), desc: de.value.trim() }; touched(); } });
  }

  // ---------- Các trang ----------
  function template(title, file) {
    return ['<!DOCTYPE html>', '<html lang="vi">', '<head>', '<meta charset="utf-8">', '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<title>' + esc(title) + ' — ' + esc(C.productName) + '</title>', '<meta name="description" content="">', '<link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">',
      '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
      '<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet">',
      '<link rel="stylesheet" href="assets/css/style.css">', '</head>', '<body data-page="' + file.replace(/\.html$/, "") + '" data-root="">', '<main id="main">',
      '<div class="page-hero"><div class="wrap">', '  <div class="crumbs"><a href="index.html">Trang chủ</a> / ' + esc(title) + '</div>', '  <h1>' + esc(title) + '</h1>', '  <p>Mô tả ngắn cho trang này.</p>', '</div></div>',
      '<section class="ptk-block"><div class="wrap"><div class="ptk-text">' + NEWTEXT + '</div></div></section>', '</main>',
      '<script src="assets/js/config.js"><\/script>', '<script src="assets/js/site.js"><\/script>', '</body>', '</html>', ''].join("\n");
  }
  function withConfig(run) {
    busy = true; toast("Đang tải…", "", true);
    readConfig().then(function (c) { hideToast(); run(c); }).catch(fail).then(function () { busy = false; });
  }
  function pagesDialog() {
    withConfig(function (c) {
      c.menu = c.menu || clone(window.PTK_DEFAULT_MENU);
      var saved = clone(c), removed = [], list = h("div", { class: "ptk-list" }), title = inp("", { placeholder: "Ví dụ: Video hướng dẫn, Tin tức, Dự án…", "aria-label": "Tên trang mới" });
      function draw() {
        list.textContent = "";
        c.menu.forEach(function (m, i) {
          var name = inp(m.label, { "aria-label": "Tên trên menu", oninput: function () { m.label = name.value; } }), on = h("input", { type: "checkbox", onchange: function () { m.show = on.checked; } }); on.checked = m.show !== false;
          function mv(d) { return function () { if (!c.menu[i + d]) return; c.menu[i] = c.menu[i + d]; c.menu[i + d] = m; draw(); }; }
          list.append(h("div", { class: "ptk-row" }, name, check(on, "Hiện"), b("↑", "Lên", mv(-1)), b("↓", "Xuống", mv(1)), h("a", { href: root + m.file, text: "Mở" }),
            m.custom ? b("Xoá", "Xoá trang này", function () { if (confirm("Trang “" + m.label + "” sẽ bị xoá khi bạn bấm Lưu menu. Tiếp tục?")) { removed.push(m.file); c.menu.splice(i, 1); draw(); } }, "ptk-danger") : null));
        });
      }
      draw();
      var d = dialog("Các trang", h("div", {}, h("h3", { text: "Tạo trang mới" }), h("div", { class: "ptk-row" }, title, b("Tạo trang", "", create, "ptk-main")), h("h3", { text: "Menu" }), list), { text: "Lưu menu", run: function () {
        if (JSON.stringify(c) === JSON.stringify(saved)) return;
        return saveConfig(c, removed.map(function (f) { return { path: f, remove: true }; }), "Cập nhật menu").then(function (x) {
          waitLive(CONFIG_PATH, x, removed.indexOf(pagePath) >= 0 ? function () { location.href = base; } : reload);
        });
      } });
      function create() {
        var n = title.value.trim(), f = slug(n) + ".html", next = clone(saved), page = template(n, f);
        if (f === ".html") return d.showError(new Error("Hãy nhập tên trang."));
        next.menu.push({ file: f, label: n, show: true, custom: true });
        busy = true;
        gh(repo("/contents/" + enc(f) + "?ref=" + encodeURIComponent(branch))).then(function () { throw new Error("Đã có trang tên này. Hãy đặt tên khác."); }, function (e) { if (e.status !== 404) throw e; })
          .then(function () { return saveConfig(next, [{ path: f, text: page }], "Tạo trang " + f); })
          .then(function () { d.close(); waitLive(f, page, function () { location.href = base + f; }); })
          .catch(d.showError).then(function () { busy = false; });
      }
    });
  }

  // ---------- Cài đặt web ----------
  function settingsDialog() {
    withConfig(function (c) {
      c.contact = c.contact || {}; c.theme = c.theme || {}; c.changelog = c.changelog || [];
      var gets = [], logs = h("div", { class: "ptk-list" }), logoFile = h("input", { type: "file", accept: "image/*" }), noLogo = h("input", { type: "checkbox" });
      function bind(label, o, k, help) { var i = inp(o[k]); gets.push(function () { o[k] = i.value.trim(); }); return field(label, i, help); }
      function color(label, k, def) { var i = h("input", { type: "color" }); i.value = c.theme[k] || def; gets.push(function () { if (i.value !== def) c.theme[k] = i.value; else delete c.theme[k]; }); return field(label, i); }
      function set(name) { var g = h("fieldset", {}, h("legend", { text: name })); g.append.apply(g, [].slice.call(arguments, 1)); return g; }
      function links(r) { // các nút tải của một phiên bản
        var box = h("div", { class: "ptk-links" });
        (r.links || []).forEach(function (l, i) {
          function f(k, p) { var x = inp(l[k], { placeholder: p, "aria-label": p, oninput: function () { l[k] = x.value.trim(); } }); return x; }
          box.append(h("div", { class: "ptk-row" }, f("name", "Tên nút, ví dụ AutoCAD 2020"), f("url", "Link tải https://…"), b("Bỏ", "Bỏ link này", function () { r.links.splice(i, 1); draw(); }, "ptk-danger")));
        });
        box.append(b("+ Thêm link tải", "Thêm nút tải cho phiên bản này", function () { (r.links = r.links || []).push({ name: "", url: "" }); draw(); }));
        return box;
      }
      function webLink(v, what) {
        v = (v || "").trim(); if (!v) return "";
        if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = "https://" + v;
        try { if (/^https?:$/.test(new URL(v).protocol)) return v; } catch (e) { }
        throw new Error("Link của " + what + " chưa đúng. Hãy chép lại địa chỉ bắt đầu bằng https://");
      }
      function draw() {
        logs.textContent = "";
        c.changelog.forEach(function (r, i) {
          function f(k, p) { var x = inp(r[k], { placeholder: p, "aria-label": p, oninput: function () { r[k] = x.value.trim(); } }); return x; }
          var it = h("textarea", { rows: 3, "aria-label": "Nội dung, mỗi dòng một ý", placeholder: "Mỗi dòng một ý", oninput: function () { r.items = it.value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean); } }); it.value = (r.items || []).join("\n");
          logs.append(h("div", { class: "ptk-log" }, h("div", { class: "ptk-row" }, f("version", "Phiên bản"), f("date", "Ngày"), f("tag", "Nhãn"), b("Xoá", "", function () { c.changelog.splice(i, 1); draw(); }, "ptk-danger")), it, links(r)));
        });
      }
      draw();
      dialog("Cài đặt web", h("div", {},
        set("Chung", bind("Tên hiển thị", c, "productName"), bind("Mô tả ở chân trang", c, "footerText", "Để trống để dùng câu mặc định."), field("Logo", logoFile, c.logo ? "Đang dùng logo riêng." : "Để trống để giữ logo hiện tại."), c.logo ? check(noLogo, "Dùng lại logo mặc định") : ""),
        set("Màu sắc", color("Màu nhấn (nút bấm)", "accent", "#f0892a"), color("Màu nền đậm", "ink", "#0d1e2f")),
        set("Liên hệ", bind("Người phụ trách", c.contact, "author"), bind("Email", c.contact, "email"), bind("Điện thoại", c.contact, "phone"), bind("Số Zalo", c.contact, "zalo"), bind("Trang Facebook", c.contact, "facebook"), bind("Kênh YouTube", c.contact, "youtube")),
        set("Nút tải về", bind("Link cho các nút Tải về", c, "downloadUrl", "Áp dụng cho nút Tải về trên menu và trong các trang. Để trống thì nút mở trang Tải về, nơi hiện các link của phiên bản mới nhất."), bind("Link cho nút xem tất cả bản phát hành", c, "releasesUrl", "Ví dụ thư mục Google Drive. Để trống thì mở GitHub Releases.")),
        set("Phiên bản phần mềm", bind("Phiên bản mới nhất", c, "latestVersion"), bind("Ngày phát hành", c, "latestDate"), b("+ Thêm phiên bản vào lịch sử", "", function () { c.changelog.unshift({ version: "", date: new Date().toLocaleDateString("vi-VN"), items: [] }); draw(); }), logs)
      ), { text: "Lưu và đăng", run: function () {
        gets.forEach(function (g) { g(); });
        ["facebook", "youtube"].forEach(function (k) { var v = c.contact[k], u = safeUrl(v); if (v && !/^https?:/i.test(u)) throw new Error("Liên kết " + k + " phải bắt đầu bằng https://"); c.contact[k] = u; });
        c.contact.zalo = c.contact.zalo.replace(/\D/g, "");
        c.changelog = c.changelog.filter(function (r) { return r.version; });
        c.downloadUrl = webLink(c.downloadUrl, "nút Tải về"); c.releasesUrl = webLink(c.releasesUrl, "nút xem tất cả bản phát hành");
        c.changelog.forEach(function (r) {
          if (!r.links) return;
          r.links.forEach(function (l) { l.url = webLink(l.url, r.version); if (l.name && !l.url) throw new Error("Nút “" + l.name + "” của " + r.version + " chưa có link tải."); });
          r.links = r.links.filter(function (l) { return l.url; }); if (!r.links.length) delete r.links;
        });
        if (noLogo.checked) delete c.logo;
        return (logoFile.files[0] ? shrink(logoFile.files[0]) : Promise.resolve(null)).then(function (f) {
          var up = f ? [pending[hold(f)]] : []; if (f) c.logo = up[0].path;
          return saveConfig(c, up, "Cập nhật cài đặt website");
        }).then(function (x) { waitLive(CONFIG_PATH, x, reload); });
      } });
    });
  }

  // ---------- Lịch sử ----------
  function historyDialog() {
    var what = h("select", { onchange: load }, h("option", { value: pagePath, text: "Trang đang xem" }), h("option", { value: CONFIG_PATH, text: "Cài đặt web và menu" })), list = h("div", { class: "ptk-list" });
    var d = dialog("Lịch sử thay đổi", h("div", {}, field("Xem lịch sử của", what), list));
    function load() {
      var path = what.value; list.textContent = "Đang tải…";
      gh(repo("/commits?per_page=30&sha=" + encodeURIComponent(branch) + "&path=" + encodeURIComponent(path))).then(function (cs) {
        if (what.value !== path) return;
        list.textContent = "";
        cs.forEach(function (k, i) {
          list.append(h("div", { class: "ptk-row" }, h("span", { class: "ptk-grow", text: new Date(k.commit.author.date).toLocaleString("vi-VN") + " — " + k.commit.message.split("\n")[0] }),
            i ? b("Khôi phục", "", function () {
              if (!confirm("Đưa nội dung về bản này? Bản hiện tại vẫn còn trong Lịch sử.")) return;
              busy = true;
              readFile(path, k.sha).then(function (f) { return commit([{ path: path, text: f.text }], "Khôi phục " + path).then(function () { d.close(); waitLive(path, f.text, reload); }); })
                .catch(d.showError).then(function () { busy = false; });
            }) : h("span", { text: "Hiện tại" })));
        });
      }).catch(function (e) { list.textContent = e.message; });
    }
    load();
  }

  // ---------- Sự kiện khi đang sửa ----------
  main.addEventListener("click", function (e) {
    if (!editing) return;
    if (e.target.closest("a,summary,button,label")) e.preventDefault();
    var tab = e.target.closest(".palette-tabs button");
    if (tab) showTab(tab.closest(".palette"), [].indexOf.call(tab.parentNode.children, tab));
    if (!skipClick) select(pick(e.target));
  }, true);
  main.addEventListener("submit", function (e) { if (editing) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  main.addEventListener("beforeinput", function (e) {
    var el = editing && editable(e.target); if (!el) return;
    if (/^history/.test(e.inputType)) { e.preventDefault(); return void undoOnce(); }
    if (el !== lastEl || Date.now() - lastSnap > 2500) { snap(); lastEl = el; }
    touched();
    if (e.inputType === "insertParagraph" && !el.matches(".prose,.ptk-text,ul,ol")) { e.preventDefault(); document.execCommand("insertLineBreak"); }
  });
  main.addEventListener("paste", function (e) {
    if (!editing || !editable(e.target)) return;
    e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
  });
  main.addEventListener("drop", function (e) { if (editing) e.preventDefault(); });
  document.addEventListener("selectionchange", function () {
    var g = getSelection(); if (editing && g.rangeCount && main.contains(g.anchorNode) && editable(g.anchorNode)) lastRange = g.getRangeAt(0).cloneRange();
  });
  document.addEventListener("keydown", function (e) {
    if (!editing || acting || !(e.ctrlKey || e.metaKey) || document.querySelector(".ptk-dialog[open]")) return;
    var k = e.key.toLowerCase();
    if (k === "s") { e.preventDefault(); if (!busy) save(); }
    else if (k === "z" && !e.shiftKey) { e.preventDefault(); undoOnce(); }
  });
  window.addEventListener("beforeunload", function (e) { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

  document.head.append(h("link", { rel: "stylesheet", href: root + "assets/css/admin.css" }));
  window.PTK_ADMIN = { login: login };
  var saved = sessionStorage.getItem(KEY) || localStorage.getItem(KEY);
  if (saved) verify(saved).then(showBar).catch(function (e) {
    if (e.status === 401) { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); }
    fail(e);
  });
  else login();
})();
