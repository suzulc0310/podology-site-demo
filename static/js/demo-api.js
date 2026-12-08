/* Демонстрационный API для статической версии на GitHub Pages.
 *
 * Flask-сервер на Pages работать не может, поэтому этот файл подменяет
 * только два запроса сайта — /api/slots и /api/bookings. Данные о занятых
 * окошках хранятся в localStorage. Имя и телефон никуда не отправляются и
 * не сохраняются: в браузере остаются только дата, время и статус.
 */
(() => {
  "use strict";

  const SLOT_TIMES = ["09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00", "18:00"];
  const MONTHS_GENITIVE = [
    "января", "февраля", "марта", "апреля", "мая", "июня",
    "июля", "августа", "сентября", "октября", "ноября", "декабря",
  ];
  const WEEKDAYS_SHORT = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  const WEEKDAYS_FULL = [
    "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье",
  ];
  const STORAGE_KEY = "podology-demo-slots-v1";
  const MAX_WEEKS_AHEAD = 8;
  const BOOKING_HORIZON_DAYS = 90;
  const LEAD_MINUTES = 60;

  const pad = (value) => String(value).padStart(2, "0");
  const dateKey = (value) => `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;

  function startOfDay(value) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }

  function addDays(value, days) {
    const result = new Date(value.getFullYear(), value.getMonth(), value.getDate());
    result.setDate(result.getDate() + days);
    return result;
  }

  function startOfWeek(value) {
    const result = startOfDay(value);
    const shift = (result.getDay() + 6) % 7;
    result.setDate(result.getDate() - shift);
    return result;
  }

  function parseISO(value) {
    if (typeof value !== "string") {
      return null;
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
      return null;
    }
    const parsed = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (
      parsed.getFullYear() !== Number(match[1]) ||
      parsed.getMonth() !== Number(match[2]) - 1 ||
      parsed.getDate() !== Number(match[3])
    ) {
      return null;
    }
    return parsed;
  }

  function slotDateTime(day, time) {
    const parts = time.split(":").map(Number);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), parts[0], parts[1]);
  }

  function formatDateLong(value) {
    const weekday = WEEKDAYS_FULL[(value.getDay() + 6) % 7];
    return `${weekday}, ${value.getDate()} ${MONTHS_GENITIVE[value.getMonth()]} ${value.getFullYear()}`;
  }

  function formatWeekLabel(start) {
    const end = addDays(start, 6);
    if (start.getMonth() === end.getMonth()) {
      return `${start.getDate()}–${end.getDate()} ${MONTHS_GENITIVE[start.getMonth()]} ${end.getFullYear()}`;
    }
    if (start.getFullYear() === end.getFullYear()) {
      return `${start.getDate()} ${MONTHS_GENITIVE[start.getMonth()]} — ${end.getDate()} ${MONTHS_GENITIVE[end.getMonth()]} ${end.getFullYear()}`;
    }
    return `${start.getDate()} ${MONTHS_GENITIVE[start.getMonth()]} ${start.getFullYear()} — ${end.getDate()} ${MONTHS_GENITIVE[end.getMonth()]} ${end.getFullYear()}`;
  }

  const now = new Date();
  const today = startOfDay(now);
  const minWeek = startOfWeek(today);
  const maxWeek = addDays(minWeek, MAX_WEEKS_AHEAD * 7);
  const horizon = addDays(today, BOOKING_HORIZON_DAYS);

  let memorySlots = null;

  function isValidRecord(record) {
    return Boolean(
      record &&
      typeof record.date === "string" &&
      parseISO(record.date) &&
      SLOT_TIMES.includes(record.time) &&
      (record.status === "pending" || record.status === "confirmed")
    );
  }

  function createSeedSlots() {
    const seeded = [];
    const plan = [
      ["12:00", "pending"],
      ["15:00", "confirmed"],
      ["10:00", "pending"],
      ["16:00", "confirmed"],
    ];
    let offset = 1;

    plan.forEach(([time, status]) => {
      let day = addDays(today, offset);
      while (day.getDay() === 0 || day.getDay() === 6) {
        offset += 1;
        day = addDays(today, offset);
      }
      if (day <= horizon) {
        seeded.push({ date: dateKey(day), time, status });
      }
      offset += 1;
    });

    return seeded;
  }

  function ensureSlots() {
    if (memorySlots !== null) {
      return;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memorySlots = parsed.filter(isValidRecord);
          return;
        }
      }
    } catch (error) {
      /* localStorage может быть недоступен в приватном режиме. */
    }
    memorySlots = createSeedSlots();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(memorySlots));
    } catch (error) {
      /* Работаем только в памяти. */
    }
  }

  function readSlots() {
    ensureSlots();
    return memorySlots.slice();
  }

  function writeSlots(slots) {
    memorySlots = slots.slice();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(memorySlots));
    } catch (error) {
      /* Работаем только в памяти. */
    }
  }

  function slotStatus(day, time, slots) {
    if (day.getDay() === 0 || day.getDay() === 6) {
      return "closed";
    }
    if (day > horizon) {
      return "unavailable";
    }
    if (slotDateTime(day, time) <= new Date(Date.now() + LEAD_MINUTES * 60 * 1000)) {
      return "past";
    }
    const occupied = slots.find((item) => item.date === dateKey(day) && item.time === time);
    return occupied ? occupied.status : "free";
  }

  function buildWeek(rawStart) {
    let requested = rawStart ? parseISO(rawStart) : today;
    if (!requested) {
      requested = today;
    }
    requested = startOfWeek(requested);
    if (requested.getTime() < minWeek.getTime()) {
      requested = minWeek;
    }
    if (requested.getTime() > maxWeek.getTime()) {
      requested = maxWeek;
    }

    const slots = readSlots();
    const days = [];
    for (let index = 0; index < 7; index += 1) {
      const day = addDays(requested, index);
      const closed = day.getDay() === 0 || day.getDay() === 6;
      days.push({
        date: dateKey(day),
        weekday: WEEKDAYS_SHORT[(day.getDay() + 6) % 7],
        weekday_full: WEEKDAYS_FULL[(day.getDay() + 6) % 7],
        day: day.getDate(),
        month: MONTHS_GENITIVE[day.getMonth()],
        is_today: dateKey(day) === dateKey(today),
        is_past: day.getTime() < today.getTime(),
        closed,
        closed_label: closed ? "Выходной" : "",
        closed_note: closed ? "по договоренности" : "",
        phone_note: closed ? "запись по телефону" : "",
        slots: SLOT_TIMES.map((time) => ({
          time,
          label: time,
          status: slotStatus(day, time, slots),
        })),
      });
    }

    return {
      ok: true,
      today: dateKey(today),
      now: now.toISOString(),
      week_start: dateKey(requested),
      week_end: dateKey(addDays(requested, 6)),
      week_label: formatWeekLabel(requested),
      prev_week: dateKey(addDays(requested, -7)),
      next_week: dateKey(addDays(requested, 7)),
      can_prev: requested.getTime() > minWeek.getTime(),
      can_next: requested.getTime() < maxWeek.getTime(),
      min_week: dateKey(minWeek),
      max_week: dateKey(maxWeek),
      days,
      hours: "09:00–19:00",
      lunch: "13:00–14:00",
    };
  }

  function jsonResponse(payload, status = 200) {
    return new Response(JSON.stringify(payload), {
      status,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  function handleBooking(payload) {
    const fields = {};
    const name = String(payload.name || "").trim().replace(/\s+/g, " ");
    const phoneDigits = String(payload.phone || "").replace(/\D/g, "");
    const service = String(payload.service || "").trim();
    const requestedDate = parseISO(payload.date);

    if (name.length < 2) {
      fields.name = "Укажите имя — как к вам обращаться.";
    }
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      fields.phone = "Введите телефон в формате +7 (___) ___-__-__.";
    }
    if (!payload.consent) {
      fields.consent = "Поставьте галочку согласия на обработку персональных данных.";
    }
    if (!requestedDate) {
      fields.date = "Выберите дату приёма.";
    }
    if (!SLOT_TIMES.includes(payload.time)) {
      fields.time = "Выберите время приёма.";
    }
    if (Object.keys(fields).length > 0) {
      return jsonResponse({ ok: false, error: "Проверьте заполнение формы.", fields }, 400);
    }

    if (requestedDate.getDay() === 0 || requestedDate.getDay() === 6) {
      return jsonResponse(
        {
          ok: false,
          error: "В субботу и воскресенье онлайн-запись недоступна. Приём в выходные — по договоренности, запись по телефону +7 (920) 821-71-21.",
        },
        400
      );
    }
    if (requestedDate.getTime() < today.getTime() || requestedDate > horizon) {
      return jsonResponse({ ok: false, error: "Эта дата недоступна для записи." }, 400);
    }
    if (slotDateTime(requestedDate, payload.time) <= new Date(Date.now() + LEAD_MINUTES * 60 * 1000)) {
      return jsonResponse({ ok: false, error: "Это время уже прошло. Выберите другое окошко." }, 400);
    }

    const slots = readSlots();
    if (slots.some((item) => item.date === payload.date && item.time === payload.time)) {
      return jsonResponse(
        {
          ok: false,
          code: "slot_taken",
          error: "Это время только что заняли. Пожалуйста, выберите другое окошко.",
        },
        409
      );
    }

    slots.push({ date: payload.date, time: payload.time, status: "pending" });
    writeSlots(slots);

    return jsonResponse(
      {
        ok: true,
        booking: {
          date_label: formatDateLong(requestedDate),
          time: payload.time,
          service: service || "Нужна консультация",
          status_label: "Ожидает подтверждения",
        },
      },
      201
    );
  }

  const nativeFetch = window.fetch.bind(window);

  window.fetch = (input, init = {}) => {
    let url;
    try {
      url = new URL(typeof input === "string" ? input : input.url, window.location.href);
    } catch (error) {
      return nativeFetch(input, init);
    }

    if (url.pathname.endsWith("/api/slots") && String(init.method || "GET").toUpperCase() === "GET") {
      const rawWeek = url.searchParams.get("week") || "";
      if (rawWeek && !parseISO(rawWeek)) {
        return Promise.resolve(jsonResponse({ ok: false, error: "Некорректная дата недели." }, 400));
      }
      return Promise.resolve(jsonResponse(buildWeek(rawWeek)));
    }

    if (url.pathname.endsWith("/api/bookings") && String(init.method || "GET").toUpperCase() === "POST") {
      let payload;
      try {
        payload = JSON.parse(init.body || "{}");
      } catch (error) {
        return Promise.resolve(jsonResponse({ ok: false, error: "Некорректный запрос." }, 400));
      }

      /* Ловушка для простых ботов: в демо просто отвечаем, что всё хорошо. */
      if (String(payload.company || "").trim()) {
        return Promise.resolve(jsonResponse({ ok: true }, 201));
      }

      return Promise.resolve(handleBooking(payload));
    }

    return nativeFetch(input, init);
  };
})();
