/* Behaviour shared by every page under notes/. Each post's own figures are in its interactive.js. */
{
  /* A figure opens full size when clicked, and closes on the next click or Esc. */
  const zoom = document.getElementById("zoom"), big = document.getElementById("zoom-img");
  if (zoom) {
    document.addEventListener("click", e => {
      const button = e.target.closest("button.im");
      if (!button) return;
      const img = button.querySelector("img");
      big.src = img.src; big.alt = img.alt;
      zoom.showModal();
    });
    zoom.addEventListener("click", () => zoom.close());
  }
  /* Preview from disk: a browser shows a folder listing for "notes/", so name the page. */
  if (location.protocol === "file:") {
    for (const a of document.querySelectorAll('a[href^="."], .pn a')) {
      const [path, hash] = a.getAttribute("href").split("#");
      if (path.endsWith("/")) a.setAttribute("href", path + "index.html" + (hash === undefined ? "" : "#" + hash));
    }
  }
}
