/*!
 * ReproPack frontend SDK. Records uncaught errors, unhandled promise rejections and failed
 * fetch/XHR requests and sends them to YOUR ReproPack instance.
 *
 * Collected:    error name + message (scrubbed, max 300 chars), top stack lines (max 2), page path
 *               (no query/hash), request method + path (no query) + status, a random anonymous
 *               per-tab session id, UA family string.
 * NOT collected: cookies, tokens, headers, request/response bodies, form values, user ids, IPs
 *               (your server may still see the sender IP; ReproPack does not store it).
 * Opt out:      set window.__REPROPACK_OPTOUT__ = true, localStorage "repropack-optout" = "1",
 *               or the browser's Do Not Track.
 * Usage:        <script src="https://YOUR-REPROPACK/sdk/repropack.js" data-key="rpk_..." defer></script>
 */
(function () {
  var s = document.currentScript;
  if (!s) return;
  var key = s.getAttribute("data-key");
  var endpoint = s.getAttribute("data-endpoint") || new URL("/api/ingest/frontend", s.src).toString();
  if (!key) return;
  try {
    if (window.__REPROPACK_OPTOUT__ || localStorage.getItem("repropack-optout") === "1" || navigator.doNotTrack === "1") return;
  } catch (e) {}
  var sid;
  try {
    sid = sessionStorage.getItem("repropack-sid");
    if (!sid) { sid = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem("repropack-sid", sid); }
  } catch (e) { sid = Math.random().toString(36).slice(2); }
  var queue = [], sent = 0, MAX = 20, timer = null;
  function path(u) { try { return new URL(u, location.href).pathname; } catch (e) { return "/"; } }
  function scrub(t) {
    return String(t == null ? "" : t).replace(/https?:\/\/[^\s"')]+/g, function (m) { try { var u = new URL(m); return u.origin + u.pathname; } catch (e) { return "<url>"; } })
      .replace(/(password|passwd|token|secret|api[_-]?key|authorization)\s*[=:]\s*[^\s,;&"']+/gi, "$1=[redacted]").slice(0, 300);
  }
  function push(ev) {
    if (sent >= MAX) return; sent++;
    ev.route = location.pathname; ev.sessionId = sid; ev.timestamp = new Date().toISOString();
    queue.push(ev); if (!timer) timer = setTimeout(flush, 1500);
  }
  function flush() {
    timer = null; if (!queue.length) return;
    var body = JSON.stringify({ events: queue.splice(0, 20), sdk: "repropack-js/0.1.0", userAgent: navigator.userAgent.slice(0, 120) });
    try { fetch(endpoint, { method: "POST", headers: { "content-type": "application/json", "x-repropack-key": key }, body: body, keepalive: true, credentials: "omit", mode: "cors" }).catch(function () {}); } catch (e) {}
  }
  window.addEventListener("error", function (e) {
    if (e.target && e.target !== window) return; // resource load errors are not exceptions
    push({ type: "error", name: (e.error && e.error.name) || "Error", message: scrub(e.message), stackTop: e.error && e.error.stack ? scrub(String(e.error.stack).split("\n").slice(1, 3).join(" | ")) : null });
  });
  window.addEventListener("unhandledrejection", function (e) {
    var r = e.reason; push({ type: "unhandledrejection", name: (r && r.name) || "Rejection", message: scrub(r && r.message ? r.message : r) });
  });
  var of = window.fetch;
  if (of) window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : input && input.url; var method = ((init && init.method) || (input && input.method) || "GET").toUpperCase();
    return of.apply(this, arguments).then(function (res) { if (res.status >= 400 && path(url) !== path(endpoint)) push({ type: "request-failed", request: { method: method, path: path(url), status: res.status } }); return res; },
      function (err) { if (path(url) !== path(endpoint)) push({ type: "request-failed", request: { method: method, path: path(url), status: 0 }, message: scrub(err && err.message) }); throw err; });
  };
  var xo = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (m, u) {
    var method = String(m).toUpperCase(), p = path(u), self = this;
    this.addEventListener("loadend", function () { if ((self.status >= 400 || self.status === 0) && p !== path(endpoint)) push({ type: "request-failed", request: { method: method, path: p, status: self.status } }); });
    return xo.apply(this, arguments);
  };
  window.addEventListener("pagehide", flush);
})();
