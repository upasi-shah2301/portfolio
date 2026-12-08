(function () {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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

  /**
   * Render interactive dotted geometric pattern behind the Hero section.
   * Dots subtly brighten and displace away from the cursor, settling cleanly when idle.
   */
  function initHeroDots() {
    const hero = document.querySelector(".hero");
    const canvas = document.querySelector(".hero-dots-canvas");
    if (!hero || !canvas) {
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    const pointer = { x: -9999, y: -9999, active: false };
    let dots = [];
    let width = 0;
    let height = 0;
    let rafId = 0;

    function buildGrid() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = hero.getBoundingClientRect();
      width = rect.width;
      height = rect.height;

      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const step = width < 640 ? 34 : 30;
      const cols = Math.ceil(width / step) + 1;
      const rows = Math.ceil(height / step) + 1;
      const offsetX = (width - (cols - 1) * step) / 2;
      const offsetY = (height - (rows - 1) * step) / 2;

      dots = [];
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const x = offsetX + c * step;
          const y = offsetY + r * step;

          // Subtle diagonal studio facet density matching reference halftone geometry
          const nx = x / Math.max(width, 1);
          const ny = y / Math.max(height, 1);
          const facetWave = Math.abs(Math.sin(nx * 5.2 + ny * 2.4));
          const edgeFade = Math.min(
            Math.min(nx / 0.1, (1 - nx) / 0.1, 1),
            Math.min(ny / 0.12, (1 - ny) / 0.12, 1)
          );
          const rightAccentBias = nx > 0.52 ? 1.25 : 0.72;
          const baseAlpha = Math.max(0.07, Math.min(0.29, (0.09 + facetWave * 0.16) * rightAccentBias * edgeFade));
          const baseRadius = 0.95 + facetWave * 0.65;

          dots.push({
            homeX: x,
            homeY: y,
            x,
            y,
            vx: 0,
            vy: 0,
            energy: 0,
            baseAlpha,
            baseRadius
          });
        }
      }
    }

    function drawFrame() {
      ctx.clearRect(0, 0, width, height);
      const influenceRadius = 115;
      const radiusSq = influenceRadius * influenceRadius;
      let isMoving = false;

      for (let i = 0; i < dots.length; i += 1) {
        const dot = dots[i];
        let targetX = dot.homeX;
        let targetY = dot.homeY;
        let energy = 0;

        if (!prefersReducedMotion && pointer.active) {
          const dx = dot.homeX - pointer.x;
          const dy = dot.homeY - pointer.y;
          const distSq = dx * dx + dy * dy;

          if (distSq < radiusSq && distSq > 0.01) {
            const dist = Math.sqrt(distSq);
            const force = (1 - dist / influenceRadius);
            const eased = force * force;
            const push = eased * 18;
            targetX += (dx / dist) * push;
            targetY += (dy / dist) * push;
            energy = eased;
          }
        }

        if (!prefersReducedMotion) {
          dot.vx = (dot.vx + (targetX - dot.x) * 0.045) * 0.82;
          dot.vy = (dot.vy + (targetY - dot.y) * 0.045) * 0.82;
          dot.x += dot.vx;
          dot.y += dot.vy;
          dot.energy += (energy - dot.energy) * 0.055;

          if (
            Math.abs(dot.vx) > 0.02 ||
            Math.abs(dot.vy) > 0.02 ||
            Math.abs(targetX - dot.x) > 0.05 ||
            Math.abs(targetY - dot.y) > 0.05 ||
            Math.abs(energy - dot.energy) > 0.01
          ) {
            isMoving = true;
          }
        } else {
          dot.x = dot.homeX;
          dot.y = dot.homeY;
          dot.energy = 0;
        }

        const radius = dot.baseRadius + dot.energy * 1.25;
        const alpha = Math.min(0.68, dot.baseAlpha + dot.energy * 0.45);

        ctx.fillStyle = dot.energy > 0.2
          ? `rgba(148, 192, 34, ${alpha.toFixed(3)})`
          : `rgba(148, 154, 166, ${alpha.toFixed(3)})`;

        ctx.beginPath();
        ctx.arc(dot.x, dot.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (isMoving || pointer.active) {
        rafId = window.requestAnimationFrame(drawFrame);
      } else {
        rafId = 0;
      }
    }

    function scheduleDraw() {
      if (!rafId) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    }

    hero.addEventListener("pointermove", (event) => {
      if (prefersReducedMotion || event.pointerType === "touch") {
        return;
      }
      const rect = hero.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.active = true;
      scheduleDraw();
    });

    hero.addEventListener("pointerleave", () => {
      pointer.active = false;
      scheduleDraw();
    });

    window.addEventListener("resize", () => {
      buildGrid();
      drawFrame();
    });

    buildGrid();
    drawFrame();
  }

  /**
   * Wrap words inside [data-scroll-reveal] containers and progressively illuminate
   * each word based on viewport scroll progress.
   */
  function initScrollTextReveal() {
    const blocks = Array.from(document.querySelectorAll("[data-scroll-reveal]"));
    if (!blocks.length) {
      return;
    }

    const items = blocks.map((block) => {
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      const textNodes = [];
      let current = walker.nextNode();
      while (current) {
        textNodes.push(current);
        current = walker.nextNode();
      }

      const words = [];
      textNodes.forEach((node) => {
        const text = node.nodeValue || "";
        if (!text.trim()) {
          return;
        }
        const fragment = document.createDocumentFragment();
        const tokens = text.split(/(\s+)/);
        tokens.forEach((token) => {
          if (!token) {
            return;
          }
          if (/^\s+$/.test(token)) {
            fragment.appendChild(document.createTextNode(token));
          } else {
            const span = document.createElement("span");
            span.className = "reveal-word";
            if (prefersReducedMotion) {
              span.classList.add("is-lit");
            }
            span.textContent = token;
            words.push(span);
            fragment.appendChild(span);
          }
        });
        node.parentNode.replaceChild(fragment, node);
      });

      return { block, words };
    });

    if (prefersReducedMotion) {
      return;
    }

    let ticking = false;

    function updateWords() {
      ticking = false;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const startY = vh * 0.9;
      const endY = vh * 0.3;
      const span = Math.max(1, startY - endY);

      items.forEach(({ block, words }) => {
        if (!words.length) {
          return;
        }
        const rect = block.getBoundingClientRect();
        const progress = Math.max(0, Math.min(1, (startY - rect.top) / span));
        const litCount = Math.round(progress * words.length);

        for (let i = 0; i < words.length; i += 1) {
          words[i].classList.toggle("is-lit", i < litCount);
        }
      });
    }

    function requestUpdate() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateWords);
      }
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate, { passive: true });
    updateWords();
  }

  /**
   * Build vertical odometer digit drums inside .showcase-stats .stat-value and
   * roll them smoothly when scrolled into view.
   */
  function initShowcaseOdometer() {
    const container = document.querySelector(".showcase-stats");
    const statValues = Array.from(document.querySelectorAll(".showcase-stats .stat-value"));
    if (!container || !statValues.length || prefersReducedMotion) {
      return;
    }

    statValues.forEach((statEl) => {
      const raw = (statEl.textContent || "").trim();
      if (!raw) {
        return;
      }

      statEl.setAttribute("aria-label", raw);
      statEl.textContent = "";

      const wrapper = document.createElement("span");
      wrapper.setAttribute("aria-hidden", "true");

      let digitIndex = 0;
      for (const ch of raw) {
        if (/\d/.test(ch)) {
          const targetDigit = parseInt(ch, 10);
          const windowEl = document.createElement("span");
          windowEl.className = "odometer-digit";

          const trackEl = document.createElement("span");
          trackEl.className = "odometer-track";

          // Build one full 0..9 spin plus landing sequence so every digit rolls smoothly
          const steps = 10 + targetDigit;
          trackEl.style.setProperty("--roll-steps", String(steps));
          trackEl.style.setProperty("--roll-delay", `${digitIndex * 110}ms`);

          for (let n = 0; n <= steps; n += 1) {
            const glyph = document.createElement("span");
            glyph.className = "odometer-glyph";
            glyph.textContent = String(n % 10);
            trackEl.appendChild(glyph);
          }

          windowEl.appendChild(trackEl);
          wrapper.appendChild(windowEl);
          digitIndex += 1;
        } else {
          const suffixEl = document.createElement("span");
          suffixEl.className = "odometer-suffix";
          suffixEl.textContent = ch;
          wrapper.appendChild(suffixEl);
        }
      }

      statEl.appendChild(wrapper);
    });

    const triggerRoll = () => {
      window.requestAnimationFrame(() => {
        statValues.forEach((el) => el.classList.add("is-rolled"));
      });
    };

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              triggerRoll();
              observer.disconnect();
            }
          });
        },
        { threshold: 0.25 }
      );
      observer.observe(container);
    } else {
      triggerRoll();
    }
  }

  /**
   * Support tap/keyboard click toggling on service rows alongside desktop CSS hover expansion.
   */
  function initServicesHoverAccordion() {
    const items = Array.from(document.querySelectorAll(".service-item"));
    if (!items.length) {
      return;
    }

    items.forEach((item) => {
      const trigger = item.querySelector(".service-summary");
      if (!trigger) {
        return;
      }

      trigger.addEventListener("click", () => {
        const willOpen = !item.classList.contains("is-open");
        items.forEach((other) => {
          other.classList.remove("is-open");
          const btn = other.querySelector(".service-summary");
          if (btn) {
            btn.setAttribute("aria-expanded", "false");
          }
        });

        if (willOpen) {
          item.classList.add("is-open");
          trigger.setAttribute("aria-expanded", "true");
        }
      });
    });
  }

  /**
   * Expand each "Why Choose me" card on desktop pointer hover so hovering one card
   * smoothly collapses the previously active card to equal width.
   */
  function initWhyChooseMeHover() {
    const cards = Array.from(document.querySelectorAll(".why-grid .why-card"));
    if (!cards.length) {
      return;
    }

    cards.forEach((card) => {
      card.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "touch") {
          return;
        }
        const targetId = card.getAttribute("for");
        if (!targetId) {
          return;
        }
        const radio = document.getElementById(targetId);
        if (radio) {
          radio.checked = true;
        }
      });
    });
  }

  initHeroDots();
  initScrollTextReveal();
  initShowcaseOdometer();
  initServicesHoverAccordion();
  initWhyChooseMeHover();
})();
