/* Hills Studio — tiny progressive enhancement. The site works fully without JS. */
(function () {
  "use strict";
  var doc = document;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Top bar style once the user scrolls
  var topbar = doc.getElementById("topbar");
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      if (topbar) topbar.classList.toggle("is-scrolled", window.scrollY > 12);
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if (!("IntersectionObserver" in window)) return;

  // Reveal on scroll — only for elements that start below the fold (no flash)
  if (!reduce) {
    var vh = window.innerHeight;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          e.target.classList.remove("is-pending");
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    doc.querySelectorAll(".reveal").forEach(function (el) {
      if (el.getBoundingClientRect().top > vh) {
        el.classList.add("is-pending");
        io.observe(el);
      }
    });
  }

  // Active section highlight for the mobile tab bar and desktop nav
  var map = { top: "top", film: "top", products: "products", trademirror: "products", apps: "products", studio: "studio", roadmap: "studio", contact: "contact" };
  var tabs = doc.querySelectorAll(".tabbar a");
  var navLinks = doc.querySelectorAll(".topnav a");
  var spy = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var id = e.target.id;
      tabs.forEach(function (t) { t.classList.toggle("is-active", t.getAttribute("data-tab") === map[id]); });
      navLinks.forEach(function (a) { a.classList.toggle("is-active", a.getAttribute("href") === "#" + id); });
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  Object.keys(map).forEach(function (id) {
    var s = doc.getElementById(id);
    if (s) spy.observe(s);
  });

  // Swipe deck dots (mobile/tablet)
  var deck = doc.getElementById("product-cards");
  var dotsBox = doc.getElementById("product-dots");
  if (deck && dotsBox) {
    var cards = deck.querySelectorAll(".card");
    cards.forEach(function () { dotsBox.appendChild(doc.createElement("i")); });
    var dots = dotsBox.querySelectorAll("i");
    var deckIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          var i = Array.prototype.indexOf.call(cards, e.target);
          dots.forEach(function (d, j) { d.classList.toggle("is-on", j === i); });
        }
      });
    }, { root: deck, threshold: 0.6 });
    cards.forEach(function (c) { deckIO.observe(c); });
  }

  // Cursor spotlight on desktop cards (fine pointers only)
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    doc.querySelectorAll(".card").forEach(function (card) {
      card.addEventListener("pointermove", function (ev) {
        var r = card.getBoundingClientRect();
        card.style.setProperty("--mx", (ev.clientX - r.left) + "px");
        card.style.setProperty("--my", (ev.clientY - r.top) + "px");
      });
    });
  }
})();
