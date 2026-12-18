/* Key dates — only dates found in the documents (data/dates.json). The next upcoming one is highlighted
   using today's date; undated breaks show "Check the 26-27 calendar". */
(function () {
  "use strict";
  const { renderers, api } = window.CG;

  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d || 1); };
  const DAY = 86400000;

  function startOf(e) { return e.start ? parse(e.start) : parse(e.month + "-01"); }
  function endOf(e) {
    if (e.end) return parse(e.end);
    if (e.start) return parse(e.start);
    const s = parse(e.month + "-01"); return new Date(s.getFullYear(), s.getMonth() + 1, 0);
  }

  let DD = null;
  renderers.dates = async function () {
    const { t, L, esc, icon, sectionHead, srcTag, mixedBox, loadJSON, lang } = api;
    const [D, mixed] = await Promise.all([loadJSON("data/dates.json"), loadJSON("data/mixed.json")]);
    DD = D;
    const loc = lang === "es" ? "es-MX" : "en-US";
    const today = new Date(); today.setHours(0, 0, 0, 0);

    const fmt = (d, o) => new Intl.DateTimeFormat(loc, o).format(d);
    function label(e) {
      if (e.month) return t("dates.month", { m: fmt(parse(e.month + "-01"), { month: "long", year: "numeric" }) });
      const s = parse(e.start);
      if (!e.end) return fmt(s, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
      const en = parse(e.end);
      return fmt(s, { weekday: "short", month: "long", day: "numeric" }) + " – " + fmt(en, { weekday: "short", month: "long", day: "numeric", year: "numeric" });
    }
    function rel(e) {
      const s = startOf(e), en = endOf(e);
      if (today >= s && today <= en) return t("dates.now");
      const n = Math.round((s - today) / DAY);
      return n === 0 ? t("dates.today") : n === 1 ? t("dates.tomorrow") : t("dates.inDays", { n });
    }

    const events = D.events.slice().sort((a, b) => startOf(a) - startOf(b) || endOf(a) - endOf(b));
    const next = events.find((e) => endOf(e) >= today && !e.month) || events.find((e) => endOf(e) >= today);

    const nextBlock = next
      ? '<a class="next-card" href="#dates/' + next.id + '">' +
          '<span class="next-kicker">' + icon("calendar-event") + esc(t("dates.next")) + "</span>" +
          '<span class="next-title">' + esc(L(next.title)) + "</span>" +
          '<span class="next-when">' + esc(label(next)) + '</span><span class="next-rel">' + esc(rel(next)) + "</span></a>"
      : '<p class="next-card next-none">' + esc(t("dates.noNext")) + "</p>";

    const item = (e) => {
      const past = endOf(e) < today, isNext = next && e.id === next.id;
      const s = startOf(e);
      return '<li class="tl-date' + (past ? " is-past" : "") + (isNext ? " is-next" : "") + '" id="dates-' + e.id + '" data-search data-search-title="' + esc(L(e.title)) + '">' +
        '<div class="tl-cal" aria-hidden="true"><span class="tl-mon">' + esc(fmt(s, { month: "short" })) + '</span><span class="tl-day">' + (e.month ? "—" : s.getDate()) + "</span></div>" +
        '<div class="tl-content"><p class="tl-when">' + esc(label(e)) + (e.time ? " · " + esc(e.time) : "") +
          (past ? ' <span class="tl-badge tl-done">' + esc(t("dates.past")) + "</span>" : "") +
          (isNext ? ' <span class="tl-badge tl-nextb">' + esc(t("dates.next")) + " · " + esc(rel(e)) + "</span>" : "") + "</p>" +
          "<h4>" + esc(L(e.title)) + "</h4><ul>" + e.items.map((x) => "<li>" + esc(L(x)) + "</li>").join("") + "</ul>" +
          srcTag(e.src) + (e.mixed ? mixedBox(mixed[e.mixed], e.mixed + "-dates") : "") +
        "</div></li>";
    };

    // One list per month, so the long calendar is easy to scan.
    const months = [];
    events.forEach((e) => {
      const s = startOf(e), key = s.getFullYear() + "-" + (s.getMonth() + 1);
      let g = months[months.length - 1];
      if (!g || g.key !== key) { g = { key, name: fmt(s, { month: "long", year: "numeric" }), list: [] }; months.push(g); }
      g.list.push(e);
    });

    const tbd = D.tbd.map((b) =>
      '<li class="tbd-card card" id="dates-' + b.id + '" data-search data-search-title="' + esc(L(b.title)) + '">' +
        "<h4>" + esc(L(b.title)) + '</h4><p class="tbd-check">' + icon("calendar-event") + esc(t("dates.check")) + "</p>" +
        "<p>" + esc(L(b.note)) + srcTag(b.src) + "</p></li>").join("");

    return '<div class="section-inner">' + sectionHead("dates", t("dates.label"), t("dates.lead")) + nextBlock +
      '<h3 id="dates-cal-h">' + icon("calendar-event") + " " + esc(t("dates.calTitle")) + '</h3><p class="lead-sm">' + esc(t("dates.calLead")) + "</p>" +
      '<div id="dates-cal" class="dates-cal"></div>' + srcTag(D.noSchoolSrc) +
      '<h3 id="dates-timeline">' + esc(t("dates.timeline")) + "</h3>" + months.map((g) =>
        '<h4 class="tl-month" id="dates-m-' + g.key + '">' + esc(g.name) + '</h4><ol class="date-list">' + g.list.map(item).join("") + "</ol>").join("") +
    "</div>" +
    '<div class="band-alt"><div class="section-inner">' +
      (tbd ? '<h3 id="dates-tbd">' + esc(t("dates.tbd")) + '</h3><p class="lead-sm">' + esc(t("dates.tbdLead")) + "</p>" +
      '<ul class="tbd-grid">' + tbd + "</ul>" : "") +
      '<div class="card travel-rule" data-search><h4>' + icon("plane") + esc(t("dates.travelRule")) + "</h4><p>" + esc(L(D.breakRule.text)) + srcTag(D.breakRule.src) + "</p>" +
        mixedBox(mixed[D.breakRule.mixed], D.breakRule.mixed + "-dates") +
        '<a class="btn btn-small" href="#travel">' + icon("chevron-right") + esc(t("dates.goTravel")) + "</a></div>" +
    "</div></div>";
  };

  /* Calendar: tap a day to see its events, jump to them, or follow one in the Home countdown. */
  function dayInfo(day, evs, fmt) {
    const { t, L, esc, icon } = api;
    const off = (DD.noSchool || []).some((r) => r.from <= day && (r.to || r.from) >= day);
    return '<p class="cal-day-h">' + esc(fmt(day, { weekday: "long", month: "long", day: "numeric", year: "numeric" })) +
        (off ? ' <span class="tl-badge">' + esc(t("cal.noSchool")) + "</span>" : "") + "</p>" +
      (evs.length ? '<ul class="cal-evs">' + evs.map((e) =>
        '<li><a href="#dates/' + e.id + '" data-goto="' + e.id + '">' + esc(L(e.title)) + icon("chevron-right") + "</a>" +
        '<button type="button" class="btn btn-small" data-follow="' + e.id + '">' + icon("hourglass") + esc(t("dates.follow")) + "</button></li>").join("") + "</ul>"
        : '<p class="cal-none">' + esc(t("dates.calNone")) + "</p>") +
      '<button type="button" class="btn btn-small" data-follow-day="' + day + '">' + icon("hourglass") + esc(t("dates.followDay")) + "</button>" +
      '<p class="cal-done" aria-live="polite"></p>';
  }
  renderers.dates.after = function (root) {
    const host = root.querySelector("#dates-cal");
    if (!host || !window.CG.calendar || !DD) return;
    const n = new Date(), today = n.getFullYear() + "-" + String(n.getMonth() + 1).padStart(2, "0") + "-" + String(n.getDate()).padStart(2, "0");
    window.CG.calendar(host, { events: DD.events, noSchool: DD.noSchool, today, idPrefix: "dates-cal", dayInfo, hint: api.t("dates.calHint") });
    host.addEventListener("click", (e) => {
      const b = e.target.closest("[data-follow],[data-follow-day],[data-goto]");
      if (!b) return;
      if (b.dataset.goto) {
        e.preventDefault();
        const li = document.getElementById("dates-" + b.dataset.goto);
        if (li) { history.replaceState(null, "", "#dates/" + b.dataset.goto); li.scrollIntoView({ block: "center" }); li.classList.add("is-flash"); setTimeout(() => li.classList.remove("is-flash"), 1600); }
        return;
      }
      const msg = host.querySelector(".cal-done");
      if (b.dataset.follow) {
        const ev = DD.events.find((x) => x.id === b.dataset.follow);
        api.store.set("home.count", { type: "ev", id: b.dataset.follow });
        if (msg) msg.textContent = api.t("home.count.set", { x: api.L(ev.title) });
      } else {
        api.store.set("home.count", { type: "custom", date: b.dataset.followDay, name: "" });
        if (msg) msg.textContent = api.t("home.count.set", { x: api.t("home.count.myDay") });
      }
    });
  };
})();
