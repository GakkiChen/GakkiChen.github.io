/* Visitor counts, with Umami (https://umami.is): how many views, from how many different people, for
   the whole site and for each tab and post. No cookies, and no IP address is stored.

   To switch it on, put the website ID from the Umami dashboard between the quotes below.
   The ID isn't a secret: every visitor's browser can see it.
   SERVER is where Umami runs: Umami's own cloud, or later a server of my own.

   Rules
   S1. Nothing is loaded or sent without an ID, or on any address but gakkichen.github.io. So a copy
       opened from disk, a local test and a review copy never count.
   S2. One view is one tab or one post. The main page is a single file, so its tabs are counted here,
       as /home, /publications, /cv and /life. Paper notes count under their own address.
   S3. The same tab twice in a row is one view. Jumping within a page isn't a view.
   S4. Your own visits: open https://gakkichen.github.io/#nostats once in each browser that you use.
       It is then never counted again. #stats undoes it.
   S5. If the counter is blocked or down, the page works as before. */
(function () {
  var WEBSITE_ID = "";
  var SERVER = "https://cloud.umami.is";

  var OFF = "umami.disabled";                                    // the name that Umami itself looks for
  try {
    if (location.hash === "#nostats") localStorage.setItem(OFF, "1");                       // S4
    if (location.hash === "#stats") localStorage.removeItem(OFF);
    if (localStorage.getItem(OFF)) return;
  } catch (e) { /* storage is blocked: count as usual */ }
  if (!WEBSITE_ID || location.hostname !== "gakkichen.github.io") return;                   // S1

  var last = "";
  function view() {
    /* currentPage() belongs to the main page and names the open tab. */
    var path = typeof currentPage === "function" ? "/" + currentPage() : location.pathname.replace(/index\.html$/, "");   // S2
    if (path === last || !window.umami) return;                                             // S3, S5
    last = path;
    window.umami.track(function (p) { p.url = path; p.title = document.title; return p; });
  }

  var s = document.createElement("script");
  s.async = true;
  s.src = SERVER + "/script.js";
  s.setAttribute("data-website-id", WEBSITE_ID);
  s.setAttribute("data-auto-track", "false");
  s.onload = view;
  document.head.appendChild(s);
  window.addEventListener("hashchange", function () { setTimeout(view, 0); });
})();
