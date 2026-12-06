// Страница команды: три дела + маршрутный лист под каждым
(function () {
  var C = FOF_CONFIG, app = document.getElementById("app");
  var code = new URLSearchParams(location.search).get("team");
  var team = C.teams.filter(function (t) { return t.code === code; })[0];

  if (!team) {
    app.innerHTML = '<div class="center-msg"><h1>Fake or Fact</h1><p>Отсканируйте QR-код своей команды, чтобы открыть дела редакции.</p></div>';
    return;
  }

  var order = FOF_SETS[team.set];
  var DKEY = "fof-draft:" + C.gameId + ":" + team.id;
  var drafts = {};
  try { drafts = JSON.parse(localStorage.getItem(DKEY)) || {}; } catch (e) {}
  var data = {};
  var cur = +sessionStorage.getItem("fof-tab:" + team.id) || 0;
  var STOP = [
    ["S", "С", "Кто автор? Можно ли ему доверять?"],
    ["T", "Т", "Когда это опубликовано? Новость свежая?"],
    ["O", "О", "Пишут ли об этом надёжные сайты и СМИ?"],
    ["P", "П", "Фото настоящее? Что показал поиск по картинке? (Если фото нет — пропустите.)"]
  ];

  // ---------- Каркас ----------
  var h = "";
  if (!Store.remote) h += '<div class="demo-banner">Демо-режим: ответы сохраняются только в этом браузере. Для игры укажите firebaseUrl в config.js.</div>';
  h += '<div class="topbar"><div class="wrap"><div class="brand">Fake <i>or</i> Fact</div>' +
    '<div class="team-name">Редакция: <input id="tname" maxlength="30"><button class="btn sm sec" id="tsave">OK</button></div>' +
    '<span class="conn" id="conn"></span></div></div>';
  h += '<div class="wrap"><div class="tabs" id="tabs"></div>';
  order.forEach(function (cid, i) {
    var cs = FOF_CASES[cid];
    h += '<section class="case" data-i="' + i + '" hidden><div class="case-grid"><div class="material-col"><h2>Дело №' + (i + 1) + ". «" + esc(cs.title) + "»</h2>" +
      renderMaterial(cs.material) + '</div><div class="form-col">' + sheet(cid) + '<div class="reveal-box" id="rv-' + cid + '" hidden></div></div></div></section>';
  });
  h += "</div>";
  app.innerHTML = h;

  function sheet(cid) {
    var s = '<form class="sheet" data-case="' + cid + '"><h3>Маршрутный лист</h3>';
    s += '<fieldset><legend>Наш вердикт</legend><div class="verdicts">';
    [["fake", "Фейк"], ["fact", "Факт"], ["scam", "Мошенничество"]].forEach(function (v) {
      s += '<label><input type="radio" name="verdict" value="' + v[0] + '">' + v[1] + "</label>";
    });
    s += '</div></fieldset><fieldset><legend>Проверка «СТОП»</legend>';
    STOP.forEach(function (p) {
      s += '<div class="stopq"><div class="q"><b>' + p[1] + "</b>" + p[2] + '</div><div class="ans">' +
        '<label><input type="radio" name="stop-' + p[0] + '" value="ok">✅ Надёжно</label>' +
        '<label><input type="radio" name="stop-' + p[0] + '" value="doubt">⚠️ Сомнительно</label></div></div>';
    });
    s += '<div class="stop-hint">Если сомнительных пунктов два или больше — не пересылай, проверяй дальше.</div></fieldset>';
    s += '<label class="lbl">Что вас насторожило или, наоборот, убедило?</label><textarea name="signs"></textarea>';
    s += '<label class="lbl">Как проверяли</label><textarea name="how"></textarea>';
    s += '<label class="lbl">Что посоветуем читателю</label><textarea name="advice"></textarea>';
    s += '<div class="send-row"><button class="btn" type="submit">Отправить</button><span class="send-status"></span></div></form>';
    return s;
  }

  // ---------- Работа с формой ----------
  function readForm(f) {
    var stop = {};
    STOP.forEach(function (p) {
      var c = f.querySelector('input[name="stop-' + p[0] + '"]:checked');
      if (c) stop[p[0]] = c.value;
    });
    var v = f.querySelector("input[name=verdict]:checked");
    return { verdict: v ? v.value : "", stop: stop, signs: f.signs.value.trim(), how: f.how.value.trim(), advice: f.advice.value.trim() };
  }
  function fillForm(f, a) {
    f.querySelectorAll("input[name=verdict]").forEach(function (r) { r.checked = r.value === a.verdict; });
    f.querySelectorAll(".stopq input").forEach(function (c) { c.checked = !!(a.stop && a.stop[c.name.slice(5)] === c.value); });
    f.signs.value = a.signs || ""; f.how.value = a.how || ""; f.advice.value = a.advice || "";
  }
  function same(a, b) {
    if (!a || !b) return false;
    return a.verdict === b.verdict && a.signs === (b.signs || "") && a.how === (b.how || "") && a.advice === (b.advice || "") &&
      STOP.every(function (p) { return ((a.stop || {})[p[0]] || "") === ((b.stop || {})[p[0]] || ""); });
  }

  document.querySelectorAll("form.sheet").forEach(function (f) {
    var cid = f.dataset.case;
    if (drafts[cid]) fillForm(f, drafts[cid]);
    f.addEventListener("input", function () { drafts[cid] = readForm(f); localStorage.setItem(DKEY, JSON.stringify(drafts)); update(); });
    f.addEventListener("change", function () { drafts[cid] = readForm(f); localStorage.setItem(DKEY, JSON.stringify(drafts)); update(); });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var a = readForm(f), st = f.querySelector(".send-status");
      if (!a.verdict) { st.className = "send-status warn"; st.textContent = "Выберите вердикт: фейк, факт или мошенничество."; return; }
      a.ts = Date.now();
      var btn = f.querySelector("button[type=submit]");
      btn.disabled = true; st.className = "send-status"; st.textContent = "Отправляем…";
      Store.set("answers/" + team.id + "/" + cid, a).then(function () {
        btn.disabled = false;
      }).catch(function () {
        btn.disabled = false; st.className = "send-status warn"; st.textContent = "Не отправилось — проверьте интернет и нажмите ещё раз.";
      });
    });
  });

  var nameInp = document.getElementById("tname"), nameTouched = false;
  nameInp.addEventListener("input", function () { nameTouched = true; });
  document.getElementById("tsave").onclick = function () {
    var v = nameInp.value.trim(); if (!v) return;
    nameTouched = false;
    Store.set("teams/" + team.id + "/name", v);
  };

  function showTab(i) {
    if (i !== cur) window.scrollTo(0, 0);
    cur = i; sessionStorage.setItem("fof-tab:" + team.id, i);
    document.querySelectorAll("section.case").forEach(function (s) { s.hidden = +s.dataset.i !== i; });
    update();
  }

  // ---------- Обновление состояния (без перерисовки формы) ----------
  function update() {
    var answers = (data.answers || {})[team.id] || {}, reveal = data.reveal || {};
    if (!nameTouched && document.activeElement !== nameInp)
      nameInp.value = ((data.teams || {})[team.id] || {}).name || team.name;

    var tabs = "";
    order.forEach(function (cid, i) {
      var a = answers[cid], r = reveal[cid], st = "не отправлено";
      if (a) st = "отправлено ✓";
      if (r) st = a && a.verdict === r.type ? "верно ✓" : "раскрыто";
      tabs += '<button class="tab' + (i === cur ? " active" : "") + '" data-i="' + i + '">Дело №' + (i + 1) + ' <span class="st">' + st + "</span></button>";
    });
    var te = document.getElementById("tabs");
    te.innerHTML = tabs;
    te.querySelectorAll(".tab").forEach(function (b) { b.onclick = function () { showTab(+b.dataset.i); }; });

    order.forEach(function (cid) {
      var f = document.querySelector('form[data-case="' + cid + '"]'), a = answers[cid], r = reveal[cid];
      var st = f.querySelector(".send-status");
      // если черновика нет, а ответ на сервере есть (другой ноутбук/обновили) — подставим
      if (a && !drafts[cid]) { fillForm(f, a); drafts[cid] = readForm(f); }
      var locked = !!r;
      f.querySelectorAll("input, textarea, button").forEach(function (el) { el.disabled = locked; });
      if (locked) { st.className = "send-status"; st.textContent = "Ведущий раскрыл ответ — лист закрыт."; }
      else if (a && same(drafts[cid], a)) { st.className = "send-status ok"; st.textContent = "Отправлено в " + new Date(a.ts).toLocaleTimeString("ru", { hour: "2-digit", minute: "2-digit" }) + ". Можно исправить и отправить ещё раз."; }
      else if (a) { st.className = "send-status warn"; st.textContent = "Есть неотправленные изменения."; }
      else if (!st.classList.contains("warn")) { st.className = "send-status"; st.textContent = ""; }

      var box = document.getElementById("rv-" + cid);
      if (r) {
        box.hidden = false; box.className = "reveal-box " + r.type;
        var res = a ? (a.verdict === r.type ? '<span class="verdict-res ok">Ваш вердикт верный!</span>' : '<span class="verdict-res bad">Ваш вердикт: ' + esc(TYPE_LABEL[a.verdict]) + "</span>") : "";
        box.innerHTML = "<h4>Ответ: " + esc(r.label) + "</h4>" + res + "<p><b>Признаки:</b> " + esc(r.signs) + "</p><p><b>Как проверить / как поступить:</b> " + esc(r.check) + "</p><p><b>Пункты СТОП:</b> " + esc(r.points) + "</p>";
      } else box.hidden = true;
    });
  }

  Store.onStatus(function (ok) {
    var c = document.getElementById("conn");
    c.className = "conn" + (ok ? "" : " bad");
    c.textContent = ok ? (Store.remote ? "● на связи" : "") : "⚠ нет связи с сервером";
  });
  Store.watch(function (t) { data = t; update(); });
  showTab(Math.min(cur, order.length - 1));
})();
