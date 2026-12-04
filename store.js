// Хранилище ответов: Firebase Realtime Database (REST) или localStorage (демо-режим)
(function () {
  var C = window.FOF_CONFIG;
  var base = (C.firebaseUrl || "").trim().replace(/\/+$/, "");
  var remote = !!base;
  var root = "games/" + C.gameId;
  var LKEY = "fof:" + C.gameId;

  function lget() { try { return JSON.parse(localStorage.getItem(LKEY)) || {}; } catch (e) { return {}; } }
  function lset(t) { localStorage.setItem(LKEY, JSON.stringify(t)); }
  function setIn(obj, parts, val) {
    var o = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      if (typeof o[parts[i]] !== "object" || o[parts[i]] === null) o[parts[i]] = {};
      o = o[parts[i]];
    }
    var k = parts[parts.length - 1];
    if (val === null) delete o[k]; else o[k] = val;
  }

  async function load() {
    if (!remote) return lget();
    var r = await fetch(base + "/" + root + ".json", { cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return (await r.json()) || {};
  }

  async function set(path, val) {
    if (!remote) {
      if (!path) lset({}); else { var t = lget(); setIn(t, path.split("/"), val); lset(t); }
    } else {
      var url = base + "/" + root + (path ? "/" + path : "") + ".json";
      var r = await fetch(url, val === null ? { method: "DELETE" } : { method: "PUT", body: JSON.stringify(val) });
      if (!r.ok) throw new Error("HTTP " + r.status);
    }
    tick();
  }

  var subs = [], timer = null, last = null, statusCb = function () {};
  async function tick() {
    try {
      var t = await load();
      statusCb(true);
      var j = JSON.stringify(t);
      if (j !== last) { last = j; subs.forEach(function (f) { f(t); }); }
    } catch (e) { statusCb(false, e); }
  }
  function watch(cb) {
    subs.push(cb);
    if (!timer) {
      tick();
      timer = setInterval(tick, remote ? 2000 : 1000);
      window.addEventListener("storage", function (e) { if (e.key === LKEY) tick(); });
    } else if (last) cb(JSON.parse(last));
  }

  window.Store = { remote: remote, set: set, load: load, watch: watch, onStatus: function (f) { statusCb = f; } };
})();
