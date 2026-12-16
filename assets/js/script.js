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

          // Even, well-defined dot pattern with gentle edge softening so no dots disappear
          const nx = x / Math.max(width, 1);
          const ny = y / Math.max(height, 1);
          const facetWave = Math.abs(Math.sin(nx * 5.2 + ny * 2.4));
          const edgeFade = Math.max(
            0.75,
            Math.min(
              Math.min(nx / 0.08, (1 - nx) / 0.08, 1),
              Math.min(ny / 0.1, (1 - ny) / 0.1, 1)
            )
          );
          const baseAlpha = Math.max(0.22, Math.min(0.32, (0.26 + facetWave * 0.06) * edgeFade));
          const baseRadius = 1.15 + facetWave * 0.2;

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
          dot.vx = (dot.vx + (targetX - dot.x) * 0.036) * 0.82;
          dot.vy = (dot.vy + (targetY - dot.y) * 0.036) * 0.82;
          dot.x += dot.vx;
          dot.y += dot.vy;
          dot.energy += (energy - dot.energy) * 0.044;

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
        const alpha = Math.min(0.78, dot.baseAlpha + dot.energy * 0.48);

        ctx.fillStyle = dot.energy > 0.2
          ? `rgba(126, 170, 22, ${alpha.toFixed(3)})`
          : `rgba(96, 102, 114, ${alpha.toFixed(3)})`;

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
          trackEl.style.setProperty("--roll-delay", `${digitIndex * 138}ms`);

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
  function initApproachTabs() {
    const tabs = Array.from(document.querySelectorAll(".approach-tab"));
    if (!tabs.length) {
      return;
    }

    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    function activate(target) {
      tabs.forEach((tab) => {
        const on = tab === target;
        tab.classList.toggle("is-active", on);
        tab.setAttribute("aria-selected", on ? "true" : "false");
        tab.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(tab.getAttribute("aria-controls"));
        if (panel) {
          panel.classList.toggle("is-active", on);
        }
      });
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener("pointerenter", (event) => {
        if (canHover && event.pointerType === "mouse") {
          activate(tab);
        }
      });
      tab.addEventListener("click", () => activate(tab));
      tab.addEventListener("focus", () => activate(tab));
      tab.addEventListener("keydown", (event) => {
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
        if (!step) {
          return;
        }
        event.preventDefault();
        tabs[(index + step + tabs.length) % tabs.length].focus();
      });
    });
  }

  initApproachTabs();

  function initServicesHoverAccordion() {
    const items = Array.from(document.querySelectorAll(".service-item"));
    if (!items.length) {
      return;
    }

    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let hoverTimer = 0;

    function setOpen(target) {
      items.forEach((item) => {
        const isTarget = item === target;
        item.classList.toggle("is-open", isTarget);
        const btn = item.querySelector(".service-summary");
        if (btn) {
          btn.setAttribute("aria-expanded", isTarget ? "true" : "false");
        }
      });
    }

    items.forEach((item) => {
      const trigger = item.querySelector(".service-summary");
      if (!trigger) {
        return;
      }

      // Mouse: opening follows the pointer, and the previously open item closes
      item.addEventListener("pointerenter", (event) => {
        if (!canHover || event.pointerType !== "mouse") {
          return;
        }
        window.clearTimeout(hoverTimer);
        hoverTimer = window.setTimeout(() => setOpen(item), 60);
      });

      item.addEventListener("pointerleave", () => {
        window.clearTimeout(hoverTimer);
      });

      // Touch and keyboard: tap or Enter toggles; a mouse click on a hovered item keeps it open
      trigger.addEventListener("click", (event) => {
        const fromMouse = canHover && event.detail > 0;
        const willOpen = fromMouse ? true : !item.classList.contains("is-open");
        setOpen(willOpen ? item : null);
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

  /**
   * Wrap words inside all portfolio headings and trigger a consistent masked
   * slide-up reveal on initial load (hero) or when scrolled into view.
   */
  function initHeadingReveal() {
    const headings = Array.from(
      document.querySelectorAll(
        ".hero-name, .hero-role, .works-heading, .services-heading, .why-heading, .workflow-heading, .credentials-heading, .experience-heading, .cta-banner-heading, .footer-heading, .project-title, .other-projects-heading"
      )
    );
    if (!headings.length || prefersReducedMotion) {
      return;
    }

    headings.forEach((heading) => {
      const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      const textNodes = [];
      let current = walker.nextNode();
      while (current) {
        textNodes.push(current);
        current = walker.nextNode();
      }

      let wordIndex = 0;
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
            const mask = document.createElement("span");
            mask.className = "heading-mask";

            const word = document.createElement("span");
            word.className = "heading-word";
            word.style.setProperty("--word-delay", `${Math.min(wordIndex, 10) * 56}ms`);
            word.textContent = token;

            mask.appendChild(word);
            fragment.appendChild(mask);
            wordIndex += 1;
          }
        });
        node.parentNode.replaceChild(fragment, node);
      });
    });

    const revealHeading = (el) => el.classList.add("is-visible");

    if (!("IntersectionObserver" in window)) {
      headings.forEach(revealHeading);
      return;
    }

    const vh = window.innerHeight || document.documentElement.clientHeight;
    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            return;
          }
          revealHeading(entry.target);
          obs.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );

    headings.forEach((heading) => {
      const rect = heading.getBoundingClientRect();
      if (rect.top < vh * 0.92 && rect.bottom > 0) {
        window.requestAnimationFrame(() => revealHeading(heading));
      } else {
        observer.observe(heading);
      }
    });
  }

  /**
   * Animate the footer panoramic dotted-particle mountain road, drifting sky
   * particles, parallax ridges, and an articulated dog silhouette running up
   * and down the hills.
   */
  function initFooterTrail() {
    const canvas = document.querySelector(".footer-trail-canvas");
    if (!canvas) {
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    let width = 0;
    let height = 0;
    let rafId = 0;
    let isVisible = true;
    let scroll = 0;
    let legPhase = 0;
    let lastTime = 0;
    let skyParticles = [];
    const pawDust = [];

    function createSkyParticles() {
      const count = Math.max(28, Math.floor(width / 26));
      skyParticles = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * (height * 0.72),
        r: 0.7 + (i % 3) * 0.35,
        vy: 0.08 + Math.random() * 0.14,
        vx: -0.06 - Math.random() * 0.08,
        twinkle: Math.random() * Math.PI * 2,
        isLime: i % 11 === 0
      }));
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createSkyParticles();
    }

    function concavePeak(wx, period, shift, power) {
      const raw = (((wx + shift) % period) + period) % period;
      const t = raw / period;
      const tri = 1 - Math.abs(t * 2 - 1);
      return Math.pow(tri, power);
    }

    function getBackRidgeY(wx) {
      const p1 = concavePeak(wx, 760, 140, 2.35) * (height * 0.48);
      const p2 = concavePeak(wx, 490, 310, 2.2) * (height * 0.24);
      return height * 0.68 - Math.max(p1, p2);
    }

    function getMidRidgeY(wx) {
      const p1 = concavePeak(wx, 620, 40, 2.35) * (height * 0.42);
      const p2 = concavePeak(wx, 380, 220, 2.1) * (height * 0.2);
      return height * 0.78 - Math.max(p1, p2);
    }

    function getTrailY(wx) {
      const p1 = concavePeak(wx, 540, 210, 2.2) * (height * 0.3);
      const p2 = concavePeak(wx, 330, 80, 2.0) * (height * 0.14);
      return height * 0.88 - Math.max(p1, p2);
    }

    function drawPineTree(x, baseY, scale, color) {
      const treeH = 22 * scale;
      const tiers = 6;

      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(0.85, 1.05 * scale);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Central spire trunk
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.lineTo(x, baseY - treeH);
      ctx.stroke();

      // Skeletal chevron pine branches stacked up the trunk
      for (let t = 0; t < tiers; t += 1) {
        const progress = t / tiers;
        const apexY = baseY - treeH * (0.24 + progress * 0.72);
        const span = (6.2 - progress * 4.4) * scale;
        const drop = (3.4 - progress * 1.4) * scale;

        ctx.beginPath();
        ctx.moveTo(x - span, apexY + drop);
        ctx.lineTo(x, apexY);
        ctx.lineTo(x + span, apexY + drop);
        ctx.stroke();
      }
    }

    function drawDottedRidge(getY, offset, dotStep, dotRadius, color) {
      ctx.fillStyle = color;
      const start = Math.floor(offset / dotStep) * dotStep - offset;
      for (let x = start; x <= width + dotStep; x += dotStep) {
        const y = getY(x + offset);
        ctx.beginPath();
        ctx.arc(x, y, dotRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawClimbingStag(x, y, angle, phase, scale = 1) {
      const stride = Math.sin(phase);
      const counter = Math.sin(phase + Math.PI * 0.85);
      const lift = Math.abs(Math.sin(phase)) * 2.1;
      const stretch = Math.cos(phase) * 0.045;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.translate(0, -9.5 - lift);
      ctx.rotate(angle);
      ctx.scale(1 + stretch, 1 - stretch * 0.4);

      ctx.fillStyle = "#141414";
      ctx.strokeStyle = "#141414";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Short upright deer tail
      const tailBounce = Math.sin(phase * 1.3) * 1.1;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-8.6, -0.8);
      ctx.quadraticCurveTo(-11.4, -2.5 + tailBounce * 0.4, -12, -4.6 + tailBounce);
      ctx.stroke();

      // Hind legs (slender bounding stride)
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(-6.6, 1.2);
      ctx.lineTo(-8.4 + counter * 4.5, 5.5);
      ctx.lineTo(-9.6 + counter * 6.4, 9.4);
      ctx.stroke();

      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.moveTo(-5.2, 1.3);
      ctx.lineTo(-6.6 - counter * 4, 5.5);
      ctx.lineTo(-7.2 - counter * 5.6, 9.4);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Front legs (gallop pair)
      ctx.beginPath();
      ctx.moveTo(6.2, 0.8);
      ctx.lineTo(8.2 + stride * 4.8, 5.2);
      ctx.lineTo(9.4 + stride * 6.8, 9.4);
      ctx.stroke();

      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.moveTo(4.8, 1);
      ctx.lineTo(6.2 - stride * 4.2, 5.4);
      ctx.lineTo(7 - stride * 5.8, 9.4);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Slender stag torso, raised neck & head
      ctx.beginPath();
      ctx.moveTo(-9.2, -0.5);
      ctx.bezierCurveTo(-4.5, -2.8, 2.2, -2.6, 6.2, -2);
      ctx.lineTo(9.5, -7.8);
      ctx.lineTo(10.2, -9.6);
      // Ear + slender muzzle
      ctx.lineTo(11.4, -8.3);
      ctx.lineTo(14.5, -7.4);
      ctx.quadraticCurveTo(15, -6.5, 14.1, -6);
      ctx.lineTo(11.6, -5.6);
      ctx.quadraticCurveTo(9.8, 0.8, 6.5, 2);
      ctx.bezierCurveTo(1.2, 2.6, -4.8, 2.2, -8.8, 1.6);
      ctx.closePath();
      ctx.fill();

      // Delicate branching antlers
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(10.1, -9);
      ctx.lineTo(8.9, -13.2);
      ctx.moveTo(9.4, -11.4);
      ctx.lineTo(11.2, -13.1);
      ctx.moveTo(10.7, -8.8);
      ctx.lineTo(11.8, -12.4);
      ctx.stroke();

      ctx.restore();
    }

    function render(now) {
      const dt = lastTime ? Math.min(32, now - lastTime) : 16;
      lastTime = now;

      if (!prefersReducedMotion) {
        scroll += dt * 0.044;
        legPhase += dt * 0.0104;
      }

      ctx.clearRect(0, 0, width, height);

      // Soft gradient hill backdrop underneath middle ridge
      ctx.beginPath();
      const midOffset = scroll * 0.52;
      ctx.moveTo(0, getMidRidgeY(midOffset));
      for (let x = 16; x <= width + 16; x += 16) {
        ctx.lineTo(x, getMidRidgeY(x + midOffset));
      }
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      const hillGrad = ctx.createLinearGradient(0, height * 0.3, 0, height);
      hillGrad.addColorStop(0, "rgba(215, 221, 234, 0.35)");
      hillGrad.addColorStop(1, "rgba(205, 212, 228, 0.7)");
      ctx.fillStyle = hillGrad;
      ctx.fill();

      // Drifting dotted sky particles
      for (let i = 0; i < skyParticles.length; i += 1) {
        const p = skyParticles[i];
        if (!prefersReducedMotion) {
          p.x += p.vx * (dt * 0.06);
          p.y += p.vy * (dt * 0.06);
          p.twinkle += dt * 0.002;
          if (p.x < -4) p.x = width + 4;
          if (p.y > height * 0.72) {
            p.y = -3;
            p.x = Math.random() * width;
          }
        }
        const alpha = 0.25 + Math.abs(Math.sin(p.twinkle)) * 0.45;
        ctx.fillStyle = p.isLime
          ? `rgba(148, 192, 34, ${(alpha * 0.9).toFixed(3)})`
          : `rgba(122, 130, 148, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Far & mid triangular dotted mountain contours
      const backOffset = scroll * 0.22;
      drawDottedRidge(getBackRidgeY, backOffset, 6, 0.9, "rgba(120, 128, 148, 0.28)");
      drawDottedRidge(getMidRidgeY, midOffset, 5.5, 1, "rgba(92, 100, 118, 0.42)");

      // Wireframe pine trees along back, mid, and foreground triangular ridges
      const drawRidgeTrees = (getY, offset, gap, baseScale, color) => {
        const firstIdx = Math.floor((offset - 40) / gap);
        const lastIdx = Math.ceil((offset + width + 40) / gap);
        for (let idx = firstIdx; idx <= lastIdx; idx += 1) {
          const wx = idx * gap + ((Math.abs(idx * 53) % 44));
          const sx = wx - offset;
          const sy = getY(wx);
          const scale = baseScale * (0.82 + (Math.abs(idx * 17) % 5) * 0.1);
          drawPineTree(sx, sy, scale, color);
        }
      };

      const mobileScale = width < 640 ? 0.84 : 1;

      drawRidgeTrees(getBackRidgeY, backOffset, 195, 0.56 * mobileScale, "rgba(110, 118, 138, 0.3)");
      drawRidgeTrees(getMidRidgeY, midOffset, 148, 0.8 * mobileScale, "rgba(76, 84, 102, 0.48)");

      // Foreground dotted particle road + foreground wireframe pines
      const trailStep = 5.5;
      const trailStart = Math.floor(scroll / trailStep) * trailStep - scroll;
      for (let x = trailStart; x <= width + trailStep; x += trailStep) {
        const y = getTrailY(x + scroll);
        ctx.fillStyle = "rgba(20, 20, 20, 0.54)";
        ctx.beginPath();
        ctx.arc(x, y, 1.25, 0, Math.PI * 2);
        ctx.fill();

        if (Math.round((x + scroll) / trailStep) % 3 === 0) {
          ctx.fillStyle = "rgba(92, 100, 118, 0.22)";
          ctx.beginPath();
          ctx.arc(x + 2, y + 5.5, 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      drawRidgeTrees(getTrailY, scroll, 220, 1.05 * mobileScale, "rgba(38, 42, 52, 0.68)");

      // Climbing & running stag anchored on the triangular hillside road
      const dogX = Math.min(240, Math.max(58, width * 0.2));
      const dogWorldX = dogX + scroll;
      const dogY = getTrailY(dogWorldX);
      const yLeft = getTrailY(dogWorldX - 4);
      const yRight = getTrailY(dogWorldX + 4);
      const slopeAngle = Math.atan2(yRight - yLeft, 8) * 1.35;

      // Subtle kicked-up dotted paw dust while running/climbing uphill
      if (!prefersReducedMotion && Math.random() < (slopeAngle < -0.08 ? 0.55 : 0.25)) {
        pawDust.push({
          x: dogX - 8,
          y: dogY - 1,
          vx: -0.9 - Math.random() * 0.8,
          vy: -0.35 - Math.random() * 0.5,
          life: 1,
          r: 0.9 + Math.random() * 0.7
        });
      }

      for (let i = pawDust.length - 1; i >= 0; i -= 1) {
        const d = pawDust[i];
        d.x += d.vx;
        d.y += d.vy;
        d.life -= 0.04;
        if (d.life <= 0) {
          pawDust.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(20, 20, 20, ${(d.life * 0.35).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      drawClimbingStag(dogX, dogY, slopeAngle, legPhase, mobileScale);

      if (!prefersReducedMotion && isVisible) {
        rafId = window.requestAnimationFrame(render);
      } else {
        rafId = 0;
      }
    }

    function start() {
      if (!rafId && isVisible && !prefersReducedMotion) {
        lastTime = 0;
        rafId = window.requestAnimationFrame(render);
      }
    }

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            isVisible = entry.isIntersecting;
            if (isVisible) {
              start();
            } else if (rafId) {
              window.cancelAnimationFrame(rafId);
              rafId = 0;
            }
          });
        },
        { threshold: 0.02 }
      );
      observer.observe(canvas);
    }

    window.addEventListener("resize", () => {
      resize();
      if (prefersReducedMotion || !isVisible) {
        render(performance.now());
      }
    });

    resize();
    render(performance.now());
  }

  /**
   * Staggered scroll-in reveal for the Work Experience rows.
   */
  function initExperienceReveal() {
    const list = document.querySelector(".experience-list");
    if (!list || prefersReducedMotion) {
      return;
    }

    const items = Array.from(list.querySelectorAll(".experience-item"));
    if (!items.length) {
      return;
    }

    items.forEach((item, index) => {
      item.style.setProperty("--exp-delay", `${index * 112}ms`);
    });

    list.classList.add("is-scroll-ready");

    // Rows start staggered to the right and slide into line as the list scrolls into view
    let shown = 0;
    let slideId = 0;

    function slideTarget() {
      const rect = list.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const raw = Math.min(Math.max((vh * 0.95 - rect.top) / (vh * 0.62), 0), 1);
      return 1 - Math.pow(1 - raw, 2);
    }

    function slideStep() {
      const target = slideTarget();
      shown += (target - shown) * 0.13;
      if (Math.abs(target - shown) < 0.002) {
        shown = target;
      }
      const step = Math.min(list.clientWidth * 0.2, 220);
      items.forEach((item, index) => {
        item.style.setProperty("--exp-shift", ((1 - shown) * index * step).toFixed(1) + "px");
      });
      slideId = shown === target ? 0 : requestAnimationFrame(slideStep);
    }

    function queueSlide() {
      if (!slideId) {
        slideId = requestAnimationFrame(slideStep);
      }
    }

    window.addEventListener("scroll", queueSlide, { passive: true });
    window.addEventListener("resize", queueSlide);
    queueSlide();

    const revealList = () => {
      list.classList.add("is-revealed");
    };

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              revealList();
              observer.disconnect();
            }
          });
        },
        { threshold: 0.18 }
      );
      observer.observe(list);
    } else {
      revealList();
    }
  }

  /**
   * Handle sticky header elevation, automatic mobile drawer closing on link/Escape,
   * and scroll-spy active nav states across sections.
   */
  function initHeader() {
    const header = document.querySelector(".site-header");
    const menuToggle = document.getElementById("menu-toggle");
    const navLinks = Array.from(document.querySelectorAll(".header-main .nav ul li a"));

    if (header) {
      const syncScrollState = () => {
        header.classList.toggle("is-scrolled", window.scrollY > 12);
      };
      syncScrollState();
      window.addEventListener("scroll", syncScrollState, { passive: true });
    }

    if (menuToggle) {
      navLinks.forEach((link) => {
        link.addEventListener("click", () => {
          menuToggle.checked = false;
        });
      });

      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && menuToggle.checked) {
          menuToggle.checked = false;
        }
      });

      window.addEventListener("resize", () => {
        if (window.innerWidth > 767 && menuToggle.checked) {
          menuToggle.checked = false;
        }
      });
    }

    const sectionPairs = navLinks
      .map((link) => {
        const href = link.getAttribute("href") || "";
        if (!href.startsWith("#") || href.length < 2) {
          return null;
        }
        const target = document.getElementById(href.slice(1));
        return target ? { link, target } : null;
      })
      .filter(Boolean);

    if (sectionPairs.length && "IntersectionObserver" in window) {
      const visibleMap = new Map();
      const setActive = (activeLink) => {
        navLinks.forEach((l) => {
          if (!l.classList.contains("header-cta-link")) {
            l.classList.toggle("is-active", l === activeLink);
          }
        });
      };

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            visibleMap.set(entry.target, entry.isIntersecting ? entry.intersectionRatio : 0);
          });
          let best = null;
          let bestRatio = 0;
          sectionPairs.forEach((pair) => {
            const ratio = visibleMap.get(pair.target) || 0;
            if (ratio > bestRatio) {
              bestRatio = ratio;
              best = pair.link;
            }
          });
          if (best) {
            setActive(best);
          }
        },
        { rootMargin: "-20% 0px -55% 0px", threshold: [0, 0.25, 0.5, 0.75] }
      );

      sectionPairs.forEach((pair) => observer.observe(pair.target));
    }
  }

  initHeader();
  initHeroDots();
  initHeadingReveal();
  initScrollTextReveal();
  initShowcaseOdometer();
  initServicesHoverAccordion();
  initWhyChooseMeHover();
  initExperienceReveal();

  // About section: auto-sliding project previews
  if (window.Swiper && document.querySelector(".about-gallery")) {
    new window.Swiper(".about-gallery", {
      slidesPerView: 1.25,
      spaceBetween: 12,
      loop: true,
      speed: prefersReducedMotion ? 0 : 1000,
      grabCursor: true,
      autoplay: prefersReducedMotion ? false : { delay: 3000, disableOnInteraction: false },
      keyboard: { enabled: true, onlyInViewport: true },
      breakpoints: {
        480: { slidesPerView: 2, spaceBetween: 14 },
        1200: { slidesPerView: 2, spaceBetween: 24 },
      },
    });
  }

  // Visitors who ask for less motion get a paused video with controls
  if (prefersReducedMotion) {
    // The showcase card is a link, so its video just holds the poster frame
    document.querySelectorAll(".showcase-video, .hero-video").forEach((video) => {
      video.removeAttribute("autoplay");
      video.pause();
      video.load();
    });
    document.querySelectorAll(".experience-video").forEach((video) => {
      video.removeAttribute("autoplay");
      video.pause();
      video.controls = true;
    });
  }
  initFooterTrail();
})();
