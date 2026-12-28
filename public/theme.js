// Runs before the page is drawn, so it never flashes the wrong colors. The look is kept on this phone only.
(() => {
  const dark = matchMedia("(prefers-color-scheme: dark)"), html = document.documentElement;
  const read = (k) => { try { return localStorage.getItem(k); } catch { return null; /* private mode */ } };
  window.applyTheme = () => {
    const want = read("theme") || "auto";
    let look = {};
    try { look = JSON.parse(read("look")) || {}; } catch { /* starts over */ }
    html.dataset.theme = want === "auto" ? (dark.matches ? "dark" : "light") : want;
    for (const [k, normal] of [["accent", "green"], ["bg", "plain"], ["head", "plain"], ["dial", "classic"]]) html.dataset[k] = look[k] || normal;
    const head = document.querySelector("header.top");
    document.querySelector("meta[name=theme-color]").content = head ? getComputedStyle(head).backgroundColor : html.dataset.theme === "dark" ? "#0e1011" : "#f4f5f5";
  };
  dark.addEventListener("change", window.applyTheme);
  window.applyTheme();
})();
