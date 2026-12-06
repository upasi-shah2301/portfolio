(function () {
  "use strict";

  const menuToggle = document.getElementById("menu-toggle");
  const navLinks = document.querySelectorAll('.site-header .nav a[href^="#"]');

  // Close mobile drawer when selecting a section link
  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      if (menuToggle && menuToggle.checked) {
        menuToggle.checked = false;
      }
    });
  });

  // Sync active nav link while scrolling across sections
  if ("IntersectionObserver" in window) {
    const sections = document.querySelectorAll("main section[id], footer[id]");
    const linkMap = new Map();

    navLinks.forEach((link) => {
      const href = link.getAttribute("href");
      if (href) {
        linkMap.set(href.slice(1), link);
      }
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            return;
          }
          const activeLink = linkMap.get(entry.target.id);
          if (!activeLink) {
            return;
          }
          navLinks.forEach((link) => link.classList.remove("is-active"));
          activeLink.classList.add("is-active");
        });
      },
      { rootMargin: "-40% 0px -45% 0px" }
    );

    sections.forEach((section) => {
      if (linkMap.has(section.id)) {
        observer.observe(section);
      }
    });
  }
})();
