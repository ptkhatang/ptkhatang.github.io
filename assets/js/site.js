/* PTK Hạ Tầng — script chung: đầu trang, chân trang, menu, tải về, phiên bản, hướng dẫn */
(function () {
  var C = window.PTK_CONFIG || {};
  var root = document.body.getAttribute("data-root") || "";
  var page = document.body.getAttribute("data-page") || "";
  var repoUrl = "https://github.com/" + C.githubOwner + "/" + C.githubRepo;
  var releasesUrl = repoUrl + "/releases";
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  var LOGO = '<svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" fill="#f0892a"/><path d="M7 29 L15 17 L21 24 L27 13 L33 29 Z" fill="#0d1e2f"/><path d="M7 32.5h26" stroke="#0d1e2f" stroke-width="2.4" stroke-linecap="round"/><circle cx="27" cy="13" r="2.6" fill="#fff"/></svg>';

  if (C.logo) LOGO = '<img class="brand-logo" src="' + root + esc(C.logo) + '" alt="">';
  // Màu do người quản trị chọn (Cài đặt web)
  var T = C.theme || {};
  ["accent", "ink"].forEach(function (k) { if (/^#[0-9a-f]{6}$/i.test(T[k] || "")) document.documentElement.style.setProperty("--" + k, T[k]); });

  var NAV = [
    ["index.html", "Giới thiệu", "home"],
    ["chuc-nang.html", "Chức năng", "features"],
    ["huong-dan.html", "Hướng dẫn", "guide"],
    ["phien-ban.html", "Phiên bản", "versions"],
    ["cai-dat.html", "Cài đặt", "install"],
    ["lien-he.html", "Liên hệ", "contact"]
  ];
  window.PTK_DEFAULT_MENU = NAV.map(function (n) { return { file: n[0], label: n[1], show: true }; });
  if (C.menu) {
    var KEYS = {}; NAV.forEach(function (n) { KEYS[n[0]] = n[2]; });
    NAV = C.menu.filter(function (m) { return m.show !== false; }).map(function (m) { return [esc(m.file), esc(m.label), KEYS[m.file] || m.file.replace(/\.html$/, "")]; });
  }

  // ----- Header -----
  var header = document.createElement("header");
  header.className = "site-header";
  header.innerHTML = '<div class="wrap">' +
    '<a class="brand" href="' + root + 'index.html">' + LOGO + '<span>' + esc(C.productName || "PTK") + '<small>Hạ tầng kỹ thuật · AutoCAD</small></span></a>' +
    '<button class="menu-btn" aria-expanded="false" aria-controls="mainnav">☰ Menu</button>' +
    '<nav class="nav" id="mainnav" aria-label="Điều hướng chính">' +
    NAV.map(function (n) { return '<a href="' + root + n[0] + '"' + (page === n[2] ? ' class="active" aria-current="page"' : "") + ">" + n[1] + "</a>"; }).join("") +
    '<a class="cta' + (page === "download" ? " active" : "") + '" href="' + root + 'tai-ve.html">Tải về</a>' +
    '<button type="button" class="login" data-ptk-login>Đăng nhập</button>' +
    "</nav></div>";
  document.body.insertBefore(header, document.body.firstChild);
  var skip = document.createElement("a"); skip.className = "skip"; skip.href = "#main"; skip.textContent = "Bỏ qua tới nội dung";
  document.body.insertBefore(skip, header);
  var mb = $(".menu-btn", header), nav = $(".nav", header);
  mb.addEventListener("click", function () { var o = nav.classList.toggle("open"); mb.setAttribute("aria-expanded", o); });
  function fitNav() {
    header.classList.remove("compact");
    var w = header.firstChild;
    if (w.scrollWidth > w.clientWidth || window.innerWidth < 760) header.classList.add("compact");
  }
  fitNav(); window.addEventListener("resize", fitNav); window.addEventListener("load", fitNav); // đo lại khi logo đã tải xong
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNav);

  // ----- Footer -----
  var ct = C.contact || {};
  if (!ct.email) document.documentElement.classList.add("no-email"); // chưa có email thì ẩn biểu mẫu gửi email
  var footer = document.createElement("footer");
  footer.className = "site-footer";
  footer.innerHTML = '<div class="wrap"><div class="cols">' +
    '<div><a class="brand" href="' + root + 'index.html" style="margin-bottom:12px">' + LOGO + '<span>' + esc(C.productName) + '</span></a>' +
    '<p>' + esc(C.footerText || "Bộ công cụ chạy trong AutoCAD dành cho kỹ sư hạ tầng kỹ thuật: địa hình, san nền, thoát nước và đường giao thông.") + '</p></div>' +
    '<div><h4>Chức năng</h4><a href="' + root + 'chuc-nang/dia-hinh.html">Địa hình</a><a href="' + root + 'chuc-nang/san-nen.html">San nền</a><a href="' + root + 'chuc-nang/thoat-nuoc.html">Thoát nước</a><a href="' + root + 'chuc-nang/duong.html">Đường giao thông</a></div>' +
    '<div><h4>Sử dụng</h4><a href="' + root + 'tai-ve.html">Tải về</a><a href="' + root + 'cai-dat.html">Cài đặt</a><a href="' + root + 'huong-dan.html">Hướng dẫn sử dụng</a><a href="' + root + 'phien-ban.html">Lịch sử phiên bản</a></div>' +
    '<div><h4>Liên hệ</h4>' +
    (ct.email ? '<a href="mailto:' + esc(ct.email) + '">' + esc(ct.email) + "</a>" : "") +
    (ct.phone ? '<a href="tel:' + esc(ct.phone.replace(/\s/g, "")) + '">' + esc(ct.phone) + "</a>" : "") +
    (ct.zalo ? '<a href="https://zalo.me/' + esc(ct.zalo) + '" target="_blank" rel="noopener">Zalo</a>' : "") +
    (ct.facebook ? '<a href="' + esc(ct.facebook) + '" target="_blank" rel="noopener">Facebook</a>' : "") +
    (ct.youtube ? '<a href="' + esc(ct.youtube) + '" target="_blank" rel="noopener">YouTube</a>' : "") +
    '<a href="' + root + 'lien-he.html">Trang liên hệ →</a><button type="button" class="login" data-ptk-login>Đăng nhập quản trị</button></div>' +
    '</div><div class="legal"><span>© ' + new Date().getFullYear() + " " + esc(ct.author || C.productName) + ". AutoCAD là thương hiệu của Autodesk, Inc.</span>" +
    '<span>Phiên bản mới nhất: <b style="color:#fff">' + esc(C.latestVersion) + "</b></span></div></div>";
  document.body.appendChild(footer);

  var top = document.createElement("button");
  top.className = "to-top"; top.setAttribute("aria-label", "Lên đầu trang"); top.textContent = "↑";
  top.onclick = function () { window.scrollTo({ top: 0, behavior: "smooth" }); };
  document.body.appendChild(top);
  window.addEventListener("scroll", function () { top.classList.toggle("show", window.scrollY > 600); }, { passive: true });

  // ----- Giá trị cấu hình điền vào trang -----
  $$("[data-cfg]").forEach(function (el) {
    var k = el.getAttribute("data-cfg"), v = k.split(".").reduce(function (o, p) { return o ? o[p] : ""; }, C);
    el.textContent = v || "";
  });
  // ----- Link tải do người quản trị gán (Cài đặt web) -----
  function web(u) { return /^https?:\/\//i.test(u || "") ? u : ""; }
  function linksOf(r) { return ((r && r.links) || []).filter(function (l) { return web(l.url); }); }
  function dlButton(l, r, text) { return '<a class="btn btn-primary" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(text || l.name || "Tải " + r.version) + "</a>"; }
  if (web(C.downloadUrl)) $$('a.btn[href$="tai-ve.html"],a.cta').forEach(function (a) { a.href = C.downloadUrl; a.target = "_blank"; a.rel = "noopener"; });
  $$("[data-href=releases]").forEach(function (a) { a.href = web(C.releasesUrl) || releasesUrl; });
  $$("[data-href=repo]").forEach(function (a) { a.href = repoUrl; });

  // ----- Mô phỏng bảng điều khiển (trang chủ) -----
  var pal = $(".palette");
  if (pal) {
    var tabs = $$(".palette-tabs button", pal), panes = $$(".palette-pane", pal);
    tabs.forEach(function (b, i) {
      b.addEventListener("click", function () {
        tabs.forEach(function (x) { x.setAttribute("aria-selected", "false"); });
        b.setAttribute("aria-selected", "true");
        panes.forEach(function (p, j) { p.hidden = i !== j; });
      });
    });
  }

  // ----- Tải về: đọc GitHub Releases -----
  var dl = $("#dl-assets");
  if (dl) {
    var status = $("#dl-status");
    function fmt(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB"; }
    var log = C.changelog || [], cur = log.filter(function (r) { return r.version === C.latestVersion; })[0] || log[0], given = linksOf(cur);
    if (given.length) {
      $("#dl-version").textContent = cur.version; $("#dl-date").textContent = cur.date || C.latestDate;
      dl.innerHTML = given.map(function (l) { var n = l.name || "PTK " + cur.version; return '<li data-name="' + esc(n.toLowerCase()) + '"><span class="n">' + esc(n) + "</span>" + dlButton(l, cur, "Tải") + "</li>"; }).join("");
      status.textContent = "";
    } else fetch("https://api.github.com/repos/" + C.githubOwner + "/" + C.githubRepo + "/releases/latest", { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (rel) {
        $("#dl-version").textContent = rel.tag_name || rel.name || C.latestVersion;
        if (rel.published_at) $("#dl-date").textContent = new Date(rel.published_at).toLocaleDateString("vi-VN");
        var assets = rel.assets || [];
        if (!assets.length) { status.textContent = "Phiên bản này chưa đính kèm file. Xem trang GitHub Releases."; return; }
        dl.innerHTML = assets.map(function (a) {
          return '<li data-name="' + esc(a.name.toLowerCase()) + '"><span class="n">' + esc(a.name) + '</span><span class="s">' + fmt(a.size) + " · " + a.download_count + ' lượt</span><a class="btn btn-primary" href="' + esc(a.browser_download_url) + '">Tải</a></li>';
        }).join("");
        status.textContent = "Dữ liệu lấy trực tiếp từ GitHub Releases.";
        filterAssets();
      })
      .catch(function () {
        status.innerHTML = 'Chưa có file tải cho phiên bản này. Vui lòng quay lại sau hoặc <a href="' + root + 'lien-he.html">liên hệ</a> để nhận file.';
      });
    var chosen = "";
    function fits(n, y) { // tên không ghi năm thì hợp mọi đời; "2015-2020" hiểu là cả khoảng
      var years = n.match(/20[12]\d/g); if (!y || !years) return true;
      return years.indexOf(y) >= 0 || (n.match(/20[12]\d\s*[-–]\s*20[12]\d/g) || []).some(function (g) { var p = g.match(/20[12]\d/g); return p[0] <= y && y <= p[1]; });
    }
    function filterAssets() {
      $$("#dl-assets li").forEach(function (li) {
        var n = li.getAttribute("data-name") || "";
        li.classList.toggle("hide", !fits(n, chosen));
      });
    }
    $$(".chooser button").forEach(function (b) {
      b.addEventListener("click", function () {
        $$(".chooser button").forEach(function (x) { x.classList.remove("on"); });
        b.classList.add("on"); chosen = b.getAttribute("data-y"); filterAssets();
        $("#dl-hint").innerHTML = b.getAttribute("data-hint");
      });
    });
  }

  // ----- Lịch sử phiên bản -----
  var tl = $("#timeline");
  if (tl && C.changelog) {
    tl.innerHTML = C.changelog.map(function (r, i) {
      return '<article class="rel' + (i === 0 ? " latest" : "") + '"><header><h3>' + esc(r.version) + "</h3><time>" + esc(r.date) + "</time>" +
        (r.tag ? '<span class="badge">' + esc(r.tag) + "</span>" : "") + "</header><ul>" +
        (r.items || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" +
        (linksOf(r).length ? '<p class="rel-dl">' + linksOf(r).map(function (l) { return dlButton(l, r); }).join("") + "</p>" : "") + "</article>";
    }).join("");
  }

  // ----- Hướng dẫn: mục lục theo vị trí cuộn + tìm kiếm -----
  var toc = $(".toc");
  if (toc) {
    var links = $$("a[href^='#']", toc);
    var targets = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
    var spy = function () {
      var y = window.scrollY + 120, idx = 0;
      targets.forEach(function (t, i) { if (t && t.offsetTop <= y) idx = i; });
      links.forEach(function (a, i) { a.classList.toggle("on", i === idx); });
    };
    window.addEventListener("scroll", spy, { passive: true }); spy();
    var box = $("#guide-search"), prose = $(".prose");
    if (box && prose) {
      var blocks = $$(".prose > *");
      box.addEventListener("input", function () {
        var q = box.value.trim().toLowerCase();
        $$("mark.hit", prose).forEach(function (m) { m.replaceWith(document.createTextNode(m.textContent)); });
        prose.normalize();
        var info = $("#search-info");
        if (q.length < 2) { blocks.forEach(function (b) { b.classList.remove("hide"); }); info.textContent = ""; return; }
        // Giữ lại các khối có chứa từ khoá, kèm tiêu đề mục của chúng
        var keep = new Set(), lastH2 = null, lastH3 = null, n = 0;
        blocks.forEach(function (b) {
          if (b.tagName === "H2") { lastH2 = b; lastH3 = null; }
          else if (b.tagName === "H3") lastH3 = b;
          if (b.textContent.toLowerCase().indexOf(q) >= 0) { keep.add(b); if (lastH2) keep.add(lastH2); if (lastH3) keep.add(lastH3); n++; }
        });
        blocks.forEach(function (b) { b.classList.toggle("hide", !keep.has(b)); });
        info.textContent = n ? "Tìm thấy " + n + " đoạn có \"" + box.value.trim() + "\"" : "Không tìm thấy nội dung phù hợp.";
        var walker = document.createTreeWalker(prose, NodeFilter.SHOW_TEXT, null), nodes = [], t;
        while ((t = walker.nextNode())) if (t.nodeValue.toLowerCase().indexOf(q) >= 0 && !t.parentNode.closest(".hide")) nodes.push(t);
        nodes.slice(0, 300).forEach(function (node) {
          var i = node.nodeValue.toLowerCase().indexOf(q), r = node.splitText(i); r.splitText(q.length);
          var m = document.createElement("mark"); m.className = "hit"; m.textContent = r.nodeValue; r.replaceWith(m);
        });
      });
    }
  }

  // ----- Liên hệ: soạn email (không cần máy chủ) -----
  var form = $("#contact-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = form.elements;
      var subject = "[" + (C.productName || "PTK") + "] " + f.topic.value + " - " + f.name.value;
      var body = "Họ tên: " + f.name.value + "\nĐiện thoại: " + f.phone.value + "\nPhiên bản AutoCAD: " + f.cad.value +
        "\nPhiên bản PTK: " + f.ver.value + "\n\nNội dung:\n" + f.msg.value;
      window.location.href = "mailto:" + (ct.email || "") + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    });
  }

  // ----- Đăng nhập quản trị: chỉ nạp công cụ sửa khi cần -----
  function openAdmin() {
    if (window.PTK_ADMIN) return window.PTK_ADMIN.login();
    if ($("#ptk-admin-js")) return;
    var sc = document.createElement("script"); sc.id = "ptk-admin-js"; sc.src = root + "assets/js/admin.js";
    sc.onerror = function () { sc.remove(); alert("Chưa tải được công cụ quản trị. Hãy tải lại trang."); };
    document.body.appendChild(sc);
  }
  $$("[data-ptk-login]").forEach(function (b) { b.addEventListener("click", openAdmin); });
  try { if (sessionStorage.getItem("ptk-admin-token") || localStorage.getItem("ptk-admin-token")) openAdmin(); } catch (e) { }
})();
