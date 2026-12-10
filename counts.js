// Live GitHub counts. Each [data-gh] element holds a durable fallback (e.g. "300+");
// on load we ask GitHub's public search API for the exact count and swap it in.
// If the request fails, is slow, or returns less than the fallback, the fallback stays.
(function () {
  var QUERIES = {
    merged: "org:Chia-Network author:brandtholmes is:pr is:merged",
    reviewed: "org:Chia-Network reviewed-by:brandtholmes -author:brandtholmes is:pr",
    docs: "repo:Chia-Network/chia-docs author:brandtholmes is:pr is:merged"
  };
  var TTL = 6 * 60 * 60 * 1000; // reuse a count for 6 hours to stay well under rate limits
  var els = document.querySelectorAll("[data-gh]");
  if (!els.length || !window.fetch) return;

  function cached(key) {
    try {
      var v = JSON.parse(localStorage.getItem("gh:" + key));
      return v && Date.now() - v.t < TTL ? v.n : null;
    } catch (e) { return null; }
  }
  function store(key, n) {
    try { localStorage.setItem("gh:" + key, JSON.stringify({ n: n, t: Date.now() })); } catch (e) {}
  }
  function get(key) {
    var c = cached(key);
    if (c != null) return Promise.resolve(c);
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 4000);
    var url = "https://api.github.com/search/issues?per_page=1&q=" + encodeURIComponent(QUERIES[key]);
    return fetch(url, { headers: { Accept: "application/vnd.github+json" }, signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        clearTimeout(timer);
        var n = d && typeof d.total_count === "number" ? d.total_count : null;
        if (n != null) store(key, n);
        return n;
      })
      .catch(function () { clearTimeout(timer); return null; });
  }

  var memo = {};
  Array.prototype.forEach.call(els, function (el) {
    var key = el.getAttribute("data-gh");
    if (!QUERIES[key]) return;
    var floor = parseInt(el.textContent.replace(/[^0-9]/g, ""), 10) || 0;
    (memo[key] = memo[key] || get(key)).then(function (n) {
      if (n != null && n >= floor) el.textContent = n.toLocaleString("en-US");
    });
  });
})();
