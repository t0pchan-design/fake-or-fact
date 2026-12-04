// Отрисовка «материалов» дел: чат, СМС, статья, пост, игровая акция
window.esc = function (s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
};
window.fmt = function (s) { return esc(s).replace(/\n/g, "<br>"); };

window.TYPE_LABEL = { fake: "Фейк", fact: "Факт", scam: "Мошенничество" };

(function () {
  // Ссылки в игре нарочно не кликабельны
  function fakeLink(url) {
    return '<span class="fake-link" title="В игре ссылки не открываются">' + esc(url) + "</span>";
  }
  function avatar(txt, color, cls) {
    return '<div class="av ' + (cls || "") + '" style="background:' + esc(color || "#888") + '">' + esc(txt) + "</div>";
  }

  function chat(m) {
    var h = '<div class="phone chat">';
    h += '<div class="chat-head"><span class="back">‹</span>' + avatar(m.avatar, m.color) +
      '<div class="ch-title"><b>' + esc(m.title) + "</b><small>" + esc(m.sub) + "</small></div><span class=\"dots\">⋮</span></div>";
    h += '<div class="chat-body">';
    if (m.stranger) h += '<div class="stranger">Этот пользователь не из ваших контактов<div><span>Пожаловаться</span><span>Заблокировать</span></div></div>';
    (m.messages || []).forEach(function (x) {
      if (x.day) { h += '<div class="day"><span>' + esc(x.day) + "</span></div>"; return; }
      h += '<div class="msg ' + (x.out ? "out" : "in") + '">';
      if (!x.out && x.from && m.messages.some(function (y) { return y.from && y.from !== x.from && !y.out; }))
        h += '<div class="who" style="color:' + esc(x.color || "#3a7bd5") + '">' + esc(x.from) + "</div>";
      if (x.fwd) h += '<div class="fwd">Переслано от <b>' + esc(x.fwd) + "</b></div>";
      h += '<div class="txt">' + fmt(x.text);
      if (x.link) h += "<br>" + fakeLink(x.link);
      h += "</div>";
      if (x.preview) h += '<div class="lpreview"><small>' + esc(x.preview.site) + "</small><b>" + esc(x.preview.title) + "</b><span>" + esc(x.preview.desc) + "</span></div>";
      h += '<span class="time">' + esc(x.time || "") + (x.out ? " ✓✓" : "") + "</span></div>";
    });
    h += '</div><div class="chat-input"><span>Сообщение</span><span>🎤</span></div></div>';
    return h;
  }

  function sms(m) {
    var h = '<div class="phone sms"><div class="sms-head">' + avatar("?", "#9aa0a6", "round") +
      "<b>" + esc(m.sender) + "</b><small>Номер не сохранён в контактах</small></div><div class=\"sms-body\">";
    (m.messages || []).forEach(function (x) {
      if (x.day) { h += '<div class="sday">' + esc(x.day) + "</div>"; return; }
      h += '<div class="bubble">' + fmt(x.text) + (x.link ? "<br>" + fakeLink(x.link) : "") + "</div>";
    });
    h += '</div><div class="sms-input">Текстовое сообщение</div></div>';
    return h;
  }

  function article(m) {
    var h = '<div class="article"><div class="site-bar" style="background:' + esc(m.siteColor) + '"><span class="logo">' + esc(m.site) +
      "</span><nav>" + (m.nav || []).map(function (n) { return "<span>" + esc(n) + "</span>"; }).join("") + "</nav></div>";
    h += '<div class="art-body"><div class="rubric" style="color:' + esc(m.siteColor) + '">' + esc(m.rubric) + "</div><h1>" + esc(m.headline) +
      '</h1><div class="meta">' + esc(m.date) + " · " + esc(m.author) + "</div>";
    (m.body || []).forEach(function (p) { h += "<p>" + fmt(p) + "</p>"; });
    if (m.source) h += '<div class="src">Источник: ' + esc(m.source) + "</div>";
    h += "</div>";
    if (m.commentList && m.commentList.length) h += comments(m.commentList, "Комментарии");
    return h + "</div>";
  }

  function comments(list, title) {
    var h = '<div class="comments"><div class="c-title">' + esc(title) + "</div>";
    list.forEach(function (c) {
      h += '<div class="comment">' + avatar(c.name.charAt(0), "#b0b7c3", "round sm") + "<div><b>" + esc(c.name) + "</b><p>" + fmt(c.text) + "</p></div></div>";
    });
    return h + "</div>";
  }

  function post(m) {
    var h = '<div class="post"><div class="p-head">' + avatar(m.avatar, m.color, "round") + "<div><b>" + esc(m.page) + "</b><small>" + esc(m.time) +
      "</small></div></div><div class=\"p-text\">" + fmt(m.text) + "</div>";
    if (m.photo) h += '<div class="p-photo"><img src="' + esc(m.photo) + '" alt="" onerror="this.parentNode.classList.add(\'nophoto\');this.remove()"><div class="ph-missing">Фото не найдено: положите файл ' + esc(m.photo) + "</div></div>";
    h += '<div class="p-stats"><span>♡ ' + esc(m.likes) + "</span><span>💬 " + esc(m.comments) + "</span><span>↪ " + esc(m.reposts) + "</span></div>";
    if (m.commentList) h += comments(m.commentList, "Комментарии");
    return h + "</div>";
  }

  function promo(m) {
    var h = '<div class="post"><div class="p-head">' + avatar(m.avatar, m.color, "round") + "<div><b>" + esc(m.channel) + "</b><small>" + esc(m.sub) + " · " + esc(m.time) + "</small></div></div>";
    h += '<div class="promo"><div class="sparkles">✦ ✧ ✦</div><div class="big">' + esc(m.big) + '</div><div class="small">' + esc(m.small) +
      '</div><div class="coins">🪙🪙🪙</div><div class="pbtn">' + esc(m.button) + '</div><div class="ptimer">⏳ ' + esc(m.timer) + "</div></div>";
    h += '<div class="p-text">' + fmt(m.text) + "<br>👉 " + fakeLink(m.link) + "</div></div>";
    return h;
  }

  window.renderMaterial = function (m) {
    return ({ chat: chat, sms: sms, article: article, post: post, promo: promo }[m.kind] || function () { return ""; })(m);
  };
})();
