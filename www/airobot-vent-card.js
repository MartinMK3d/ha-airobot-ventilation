/* Airobot ventilation card – schematic + controls. */
const CARD_VERSION = "0.3.5";

const DEFAULTS = (p) => ({
  outside_temp: `sensor.${p}_outside_temperature`,
  supply_temp: `sensor.${p}_supply_temperature`,
  extract_temp: `sensor.${p}_extract_temperature`,
  exhaust_temp: `sensor.${p}_exhaust_temperature`,
  outside_rh: `sensor.${p}_outside_humidity`,
  supply_rh: `sensor.${p}_supply_humidity`,
  extract_rh: `sensor.${p}_extract_humidity`,
  exhaust_rh: `sensor.${p}_exhaust_humidity`,
  co2: `sensor.${p}_co2`,
  efficiency: `sensor.${p}_heat_recovery_efficiency`,
  supply_level: `sensor.${p}_supply_fan_level`,
  extract_level: `sensor.${p}_extract_fan_level`,
  supply_rpm: `sensor.${p}_supply_fan_speed`,
  extract_rpm: `sensor.${p}_extract_fan_speed`,
  filter_remaining: `sensor.${p}_filter_time_remaining`,
  filter_alert: `binary_sensor.${p}_filter_replacement`,
  fault: `binary_sensor.${p}_fault`,
  mode: `select.${p}_mode`,
  manual_level: `number.${p}_manual_fan_level`,
  target_rh: `number.${p}_target_humidity`,
  target_co2: `number.${p}_target_co2`,
  power: `switch.${p}_ventilation`,
  boost: `switch.${p}_boost`,
  fireplace: `switch.${p}_fireplace_mode`,
  filter_reset: `button.${p}_reset_filter_timer`,
  power_sensor: null,
  cost_sensor: null,
});

const I18N = {
  et: {
    title: "Ventilatsioon", outside: "Õhk õuest", supply: "Sissepuhe", extract: "Väljatõmme",
    exhaust: "Väljavise", efficiency: "Soojustagastus", auto: "Auto", manual: "Käsitsi",
    boost: "Boost", fireplace: "Kamin", off: "Väljas", level: "Ventilaatori tase",
    targets: "Automaatika sihid", rh: "Niiskus", co2: "CO₂", filter: "Filter",
    filter_ok: "{h} h vahetuseni", filter_due: "Vahetada! ({h} h üle)", reset: "Nulli",
    reset_confirm: "Kas filter on vahetatud? Taimer nullitakse.", fault: "Rike", house: "Majja",
    outdoors: "Õue", rooms: "Tubadest", fan_in: "Sissepuhe", fan_out: "Väljatõmme", power: "Elektrikulu", month: "see kuu",
    auto_hint: "Automaatrežiimis juhib seade taset CO₂ ja niiskuse järgi",
  },
  en: {
    title: "Ventilation", outside: "Outdoor air", supply: "Supply", extract: "Extract",
    exhaust: "Exhaust", efficiency: "Heat recovery", auto: "Auto", manual: "Manual",
    boost: "Boost", fireplace: "Fireplace", off: "Off", level: "Fan level",
    targets: "Automation targets", rh: "Humidity", co2: "CO₂", filter: "Filter",
    filter_ok: "{h} h until change", filter_due: "Replace! ({h} h overdue)", reset: "Reset",
    reset_confirm: "Has the filter been replaced? The timer will be reset.", fault: "Fault", house: "To house",
    outdoors: "Outdoors", rooms: "From rooms", fan_in: "Supply", fan_out: "Extract", power: "Power use", month: "this month",
    auto_hint: "In auto mode the unit sets the level from CO₂ and humidity",
  },
};

function tempColor(t) {
  if (t === null || isNaN(t)) return "#8a94a6";
  const stops = [[-20, [76, 126, 255]], [0, [56, 189, 248]], [12, [52, 211, 153]], [18, [251, 191, 36]], [24, [249, 115, 22]], [30, [239, 68, 68]]];
  if (t <= stops[0][0]) return `rgb(${stops[0][1]})`;
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1], [t1, c1] = stops[i];
      const f = (t - t0) / (t1 - t0);
      return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * f)).join(",")})`;
    }
  }
  return `rgb(${stops[stops.length - 1][1]})`;
}

class AirobotVentCard extends HTMLElement {
  setConfig(config) {
    const prefix = config.prefix || "airobot";
    this._config = { title: null, language: null, ...config, entities: { ...DEFAULTS(prefix), ...(config.entities || {}) } };
    this._built = false;
  }

  static getStubConfig() { return { prefix: "airobot" }; }
  getCardSize() { return 9; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }

  set hass(hass) {
    this._hass = hass;
    if (!this._built) this._build();
    this._update();
  }

  _t(k) {
    const lang = this._config.language || (this._hass?.locale?.language || this._hass?.language || "en").slice(0, 2);
    return (I18N[lang] || I18N.en)[k] || I18N.en[k] || k;
  }
  _st(key) { const id = this._config.entities[key]; return id ? this._hass.states[id] : undefined; }
  _num(key) { const s = this._st(key); if (!s) return null; const v = parseFloat(s.state); return isNaN(v) ? null : v; }
  _on(key) { return this._st(key)?.state === "on"; }
  _fmt(v, d = 1) { return v === null ? "–" : v.toLocaleString(this._hass?.locale?.language || "et", { minimumFractionDigits: d, maximumFractionDigits: d }); }
  _call(domain, service, key, data = {}) {
    const entity_id = this._config.entities[key];
    if (!entity_id || !this._hass.states[entity_id]) return;
    this._hass.callService(domain, service, { entity_id, ...data });
  }
  _moreInfo(key) {
    const entityId = this._config.entities[key];
    if (!entityId) return;
    this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId } }));
  }

  _build() {
    const root = this.attachShadow ? (this.shadowRoot || this.attachShadow({ mode: "open" })) : this;
    root.innerHTML = `
<style>
  :host { --ac-radius: var(--ha-card-border-radius, 16px); }
  ha-card { overflow: hidden; padding: 0; }
  .wrap { color: var(--primary-text-color); padding: 18px 18px 16px; display: flex; flex-direction: column; gap: 16px; font-family: var(--ha-font-family-body, inherit); }
  .head { display: flex; align-items: center; gap: 10px; }
  .head .ttl { font-size: 1.25rem; font-weight: 600; letter-spacing: .2px; flex: 1; color: var(--primary-text-color); }
  .chip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; font-size: .78rem; font-weight: 600;
          background: color-mix(in srgb, var(--primary-text-color) 8%, transparent); color: var(--primary-text-color); }
  .chip.warn { background: color-mix(in srgb, #f59e0b 22%, transparent); color: #b45309; }
  .chip.bad { background: color-mix(in srgb, #ef4444 22%, transparent); color: #dc2626; }
  .chip.accent { background: color-mix(in srgb, var(--primary-color) 20%, transparent); color: var(--primary-color); }
  .chip ha-icon { --mdc-icon-size: 16px; }
  .stage { position: relative; }
  svg { display: block; width: 100%; height: auto; }
  .lbl { font: 600 13px var(--ha-font-family-body, sans-serif); fill: var(--secondary-text-color); letter-spacing: .3px; text-transform: uppercase; }
  .val { font: 700 26px var(--ha-font-family-body, sans-serif); fill: var(--primary-text-color); }
  .sub { font: 500 14px var(--ha-font-family-body, sans-serif); fill: var(--secondary-text-color); }
  .eff { font: 800 28px var(--ha-font-family-body, sans-serif); fill: var(--primary-text-color); }
  .effl { font: 600 11px var(--ha-font-family-body, sans-serif); fill: var(--secondary-text-color); letter-spacing: .4px; text-transform: uppercase; }
  .ports { position: absolute; inset: 0; pointer-events: none; }
  .pt { position: absolute; pointer-events: auto; cursor: pointer; line-height: 1.15; }
  .pt.outside { left: 3.5%; top: 6%; } .pt.exhaust { left: 3.5%; bottom: 6%; }
  .pt.extract { right: 3.5%; top: 6%; text-align: right; } .pt.supply { right: 3.5%; bottom: 6%; text-align: right; }
  .pl { font-size: .72rem; font-weight: 600; letter-spacing: .4px; text-transform: uppercase; color: var(--secondary-text-color); }
  .pv { font-size: 1.55rem; font-weight: 700; }
  .ps { font-size: .82rem; color: var(--secondary-text-color); }
  .flow { fill: none; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 2 16; stroke-width: 7; animation: dash var(--spd, 2s) linear infinite; opacity: .95; }
  .duct { fill: none; stroke-width: 16; stroke-linecap: round; opacity: .16; }
  svg { --u-top: #f7f7f8; --u-bot: #e1e2e4; --u-sh0: rgba(255,255,255,.75); --u-edge: rgba(0,0,0,.09); }
  svg.dark { --u-top: #38393b; --u-bot: #1a1a1c; --u-sh0: rgba(255,255,255,.14); --u-edge: rgba(255,255,255,.08); }
  .bt { stop-color: var(--u-top); } .bb { stop-color: var(--u-bot); }
  .sh0 { stop-color: var(--u-sh0); } .sh1 { stop-color: var(--u-sh0); stop-opacity: 0; }
  .edge { fill: none; stroke: var(--u-edge); stroke-width: 1.5; }
  .bl { stroke: rgba(255,255,255,.55); stroke-width: 2; fill: none; }
  .badge { fill: var(--card-background-color, #fff); fill-opacity: .9; stroke: var(--divider-color, rgba(0,0,0,.12)); stroke-width: 1.5; }
  .rpm { display: none; font: 600 34px var(--ha-font-family-body, sans-serif); fill: var(--secondary-text-color); }
  .halo { paint-order: stroke; stroke: var(--card-background-color, #fff); stroke-opacity: .85; stroke-width: 5px; stroke-linejoin: round; }
  .fan { transform-box: fill-box; transform-origin: center; animation: spin var(--fspd, 2s) linear infinite; }
  .paused .flow, .paused .fan { animation-play-state: paused; }
  @keyframes dash { to { stroke-dashoffset: -36; } }
  @keyframes spin { to { transform: rotate(360deg); } }
  .port { cursor: pointer; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .kpi { border-radius: 14px; padding: 10px 12px; background: color-mix(in srgb, var(--primary-text-color) 5%, transparent); cursor: pointer; min-width: 0; }
  .kpi .k { font-size: .72rem; color: var(--secondary-text-color); text-transform: uppercase; letter-spacing: .4px; display: flex; gap: 6px; align-items: center; }
  .kpi .k ha-icon { --mdc-icon-size: 16px; }
  .kpi .v { font-size: 1.3rem; font-weight: 700; color: var(--primary-text-color); margin-top: 2px; white-space: nowrap; }
  .kpi .v small { font-size: .75rem; font-weight: 500; color: var(--secondary-text-color); margin-left: 2px; }
  .kpi .ks { font-size: .75rem; color: var(--secondary-text-color); margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .bar { height: 4px; border-radius: 4px; margin-top: 8px; background: color-mix(in srgb, var(--primary-text-color) 10%, transparent); overflow: hidden; }
  .bar i { display: block; height: 100%; border-radius: 4px; transition: width .6s ease; }
  .sec { display: flex; flex-direction: column; gap: 10px; }
  .sec h4 { margin: 0; font-size: .78rem; text-transform: uppercase; letter-spacing: .5px; color: var(--secondary-text-color); font-weight: 600; display: flex; justify-content: space-between; }
  .seg { display: grid; grid-template-columns: 1fr 1fr; padding: 4px; border-radius: 14px; background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); gap: 4px; }
  .seg button, .levels button, .act, .mini { font: inherit; border: 0; cursor: pointer; color: var(--primary-text-color); background: transparent; }
  .seg button { padding: 10px; border-radius: 11px; font-weight: 600; display: flex; gap: 8px; justify-content: center; align-items: center; transition: background .2s, color .2s; }
  .seg button.on { background: var(--card-background-color, #fff); color: var(--primary-color); box-shadow: 0 1px 3px rgba(0,0,0,.15); }
  .levels { display: grid; grid-template-columns: repeat(10, 1fr); gap: 6px; align-items: end; height: 64px; }
  .levels button { border-radius: 8px; background: color-mix(in srgb, var(--primary-text-color) 9%, transparent); position: relative; transition: background .2s, transform .1s; }
  .levels button:active { transform: scale(.95); }
  .levels button.on { background: var(--primary-color); }
  .levels button span { position: absolute; bottom: -18px; left: 0; right: 0; font-size: .7rem; color: var(--secondary-text-color); }
  .levels.dim button.on { background: color-mix(in srgb, var(--primary-color) 45%, transparent); }
  .hint { font-size: .78rem; color: var(--secondary-text-color); margin-top: 14px; }
  .acts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .act { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 14px; text-align: left;
         background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); transition: background .2s, color .2s, box-shadow .2s; }
  .act ha-icon { --mdc-icon-size: 26px; padding: 8px; border-radius: 12px; background: color-mix(in srgb, var(--primary-text-color) 8%, transparent); }
  .act b { display: block; font-size: .95rem; } .act small { color: var(--secondary-text-color); font-size: .75rem; }
  .act.on.boost { background: color-mix(in srgb, #8b5cf6 18%, transparent); box-shadow: inset 0 0 0 1.5px #8b5cf6; }
  .act.on.boost ha-icon { background: #8b5cf6; color: #fff; }
  .act.on.fire { background: color-mix(in srgb, #f97316 18%, transparent); box-shadow: inset 0 0 0 1.5px #f97316; }
  .act.on.fire ha-icon { background: #f97316; color: #fff; }
  .sl { display: grid; grid-template-columns: 90px 1fr 64px; align-items: center; gap: 10px; font-size: .9rem; color: var(--primary-text-color); }
  .sl output { text-align: right; font-weight: 700; }
  input[type=range] { -webkit-appearance: none; appearance: none; width: 100%; height: 6px; border-radius: 6px; outline: none;
                      background: linear-gradient(to right, var(--primary-color) var(--p, 50%), color-mix(in srgb, var(--primary-text-color) 12%, transparent) var(--p, 50%)); }
  input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 20px; height: 20px; border-radius: 50%; background: var(--card-background-color, #fff); border: 3px solid var(--primary-color); cursor: pointer; }
  input[type=range]::-moz-range-thumb { width: 16px; height: 16px; border-radius: 50%; background: var(--card-background-color, #fff); border: 3px solid var(--primary-color); cursor: pointer; }
  .filter { display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 14px; background: color-mix(in srgb, var(--primary-text-color) 5%, transparent); }
  .filter.due { background: color-mix(in srgb, #f59e0b 16%, transparent); }
  .filter .grow { flex: 1; } .filter b { display: block; } .filter small { color: var(--secondary-text-color); }
  .mini { padding: 8px 14px; border-radius: 10px; font-weight: 600; background: color-mix(in srgb, var(--primary-text-color) 10%, transparent); }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
  @media (max-width: 620px) {
    .eff { font-size: 46px; } .effl { font-size: 18px; }
    .stage { padding: 22px 0; }
    .pt.outside { left: 0; top: 0; } .pt.exhaust { left: 0; bottom: 0; }
    .pt.extract { right: 0; top: 0; } .pt.supply { right: 0; bottom: 0; }
    .pl { font-size: .6rem; letter-spacing: .2px; } .pv { font-size: 1.05rem; } .ps { font-size: .7rem; }
    #tFanS, #tFanE { display: none; } .rpm { display: inline; } .kpis { grid-template-columns: repeat(2, 1fr); } .two { grid-template-columns: 1fr; } .acts { grid-template-columns: 1fr 1fr; } }
</style>
<ha-card>
  <div class="wrap">
    <div class="head"><div class="ttl" id="title"></div><div id="chips" style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end"></div></div>
    <div class="stage" id="stage">${this._svg()}
      <div class="ports">${["outside","extract","exhaust","supply"].map(k=>`<div class="pt ${k}" data-e="${k}_temp"><div class="pl" id="l_${k}"></div><div class="pv" id="v_${k}">–</div><div class="ps" id="s_${k}"></div></div>`).join("")}</div>
    </div>
    <div class="kpis" id="kpis"></div>
    <div class="two">
      <div class="sec">
        <h4><span id="lvlttl"></span><span id="lvlval"></span></h4>
        <div class="seg" id="seg">
          <button data-m="auto"><ha-icon icon="mdi:fan-auto"></ha-icon><span></span></button>
          <button data-m="manual"><ha-icon icon="mdi:tune-variant"></ha-icon><span></span></button>
        </div>
        <div class="levels" id="levels"></div>
        <div class="hint" id="hint"></div>
      </div>
      <div class="sec">
        <h4><span id="actttl">Režiimid</span></h4>
        <div class="acts">
          <button class="act boost" id="boost"><ha-icon icon="mdi:rocket-launch"></ha-icon><div><b></b><small></small></div></button>
          <button class="act fire" id="fire"><ha-icon icon="mdi:fireplace"></ha-icon><div><b></b><small></small></div></button>
        </div>
        <h4 style="margin-top:6px"><span id="tgtttl"></span></h4>
        <div class="sl"><span id="rhl"></span><input type="range" id="rh" min="5" max="95" step="1"><output id="rho"></output></div>
        <div class="sl"><span id="co2l"></span><input type="range" id="co2" min="450" max="2000" step="50"><output id="co2o"></output></div>
      </div>
    </div>
    <div class="filter" id="filter"><ha-icon icon="mdi:air-filter"></ha-icon><div class="grow"><b id="fttl"></b><small id="ftxt"></small></div><button class="mini" id="freset"></button></div>
  </div>
</ha-card>`;
    this._root = root;
    const $ = (id) => root.getElementById(id);
    this.$ = $;

    // levels 1..10
    const lv = $("levels");
    for (let i = 1; i <= 10; i++) {
      const b = document.createElement("button");
      b.style.height = `${10 + i * 5}px`; b.dataset.l = i; b.innerHTML = `<span>${i}</span>`;
      b.addEventListener("click", () => this._setLevel(i));
      lv.appendChild(b);
    }
    root.querySelectorAll("#seg button").forEach((b) => b.addEventListener("click", () => this._call("select", "select_option", "mode", { option: b.dataset.m })));
    $("boost").addEventListener("click", () => this._call("switch", this._on("boost") ? "turn_off" : "turn_on", "boost"));
    $("fire").addEventListener("click", () => this._call("switch", this._on("fireplace") ? "turn_off" : "turn_on", "fireplace"));
    for (const [id, key] of [["rh", "target_rh"], ["co2", "target_co2"]]) {
      const el = $(id);
      el.addEventListener("input", () => { this._dragging = id; this._paintRange(el); $(id + "o").textContent = id === "rh" ? `${el.value} %` : `${el.value}`; });
      el.addEventListener("change", () => { this._dragging = null; this._call("number", "set_value", key, { value: Number(el.value) }); });
    }
    $("freset").addEventListener("click", () => { if (confirm(this._t("reset_confirm"))) this._call("button", "press", "filter_reset"); });
    root.querySelectorAll(".port, .pt").forEach((p) => p.addEventListener("click", () => this._moreInfo(p.dataset.e)));
    $("filter").querySelector("ha-icon").addEventListener("click", () => this._moreInfo("filter_remaining"));
    this._built = true;
  }

  _setLevel(i) {
    const mode = this._st("mode")?.state;
    if (mode !== "manual") this._call("select", "select_option", "mode", { option: "manual" });
    this._call("number", "set_value", "manual_level", { value: i });
  }

  _unitImage() {
    const img = this.$("unitImg"), fb = this.$("bodyFb");
    const dark = !!this._hass?.themes?.darkMode;
    const c = this._config;
    this.$("svg").classList.toggle("dark", dark);
    const href = c.image === false ? "" : (dark ? (c.image_dark || c.image || "") : (c.image_light || c.image || ""));
    if (href === this._imgHref) return;
    this._imgHref = href;
    if (!href) { img.style.display = "none"; fb.style.display = ""; return; }
    img.onload = () => { img.style.display = ""; fb.style.display = "none"; };
    img.onerror = () => { img.style.display = "none"; fb.style.display = ""; };
    img.setAttribute("href", href);
  }

  _paintRange(el) { const p = ((el.value - el.min) / (el.max - el.min)) * 100; el.style.setProperty("--p", `${p}%`); }

  _svg() {
    // viewBox 1000 x 440. Left = outdoors, right = house. Unit picture in the middle
    // (x 255..745, y 59..382, aspect 1.52), drawn as a vector front panel; duct rows at the unit's spigots (y 139 / 319).
    return `
<svg viewBox="0 0 1000 440" xmlns="http://www.w3.org/2000/svg" id="svg">
  <defs>
    <linearGradient id="gFresh" x1="0" x2="1"><stop offset="0" id="gF0"/><stop offset="1" id="gF1"/></linearGradient>
    <linearGradient id="gStale" x1="1" x2="0"><stop offset="0" id="gS0"/><stop offset="1" id="gS1"/></linearGradient>
    <filter id="sh" x="-15%" y="-15%" width="130%" height="135%"><feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#000" flood-opacity=".16"/></filter>
    <linearGradient id="gBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="bt"/><stop offset="1" class="bb"/></linearGradient>
    <linearGradient id="gSheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="sh0"/><stop offset=".55" class="sh1"/></linearGradient>
    <linearGradient id="gBlueL" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fc8ff"/><stop offset="1" stop-color="#1e88ff"/></linearGradient>
    <linearGradient id="gBlueR" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fc8ff"/><stop offset="1" stop-color="#1e88ff"/></linearGradient>
    <clipPath id="cBody"><rect x="255" y="59" width="490" height="323" rx="4"/></clipPath>
  </defs>

  <!-- ducts outside the unit -->
  <path class="duct" id="dFreshA" d="M40 139 H262"/>
  <path class="duct" id="dStaleB" d="M40 319 H262"/>
  <path class="duct" id="dStaleA" d="M960 139 H738"/>
  <path class="duct" id="dFreshB" d="M960 319 H738"/>

  <!-- unit: vector drawing of the front panel; an optional picture replaces it -->
  <g filter="url(#sh)">
    <g id="bodyFb">
      <rect x="255" y="59" width="490" height="323" rx="4" fill="url(#gBody)"/>
      <g clip-path="url(#cBody)">
        <rect x="255" y="59" width="490" height="323" fill="url(#gSheen)"/>
        <path d="M255 305.5 L332.2 382 L269.7 382 L255 365.2 Z" fill="url(#gBlueL)"/>
        <path d="M745 305.5 L667.8 382 L730.3 382 L745 365.2 Z" fill="url(#gBlueR)"/>
        <path d="M255 305.5 L332.2 382" class="bl"/>
        <path d="M745 305.5 L667.8 382" class="bl"/>
      </g>
      <rect x="255.75" y="59.75" width="488.5" height="321.5" rx="3.5" class="edge"/>
    </g>
    <image id="unitImg" x="255" y="59" width="490" height="323" preserveAspectRatio="xMidYMid meet" style="display:none"/>
  </g>

  <!-- animated flows across the unit -->
  <path class="flow" id="fFresh" d="M40 139 H380 L620 319 H960" stroke="url(#gFresh)"/>
  <path class="flow" id="fStale" d="M960 139 H620 L380 319 H40" stroke="url(#gStale)"/>

  <!-- heat exchanger: efficiency badge where the flows cross -->
  <g class="port" data-e="efficiency">
    <circle cx="500" cy="229" r="44" class="badge"/>
    <text x="500" y="231" class="eff" text-anchor="middle" dominant-baseline="middle" id="tEff">–</text>
  </g>
  <text x="500" y="298" class="effl halo" text-anchor="middle" id="tEffL"></text>

  <!-- fans -->
  <g transform="translate(668 319)" class="port" data-e="supply_rpm">
    <circle r="25" class="badge"/>
    <g class="fan" id="fanS"><path d="M0-18 C8-15 7-5 0 0 C-7-5 -8-15 0-18Z M16 9 C10 16 1 12 0 0 C8 2 15 3 16 9Z M-16 9 C-15 3 -8 2 0 0 C-1 12 -10 16 -16 9Z" fill="var(--primary-color)"/></g>
    <text y="-36" class="sub halo" text-anchor="middle" id="tFanS"></text>
    <text y="-40" class="rpm halo" text-anchor="middle" id="tFanSm"></text>
  </g>
  <g transform="translate(332 319)" class="port" data-e="extract_rpm">
    <circle r="25" class="badge"/>
    <g class="fan" id="fanE"><path d="M0-18 C8-15 7-5 0 0 C-7-5 -8-15 0-18Z M16 9 C10 16 1 12 0 0 C8 2 15 3 16 9Z M-16 9 C-15 3 -8 2 0 0 C-1 12 -10 16 -16 9Z" fill="var(--secondary-text-color)"/></g>
    <text y="-36" class="sub halo" text-anchor="middle" id="tFanE"></text>
    <text y="-40" class="rpm halo" text-anchor="middle" id="tFanEm"></text>
  </g>
</svg>`;
  }

  _port(key, x, y, anchor) {
    const dy = 0;
    return `<g class="port" data-e="${key}_temp">
      <text x="${x}" y="${y + dy}" class="lbl" text-anchor="${anchor}" id="l_${key}"></text>
      <text x="${x}" y="${y + 30}" class="val" text-anchor="${anchor}" id="v_${key}">–</text>
      <text x="${x}" y="${y + 52}" class="sub" text-anchor="${anchor}" id="s_${key}"></text>
    </g>`;
  }

  _update() {
    if (!this._hass || !this.$) return;
    const $ = this.$, t = (k) => this._t(k);
    $("title").textContent = this._config.title || t("title");
    const T = {}; for (const k of ["outside", "supply", "extract", "exhaust"]) { T[k] = this._num(`${k}_temp`); }
    for (const k of ["outside", "supply", "extract", "exhaust"]) {
      $(`l_${k}`).textContent = t(k);
      $(`v_${k}`).textContent = T[k] === null ? "–" : `${this._fmt(T[k])} °C`;
      $(`v_${k}`).style.color = tempColor(T[k]);
      const rh = this._num(`${k}_rh`);
      $(`s_${k}`).textContent = rh === null ? "" : `💧 ${this._fmt(rh, 0)} %`;
    }
    this._unitImage();
    $("gF0").setAttribute("stop-color", tempColor(T.outside)); $("gF1").setAttribute("stop-color", tempColor(T.supply));
    $("gS0").setAttribute("stop-color", tempColor(T.extract)); $("gS1").setAttribute("stop-color", tempColor(T.exhaust));
    $("dFreshA").setAttribute("stroke", tempColor(T.outside)); $("dFreshB").setAttribute("stroke", tempColor(T.supply));
    $("dStaleA").setAttribute("stroke", tempColor(T.extract)); $("dStaleB").setAttribute("stroke", tempColor(T.exhaust));

    const eff = this._num("efficiency");
    $("tEff").textContent = eff === null ? "–" : `${Math.round(eff)}%`;
    $("tEffL").textContent = t("efficiency");

    const running = this._st("power") ? this._on("power") : true;
    const sl = this._num("supply_level") ?? 0, el = this._num("extract_level") ?? 0;
    const sr = this._num("supply_rpm") ?? 0, er = this._num("extract_rpm") ?? 0;
    const spd = (l) => (l > 0 ? `${(3.2 - l * 0.25).toFixed(2)}s` : "0s");
    $("fFresh").style.setProperty("--spd", spd(sl)); $("fStale").style.setProperty("--spd", spd(el));
    $("fFresh").style.opacity = sl > 0 && running ? ".95" : ".15"; $("fStale").style.opacity = el > 0 && running ? ".95" : ".15";
    const fs = (r) => (r > 0 ? `${Math.max(0.25, 900 / r).toFixed(2)}s` : "0s");
    $("fanS").style.setProperty("--fspd", fs(sr)); $("fanE").style.setProperty("--fspd", fs(er));
    $("fanS").style.animationPlayState = sr > 0 ? "running" : "paused"; $("fanE").style.animationPlayState = er > 0 ? "running" : "paused";
    $("tFanS").textContent = `${t("fan_in")} ${sl} · ${Math.round(sr)} rpm`;
    $("tFanE").textContent = `${t("fan_out")} ${el} · ${Math.round(er)} rpm`;
    $("tFanSm").textContent = `${Math.round(sr)} rpm`; $("tFanEm").textContent = `${Math.round(er)} rpm`;
    $("stage").classList.toggle("paused", !running);

    // chips
    const mode = this._st("mode")?.state;
    const chips = [];
    if (!running) chips.push(`<span class="chip bad"><ha-icon icon="mdi:power-off"></ha-icon>${t("off")}</span>`);
    if (mode) chips.push(`<span class="chip accent"><ha-icon icon="${mode === "auto" ? "mdi:fan-auto" : "mdi:tune-variant"}"></ha-icon>${t(mode)}</span>`);
    if (this._on("boost")) chips.push(`<span class="chip" style="color:#8b5cf6"><ha-icon icon="mdi:rocket-launch"></ha-icon>${t("boost")}</span>`);
    if (this._on("fireplace")) chips.push(`<span class="chip" style="color:#f97316"><ha-icon icon="mdi:fireplace"></ha-icon>${t("fireplace")}</span>`);
    if (this._on("filter_alert")) chips.push(`<span class="chip warn"><ha-icon icon="mdi:air-filter"></ha-icon>${t("filter")}</span>`);
    if (this._on("fault")) chips.push(`<span class="chip bad"><ha-icon icon="mdi:alert"></ha-icon>${t("fault")}</span>`);
    const ch = chips.join(""); if (ch !== this._lastChips) { $("chips").innerHTML = ch; this._lastChips = ch; }

    // KPIs
    const co2 = this._num("co2"), tco2 = this._num("target_co2");
    const ins = this._num("extract_rh"), trh = this._num("target_rh");
    const co2c = co2 === null ? "#8a94a6" : co2 < 800 ? "#22c55e" : co2 < 1200 ? "#f59e0b" : "#ef4444";
    const kp = [
      ["co2", "mdi:molecule-co2", t("co2"), co2 === null ? "–" : `${Math.round(co2)}<small>ppm</small>`, co2 === null ? 0 : Math.min(100, (co2 - 400) / 16), co2c],
      ["extract_rh", "mdi:water-percent", `${t("rh")}`, ins === null ? "–" : `${this._fmt(ins, 0)}<small>%</small>`, ins ?? 0, "#38bdf8"],
      ["efficiency", "mdi:heat-wave", t("efficiency"), eff === null ? "–" : `${Math.round(eff)}<small>%</small>`, eff ?? 0, "#f97316"],
    ];
    const pw = this._config.entities.power_sensor && this._hass.states[this._config.entities.power_sensor];
    const cs = this._config.entities.cost_sensor && this._hass.states[this._config.entities.cost_sensor];
    if (pw) {
      const pv = parseFloat(pw.state);
      const cost = cs && !isNaN(parseFloat(cs.state)) ? `${this._fmt(parseFloat(cs.state), 2)} ${cs.attributes.unit_of_measurement === "EUR" ? "€" : (cs.attributes.unit_of_measurement || "")} ${t("month")}` : null;
      kp.push(["power_sensor", "mdi:flash", t("power"), `${isNaN(pv) ? "–" : this._fmt(pv, 0)}<small>${pw.attributes.unit_of_measurement || ""}</small>`, isNaN(pv) ? 0 : pv, "#a855f7", cost]);
    }
    else kp.push(["supply_level", "mdi:fan", t("level"), `${sl}<small>/ 10</small>`, sl * 10, "var(--primary-color)"]);
    const kh = kp.map(([e, i, k, v, p, c, sub]) => `<div class="kpi" data-e="${e}"><div class="k"><ha-icon icon="${i}"></ha-icon>${k}</div><div class="v">${v}</div>${sub ? `<div class="ks">${sub}</div>` : `<div class="bar"><i style="width:${Math.max(0, Math.min(100, p))}%;background:${c}"></i></div>`}</div>`).join("");
    if (kh !== this._lastKpi) {
      $("kpis").innerHTML = kh; this._lastKpi = kh;
      $("kpis").querySelectorAll(".kpi").forEach((k) => k.addEventListener("click", () => this._moreInfo(k.dataset.e)));
    }

    // controls
    $("lvlttl").textContent = t("level");
    $("lvlval").textContent = mode === "manual" ? `${this._num("manual_level") ?? "–"} / 10` : `${sl} / 10`;
    this._root.querySelectorAll("#seg button").forEach((b) => { b.classList.toggle("on", b.dataset.m === mode); b.querySelector("span").textContent = t(b.dataset.m); });
    const cur = mode === "manual" ? this._num("manual_level") : sl;
    $("levels").classList.toggle("dim", mode !== "manual");
    $("levels").querySelectorAll("button").forEach((b) => b.classList.toggle("on", Number(b.dataset.l) <= (cur ?? 0)));
    $("hint").textContent = mode === "auto" ? t("auto_hint") : "";
    $("actttl").textContent = (this._hass?.locale?.language || "").startsWith("et") || this._config.language === "et" ? "Režiimid" : "Modes";
    const bo = this._on("boost"), fo = this._on("fireplace");
    $("boost").classList.toggle("on", bo); $("fire").classList.toggle("on", fo);
    $("boost").querySelector("b").textContent = t("boost"); $("fire").querySelector("b").textContent = t("fireplace");
    $("boost").querySelector("small").textContent = bo ? "ON" : "OFF"; $("fire").querySelector("small").textContent = fo ? "ON" : "OFF";
    $("tgtttl").textContent = t("targets"); $("rhl").textContent = t("rh"); $("co2l").textContent = t("co2");
    if (this._dragging !== "rh" && trh !== null) { $("rh").value = trh; $("rho").textContent = `${Math.round(trh)} %`; this._paintRange($("rh")); }
    if (this._dragging !== "co2" && tco2 !== null) { $("co2").value = tco2; $("co2o").textContent = `${Math.round(tco2)}`; this._paintRange($("co2")); }

    // filter
    const rem = this._num("filter_remaining"); const due = this._on("filter_alert") || (rem !== null && rem <= 0);
    $("filter").classList.toggle("due", due);
    $("fttl").textContent = t("filter");
    $("ftxt").textContent = rem === null ? "" : (rem > 0 ? t("filter_ok").replace("{h}", Math.round(rem)) : t("filter_due").replace("{h}", Math.abs(Math.round(rem))));
    $("freset").textContent = t("reset");
  }
}

customElements.define("airobot-vent-card", AirobotVentCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "airobot-vent-card", name: "Airobot ventilation", description: "Schematic + controls for Airobot ventilation unit", preview: true });
console.info(`%c AIROBOT-VENT-CARD %c v${CARD_VERSION} `, "background:#0ea5e9;color:#fff;border-radius:3px 0 0 3px", "background:#334155;color:#fff;border-radius:0 3px 3px 0");
