// Runs before the page is drawn, so it never flashes the wrong colors.
(() => {
  const dark = matchMedia("(prefers-color-scheme: dark)");
  window.applyTheme = () => {
    let want = "auto";
    try { want = localStorage.getItem("theme") || "auto"; } catch { /* private mode */ }
    document.documentElement.dataset.theme = want === "auto" ? (dark.matches ? "dark" : "light") : want;
  };
  dark.addEventListener("change", window.applyTheme);
  window.applyTheme();
})();
