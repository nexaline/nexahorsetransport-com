/* Friendly site suggestion (never a forced redirect): on .com, visitors in Canada see a link to the
   Canadian site. The country comes from our own service; nothing is shown if it is unknown. Dismissed = remembered. */
(function () {
  var HERE = location.hostname.indexOf("nexahorsetransport.com") >= 0 ? "com" : "ca";
  var KEY = "nx-site-banner-" + HERE;
  try { if (localStorage.getItem(KEY)) return; } catch (e) {}
  var ENDPOINT = "https://nexa-ai-voice-37ys4lr2xq-pd.a.run.app/country";
  fetch(ENDPOINT, { credentials: "omit" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    var c = j && j.country;
    var show = (HERE === "com" && c === "CA") || (HERE === "ca" && c === "US");
    if (!show) return;
    var b = document.createElement("div");
    b.className = "site-banner glass";
    b.setAttribute("role", "region");
    b.setAttribute("aria-label", "Suggested site");
    b.innerHTML = HERE === "com"
      ? '<span>Moving a horse inside Canada? <a href="https://nexahorsetransport.ca/">Our Canadian site →</a></span>'
      : '<span>Visiting from the USA? <a href="https://nexahorsetransport.com/">See our US site →</a></span>';
    var x = document.createElement("button");
    x.type = "button"; x.setAttribute("aria-label", "Close"); x.textContent = "×";
    x.onclick = function () { b.remove(); try { localStorage.setItem(KEY, "1"); } catch (e) {} };
    b.appendChild(x);
    document.body.appendChild(b);
  }).catch(function () {});
})();
