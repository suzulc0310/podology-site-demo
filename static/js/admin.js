/* Панель мастера: подтверждения действий и мелкие улучшения. */
(() => {
  "use strict";

  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  /* ------------------------------------------------------------------ */
  /* Уведомления                                                         */
  /* ------------------------------------------------------------------ */

  function dismissToast(toast) {
    if (toast) {
      toast.remove();
    }
  }

  $$(".toast__close").forEach((button) => {
    button.addEventListener("click", () => dismissToast(button.closest(".toast")));
  });

  $$(".toast").forEach((toast) => {
    window.setTimeout(() => dismissToast(toast), 10000);
  });

  /* ------------------------------------------------------------------ */
  /* Подтверждение действий с записями                                   */
  /* ------------------------------------------------------------------ */

  $$("form[data-confirm]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      if (form.dataset.submitting === "1") {
        event.preventDefault();
        return;
      }

      const message = form.getAttribute("data-confirm") || "Подтвердить действие?";
      if (!window.confirm(message)) {
        event.preventDefault();
        return;
      }

      form.dataset.submitting = "1";
      const button = form.querySelector('button[type="submit"]');
      if (button) {
        button.disabled = true;
        button.textContent = "…";
      }
    });
  });

  /* ------------------------------------------------------------------ */
  /* Показать / скрыть пароль                                            */
  /* ------------------------------------------------------------------ */

  $$("[data-toggle-password]").forEach((button) => {
    const wrap = button.closest(".password-wrap");
    const input = wrap ? wrap.querySelector('input[type="password"], input[type="text"]') : null;
    if (!input) {
      return;
    }

    button.addEventListener("click", () => {
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      button.textContent = show ? "Скрыть" : "Показать";
      button.setAttribute("aria-label", show ? "Скрыть пароль" : "Показать пароль");
      input.focus({ preventScroll: true });
    });
  });
})();
