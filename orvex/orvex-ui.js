(() => {
  const $ = id => document.getElementById(id);
  const setTheme = mode => {
    document.body.classList.toggle("dark", mode === "dark");
    document.body.classList.toggle("light", mode !== "dark");
    const button = $("themeBtn");
    if (button) {
      button.textContent = mode === "dark" ? "☀ Beyaz mod" : "☾ Siyah mod";
      button.setAttribute("aria-label", mode === "dark" ? "Beyaz moda geç" : "Siyah moda geç");
    }
    try { localStorage.setItem("orvex-theme", mode); } catch (_) {}
  };
  let saved = "light";
  try { saved = localStorage.getItem("orvex-theme") || "light"; } catch (_) {}
  setTheme(saved);
  $("themeBtn")?.addEventListener("click", () => {
    setTheme(document.body.classList.contains("dark") ? "light" : "dark");
  });
  $("openProfileSettings")?.addEventListener("click", () => {
    const modal = $("profileSettingsModal");
    if (modal) modal.classList.remove("hidden");
  });
  $("closeProfileSettings")?.addEventListener("click", () => $("profileSettingsModal")?.classList.add("hidden"));
  $("profileSettingsModal")?.addEventListener("click", event => {
    if (event.target === $("profileSettingsModal")) $("profileSettingsModal").classList.add("hidden");
  });
})();