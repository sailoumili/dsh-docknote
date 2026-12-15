window.__ModuleLoader__.load({
  id: "dsh-docknote",
  factory: function (require) {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    var react = require("react");

    const name = "dsh-docknote";
    const inject = ["slots", "sessions"];
    const SLOT = "sidebar.footer.action";
    const CELL = "dsh-docknote/left";
    const CSS_ID = "dsh-docknote";
    const POLL_MS = 2000;
    const FAST_POLL_MS = 150;
    const FAST_WINDOW_MS = 10000;

    /* UI copy follows the page language: <html lang>, then navigator.language. */
    var COPY = {
      zh: {
        loading: "随手记加载中…",
        loadFailed: "随手记加载失败：",
        badResult: "业务模块须返回对象。",
        badBody: "业务模块缺少 Body 组件。",
        unavailable: "暂时无法读取业务模块，请刷新页面后重试。",
      },
      en: {
        loading: "Loading DockNote…",
        loadFailed: "DockNote failed to load: ",
        badResult: "The business module must return an object.",
        badBody: "The business module does not provide a Body component.",
        unavailable: "The business module is temporarily unavailable. Refresh the page and try again.",
      },
    };
    function currentLanguage() {
      var declared = "";
      var navigatorLanguage = "";
      try {
        if (typeof document !== "undefined" && document.documentElement) declared = String(document.documentElement.lang || "");
        if (typeof navigator !== "undefined") navigatorLanguage = String(navigator.language || "");
      } catch (e) { }
      var preferred = declared.trim() || navigatorLanguage.trim();
      return /^en(?:[-_]|$)/i.test(preferred) ? "en" : "zh";
    }
    function text(key) {
      return COPY[currentLanguage()][key];
    }
    function bootErrorText(code) {
      if (code === "business-not-object") return text("badResult");
      if (code === "business-missing-body") return text("badBody");
      if (code === "load-failed") return text("unavailable");
      return String(code || text("unavailable"));
    }

    function ensureStyleTag() {
      if (typeof document === "undefined") return null;
      let tag = document.querySelector("style[data-plugin-css=" + JSON.stringify(CSS_ID) + "]");
      if (!tag) {
        tag = document.createElement("style");
        tag.dataset.plugin = name;
        tag.dataset.pluginCss = CSS_ID;
        document.head.appendChild(tag);
      }
      return tag;
    }
    function removeStyle() {
      if (typeof document === "undefined") return;
      const tag = document.querySelector("style[data-plugin-css=" + JSON.stringify(CSS_ID) + "]");
      if (tag) tag.remove();
    }

    /* Broadcast hot business updates so the shell components re-render. */
    const bus = { cur: null, gen: 0, subs: new Set(), error: "" };
    function notifyBus() {
      bus.gen++;
      for (const fn of bus.subs) { try { fn(); } catch (e) { } }
    }

    function loadError(code) {
      const err = new Error(code);
      err.code = code;
      return err;
    }

    function compileBus(code, ENV) {
      const factory = new Function("ENV", '"use strict";' + String(code));
      const b = factory(ENV);
      if (!b || typeof b !== "object") throw loadError("business-not-object");
      if (typeof b.Body !== "function") throw loadError("business-missing-body");
      if (typeof b.version !== "string") b.version = "?";
      return b;
    }

    /* The shell fills the slot until the business fragment supplies Body. */
    function Shell(props) {
      const forcePair = react.useReducer((x) => x + 1, 0);
      const force = forcePair[1];
      react.useEffect(() => {
        const fn = () => force();
        bus.subs.add(fn);
        fn();
        return () => { bus.subs.delete(fn); };
      }, []);
      const B = bus.cur && bus.cur.Body;
      if (typeof B !== "function") {
        /* Keep the placeholder small so the sidebar keeps its layout. */
        if (!(props && props.wide)) return null;
        return react.createElement("div", { className: "qn-boot" },
          bus.error ? (text("loadFailed") + bootErrorText(bus.error)) : text("loading"));
      }
      return react.createElement(B, Object.assign({}, props, { key: bus.gen }));
    }

    function apply(ctx) {
      let alive = true;
      let pollTimer = null;
      let hotTimer = null;
      let hotStart = 0;
      let servicesReady = false;
      const disposers = [];

      let sessionsRef = null;
      try { sessionsRef = ctx.get("sessions") || null; } catch (e) { sessionsRef = null; }
      /* The business fragment requires React from this environment. */
      const envCtx = {
        react: react,
        require: require,
        ctx: ctx,
        getSessions: () => { try { return ctx.get("sessions") || sessionsRef; } catch (e) { return sessionsRef; } },
      };

      function applyStatic(next) {
        const tag = ensureStyleTag();
        if (tag) tag.textContent = typeof next.css === "string" ? next.css : "";
      }

      function reportLoadError(code) {
        if (!alive) return;
        const stable = typeof code === "string" && /^[a-z][a-z0-9-]{0,39}$/.test(code) ? code : "load-failed";
        if (bus.error !== stable) { bus.error = stable; notifyBus(); }
      }

      function loadFailureCode(err) {
        const code = err && err.code;
        if (code === "business-not-object" || code === "business-missing-body") return code;
        return "load-failed";
      }

      function swap(next) {
        if (!alive) return false;
        const old = bus.cur;
        bus.cur = next;
        bus.error = "";
        try { if (old && typeof old.teardown === "function") old.teardown(); } catch (e) { }
        applyStatic(next);
        notifyBus();
        try { fetch("/dsh-qn/ping-client?v=" + encodeURIComponent(next.version), { cache: "no-store" }).catch(() => {}); } catch (e) { }
        return true;
      }

      async function tick() {
        if (!alive) return false;
        try {
          if (!bus.cur) {
            const first = await fetch("/dsh-qn/pull", { cache: "no-store" }).then((r) => r.json());
            if (!alive) return false;
            if (!first || first.ok !== true || typeof first.code !== "string") {
              reportLoadError("load-failed");
              return false;
            }
            const nextFirst = compileBus(first.code, envCtx);
            if (!alive) return false;
            nextFirst.__rev = String(first.c);
            return swap(nextFirst);
          }
          const rev = await fetch("/dsh-qn/rev", { cache: "no-store" }).then((r) => r.json());
          if (!alive) return false;
          if (!rev || rev.ok !== true) return false;
          if (!bus.cur) return false;
          if (String(rev.c) === String(bus.cur.__rev)) return true;
          const pull = await fetch("/dsh-qn/pull", { cache: "no-store" }).then((r) => r.json());
          if (!alive) return false;
          if (!pull || pull.ok !== true || typeof pull.code !== "string") return false;
          const next = compileBus(pull.code, envCtx);
          if (!alive) return false;
          next.__rev = String(pull.c);
          return swap(next);
        } catch (e) {
          if (!alive) return false;
          reportLoadError(loadFailureCode(e));
          return false;
        }
      }

      function runHot() {
        hotTimer = null;
        if (!alive || (bus.cur && document.hidden)) return;
        checking = true;
        tick().then((ok) => {
          checking = false;
          if (!alive) return;
          const fast = !ok && (Date.now() - hotStart) < FAST_WINDOW_MS;
          if (!bus.cur || !document.hidden) hotTimer = setTimeout(runHot, fast ? FAST_POLL_MS : POLL_MS);
        });
      }

      function tryRegister() {
        let slots;
        try { slots = ctx.get("slots"); } catch (e) { return false; }
        if (!slots || typeof slots.register !== "function" || typeof slots.inject !== "function") return false;
        let failed = false;
        let dispose = null;
        try {
          dispose = slots.inject(SLOT, () => {
            try {
              return slots.register({ name: SLOT, id: CELL }, Shell);
            } catch (e) {
              failed = true;
              /* A slot declared later runs this callback outside inject(). */
              queueMicrotask(() => {
                if (!alive || !failed) return;
                failed = false;
                if (dispose) {
                  const i = disposers.indexOf(dispose);
                  if (i >= 0) disposers.splice(i, 1);
                  try { dispose(); } catch (err) { }
                  dispose = null;
                }
                if (servicesReady) {
                  servicesReady = false;
                  if (!pollTimer) pollTimer = setInterval(bootRegister, 150);
                }
              });
              return () => { };
            }
          });
        } catch (e) {
          return false;
        }
        if (failed) {
          failed = false;
          try { if (typeof dispose === "function") dispose(); } catch (e) { }
          return false;
        }
        if (typeof dispose === "function") disposers.push(dispose);
        return true;
      }

      function bootRegister() {
        if (!alive || servicesReady) return;
        servicesReady = tryRegister();
        if (servicesReady) {
          if (pollTimer) { try { clearInterval(pollTimer); } catch (e) { } pollTimer = null; }
        }
      }

      const visibility = () => {
        if (document.hidden && hotTimer && bus.cur) { clearTimeout(hotTimer); hotTimer = null; }
        else if (!document.hidden && !hotTimer && !checking) runHot();
      };
      let checking = false;
      document.addEventListener('visibilitychange', visibility);
      bootRegister();
      if (!servicesReady) pollTimer = setInterval(bootRegister, 150);
      hotStart = Date.now();
      runHot();

      ctx.effect(() => () => {
        alive = false;
        document.removeEventListener('visibilitychange', visibility);
        if (pollTimer) { try { clearInterval(pollTimer); } catch (e) { } pollTimer = null; }
        if (hotTimer) { try { clearTimeout(hotTimer); } catch (e) { } hotTimer = null; }
        try { if (bus.cur && typeof bus.cur.teardown === "function") bus.cur.teardown(); } catch (e) { }
        bus.cur = null;
        bus.error = "";
        for (let i = disposers.length - 1; i >= 0; i--) { try { const d = disposers[i]; if (typeof d === "function") d(); } catch (e) { } }
        removeStyle();
      });
    }

    exports.name = name;
    exports.inject = inject;
    exports.apply = apply;
    exports._test = { CELL, SLOT, Shell, bus, compileBus, currentLanguage, bootErrorText, COPY };
    return module.exports;
  },
});
