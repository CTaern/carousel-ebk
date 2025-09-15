(() => {
  // Main object to encapsulate all
  const self = {
    
    ID: "ebk-suggestions", 
    DATA_URL:
      "https://gist.githubusercontent.com/sevindi/8bcbde9f02c1d4abe112809c974e1f49/raw/9bf93b58df623a9b16f1db721cd0a7a539296cf0/products.json",
    STORAGE_KEY: "ins_ebebek_products", // Local storage key for cached product data
    FAV_KEY: "ins_favorite_product_ids", // Local storage key for favorite product IDs
    TITLE_TEXT: "Beğenebileceğinizi Düşündüklerimiz",

    // Data and DOM element references
    products: [],
    favorites: [],
    elements: {},
    state: {
      index: 0, 
      perView: 4, 
      cardWidth: 0, 
      stepPx: 0, 
      totalItems: 0, 
      containerMax: 1200, 
      gap: 16, 
      maxSingleCard: 420 
    },

    
    // Main initialization function
    init: async function () {
      // Check if the current page is the homepage else log console to "wrong page"
      const onHome =
        location.pathname === "/" ||
        /^\/(tr(-TR)?|en(-US)?)?\/?$/.test(location.pathname);
      if (!onHome) {
        console.log("wrong page");
        return;
      }

      // Remove any existing carousel instance to prevent duplicates carousel to check local storage works or re run, if disabled carousels start stacking
      document.getElementById(this.ID)?.remove();

      try {
        // Load favorite product IDs from local storage
        this.favorites = (this.readJSON(this.FAV_KEY) || []).map(Number);
        // Fetch and cache product data
        const productList = await this.getProducts();
        this.products = productList;
        this.state.totalItems = productList.length;

        // Build HTML and CSS, then set up event listeners
        this.buildHTML(productList);
        this.buildCSS();
        this.setEvents();

        
        this.snapToSiteContainer();
        this.layout();

        // Re-calculate layout once all product images have loaded to prevent layout shifts
        const imgs = this.elements.track.querySelectorAll(".ebk-img");
        let pending = imgs.length;
        if (pending === 0) this.layout();
        imgs.forEach((im) => {
          if (im.complete) {
            if (--pending === 0) this.layout();
          } else {
            im.addEventListener("load", () => (--pending === 0 ? this.layout() : 0), { once: true });
            im.addEventListener("error", () => (--pending === 0 ? this.layout() : 0), { once: true });
          }
        });

        // Set up an observer to re-layout the carousel when its size changes
        new ResizeObserver(() => {
          this.snapToSiteContainer();
          this.layout();
        }).observe(this.elements.root);
      } catch (e) {
        console.error("[EBK] init failed:", e);
      }
    },

    // read JSON data from local storage
    readJSON: (k) => {
      try {
        return JSON.parse(localStorage.getItem(k) || "null");
      } catch {
        return null;
      }
    },
    // Utility to write JSON data to local storage
    writeJSON: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
    // Fetches product data from URL or local storage cache
    getProducts: async function () {
      const cached = this.readJSON(this.STORAGE_KEY);
      // Return cached data if available
      if (Array.isArray(cached) && cached.length) return cached;
      // Otherwise, fetch from the network
      const res = await fetch(this.DATA_URL, { method: "GET", mode: "cors" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!Array.isArray(data)) throw new Error("JSON not an array");
      this.writeJSON(this.STORAGE_KEY, data);
      return data;
    },

    
    // Formats a number into Turkish Lira and Kuruş parts
    priceParts(n) {
      const v = Number(n);
      const l = Math.trunc(v);
      const k = Math.round((v - l) * 100);
      return { lira: l.toLocaleString("tr-TR"), kurus: k.toString().padStart(2, "0") };
    },

    
    // Constructs the carousel's HTML and injects it into the page
    buildHTML: function (list) {
      const box = document.createElement("section");
      box.id = this.ID;
      box.className = "ebk-box";

      // Generate HTML for each product card
      const productCardsHTML = list
        .map((p, i) => {
          const isFav = this.favorites.includes(Number(p.id));
          const hasDiscount = p.original_price != null && Number(p.original_price) > Number(p.price);
          const { lira, kurus } = this.priceParts(p.price);

          // HTML for the price row
          const priceRowHTML = `
            <div class="ebk-priceRow">
              <span class="ebk-price__cur ${hasDiscount ? "is-discount" : ""}">
                <span class="ebk-price__cur-major">${lira}</span><span class="ebk-price__cur-minor">,${kurus}</span>
                <span class="ebk-price__cur-tl"> TL</span>
              </span>
              ${
                hasDiscount
                  ? (() => {
                      const { lira: ol, kurus: ok } = this.priceParts(p.original_price);
                      return `<span class="ebk-price__orig">${ol},${ok} TL</span>`;
                    })()
                  : ""
              }
            </div>`;

          // HTML for the discount badge
          const discHTML = (() => {
            if (!hasDiscount) return `<div class="ebk-discount ebk-discount--spacer"></div>`;
            const ov = Number(p.original_price), pv = Number(p.price);
            const pct = Math.round(((ov - pv) / ov) * 100);
            return `<div class="ebk-discount">%${pct}</div>`;
          })();

          return `
            <div class="ebk-card ${hasDiscount ? "ebk-card--disc" : ""}" data-url="${p.url}">
              <div class="ebk-card__inner">
                <button type="button" class="ebk-heart ${isFav ? "ebk-heart--active" : ""}" data-id="${p.id}" aria-label="Favorilere ekle/çıkar">
                  <svg class="ebk-heart__icon" viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0-0-7.78z"/></svg>
                </button>
                <div class="ebk-media">
                  <img class="ebk-img" src="${p.img}" alt="${p.name || "Ürün"}">
                </div>
                <div class="ebk-name"><span class="ebk-brand">${p.brand || ""}</span>${p.brand ? " - " : " "}${p.name || ""}</div>
                ${priceRowHTML}
                ${discHTML}
                <div class="ebk-promo">Farklı Ürünlerde 3 Al 2 Öde</div>
                <button type="button" class="ebk-cta">Sepete Ekle</button>
              </div>
            </div>`;
        })
        .join("");

      // Assemble the full carousel HTML
      box.innerHTML = `
        <div class="ebk-aligner">
          <div class="ebk-box__inner">
            <div class="ebk-head"><h2 class="ebk-head__title">${this.TITLE_TEXT}</h2></div>
            <div class="ebk-viewport"><div class="ebk-track">${productCardsHTML}</div></div>
            <button class="ebk-btn ebk-btn--prev" aria-label="Önceki"><svg viewBox="0 0 24 24"><path class="chev" d="M15 18 9 12l6-6"/></svg></button>
            <button class="ebk-btn ebk-btn--next" aria-label="Sonraki"><svg viewBox="0 0 24 24"><path class="chev" d="M9 6l6 6-6 6"/></svg></button>
          </div>
        </div>`;

      // Insert the carousel after hero element
      const anchor = document.querySelector(
        ".main-slider.main-slider-desktop, .main-slider, .hero, .Hero, [data-hero], .home-slider, .swiper, .swiper-container"
      );
      if (anchor?.parentNode) anchor.insertAdjacentElement("afterend", box);
      else (document.querySelector("main")?.firstElementChild || document.body).after(box);

      // Store references to key elements for later use
      this.elements = {
        root: box,
        track: box.querySelector(".ebk-track"),
        viewport: box.querySelector(".ebk-viewport"),
        btnPrev: box.querySelector(".ebk-btn--prev"),
        btnNext: box.querySelector(".ebk-btn--next"),
      };
    },

    // Dynamically adjusts the carousel's width to match the site's main container
    snapToSiteContainer() {
      //common site container class selectors to try
      const selectors = [
        ".container", ".container-lg", ".container-xl", ".page-container",
        ".site-container", ".content-container", "main > .wrapper",
        "main > .container", ".page-content .container"
      ];
      let width = 0;
      for (const s of selectors) {
        const el = document.querySelector(s);
        if (!el) continue;
        const cs = getComputedStyle(el);
        const w = el.clientWidth || parseFloat(cs.width) || 0;
        const mw = parseFloat(cs.maxWidth) || 0;
        const val = Math.max(w, mw);
        if (val > width) width = val;
      }
      // Fallback if no container width is detected
      if (width < 600) width = this.state.containerMax;

      // Apply the detected width using a CSS variable
      this.elements.root.style.setProperty("--ebk-container", width + "px");
    },

    //CSS styles for the carousel
    buildCSS: function () {
      const css = `
        /* Main Container */
        .ebk-box {
          --ebk-container: 1200px;
          max-width: var(--ebk-container);
          margin: 24px auto;
          padding: 0;
          font-family: system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial;
        }

        .ebk-aligner {
          padding: 0;
        }

        .ebk-box__inner {
          position: relative;
          background: #FFFFFF;
          border: 1px solid #ECEEF3;
          border-radius: 24px;
          box-shadow: 0 10px 30px rgba(0,0,0,.08);
          padding: 0 16px;
          overflow: visible;
        }

        /* Header */
        .ebk-head {
          background: #FFFBEB;
          color: #B45309;
          padding: 12px 16px;
          border-top-left-radius: 24px;
          border-top-right-radius: 24px;
          border-bottom: 1px solid #ECEEF3;
          display: flex;
          align-items: center;
          justify-content: flex-start;
          text-align: left;
        }

        .ebk-head__title {
          font-weight: 800;
          line-height: 1.25;
          margin: 0;
          font-size: clamp(18px, 2.2vw, 26px);
        }

        /* Carousel Track and Viewport */
        .ebk-viewport {
          overflow: hidden;
          padding: 18px 0;
        }

        .ebk-viewport.ebk-grabbing,
        .ebk-viewport.ebk-grabbing * {
          cursor: grabbing !important;
          user-select: none !important;
        }

        .ebk-track {
          display: flex;
          gap: 16px;
          transition: transform 320ms ease;
        }

        /* Product Card */
        .ebk-card {
          flex: 0 0 auto;
          cursor: pointer;
        }

        .ebk-card__inner {
          position: relative;
          border: 1px solid #ECEEF3;
          border-radius: 16px;
          background: #fff;
          padding: 12px;
          height: 100%;
          display: grid;
          grid-template-rows: auto auto auto auto auto auto auto;
          row-gap: 6px;
          box-shadow: 0 2px 10px rgba(0, 0, 0, .04);
          transition: transform .18s, box-shadow .18s;
        }

        .ebk-card__inner:hover {
          transform: translateY(-3px);
          box-shadow: 0 8px 20px rgba(0, 0, 0, .08);
        }

        /* Media (Image) Container */
        .ebk-media {
          width: 100%;
          aspect-ratio: 1/1;
          background: #F7F8FA;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }

        .ebk-img {
          max-width: 90%;
          max-height: 90%;
          object-fit: contain;
          pointer-events: none;
          user-select: none;
        }

        /* Product Details */
        .ebk-brand {
          font-weight: 700;
          color: #1F2937;
        }

        .ebk-name {
          font-size: 14px;
          line-height: 1.35;
          color: #1F2937;
          margin: 4px 0 2px;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        /* Price */
        .ebk-priceRow {
          display: flex;
          align-items: baseline;
          gap: 10px;
          margin: 0;
          white-space: nowrap;
        }

        .ebk-price__cur {
          color: #111827;
          display: flex;
          align-items: baseline;
          gap: 2px;
        }

        .ebk-card--disc .ebk-price__cur {
          color: #15803D;
        }

        .ebk-price__cur-major {
          font-size: 22px;
          font-weight: 800;
          line-height: 1;
        }

        .ebk-price__cur-minor {
          font-size: 16px;
          font-weight: 800;
          line-height: 1.1;
        }

        .ebk-price__cur-tl {
          font-size: 14px;
          font-weight: 700;
          opacity: .9;
          margin-left: 2px;
        }

        .ebk-price__orig {
          color: #9CA3AF;
          text-decoration: line-through;
          font-size: 13px;
        }

        /* Discount and Promo */
        .ebk-discount {
          display: inline-block;
          justify-self: start;
          width: auto;
          color: #16A34A;
          background: #DCFCE7;
          font-weight: 800;
          font-size: 12px;
          border-radius: 999px;
          padding: 4px 8px;
          margin: 0;
        }

        .ebk-discount--spacer {
          visibility: hidden;
          display: inline-block;
          height: 24px;
          padding: 0;
        }

        .ebk-promo {
          align-self: flex-start;
          margin-top: 6px;
          background: #E8F9EE;
          color: #0E9F6E;
          border-radius: 999px;
          padding: 6px 12px;
          font-size: 12px;
          font-weight: 800;
        }

        /* Call-to-Action Button */
        .ebk-cta {
          align-self: stretch;
          margin-top: 6px;
          background: #FFECDC;
          color: #C2410C;
          border: 1px solid #FED7AA;
          font-weight: 800;
          border-radius: 999px;
          padding: 12px 14px;
          text-align: center;
          cursor: pointer;
        }

        .ebk-cta:hover {
          filter: brightness(.98);
        }

        /* Favorite Heart Button */
        .ebk-heart {
          position: absolute;
          top: 8px;
          right: 8px;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          background: #fff;
          border: 1px solid #E5E7EB;
          display: grid;
          place-items: center;
          cursor: pointer;
          box-shadow: 0 1px 6px rgba(0, 0, 0, .06);
          z-index: 5;
        }

        .ebk-heart__icon {
          width: 20px;
          height: 20px;
          fill: none;
          stroke: #9CA3AF;
          stroke-width: 2;
        }

        .ebk-heart--active .ebk-heart__icon {
          fill: #FF8C00;
          stroke: #FF8C00;
        }

        /* Carousel Navigation Buttons */
        .ebk-btn {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          width: 44px;
          height: 44px;
          border-radius: 50%;
          border: 1px solid #E5E7EB;
          background: #fff;
          display: grid;
          place-items: center;
          box-shadow: 0 10px 30px rgba(0,0,0,.08);
          cursor: pointer;
          z-index: 3;
          transition: transform .15s, opacity .2s, filter .2s;
        }

        .ebk-btn:hover {
          transform: translateY(-50%) scale(1.05);
        }

        .ebk-btn:disabled {
          opacity: .35;
          filter: grayscale(.35);
          cursor: default;
          transform: translateY(-50%);
        }

        .ebk-btn--prev {
          left: -14px;
        }

        .ebk-btn--next {
          right: -14px;
        }

        .ebk-btn svg {
          width: 20px;
          height: 20px;
        }

        .ebk-btn .chev {
          stroke: #FF8C00;
          stroke-width: 2.5;
          fill: none;
          stroke-linecap: round;
          stroke-linejoin: round;
        }

        /* Responsive Variants for different sized displays*/
        .ebk-dense .ebk-card__inner { padding: 10px; }
        .ebk-dense .ebk-name { font-size: 13.5px; }
        .ebk-dense .ebk-price__cur-major { font-size: 20px; }
        .ebk-dense .ebk-price__cur-minor { font-size: 14px; }
        .ebk-dense .ebk-price__cur-tl { font-size: 13px; }
        .ebk-dense .ebk-cta { padding: 10px 12px; }
        .ebk-dense .ebk-heart { width: 34px; height: 34px; }
        .ebk-dense .ebk-heart__icon { width: 19px; height: 19px; }

        .ebk-tight .ebk-btn { width: 40px; height: 40px; z-index: 20; box-shadow: 0 6px 18px rgba(0, 0, 0, .12); }
        .ebk-tight .ebk-btn--prev { left: 8px; }
        .ebk-tight .ebk-head { justify-content: center; text-align: center; }
        .ebk-tight .ebk-btn--next { right: 8px; }
        .ebk-tight .ebk-viewport { padding: 14px 0; display: flex; justify-content: center; }
        .ebk-tight .ebk-track { width: 100%; }
        .ebk-tight .ebk-card { max-width: 420px; flex: 1 0 auto; }
        .ebk-tight .ebk-card__inner { padding: 10px; }
        .ebk-tight .ebk-name { font-size: 13px; }
        .ebk-tight .ebk-price__cur-major { font-size: 20px; }
        .ebk-tight .ebk-price__cur-minor { font-size: 14px; }
        .ebk-tight .ebk-price__cur-tl { font-size: 13px; }
        .ebk-tight .ebk-heart { width: 32px; height: 32px; }
        .ebk-tight .ebk-heart__icon { width: 18px; height: 18px; }
      `;
      const style = document.createElement("style");
      style.textContent = css;
      document.head.appendChild(style);
    },

    // Sets up all event listeners for user interaction
    setEvents: function () {
      // Event listeners for carousel navigation buttons
      this.elements.btnPrev.addEventListener("click", () => this.move(-1));
      this.elements.btnNext.addEventListener("click", () => this.move(1));

      // Delegated click listener for product cards and favorite buttons
      this.elements.track.addEventListener("click", (e) => {
        const heart = e.target.closest(".ebk-heart");
        if (heart) {
          const id = Number(heart.dataset.id);
          // Toggle favorite status and update local storage
          if (this.favorites.includes(id)) {
            this.favorites = this.favorites.filter((x) => x !== id);
            heart.classList.remove("ebk-heart--active");
          } else {
            this.favorites.push(id);
            heart.classList.add("ebk-heart--active");
          }
          this.writeJSON(this.FAV_KEY, this.favorites);
          return;
        }
        // Handle clicks on the product card itself
        const card = e.target.closest(".ebk-card");
        if (card && card.dataset.url) window.open(card.dataset.url, "_blank");
      });

      // Recalculate layout on window resize to ensure responsiveness
      window.addEventListener("resize", () => {
        this.snapToSiteContainer();
        this.layout();
      });

      // Enable drag and swipe functionality
      this.enableDrag();
    },

    // Implements drag-to-scroll functionality for the carousel
    enableDrag: function () {
      const vp = this.elements.viewport;
      let startX = 0, dx = 0, dragging = false;
      const getX = (e) => (e.touches ? e.touches[0].clientX : e.clientX);

      const onDown = (e) => {
        dragging = true;
        startX = getX(e);
        dx = 0;
        vp.classList.add("ebk-grabbing");
      };

      const onMove = (e) => {
        if (!dragging) return;
        const delta = getX(e) - startX;
        this.elements.track.style.transform = `translateX(-${this.state.index * this.state.stepPx - delta}px)`;
        dx = delta;
      };

      const onUp = () => {
        if (!dragging) return;
        dragging = false;
        vp.classList.remove("ebk-grabbing");
        const threshold = Math.max(30, this.state.cardWidth * 0.25);
        if (dx > threshold) this.move(-1);
        else if (dx < -threshold) this.move(1);
        else this.layout(); // Snap back if drag wasn't significant
      };

      // Add mouse and touch event listeners
      vp.addEventListener("mousedown", onDown);
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
      vp.addEventListener("touchstart", onDown, { passive: true });
      vp.addEventListener("touchmove", onMove, { passive: true });
      vp.addEventListener("touchend", onUp);

      
    },

    // Calculates and applies the carousel layout based on viewport size
    layout: function () {
      const vw = this.elements.viewport.clientWidth;
      const gap = this.state.gap;

      // Determine the ideal number of cards to display per view
      const targetFor = (w) => {
        if (w >= 1280) return 300;
        if (w >= 1100) return 280;
        if (w >= 900) return 260;
        if (w >= 720) return 240;
        return 220;
      };
      const target = targetFor(vw);
      let perView = Math.max(1, Math.min(4, Math.floor((vw + gap) / (target + gap))));
      let cardW = Math.floor((vw - gap * (perView - 1)) / perView);

      let sidePad = 0;
      // Special handling for single-card view to center the card
      if (perView === 1) {
        cardW = Math.min(cardW, this.state.maxSingleCard);
        sidePad = Math.max(8, Math.floor((vw - cardW) / 2));
      }

      // Update state and apply new styles
      this.state.perView = perView;
      this.state.cardWidth = cardW;
      this.state.stepPx = cardW + gap;

      [...this.elements.track.children].forEach((c) => (c.style.width = cardW + "px"));

      // Adjust the current index if the layout change results in an invalid index
      this.state.index = Math.max(0, Math.min(this.state.index, this.maxIndex()));
      this.elements.track.style.transform = `translateX(-${this.state.index * this.state.stepPx}px)`;
      this.updateArrows();

      // Apply responsive class names for density and button placement
      const dense = vw < 1400;
      const tight = perView === 1 || vw < 760;
      this.elements.root.classList.toggle("ebk-dense", dense);
      this.elements.root.classList.toggle("ebk-tight", tight);

      this.elements.viewport.style.paddingLeft = sidePad + "px";
      this.elements.viewport.style.paddingRight = sidePad + "px";
    },

    // Calculates the maximum scrollable index
    maxIndex: function () {
      return Math.max(0, this.state.totalItems - this.state.perView);
    },
    // Enable/disable navigation arrows
    updateArrows: function () {
      const m = this.maxIndex();
      this.elements.btnPrev.disabled = this.state.index === 0;
      this.elements.btnNext.disabled = this.state.index >= m;
    },
    // Moves the carousel by one step in the specified direction
    move: function (dir) {
      const m = this.maxIndex();
      const next = Math.max(0, Math.min(this.state.index + dir, m));
      if (next === this.state.index) return; // Do nothing if already at the end
      this.state.index = next;
      this.elements.track.style.transform = `translateX(-${this.state.index * this.state.stepPx}px)`;
      this.updateArrows();
    }
  };

  // Start the carousel initialization process
  self.init();
})();