// Экран ведущего: ответы команд, раскрытие ключей, баллы, жребий, таймер, QR-коды
(function () {
  var C = FOF_CONFIG, app = document.getElementById("app");

  // ---------- PIN ----------
  if (sessionStorage.getItem("fof-host") !== C.hostPin) {
    app.innerHTML = '<div class="center-msg"><h1>Экран ведущего</h1><p>Введите PIN</p><form id="pf"><input id="pin" type="password" inputmode="numeric" style="font-size:22px;padding:8px;width:160px;text-align:center"> <button class="btn">Войти</button></form><p id="perr" style="color:#d64545"></p></div>';
    document.getElementById("pf").onsubmit = function (e) {
      e.preventDefault();
      if (document.getElementById("pin").value === C.hostPin) { sessionStorage.setItem("fof-host", C.hostPin); location.reload(); }
      else document.getElementById("perr").textContent = "Неверный PIN";
    };
    return;
  }

  var data = {}, view = "game", open = {}, showAnswers = false, modalCase = null, modalTeam = null;

  app.innerHTML = (Store.remote ? "" : '<div class="demo-banner">Демо-режим: ответы видны только в этом браузере. Для игры укажите firebaseUrl в config.js.</div>') +
    '<div class="topbar"><div class="wrap"><div class="brand">Fake <i>or</i> Fact · ведущий</div>' +
    '<div class="host-nav"><button class="btn sm sec" data-v="game">Игра</button><button class="btn sm sec" data-v="qr">QR-коды</button></div>' +
    '<span class="conn" id="conn"></span>' +
    '<div class="timer"><button data-t="300">5:00</button><button data-t="180">3:00</button><button data-t="900">15:00</button>' +
    '<span class="t" id="tm">5:00</span><button id="tgo">▶</button></div></div></div>' +
    '<div class="wrap" id="main"></div><div id="modal"></div>';

  app.querySelectorAll("[data-v]").forEach(function (b) { b.onclick = function () { view = b.dataset.v; render(); }; });

  // ---------- Таймер ----------
  var tLeft = 300, tRun = false, tLast = 0, tEl = document.getElementById("tm"), tGo = document.getElementById("tgo");
  function tShow() {
    var s = Math.max(0, Math.ceil(tLeft));
    tEl.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    tEl.className = "t" + (s === 0 ? " end" : "");
    tGo.textContent = tRun ? "❚❚" : "▶";
  }
  function beep() {
    try {
      var ac = new (window.AudioContext || window.webkitAudioContext)();
      [0, .35, .7].forEach(function (d) {
        var o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ac.destination);
        g.gain.setValueAtTime(.3, ac.currentTime + d); o.start(ac.currentTime + d); o.stop(ac.currentTime + d + .25);
      });
    } catch (e) {}
  }
  setInterval(function () {
    if (!tRun) return;
    var now = Date.now(); tLeft -= (now - tLast) / 1000; tLast = now;
    if (tLeft <= 0) { tLeft = 0; tRun = false; beep(); }
    tShow();
  }, 250);
  app.querySelectorAll("[data-t]").forEach(function (b) { b.onclick = function () { tLeft = +b.dataset.t; tRun = false; tShow(); }; });
  tGo.onclick = function () { if (tLeft <= 0) return; tRun = !tRun; tLast = Date.now(); tShow(); };
  tShow();

  // ---------- Подсчёт ----------
  function teamName(t) { return ((data.teams || {})[t.id] || {}).name || t.name; }
  function verdictOf(t, cid) {
    var sc = (data.score || {})[t.id] || {}, ov = (sc.override || {})[cid];
    if (ov) return ov;
    var a = ((data.answers || {})[t.id] || {})[cid];
    return a ? a.verdict : "";
  }
  function scoreOf(t) {
    var sc = (data.score || {})[t.id] || {}, v = 0, reveal = data.reveal || {};
    FOF_SETS[t.set].forEach(function (cid) { if (reveal[cid] && verdictOf(t, cid) === FOF_KEYS[cid].type) v++; });
    var a = sc.args || 0, q = sc.q || 0;
    return { v: v, a: a, q: q, total: v + a + q };
  }

  // ---------- Отрисовка ----------
  function render() {
    app.querySelectorAll("[data-v]").forEach(function (b) { b.className = "btn sm " + (b.dataset.v === view ? "dark" : "sec"); });
    var main = document.getElementById("main");
    if (view === "qr") { renderQR(main); return; }

    var scores = C.teams.map(scoreOf), max = Math.max.apply(null, scores.map(function (s) { return s.total; }));
    var h = '<div class="scoreboard">';
    C.teams.forEach(function (t, i) {
      var s = scores[i];
      h += '<div class="score-tile' + (max > 0 && s.total === max ? " lead" : "") + '"><div class="nm">' + esc(teamName(t)) + '</div><div class="pts">' + s.total +
        '</div><div class="br">вердикты ' + s.v + " · аргументы " + s.a + " · вопросы " + s.q + "</div></div>";
    });
    h += "</div>";
    h += '<div class="opts no-print"><label><input type="checkbox" id="showA"' + (showAnswers ? " checked" : "") + "> Показывать вердикты команд до раскрытия</label>" +
      '<button class="btn sm sec" id="reset">Сбросить игру</button></div>';

    h += '<div class="teams">';
    C.teams.forEach(function (t) {
      var sc = (data.score || {})[t.id] || {}, answers = (data.answers || {})[t.id] || {}, reveal = data.reveal || {};
      h += '<div class="tcard"><h3>' + esc(teamName(t)) + "<small>комплект " + t.set + "</small></h3>";
      FOF_SETS[t.set].forEach(function (cid, i) {
        var k = FOF_KEYS[cid], a = answers[cid], vr = verdictOf(t, cid), rv = !!reveal[cid], key = t.id + cid;
        h += '<div class="crow' + (sc.draw === cid ? " drawn" : "") + '"><div class="top"><span class="ttl">' + (i + 1) + ". «" + esc(FOF_CASES[cid].title) + "»" + (sc.draw === cid ? " 🎲" : "") + "</span>";
        if (!vr) h += '<span class="pill wait">нет ответа</span>';
        else if (rv) h += '<span class="pill ' + (vr === k.type ? "ok" : "bad") + '">' + esc(TYPE_LABEL[vr]) + (vr === k.type ? " ✓ +1" : " ✗") + "</span>";
        else if (showAnswers) h += '<span class="pill ' + vr + '">' + esc(TYPE_LABEL[vr]) + "</span>";
        else h += '<span class="pill">отправлено ✓</span>';
        if (rv) h += '<span class="pill ' + k.type + '">ключ: ' + esc(TYPE_LABEL[k.type]) + "</span>";
        h += '<button class="btn sm sec" data-open="' + key + '">' + (open[key] ? "Свернуть" : "Подробнее") + "</button>";
        h += '<button class="btn sm ' + (rv ? "sec" : "dark") + '" data-reveal="' + cid + '" data-team="' + t.id + '">' + (rv ? "Показать ключ" : "Раскрыть ответ") + "</button></div>";
        if (open[key]) {
          h += '<div class="details">';
          if (a) {
            var stop = ["S", "T", "O", "P"].filter(function (x) { return (a.stop || {})[x]; }).map(function (x) { return { S: "С", T: "Т", O: "О", P: "П" }[x] + (a.stop[x] === "doubt" ? " ⚠️" : " ✅"); }).join(" · ");
            h += "<p><b>Вердикт:</b> " + esc(TYPE_LABEL[a.verdict] || "—") + " · <b>СТОП:</b> " + esc(stop || "—") + "</p><p><b>Насторожило / убедило:</b> " + fmt(a.signs || "—") +
              "</p><p><b>Как проверяли:</b> " + fmt(a.how || "—") + "</p><p><b>Совет читателю:</b> " + fmt(a.advice || "—") + "</p>";
          } else h += "<p>Команда ещё не отправила лист.</p>";
          var ov = (sc.override || {})[cid] || "";
          h += '<p>Исправить вердикт вручную: <select data-ov="' + cid + '" data-team="' + t.id + '"><option value="">— как отправила команда —</option>' +
            ["fake", "fact", "scam"].map(function (x) { return '<option value="' + x + '"' + (ov === x ? " selected" : "") + ">" + TYPE_LABEL[x] + "</option>"; }).join("") + "</select></p>";
          if (rv) h += '<p><button class="btn sm sec" data-hide="' + cid + '">Скрыть ответ обратно</button></p>';
          h += "</div>";
        }
        h += "</div>";
      });
      h += '<div class="tfoot"><button class="btn sm dark" data-draw="' + t.id + '">🎲 Жребий</button>' +
        "<span>Аргументы: <span class=\"seg\">" + [0, 1, 2, 3].map(function (n) { return '<button data-args="' + n + '" data-team="' + t.id + '" class="' + ((sc.args || 0) === n ? "on" : "") + '">' + n + "</button>"; }).join("") + "</span></span>" +
        '<span>Вопросы: <span class="seg"><button data-q="-1" data-team="' + t.id + '">−</button><button class="on">' + (sc.q || 0) + '</button><button data-q="1" data-team="' + t.id + '">+</button></span></span></div>';
      h += "</div>";
    });
    h += "</div>";
    main.innerHTML = h;
    bind(main);
    renderModal();
  }

  function setScore(tid, field, val) { return Store.set("score/" + tid + "/" + field, val); }
  function team(tid) { return C.teams.filter(function (t) { return t.id === tid; })[0]; }

  function bind(main) {
    main.querySelector("#showA").onchange = function (e) { showAnswers = e.target.checked; render(); };
    main.querySelector("#reset").onclick = function () {
      if (confirm("Удалить все ответы, баллы и раскрытые ключи? Это нельзя отменить.")) Store.set("", null);
    };
    main.querySelectorAll("[data-open]").forEach(function (b) { b.onclick = function () { open[b.dataset.open] = !open[b.dataset.open]; render(); }; });
    main.querySelectorAll("[data-reveal]").forEach(function (b) {
      b.onclick = function () {
        var cid = b.dataset.reveal;
        if (!(data.reveal || {})[cid]) Store.set("reveal/" + cid, FOF_KEYS[cid]);
        modalCase = cid; modalTeam = b.dataset.team; renderModal();
      };
    });
    main.querySelectorAll("[data-hide]").forEach(function (b) { b.onclick = function () { Store.set("reveal/" + b.dataset.hide, null); }; });
    main.querySelectorAll("[data-ov]").forEach(function (s) { s.onchange = function () { Store.set("score/" + s.dataset.team + "/override/" + s.dataset.ov, s.value || null); }; });
    main.querySelectorAll("[data-args]").forEach(function (b) { b.onclick = function () { setScore(b.dataset.team, "args", +b.dataset.args); }; });
    main.querySelectorAll("[data-q]").forEach(function (b) {
      b.onclick = function () { var sc = (data.score || {})[b.dataset.team] || {}; setScore(b.dataset.team, "q", Math.max(0, (sc.q || 0) + +b.dataset.q)); };
    });
    main.querySelectorAll("[data-draw]").forEach(function (b) {
      b.onclick = function () {
        var t = team(b.dataset.draw), list = FOF_SETS[t.set];
        setScore(t.id, "draw", list[Math.floor(Math.random() * list.length)]);
      };
    });
  }

  // Большое окно для проектора: материал + ключ
  function renderModal() {
    var m = document.getElementById("modal");
    if (!modalCase) { m.innerHTML = ""; return; }
    var cid = modalCase, k = FOF_KEYS[cid], cs = FOF_CASES[cid], t = team(modalTeam), vr = t ? verdictOf(t, cid) : "";
    var res = vr ? '<p class="verdict-res ' + (vr === k.type ? "ok" : "bad") + '">' + esc(teamName(t)) + ": " + esc(TYPE_LABEL[vr]) + (vr === k.type ? " — верно! +1" : " — неверно") + "</p>" : "";
    m.innerHTML = '<div class="modal"><div class="modal-in"><button class="close">×</button><h2 style="margin-top:0">«' + esc(cs.title) + '»</h2><div class="case-grid"><div>' +
      renderMaterial(cs.material) + '</div><div><div class="reveal-box ' + k.type + '"><h4>' + esc(k.label) + "</h4>" + res +
      "<p><b>Признаки:</b> " + esc(k.signs) + "</p><p><b>Как проверить / как поступить:</b> " + esc(k.check) + "</p><p><b>Пункты СТОП:</b> " + esc(k.points) + "</p></div></div></div></div></div>";
    m.querySelector(".close").onclick = function () { modalCase = null; renderModal(); };
    m.querySelector(".modal").onclick = function (e) { if (e.target.classList.contains("modal")) { modalCase = null; renderModal(); } };
  }

  // ---------- QR-коды ----------
  var qrLib = null;
  function loadQR(cb) {
    if (window.qrcode) return cb();
    if (qrLib) return qrLib.push(cb);
    qrLib = [cb];
    var srcs = ["https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js", "https://unpkg.com/qrcode-generator@1.4.4/qrcode.js"];
    (function next(i) {
      if (i >= srcs.length) { qrLib.forEach(function (f) { f(); }); return; }
      var s = document.createElement("script"); s.src = srcs[i];
      s.onload = function () { qrLib.forEach(function (f) { f(); }); };
      s.onerror = function () { next(i + 1); };
      document.head.appendChild(s);
    })(0);
  }
  function renderQR(main) {
    var base = location.href.replace(/[^\/]*([?#].*)?$/, "") + "index.html?team=";
    var h = '<div class="opts no-print"><button class="btn sm dark" onclick="print()">Распечатать</button>' +
      (location.protocol === "file:" ? '<b style="color:#d64545">Сайт открыт с диска — QR-коды будут рабочими только после публикации на GitHub Pages.</b>' : "") + "</div><div class=\"qr-grid\">";
    C.teams.forEach(function (t) {
      h += '<div class="qr-card"><h2>' + esc(teamName(t)) + '</h2><div class="qr" data-url="' + esc(base + t.code) + '">загрузка…</div><code>' + esc(base + t.code) + "</code></div>";
    });
    main.innerHTML = h + "</div>";
    loadQR(function () {
      main.querySelectorAll(".qr").forEach(function (el) {
        if (!window.qrcode) { el.textContent = "Не удалось загрузить генератор QR — используйте ссылку ниже."; return; }
        var q = qrcode(0, "M"); q.addData(el.dataset.url); q.make();
        el.innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
      });
    });
  }

  Store.onStatus(function (ok) {
    var c = document.getElementById("conn");
    c.className = "conn" + (ok ? "" : " bad");
    c.textContent = ok ? (Store.remote ? "● на связи" : "") : "⚠ нет связи с сервером";
  });
  Store.watch(function (t) {
    data = t;
    if (view === "game" && !document.activeElement.matches("select")) render();
  });
  render();
})();
