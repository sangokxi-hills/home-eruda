/* ==========================================================================
   산곡역 자이힐스테이트 & 하늘채 — 카피 시안 스크립트 (2026-12-11)
   · 방문예약은 기존 자체 폼과 같은 구글폼 백엔드로 전송합니다.
   · 본문을 숨기는 처리는 이 스크립트가 살아 있을 때만 일어납니다.
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = false;
  try { reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

  /* ---------------------------------------------------------------
     방문예약 → 구글폼 (sangokxi-official.github.io / vip.eruda.kr 과 동일한 폼·필드)
     접수 즉시 Apps Script 이메일·텔레그램 알림과 5분 피크 알림 감시가 같은 응답을 읽습니다.
  ---------------------------------------------------------------- */
  var GF = {
    action: "https://docs.google.com/forms/d/e/1FAIpQLSdqUy4WBMFuWrciAhOCYx-BhXFupqbf_LggzlmqCD-ial2TWQ/formResponse",
    entry: {
      name: "entry.1323426107",
      phone: "entry.1738718895",
      when: "entry.1263458129",
      agree: "entry.78958199",
      utm: "entry.116777553"
    }
  };

  /* ── 유입경로 = 접속 도메인 + URL 파라미터 자동 기록 ──────────────
     구글폼 [선택] '유입경로(자동)'에 "도메인 | utm_source·medium=cpc·media=27758·keyword=…" 형식으로 전송합니다.
     예) https://home.eruda.kr/?utm_source=cafe_powerlink -> "home.eruda.kr | cafe_powerlink"
     파라미터 없이 들어오면 "home.eruda.kr | 직접(링크)"(또는 유입 도메인 추정값). 같은 사이트 안에서는 30일간 값이 유지됩니다. */
  var SRC = (function () {
    /* [파라미터, 표시 접두어] — utm_source는 값 그대로, 나머지는 뜻을 알 수 있게 접두어를 붙입니다. */
    var PARAM_KEYS = [["utm_source", ""], ["utm_medium", "medium="], ["utm_campaign", "campaign="],
                      ["utm_content", "content="], ["utm_term", "term="], ["n_media", "media="],
                      ["n_keyword", "keyword="], ["n_query", "query="]];
    var STORE = "sgxi_src_v2";
    function clean(v, max) {
      return String(v == null ? "" : v).trim().slice(0, max || 32).replace(/[^0-9A-Za-z\uAC00-\uD7A3._\-]/g, "");
    }
    var host = "";
    try { host = String(location.hostname || "").replace(/^www\./, "").slice(0, 40); } catch (e) {}

    var bits = [];
    try {
      var q = new URLSearchParams(location.search);
      PARAM_KEYS.forEach(function (kv) {
        var v = clean(q.get(kv[0]), 32);
        v = v ? kv[1] + v : "";
        if (v && bits.indexOf(v) < 0) bits.push(v);
      });
      /* 예전 링크 호환: utm_source가 없으면 ?c= 값을 채널로 씁니다. */
      if (!q.get("utm_source")) {
        var cv = clean(q.get("c"), 32);
        if (cv && bits.indexOf(cv) < 0) bits.unshift(cv);
      }
    } catch (e2) {}

    var stored = null;
    try { stored = JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e3) { stored = null; }
    if (stored && (!stored.t || (Date.now() - stored.t) > 30 * 864e5)) stored = null;
    if (stored && stored.host && stored.host !== host) stored = null;

    function fromRef(r) {
      if (!r) return "";
      var h = "";
      try { h = new URL(r).hostname.replace(/^www\./, ""); } catch (e) { return ""; }
      if (h === host) return "";
      if (/(^|\.)naver\.com$|naver\.me$/.test(h)) return h.indexOf("blog.") === 0 ? "네이버블로그" : "네이버";
      if (/(^|\.)google\./.test(h)) return "구글";
      if (/(^|\.)instagram\.com$|(^|\.)facebook\.com$|fb\.me$/.test(h)) return "인스타그램";
      if (/(^|\.)daangn\.com$|karrotmarket\.com$/.test(h)) return "당근";
      if (/(^|\.)kakao\.com$/.test(h)) return "카카오톡";
      if (/(^|\.)youtube\.com$|youtu\.be$/.test(h)) return "유튜브";
      if (/(^|\.)tistory\.com$/.test(h)) return "블로그";
      if (/(^|\.)daum\.net$|(^|\.)nate\.com$/.test(h)) return "다음";
      return h.slice(0, 24);
    }

    var detail = bits.length ? bits.join("·") : "";
    if (!detail) detail = (stored && stored.detail) ? stored.detail : (fromRef(document.referrer) || "직접(링크)");
    var value = (host ? host + " | " : "") + detail;
    value = value.slice(0, 90);
    try {
      if (bits.length || !stored) localStorage.setItem(STORE, JSON.stringify({ host: host, detail: detail, t: Date.now() }));
    } catch (e4) {}
    return { value: value, host: host, detail: detail };
  })();

  function formBody(p) {
    var parts = [];
    function add(k, v) { parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(v)); }
    add(GF.entry.name, p.name);
    add(GF.entry.phone, p.phone);
    add(GF.entry.when + "_year", p.year);
    add(GF.entry.when + "_month", p.month);
    add(GF.entry.when + "_day", p.day);
    add(GF.entry.when + "_hour", p.hour);
    add(GF.entry.when + "_minute", p.minute);
    add(GF.entry.agree, "동의합니다");
    if (GF.entry.utm && SRC.value) add(GF.entry.utm, SRC.value);
    add("fvv", "1");
    add("pageHistory", "0");
    return parts.join("&");
  }
  function sendReservation(p) {
    if (typeof fetch !== "function") return Promise.reject(new Error("fetch unsupported"));
    return fetch(GF.action, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: formBody(p)
    });
  }

  /* ---------------------------------------------------------------
     헤더 · 진행 표시
  ---------------------------------------------------------------- */
  var hd = document.getElementById("hd");
  function onScroll() {
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    if (hd) hd.classList.toggle("solid", y > 20);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------------------------------------------------------------
     모바일 메뉴
  ---------------------------------------------------------------- */
  var mnav = document.getElementById("mnav"),
      menuBtn = document.getElementById("menuBtn"),
      menuClose = document.getElementById("menuClose");

  function openMenu() {
    if (!mnav) return;
    mnav.hidden = false;
    requestAnimationFrame(function () { mnav.classList.add("open"); });
    if (menuBtn) menuBtn.setAttribute("aria-expanded", "true");
    document.body.classList.add("locked");
  }
  function closeMenu() {
    if (!mnav) return;
    mnav.classList.remove("open");
    if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
    document.body.classList.remove("locked");
    window.setTimeout(function () { if (!mnav.classList.contains("open")) mnav.hidden = true; }, 260);
  }
  if (menuBtn) menuBtn.addEventListener("click", openMenu);
  if (menuClose) menuClose.addEventListener("click", closeMenu);
  if (mnav) {
    mnav.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", closeMenu); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && mnav.classList.contains("open")) closeMenu(); });
  }

  /* ---------------------------------------------------------------
     스크롤 등장 (본문은 스크립트가 없으면 처음부터 보임)
  ---------------------------------------------------------------- */
  var rvs = [].slice.call(document.querySelectorAll(".rv"));
  if (rvs.length) {
    if ("IntersectionObserver" in window && !reduceMotion) {
      var vh = window.innerHeight || 700;
      var wait = rvs.filter(function (el) { return el.getBoundingClientRect().top >= vh; });
      wait.forEach(function (el) { el.classList.add("rv--wait"); });
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.remove("rv--wait"); en.target.classList.add("in"); io.unobserve(en.target); }
        });
      }, { threshold: 0.05, rootMargin: "0px 0px -4% 0px" });
      wait.forEach(function (el) { io.observe(el); });
      window.setTimeout(function () { wait.forEach(function (el) { el.classList.remove("rv--wait"); el.classList.add("in"); }); }, 4000);
    } else {
      rvs.forEach(function (el) { el.classList.add("in"); });
    }
  }

  /* ---------------------------------------------------------------
     타입 탭
  ---------------------------------------------------------------- */
  var tabs = [].slice.call(document.querySelectorAll(".utab"));
  function selectTab(tab) {
    if (!tab) return;
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.setAttribute("tabindex", on ? "0" : "-1");
      var pane = document.getElementById(t.getAttribute("aria-controls"));
      if (pane) pane.classList.toggle("on", on);
    });
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () { selectTab(tab); });
    tab.addEventListener("keydown", function (e) {
      var n = null;
      if (e.key === "ArrowRight") n = tabs[(i + 1) % tabs.length];
      else if (e.key === "ArrowLeft") n = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === "Home") n = tabs[0];
      else if (e.key === "End") n = tabs[tabs.length - 1];
      if (n) { e.preventDefault(); selectTab(n); n.focus(); }
    });
  });

  /* ---------------------------------------------------------------
     평면도 확대
  ---------------------------------------------------------------- */
  var zoom = document.getElementById("zoom"), zoomImg = document.getElementById("zoomImg"), zoomOpen = null;
  function closeZoom() {
    if (!zoom) return;
    zoom.hidden = true;
    document.body.classList.remove("locked");
    if (zoomOpen) { try { zoomOpen.focus({ preventScroll: true }); } catch (e) {} }
  }
  document.querySelectorAll(".zoombtn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (!zoom || !zoomImg) return;
      zoomOpen = btn;
      zoomImg.src = btn.getAttribute("data-plan");
      var im = btn.querySelector("img");
      zoomImg.alt = im ? im.alt : "평면도 확대";
      zoom.hidden = false;
      document.body.classList.add("locked");
    });
  });
  if (zoom) {
    zoom.querySelectorAll("[data-zoom-close]").forEach(function (el) { el.addEventListener("click", closeZoom); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !zoom.hidden) closeZoom(); });
  }

  /* ---------------------------------------------------------------
     방문예약 폼
  ---------------------------------------------------------------- */
  var f = document.getElementById("visitForm");
  if (f) {
    var nm = document.getElementById("f-name"),
        hp = document.getElementById("f-phone"),
        dy = document.getElementById("f-date"),
        tm = document.getElementById("f-time"),
        ag = document.getElementById("f-agree"),
        eAgree = document.getElementById("e-agree"),
        eForm = document.getElementById("e-form"),
        submitBtn = document.getElementById("fSubmit"),
        done = document.getElementById("done"),
        doneTitle = document.getElementById("doneTitle"),
        doneSub = document.getElementById("doneSub"),
        doneSummary = document.getElementById("doneSummary"),
        sending = false, lastFocus = null;

    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
    function digits(v) { return String(v || "").replace(/[^0-9]/g, ""); }
    function mark(el, bad) {
      if (!el) return;
      if (bad) el.setAttribute("aria-invalid", "true"); else el.removeAttribute("aria-invalid");
    }
    function validate() {
      var ok = true;
      var nameOk = nm.value.trim().length >= 2;
      mark(nm, !nameOk); if (!nameOk) ok = false;
      var d = digits(hp.value);
      var phoneOk = d.length >= 10 && d.length <= 11 && /^0/.test(d);
      mark(hp, !phoneOk); if (!phoneOk) ok = false;
      var dateOk = !!dy.value;
      mark(dy, !dateOk); if (!dateOk) ok = false;
      var timeOk = !!tm.value;
      mark(tm, !timeOk); if (!timeOk) ok = false;
      if (!ag.checked) { ok = false; eAgree.textContent = "개인정보 수집·이용에 동의해 주세요."; }
      else { eAgree.textContent = ""; }
      return ok;
    }
    [nm, hp, dy, tm].forEach(function (el) {
      if (!el) return;
      el.addEventListener("input", function () { if (el.getAttribute("aria-invalid") === "true" && el.value) mark(el, false); });
      el.addEventListener("change", function () { if (el.value) mark(el, false); });
    });
    ag.addEventListener("change", function () { if (ag.checked) eAgree.textContent = ""; });

    /* 오늘 이전 날짜는 선택하지 못하게 */
    try {
      var t = new Date();
      var iso = t.getFullYear() + "-" + ("0" + (t.getMonth() + 1)).slice(-2) + "-" + ("0" + t.getDate()).slice(-2);
      dy.min = iso;
    } catch (e) {}

    function openDone() {
      if (!done) return;
      lastFocus = document.activeElement;
      done.hidden = false;
      document.body.classList.add("locked");
      var b = done.querySelector("[data-done-close]");
      if (b) { try { b.focus({ preventScroll: true }); } catch (e) {} }
    }
    function closeDone() {
      if (!done) return;
      done.hidden = true;
      document.body.classList.remove("locked");
      if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
    }
    if (done) {
      done.querySelectorAll("[data-done-close]").forEach(function (el) { el.addEventListener("click", closeDone); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !done.hidden) closeDone(); });
    }

    f.addEventListener("submit", function (e) {
      e.preventDefault();
      eForm.textContent = "";
      if (!validate()) {
        var bad = f.querySelector('[aria-invalid="true"]');
        if (bad) { bad.scrollIntoView({ behavior: "smooth", block: "center" }); try { bad.focus({ preventScroll: true }); } catch (er) {} }
        else if (eAgree.textContent) eAgree.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      if (sending) return;

      /* 같은 기기 30초 내 중복 제출 방지 (실제 고객은 잠시 뒤 다시 접수 가능) */
      try {
        var last = Number(localStorage.getItem("sgxi_last_lead") || 0);
        if (Date.now() - last < 30000) { eForm.textContent = "방금 접수되었습니다. 잠시 후 다시 시도해 주세요."; return; }
      } catch (e2) {}

      var dp = dy.value.split("-"), tp = tm.value.split(":");
      var payload = {
        name: nm.value.trim(),
        phone: hp.value.trim(),
        year: Number(dp[0]), month: Number(dp[1]), day: Number(dp[2]),
        hour: Number(tp[0] || 0), minute: Number(tp[1] || 0)
      };

      if (doneSummary) {
        doneSummary.innerHTML = [
          ["성함", payload.name],
          ["연락처", payload.phone],
          ["방문 희망", dp[0] + "년 " + Number(dp[1]) + "월 " + Number(dp[2]) + "일 " + tm.value]
        ].map(function (r) { return "<div><dt>" + r[0] + "</dt><dd>" + esc(r[1]) + "</dd></div>"; }).join("");
      }

      sending = true;
      submitBtn.disabled = true;
      submitBtn.textContent = "접수 중…";

      sendReservation(payload).then(function () {
        try { localStorage.setItem("sgxi_last_lead", String(Date.now())); } catch (e3) {}
        if (doneTitle) doneTitle.textContent = "방문예약이 접수되었습니다";
        if (doneSub) doneSub.innerHTML = "담당자가 확인 후 순차적으로 연락드립니다.<br />급하신 경우 분양문의 <b>1800-8919</b>로 연락 주세요.";
        f.reset();
      }, function () {
        if (doneTitle) doneTitle.textContent = "접수하지 못했습니다";
        if (doneSub) doneSub.innerHTML = "네트워크 상태를 확인하신 뒤 다시 한 번 신청해 주시거나,<br />분양문의 <b>1800-8919</b>로 연락 주세요.";
      }).then(function () {
        sending = false;
        submitBtn.disabled = false;
        submitBtn.textContent = "방문예약 신청하기";
        openDone();
      });
    });
  }

  /* ---------------------------------------------------------------
     방문예약 바로가기 · 하단 바 · 현재 섹션 표시
  ---------------------------------------------------------------- */
  function goReserve(ev) {
    var target = document.getElementById("reserve");
    if (!target) return;
    if (ev) ev.preventDefault();
    if (mnav && mnav.classList.contains("open")) closeMenu();
    target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    window.setTimeout(function () {
      var n = document.getElementById("f-name");
      if (n) { try { n.focus({ preventScroll: true }); } catch (e) {} }
    }, 620);
  }
  document.querySelectorAll('a[href="#reserve"]').forEach(function (a) {
    a.addEventListener("click", goReserve);
  });

  var dock = document.getElementById("dock"), visit = document.getElementById("reserve");
  if (dock && visit && "IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (en.isIntersecting && en.intersectionRatio > 0.28) dock.classList.add("hide");
        else dock.classList.remove("hide");
      });
    }, { threshold: [0, 0.28, 0.6] }).observe(visit);
  }

  /* 데스크톱 메뉴 현재 위치 표시 */
  var navLinks = [].slice.call(document.querySelectorAll(".gnb > ul > li"));
  var sections = navLinks.map(function (li) {
    var a = li.querySelector("a");
    var id = a ? a.getAttribute("href") : "";
    return id && id.length > 1 ? document.querySelector(id) : null;
  });
  if ("IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        var idx = sections.indexOf(en.target);
        if (idx < 0) return;
        navLinks.forEach(function (li, i) { li.classList.toggle("on", i === idx); });
      });
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
    sections.forEach(function (s) { if (s) spy.observe(s); });
  }
})();
