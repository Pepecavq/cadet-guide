/* Month calendar used by Key dates and the Home countdown picker.
   Shows the school year (data/dates.json): dots on days with events, no-school days shaded.
   window.CG.calendar(host, opts) draws it into host and wires the buttons.
   opts: { events, noSchool, today: "YYYY-MM-DD", selected, minDay, onPick(iso), idPrefix } */
(function () {
  "use strict";
  const CG = window.CG;

  const pad = (n) => String(n).padStart(2, "0");
  const iso = (y, m, d) => y + "-" + pad(m) + "-" + pad(d);
  const toNum = (s) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
  const fromNum = (n) => { const x = new Date(n * 86400000); return iso(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()); };

  // Events that touch a given day (multi-day events count on every day)
  function eventsOn(events, day) {
    const n = toNum(day);
    return events.filter((e) => e.start && toNum(e.start) <= n && toNum(e.end || e.start) >= n);
  }
  function isOff(noSchool, day) {
    const n = toNum(day);
    return (noSchool || []).some((r) => toNum(r.from) <= n && toNum(r.to || r.from) >= n);
  }

  CG.calendar = function (host, opts) {
    const { t, L, esc, icon } = CG.api;
    const events = opts.events.filter((e) => e.start);
    const first = events.reduce((a, e) => (e.start < a ? e.start : a), "9999");
    const last = events.reduce((a, e) => ((e.end || e.start) > a ? (e.end || e.start) : a), "0000");
    const minYM = first.slice(0, 7), maxYM = opts.maxYM && opts.maxYM > last.slice(0, 7) ? opts.maxYM : last.slice(0, 7);
    const startDay = opts.selected || (opts.today >= first && opts.today <= last ? opts.today : first);
    let ym = startDay.slice(0, 7);
    if (ym < minYM) ym = minYM;
    if (ym > maxYM) ym = maxYM;
    let selected = opts.selected || null;
    const P = opts.idPrefix || "cal";
    const loc = CG.api.lang === "es" ? "es-MX" : "en-US";
    const fmt = (day, o) => {
      const s = new Intl.DateTimeFormat(loc, Object.assign({ timeZone: "UTC" }, o)).format(new Date(toNum(day) * 86400000));
      return s.charAt(0).toUpperCase() + s.slice(1);
    };
    const shiftYM = (k) => { let [y, m] = ym.split("-").map(Number); m += k; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } return y + "-" + pad(m); };

    function draw(focusDay) {
      const [y, m] = ym.split("-").map(Number);
      const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); // 0 = Sunday
      const wk = [];
      for (let i = 0; i < 7; i++) wk.push(fmt(fromNum(toNum("2027-01-03") + i), { weekday: "narrow" }));
      let cells = "";
      for (let i = 0; i < lead; i++) cells += '<span class="cal-cell cal-empty" aria-hidden="true"></span>';
      for (let d = 1; d <= daysIn; d++) {
        const day = iso(y, m, d), evs = eventsOn(events, day), off = isOff(opts.noSchool, day);
        const disabled = opts.minDay && day < opts.minDay;
        const cls = "cal-cell cal-day" + (evs.length ? " has-ev" : "") + (off ? " is-off" : "") + (day === opts.today ? " is-today" : "") + (day === selected ? " is-sel" : "") + (day < opts.today ? " is-past" : "");
        const label = fmt(day, { weekday: "long", month: "long", day: "numeric" }) +
          (evs.length ? ": " + evs.map((e) => L(e.title)).join(", ") : "") + (off ? " (" + t("cal.noSchool") + ")" : "") + (day === opts.today ? " (" + t("cal.today") + ")" : "");
        cells += '<button type="button" class="' + cls + '" data-day="' + day + '" aria-label="' + esc(label) + '" aria-pressed="' + (day === selected) + '"' +
          (disabled ? " disabled" : "") + (day === (focusDay || selected) ? "" : ' tabindex="-1"') + ">" +
          '<span class="cal-n">' + d + "</span>" + (evs.length ? '<span class="cal-dots" aria-hidden="true">' + evs.slice(0, 3).map(() => "<i></i>").join("") + "</span>" : "") + "</button>";
      }
      const sel = selected ? eventsOn(events, selected) : [];
      host.innerHTML =
        '<div class="cal">' +
          '<div class="cal-head">' +
            '<button type="button" class="cal-nav" data-nav="-1" aria-label="' + esc(t("cal.prev")) + '"' + (ym <= minYM ? " disabled" : "") + ">" + icon("chevron-left") + "</button>" +
            '<p class="cal-title" id="' + P + '-title" aria-live="polite">' + esc(fmt(ym + "-01", { month: "long", year: "numeric" })) + "</p>" +
            '<button type="button" class="cal-nav" data-nav="1" aria-label="' + esc(t("cal.next")) + '"' + (ym >= maxYM ? " disabled" : "") + ">" + icon("chevron-right") + "</button>" +
          "</div>" +
          '<div class="cal-week" aria-hidden="true">' + wk.map((w) => "<span>" + esc(w) + "</span>").join("") + "</div>" +
          '<div class="cal-grid" role="group" aria-labelledby="' + P + '-title">' + cells + "</div>" +
          '<p class="cal-legend"><span><i class="cal-dot"></i>' + esc(t("cal.event")) + '</span><span><i class="cal-off"></i>' + esc(t("cal.noSchool")) + '</span><span><i class="cal-tod"></i>' + esc(t("cal.today")) + "</span></p>" +
          (selected ? '<div class="cal-day-info" id="' + P + '-info">' + (opts.dayInfo ? opts.dayInfo(selected, sel, fmt) : "") + "</div>" : (opts.hint ? '<p class="cal-hint">' + esc(opts.hint) + "</p>" : "")) +
        "</div>";
      // keep one day in the tab order
      if (!host.querySelector('.cal-day:not([tabindex="-1"])')) { const f = host.querySelector(".cal-day:not([disabled])"); if (f) f.removeAttribute("tabindex"); }
      if (focusDay) { const b = host.querySelector('[data-day="' + focusDay + '"]'); if (b) b.focus(); }
    }

    host.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b || !host.contains(b) || b.disabled) return;
      if (b.dataset.nav) { ym = shiftYM(+b.dataset.nav); draw(); host.querySelector('.cal-nav[data-nav="' + b.dataset.nav + '"]').focus(); return; }
      if (b.dataset.day) {
        selected = b.dataset.day; draw(selected);
        if (opts.onPick) opts.onPick(selected);
      }
    });
    host.addEventListener("keydown", (e) => {
      const b = e.target.closest(".cal-day");
      if (!b) return;
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = fromNum(toNum(b.dataset.day) + step);
      if (opts.minDay && next < opts.minDay) return;
      if (next.slice(0, 7) !== ym) { if (next.slice(0, 7) < minYM || next.slice(0, 7) > maxYM) return; ym = next.slice(0, 7); }
      draw(next);
    });
    draw();
    return { select(day) { selected = day; ym = day.slice(0, 7); draw(); } };
  };
  CG.calendar.eventsOn = eventsOn;
})();
