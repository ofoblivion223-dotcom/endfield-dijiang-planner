/* Shared light/dark preference. The current light theme is the default. */
(function(){
  "use strict";
  const key = "endfield_tools_theme_v1";
  const root = document.documentElement;
  function read(){
    try { return localStorage.getItem(key)==="dark" ? "dark" : "light"; }
    catch (_) { return "light"; }
  }
  function apply(mode){
    root.dataset.theme = mode === "dark" ? "dark" : "light";
    const btn = document.getElementById("themeToggle");
    const label = document.getElementById("themeLabel");
    if(btn && label){
      const dark = root.dataset.theme === "dark";
      const action = dark ? "ライトモードに切り替え" : "ダークモードに切り替え";
      btn.setAttribute("aria-label",action);
      btn.title = action;
      label.textContent = dark ? "ライト" : "ダーク";
    }
  }
  apply(read());
  document.addEventListener("DOMContentLoaded",function(){
    apply(root.dataset.theme);
    const btn = document.getElementById("themeToggle");
    if(btn)btn.addEventListener("click",function(){
      const mode = root.dataset.theme === "dark" ? "light" : "dark";
      apply(mode);
      try{localStorage.setItem(key,mode)}catch(_){}
    });
  });
  window.addEventListener("storage",function(evt){
    if(evt.key===key || evt.key===null) apply(read());
  });
  window.addEventListener("pageshow",function(evt){
    if(evt.persisted)apply(read());
  });
})();

// Close navigation disclosures when another opens, on outside interaction, or Escape.
document.addEventListener("DOMContentLoaded", () => {
  const menus = [...document.querySelectorAll(".globalNav .navMenu")];
  if (!menus.length) return;
  menus.forEach(menu => {
    menu.addEventListener("toggle", () => {
      if (menu.open) menus.forEach(other => { if (other !== menu) other.open = false; });
    });
  });
  document.addEventListener("click", event => {
    menus.forEach(menu => { if (menu.open && !menu.contains(event.target)) menu.open = false; });
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    menus.forEach(menu => {
      if (menu.open) {
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }
    });
  });
});
