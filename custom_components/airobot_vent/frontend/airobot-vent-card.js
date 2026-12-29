/* Airobot ventilation card – schematic + controls. */
const CARD_VERSION = "0.6.7";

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
  preheater: `binary_sensor.${p}_preheater`,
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
  voc: `sensor.${p}_voc_index`,
  pm25: `sensor.${p}_pm25`,
  weather: null,
  price_sensor: null,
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
    aq_is: "Õhukvaliteet on", aq_good: "hea", aq_mod: "mõõdukas", aq_bad: "halb", room_temp: "Toaõhk",
    target: "siht", low: "Madal", normal: "Normaalne", high: "Kõrge", pause: "Paus", resume: "Jätka",
    pause_confirm: "Peatada ventilatsioon?", recovery: "Soojustagastus", filter_ok_short: "korras", filter_due_short: "vahetada",
    level_word: "tase", all_ok: "Kõik on korras", outdoor: "Väljas", indoor: "Sees", voc: "VOC indeks", pm25: "PM2.5",
    price_now: "Elekter praegu", next24: "järgmised 24 h", cheapest: "Odavaim", avg24: "24 h keskmine", now: "nüüd",
    typical: "tavaline", good: "Hea", moderate: "Mõõdukas", poor: "Halb", issues: "Vajab tähelepanu",
    home: "Kodu", today: "täna", preheat: "Eelküte", cents_kwh: "s/kWh", cents: "s",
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
    aq_is: "Air quality is", aq_good: "good", aq_mod: "moderate", aq_bad: "poor", room_temp: "Room air",
    target: "target", low: "Low", normal: "Normal", high: "High", pause: "Pause", resume: "Resume",
    pause_confirm: "Stop the ventilation?", recovery: "Heat recovery", filter_ok_short: "OK", filter_due_short: "replace",
    level_word: "level", all_ok: "All good", outdoor: "Outdoors", indoor: "Indoors", voc: "VOC index", pm25: "PM2.5",
    price_now: "Electricity now", next24: "next 24 h", cheapest: "Cheapest", avg24: "24 h average", now: "now",
    typical: "typical", good: "Good", moderate: "Moderate", poor: "Poor", issues: "Needs attention",
    home: "Home", today: "today", preheat: "Preheater", cents_kwh: "c/kWh", cents: "c",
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

/* Config values, entity states and attributes must go through this before they are put into innerHTML. */
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ESC[c]);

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

  _isDark() { const t = this._config.theme; return t === "dark" || (t !== "light" && !!this._hass?.themes?.darkMode); }
  _layout() { return ["panel", "display"].includes(this._config.layout) ? this._config.layout : "schematic"; }
  _build() {
    const l = this._layout();
    if (l === "panel") this._buildPanel(); else if (l === "display") this._buildDisplay(); else this._buildSchematic();
  }
  _update() {
    const l = this._layout();
    if (l === "panel") this._updatePanel(); else if (l === "display") this._updateDisplay(); else this._updateSchematic();
    this._applyTheme();
  }
  _applyTheme() {
    const t = this._config.theme;
    const dark = this._isDark();
    const host = this._root?.host || this;
    host.toggleAttribute("dark", dark);
    host.setAttribute("theme", t === "light" || t === "dark" ? t : "auto");
  }
  connectedCallback() {
    if (!this._clock) this._clock = setInterval(() => { if (this._built && this._layout() !== "schematic") this._update(); }, 20000);
  }
  disconnectedCallback() { clearInterval(this._clock); this._clock = null; }

  _t(k) {
    const lang = this._config.language || (this._hass?.locale?.language || this._hass?.language || "en").slice(0, 2);
    return (I18N[lang] || I18N.en)[k] || I18N.en[k] || k;
  }
  _st(key) { const id = this._config.entities[key]; return id ? this._hass.states[id] : undefined; }
  _num(key) { const s = this._st(key); if (!s) return null; const v = parseFloat(s.state); return isNaN(v) ? null : v; }
  _on(key) { return this._st(key)?.state === "on"; }
  _fmt(v, d = 1) { return v === null || v === undefined || isNaN(v) ? "–" : v.toLocaleString(this._config.language || this._hass?.locale?.language || "et", { minimumFractionDigits: d, maximumFractionDigits: d }); }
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

  _buildSchematic() {
    const root = this.attachShadow ? (this.shadowRoot || this.attachShadow({ mode: "open" })) : this;
    root.innerHTML = `
<style>
  :host { --ac-radius: var(--ha-card-border-radius, 16px); }
  ha-card { overflow: hidden; padding: 0; }
  ha-card { container-type: inline-size; }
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
  .ph .phc { fill: var(--card-background-color, #fff); stroke: var(--divider-color, rgba(0,0,0,.15)); stroke-width: 1.5; }
  .ph path { fill: none; stroke: var(--secondary-text-color); stroke-width: 2.6; stroke-linecap: round; opacity: .55; }
  .ph .phl { font: 700 15px var(--ha-font-family-body, sans-serif); letter-spacing: .5px; fill: #f97316; display: none; }
  .ph.on .phc { fill: color-mix(in srgb, #f97316 18%, var(--card-background-color, #fff)); stroke: #f97316; }
  .ph.on path { stroke: #f97316; opacity: 1; }
  .ph.on .phl { display: inline; }
  .ph.on { animation: phglow 1.8s ease-in-out infinite; }
  @keyframes phglow { 0%, 100% { filter: drop-shadow(0 0 2px rgba(249,115,22,.5)); } 50% { filter: drop-shadow(0 0 9px rgba(249,115,22,.9)); } }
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
  /* fill-box centre = hub, thanks to the r=19 circle in each fan group */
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
  /* the card's own width, not the window's: a sections column can be narrow on a wide screen */
  @container (max-width: 620px) {
    /* the schematic is scaled down in a narrow card: bigger text needs a bigger badge */
    .effc { r: 68px; } .eff { font-size: 40px; }
    .effl { font-size: 18px; transform: translateY(24px); }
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
    const dark = this._isDark();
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

  /* slider limits come from the number entity: they depend on the unit's firmware */
  _syncRange(el, key) {
    const a = this._st(key)?.attributes || {};
    if (Number.isFinite(a.min) && Number.isFinite(a.max)) { el.min = a.min; el.max = a.max; }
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

  <!-- preheater inside the unit, on the outdoor-air inlet -->
  <g class="port ph" id="ph" data-e="preheater" transform="translate(318 139)" style="display:none">
    <circle r="20" class="phc"/>
    <path d="M-10 -6 V6 M-5 -6 V6 M0 -6 V6 M5 -6 V6 M10 -6 V6 M-10 -6 H-5 M0 -6 H5 M-5 6 H0 M5 6 H10"/>
    <text y="-30" class="phl halo" text-anchor="middle" id="tPh"></text>
  </g>

  <!-- heat exchanger: efficiency badge where the flows cross -->
  <g class="port" data-e="efficiency">
    <circle cx="500" cy="229" r="44" class="badge effc"/>
    <text x="500" y="231" class="eff" text-anchor="middle" dominant-baseline="middle" id="tEff">–</text>
  </g>
  <text x="500" y="298" class="effl halo" text-anchor="middle" id="tEffL"></text>

  <!-- fans -->
  <g transform="translate(668 319)" class="port" data-e="supply_rpm">
    <circle r="25" class="badge"/>
    <g class="fan" id="fanS"><circle r="19" fill="none" stroke="none"/><path d="M0-18 C8-15 7-5 0 0 C-7-5 -8-15 0-18Z M16 9 C10 16 1 12 0 0 C8 2 15 3 16 9Z M-16 9 C-15 3 -8 2 0 0 C-1 12 -10 16 -16 9Z" fill="var(--primary-color)"/></g>
    <text y="-36" class="sub halo" text-anchor="middle" id="tFanS"></text>
    <text y="-40" class="rpm halo" text-anchor="middle" id="tFanSm"></text>
  </g>
  <g transform="translate(332 319)" class="port" data-e="extract_rpm">
    <circle r="25" class="badge"/>
    <g class="fan" id="fanE"><circle r="19" fill="none" stroke="none"/><path d="M0-18 C8-15 7-5 0 0 C-7-5 -8-15 0-18Z M16 9 C10 16 1 12 0 0 C8 2 15 3 16 9Z M-16 9 C-15 3 -8 2 0 0 C-1 12 -10 16 -16 9Z" fill="var(--secondary-text-color)"/></g>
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

  _updateSchematic() {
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
    const phSt = this._st("preheater");
    $("ph").style.display = phSt ? "" : "none";
    $("ph").classList.toggle("on", phSt?.state === "on");
    $("tPh").textContent = t("preheat").toUpperCase();
    const fs = (r) => (r > 0 ? `${Math.max(0.25, 900 / r).toFixed(2)}s` : "0s");
    $("fanS").style.setProperty("--fspd", fs(sr)); $("fanE").style.setProperty("--fspd", fs(er));
    $("fanS").style.animationPlayState = sr > 0 ? "running" : "paused"; $("fanE").style.animationPlayState = er > 0 ? "running" : "paused";
    $("tFanS").textContent = `${t("fan_in")} · ${Math.round(sr)} rpm`;
    $("tFanE").textContent = `${t("fan_out")} · ${Math.round(er)} rpm`;
    $("tFanSm").textContent = `${Math.round(sr)} rpm`; $("tFanEm").textContent = `${Math.round(er)} rpm`;
    $("stage").classList.toggle("paused", !running);

    // chips
    const mode = this._st("mode")?.state;
    const chips = [];
    if (!running) chips.push(`<span class="chip bad"><ha-icon icon="mdi:power-off"></ha-icon>${t("off")}</span>`);
    if (mode) chips.push(`<span class="chip accent"><ha-icon icon="${mode === "auto" ? "mdi:fan-auto" : "mdi:tune-variant"}"></ha-icon>${esc(t(mode))}</span>`);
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
      const cost = cs && !isNaN(parseFloat(cs.state)) ? `${this._fmt(parseFloat(cs.state), 2)} ${cs.attributes.unit_of_measurement === "EUR" ? "€" : esc(cs.attributes.unit_of_measurement)} ${t("month")}` : null;
      kp.push(["power_sensor", "mdi:flash", t("power"), `${isNaN(pv) ? "–" : this._fmt(pv, 0)}<small>${esc(pw.attributes.unit_of_measurement)}</small>`, isNaN(pv) ? 0 : pv, "#a855f7", cost]);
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
    if (this._dragging !== "rh" && trh !== null) { this._syncRange($("rh"), "target_rh"); $("rh").value = trh; $("rho").textContent = `${Math.round(trh)} %`; this._paintRange($("rh")); }
    if (this._dragging !== "co2" && tco2 !== null) { this._syncRange($("co2"), "target_co2"); $("co2").value = tco2; $("co2o").textContent = `${Math.round(tco2)}`; this._paintRange($("co2")); }

    // filter
    const rem = this._num("filter_remaining"); const due = this._on("filter_alert") || (rem !== null && rem <= 0);
    $("filter").classList.toggle("due", due);
    $("fttl").textContent = t("filter");
    $("ftxt").textContent = rem === null ? "" : (rem > 0 ? t("filter_ok").replace("{h}", Math.round(rem)) : t("filter_due").replace("{h}", Math.abs(Math.round(rem))));
    $("freset").textContent = t("reset");
  }
}


/* ---------- shared look for the panel and display layouts ---------- */
const V_THEME_CSS = `
  :host { --v-bg: var(--ha-card-background, var(--card-background-color, #fff)); --v-fg: var(--primary-text-color); --v-fg2: var(--secondary-text-color);
          --v-surf: color-mix(in srgb, var(--primary-text-color) 5%, transparent); --v-surf2: color-mix(in srgb, var(--primary-text-color) 9%, transparent);
          --v-line: var(--divider-color, rgba(0,0,0,.08)); --v-acc: #2f8cff; --v-good: #16a34a; --v-mod: #ca8a04; --v-bad: #dc2626; --v-shadow: 0 1px 2px rgba(0,0,0,.06); }
  :host([fill]) .wrap { aspect-ratio: auto !important; min-height: calc(100vh - var(--header-height, 56px) - env(safe-area-inset-top)); }
  :host([fill]) ha-card { border-radius: 0; border: 0; }
  :host([dark]) { --v-good: #4ade80; --v-mod: #facc15; --v-bad: #f87171; }
  :host([theme=light]) { --v-bg: #f3f5f8; --v-fg: #0f172a; --v-fg2: #64748b; --v-surf: #ffffff; --v-surf2: #e9edf2; --v-line: rgba(15,23,42,.07); --v-shadow: 0 1px 3px rgba(15,23,42,.07); }
  :host([theme=dark]) { --v-bg: #141c2a; --v-fg: #f1f5f9; --v-fg2: #94a3b8; --v-surf: #1c2638; --v-surf2: #263247; --v-line: rgba(255,255,255,.06); --v-shadow: none; }
  ha-card { display: block; background: var(--v-bg); color: var(--v-fg); overflow: hidden; container-type: inline-size; font-family: var(--ha-font-family-body, inherit); }
  button { font: inherit; color: inherit; border: 0; background: none; cursor: pointer; }
  .tile { background: var(--v-surf); border-radius: 14px; box-shadow: var(--v-shadow); }
  .lbl { font-size: .8rem; color: var(--v-fg2); }
  .g { color: var(--v-good); } .m { color: var(--v-mod); } .b { color: var(--v-bad); }
  .pill { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 9px; background: var(--v-surf2); font-size: .78rem; white-space: nowrap; }
  .pill ha-icon { --mdc-icon-size: 15px; } .pill b { white-space: nowrap; }
`;

function aqClass(co2, rh, tco2) {
  let c = 0;
  if (co2 !== null) c = Math.max(c, co2 <= Math.max(800, tco2 || 0) ? 0 : co2 <= 1200 ? 1 : 2);
  if (rh !== null) c = Math.max(c, rh >= 30 && rh <= 60 ? 0 : rh >= 25 && rh <= 70 ? 1 : 2);
  return c;
}
const CLS = ["g", "m", "b"];
const WX_ET = { "clear-night": "selge", cloudy: "pilves", exceptional: "erakordne", fog: "udu", hail: "rahe", lightning: "äike", "lightning-rainy": "äike ja vihm", partlycloudy: "vahelduv pilvisus", pouring: "paduvihm", rainy: "vihm", snowy: "lumi", "snowy-rainy": "lörts", sunny: "päikseline", windy: "tuuline", "windy-variant": "tuuline" };

Object.assign(AirobotVentCard.prototype, {
  _time() {
    const d = new Date();
    const h12 = this._hass?.locale?.time_format === "12";
    return d.toLocaleTimeString(this._config.language || this._hass?.locale?.language || "et", { hour: "2-digit", minute: "2-digit", hour12: h12 });
  },

  /* ---------------- panel layout ---------------- */
  _buildPanel() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `
<style>${V_THEME_CSS}
  /* Scales with the card width: 1em = 1/56 of the width, aspect ratio of a wall screen (16:9 by default). */
  .wrap { box-sizing: border-box; aspect-ratio: var(--ar, 16 / 9); font-size: calc(100cqw / 56); padding: 2.2em 2.6em 2.4em;
          display: grid; grid-template-rows: auto 1fr; gap: 1.2em; }
  .top { display: flex; align-items: center; gap: .8em; }
  .ttl { font-weight: 600; font-size: 1.15em; flex: 1; }
  .clock { font-size: 1.9em; font-weight: 600; font-variant-numeric: tabular-nums; }
  .main { display: grid; grid-template-columns: 1fr 1.4fr; gap: 2.2em; align-items: center; min-height: 0; }
  .left { display: flex; flex-direction: column; align-items: center; gap: 1.6em; }
  .orb { position: relative; width: 15.5em; height: 15.5em; border-radius: 50%; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; justify-items: center;
         background: radial-gradient(circle at 50% 42%, #5fb4ff 0%, #1f7bff 45%, #0b4fd6 78%, #083a9e 100%);
         box-shadow: 0 0 calc(1.2em + var(--glow, .4) * 3em) calc(var(--glow, .4) * .7em) rgba(47,140,255,.55), inset 0 -.7em 2em rgba(0,0,0,.25), inset 0 .5em 1.3em rgba(255,255,255,.25);
         color: #fff; transition: box-shadow .6s; }
  :host([theme=light]) .orb, :host(:not([dark])[theme=auto]) .orb { box-shadow: 0 .7em 2em rgba(31,123,255,.35), inset 0 -.7em 2em rgba(0,0,0,.2), inset 0 .5em 1.3em rgba(255,255,255,.3); }
  .orb.off { background: radial-gradient(circle at 50% 42%, #94a3b8, #64748b 60%, #475569); box-shadow: none; }
  .onum { font-size: 5.6em; font-weight: 300; line-height: 1; }
  .ob { width: 2.9em; height: 2.9em; border-radius: 50%; background: rgba(255,255,255,.16); color: #fff; font-size: 1.15em; display: grid; place-items: center; }
  .ob span { font-size: 1.6em; line-height: 1; }
  .ob:active { transform: scale(.94); }
  .osub { position: absolute; bottom: 2.4em; left: 0; right: 0; text-align: center; font-size: .78em; letter-spacing: .06em; text-transform: uppercase; opacity: .85; }
  .seg { display: grid; grid-template-columns: repeat(4, auto); gap: .3em; padding: .3em; border-radius: .9em; background: var(--v-surf); width: 100%; box-shadow: var(--v-shadow); box-sizing: border-box; }
  .seg button { padding: .75em .55em; border-radius: .65em; font-size: .92em; color: var(--v-fg2); white-space: nowrap; }
  .seg button.on { background: var(--v-surf2); color: var(--v-fg); font-weight: 600; }
  :host([theme=light]) .seg button.on, :host(:not([dark])[theme=auto]) .seg button.on { background: var(--v-acc); color: #fff; }
  .right { display: flex; flex-direction: column; gap: 1.3em; min-width: 0; }
  .aq { font-size: 2.5em; font-weight: 400; line-height: 1.1; cursor: pointer; }
  .aq b { font-weight: 500; }
  .aqs { color: var(--v-fg2); font-size: 1.05em; margin-top: -.8em; }
  .mets { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.2em; }
  .met { cursor: pointer; min-width: 0; }
  .lbl { font-size: .95em; }
  .mv { font-size: 3.3em; font-weight: 300; line-height: 1.05; white-space: nowrap; }
  .mv small { font-size: .32em; color: var(--v-fg2); margin-left: .2em; }
  .ms { font-size: .9em; color: var(--v-fg2); margin: .15em 0 .7em; }
  .pill { font-size: .88em; padding: .4em .75em; border-radius: .6em; }
  .acts { display: grid; grid-template-columns: repeat(3, 1fr); gap: .3em; padding: .3em; border-radius: .9em; background: var(--v-surf); box-shadow: var(--v-shadow); }
  .acts button { padding: .85em .4em; border-radius: .65em; font-size: 1.05em; display: flex; gap: .45em; align-items: center; justify-content: center; white-space: nowrap; }
  .acts ha-icon { --mdc-icon-size: 1.3em; color: var(--v-fg2); }
  .acts button.on { background: var(--v-surf2); font-weight: 600; } .acts button.on ha-icon { color: var(--v-acc); }
  .acts button.on.fire ha-icon { color: #f97316; } .acts button.on.pause ha-icon { color: var(--v-bad); }
  :host([noaspect]) .wrap { aspect-ratio: auto; }
  /* phones and narrow columns: fixed text size, stacked */
  @container (max-width: 600px) {
    .wrap { aspect-ratio: auto; font-size: 14px; padding: 18px; }
    .main { grid-template-columns: 1fr; gap: 18px; }
    .aq { font-size: 1.6em; text-align: center; } .aqs { text-align: center; margin-top: -.6em; }
    .mv { font-size: 2.3em; } .mets { gap: 8px; }
    .orb { width: 12em; height: 12em; } .onum { font-size: 4.4em; } .clock { font-size: 1.4em; }
    .met .pill { white-space: normal; font-size: .72em; padding: 4px 7px; line-height: 1.25; }
  }
</style>
<ha-card><div class="wrap">
  <div class="top"><div class="ttl" id="ttl"></div><span class="pill" id="mchip"></span><div class="clock" id="clock"></div></div>
  <div class="main">
    <div class="left">
      <div class="orb" id="orb"><button class="ob" id="minus" aria-label="-"><span>−</span></button><div class="onum" id="onum">–</div><button class="ob" id="plus" aria-label="+"><span>+</span></button><div class="osub" id="osub"></div></div>
      <div class="seg" id="seg">${["auto", "low", "normal", "high"].map((k) => `<button data-k="${k}"></button>`).join("")}</div>
    </div>
    <div class="right">
      <div class="aq" id="aq"></div>
      <div class="aqs" id="aqs"></div>
      <div class="mets">
        <div class="met" data-e="co2"><div class="lbl" id="l1"></div><div class="mv" id="v1"></div><div class="ms" id="s1"></div><span class="pill" id="p1"></span></div>
        <div class="met" data-e="extract_rh"><div class="lbl" id="l2"></div><div class="mv" id="v2"></div><div class="ms" id="s2"></div><span class="pill" id="p2"></span></div>
        <div class="met" data-e="extract_temp"><div class="lbl" id="l3"></div><div class="mv" id="v3"></div><div class="ms" id="s3"></div><span class="pill" id="p3"></span></div>
      </div>
      <div class="acts">
        <button id="aBoost"><ha-icon icon="mdi:rocket-launch"></ha-icon><span></span></button>
        <button id="aFire" class="fire"><ha-icon icon="mdi:fireplace"></ha-icon><span></span></button>
        <button id="aPause" class="pause"><ha-icon icon="mdi:pause"></ha-icon><span></span></button>
      </div>
    </div>
  </div>
</div></ha-card>`;
    this._root = root;
    const $ = (id) => root.getElementById(id); this.$ = $;
    const lv = () => (this._st("mode")?.state === "manual" ? this._num("manual_level") : this._num("supply_level")) ?? 1;
    $("minus").addEventListener("click", () => this._setLevel(Math.max(1, lv() - 1)));
    $("plus").addEventListener("click", () => this._setLevel(Math.min(10, lv() + 1)));
    root.querySelectorAll("#seg button").forEach((b) => b.addEventListener("click", () => {
      if (b.dataset.k === "auto") this._call("select", "select_option", "mode", { option: "auto" });
      else this._setLevel(this._presets()[b.dataset.k]);
    }));
    $("aBoost").addEventListener("click", () => this._call("switch", this._on("boost") ? "turn_off" : "turn_on", "boost"));
    $("aFire").addEventListener("click", () => this._call("switch", this._on("fireplace") ? "turn_off" : "turn_on", "fireplace"));
    $("aPause").addEventListener("click", () => {
      const running = this._on("power");
      if (running && !confirm(this._t("pause_confirm"))) return;
      this._call("switch", running ? "turn_off" : "turn_on", "power");
    });
    $("aq").addEventListener("click", () => this._moreInfo("co2"));
    root.querySelectorAll(".met").forEach((m) => m.addEventListener("click", () => this._moreInfo(m.dataset.e)));
    this._built = true;
  },
  _presets() { const p = this._config.presets || {}; return { low: p.low ?? 2, normal: p.normal ?? 5, high: p.high ?? 8 }; },

  _updatePanel() {
    if (!this._hass || !this.$) return;
    const $ = this.$, t = (k) => this._t(k);
    const ar = this._config.aspect || "16/9";
    (this._root.host).toggleAttribute("noaspect", ar === "auto"); this._root.host.toggleAttribute("fill", ar === "fill");
    if (ar !== "auto") this._root.querySelector(".wrap").style.setProperty("--ar", ar.replace(":", "/"));
    $("ttl").textContent = this._config.title || t("title");
    $("clock").textContent = this._config.show_clock === false ? "" : this._time();
    const mode = this._st("mode")?.state, running = this._st("power") ? this._on("power") : true;
    const sl = this._num("supply_level"), ml = this._num("manual_level");
    const cur = mode === "manual" ? ml : sl;
    $("onum").textContent = cur === null ? "–" : Math.round(cur);
    $("orb").classList.toggle("off", !running);
    $("orb").style.setProperty("--glow", running ? (0.25 + (cur || 0) * 0.075).toFixed(2) : 0);
    $("osub").textContent = !running ? t("off") : mode === "auto" ? t("auto") : t("manual");
    $("mchip").innerHTML = `<ha-icon icon="${mode === "auto" ? "mdi:fan-auto" : "mdi:tune-variant"}"></ha-icon>${esc(t(mode || "auto"))} · ${t("level_word")} ${sl ?? "–"}`
      + (this._on("preheater") ? ` · <span style="color:#f97316">${t("preheat")}</span>` : "");
    const pr = this._presets();
    {
      const near = mode === "manual" && ml !== null ? (ml <= (pr.low + pr.normal) / 2 ? "low" : ml < (pr.normal + pr.high) / 2 ? "normal" : "high") : null;
      this._root.querySelectorAll("#seg button").forEach((b) => {
        b.textContent = t(b.dataset.k);
        b.classList.toggle("on", b.dataset.k === "auto" ? mode === "auto" : b.dataset.k === near);
      });
    }
    const co2 = this._num("co2"), rh = this._num("extract_rh"), tco2 = this._num("target_co2"), trh = this._num("target_rh");
    const q = aqClass(co2, rh, tco2);
    $("aq").innerHTML = `${t("aq_is")} <b class="${CLS[q]}">${t(["aq_good", "aq_mod", "aq_bad"][q])}</b> ›`;
    $("aqs").textContent = `CO₂ ${co2 === null ? "–" : Math.round(co2)} ppm · ${t("rh").toLowerCase()} ${rh === null ? "–" : Math.round(rh)} %`;
    const cc = co2 === null ? "" : CLS[aqClass(co2, null, tco2)], rc = rh === null ? "" : CLS[aqClass(null, rh)];
    $("l1").textContent = t("co2"); $("v1").innerHTML = `<span class="${cc}">${co2 === null ? "–" : Math.round(co2)}</span><small>ppm</small>`;
    $("s1").textContent = tco2 === null ? "" : `${t("target")} ${Math.round(tco2)}`;
    $("l2").textContent = t("rh"); $("v2").innerHTML = `<span class="${rc}">${rh === null ? "–" : Math.round(rh)}</span><small>%</small>`;
    $("s2").textContent = trh === null ? "" : `${t("target")} ${Math.round(trh)}`;
    const it = this._num("extract_temp");
    $("l3").textContent = t("room_temp"); $("v3").innerHTML = `${it === null ? "–" : this._fmt(it)}<small>°C</small>`;
    $("s3").textContent = `${t("outdoor")} ${this._fmt(this._num("outside_temp"))} °C`;
    const eff = this._num("efficiency");
    $("p1").innerHTML = `${t("recovery")} <b>${eff === null ? "–" : Math.round(eff)} %</b>`;
    const due = this._on("filter_alert");
    $("p2").innerHTML = `${t("filter")} · <b class="${due ? "b" : ""}">${t(due ? "filter_due_short" : "filter_ok_short")}</b>`;
    const pw = this._config.entities.power_sensor && this._hass.states[this._config.entities.power_sensor];
    const pv = pw ? parseFloat(pw.state) : NaN;
    $("p3").innerHTML = pw ? `${t("power")} <b>${isNaN(pv) ? "–" : Math.round(pv)} ${esc(pw.attributes.unit_of_measurement)}</b>` : `${t("fan_in")} <b>${Math.round(this._num("supply_rpm") ?? 0)} rpm</b>`;
    const bo = this._on("boost"), fo = this._on("fireplace");
    $("aBoost").classList.toggle("on", bo); $("aBoost").querySelector("span").textContent = t("boost");
    $("aFire").classList.toggle("on", fo); $("aFire").querySelector("span").textContent = t("fireplace");
    $("aPause").classList.toggle("on", !running); $("aPause").querySelector("span").textContent = t(running ? "pause" : "resume");
    $("aPause").querySelector("ha-icon").setAttribute("icon", running ? "mdi:pause" : "mdi:play");
  },

  /* ---------------- display layout (wall screen overview) ---------------- */
  _buildDisplay() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `
<style>${V_THEME_CSS}
  /* 1em = 1/64 of the card width, 16:9 by default */
  .wrap { box-sizing: border-box; aspect-ratio: var(--ar, 16 / 9); font-size: calc(100cqw / 64); padding: 2.2em 2.8em 2.4em;
          display: grid; grid-template-rows: auto 1fr; gap: 1.2em; }
  :host([noaspect]) .wrap { aspect-ratio: auto; }
  .top { display: flex; align-items: center; gap: 1em; }
  .brand { flex: 1; font-size: 1.05em; letter-spacing: .02em; color: var(--v-fg2); }
  .brand b { color: var(--v-fg); font-weight: 600; }
  .wx { font-size: 1.3em; color: var(--v-fg); white-space: nowrap; }
  .main { display: grid; grid-template-columns: 1fr 1.55fr; gap: 3em; }
  .left { display: flex; flex-direction: column; justify-content: center; gap: .4em; min-width: 0; }
  .clock { font-size: 7.4em; font-weight: 300; line-height: 1; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
  .date { font-size: 1.15em; color: var(--v-fg2); margin-bottom: 1.6em; }
  .st { display: flex; align-items: center; gap: .55em; font-size: 1.7em; font-weight: 600; }
  .dot { width: .5em; height: .5em; border-radius: 50%; background: var(--v-good); flex: none; }
  .dot.m { background: var(--v-mod); } .dot.b { background: var(--v-bad); }
  .sts { color: var(--v-fg2); font-size: 1.05em; margin: .2em 0 .9em 1.15em; }
  .chips { display: flex; gap: .5em; flex-wrap: wrap; margin-left: 1.15em; }
  .chips .pill { font-size: .95em; }
  .btns { display: grid; grid-template-columns: repeat(3, auto); justify-content: start; gap: .7em; margin-top: 2.2em; }
  .btn { display: inline-flex; align-items: center; justify-content: center; gap: .5em; padding: .9em 1.15em; white-space: nowrap; border-radius: .8em; background: var(--v-surf); box-shadow: var(--v-shadow); font-size: 1.05em; }
  .btn ha-icon { --mdc-icon-size: 1.25em; color: var(--v-fg2); }
  .btn.on { background: var(--v-acc); color: #fff; } .btn.on ha-icon { color: #fff; }
  .right { display: grid; grid-template-columns: repeat(3, 1fr); grid-auto-rows: min-content; align-content: center; gap: .75em; min-width: 0; }
  .t { padding: .9em 1.1em; cursor: pointer; min-width: 0; }
  .t .lbl { font-size: .9em; }
  .tv { font-size: 2.6em; font-weight: 300; line-height: 1.1; margin-top: .15em; white-space: nowrap; }
  .tv small { font-size: .4em; color: var(--v-fg2); margin-left: .15em; }
  .ts { font-size: .85em; color: var(--v-fg2); margin-top: .25em; display: flex; align-items: center; gap: .4em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ts .dot { width: .6em; height: .6em; }
  .gauge { position: relative; height: .35em; border-radius: .2em; margin: .55em 0 .3em; background: linear-gradient(90deg, #22c55e 0 35%, #facc15 35% 60%, #f87171 60%); opacity: .9; }
  .gauge i { position: absolute; top: -.3em; width: .2em; height: .95em; border-radius: .1em; background: var(--v-fg); }
  .price { grid-column: 1 / -1; display: grid; grid-template-columns: auto 1fr; gap: 2em; align-items: stretch; }
  .phead { display: flex; justify-content: space-between; align-items: center; font-size: .85em; color: var(--v-fg2); margin-bottom: .5em; gap: 1em; }
  .phead b { color: var(--v-fg); font-weight: 600; }
  .bars { display: flex; align-items: flex-end; gap: .22em; height: 3.6em; }
  .bars i { flex: 1; border-radius: .15em .15em 0 0; background: var(--v-surf2); min-height: .2em; }
  .bars i.now { background: var(--v-fg); } .bars i.cheap { background: var(--v-good); }
  .ticks { display: flex; justify-content: space-between; font-size: .75em; color: var(--v-fg2); margin-top: .35em; }
  @container (max-width: 640px) {
    .wrap { aspect-ratio: auto; font-size: 13px; padding: 18px; }
    .main { grid-template-columns: 1fr; gap: 18px; }
    .clock { font-size: 5em; } .date { margin-bottom: .8em; } .btns { margin-top: 1.2em; }
    .right { grid-template-columns: repeat(2, 1fr); } .tv { font-size: 2.3em; }
    .price { grid-template-columns: 1fr; gap: .8em; }
  }
</style>
<ha-card><div class="wrap">
  <div class="top"><div class="brand" id="brand"><b></b></div><div class="wx" id="wx"></div></div>
  <div class="main">
    <div class="left">
      <div class="clock" id="clock"></div>
      <div class="date" id="date"></div>
      <div class="st"><span class="dot" id="sdot"></span><span id="stxt"></span></div>
      <div class="sts" id="sts"></div>
      <div class="chips" id="chips"></div>
      <div class="btns">
        <button class="btn" id="bBoost"><ha-icon icon="mdi:rocket-launch"></ha-icon><span></span></button>
        <button class="btn" id="bFire"><ha-icon icon="mdi:fireplace"></ha-icon><span></span></button>
        <button class="btn" id="bAuto"><ha-icon icon="mdi:fan-auto"></ha-icon><span></span></button>
      </div>
    </div>
    <div class="right" id="tiles">
      <div class="tile t" data-e="extract_temp"><div class="lbl" id="dl1"></div><div class="tv" id="dv1"></div><div class="ts" id="ds1"></div></div>
      <div class="tile t" data-e="outside_temp"><div class="lbl" id="dl2"></div><div class="tv" id="dv2"></div><div class="ts" id="ds2"></div></div>
      <div class="tile t" data-e="co2"><div class="lbl" id="dl3"></div><div class="tv" id="dv3"></div><div class="ts" id="ds3"></div></div>
      <div class="tile t" data-e="extract_rh"><div class="lbl" id="dl4"></div><div class="tv" id="dv4"></div><div class="ts" id="ds4"></div></div>
      <div class="tile t" data-e="voc" id="tVoc"><div class="lbl" id="dl5"></div><div class="tv" id="dv5"></div><div class="gauge"><i id="dg5"></i></div><div class="ts" id="ds5"></div></div>
      <div class="tile t" id="t6"><div class="lbl" id="dl6"></div><div class="tv" id="dv6"></div><div class="ts" id="ds6"></div></div>
      <div class="tile t price" id="tPrice" data-e="price_sensor">
        <div><div class="lbl" id="plbl"></div><div class="tv" id="pv"></div><div class="ts" id="pavg"></div></div>
        <div><div class="phead"><span id="pcheap"></span><span id="pnext"></span></div><div class="bars" id="bars"></div><div class="ticks" id="ticks"></div></div>
      </div>
    </div>
  </div>
</div></ha-card>`;
    this._root = root;
    const $ = (id) => root.getElementById(id); this.$ = $;
    $("bBoost").addEventListener("click", () => this._call("switch", this._on("boost") ? "turn_off" : "turn_on", "boost"));
    $("bFire").addEventListener("click", () => this._call("switch", this._on("fireplace") ? "turn_off" : "turn_on", "fireplace"));
    $("bAuto").addEventListener("click", () => this._call("select", "select_option", "mode", { option: this._st("mode")?.state === "auto" ? "manual" : "auto" }));
    root.querySelectorAll(".t[data-e]").forEach((el) => el.addEventListener("click", () => {
      const e = el.dataset.e;
      if (e === "price_sensor" || e === "voc" || e === "pm25") this._moreInfoId(this._config.entities[e]); else this._moreInfo(e);
    }));
    $("t6").addEventListener("click", () => this._moreInfoId(this._config.entities.pm25 || this._config.entities.efficiency));
    $("wx").addEventListener("click", () => this._moreInfoId(this._config.entities.weather));
    this._built = true;
  },
  _moreInfoId(entityId) { if (entityId) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId } })); },

  _forecast() {
    const id = this._config.entities.weather;
    if (!id || !this._hass?.callWS) return null;
    const now = Date.now();
    if (!this._fcAt || now - this._fcAt > 30 * 60000) {
      this._fcAt = now;
      this._hass.callWS({ type: "call_service", domain: "weather", service: "get_forecasts", service_data: { type: "daily" }, target: { entity_id: id }, return_response: true })
        .then((r) => { this._fc = r?.response?.[id]?.forecast?.[0] || null; this._update(); }).catch(() => { this._fc = null; });
    }
    return this._fc || null;
  },

  _priceInfo() {
    const s = this._config.entities.price_sensor && this._hass.states[this._config.entities.price_sensor];
    if (!s) return null;
    const unit = s.attributes.unit_of_measurement || "";
    const cents = s.attributes.price_in_cents === true || (!/EUR|€/i.test(unit) && /^(c|s|snt|sent)/i.test(unit));
    const k = cents ? 1 : 100;
    const raw = [...(s.attributes.raw_today || []), ...(s.attributes.raw_tomorrow || [])];
    const now = Date.now();
    const hours = new Map();
    for (const r of raw) {
      const t = new Date(r.start).getTime(); if (isNaN(t) || r.value === null) continue;
      const h = Math.floor(t / 3600000);
      if ((h + 1) * 3600000 <= now) continue;
      const a = hours.get(h) || [0, 0]; a[0] += r.value * k; a[1]++; hours.set(h, a);
    }
    const list = [...hours.entries()].sort((a, b) => a[0] - b[0]).slice(0, 24).map(([h, [sum, n]]) => ({ h, v: sum / n }));
    const cur = parseFloat(s.state) * k;
    const avg = list.length ? list.reduce((a, b) => a + b.v, 0) / list.length : null;
    let best = null;
    for (let i = 0; i + 3 <= list.length; i++) {
      const v = (list[i].v + list[i + 1].v + list[i + 2].v) / 3;
      if (!best || v < best.v) best = { i, v };
    }
    return { cur: isNaN(cur) ? null : cur, avg, list, best };
  },

  _updateDisplay() {
    if (!this._hass || !this.$) return;
    const $ = this.$, t = (k) => this._t(k), lang = this._config.language || this._hass?.locale?.language || "et";
    const ar = this._config.aspect || "16/9";
    this._root.host.toggleAttribute("noaspect", ar === "auto"); this._root.host.toggleAttribute("fill", ar === "fill");
    if (ar !== "auto") this._root.querySelector(".wrap").style.setProperty("--ar", ar.replace(":", "/"));
    $("brand").querySelector("b").textContent = this._config.title || t("home");
    $("clock").textContent = this._time();
    const ds = new Date().toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });
    $("date").textContent = ds.charAt(0).toUpperCase() + ds.slice(1);

    // weather
    const w = this._config.entities.weather && this._hass.states[this._config.entities.weather];
    if (w) {
      const cond = (lang.startsWith("et") && WX_ET[w.state]) || (this._hass.formatEntityState ? this._hass.formatEntityState(w) : w.state);
      $("wx").textContent = `${this._fmt(w.attributes.temperature, 0)}° · ${String(cond).toLowerCase()}`;
    } else $("wx").textContent = "";
    const fc = this._forecast();

    // status
    const co2 = this._num("co2"), rh = this._num("extract_rh"), tco2 = this._num("target_co2"), trh = this._num("target_rh");
    const running = this._st("power") ? this._on("power") : true;
    const issues = [];
    if (this._on("fault")) issues.push([2, t("fault")]);
    if (!running) issues.push([1, t("off")]);
    if (this._on("filter_alert")) issues.push([1, `${t("filter")} – ${t("filter_due_short")}`]);
    if (co2 !== null && co2 > 1200) issues.push([2, `CO₂ ${Math.round(co2)} ppm`]);
    else if (co2 !== null && tco2 !== null && co2 > tco2) issues.push([1, `CO₂ ${Math.round(co2)} ppm`]);
    if (rh !== null && rh > 70) issues.push([1, `${t("rh")} ${Math.round(rh)} %`]);
    const lvl = issues.reduce((m, i) => Math.max(m, i[0]), 0);
    $("sdot").className = `dot ${["", "m", "b"][lvl]}`;
    $("stxt").textContent = issues.length ? t("issues") : t("all_ok");
    const q = aqClass(co2, rh, tco2);
    $("sts").textContent = issues.length ? issues.map((i) => i[1]).join(" · ") : `${t("aq_is")} ${t(["aq_good", "aq_mod", "aq_bad"][q])}`;
    const mode = this._st("mode")?.state, sl = this._num("supply_level");
    const eff = this._num("efficiency");
    const bo = this._on("boost"), fo = this._on("fireplace");
    $("chips").innerHTML = `<span class="pill"><ha-icon icon="${mode === "auto" ? "mdi:fan-auto" : "mdi:tune-variant"}"></ha-icon>${esc(t(mode || "auto"))} ${sl ?? "–"}</span>`
      + (this._on("preheater") ? `<span class="pill" style="color:#f97316"><ha-icon icon="mdi:heating-coil"></ha-icon>${t("preheat")}</span>` : "")
      + (bo ? `<span class="pill"><ha-icon icon="mdi:rocket-launch"></ha-icon>${t("boost")}</span>` : "") + (fo ? `<span class="pill"><ha-icon icon="mdi:fireplace"></ha-icon>${t("fireplace")}</span>` : "");
    $("bBoost").classList.toggle("on", bo); $("bBoost").querySelector("span").textContent = t("boost");
    $("bFire").classList.toggle("on", fo); $("bFire").querySelector("span").textContent = t("fireplace");
    $("bAuto").classList.toggle("on", mode === "auto"); $("bAuto").querySelector("span").textContent = t("auto");

    // tiles
    const rate = (c) => `<span class="dot ${CLS[c]}"></span>${t(["good", "moderate", "poor"][c])}`;
    const it = this._num("extract_temp"), ot = this._num("outside_temp");
    $("dl1").textContent = t("indoor"); $("dv1").innerHTML = `${this._fmt(it)}°`;
    $("ds1").textContent = `${t("rh")} ${rh === null ? "–" : Math.round(rh)} %`;
    $("dl2").textContent = t("outdoor"); $("dv2").innerHTML = `${this._fmt(ot)}°`;
    $("ds2").textContent = fc && fc.templow !== undefined ? `${t("today")} ${this._fmt(fc.templow, 0)}° … ${this._fmt(fc.temperature, 0)}°` : `${t("rh")} ${this._fmt(this._num("outside_rh"), 0)} %`;
    $("dl3").innerHTML = `${t("co2")} <small>ppm</small>`; $("dv3").textContent = co2 === null ? "–" : Math.round(co2);
    $("ds3").innerHTML = co2 === null ? "" : rate(aqClass(co2, null, tco2));
    $("dl4").textContent = `${t("rh")} %`; $("dv4").textContent = rh === null ? "–" : Math.round(rh);
    $("ds4").innerHTML = rh === null ? "" : rate(aqClass(null, rh)) + (trh !== null ? ` · ${t("target")} ${Math.round(trh)}` : "");
    const vocId = this._config.entities.voc, voc = vocId && this._hass.states[vocId] ? parseFloat(this._hass.states[vocId].state) : NaN;
    $("tVoc").style.display = isNaN(voc) ? "none" : "";
    if (!isNaN(voc)) {
      $("dl5").textContent = t("voc"); $("dv5").textContent = Math.round(voc);
      $("dg5").style.left = `calc(${Math.max(0, Math.min(100, voc / 5))}% - .1em)`;
      const vc = voc <= 150 ? 0 : voc <= 250 ? 1 : 2;
      $("ds5").innerHTML = `${rate(vc)} · ${t("typical")} 100`;
    }
    const pmId = this._config.entities.pm25, pm = pmId && this._hass.states[pmId] ? parseFloat(this._hass.states[pmId].state) : NaN;
    if (!isNaN(pm)) {
      $("dl6").innerHTML = `${t("pm25")} <small>µg/m³</small>`; $("dv6").textContent = Math.round(pm);
      $("ds6").innerHTML = rate(pm <= 10 ? 0 : pm <= 25 ? 1 : 2);
    } else {
      $("dl6").textContent = t("recovery"); $("dv6").innerHTML = `${eff === null ? "–" : Math.round(eff)}<small>%</small>`;
      $("ds6").textContent = `${t("fan_in")} ${Math.round(this._num("supply_rpm") ?? 0)} rpm`;
    }

    // electricity price
    const p = this._priceInfo();
    $("tPrice").style.display = p ? "" : "none";
    if (p) {
      const f = (v) => (v === null ? "–" : this._fmt(v, 1));
      $("plbl").textContent = t("price_now"); $("pv").innerHTML = `${f(p.cur)}<small>${t("cents_kwh")}</small>`;
      $("pavg").textContent = p.avg === null ? "" : `${t("avg24")} ${f(p.avg)}`;
      const hh = (h) => String(new Date(h * 3600000).getHours()).padStart(2, "0");
      $("pcheap").innerHTML = p.best ? `<span class="dot"></span> ${t("cheapest")} <b>${hh(p.list[p.best.i].h)}–${hh(p.list[p.best.i].h + 3)}</b> · ${f(p.best.v)} ${t("cents")}` : "";
      $("pnext").textContent = t("next24");
      const max = Math.max(...p.list.map((x) => x.v), 0.01), min = Math.min(0, ...p.list.map((x) => x.v));
      $("bars").innerHTML = p.list.map((x, i) => `<i class="${i === 0 ? "now" : p.best && i >= p.best.i && i < p.best.i + 3 ? "cheap" : ""}" style="height:${Math.max(4, ((x.v - min) / (max - min)) * 100)}%" title="${hh(x.h)}: ${f(x.v)}"></i>`).join("");
      const tk = p.list.filter((x, i) => i === 0 || i % 6 === 0).map((x, i) => (i === 0 ? t("now") : hh(x.h)));
      $("ticks").innerHTML = tk.map((x) => `<span>${x}</span>`).join("");
    }
  },
});

// The integration loads this file itself; an old dashboard resource may load it a second time.
if (!customElements.get("airobot-vent-card")) {
  customElements.define("airobot-vent-card", AirobotVentCard);
  window.airobotVentCardVersion = CARD_VERSION;
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "airobot-vent-card", name: "Airobot ventilation", description: "Schematic + controls for Airobot ventilation unit", preview: true });
} else if (window.airobotVentCardVersion !== CARD_VERSION) {
  // Another copy got here first, most likely a leftover from before 0.6.0.
  console.warn(
    `Airobot ventilation card: an older copy (${window.airobotVentCardVersion || "0.5.x or older"}) is loaded instead of v${CARD_VERSION}. ` +
    "Remove the /local/airobot-vent-card.js dashboard resource (Settings > Dashboards > Resources), " +
    "delete <config>/www/airobot-vent-card.js and reload the page."
  );
}
console.info(`%c AIROBOT-VENT-CARD %c v${CARD_VERSION} `, "background:#0ea5e9;color:#fff;border-radius:3px 0 0 3px", "background:#334155;color:#fff;border-radius:0 3px 3px 0");
