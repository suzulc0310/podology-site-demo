/* Подолог Трефилова Инна — публичная часть сайта. */
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const STATUS_TEXT = {
    free: "свободно",
    pending: "ожидает подтверждения",
    confirmed: "занято",
    past: "время прошло",
    closed: "выходной",
    unavailable: "недоступно",
  };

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
    window.setTimeout(() => dismissToast(toast), 8000);
  });

  /* ------------------------------------------------------------------ */
  /* Шапка и мобильное меню                                              */
  /* ------------------------------------------------------------------ */

  const header = $("[data-header]");
  const navToggle = $("[data-nav-toggle]");
  const navBackdrop = $("[data-nav-backdrop]");

  function updateHeader() {
    if (header) {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    }
  }

  updateHeader();
  window.addEventListener("scroll", updateHeader, { passive: true });

  function setNav(open) {
    document.body.classList.toggle("nav-open", open);
    if (navToggle) {
      navToggle.setAttribute("aria-expanded", String(open));
      navToggle.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    }
    if (navBackdrop) {
      navBackdrop.hidden = false;
    }
  }

  if (navToggle) {
    navToggle.addEventListener("click", () => {
      setNav(!document.body.classList.contains("nav-open"));
    });
  }

  if (navBackdrop) {
    navBackdrop.addEventListener("click", () => setNav(false));
  }

  $$("#site-nav a").forEach((link) => {
    link.addEventListener("click", () => setNav(false));
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.body.classList.contains("nav-open")) {
      setNav(false);
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 960 && document.body.classList.contains("nav-open")) {
      setNav(false);
    }
  });

  /* ------------------------------------------------------------------ */
  /* Политика конфиденциальности                                         */
  /* ------------------------------------------------------------------ */

  const privacyDialog = $("#privacy-dialog");

  function openPrivacy() {
    if (!privacyDialog) {
      return;
    }
    document.body.classList.add("modal-open");
    if (typeof privacyDialog.showModal === "function") {
      privacyDialog.showModal();
    } else {
      privacyDialog.setAttribute("open", "");
    }
  }

  function closePrivacy() {
    if (!privacyDialog) {
      return;
    }
    if (typeof privacyDialog.close === "function") {
      privacyDialog.close();
    } else {
      privacyDialog.removeAttribute("open");
    }
    document.body.classList.remove("modal-open");
  }

  $$("[data-open-privacy]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      openPrivacy();
    });
  });

  $$("[data-close-privacy]").forEach((button) => {
    button.addEventListener("click", closePrivacy);
  });

  if (privacyDialog) {
    privacyDialog.addEventListener("click", (event) => {
      if (event.target === privacyDialog) {
        closePrivacy();
      }
    });
    privacyDialog.addEventListener("close", () => {
      document.body.classList.remove("modal-open");
    });
  }

  /* ------------------------------------------------------------------ */
  /* Появление блоков                                                    */
  /* ------------------------------------------------------------------ */

  function initReveal() {
    const elements = $$("[data-reveal]");
    if (!elements.length) {
      return;
    }

    document.documentElement.classList.add("js");

    if (reduceMotion || !("IntersectionObserver" in window)) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );

    elements.forEach((element) => observer.observe(element));
  }

  /* ------------------------------------------------------------------ */
  /* Онлайн-запись                                                       */
  /* ------------------------------------------------------------------ */

  function initBooking() {
    const section = $("#booking");
    if (!section) {
      return;
    }

    const grid = $("#calendarGrid");
    const title = $("#calendarTitle");
    const prevButton = $("#prevWeek");
    const nextButton = $("#nextWeek");
    const todayButton = $("#todayBtn");
    const form = $("#bookingForm");
    const formWrap = $("#bookingFormWrap");
    const successPanel = $("#bookingSuccess");
    const successDetails = $("#successDetails");
    const newBookingButton = $("#newBookingBtn");
    const chosenSlot = $("#chosenSlot");
    const chosenSlotLabel = $("#chosenSlotLabel");
    const chosenSlotHint = $("#chosenSlotHint");
    const dateInput = $("#dateInput");
    const timeInput = $("#timeInput");
    const nameInput = $("#nameInput");
    const phoneInput = $("#phoneInput");
    const serviceInput = $("#serviceInput");
    const consentInput = $("#consentInput");
    const companyInput = $("#companyInput");
    const submitButton = $("#submitBtn");
    const formStatus = $("#formStatus");
    const bookingCard = $(".booking-card", section);

    if (
      !grid ||
      !title ||
      !prevButton ||
      !nextButton ||
      !todayButton ||
      !form ||
      !formWrap ||
      !successPanel ||
      !successDetails ||
      !chosenSlot ||
      !chosenSlotLabel ||
      !chosenSlotHint ||
      !dateInput ||
      !timeInput ||
      !nameInput ||
      !phoneInput ||
      !serviceInput ||
      !consentInput ||
      !companyInput ||
      !submitButton ||
      !formStatus
    ) {
      return;
    }

    const defaultHint = "Нажмите на свободное окошко в календаре";
    let week = null;
    let selected = null;
    let loading = false;
    let submitting = false;

    function setBusy(busy) {
      grid.setAttribute("aria-busy", String(busy));
      if (busy) {
        prevButton.disabled = true;
        nextButton.disabled = true;
        todayButton.disabled = true;
      }
    }

    function clearFieldErrors() {
      $$(".field.has-error", form).forEach((field) => field.classList.remove("has-error"));
      $$("[data-error-for]", form).forEach((error) => {
        error.textContent = "";
      });
      formStatus.textContent = "";
    }

    function setFieldError(fieldName, message) {
      const error = $(`[data-error-for="${fieldName}"]`, form);
      const field = error ? error.closest(".field") : null;
      if (error) {
        error.textContent = message;
      }
      if (field) {
        field.classList.add("has-error");
      }
    }

    function digitsOnly(value) {
      return String(value || "").replace(/\D/g, "");
    }

    function formatPhone(value) {
      let digits = digitsOnly(value);
      if (!digits) {
        return "";
      }
      if (digits[0] === "8") {
        digits = "7" + digits.slice(1);
      } else if (digits[0] !== "7") {
        digits = "7" + digits;
      }
      digits = digits.slice(0, 11);

      let result = "+7";
      if (digits.length > 1) {
        result += ` (${digits.slice(1, 4)}`;
      }
      if (digits.length >= 5) {
        result += `) ${digits.slice(4, 7)}`;
      }
      if (digits.length >= 8) {
        result += `-${digits.slice(7, 9)}`;
      }
      if (digits.length >= 10) {
        result += `-${digits.slice(9, 11)}`;
      }
      return result;
    }

    function isPhoneValid(value) {
      const digits = digitsOnly(value);
      return digits.length === 11 && digits[0] === "7";
    }

    function updateSubmitState() {
      submitButton.disabled = submitting || !selected;
    }

    function clearSelection(message) {
      selected = null;
      dateInput.value = "";
      timeInput.value = "";
      chosenSlot.classList.remove("is-set");
      chosenSlotLabel.textContent = "Пока не выбрано";
      chosenSlotHint.textContent = defaultHint;
      $$(".slot.is-selected", grid).forEach((slot) => {
        slot.classList.remove("is-selected");
        slot.setAttribute("aria-pressed", "false");
      });
      if (message) {
        formStatus.textContent = message;
      }
      updateSubmitState();
    }

    function selectSlot(day, slot, button) {
      selected = {
        date: day.date,
        time: slot.time,
        label: `${day.weekday_full}, ${day.day} ${day.month}`,
      };

      $$(".slot.is-selected", grid).forEach((other) => {
        other.classList.remove("is-selected");
        other.setAttribute("aria-pressed", "false");
      });

      button.classList.add("is-selected");
      button.setAttribute("aria-pressed", "true");

      chosenSlot.classList.add("is-set");
      chosenSlotLabel.textContent = `${selected.label} · ${slot.time}`;
      chosenSlotHint.textContent = "Приём длится около часа";
      dateInput.value = selected.date;
      timeInput.value = selected.time;

      clearFieldErrors();
      updateSubmitState();

      if (window.matchMedia("(max-width: 1080px)").matches) {
        const target = bookingCard || formWrap;
        target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      }
    }

    function dayMessage(day) {
      if (day.closed) {
        return day.closed_label || "Выходной";
      }
      const usable = day.slots.filter(
        (slot) => slot.status !== "closed" && slot.status !== "unavailable"
      );
      if (!usable.length) {
        return "Запись закрыта";
      }
      if (usable.every((slot) => slot.status === "past")) {
        return "Время прошло";
      }
      return "";
    }

    function buildDay(day) {
      const wrapper = document.createElement("section");
      wrapper.className = "cal-day";
      if (day.is_today) {
        wrapper.classList.add("cal-day--today");
        wrapper.setAttribute("aria-current", "date");
      }
      if (day.closed) {
        wrapper.classList.add("cal-day--closed");
      }
      const weekendLabel = day.closed ? ", выходной, по договоренности, запись по телефону" : "";
      wrapper.setAttribute("aria-label", `${day.weekday_full}, ${day.day} ${day.month}${weekendLabel}`);

      const head = document.createElement("div");
      head.className = "cal-day__head";

      const weekday = document.createElement("span");
      weekday.className = "cal-day__weekday";
      weekday.textContent = day.weekday;

      const dateNumber = document.createElement("div");
      dateNumber.className = "cal-day__date";
      dateNumber.textContent = String(day.day);

      const month = document.createElement("div");
      month.className = "cal-day__month";
      month.textContent = day.month;

      head.append(weekday, dateNumber, month);
      wrapper.append(head);

      const message = dayMessage(day);
      if (message) {
        const note = document.createElement("p");
        note.className = "cal-day__closed";
        note.textContent = message;
        wrapper.append(note);

        if (day.closed) {
          const arrangement = document.createElement("span");
          arrangement.className = "cal-day__arrangement";
          arrangement.textContent = day.closed_note || "по договоренности";

          const phoneNote = document.createElement("a");
          phoneNote.className = "cal-day__phone";
          phoneNote.href = "tel:+79208217121";
          phoneNote.textContent = day.phone_note || "запись по телефону";

          wrapper.append(arrangement, phoneNote);
        }

        return wrapper;
      }

      const slotsWrap = document.createElement("div");
      slotsWrap.className = "cal-day__slots";

      day.slots.forEach((slot) => {
        if (slot.status === "closed" || slot.status === "unavailable") {
          return;
        }

        const button = document.createElement("button");
        button.type = "button";
        button.className = `slot slot--${slot.status}`;
        button.textContent = slot.time;
        button.dataset.date = day.date;
        button.dataset.time = slot.time;

        const statusText = STATUS_TEXT[slot.status] || slot.status;
        button.title = `${slot.time} — ${statusText}`;
        button.setAttribute("aria-label", `${slot.time} — ${statusText}`);

        if (slot.status === "free") {
          button.setAttribute("aria-pressed", "false");
          button.addEventListener("click", () => selectSlot(day, slot, button));
          if (selected && selected.date === day.date && selected.time === slot.time) {
            button.classList.add("is-selected");
            button.setAttribute("aria-pressed", "true");
          }
        } else {
          button.disabled = true;
        }

        slotsWrap.append(button);
      });

      wrapper.append(slotsWrap);
      return wrapper;
    }

    function renderWeek(data) {
      title.textContent = data.week_label;
      prevButton.disabled = !data.can_prev;
      nextButton.disabled = !data.can_next;
      todayButton.disabled = data.week_start === data.min_week;

      grid.replaceChildren();
      data.days.forEach((day) => grid.append(buildDay(day)));

      if (selected) {
        const stillFree = data.days.some(
          (day) =>
            day.date === selected.date &&
            day.slots.some((slot) => slot.time === selected.time && slot.status === "free")
        );
        if (!stillFree) {
          clearSelection("Выбранное время стало недоступно. Пожалуйста, выберите другое окошко.");
        }
      }
    }

    function renderLoadError() {
      title.textContent = "Расписание недоступно";
      prevButton.disabled = true;
      nextButton.disabled = true;
      todayButton.disabled = false;
      grid.replaceChildren();

      const message = document.createElement("p");
      message.className = "calendar__loading";
      message.textContent =
        "Не удалось загрузить расписание. Проверьте соединение или позвоните мастеру.";

      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "btn btn--tiny btn--outline";
      retry.textContent = "Попробовать снова";
      retry.addEventListener("click", () => loadWeek(week ? week.week_start : ""));

      const box = document.createElement("div");
      box.className = "calendar__loading";
      box.append(message, retry);
      grid.append(box);
    }

    async function loadWeek(start) {
      if (loading) {
        return;
      }
      loading = true;
      setBusy(true);
      grid.replaceChildren();

      const loadingNote = document.createElement("p");
      loadingNote.className = "calendar__loading";
      loadingNote.textContent = "Загружаем расписание…";
      grid.append(loadingNote);

      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 15000);

      try {
        const query = start ? `?week=${encodeURIComponent(start)}` : "";
        const response = await fetch(`/api/slots${query}`, {
          headers: { Accept: "application/json" },
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.ok) {
          throw new Error(data.error || "Не удалось загрузить расписание.");
        }
        week = data;
        renderWeek(data);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error(error);
        }
        renderLoadError();
      } finally {
        window.clearTimeout(timeout);
        loading = false;
        grid.setAttribute("aria-busy", "false");
      }
    }

    prevButton.addEventListener("click", () => {
      if (week && week.can_prev) {
        loadWeek(week.prev_week);
      }
    });

    nextButton.addEventListener("click", () => {
      if (week && week.can_next) {
        loadWeek(week.next_week);
      }
    });

    todayButton.addEventListener("click", () => {
      loadWeek("");
    });

    phoneInput.addEventListener("input", () => {
      const formatted = formatPhone(phoneInput.value);
      if (phoneInput.value !== formatted) {
        phoneInput.value = formatted;
      }
      const error = $('[data-error-for="phone"]', form);
      if (error && error.textContent) {
        error.textContent = "";
        const field = error.closest(".field");
        if (field) {
          field.classList.remove("has-error");
        }
      }
    });

    phoneInput.addEventListener("blur", () => {
      if (phoneInput.value && !isPhoneValid(phoneInput.value)) {
        setFieldError("phone", "Введите телефон в формате +7 (___) ___-__-__.");
      }
    });

    nameInput.addEventListener("input", () => {
      const error = $('[data-error-for="name"]', form);
      if (error && error.textContent) {
        error.textContent = "";
        const field = error.closest(".field");
        if (field) {
          field.classList.remove("has-error");
        }
      }
    });

    consentInput.addEventListener("change", () => {
      if (consentInput.checked && formStatus.textContent) {
        formStatus.textContent = "";
      }
    });

    $$("[data-book-service]").forEach((button) => {
      button.addEventListener("click", () => {
        const service = button.getAttribute("data-book-service") || "";
        const option = Array.from(serviceInput.options).find((item) => item.value === service);
        if (option) {
          serviceInput.value = service;
        }
        section.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        window.setTimeout(() => {
          if (selected) {
            nameInput.focus({ preventScroll: true });
          } else {
            grid.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        }, reduceMotion ? 0 : 450);
      });
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (submitting) {
        return;
      }

      clearFieldErrors();
      const name = nameInput.value.trim().replace(/\s+/g, " ");
      let firstInvalid = null;

      if (name.length < 2) {
        setFieldError("name", "Укажите имя — как к вам обращаться.");
        firstInvalid = nameInput;
      }

      if (!isPhoneValid(phoneInput.value)) {
        setFieldError("phone", "Введите телефон в формате +7 (___) ___-__-__.");
        firstInvalid = firstInvalid || phoneInput;
      }

      if (!selected) {
        formStatus.textContent = "Сначала выберите свободное время в календаре.";
        firstInvalid = firstInvalid || grid;
      } else if (!consentInput.checked) {
        formStatus.textContent = "Поставьте галочку согласия на обработку персональных данных.";
        firstInvalid = firstInvalid || consentInput;
      }

      if (firstInvalid) {
        if (firstInvalid.focus) {
          firstInvalid.focus({ preventScroll: false });
        }
        return;
      }

      submitting = true;
      submitButton.disabled = true;
      submitButton.textContent = "Отправляем…";

      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 15000);

      try {
        const response = await fetch("/api/bookings", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            name,
            phone: phoneInput.value,
            service: serviceInput.value,
            date: selected.date,
            time: selected.time,
            consent: consentInput.checked,
            company: companyInput.value,
          }),
          signal: controller.signal,
        });

        const data = await response.json().catch(() => ({}));

        if (response.status === 201 && data.ok) {
          const booking = data.booking || {};
          showSuccess(booking);
          selected = null;
          dateInput.value = "";
          timeInput.value = "";
          updateSubmitState();
          loadWeek(week ? week.week_start : "");
          return;
        }

        if (response.status === 409 || data.code === "slot_taken") {
          const message =
            data.error || "Это время только что заняли. Пожалуйста, выберите другое окошко.";
          clearSelection();
          formStatus.textContent = message;
          loadWeek(week ? week.week_start : "");
          return;
        }

        if (data.fields && typeof data.fields === "object") {
          Object.keys(data.fields).forEach((fieldName) => {
            if (["name", "phone", "service"].includes(fieldName)) {
              setFieldError(fieldName, String(data.fields[fieldName]));
            }
          });
        }

        formStatus.textContent =
          data.error || "Не получилось отправить заявку. Попробуйте ещё раз или позвоните мастеру.";
      } catch (error) {
        formStatus.textContent =
          error.name === "AbortError"
            ? "Сервер долго не отвечает. Попробуйте ещё раз или позвоните мастеру."
            : "Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.";
      } finally {
        window.clearTimeout(timeout);
        submitting = false;
        submitButton.textContent = "Отправить заявку";
        updateSubmitState();
      }
    });

    function addDetail(label, value) {
      const row = document.createElement("div");
      const term = document.createElement("dt");
      const description = document.createElement("dd");
      term.textContent = label;
      description.textContent = value;
      row.append(term, description);
      return row;
    }

    function showSuccess(booking) {
      successDetails.replaceChildren(
        addDetail("Дата", booking.date_label || ""),
        addDetail("Время", booking.time || ""),
        addDetail("Услуга", booking.service || ""),
        addDetail("Статус", booking.status_label || "Ожидает подтверждения")
      );

      formWrap.hidden = true;
      successPanel.hidden = false;
      chosenSlot.classList.remove("is-set");
      chosenSlotLabel.textContent = "Пока не выбрано";
      chosenSlotHint.textContent = defaultHint;
      submitButton.textContent = "Отправить заявку";
      submitting = false;
      updateSubmitState();

      if (window.matchMedia("(max-width: 1080px)").matches) {
        successPanel.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      }
    }

    if (newBookingButton) {
      newBookingButton.addEventListener("click", () => {
        form.reset();
        phoneInput.value = "";
        serviceInput.selectedIndex = 0;
        clearFieldErrors();
        clearSelection();
        successPanel.hidden = true;
        formWrap.hidden = false;
        updateSubmitState();
        formWrap.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
        window.setTimeout(() => nameInput.focus({ preventScroll: true }), reduceMotion ? 0 : 450);
      });
    }

    updateSubmitState();
    loadWeek("");
  }

  try {
    initBooking();
  } catch (error) {
    console.error("Ошибка инициализации записи:", error);
  }

  initReveal();
})();
