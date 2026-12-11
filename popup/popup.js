/* ==========================================================================
   산곡역 자이힐스테이트 & 하늘채 — 진입 팝업 2종 (2026-12-11 시안)
   · 오늘 하루 보지 않기 : localStorage[key] = YYYY-MM-DD → 당일 재방문 시 표시 안 함
   · × : 그 카드만 닫기 (마지막 카드를 닫으면 팝업 종료)
   · 관심문의 : 팝업을 닫고 방문예약 폼으로 부드럽게 이동 + 첫 입력칸 포커스
   ========================================================================== */
(function () {
  "use strict";

  var root = document.getElementById("xiPop");
  if (!root) return;

  var KEY = root.getAttribute("data-key") || "sgxi_popup_hide_20261211";
  var SEL_TARGET = root.getAttribute("data-target") || "#reserve";
  var SEL_FOCUS = root.getAttribute("data-focus") || "";

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function storeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* 당일 숨김 상태면 팝업 자체를 만들지 않는다 */
  if (storeGet(KEY) === todayStr()) {
    if (root.parentNode) root.parentNode.removeChild(root);
    return;
  }

  var stage = root.querySelector(".xi-pop__stage");
  var dotsBox = root.querySelector(".xi-pop__dots");
  var slots = Array.prototype.slice.call(root.querySelectorAll(".xi-slot"));
  var opened = false;
  var lastFocus = null;

  function alive() { return slots.filter(function (s) { return !s.hidden; }); }

  /* ---------- 인디케이터 ---------- */
  function buildDots() {
    if (!dotsBox) return;
    var list = alive();
    dotsBox.innerHTML = "";
    if (list.length < 2) { dotsBox.hidden = true; return; }
    dotsBox.hidden = false;
    list.forEach(function (slot, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", (i + 1) + "번째 팝업 보기");
      b.addEventListener("click", function () { scrollToSlot(slot); });
      dotsBox.appendChild(b);
    });
    syncDots();
  }

  function currentIndex() {
    var list = alive();
    if (!list.length) return 0;
    var center = stage.scrollLeft + stage.clientWidth / 2;
    var best = 0, bestD = Infinity;
    list.forEach(function (s, i) {
      var c = s.offsetLeft + s.offsetWidth / 2;
      var d = Math.abs(c - center);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  }

  function syncDots() {
    if (!dotsBox) return;
    var i = currentIndex();
    Array.prototype.forEach.call(dotsBox.children, function (b, n) {
      b.classList.toggle("on", n === i);
      b.setAttribute("aria-current", n === i ? "true" : "false");
    });
  }

  function scrollToSlot(slot) {
    if (!slot) return;
    if (window.matchMedia("(min-width:900px)").matches) return;
    var left = slot.offsetLeft - (stage.clientWidth - slot.offsetWidth) / 2;
    try { stage.scrollTo({ left: left, behavior: "smooth" }); }
    catch (e) { stage.scrollLeft = left; }
  }

  /* ---------- 열기 / 닫기 ---------- */
  function open() {
    if (opened) return;
    opened = true;
    lastFocus = document.activeElement;
    root.hidden = false;
    root.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("xi-lock");
    buildDots();
    var first = root.querySelector(".xi-x");
    if (first) first.focus({ preventScroll: true });
  }

  function closeAll() {
    if (!opened) return;
    opened = false;
    root.setAttribute("aria-hidden", "true");
    root.hidden = true;
    document.documentElement.classList.remove("xi-lock");
    if (lastFocus && typeof lastFocus.focus === "function") {
      lastFocus.focus({ preventScroll: true });
    }
  }

  function dismiss(slot) {
    slot.hidden = true;
    slot.setAttribute("aria-hidden", "true");
    var list = alive();
    if (!list.length) { closeAll(); return; }
    buildDots();
    if (window.matchMedia("(max-width:899px)").matches) scrollToSlot(list[0]);
  }

  /* ---------- 관심문의 → 방문예약 폼 ---------- */
  function goReserve() {
    var target = document.querySelector(SEL_TARGET);
    var field = SEL_FOCUS ? document.querySelector(SEL_FOCUS) : null;
    if (!target && field) target = field;
    closeAll();
    if (!target) return;

    var hd = document.querySelector(".hd") || document.querySelector("header");
    var offset = (hd ? hd.getBoundingClientRect().height : 0) + 10;
    var y = target.getBoundingClientRect().top + window.pageYOffset - offset;
    try { window.scrollTo({ top: y, behavior: "smooth" }); }
    catch (e) { window.scrollTo(0, y); }

    if (field) {
      window.setTimeout(function () {
        try {
          field.focus({ preventScroll: true });
          field.classList.add("xi-focus");
          window.setTimeout(function () { field.classList.remove("xi-focus"); }, 1800);
        } catch (e) {}
      }, 720);
    }
  }

  /* ---------- 이벤트 ---------- */
  root.addEventListener("click", function (ev) {
    var t = ev.target;
    if (t.closest("[data-xi-close-all]")) { closeAll(); return; }
    var x = t.closest("[data-xi-dismiss]");
    if (x) { dismiss(x.closest(".xi-slot")); return; }
    if (t.closest("[data-xi-hide]")) { storeSet(KEY, todayStr()); closeAll(); return; }
    if (t.closest("[data-xi-cta]")) { goReserve(); return; }
  });

  document.addEventListener("keydown", function (ev) {
    if (!opened) return;
    if (ev.key === "Escape") { closeAll(); return; }
    if (ev.key === "Tab") {
      var f = root.querySelectorAll("button:not([disabled])");
      var list = Array.prototype.filter.call(f, function (el) { return el.offsetParent !== null; });
      if (!list.length) return;
      var first = list[0], last = list[list.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    }
  });

  if (stage) {
    var raf = 0;
    stage.addEventListener("scroll", function () {
      if (raf) return;
      raf = window.requestAnimationFrame(function () { raf = 0; syncDots(); });
    }, { passive: true });
  }

  /* ---------- 시작 ---------- */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", open);
  } else {
    open();
  }
})();
