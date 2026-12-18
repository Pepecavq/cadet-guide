/* Beacon Notes (reading: long texts + full reference) and Study JROTC (trainer: flip cards, quiz per
   topic, exam mode, type-from-memory with word-by-word check, plus rank insignia and leader phases
   built from data/ranks.json). Data: data/beacon.json, data/ranks.json.
   Best scores live in localStorage (cg.beacon.best); nothing is sent anywhere. */
(function () {
  "use strict";
  const { renderers, api } = window.CG;
  const MODES = ["cards", "quiz", "exam", "type"];
  const QUIZ_LEN = 10, EXAM_LEN = 20;
  let D = null;
  const S = { mode: "cards", topic: "core", order: [], idx: 0, flipped: false, quiz: null, typeId: "honor", peek: false, last: null };

  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const topicById = (id) => D.topics.find((t) => t.id === id) || D.topics[0];
  const bests = () => api.store.get("beacon.best", {});
  function saveBest(key, pct) {
    const b = bests();
    const isNew = !(key in b) || pct > b[key];
    if (isNew) { b[key] = pct; api.store.set("beacon.best", b); }
    return isNew;
  }

  /* EN answer, plus the Spanish translation underneath when the page is in Spanish. */
  function answer(card, cls) {
    const { esc } = api;
    return '<span class="' + (cls || "bn-a") + '">' + esc(card.a) + "</span>" +
      (api.lang === "es" && card.t ? '<span class="bn-tr" lang="es">' + esc(card.t) + "</span>" : "");
  }
  function multiline(text) { return api.esc(text).replace(/\n/g, "<br>"); }

  /* ---------- markup ---------- */
  async function loadData() {
    if (D) return;
    const [b, R] = await Promise.all([api.loadJSON("data/beacon.json"), api.loadJSON("data/ranks.json")]);
    D = b;
    D.topics = D.topics.concat(rankTopics(R));
  }

  /* Extra topics from the rank chart (Beacon Notes): insignia pictures and leader phases. */
  function rankTopics(R) {
    const tt = (k, v) => ({ en: api.t(k, v), es: api.t(k, v) });
    const ins = R.officers.concat(R.enlisted).map((r) => ({
      q: { en: "Which rank is this?", es: "¿Qué rango es este?" }, art: r.art, a: r.name, t: r.look.es, g: r.art.type, p: "p.5", lk: r.look
    }));
    const boards = R.boards.map((b) => ({
      q: { en: "Which board is this?", es: "¿Qué hombrera es esta?" }, art: b.art, a: b.name + " (" + b.days + ")", t: b.look.es, g: "board", p: "p.5", lk: b.look
    }));
    const phases = R.phases.map((ph) => ({
      q: { en: "Which leader phase is: " + ph.range + "?", es: "¿Qué fase de líder es: " + ph.range + "?" }, a: ph.name, g: "phase", p: "p.5"
    }));
    return [
      { id: "insignia", icon: "military-rank", title: { en: "Rank insignia", es: "Insignias de rango" }, cards: ins },
      { id: "phases", icon: "stairs-up", title: { en: "Leader phases & boards", es: "Fases de líder y hombreras" }, cards: phases.concat(boards) }
    ];
  }
  const art = (c) => (c.art && window.CG.insignia ? '<span class="bn-art">' + window.CG.insignia(c.art) + "</span>" : "");

  function trainerState() {
    S.mode = MODES.includes(api.store.get("beacon.mode")) ? api.store.get("beacon.mode") : "cards";
    S.topic = topicById(api.store.get("beacon.topic", "core")).id;
    S.typeId = D.texts.some((x) => x.id === api.store.get("beacon.type")) ? api.store.get("beacon.type") : "honor";
    if (!S.order.length || S.orderTopic !== S.topic) resetOrder(false);
  }

  /* ---------- Study JROTC section ---------- */
  renderers.train = async function () {
    const { t, esc, icon, sectionHead } = api;
    await loadData();
    trainerState();
    const tabs = MODES.map((m) =>
      '<button type="button" role="tab" class="bn-tab" id="bn-tab-' + m + '" data-mode="' + m + '" aria-controls="bn-stage" aria-selected="' + (m === S.mode) + '"' + (m === S.mode ? "" : ' tabindex="-1"') + ">" +
      icon({ cards: "cards", quiz: "list-check", exam: "award", type: "keyboard" }[m]) + "<span>" + esc(t("beacon.mode." + m)) + "</span></button>").join("");

    return '<div class="section-inner">' + sectionHead("train", t("train.label"), t("train.lead")) +
      '<p class="tr-why">' + icon("flag") + "<span>" + esc(t("train.why")) + api.srcTag("Arrival Guide") + "</span></p>" +
      '<section class="bn-trainer" id="train-trainer" aria-labelledby="bn-trainer-h"><h3 id="bn-trainer-h" class="visually-hidden">' + esc(t("beacon.trainer")) + "</h3>" +
        '<div class="bn-tabs" role="tablist" aria-label="' + esc(t("beacon.trainer")) + '">' + tabs + "</div>" +
        '<div id="bn-stage" role="tabpanel" aria-labelledby="bn-tab-' + S.mode + '"></div>' +
        '<p class="hint">' + esc(t("beacon.saved")) + "</p>" +
      "</section>" +
      '<div class="tr-links"><a class="btn" href="#beacon">' + icon("book") + esc(t("train.read")) + "</a>" +
        '<a class="btn" href="#ranks">' + icon("military-rank") + esc(t("train.ranks")) + "</a></div>" +
    "</div>";
  };

  /* ---------- Beacon Notes section (reading) ---------- */
  renderers.beacon = async function () {
    const { t, L, esc, icon, sectionHead, srcTag, loadJSON, mixedBox } = api;
    await loadData();
    const mixed = await loadJSON("data/mixed.json");
    const es = api.lang === "es";
    const H = D.schoolHonor;
    const schoolHonor = '<aside class="card bn-school-honor" data-search data-search-title="Honor Code (Student Handbook)"><h4>' + icon("info-circle") + esc(t("beacon.twoHonor")) + "</h4>" +
      "<p>" + esc(t("beacon.twoHonorText")) + '</p><p class="bn-memo">\u201c' + esc(H.text) + '\u201d</p>' +
      (es ? '<p class="bn-tr" lang="es">' + esc(H.tr) + "</p>" : "") + srcTag(H.src) + "</aside>";
    const longTexts = D.texts.filter((x) => x.long && x.id !== "amici").map((x) =>
      '<article class="bn-long card" id="beacon-' + x.id + '" data-search data-search-title="' + esc(x.title) + '"><h3>' + esc(x.title) + "</h3>" +
      '<p class="bn-memo">' + esc(x.text) + "</p>" +
      (es && x.tr ? '<p class="bn-tr" lang="es">' + esc(x.tr) + "</p>" : "") +
      '<div class="bn-long-foot">' + srcTag("Beacon Notes " + x.p) +
      '<button type="button" class="btn btn-small" data-practice="' + x.id + '">' + icon("keyboard") + esc(t("beacon.practice")) + "</button></div></article>").join("");

    const amici = '<article class="bn-long card bn-amici" id="beacon-amici" data-search data-search-title="Alma Mater Amici"><h3>Alma Mater “Amici”</h3><div class="bn-verses">' +
      D.amici.map((s) => {
        if (s.short) return '<p class="bn-verse bn-refrain"><em>(' + esc(t("beacon.refrain")) + ")</em></p>";
        return '<div class="bn-verse' + (s.refrain ? " bn-refrain" : "") + '">' + (s.refrain ? '<p class="bn-refrain-label">' + esc(t("beacon.refrain")) + ":</p>" : "") +
          '<p class="bn-memo">' + s.en.map(esc).join("<br>") + "</p>" + (es ? '<p class="bn-tr" lang="es">' + s.es.map(esc).join("<br>") + "</p>" : "") + "</div>";
      }).join("") + "</div>" +
      '<p class="bn-meaning"><strong>' + esc(t("beacon.meaning")) + "</strong> " + esc(D.amiciMeaning.en) + "</p>" +
      (es ? '<p class="bn-tr" lang="es">' + esc(D.amiciMeaning.es) + "</p>" : "") +
      mixedBox(mixed.amici, "amici") +
      '<div class="bn-long-foot">' + srcTag("Beacon Notes p.4") +
      '<button type="button" class="btn btn-small" data-practice="amici">' + icon("keyboard") + esc(t("beacon.practice")) + "</button></div></article>";

    const reference = D.topics.filter((tp) => !tp.cards[0].art && tp.id !== "phases").map((tp) =>
      '<details class="bn-ref card" id="beacon-ref-' + tp.id + '"><summary><span>' + icon(tp.icon) + esc(L(tp.title)) + ' <small>(' + tp.cards.length + ")</small></span>" + icon("chevron-right", "ess-chev") + "</summary>" +
      '<dl class="bn-ref-list">' + tp.cards.map((c) =>
        '<div data-search data-search-title="' + esc(L(c.q).slice(0, 90)) + '"><dt>' + esc(L(c.q)) + "</dt><dd>" + answer(c) + "</dd></div>").join("") + "</dl></details>").join("");

    return '<div class="section-inner">' + sectionHead("beacon", t("beacon.label"), t("beacon.lead")) +
      '<nav class="jump" aria-label="' + esc(t("beacon.jump")) + '"><span class="jump-label">' + esc(t("beacon.jump")) + "</span>" +
        '<a href="#train">' + esc(t("beacon.toTrainer")) + '</a><a href="#beacon/texts">' + esc(t("beacon.longTexts")) + '</a><a href="#beacon/all">' + esc(t("beacon.all")) + "</a></nav>" +
      "</div>" +
      '<div class="band-alt"><div class="section-inner"><h3 id="beacon-texts" class="bn-h">' + icon("book") + esc(t("beacon.longTexts")) + "</h3>" +
        '<p class="lead-sm">' + esc(t("beacon.longLead")) + "</p>" + schoolHonor + longTexts + amici + "</div></div>" +
      '<div class="section-inner"><h3 id="beacon-all" class="bn-h">' + icon("list-details") + esc(t("beacon.all")) + "</h3>" +
        '<p class="lead-sm">' + esc(t("beacon.allLead")) + ' <a href="#ranks">' + esc(t("beacon.toRanks")) + "</a></p>" + reference +
        srcTag(D.src) + "</div>";
  };

  /* ---------- stage renderers ---------- */
  function topicChips() {
    const { L, esc } = api;
    const b = bests();
    return '<div class="bn-topics" role="group" aria-label="' + esc(api.t("beacon.topic")) + '">' + D.topics.map((tp) =>
      '<button type="button" class="bn-chip" data-topic="' + tp.id + '" aria-pressed="' + (tp.id === S.topic) + '">' +
      '<span class="bn-chip-t">' + esc(L(tp.title)) + "</span>" +
      '<span class="bn-chip-m">' + tp.cards.length + (tp.id in b ? " · " + esc(api.t("beacon.best")) + " " + b[tp.id] + "%" : "") + "</span></button>").join("") + "</div>";
  }

  function resetOrder(shuffled) {
    const n = topicById(S.topic).cards.length;
    S.order = [...Array(n).keys()];
    if (shuffled) S.order = shuffle(S.order);
    S.orderTopic = S.topic; S.idx = 0; S.flipped = false;
  }

  function cardsStage() {
    const { t, L, esc, icon } = api;
    const tp = topicById(S.topic);
    const c = tp.cards[S.order[S.idx]];
    return topicChips() +
      '<div class="bn-deck">' +
        '<p class="bn-count" aria-live="polite">' + esc(t("beacon.cardOf", { n: S.idx + 1, total: tp.cards.length })) + "</p>" +
        '<button type="button" class="bn-flip' + (S.flipped ? " is-flipped" : "") + '" id="bn-flip" aria-pressed="' + S.flipped + '">' +
          '<span class="bn-face bn-front"' + (S.flipped ? ' aria-hidden="true"' : "") + '><span class="bn-face-k">' + esc(t("beacon.question")) + "</span>" +
            (c.letter ? '<span class="bn-big">' + esc(c.letter) + "</span>" : "") + art(c) + '<span class="bn-q">' + esc(L(c.q)) + "</span>" +
            (c.lk ? '<span class="visually-hidden">' + esc(L(c.lk)) + "</span>" : "") + '<span class="bn-hint">' + icon("rotate-2") + esc(t("beacon.tapFlip")) + "</span></span>" +
          '<span class="bn-face bn-back"' + (S.flipped ? "" : ' aria-hidden="true"') + '><span class="bn-face-k">' + esc(t("beacon.answer")) + "</span>" + answer(c) +
            '<span class="bn-p">Beacon Notes ' + esc(c.p || "") + "</span></span>" +
        "</button>" +
        '<div class="bn-ctrl">' +
          '<button type="button" class="btn" data-step="-1"' + (S.idx === 0 ? " disabled" : "") + ">" + icon("chevron-left") + esc(t("common.prev")) + "</button>" +
          '<button type="button" class="btn" data-shuffle>' + icon("arrows-shuffle") + esc(t("beacon.shuffle")) + "</button>" +
          '<button type="button" class="btn btn-solid" data-step="1"' + (S.idx === tp.cards.length - 1 ? " disabled" : "") + ">" + esc(t("common.next")) + icon("chevron-right") + "</button>" +
        "</div>" +
        '<p class="bn-keys">' + esc(t("beacon.keys")) + "</p>" +
        '<button type="button" class="btn btn-small bn-go-quiz" data-goquiz>' + icon("list-check") + esc(t("beacon.quizThis")) + "</button>" +
      "</div>";
  }

  /* One question: the correct answer plus up to 3 different answers, preferring cards of the same kind. */
  function makeQuestion(tp, card) {
    const others = tp.cards.filter((c) => c.a !== card.a);
    const same = card.g ? others.filter((c) => c.g === card.g) : [];
    const pool = same.length >= 3 ? same : others;
    const picked = [];
    shuffle(pool).forEach((c) => { if (picked.length < 3 && !picked.some((p) => p.a === c.a)) picked.push(c); });
    return { topic: tp.id, card, options: shuffle([card, ...picked]), chosen: null };
  }

  function startQuiz(exam) {
    let qs;
    if (exam) {
      const all = [];
      D.topics.forEach((tp) => tp.cards.forEach((c) => all.push([tp, c])));
      qs = shuffle(all).slice(0, EXAM_LEN).map(([tp, c]) => makeQuestion(tp, c));
    } else {
      const tp = topicById(S.topic);
      qs = shuffle(tp.cards).slice(0, QUIZ_LEN).map((c) => makeQuestion(tp, c));
    }
    S.quiz = { exam, qs, i: 0, score: 0, done: false, newBest: false, key: exam ? "exam" : S.topic };
  }

  function quizStage(exam) {
    const { t, L, esc, icon } = api;
    const b = bests();
    const key = exam ? "exam" : S.topic;
    if (!S.quiz || S.quiz.exam !== exam || S.quiz.key !== key) {
      const intro = exam
        ? '<div class="bn-intro card"><h4>' + icon("award") + esc(t("beacon.mode.exam")) + "</h4><p>" + esc(t("beacon.examLead", { n: EXAM_LEN })) + "</p>"
        : topicChips() + '<div class="bn-intro card"><h4>' + esc(L(topicById(S.topic).title)) + "</h4><p>" + esc(t("beacon.quizLead", { n: Math.min(QUIZ_LEN, topicById(S.topic).cards.length) })) + "</p>";
      return intro + (key in b ? '<p class="bn-bestline">' + icon("trophy") + esc(t("beacon.best")) + ": <strong>" + b[key] + "%</strong></p>" : "") +
        '<button type="button" class="btn btn-solid" data-start>' + icon("player-play") + esc(t("beacon.start")) + "</button></div>";
    }
    const Q = S.quiz;
    if (Q.done) {
      const pct = Math.round((Q.score / Q.qs.length) * 100);
      return (exam ? "" : topicChips()) + '<div class="bn-result card" id="bn-result" tabindex="-1"><h4>' + esc(t("beacon.score")) + "</h4>" +
        '<p class="bn-score"><strong>' + Q.score + "</strong> / " + Q.qs.length + " <span>(" + pct + "%)</span></p>" +
        (Q.newBest ? '<p class="bn-newbest">' + icon("trophy") + esc(t("beacon.newBest")) + "</p>" : '<p>' + esc(t("beacon.best")) + ": " + (bests()[Q.key] || 0) + "%</p>") +
        '<div class="bn-ctrl"><button type="button" class="btn btn-solid" data-start>' + icon("refresh") + esc(t("beacon.again")) + "</button>" +
        (exam ? "" : '<button type="button" class="btn" data-gocards>' + icon("cards") + esc(t("beacon.review")) + "</button>") + "</div>" +
        (Q.score < Q.qs.length ? '<p class="bn-missed-h">' + esc(t("beacon.missed")) + '</p>' : '') + '<ol class="bn-missed">' + Q.qs.filter((q) => q.chosen !== q.card).map((q) => "<li><span>" + (q.card.lk ? esc(L(q.card.lk)) : esc(L(q.card.q))) + "</span>" + answer(q.card) + "</li>").join("") + "</ol></div>";
    }
    const q = Q.qs[Q.i];
    const answered = q.chosen !== null;
    const tpName = exam ? '<span class="bn-qtopic">' + esc(L(topicById(q.topic).title)) + "</span>" : "";
    return (exam ? "" : topicChips()) + '<div class="bn-q-card card">' +
      '<div class="bn-q-top"><span>' + esc(t("beacon.qOf", { n: Q.i + 1, total: Q.qs.length })) + "</span>" + tpName + "<span>" + esc(t("beacon.points", { n: Q.score })) + "</span></div>" +
      '<div class="progress" aria-hidden="true"><span style="width:' + (Q.i / Q.qs.length) * 100 + '%"></span></div>' +
      '<h4 class="bn-question" id="bn-question" tabindex="-1">' + (q.card.letter ? '<span class="bn-big">' + esc(q.card.letter) + "</span>" : "") + (q.card.art ? art(q.card) + '<span class="visually-hidden">' + esc(L(q.card.lk)) + "</span>" : "") + esc(L(q.card.q)) + "</h4>" +
      '<div class="bn-options" role="group" aria-labelledby="bn-question">' + q.options.map((o, k) => {
        let st = "";
        if (answered) st = o === q.card ? " is-right" : (o === q.chosen ? " is-wrong" : " is-dim");
        return '<button type="button" class="bn-opt' + st + '" data-opt="' + k + '"' + (answered ? " disabled" : "") + ">" +
          '<span class="bn-opt-k" aria-hidden="true">' + "ABCD"[k] + "</span><span>" + answer(o) + "</span>" +
          (answered && o === q.card ? icon("circle-check", "bn-mark") : answered && o === q.chosen ? icon("circle-x", "bn-mark") : "") + "</button>";
      }).join("") + "</div>" +
      '<p class="bn-feedback" aria-live="assertive">' + (answered ? esc(q.chosen === q.card ? t("beacon.correct") : t("beacon.wrong")) : "") + "</p>" +
      (answered ? '<button type="button" class="btn btn-solid" data-nextq>' + esc(Q.i === Q.qs.length - 1 ? t("beacon.finish") : t("beacon.nextQ")) + icon("chevron-right") + "</button>" : "") +
      "</div>";
  }

  function typeStage() {
    const { t, esc, icon } = api;
    const x = D.texts.find((y) => y.id === S.typeId);
    const b = bests();
    return '<div class="bn-type card">' +
      '<label class="bn-label" for="bn-type-select">' + esc(t("beacon.typeSelect")) + "</label>" +
      '<select id="bn-type-select" class="bn-select">' + D.texts.map((y) =>
        '<option value="' + y.id + '"' + (y.id === S.typeId ? " selected" : "") + ">" + esc(y.title) + ("type:" + y.id in b ? " (" + t("beacon.best") + " " + b["type:" + y.id] + "%)" : "") + "</option>").join("") + "</select>" +
      '<p class="hint">' + esc(t("beacon.typeLead")) + "</p>" +
      (api.lang === "es" && x.tr ? '<details class="bn-peek-tr"><summary>' + esc(t("beacon.showTr")) + '</summary><p class="bn-tr" lang="es">' + multiline(x.tr) + "</p></details>" : "") +
      '<label class="bn-label" for="bn-type-input">' + esc(t("beacon.typeHere", { title: x.title })) + "</label>" +
      '<textarea id="bn-type-input" class="bn-input" rows="' + (x.long || x.id === "creed" || x.id === "corpsmission" ? 9 : 4) + '" spellcheck="false" autocomplete="off" autocapitalize="off" lang="en"></textarea>' +
      '<div class="bn-ctrl"><button type="button" class="btn btn-solid" data-check>' + icon("circle-check") + esc(t("beacon.check")) + "</button>" +
        '<button type="button" class="btn" data-peek aria-pressed="' + S.peek + '">' + icon("eye") + esc(t(S.peek ? "beacon.hide" : "beacon.peek")) + "</button>" +
        '<button type="button" class="btn" data-clear>' + icon("refresh") + esc(t("beacon.clear")) + "</button></div>" +
      (S.peek ? '<p class="bn-peek bn-memo">' + multiline(x.text) + "</p>" : "") +
      '<div id="bn-type-result" aria-live="polite"></div>' + api.srcTag("Beacon Notes " + x.p) + "</div>";
  }

  /* ---------- word-by-word comparison (LCS on normalized words) ---------- */
  const normWord = (w) => w.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
  function words(text) { return text.replace(/—|–/g, " ").split(/\s+/).filter((w) => normWord(w)); }
  function diff(target, typed) {
    const a = target.map(normWord), b = typed.map(normWord);
    const n = a.length, m = b.length;
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const ops = [];
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && a[i] === b[j]) { ops.push(["ok", target[i]]); i++; j++; }
      else if (j < m && (i === n || dp[i][j + 1] >= dp[i + 1][j])) { ops.push(["extra", typed[j]]); j++; }
      else { ops.push(["miss", target[i]]); i++; }
    }
    return ops;
  }
  function checkTyping(root) {
    const { t, esc } = api;
    const x = D.texts.find((y) => y.id === S.typeId);
    const typedText = root.querySelector("#bn-type-input").value;
    const out = root.querySelector("#bn-type-result");
    if (!typedText.trim()) { out.innerHTML = '<p class="bn-feedback">' + esc(t("beacon.typeEmpty")) + "</p>"; return; }
    const target = words(x.text);
    const ops = diff(target, words(typedText));
    const ok = ops.filter((o) => o[0] === "ok").length;
    const extra = ops.filter((o) => o[0] === "extra").length;
    const pct = Math.max(0, Math.round(((ok - extra * 0.5) / target.length) * 100));
    const isNew = saveBest("type:" + x.id, pct);
    out.innerHTML = '<div class="bn-type-score"><p class="bn-score"><strong>' + ok + "</strong> / " + target.length + " " + esc(t("beacon.words")) + " <span>(" + pct + "%)</span></p>" +
      (extra ? "<p>" + esc(t("beacon.extraWords", { n: extra })) + "</p>" : "") +
      (pct === 100 ? '<p class="bn-newbest">' + api.icon("trophy") + esc(t("beacon.perfect")) + "</p>" : isNew ? '<p class="bn-newbest">' + api.icon("trophy") + esc(t("beacon.newBest")) + "</p>" : "") + "</div>" +
      '<p class="bn-legend"><span class="w-ok">' + esc(t("beacon.lgOk")) + '</span> <span class="w-miss">' + esc(t("beacon.lgMiss")) + '</span> <span class="w-extra">' + esc(t("beacon.lgExtra")) + "</span></p>" +
      '<p class="bn-diff">' + ops.map(([k, w]) => '<span class="w-' + k + '">' + (k === "miss" ? '<span class="visually-hidden">' + esc(t("beacon.srMiss")) + " </span>" : k === "extra" ? '<span class="visually-hidden">' + esc(t("beacon.srExtra")) + " </span>" : "") + esc(w) + "</span>").join(" ") + "</p>";
    // keep the select label's best score current
    const opt = root.querySelector('#bn-type-select option[value="' + x.id + '"]');
    if (opt) opt.textContent = x.title + " (" + t("beacon.best") + " " + bests()["type:" + x.id] + "%)";
  }

  /* ---------- wiring ---------- */
  function draw(root, focusSel) {
    const stage = root.querySelector("#bn-stage");
    if (!stage) return;
    stage.setAttribute("aria-labelledby", "bn-tab-" + S.mode);
    stage.innerHTML = S.mode === "cards" ? cardsStage() : S.mode === "quiz" ? quizStage(false) : S.mode === "exam" ? quizStage(true) : typeStage();
    root.querySelectorAll(".bn-tab").forEach((b) => { const on = b.dataset.mode === S.mode; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
    if (focusSel) { const f = stage.querySelector(focusSel); if (f) f.focus({ preventScroll: false }); }
  }
  function setMode(root, m, focusTab) {
    S.mode = m; api.store.set("beacon.mode", m);
    if (m === "quiz" && S.quiz && S.quiz.exam) S.quiz = null;
    draw(root);
    if (focusTab) root.querySelector("#bn-tab-" + m).focus();
  }
  function openFromHash(root) {
    const m = location.hash.match(/^#beacon\/(.+)$/);
    if (!m) return;
    const el = document.getElementById("beacon-" + m[1]) || document.getElementById(m[1]);
    if (el) { const d = el.closest("details"); if (d) d.open = true; }
  }

  renderers.beacon.after = function (root) {
    openFromHash(root);
    if (root.dataset.wired) return;
    root.dataset.wired = "1";
    window.addEventListener("hashchange", () => openFromHash(root));
    // "Practice" on a long text: open it in the typing mode of Study JROTC.
    root.addEventListener("click", (e) => {
      const el = e.target.closest("button[data-practice]");
      if (!el) return;
      S.typeId = el.dataset.practice; api.store.set("beacon.type", S.typeId); S.peek = false;
      S.mode = "type"; api.store.set("beacon.mode", "type");
      const tr = document.getElementById("train");
      draw(tr);
      location.hash = "#train";
      setTimeout(() => { const ta = tr.querySelector("#bn-type-input"); if (ta) ta.focus(); }, 50);
    });
  };

  renderers.train.after = function (root) {
    draw(root);
    if (root.dataset.wired) return;
    root.dataset.wired = "1";

    root.addEventListener("click", (e) => {
      const el = e.target.closest("button");
      if (!el || !root.contains(el)) return;
      if (el.dataset.mode) return setMode(root, el.dataset.mode);
      if (el.dataset.topic) {
        S.topic = el.dataset.topic; api.store.set("beacon.topic", S.topic); resetOrder(false);
        if (S.mode === "quiz") S.quiz = null;
        return draw(root, '[data-topic="' + S.topic + '"]');
      }
      if (el.id === "bn-flip") { S.flipped = !S.flipped; return draw(root, "#bn-flip"); }
      if (el.dataset.step) {
        const n = topicById(S.topic).cards.length;
        S.idx = Math.min(n - 1, Math.max(0, S.idx + Number(el.dataset.step))); S.flipped = false;
        return draw(root, "#bn-flip");
      }
      if ("shuffle" in el.dataset) { resetOrder(true); return draw(root, "#bn-flip"); }
      if ("goquiz" in el.dataset) { setMode(root, "quiz"); return; }
      if ("gocards" in el.dataset) { S.quiz = null; setMode(root, "cards"); return; }
      if ("start" in el.dataset) { startQuiz(S.mode === "exam"); return draw(root, "#bn-question"); }
      if (el.dataset.opt !== undefined && S.quiz) {
        const q = S.quiz.qs[S.quiz.i];
        if (q.chosen !== null) return;
        q.chosen = q.options[Number(el.dataset.opt)];
        if (q.chosen === q.card) S.quiz.score++;
        return draw(root, "[data-nextq]");
      }
      if ("nextq" in el.dataset && S.quiz) {
        if (S.quiz.i < S.quiz.qs.length - 1) { S.quiz.i++; return draw(root, "#bn-question"); }
        S.quiz.done = true;
        S.quiz.newBest = saveBest(S.quiz.key, Math.round((S.quiz.score / S.quiz.qs.length) * 100));
        return draw(root, "#bn-result");
      }
      if ("check" in el.dataset) return checkTyping(root);
      if ("peek" in el.dataset) {
        const val = root.querySelector("#bn-type-input").value;
        S.peek = !S.peek; draw(root, "[data-peek]");
        root.querySelector("#bn-type-input").value = val;
        return;
      }
      if ("clear" in el.dataset) { root.querySelector("#bn-type-input").value = ""; root.querySelector("#bn-type-result").innerHTML = ""; root.querySelector("#bn-type-input").focus(); }
    });

    root.addEventListener("change", (e) => {
      if (e.target.id !== "bn-type-select") return;
      S.typeId = e.target.value; api.store.set("beacon.type", S.typeId); S.peek = false;
      draw(root, "#bn-type-select");
    });

    root.addEventListener("keydown", (e) => {
      const tab = e.target.closest(".bn-tab");
      if (tab && (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End")) {
        e.preventDefault();
        let i = MODES.indexOf(S.mode);
        i = e.key === "Home" ? 0 : e.key === "End" ? MODES.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + MODES.length) % MODES.length;
        return setMode(root, MODES[i], true);
      }
      if (S.mode === "cards" && e.target.id === "bn-flip" && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
        e.preventDefault();
        const n = topicById(S.topic).cards.length;
        const next = S.idx + (e.key === "ArrowRight" ? 1 : -1);
        if (next >= 0 && next < n) { S.idx = next; S.flipped = false; draw(root, "#bn-flip"); }
      }
    });
  };
})();
