import {
  searchBuses,
  testBackendConnection,
  saveJourney,
  getCurrentUser,
  validateInventorySearch
} from "./backend.js?v=15";

// ==========================================
// BUSLENS V6 - SEARCH CONTROLLER
// Provider + database + demo result separation
// ==========================================

const $ = selector => document.querySelector(selector);

let allBuses = [];
let filteredBuses = [];
let comparedBuses = [];
let searchInProgress = false;
let demoMode = false;
let demoPreviewAvailable = false;

const form = $("#searchForm") || $("form");
const fromInput = $("#fromCity") || $("#from");
const toInput = $("#toCity") || $("#to");
const dateInput = $("#journeyDate") || $("#travelDate") || $("#date");

const resultsBox =
  $("#busResults") ||
  $("#results") ||
  $("#searchResults") ||
  $("#resultsContainer");

// Keep journey dates valid and make the route swap a one-tap action.
if (dateInput) {
  const localToday = new Date();
  const localDate = [
    localToday.getFullYear(),
    String(localToday.getMonth() + 1).padStart(2, "0"),
    String(localToday.getDate()).padStart(2, "0")
  ].join("-");
  dateInput.min = localDate;
}
$("#blSwapRoute")?.addEventListener("click", () => {
  if (!fromInput || !toInput) return;
  const currentFrom = fromInput.value;
  fromInput.value = toInput.value;
  toInput.value = currentFrom;
  fromInput.dispatchEvent(new Event("change", { bubbles: true }));
  toInput.dispatchEvent(new Event("change", { bubbles: true }));
  fromInput.focus();
});

// ==========================================
// DEMO PREVIEW SWITCH — markup lives in index.html
// ==========================================
const demoToggle = $("#blDemoMode");
if (demoToggle) {
  demoToggle.checked = false;
  demoToggle.addEventListener("change", event => {
    demoMode = Boolean(event.target.checked);
    if (fromInput?.value?.trim() && toInput?.value?.trim() && dateInput?.value) {
      form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    } else if (resultsBox) {
      resultsBox.innerHTML = demoMode
        ? '<div class="bl-empty"><p>Demo preview is on. Enter a route and travel date, then select Find my bus to view fictional sample listings.</p></div>'
        : "";
    }
  });
}

// ==========================================
// STYLES
// ==========================================

const style = document.createElement("style");

style.textContent = `
.buslens-filter-panel {
  background: var(--card, #fff);
  color: var(--text, #172033);
  border: 1px solid #dce3ee;
  border-radius: 18px;
  padding: 18px;
  margin: 18px 0;
  box-shadow: 0 8px 28px rgba(20,40,80,.07);
}
.buslens-filter-panel h3 { margin: 0 0 14px; font-size: 20px; }
.buslens-filter-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit,minmax(140px,1fr));
  gap: 14px;
}
.buslens-filter-panel label {
  display: flex;
  flex-direction: column;
  gap: 7px;
  font-size: 13px;
  font-weight: 600;
}
.buslens-filter-panel input,
.buslens-filter-panel select {
  width: 100%;
  box-sizing: border-box;
  padding: 11px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #172033;
}
.buslens-filter-panel .bl-check { flex-direction: row; align-items: center; }
.buslens-filter-panel .bl-check input { width: auto; }
.bl-filter-actions { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 16px; }
.bl-filter-actions button {
  padding: 11px 18px;
  border-radius: 10px;
  border: none;
  cursor: pointer;
  font-weight: 700;
}
.bl-apply { background: #164ee8; color: white; }
.bl-clear { background: #e8edf5; color: #172033; }
.bl-filter-count { color: #64748b; margin: 12px 0; font-size: 13px; }
.bl-bus-card {
  background: var(--card, #fff);
  color: var(--text, #172033);
  border: 1px solid #e0e6ef;
  border-radius: 18px;
  padding: 18px;
  margin: 14px 0;
  box-shadow: 0 5px 20px rgba(20,40,80,.05);
}
.bl-bus-card h3 { margin: 0 0 10px; font-size: 18px; }
.bl-card-route { font-size: 15px; margin: 12px 0; }
.bl-card-schedule {
  display: grid;
  grid-template-columns: minmax(0,1fr) auto minmax(0,1fr);
  align-items: center;
  gap: 10px;
  padding: 13px;
  margin: 12px 0;
  border-radius: 13px;
  background: rgba(100,116,139,.08);
}
.bl-card-schedule strong { display: block; font-size: 17px; }
.bl-card-schedule small { display: block; color: #64748b; font-size: 11px; margin-top: 3px; }
.bl-card-schedule .bl-schedule-duration { text-align: center; color: #64748b; font-size: 11px; }
.bl-card-details { display: flex; flex-wrap: wrap; gap: 8px 16px; margin: 12px 0; }
.bl-card-details span { font-size: 13px; color: var(--text, #172033); }
.bl-card-footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.bl-bus-meta { overflow-wrap: anywhere; }
#busResults, #results, #searchResults, #resultsContainer { scroll-margin-top: 96px; }
#blSearchStatus { overflow-wrap: anywhere; }
@media(max-width:480px) {
  .bl-card-schedule { gap: 6px; padding: 11px 8px; }
  .bl-card-schedule strong { font-size: 15px; }
  .bl-card-schedule .bl-schedule-duration { font-size: 10px; }
  .bl-card-details { gap: 8px 12px; }
  .bl-card-footer { align-items: flex-start; flex-direction: column; }
  .bl-bus-price { font-size: 22px; }
}
.bl-bus-price { font-size: 23px; font-weight: 800; color: #1555db; }
.bl-price-status { display: inline-block; margin-top: 3px; font-size: 11px; font-weight: 700; color: #8a5200; background: #fff4d6; border: 1px solid #f0d99a; border-radius: 6px; padding: 3px 6px; }
.bl-price-status.is-verified { color: #166534; background: #ecfdf3; border-color: #bbf7d0; }
.bl-bus-meta { color: #64748b; font-size: 13px; }
.bl-demo-warning {
  color: #92400e;
  background: #fff3cd;
  border: 1px solid #f2d28b;
  border-radius: 9px;
  padding: 9px 11px;
  font-size: 12px;
  font-weight: 800;
  margin-top: 10px;
}
.bl-source-label {
  display: inline-block;
  margin: 8px 0;
  padding: 7px 9px;
  border-radius: 8px;
  background: #edf2f7;
  color: #334155;
  font-size: 11px;
  font-weight: 800;
}
.bl-save-journey {
  margin-top: 12px;
  padding: 10px 14px;
  border: 0;
  border-radius: 9px;
  background: #164ee8;
  color: white;
  font-weight: 700;
  cursor: pointer;
}
.bl-card-actions { display:flex; flex-direction:column; align-items:flex-start; gap:8px; margin-top:10px; }\n.bl-card-actions .bl-details-btn,.bl-card-actions .bl-compare-btn { margin:0; }\n.bl-compare-btn { margin:0; padding:10px 14px; border:1px solid #0f9d68; border-radius:9px; background:transparent; color:#087c51; font-weight:800; cursor:pointer; }
.bl-compare-btn[aria-pressed="true"] { background:#0f9d68; color:#fff; }
.bl-compare-panel { background:var(--card,#fff); color:var(--text,#172033); border:1px solid #b8c9e5; border-radius:16px; padding:16px; margin:16px 0; overflow-x:auto; }
.bl-compare-panel h3 { margin:0 0 8px; }
.bl-compare-panel p { font-size:12px; color:#64748b; }
.bl-compare-table { width:100%; border-collapse:collapse; min-width:480px; font-size:13px; }
.bl-compare-table th,.bl-compare-table td { text-align:left; padding:10px; border-bottom:1px solid #dce3ee; vertical-align:top; }
.bl-compare-table th { font-weight:800; }
.bl-compare-actions { display:flex; gap:8px; flex-wrap:wrap; margin-top:12px; }
.bl-compare-actions button { padding:9px 12px; border:1px solid #cbd5e1; border-radius:8px; background:var(--surface2,#f0f4fa); color:var(--text,#172033); font-weight:700; }
.bl-save-journey:disabled {
  opacity: .65;
  cursor: not-allowed;
}

.bl-book-now {
  display: inline-block;
  margin: 12px 0 0 8px;
  padding: 11px 18px;
  border-radius: 9px;
  background: #0f9d68;
  color: #fff;
  text-decoration: none;
  font-weight: 700;
}
.bl-book-now:hover {
  background: #087c51;
}
.bl-details-btn { margin:10px 0 0; padding:10px 14px; border:1px solid #2563eb; border-radius:9px; background:transparent; color:#2563eb; font-weight:700; cursor:pointer; }
#blJourneyDetails { display:none; position:fixed; inset:0; z-index:100000; padding:16px; background:rgba(7,18,36,.76); backdrop-filter:blur(9px); align-items:center; justify-content:center; overflow-y:auto; }
#blJourneyDetails.open { display:flex; }
#blJourneyDetails .bl-details-panel { width:100%; max-width:520px; max-height:90vh; overflow-y:auto; box-sizing:border-box; padding:25px; border:1px solid var(--line,#e0e7f1); border-radius:24px; background:var(--surface,#fff); color:var(--text,#172033); box-shadow:0 28px 90px rgba(0,0,0,.28); }
#blJourneyDetails #blDetailsTitle{font-size:22px;letter-spacing:-.65px;margin:2px 0 19px}
#blJourneyDetails .bl-details-close { float:right; padding:9px 13px; border:1px solid var(--line,#e0e7f1); border-radius:11px; background:var(--surface2,#f0f4fa); color:var(--text,#172033); font-size:12px;font-weight:800;cursor:pointer; }
#blJourneyDetails .bl-details-summary{padding:19px!important;margin:0 0 20px!important;border:1px solid var(--line,#e0e7f1)!important;border-radius:19px!important;background:linear-gradient(145deg,var(--surface2,#f0f4fa),var(--surface,#fff))!important}
#blJourneyDetails .bl-details-timeline{display:grid;grid-template-columns:minmax(0,1fr) minmax(88px,.8fr) minmax(0,1fr);gap:9px;align-items:start;margin-top:22px!important}
#blJourneyDetails .bl-details-timeline>div{min-width:0}
#blJourneyDetails .bl-details-timeline strong{font-size:clamp(16px,4vw,21px)!important;letter-spacing:-.45px}
#blJourneyDetails .bl-details-timeline span{font-size:9px!important;letter-spacing:.08em}
#blJourneyDetails .bl-details-timeline .bl-route-track{height:12px;margin-top:6px;border-color:var(--muted,#8a98ad)}
#blJourneyDetails .bl-route-track:before,#blJourneyDetails .bl-route-track:after{background:var(--surface2,#f0f4fa)}
#blJourneyDetails .bl-details-row{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);align-items:start;gap:14px;padding:12px 2px;border-bottom:1px solid var(--line,#e0e7f1);font-size:12px}
#blJourneyDetails .bl-details-row span:first-child{color:var(--muted,#687790);font-weight:650}
#blJourneyDetails .bl-details-row strong{text-align:right;overflow-wrap:anywhere;font-weight:800}
#blJourneyDetails .bl-details-row:nth-of-type(odd){background:transparent}
#blJourneyDetails .bl-demo-warning{padding:13px 14px;border:1px solid #f0d99a;border-radius:13px;background:#fff8e5;color:#75551a;font-size:11px;line-height:1.6}
@media(max-width:480px){#blJourneyDetails{padding:10px}#blJourneyDetails .bl-details-panel{padding:18px;border-radius:20px}#blJourneyDetails .bl-details-timeline{grid-template-columns:minmax(0,1fr) 76px minmax(0,1fr);gap:5px}#blJourneyDetails .bl-details-row{gap:8px;font-size:11px}}
.bl-empty {
  padding: 24px;
  text-align: center;
  border-radius: 16px;
  background: var(--card, #fff);
  border: 1px solid #e0e6ef;
}
.bl-search-loading { text-align: center; padding: 25px; font-weight: 600; }
.bl-search-status {
  padding: 12px 14px;
  margin: 12px 0;
  border-radius: 10px;
  background: #edf2f7;
  color: #334155;
  font-size: 13px;
}
@media(max-width:480px) {
  .buslens-filter-panel { padding: 14px; }
  .bl-bus-card { padding: 14px; }
}
 
/* BusLens premium search-result cards */
.bl-bus-card{
  position:relative;
  overflow:hidden;
  padding:22px;
  margin:18px 0;
  border:1px solid var(--line,#e0e7f1);
  border-radius:22px;
  background:var(--surface,#fff);
  color:var(--text,#17243d);
  box-shadow:0 12px 34px rgba(17,39,72,.075);
  transition:transform .22s ease,box-shadow .22s ease,border-color .22s ease;
}
.bl-bus-card:hover{transform:translateY(-3px);border-color:#9bb8e8;box-shadow:0 18px 42px rgba(17,39,72,.12)}
.bl-card-head{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding-bottom:15px;border-bottom:1px solid var(--line,#e0e7f1)}
.bl-operator-block{min-width:0}
.bl-operator-kicker{display:block;color:var(--muted,#687790);font-size:9px;font-weight:950;letter-spacing:1.2px;margin-bottom:3px}
.bl-bus-card .bl-card-head h3{margin:0;font-size:19px;letter-spacing:-.35px;overflow-wrap:anywhere}
.bl-card-head .bl-source-label,.bl-card-head .bl-demo-warning{margin:0;max-width:100%;font-size:9px;line-height:1.45}
.bl-card-route{margin:17px 0 10px!important;font-size:14px;color:var(--muted,#687790)}
.bl-card-route strong{color:var(--text,#17243d);font-size:16px}
.bl-card-schedule{padding:18px 16px;margin:12px 0;border:1px solid var(--line,#e0e7f1);border-radius:16px;background:var(--surface2,#f0f4fa)}
.bl-card-schedule strong{font-size:21px;letter-spacing:-.4px;color:var(--text,#17243d)}
.bl-card-schedule .bl-schedule-duration{min-width:90px;color:var(--muted,#687790);font-weight:800;display:flex;flex-direction:column;align-items:center;gap:5px}
.bl-card-schedule .bl-schedule-duration:before{content:none}
.bl-route-track{position:relative;display:block;width:100%;height:12px;border-top:1.5px solid var(--muted,#8a98ad);margin:5px 0 0}
.bl-route-track:before,.bl-route-track:after{content:"";position:absolute;top:-4px;width:6px;height:6px;border:1.5px solid var(--muted,#8a98ad);border-radius:50%;background:var(--surface2,#f0f4fa)}
.bl-route-track:before{left:0}.bl-route-track:after{right:0}
.bl-route-track i{position:absolute;left:50%;top:-4px;width:7px;height:7px;border-radius:50%;background:#16865d;transform:translateX(-50%)}
.bl-card-schedule .bl-schedule-duration strong{font-size:12px;letter-spacing:0;color:var(--muted,#687790)}
.bl-card-schedule .bl-schedule-duration small{font-size:9px}
.bl-schedule-point{min-width:0}
.bl-schedule-arrival{text-align:right}
.bl-demo-warning{letter-spacing:.2px}
.bl-card-head .bl-operator-kicker{line-height:1.5}
@media(max-width:560px){
 .bl-card-schedule .bl-schedule-duration{min-width:66px}
 .bl-route-track{margin-top:4px}
}
.bl-card-details{gap:8px;margin:14px 0}
.bl-card-details span{display:inline-flex;align-items:center;gap:5px;padding:7px 10px;border:1px solid var(--line,#e0e7f1);border-radius:30px;background:var(--surface2,#f0f4fa);font-size:11px;font-weight:750}
.bl-card-actions{flex-direction:row;flex-wrap:wrap;gap:8px;margin:15px 0}
.bl-details-btn,.bl-compare-btn{min-height:40px;padding:9px 13px;border-radius:11px;font-size:11px}
.bl-card-footer{align-items:center;padding-top:15px;border-top:1px solid var(--line,#e0e7f1)}
.bl-bus-price{font-size:28px;font-weight:950;letter-spacing:-.8px;color:#1456c5}
.dark .bl-bus-price{color:#8bb5ff}
.bl-price-status{margin-top:5px;border-radius:20px;padding:5px 9px;font-size:9px}
.bl-fare-intelligence{margin:18px 0;padding:20px;border:1px solid var(--line,#e0e7f1);border-radius:20px;background:linear-gradient(135deg,var(--surface,#fff),var(--surface2,#f0f4fa));box-shadow:0 10px 28px rgba(17,39,72,.055)}.bl-fare-intelligence-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;flex-wrap:wrap}.bl-fare-intelligence-kicker{font-size:9px;font-weight:950;letter-spacing:1.25px;color:#16865d}.bl-fare-intelligence-head h3{margin:5px 0 3px;font-size:18px;letter-spacing:-.4px;color:var(--text,#17243d)}.bl-fare-intelligence-head p{margin:0;color:var(--muted,#687790);font-size:11px}.bl-fare-intelligence-tag{padding:6px 9px;border:1px solid var(--line,#dce3ee);border-radius:20px;background:var(--surface,#fff);color:var(--muted,#687790);font-size:8px;font-weight:900;letter-spacing:.6px}.bl-fare-intelligence-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:16px}.bl-fare-insight{min-width:0;padding:13px;border:1px solid var(--line,#e0e7f1);border-radius:14px;background:var(--surface,#fff)}.bl-fare-insight>span,.bl-fare-insight small{display:block;color:var(--muted,#687790);font-size:10px}.bl-fare-insight strong{display:block;margin:5px 0;font-size:clamp(18px,3vw,24px);line-height:1.2;letter-spacing:-.6px;color:var(--text,#17243d);overflow-wrap:anywhere}.bl-fare-insight small{overflow-wrap:anywhere}.bl-fare-intelligence-note{margin:12px 0 0;color:var(--muted,#687790);font-size:10px;line-height:1.55}@media(max-width:560px){.bl-fare-intelligence{padding:15px;border-radius:17px}.bl-fare-intelligence-grid{grid-template-columns:1fr;gap:8px}.bl-fare-insight{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:3px 10px;padding:11px}.bl-fare-insight>span{grid-column:1}.bl-fare-insight strong{grid-column:2;grid-row:1/3;text-align:right;font-size:19px}.bl-fare-insight small{grid-column:1}}
.bl-fare-breakdown{margin-top:10px;color:var(--muted,#687790);font-size:11px}
.bl-fare-breakdown summary{cursor:pointer;font-weight:850;color:var(--text,#17243d)}
.bl-fare-breakdown>div{display:flex;justify-content:space-between;gap:18px;padding:6px 0;border-bottom:1px solid var(--line,#e0e7f1)}
.bl-fare-breakdown p{font-size:10px;line-height:1.5}
.bl-card-footer .bl-save-journey,.bl-card-footer .bl-book-now,.bl-card-footer .bl-favourite-route{margin:5px 4px 5px 0;padding:10px 13px;border-radius:11px;font-size:11px}
.bl-bus-meta{margin:12px 0 0;font-size:10px;color:var(--muted,#687790)}
@media(max-width:560px){
 .bl-bus-card{padding:16px;border-radius:18px}
 .bl-card-head{align-items:flex-start}
 .bl-card-head .bl-source-label,.bl-card-head .bl-demo-warning{max-width:100%}
 .bl-card-schedule{padding:14px 9px;gap:5px}
 .bl-card-schedule strong{font-size:16px}
 .bl-card-schedule .bl-schedule-duration{min-width:68px;font-size:9px}
 .bl-card-route strong{font-size:14px}
 .bl-card-footer{align-items:flex-start;flex-direction:column}
 .bl-card-footer>div{width:100%}
 .bl-card-actions{flex-direction:row}
}


/* Helpful empty state and explicit demo preview action */
.bl-no-live-results{padding:30px 20px}
.bl-empty-icon{font-size:34px;margin-bottom:8px}
.bl-no-live-results h3{font-size:21px;margin:4px 0 8px;color:var(--text,#17243d)}
.bl-no-live-results>p{max-width:540px;margin:0 auto;color:var(--muted,#687790);font-size:13px;line-height:1.6}
.bl-demo-preview-note{display:grid;gap:7px;max-width:420px;margin:18px auto 0;padding:15px;border:1px solid #e9d29a;border-radius:14px;background:#fff8e7;color:#674a14;text-align:left}
.bl-demo-preview-note strong{font-size:13px}
.bl-demo-preview-note span{font-size:11px;line-height:1.5}
.bl-demo-preview-note button{margin-top:4px;padding:11px 14px;border:0;border-radius:10px;background:#174f9f;color:#fff;font-weight:850;font-size:12px;cursor:pointer}
.dark .bl-demo-preview-note{background:#332b1b;border-color:#66502b;color:#ffe8b5}
.dark .bl-demo-preview-note button{background:#3979d8}


/* Premium search-result cards */
.bl-bus-card{
  position:relative;overflow:hidden;
  border:1px solid var(--line,#e2e8f0);
  border-radius:22px;padding:20px;
  background:linear-gradient(155deg,var(--card,#fff) 0%,var(--surface,#fff) 100%);
  box-shadow:0 8px 28px rgba(15,35,65,.055);
  transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease;
}
.bl-bus-card:before{content:"";position:absolute;inset:0 auto 0 0;width:3px;background:linear-gradient(180deg,#16865d,#8cc8a9);opacity:.85}
.bl-bus-card:hover{transform:translateY(-2px);border-color:rgba(22,134,93,.34);box-shadow:0 16px 38px rgba(15,35,65,.10)}
.bl-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;flex-wrap:wrap}
.bl-operator-block{min-width:0;flex:1}
.bl-operator-kicker{display:block;margin-bottom:5px;color:var(--muted,#718096);font-size:9px;font-weight:850;letter-spacing:.13em}
.bl-bus-card .bl-operator-block h3{margin:0;font-size:19px;font-weight:800;letter-spacing:-.45px;line-height:1.25}
.bl-source-label{margin:0;padding:7px 10px;border-radius:999px;background:rgba(22,134,93,.09);border:1px solid rgba(22,134,93,.16);color:#14734f;font-size:9px;letter-spacing:.045em}
.bl-demo-warning{margin:0;max-width:100%;border-radius:11px;font-size:10px;letter-spacing:.02em}
.bl-card-route{margin:15px 0 10px;font-size:12px;color:var(--muted,#718096);font-weight:650;letter-spacing:.01em}
.bl-card-route strong{color:var(--text,#172033);font-size:13px;font-weight:800}
.bl-card-schedule{padding:17px 15px;margin:0 0 13px;border:1px solid var(--line,#e6ebf2);border-radius:16px;background:var(--surface2,#f5f7fa)}
.bl-card-schedule strong{font-size:20px;letter-spacing:-.55px;font-weight:850}
.bl-card-schedule small{font-size:9px;font-weight:800;letter-spacing:.10em;color:var(--muted,#718096)}
.bl-card-schedule .bl-schedule-duration{min-width:94px;font-size:10px;font-weight:750}
.bl-route-track{position:relative;display:block;width:100%;height:10px;border-top:1.5px solid #9aa8b8;margin:3px 0 5px}
.bl-route-track:before,.bl-route-track:after{content:"";position:absolute;top:-4px;width:6px;height:6px;border:1.5px solid #9aa8b8;border-radius:50%;background:var(--surface2,#f5f7fa)}
.bl-route-track:before{left:0}.bl-route-track:after{right:0}
.bl-route-track i{position:absolute;left:50%;top:-4px;width:7px;height:7px;border-radius:50%;background:#16865d;transform:translateX(-50%)}
.bl-card-details{gap:8px;margin:0 0 14px}
.bl-card-details span{display:inline-flex;align-items:center;gap:6px;padding:7px 10px;border:1px solid var(--line,#e6ebf2);border-radius:9px;background:var(--surface,#fff);font-size:11px;font-weight:650;color:var(--muted,#64748b)}
.bl-smart-choice{display:flex;align-items:center;gap:10px;margin:0 0 14px;padding:10px 12px;border:1px solid rgba(22,134,93,.2);border-radius:13px;background:linear-gradient(110deg,rgba(22,134,93,.075),rgba(22,134,93,.025))}
.bl-smart-choice-score{display:grid;place-items:center;flex:none;width:39px;height:39px;border-radius:12px;background:#176b50;color:#fff;font-size:15px;font-weight:950;letter-spacing:-.4px}
.bl-smart-choice-copy{display:grid;gap:2px;min-width:0}
.bl-smart-choice-copy strong{font-size:11px;font-weight:900;color:var(--text,#172033)}
.bl-smart-choice-copy span{font-size:9px;line-height:1.45;color:var(--muted,#718096)}
.dark .bl-smart-choice{border-color:rgba(80,190,145,.25);background:linear-gradient(110deg,rgba(22,134,93,.17),rgba(22,134,93,.06))}
.dark .bl-smart-choice-score{background:#21845f}
.bl-card-actions{display:flex;flex-direction:row;align-items:center;gap:9px;margin:0 0 15px;padding-bottom:15px;border-bottom:1px solid var(--line,#e6ebf2)}
.bl-card-actions .bl-details-btn,.bl-card-actions .bl-compare-btn{min-height:39px;padding:9px 13px;border-radius:11px;font-size:11px;font-weight:800}
.bl-card-actions .bl-details-btn{border:1px solid var(--line,#d7e0ea);background:var(--surface,#fff);color:var(--text,#172033)}
.bl-card-actions .bl-details-btn:hover{border-color:#16865d;color:#14734f;background:rgba(22,134,93,.05)}
.bl-card-actions .bl-compare-btn{border-color:rgba(22,134,93,.35);background:rgba(22,134,93,.06);color:#14734f}
.bl-card-actions .bl-compare-btn[aria-pressed="true"]{background:#16865d;color:white}
.bl-card-actions button:disabled{opacity:.45;cursor:not-allowed}
.bl-card-footer{align-items:center;gap:14px}
.bl-card-footer>div:first-child{min-width:130px}
.bl-bus-price{font-size:27px;font-weight:900;letter-spacing:-.8px;color:var(--text,#172033);line-height:1.1}
.bl-price-status{margin-top:7px;padding:5px 8px;border-radius:7px;font-size:9px;letter-spacing:.015em}
.bl-card-footer>div:last-child{display:flex;align-items:center;justify-content:flex-end;gap:7px;flex-wrap:wrap}
.bl-card-footer .bl-save-journey,.bl-card-footer .bl-favourite-route,.bl-card-footer .bl-book-now{margin:0;padding:10px 12px;border-radius:10px;font-size:10px;font-weight:800}
.bl-card-footer .bl-favourite-route{border:1px solid var(--line,#d7e0ea);background:var(--surface,#fff);color:var(--text,#172033);cursor:pointer}
.bl-card-footer .bl-save-journey{background:#176b50}
.bl-card-footer .bl-book-now{background:#176b50}
.bl-bus-meta{margin:13px 0 0;padding-top:10px;border-top:1px solid var(--line,#edf0f4);font-size:10px;line-height:1.5;color:var(--muted,#8491a3)}
.dark .bl-bus-card{border-color:var(--line,#334155);box-shadow:0 10px 28px rgba(0,0,0,.16)}
.dark .bl-card-route strong,.dark .bl-bus-price{color:var(--text,#f1f5f9)}
.dark .bl-card-actions .bl-details-btn,.dark .bl-card-footer .bl-favourite-route{background:var(--surface2,#202c3b);color:var(--text,#f1f5f9);border-color:var(--line,#3b4858)}
@media(max-width:520px){
 .bl-bus-card{padding:16px;border-radius:18px}
 .bl-bus-card .bl-operator-block h3{font-size:17px}
 .bl-card-schedule{grid-template-columns:minmax(0,1fr) 76px minmax(0,1fr);gap:5px;padding:14px 9px}
 .bl-card-schedule strong{font-size:17px}
 .bl-card-schedule .bl-schedule-duration{min-width:0;font-size:9px}
 .bl-card-actions{gap:7px}
 .bl-card-actions .bl-details-btn,.bl-card-actions .bl-compare-btn{flex:1;padding:9px 7px;font-size:10px}
 .bl-card-footer{align-items:flex-start;flex-direction:column}
 .bl-card-footer>div:last-child{justify-content:flex-start;width:100%}
 .bl-bus-price{font-size:25px}
}
@media(prefers-reduced-motion:reduce){.bl-bus-card{transition:none}.bl-bus-card:hover{transform:none}}

/* Refined comparison workspace */
.bl-compare-panel{margin:22px 0;padding:20px;border:1px solid var(--line,#dfe7e2);border-radius:22px;background:linear-gradient(145deg,var(--surface,#fff),var(--surface2,#f6f8f7));box-shadow:0 12px 32px rgba(18,48,38,.07)}
.bl-compare-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:17px}
.bl-compare-kicker{display:block;margin-bottom:5px;color:#16865d;font-size:9px;font-weight:900;letter-spacing:.15em}
.bl-compare-heading h3{margin:0;font-size:20px;letter-spacing:-.5px;color:var(--text,#172033)}
.bl-compare-heading p{margin:5px 0 0;color:var(--muted,#718096);font-size:12px;line-height:1.5}
.bl-compare-count{flex:none;padding:7px 10px;border:1px solid rgba(22,134,93,.2);border-radius:999px;background:rgba(22,134,93,.08);color:#14734f;font-size:10px;font-weight:850}
.bl-compare-scroll{overflow-x:auto;border:1px solid var(--line,#e2e8f0);border-radius:15px;background:var(--surface,#fff);overscroll-behavior-x:contain}
.bl-compare-table{width:100%;min-width:520px;border-collapse:separate;border-spacing:0;font-size:12px}
.bl-compare-table th,.bl-compare-table td{padding:12px 13px;border-bottom:1px solid var(--line,#edf0f4);text-align:left;vertical-align:middle}
.bl-compare-table thead th{background:var(--surface2,#f5f7fa);color:var(--text,#172033);font-size:11px;font-weight:850}
.bl-compare-table thead th:first-child,.bl-compare-table tbody th{position:sticky;left:0;z-index:1;background:var(--surface2,#f5f7fa)}
.bl-compare-table tbody th{color:var(--muted,#718096);font-weight:750}
.bl-compare-table tbody td{color:var(--text,#172033);font-weight:700}
.bl-compare-table tbody tr:first-child td{color:#14734f;font-size:15px;font-weight:900}
.bl-compare-table tbody tr:last-child th,.bl-compare-table tbody tr:last-child td{border-bottom:0}
.bl-compare-operator{display:block;max-width:170px;margin-bottom:8px;overflow-wrap:anywhere}
.bl-remove-compare{padding:5px 8px;border:1px solid var(--line,#d7e0ea);border-radius:7px;background:var(--surface,#fff);color:var(--muted,#718096);font-size:10px;font-weight:750;cursor:pointer}
.bl-remove-compare:hover{border-color:#c45b5b;color:#a33b3b}
.bl-compare-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:13px}
.bl-compare-foot span{color:var(--muted,#718096);font-size:10px;line-height:1.5}
.bl-compare-foot button{flex:none;padding:8px 11px;border:1px solid var(--line,#d7e0ea);border-radius:9px;background:var(--surface,#fff);color:var(--text,#172033);font-size:10px;font-weight:800;cursor:pointer}
.dark .bl-compare-panel{border-color:var(--line,#334155);box-shadow:0 12px 32px rgba(0,0,0,.18)}
.dark .bl-compare-count{background:#153d32;color:#9ce8c8;border-color:#28694f}
.dark .bl-compare-table tbody tr:first-child td{color:#8de0b8}
@media(max-width:520px){.bl-compare-panel{padding:15px;border-radius:18px}.bl-compare-heading{gap:8px}.bl-compare-heading h3{font-size:18px}.bl-compare-count{font-size:9px;padding:6px 8px}.bl-compare-foot{align-items:flex-start;flex-direction:column}.bl-compare-foot button{width:100%}}


/* Guided, non-bookable booking-flow prototype */
.bl-preview-booking-btn{min-height:39px;padding:9px 13px;border:1px solid rgba(22,134,93,.35);border-radius:11px;background:rgba(22,134,93,.07);color:#14734f;font-size:11px;font-weight:850;cursor:pointer}
.bl-preview-booking-btn:hover{background:rgba(22,134,93,.14)}
#blBookingPreview{display:none;position:fixed;inset:0;z-index:100001;overflow-y:auto;padding:16px;background:rgba(7,18,36,.78);backdrop-filter:blur(9px);align-items:flex-start;justify-content:center}
#blBookingPreview.open{display:flex}
.bl-booking-preview-panel{width:100%;max-width:650px;margin:auto;padding:23px;border:1px solid var(--line,#e0e7f1);border-radius:24px;background:var(--surface,#fff);color:var(--text,#172033);box-shadow:0 28px 90px rgba(0,0,0,.28)}
.bl-booking-preview-top{display:flex;justify-content:space-between;align-items:flex-start;gap:14px}
.bl-booking-preview-kicker{font-size:9px;font-weight:950;letter-spacing:.14em;color:#16865d}
.bl-booking-preview-top h2{margin:5px 0 0;font-size:22px;letter-spacing:-.6px}
.bl-booking-preview-close{flex:none;width:36px;height:36px;border:1px solid var(--line,#dfe7ee);border-radius:11px;background:var(--surface2,#f5f7fa);color:var(--text,#172033);font-size:17px;cursor:pointer}
.bl-booking-demo-banner{margin:17px 0;padding:10px 12px;border:1px solid #efd69b;border-radius:10px;background:#fff8e7;color:#76551b;font-size:10px;font-weight:900;letter-spacing:.04em}
.bl-booking-route{display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:16px}
.bl-booking-route span{color:#16865d}
.bl-booking-section{margin-top:19px;padding-top:17px;border-top:1px solid var(--line,#e6ebf2)}
.bl-booking-section-title{display:flex;gap:11px;align-items:flex-start;margin-bottom:13px}
.bl-booking-section-title>span{display:grid;place-items:center;flex:none;width:27px;height:27px;border-radius:9px;background:rgba(22,134,93,.1);color:#16865d;font-size:10px;font-weight:950}
.bl-booking-section-title h3{margin:0;font-size:15px}
.bl-booking-section-title p{margin:3px 0 0;color:var(--muted,#718096);font-size:11px;line-height:1.5}
.bl-seat-legend{display:flex;gap:13px;flex-wrap:wrap;margin:8px 0 12px;color:var(--muted,#718096);font-size:10px}
.bl-seat-legend span{display:flex;align-items:center;gap:5px}
.bl-seat-legend i{width:10px;height:10px;border:1px solid #9aa8b8;border-radius:3px}
.bl-seat-legend i.selected{background:#16865d;border-color:#16865d}
.bl-seat-legend i.unavailable{background:#dce2e8;border-color:#dce2e8}
.bl-seat-map{width:100%;max-width:570px;margin:14px auto 0;padding:18px;border:1px solid var(--line,#e1e8ef);border-radius:20px;background:var(--surface2,#f6f8fa);box-sizing:border-box}
.bl-seat-driver{display:flex;justify-content:flex-end;align-items:center;gap:8px;padding:0 4px 14px;color:var(--muted,#718096);font-size:9px;font-weight:900;letter-spacing:.12em}
.bl-seat-driver:before{content:"";width:34px;height:20px;border:1px solid var(--line,#cbd5e1);border-radius:7px 7px 3px 3px;background:var(--surface,#fff)}
.bl-deck-label{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:4px 0 11px;color:var(--text,#172033);font-size:12px;font-weight:900}
.bl-deck-label small{color:var(--muted,#718096);font-size:9px;font-weight:700;letter-spacing:.04em}
.bl-deck-layout{display:grid;grid-template-columns:minmax(0,1fr) 28px minmax(0,1fr);gap:10px;align-items:stretch}
.bl-deck-side{display:grid;grid-template-rows:repeat(3,minmax(76px,auto));gap:9px}
.bl-deck-aisle{display:flex;align-items:center;justify-content:center;border-left:1px dashed #b8c4d1;border-right:1px dashed #b8c4d1;color:var(--muted,#718096);font-size:8px;font-weight:850;letter-spacing:.12em;writing-mode:vertical-rl;transform:none}
.bl-seat{width:100%;min-height:76px;padding:8px 4px;border:1px solid #b7c5d1;border-radius:12px;background:var(--surface,#fff);color:var(--text,#172033);font-size:12px;font-weight:850;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;box-shadow:0 2px 5px rgba(20,40,60,.04);transition:border-color .16s,background .16s,transform .16s}
.bl-seat small{font-size:9px;font-weight:700;color:var(--muted,#718096);line-height:1.2}
.bl-seat .bl-window-mark{font-size:8px;letter-spacing:.04em;color:#16865d}
.bl-seat.available:active{transform:scale(.97)}
.bl-seat.unavailable{background:#e1e6eb;color:#8b98a5;border-color:#e1e6eb;cursor:not-allowed;box-shadow:none}
.bl-seat.unavailable small{color:#7d8995}
.bl-seat.is-selected{background:#16865d;border-color:#16865d;color:white;box-shadow:0 5px 13px rgba(22,134,93,.2)}
.bl-seat.is-selected small,.bl-seat.is-selected .bl-window-mark{color:#eafff4}
.bl-deck-divider{height:1px;margin:17px 0;background:var(--line,#dce4eb)}
.bl-seat-selection-status{margin:11px 0 0;padding:10px 12px;border-radius:11px;background:rgba(22,134,93,.07);color:var(--muted,#64748b);font-size:10px;line-height:1.5}
.bl-seat-legend i.available{background:var(--surface,#fff)}
.bl-seat-price-note{margin:10px 0 0;color:var(--muted,#718096);font-size:10px;line-height:1.5}
@media(max-width:520px){.bl-seat-map{padding:12px}.bl-deck-layout{grid-template-columns:minmax(0,1fr) 20px minmax(0,1fr);gap:6px}.bl-deck-side{grid-template-rows:repeat(3,minmax(68px,auto));gap:7px}.bl-seat{min-height:68px;padding:6px 2px;border-radius:10px;font-size:11px}.bl-seat small{font-size:8px}.bl-deck-aisle{font-size:7px}.bl-seat-driver{padding-bottom:11px}}
.bl-booking-select-label{display:block;margin:11px 0;color:var(--muted,#718096);font-size:9px;font-weight:900;letter-spacing:.08em}
.bl-booking-select-label select{display:block;width:100%;margin-top:6px;padding:12px;border:1px solid var(--line,#d7e0ea);border-radius:11px;background:var(--surface,#fff);color:var(--text,#172033);font-size:12px}
.bl-passenger-placeholder{display:grid;gap:5px;padding:14px;border:1px dashed var(--line,#cbd5e1);border-radius:13px;background:var(--surface2,#f6f8fa)}
.bl-passenger-placeholder strong{font-size:12px}
.bl-passenger-placeholder span{font-size:11px;line-height:1.55;color:var(--muted,#718096)}
.bl-booking-summary{display:grid;gap:10px;margin-top:19px;padding:16px;border:1px solid var(--line,#dfe7ee);border-radius:16px;background:var(--surface2,#f6f8fa)}
.bl-booking-summary>div{display:flex;justify-content:space-between;gap:14px;font-size:11px}
.bl-booking-summary>div span{color:var(--muted,#718096)}
.bl-booking-summary>div strong{max-width:65%;text-align:right;overflow-wrap:anywhere}
.bl-booking-summary .bl-booking-total{padding-top:11px;border-top:1px solid var(--line,#dce4eb);font-size:14px;font-weight:900}
.bl-booking-preview-note{margin:12px 0 0;color:var(--muted,#718096);font-size:10px;line-height:1.55}
.dark .bl-booking-preview-panel{border-color:var(--line,#334155)}
.dark .bl-booking-demo-banner{background:#332b1b;border-color:#66502b;color:#ffe8b5}
.dark .bl-seat.unavailable{background:#34404c;border-color:#34404c;color:#9aa8b8}
@media(max-width:520px){#blBookingPreview{padding:9px}.bl-booking-preview-panel{padding:16px;border-radius:19px}.bl-booking-preview-top h2{font-size:19px}.bl-booking-route{font-size:14px}}

/* Premium illustrative bus-interior frame and deck swipe progress */
.bl-seat-map.is-sleeper{position:relative;border:1px solid #cbd7df;background:linear-gradient(145deg,#edf3f2 0%,#f8fafb 48%,#e9f0ef 100%);box-shadow:inset 0 0 0 5px rgba(255,255,255,.68),0 8px 22px rgba(28,52,66,.07)}
.bl-seat-map.is-sleeper:before{content:"";position:absolute;inset:7px;border:1px solid rgba(120,145,155,.24);border-radius:14px;pointer-events:none}
.bl-seat-map.is-sleeper .bl-seat-driver{position:relative;z-index:1}
.bl-deck-card{position:relative;overflow:hidden;background:linear-gradient(180deg,#fff 0%,#f8fbfa 100%);border:1px solid #cbd8d8;box-shadow:0 4px 14px rgba(31,58,67,.06)}
.bl-deck-card:before{content:"";position:absolute;inset:7px;border:1px solid rgba(130,155,160,.18);border-radius:11px;pointer-events:none}
.bl-deck-card .bl-deck-label,.bl-deck-card .bl-deck-layout{position:relative;z-index:1}
.bl-deck-card .bl-deck-side{position:relative}
.bl-deck-card .bl-deck-side:first-child:before,.bl-deck-card .bl-deck-side:last-child:before{content:"";position:absolute;top:7px;bottom:7px;width:4px;border-radius:8px;background:repeating-linear-gradient(180deg,#9eb7b4 0 12px,#d8e5e2 12px 18px);opacity:.9}
.bl-deck-card .bl-deck-side:first-child:before{left:-7px}
.bl-deck-card .bl-deck-side:last-child:before{right:-7px}
.bl-deck-card .bl-window-mark{display:inline-flex;align-items:center;gap:3px;padding:3px 5px;border-radius:5px;background:#e8f3ef;color:#17664d;font-size:7px}
.bl-deck-progress{display:flex;align-items:center;gap:10px;margin:2px 3px 0;color:var(--muted,#64748b);font-size:9px;font-weight:800}
.bl-deck-progress-track{height:4px;flex:1;overflow:hidden;border-radius:99px;background:#dce5e7}
.bl-deck-progress-thumb{display:block;width:50%;height:100%;border-radius:99px;background:#16865d;transition:transform .18s ease}
.bl-deck-progress-label{white-space:nowrap}
.dark .bl-seat-map.is-sleeper{background:linear-gradient(145deg,#202e32,#182329);border-color:#43575a;box-shadow:inset 0 0 0 5px rgba(255,255,255,.025),0 8px 22px rgba(0,0,0,.16)}
.dark .bl-deck-card{background:linear-gradient(180deg,#26363a,#202e32);border-color:#43575a}
.dark .bl-deck-card:before{border-color:rgba(190,215,210,.12)}
.dark .bl-deck-card .bl-window-mark{background:#24483d;color:#b8f0d8}
.dark .bl-deck-progress-track{background:#3c5052}
/* Side-by-side lower/upper sleeper decks with a deliberate horizontal swipe affordance */
.bl-seat-map.is-sleeper{max-width:none;padding:15px;overflow:hidden}
.bl-decks-scroll{display:flex;gap:14px;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;padding:2px 2px 12px;scrollbar-width:thin;-webkit-overflow-scrolling:touch}
.bl-deck-card{flex:0 0 min(100%,310px);min-width:0;padding:13px;border:1px solid var(--line,#dce4eb);border-radius:16px;background:var(--surface,#fff);scroll-snap-align:start;box-sizing:border-box}
.bl-deck-card .bl-deck-label{margin:0 0 12px;padding-bottom:10px;border-bottom:1px solid var(--line,#e6ebf2)}
.bl-deck-card .bl-deck-layout{grid-template-columns:minmax(0,1fr) 22px minmax(0,1fr);gap:7px}
.bl-deck-card .bl-deck-side{grid-template-rows:repeat(3,minmax(70px,auto));gap:8px}
.bl-deck-card .bl-seat{min-height:70px;padding:7px 3px}
.bl-deck-card .bl-deck-aisle{font-size:7px}
.bl-seat-map.is-sleeper .bl-seat-driver{padding-bottom:12px}
.bl-decks-scroll::-webkit-scrollbar{height:5px}
.bl-decks-scroll::-webkit-scrollbar-thumb{background:#aab8c7;border-radius:10px}
@media(min-width:700px){.bl-deck-card{flex-basis:calc(50% - 7px)}}
@media(max-width:520px){.bl-seat-map.is-sleeper{padding:11px}.bl-deck-card{flex-basis:min(84vw,300px);padding:11px}.bl-deck-card .bl-deck-side{grid-template-rows:repeat(3,minmax(66px,auto));gap:7px}.bl-deck-card .bl-seat{min-height:66px}.bl-decks-scroll{gap:10px}}


`;


/* BusLens search layout styles. */
const searchLayoutStyle = document.createElement("style");
searchLayoutStyle.textContent = `.searchgrid{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;align-items:stretch}
.route-fields{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) 38px minmax(0,1fr);gap:8px;align-items:center;min-width:0}
.route-fields .field{min-width:0;width:100%;box-sizing:border-box}
.route-fields .city-field input{width:100%;min-width:0;box-sizing:border-box}
.route-fields .route-swap{grid-column:auto;grid-row:auto;width:36px;height:36px;margin:0;align-self:center;justify-self:center}
.searchgrid>.date-field,.searchgrid>.travellers-field,.searchgrid>.primary{grid-column:1/-1;min-width:0}
.searchgrid>.date-field{display:grid;grid-template-columns:minmax(160px,.8fr) minmax(0,1.2fr);grid-template-rows:auto 1fr;column-gap:16px;align-items:center}
.searchgrid>.date-field>label{grid-column:1;grid-row:1}
.searchgrid>.date-field>#date{grid-column:1;grid-row:2;width:100%;min-width:0;box-sizing:border-box}
.searchgrid>.date-field>.bl-quick-dates{grid-column:2;grid-row:1/3;display:flex;align-items:center;justify-content:flex-start;gap:7px;flex-wrap:wrap;margin:0;min-width:0}
.bl-quick-dates-label{font-size:9px;font-weight:900;letter-spacing:.8px;color:var(--muted);white-space:nowrap}
.bl-quick-dates button{border:1px solid var(--line);border-radius:999px;padding:7px 11px;background:var(--surface);color:var(--text);font-size:11px;line-height:1.2;font-weight:750;cursor:pointer;white-space:nowrap;transition:all .18s}
.bl-quick-dates button:hover,.bl-quick-dates button.is-active{border-color:#15966d;background:#e8f7f0;color:#08774f}
.dark .bl-quick-dates button:hover,.dark .bl-quick-dates button.is-active{background:#153d32;color:#83e6bd}
.bl-quick-dates button:focus-visible{outline:2px solid #15966d;outline-offset:2px}
.searchgrid>.primary{justify-self:start;min-width:180px}
@media(max-width:700px){
 .searchgrid>.date-field{grid-template-columns:minmax(0,1fr);row-gap:7px}
 .searchgrid>.date-field>label,.searchgrid>.date-field>#date,.searchgrid>.date-field>.bl-quick-dates{grid-column:1;grid-row:auto}
 .searchgrid>.date-field>.bl-quick-dates{flex-wrap:nowrap;overflow-x:auto;padding:2px 0 5px}
 .bl-quick-dates-label{font-size:8px}
 .bl-quick-dates button{padding:7px 9px;font-size:10px}
 .searchgrid>.primary{width:100%;justify-self:stretch}
}
@media(max-width:420px){
 .route-fields{grid-template-columns:minmax(0,1fr) 32px minmax(0,1fr);gap:5px}
 .route-fields .field{padding:10px 8px}
 .route-fields .city-field input{font-size:12px}
 .route-fields .route-swap{width:30px;height:30px;font-size:17px}
}`;
document.head.appendChild(searchLayoutStyle);

document.head.appendChild(style);
const blShareComparisonStyle = document.createElement("style");
blShareComparisonStyle.id = "bl-share-comparison-style";
blShareComparisonStyle.textContent = ".bl-compare-share-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:14px 0 10px}\n.bl-share-comparison-btn{border:0;border-radius:12px;padding:11px 16px;background:linear-gradient(135deg,#087c51,#159768);color:#fff;font-weight:800;cursor:pointer;box-shadow:0 7px 18px rgba(8,124,81,.18)}\n#blShareStatus{font-size:12px;color:var(--muted,#64748b);line-height:1.45}\n.bl-shared-comparison{margin:0 0 18px;padding:18px;border:1px solid var(--line,#dce7df);border-radius:20px;background:linear-gradient(145deg,var(--surface,#fff),var(--surface2,#f5faf7));box-shadow:0 10px 26px rgba(18,48,38,.06);color:var(--text,#172033)}\n.bl-shared-comparison-top{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap}\n.bl-shared-status{font-size:10px;font-weight:800;letter-spacing:.35px;color:#8a5a13}\n.bl-shared-comparison h3{margin:10px 0 4px;font-size:19px}\n.bl-shared-date,.bl-shared-disclaimer{font-size:12px;line-height:1.55;color:var(--muted,#64748b)}\n.bl-shared-bus-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin-top:12px}\n.bl-shared-bus{display:grid;gap:6px;padding:12px;border:1px solid var(--line,#dce7df);border-radius:13px;background:var(--card,#fff);min-width:0}\n.bl-shared-bus strong{font-size:13px}.bl-shared-bus span{font-size:12px;line-height:1.45}.bl-shared-bus small{font-size:10px;color:var(--muted,#64748b)}\n.bl-shared-disclaimer{margin:12px 0 0}\n.dark .bl-shared-comparison{background:linear-gradient(145deg,var(--surface,#17251f),var(--surface2,#1c3028))}\n@media(max-width:480px){.bl-compare-share-actions{align-items:flex-start}.bl-shared-comparison{padding:14px}.bl-shared-comparison-top{align-items:flex-start;flex-direction:column}}";
document.head.appendChild(blShareComparisonStyle);


/* Premium search helpers: quick date selection and clear feedback. */
(() => {
  const searchBox = document.querySelector(".searchbox");
  const dateField = dateInput;
  if (!searchBox || !dateField) return;
  if (!document.querySelector("#blQuickDates")) {
    const quickDates = document.createElement("div");
    quickDates.id = "blQuickDates";
    quickDates.className = "quick-dates bl-quick-dates";
    quickDates.setAttribute("aria-label", "Quick travel date choices");
    quickDates.innerHTML = '<button type="button" data-date-offset="0">Today</button><button type="button" data-date-offset="1">Tomorrow</button><button type="button" data-date-weekend="true">This Saturday</button>';
    const dateFieldWrap = dateField.closest(".field");
    if (dateFieldWrap) {
      const dateInline = document.createElement("div");
      dateInline.className = "date-inline";
      dateFieldWrap.insertBefore(dateInline, dateField);
      dateInline.append(dateField, quickDates);
      // Lock the date input and quick choices into one horizontal, non-wrapping row.
      dateInline.style.setProperty("display", "flex", "important");
      dateInline.style.setProperty("flex-wrap", "nowrap", "important");
      dateInline.style.setProperty("align-items", "center", "important");
      dateInline.style.setProperty("gap", "7px", "important");
      dateInline.style.setProperty("width", "100%", "important");
      dateInline.style.setProperty("min-width", "0", "important");
      dateField.style.setProperty("flex", "0 0 40%", "important");
      dateField.style.setProperty("width", "40%", "important");
      dateField.style.setProperty("min-width", "0", "important");
      quickDates.style.setProperty("display", "flex", "important");
      quickDates.style.setProperty("flex", "1 1 0", "important");
      quickDates.style.setProperty("flex-wrap", "nowrap", "important");
      quickDates.style.setProperty("align-items", "center", "important");
      quickDates.style.setProperty("gap", "5px", "important");
      quickDates.style.setProperty("min-width", "0", "important");
      quickDates.style.setProperty("max-width", "60%", "important");
      quickDates.style.setProperty("overflow-x", "auto", "important");
      quickDates.style.setProperty("white-space", "nowrap", "important");
      quickDates.querySelectorAll("button").forEach(button => {
        button.style.setProperty("display", "inline-flex", "important");
        button.style.setProperty("flex", "0 0 auto", "important");
        button.style.setProperty("white-space", "nowrap", "important");
      });
      const quickDateLayout = document.createElement("style");
      quickDateLayout.textContent = [
        ".date-inline{display:grid;grid-template-columns:minmax(135px,190px) minmax(0,1fr);align-items:center;gap:10px}",
        ".date-inline>#date{width:100%;min-width:0}",
        ".date-inline>.bl-quick-dates{display:flex;align-items:center;gap:6px;min-width:0;overflow-x:auto;white-space:nowrap;scrollbar-width:thin}",
        ".date-inline>.bl-quick-dates button{flex:none;white-space:nowrap}",
        "@media(max-width:520px){.date-inline{grid-template-columns:minmax(132px,42%) minmax(0,1fr);gap:7px}.date-inline>.bl-quick-dates{gap:5px}.date-inline>.bl-quick-dates button{padding:7px 8px;font-size:9px}}"
      ].join("");
      document.head.appendChild(quickDateLayout);
    } else {
      const assurance = searchBox.querySelector(".search-assurance");
      if (assurance) assurance.insertAdjacentElement("beforebegin", quickDates);
      else searchBox.appendChild(quickDates);
    }
    const toLocalISO = date => [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
    const refreshActive = () => {
      quickDates.querySelectorAll("button").forEach(button => {
        const active = button.dataset.dateValue === dateField.value;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
    };
    const selectQuickDate = button => {
      const chosen = new Date();
      chosen.setHours(12, 0, 0, 0);

      if (button.hasAttribute("data-date-weekend")) {
        // Saturday is day 6; when today is Saturday, keep today's date.
        const daysUntilSaturday = (6 - chosen.getDay() + 7) % 7;
        chosen.setDate(chosen.getDate() + daysUntilSaturday);
      } else {
        chosen.setDate(chosen.getDate() + Number(button.getAttribute("data-date-offset") || 0));
      }

      const selectedDate = toLocalISO(chosen);
      button.dataset.dateValue = selectedDate;
      dateField.value = selectedDate;
      dateField.dispatchEvent(new Event("input", { bubbles: true }));
      dateField.dispatchEvent(new Event("change", { bubbles: true }));
      refreshActive();
    };

    quickDates.querySelectorAll("button").forEach(button => {
      button.addEventListener("click", event => {
        event.preventDefault();
        selectQuickDate(button);
      });
    });
    dateField.addEventListener("input", refreshActive);
    dateField.addEventListener("change", refreshActive);
    refreshActive();
  }
  if (!document.querySelector("#blQuickDateStyles")) {
    const quickStyle = document.createElement("style");
    quickStyle.id = "blQuickDateStyles";
    quickStyle.textContent = '.bl-quick-dates{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin:8px 0 0;width:100%;max-width:100%;box-sizing:border-box}.bl-quick-dates-label{flex:0 0 100%;font-size:8px;font-weight:900;letter-spacing:1px;color:var(--muted);margin:0 0 1px}.bl-quick-dates button{border:1px solid var(--line);border-radius:999px;padding:5px 8px;background:var(--surface);color:var(--text);font-size:9px;line-height:1.2;font-weight:750;cursor:pointer;transition:all .18s;white-space:nowrap}.bl-quick-dates button:hover,.bl-quick-dates button.is-active{border-color:#15966d;background:#e8f7f0;color:#08774f}.dark .bl-quick-dates button:hover,.dark .bl-quick-dates button.is-active{background:#153d32;color:#83e6bd}.bl-quick-dates button:focus-visible{outline:2px solid #15966d;outline-offset:2px}.searchgrid>.field:has(#date){align-self:stretch}.searchgrid>.field:has(#date) #date{display:block;width:100%;min-width:0;box-sizing:border-box}@media(max-width:950px){.searchgrid>.field:has(#date) .bl-quick-dates{gap:4px}.searchgrid>.field:has(#date) .bl-quick-dates button{padding:5px 6px;font-size:8px}}';
    document.head.appendChild(quickStyle);
  }
  /* Final search-layout overrides are appended after all base and helper styles. */
  if (!document.querySelector("#blSearchLayoutFinalStyles")) {
    const finalStyle = document.createElement("style");
    finalStyle.id = "blSearchLayoutFinalStyles";
    finalStyle.textContent = `
      .searchbox form.searchgrid{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:10px!important;align-items:stretch!important}
      .searchbox form.searchgrid>.route-fields{grid-column:1/-1!important;display:grid!important;grid-template-columns:minmax(0,1fr) 38px minmax(0,1fr)!important;gap:8px!important;align-items:center!important}
      .searchbox form.searchgrid>.date-field,.searchbox form.searchgrid>.travellers-field,.searchbox form.searchgrid>.primary{grid-column:1/-1!important;min-width:0!important}
      .searchbox form.searchgrid>.route-fields{grid-row:1!important}
      .searchbox form.searchgrid> .date-field{grid-row:2!important}
      .searchbox form.searchgrid> .travellers-field{grid-row:3!important}
      .searchbox form.searchgrid> .primary{grid-row:4!important}
      .searchbox form.searchgrid>datalist{display:none!important}
      .searchbox form.searchgrid>.date-field{display:grid!important;grid-template-columns:minmax(160px,.8fr) minmax(0,1.2fr)!important;grid-template-rows:auto 1fr!important;column-gap:16px!important;align-items:center!important}
      .searchbox form.searchgrid>.date-field>label{grid-column:1!important;grid-row:1!important}
      .searchbox form.searchgrid>.date-field>#date{grid-column:1!important;grid-row:2!important;width:100%!important;min-width:0!important;box-sizing:border-box!important}
      .searchbox form.searchgrid>.date-field>.bl-quick-dates{grid-column:2!important;grid-row:1/3!important;display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:7px!important;flex-wrap:nowrap!important;overflow-x:auto!important;margin:0!important;min-width:0!important}
      .searchbox .bl-quick-dates-label{flex:0 0 auto!important;margin:0 2px 0 0!important;font-size:9px!important;white-space:nowrap!important}
      .searchbox .bl-quick-dates button{flex:0 0 auto!important;padding:7px 10px!important;font-size:11px!important;white-space:nowrap!important}
      .searchbox form.searchgrid>.primary{justify-self:start!important;min-width:180px!important}
      @media(max-width:700px){
        .searchbox form.searchgrid>.date-field{grid-template-columns:minmax(112px,.78fr) minmax(0,1.22fr)!important;grid-template-rows:auto auto!important;column-gap:9px!important;row-gap:6px!important}
        .searchbox form.searchgrid>.date-field>label{grid-column:1/-1!important;grid-row:1!important}
        .searchbox form.searchgrid>.date-field>#date{grid-column:1!important;grid-row:2!important}
        .searchbox form.searchgrid>.date-field>.bl-quick-dates{grid-column:2!important;grid-row:2!important;gap:5px!important;padding:2px 0 5px!important}
        .searchbox .bl-quick-dates-label{display:none!important}
        .searchbox form.searchgrid>.date-field>.bl-quick-dates button{padding:6px 8px!important;font-size:9px!important}
        .searchbox form.searchgrid>.primary{width:100%!important;justify-self:stretch!important}
      }
      @media(max-width:420px){
        .searchbox form.searchgrid>.route-fields{grid-template-columns:minmax(0,1fr) 32px minmax(0,1fr)!important;gap:5px!important}
        .searchbox form.searchgrid>.route-fields .field{padding:10px 8px!important}
        .searchbox form.searchgrid>.route-fields .city-field input{font-size:12px!important}
      }
      /* Premium search-result card refinement */
      #busResults .bl-bus-card{border:1px solid var(--line,#e2e8f0)!important;border-radius:22px!important;padding:20px!important;background:var(--surface,#fff)!important;box-shadow:0 10px 30px rgba(22,42,68,.065)!important}
      #busResults .bl-bus-card:before{width:4px!important;background:linear-gradient(180deg,#16865d,#a8d7bf)!important}
      #busResults .bl-bus-card:hover{transform:translateY(-2px)!important;box-shadow:0 18px 38px rgba(22,42,68,.11)!important;border-color:rgba(22,134,93,.38)!important}
      #busResults .bl-card-head{align-items:center!important;padding-bottom:14px!important;gap:10px!important}
      #busResults .bl-operator-kicker{font-size:9px!important;letter-spacing:1.35px!important;color:var(--muted,#718096)!important}
      #busResults .bl-bus-card .bl-card-head h3{font-size:clamp(16px,2vw,19px)!important;line-height:1.25!important;letter-spacing:-.45px!important}
      #busResults .bl-card-head .bl-source-label,#busResults .bl-card-head .bl-demo-warning{padding:7px 10px!important;border-radius:999px!important;font-size:9px!important;font-weight:850!important}
      #busResults .bl-card-route{margin:14px 0 10px!important;font-size:12px!important;letter-spacing:.01em!important}
      #busResults .bl-card-route strong{font-size:14px!important;font-weight:850!important}
      #busResults .bl-card-schedule{margin:10px 0 12px!important;padding:17px 15px!important;border-radius:17px!important;background:var(--surface2,#f4f7f9)!important;border-color:var(--line,#e3e9ef)!important}
      #busResults .bl-card-schedule strong{font-size:clamp(18px,2.4vw,22px)!important;font-weight:900!important;letter-spacing:-.55px!important}
      #busResults .bl-card-schedule .bl-schedule-duration strong{font-size:11px!important;font-weight:850!important}
      #busResults .bl-card-details{display:flex!important;flex-wrap:wrap!important;gap:7px!important;margin:12px 0 15px!important}
      #busResults .bl-card-details span{padding:7px 10px!important;border-radius:10px!important;background:var(--surface2,#f4f7f9)!important;border-color:var(--line,#e3e9ef)!important;font-size:10px!important;font-weight:750!important}
      #busResults .bl-card-actions{gap:8px!important;margin:0 0 14px!important;padding-bottom:14px!important;border-bottom:1px solid var(--line,#e6ebf2)!important}
      #busResults .bl-card-actions .bl-details-btn,#busResults .bl-card-actions .bl-compare-btn{min-height:40px!important;padding:9px 13px!important;border-radius:11px!important;font-size:11px!important;font-weight:850!important}
      #busResults .bl-card-footer{align-items:center!important;gap:14px!important;padding-top:14px!important;border-top:0!important}
      #busResults .bl-bus-price{font-size:clamp(25px,3vw,30px)!important;font-weight:950!important;letter-spacing:-1px!important;color:var(--text,#17243d)!important}
      #busResults .bl-price-status{display:inline-flex!important;margin-top:6px!important;padding:6px 9px!important;border:1px solid var(--line,#e2e8f0)!important;border-radius:999px!important;background:var(--surface2,#f4f7f9)!important;font-size:9px!important;font-weight:800!important}
      #busResults .bl-price-status.is-verified{border-color:rgba(22,134,93,.25)!important;background:rgba(22,134,93,.09)!important;color:#14734f!important}
      #busResults .bl-card-footer .bl-save-journey,#busResults .bl-card-footer .bl-favourite-route,#busResults .bl-card-footer .bl-book-now{min-height:39px!important;padding:9px 12px!important;border-radius:11px!important;font-size:10px!important;font-weight:850!important}
      #busResults .bl-bus-meta{margin:13px 0 0!important;padding-top:10px!important;border-top:1px dashed var(--line,#e2e8f0)!important;color:var(--muted,#718096)!important;font-size:9px!important;line-height:1.5!important}
      #busResults .bl-bus-card button:focus-visible,#busResults .bl-bus-card a:focus-visible{outline:3px solid rgba(22,134,93,.35)!important;outline-offset:3px!important}
      .dark #busResults .bl-bus-card{box-shadow:0 12px 30px rgba(0,0,0,.18)!important}
      .dark #busResults .bl-card-details span,.dark #busResults .bl-price-status{background:var(--surface2,#202c3b)!important}
      .dark #busResults .bl-price-status.is-verified{color:#83e6bd!important;background:rgba(22,134,93,.15)!important}
      @media(max-width:560px){
        #busResults .bl-bus-card{padding:15px!important;border-radius:18px!important}
        #busResults .bl-card-head{align-items:flex-start!important}
        #busResults .bl-card-head .bl-demo-warning,#busResults .bl-card-head .bl-source-label{max-width:48%!important;text-align:center!important}
        #busResults .bl-card-schedule{padding:14px 9px!important}
        #busResults .bl-card-schedule strong{font-size:17px!important}
        #busResults .bl-card-footer{align-items:flex-start!important;flex-direction:column!important}
        #busResults .bl-card-footer>div:last-child{display:flex!important;width:100%!important;justify-content:flex-start!important;flex-wrap:wrap!important;gap:7px!important}
        #busResults .bl-card-footer .bl-save-journey,#busResults .bl-card-footer .bl-favourite-route,#busResults .bl-card-footer .bl-book-now{margin:0!important}
      }`;
    document.head.appendChild(finalStyle);
  }
})();

// ==========================================
// HELPERS
// ==========================================

function getValue(bus, names, fallback = "") {
  for (const name of names) {
    if (bus?.[name] !== undefined && bus?.[name] !== null) {
      return bus[name];
    }
  }
  return fallback;
}

function getFare(bus) {
  const fare = Number(getValue(bus, ["fare", "price", "ticket_price"], 0));
  return Number.isFinite(fare) ? fare : 0;
}

function getOptionalFareAmount(bus, names) {
  for (const name of names) {
    const value = bus?.[name];
    if (value !== undefined && value !== null && value !== "") {
      const amount = Number(value);
      if (Number.isFinite(amount) && amount >= 0) return amount;
    }
  }
  return null;
}

function formatINR(amount) {
  return "₹" + amount.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function renderFareBreakdown(bus, fare, demo) {
  const platformFee = getOptionalFareAmount(bus, ["platform_fee", "platformFee"]);
  const bookingFee = getOptionalFareAmount(bus, ["booking_fee", "bookingFee"]);
  const convenienceFee = getOptionalFareAmount(bus, ["convenience_fee", "convenienceFee"]);
  const taxes = getOptionalFareAmount(bus, ["taxes", "tax_amount", "taxAmount"]);
  const explicitTotal = getOptionalFareAmount(bus, ["total_payable", "totalPayable", "total_amount", "totalAmount"]);
  const feeRows = [
    ["Platform fee", platformFee],
    ["Booking fee", bookingFee],
    ["Convenience fee", convenienceFee],
    ["Taxes", taxes]
  ].filter(([, amount]) => amount !== null);
  const rows = feeRows.map(([label, amount]) =>
    `<div><span>${label}</span><strong>${formatINR(amount)}</strong></div>`
  ).join("");
  const totalLine = explicitTotal !== null
    ? `<div><span>Total payable (source-provided)</span><strong>${formatINR(explicitTotal)}</strong></div>`
    : `<p>Final payable amount is not provided by this listing. Check the provider's checkout for the confirmed total.</p>`;
  return `
    <details class="bl-fare-breakdown">
      <summary>Fare breakdown</summary>
      <div><span>${demo ? "Sample listed fare" : "Listed fare"}</span><strong>${fare > 0 ? formatINR(fare) : "Unavailable"}</strong></div>
      ${rows || "<p>No separate fee or tax details were supplied by this listing.</p>"}
      ${totalLine}
      ${demo ? "<p>Demo sample only — no payment can be made.</p>" : ""}
    </details>
  `;
}


/*
 * Fare Intelligence v1:
 * Compares only verified live provider listings, or demo samples when no
 * comparable live pair exists. It reports listed-price differences only;
 * it does not imply guaranteed savings or predict future prices.
 */
function getFareIntelligenceMarkup(buses) {
  const liveListings = buses.filter(bus => isVerifiedLiveBus(bus) && getFare(bus) > 0);
  const demoListings = buses.filter(bus => isDemoBus(bus) && getFare(bus) > 0);
  const distinctOperators = list => new Set(list.map(bus => getOperator(bus).trim().toLowerCase()).filter(Boolean)).size;
  let comparable = liveListings;
  let sample = false;

  if (distinctOperators(comparable) < 2) {
    comparable = demoListings;
    sample = true;
  }
  if (distinctOperators(comparable) < 2) return "";

  const fares = comparable.map(getFare);
  const lowest = Math.min(...fares);
  const highest = Math.max(...fares);
  const lowestOperators = [...new Set(comparable.filter(bus => getFare(bus) === lowest).map(getOperator))];
  const spread = highest - lowest;

  return `
    <section class="bl-fare-intelligence" aria-label="Fare intelligence">
      <div class="bl-fare-intelligence-head">
        <div>
          <span class="bl-fare-intelligence-kicker">BUSLENS FARE INTELLIGENCE</span>
          <h3>${sample ? "Sample fare comparison" : "A clearer view of fares"}</h3>
          <p>Based on ${comparable.length} comparable listings from ${distinctOperators(comparable)} operators in this search.</p>
        </div>
        <span class="bl-fare-intelligence-tag">${sample ? "DEMO ESTIMATE" : "LIVE-VERIFIED LISTINGS"}</span>
      </div>
      <div class="bl-fare-intelligence-grid">
        <div class="bl-fare-insight">
          <span>Lowest listed fare</span>
          <strong>${formatINR(lowest)}</strong>
          <small>${safeText(lowestOperators.join(", "))}</small>
        </div>
        <div class="bl-fare-insight">
          <span>Difference to highest listing</span>
          <strong>${formatINR(spread)}</strong>
          <small>Listed fare range only</small>
        </div>
        <div class="bl-fare-insight">
          <span>Operators compared</span>
          <strong>${distinctOperators(comparable)}</strong>
          <small>With comparable fare data</small>
        </div>
      </div>
      <p class="bl-fare-intelligence-note">${sample ? "Fictional sample data for interface preview only. These listings cannot be booked." : "This is a comparison of listed fares, not a guaranteed saving. Fees, taxes and availability may differ at provider checkout."}</p>
    </section>
  `;
}

function getBusType(bus) {
  return String(getValue(bus, ["bus_type", "busType", "type"], "")).toLowerCase();
}

function isAC(bus) {
  const value = getValue(bus, ["is_ac", "ac", "air_conditioned"], null);
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return /\bac\b|air.?condition/i.test(getBusType(bus));
}

function isSleeper(bus) {
  const type = getBusType(bus);
  return /sleeper/i.test(type) && !/semi.?sleeper/i.test(type);
}

function isSeater(bus) {
  const type = getBusType(bus);
  return /seater/i.test(type) && !/semi.?sleeper/i.test(type);
}

function isSemiSleeper(bus) {
  return /semi.?sleeper/i.test(getBusType(bus));
}

function getOperator(bus) {
  return bus?.operators?.name ||
    bus?.operator_name ||
    bus?.providerName ||
    bus?.operator ||
    "Bus Operator";
}

function getSeats(bus) {
  const seats = Number(getValue(bus, ["available_seats", "availableSeats", "seats_available", "seats"], 0));
  return Number.isFinite(seats) ? seats : 0;
}

function getDepartureValue(bus) {
  return getValue(bus, ["departure_time", "departureTime", "departure", "depart_time"], "");
}

function getArrivalValue(bus) {
  return getValue(bus, ["arrival_time", "arrivalTime", "arrival", "arrive_time"], "");
}

function getDepartureHour(bus) {
  const value = getDepartureValue(bus);
  if (!value) return -1;

  const date = new Date(value);
  if (!Number.isNaN(date.getTime())) {
    return Number(new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      hourCycle: "h23"
    }).format(date));
  }

  const match = String(value).match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return -1;

  let hour = Number(match[1]);
  if (/PM/i.test(match[3] || "") && hour < 12) hour += 12;
  if (/AM/i.test(match[3] || "") && hour === 12) hour = 0;
  return hour;
}

function getDuration(bus) {
  const start = new Date(getDepartureValue(bus));
  const end = new Date(getArrivalValue(bus));

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return Infinity;
  }

  const duration = (end - start) / 60000;
  // Arrival timestamps must be later than departure timestamps.
  // Do not silently convert invalid dates into an overnight journey.
  return duration > 0 ? duration : Infinity;
}

function formatTime(value) {
  if (!value) return "Not specified";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  }).format(date);
}

function formatDuration(minutes) {
  if (!Number.isFinite(minutes)) return "Not specified";
  return `${Math.floor(minutes / 60)}h ${Math.round(minutes % 60)}m`;
}

/*
 * Smart Choice Score v1:
 * Relative estimate using only listed fare (60%) and journey duration (40%).
 * Only demo samples and verified live provider listings are eligible.
 * Requires at least two comparable listings; never invents missing signals.
 */
function getSmartChoiceScores(buses) {
  const comparable = buses.filter(bus =>
    (isDemoBus(bus) || isVerifiedLiveBus(bus)) &&
    getFare(bus) > 0 &&
    Number.isFinite(getDuration(bus))
  );
  if (comparable.length < 2) return new Map();

  const fares = comparable.map(getFare);
  const durations = comparable.map(getDuration);
  const minFare = Math.min(...fares);
  const maxFare = Math.max(...fares);
  const minDuration = Math.min(...durations);
  const maxDuration = Math.max(...durations);
  const relativeAdvantage = (value, min, max) =>
    max === min ? 50 : ((max - value) / (max - min)) * 100;

  return new Map(comparable.map(bus => {
    const priceScore = relativeAdvantage(getFare(bus), minFare, maxFare);
    const timeScore = relativeAdvantage(getDuration(bus), minDuration, maxDuration);
    return [bus, Math.round(priceScore * 0.6 + timeScore * 0.4)];
  }));
}

function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function isDemoBus(bus) {
  return bus?._buslensSource === "DEMO" ||
    String(getValue(bus, ["data_source"], "UNKNOWN")).trim().toUpperCase() === "DEMO";
}

function isVerifiedLiveBus(bus) {
  return bus?._buslensSource === "PROVIDER_LIVE" &&
    bus.isLiveVerified === true;
}

function isOperatorSubmittedBus(bus) {
  return String(getValue(bus, ["data_source"], "")).trim().toUpperCase() === "OPERATOR_SUBMITTED";
}

function isDatabaseBus(bus) {
  return bus?._buslensSource === "DATABASE";
}

function getListingLabel(bus) {
  if (isDemoBus(bus)) return "DEMO — SAMPLE ONLY — NOT BOOKABLE";
  if (isVerifiedLiveBus(bus)) return bus.isBookable === true
    ? "VERIFIED LIVE PROVIDER — BOOKING LINK AVAILABLE"
    : "VERIFIED LIVE PROVIDER — BOOKING NOT AVAILABLE";
  if (isOperatorSubmittedBus(bus)) {
    return "OPERATOR-SUBMITTED — NOT LIVE VERIFIED — NOT BOOKABLE";
  }
  return "DATABASE RECORD — NOT LIVE VERIFIED — NOT BOOKABLE";
}

function getRouteName(bus, key, fallback) {
  const route = bus?.routes || {};
  if (key === "source") {
    return route.source || bus.source || bus.from_city || fallback;
  }
  return route.destination || bus.destination || bus.to_city || fallback;
}

function showSearchStatus(message) {
  let status = $("#blSearchStatus");
  if (!status && resultsBox?.parentNode) {
    status = document.createElement("div");
    status.id = "blSearchStatus";
    status.className = "bl-search-status";
    resultsBox.parentNode.insertBefore(status, resultsBox);
  }
  if (status) status.textContent = message;
}

// ==========================================
// FILTER PANEL
// ==========================================

function createFilterPanel() {
  if ($("#buslensFilters")) return;

  const panel = document.createElement("section");
  panel.id = "buslensFilters";
  panel.className = "buslens-filter-panel";

  panel.innerHTML = `
    <h3>Filter & Sort Buses</h3>
    <div class="buslens-filter-grid">
      <label class="bl-check"><input type="checkbox" id="blAC"> AC only</label>
      <label class="bl-check"><input type="checkbox" id="blSleeper"> Sleeper</label>
      <label class="bl-check"><input type="checkbox" id="blSeater"> Seater</label>
      <label class="bl-check"><input type="checkbox" id="blSemiSleeper"> Semi-sleeper</label>
      <label>Minimum fare (₹)<input type="number" id="blMinFare" min="0" placeholder="0"></label>
      <label>Maximum fare (₹)<input type="number" id="blMaxFare" min="0" placeholder="Any"></label>
      <label>
        Departure time
        <select id="blDeparture">
          <option value="all">Any time</option>
          <option value="morning">Morning (6 AM–12 PM)</option>
          <option value="afternoon">Afternoon (12–6 PM)</option>
          <option value="evening">Evening (6–10 PM)</option>
          <option value="night">Night (10 PM–6 AM)</option>
        </select>
      </label>
      <label>
        Sort by
        <select id="blSort">
          <option value="recommended">Recommended</option>
          <option value="cheapest">Cheapest fare</option>
          <option value="departure">Earliest departure</option>
          <option value="duration">Shortest journey</option>
        </select>
      </label>
    </div>
    <div class="bl-filter-actions">
      <button type="button" class="bl-apply" id="blApply">Apply Filters</button>
      <button type="button" class="bl-clear" id="blClear">Clear All</button>
    </div>
    <div class="bl-filter-count" id="blFilterCount"></div>
  `;

  if (resultsBox?.parentNode) {
    resultsBox.parentNode.insertBefore(panel, resultsBox);
  } else if (form?.parentNode) {
    form.parentNode.insertBefore(panel, form.nextSibling);
  }

  $("#blApply")?.addEventListener("click", applyFilters);
  $("#blClear")?.addEventListener("click", clearFilters);
}

// ==========================================
// FILTER LOGIC
// ==========================================

function applyFilters() {
  if (!allBuses.length) return;

  const acOnly = $("#blAC").checked;
  const sleeper = $("#blSleeper").checked;
  const seater = $("#blSeater").checked;
  const semiSleeper = $("#blSemiSleeper").checked;

  const minValue = $("#blMinFare").value;
  const maxValue = $("#blMaxFare").value;
  const minFare = minValue === "" ? 0 : Number(minValue);
  const maxFare = maxValue === "" ? Infinity : Number(maxValue);
  const departure = $("#blDeparture").value;
  const sort = $("#blSort").value;

  if (
    !Number.isFinite(minFare) ||
    (maxValue !== "" && !Number.isFinite(maxFare)) ||
    minFare < 0 ||
    maxFare < 0 ||
    minFare > maxFare
  ) {
    alert("Please enter a valid fare range using non-negative numbers.");
    return;
  }

  const selectedBusTypes = [];
  if (sleeper) selectedBusTypes.push(isSleeper);
  if (seater) selectedBusTypes.push(isSeater);
  if (semiSleeper) selectedBusTypes.push(isSemiSleeper);

  filteredBuses = allBuses.filter(bus => {
    const fare = getFare(bus);
    const hour = getDepartureHour(bus);

    if (acOnly && !isAC(bus)) return false;
    // Multiple selected bus types are alternatives (OR), not cumulative requirements.
    if (selectedBusTypes.length && !selectedBusTypes.some(matches => matches(bus))) return false;
    if (fare < minFare || fare > maxFare) return false;

    if (departure === "morning" && !(hour >= 6 && hour < 12)) return false;
    if (departure === "afternoon" && !(hour >= 12 && hour < 18)) return false;
    if (departure === "evening" && !(hour >= 18 && hour < 22)) return false;
    if (departure === "night" && !(hour >= 22 || (hour >= 0 && hour < 6))) return false;

    return true;
  });

  if (sort === "cheapest") {
    filteredBuses.sort((a, b) => getFare(a) - getFare(b));
  } else if (sort === "departure") {
    filteredBuses.sort((a, b) => {
      const at = new Date(getDepartureValue(a)).getTime();
      const bt = new Date(getDepartureValue(b)).getTime();
      const aValid = Number.isFinite(at);
      const bValid = Number.isFinite(bt);
      if (!aValid && !bValid) return 0;
      if (!aValid) return 1;
      if (!bValid) return -1;
      return at - bt;
    });
  } else if (sort === "duration") {
    filteredBuses.sort((a, b) => getDuration(a) - getDuration(b));
  }

  renderBuses(filteredBuses);
  updateFilterCount();
}

function clearFilters() {
  $("#blAC").checked = false;
  $("#blSleeper").checked = false;
  $("#blSeater").checked = false;
  $("#blSemiSleeper").checked = false;
  $("#blMinFare").value = "";
  $("#blMaxFare").value = "";
  $("#blDeparture").value = "all";
  $("#blSort").value = "recommended";

  filteredBuses = [...allBuses];
  renderBuses(filteredBuses);
  updateFilterCount();
}

function updateFilterCount() {
  const count = $("#blFilterCount");
  if (!count) return;
  count.textContent = filteredBuses.length === allBuses.length
    ? `Showing all ${allBuses.length} listings`
    : `Showing ${filteredBuses.length} of ${allBuses.length} listings after filters`;
}

// ==========================================

// ==========================================
// SHAREABLE BUS COMPARISON LINKS
// Contains only selected listing summaries; no personal data.
// ==========================================
function decodeSharedComparison() {
  try {
    const encoded = new URLSearchParams(window.location.search).get("bl_compare");
    if (!encoded || encoded.length > 7000) return null;
    const padded = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(decodeURIComponent(escape(atob(padded))));
    if (payload?.version !== 1 || !Array.isArray(payload.buses) || payload.buses.length < 1 || payload.buses.length > 3) return null;
    const clean = value => String(value ?? "").slice(0, 120);
    return { route: clean(payload.route), date: clean(payload.date), demo: Boolean(payload.demo),
      buses: payload.buses.map(bus => ({ operator: clean(bus.operator), fare: clean(bus.fare), type: clean(bus.type),
        departure: clean(bus.departure), arrival: clean(bus.arrival), duration: clean(bus.duration), status: clean(bus.status) })) };
  } catch { return null; }
}
const sharedComparisonPayload = decodeSharedComparison();

function sharedComparisonMarkup() {
  if (!sharedComparisonPayload) return "";
  const payload = sharedComparisonPayload;
  const busCards = payload.buses.map((bus, index) =>
    '<article class="bl-shared-bus"><strong>' + (index + 1) + '. ' + safeText(bus.operator || "Bus listing") + '</strong>' +
    '<span>' + safeText(bus.type || "Bus type not specified") + ' · ' + safeText(bus.departure || "Departure unavailable") + ' → ' + safeText(bus.arrival || "Arrival unavailable") + '</span>' +
    '<span>' + safeText(bus.duration || "Duration unavailable") + ' · ' + safeText(bus.fare || "Fare unavailable") + '</span>' +
    '<small>' + safeText(bus.status || "Status not provided") + '</small></article>').join("");
  return '<section class="bl-shared-comparison" aria-label="Shared BusLens comparison">' +
    '<div class="bl-shared-comparison-top"><span class="bl-compare-kicker">SHARED WITH YOU</span>' +
    '<span class="bl-shared-status">' + (payload.demo ? "DEMO PREVIEW · NOT BOOKABLE" : "SHARED LISTING SUMMARY · VERIFY BEFORE BOOKING") + '</span></div>' +
    '<h3>' + safeText(payload.route || "Bus comparison") + '</h3>' +
    (payload.date ? '<p class="bl-shared-date">Travel date: ' + safeText(payload.date) + '</p>' : '') +
    '<div class="bl-shared-bus-list">' + busCards + '</div>' +
    '<p class="bl-shared-disclaimer">This is a shared snapshot, not a live availability guarantee. Re-run the search and verify details with the provider before booking.</p></section>';
}

function createComparisonSharePayload() {
  const first = comparedBuses[0];
  const route = first ? getRouteName(first, "source", "") + " → " + getRouteName(first, "destination", "") : "";
  return { version: 1, route, date: dateInput?.value || "", demo: comparedBuses.some(isDemoBus),
    buses: comparedBuses.slice(0, 3).map(bus => ({
      operator: isDemoBus(bus) ? "BusLens Demo Travels" : getOperator(bus),
      fare: getFare(bus) > 0 ? "₹" + getFare(bus).toLocaleString("en-IN") : "Fare unavailable",
      type: getBusType(bus) || "Bus type not specified", departure: formatTime(getDepartureValue(bus)),
      arrival: formatTime(getArrivalValue(bus)), duration: formatDuration(getDuration(bus)), status: getListingLabel(bus)
    })) };
}

async function shareSelectedComparison() {
  const status = $("#blShareStatus");
  if (!comparedBuses.length) return;
  const payload = createComparisonSharePayload();
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  const shareUrl = new URL(window.location.href);
  shareUrl.searchParams.set("bl_compare", encoded);
  const message = [
    "BusLens comparison: " + (payload.route || "Selected buses"),
    payload.date ? "Travel date: " + payload.date : "",
    ...payload.buses.map((bus, index) => (index + 1) + ". " + bus.operator + " | " + bus.type + " | " + bus.departure + "–" + bus.arrival + " | " + bus.fare + " | " + bus.status),
    payload.demo ? "DEMO ONLY — these sample listings cannot be booked." : "Shared listing snapshot — recheck current fare and availability before booking.",
    shareUrl.href
  ].filter(Boolean).join("\n");
  if (navigator.share) {
    try {
      await navigator.share({ title: "BusLens bus comparison", text: message, url: shareUrl.href });
      if (status) status.textContent = "Comparison shared.";
      return;
    } catch (error) { if (error?.name === "AbortError") return; }
  }
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(message);
    else {
      const field = document.createElement("textarea");
      field.value = message; field.setAttribute("readonly", ""); field.style.position = "fixed"; field.style.opacity = "0";
      document.body.appendChild(field); field.select();
      const copied = document.execCommand("copy"); field.remove();
      if (!copied) throw new Error("Clipboard unavailable");
    }
    if (status) status.textContent = "Comparison details and share link copied. Paste them into WhatsApp or any message.";
  } catch { if (status) status.textContent = "Sharing isn't available in this browser. Try your browser's Share option."; }
}

// BUS CARDS + SAVE JOURNEY
// ==========================================

function renderBuses(buses) {
  if (!resultsBox) return;

  comparedBuses = comparedBuses.filter(bus => allBuses.includes(bus));
  const sharedPanel = sharedComparisonMarkup();
  const comparePanel = comparedBuses.length ? `
    <section class="bl-compare-panel" aria-label="Selected bus comparison">
      <div class="bl-compare-heading">
        <div><span class="bl-compare-kicker">YOUR SHORTLIST</span><h3>Compare your buses</h3><p>Review the key differences before choosing a journey.</p></div>
        <span class="bl-compare-count">${comparedBuses.length} of 3 selected</span>
      </div>
      <div class="bl-compare-scroll">
        <table class="bl-compare-table">
          <thead><tr><th scope="col">Journey details</th>${comparedBuses.map((bus,i) => `<th scope="col"><span class="bl-compare-operator">${safeText(getOperator(bus))}</span><button type="button" class="bl-remove-compare" data-compare-remove="${i}" aria-label="Remove ${safeText(getOperator(bus))} from comparison">Remove</button></th>`).join("")}</tr></thead>
          <tbody>
            ${[
              ["Fare", bus => getFare(bus) > 0 ? `₹${getFare(bus).toLocaleString("en-IN")}` : "Unavailable"],
              ["Bus type", bus => getBusType(bus) || "Not specified"],
              ["Departure", bus => formatTime(getDepartureValue(bus))],
              ["Arrival", bus => formatTime(getArrivalValue(bus))],
              ["Duration", bus => formatDuration(getDuration(bus))],
              ["Seats shown", bus => getSeats(bus) > 0 ? getSeats(bus) : "Not provided"],
              ["Listing status", bus => getListingLabel(bus)]
            ].map(([label, value]) => `<tr><th scope="row">${safeText(label)}</th>${comparedBuses.map(bus => `<td>${safeText(value(bus))}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      </div>
      <div class="bl-compare-share-actions"><button type="button" id="blShareComparison" class="bl-share-comparison-btn">↗ Share comparison</button><span id="blShareStatus" role="status" aria-live="polite"></span></div>
      <div class="bl-compare-foot"><span>Availability and fares can change. Check the provider for final details.</span><button type="button" id="blClearCompare">Clear comparison</button></div>
    </section>
  ` : "";

  if (!buses.length) {
    const filtersRemovedAllResults = allBuses.length > 0;
    resultsBox.innerHTML = sharedPanel + (filtersRemovedAllResults
      ? `
        <div class="bl-empty bl-filter-empty">
          <h3>No buses match your filters</h3>
          <p>${allBuses.length} listing(s) were found, but none match the selected fare, bus type or departure-time filters.</p>
          <button type="button" id="blResetEmptyFilters" class="bl-clear">Clear filters and show all buses</button>
        </div>
      `
      : `
        <div class="bl-empty bl-no-live-results">
          <div class="bl-empty-icon" aria-hidden="true">🚌</div>
          <h3>No ${demoMode ? "demo" : "live"} bus listings found</h3>
          <p>${demoMode
            ? "There are no sample buses for this route and date."
            : "We couldn't find verified live buses for this route and date. BusLens will only show real provider inventory when a data partner supplies it."}</p>
          ${!demoMode && demoPreviewAvailable
            ? `<div class="bl-demo-preview-note"><strong>Want to preview the interface?</strong><span>Sample buses are available for this search. They are for demonstration only and cannot be booked.</span><button type="button" id="blEnableDemoFromEmpty">Preview sample buses</button></div>`
            : ""}
        </div>
      `);
    $("#blResetEmptyFilters")?.addEventListener("click", clearFilters);
    $("#blEnableDemoFromEmpty")?.addEventListener("click", () => {
      const toggle = $("#blDemoMode");
      if (!toggle) return;
      toggle.checked = true;
      toggle.dispatchEvent(new Event("change", { bubbles: true }));
    });
    return;
  }

  const smartChoiceScores = getSmartChoiceScores(allBuses);
  const fareIntelligenceMarkup = getFareIntelligenceMarkup(allBuses);
  resultsBox.innerHTML = sharedPanel + fareIntelligenceMarkup + comparePanel + buses.map(bus => {
    const fare = getFare(bus);
    const operator = getOperator(bus);
    const route = bus.routes || {};
    const source = getRouteName(bus, "source", "");
    const destination = getRouteName(bus, "destination", "");
    const departure = formatTime(getDepartureValue(bus));
    const arrival = formatTime(getArrivalValue(bus));
    const type = getBusType(bus) || "Bus";
    const seats = getSeats(bus);
    const duration = formatDuration(getDuration(bus));
    const demo = isDemoBus(bus);
    const verifiedLive = isVerifiedLiveBus(bus);
    const databaseRecord = isDatabaseBus(bus);
    const showSaveButton = databaseRecord && !demo;
const bookingUrl = isVerifiedLiveBus(bus) && bus.isBookable === true
  ? (() => {
      try {
        const url = new URL(bus.bookingUrl);
        return url.protocol === "https:" ? url.href : "";
      } catch {
        return "";
      }
    })()
  : "";

const bookingButton = bookingUrl
  ? `<a class="bl-book-now" href="${safeText(bookingUrl)}"
       target="_blank" rel="noopener noreferrer">Book Now →</a>`
  : "";
    const saveButton = showSaveButton
      ? `
        <button type="button" class="bl-save-journey"
          data-route-id="${safeText(route.id || "")}">
          Save Journey
        </button>
      `
      : "";
    const favouriteButton = source && destination
      ? `<button type="button" class="bl-favourite-route"
          data-source="${safeText(source)}"
          data-destination="${safeText(destination)}">☆ Favourite route</button>`
      : "";

    return `
      <article class="bl-bus-card" data-details-index="${buses.indexOf(bus)}">
        <div class="bl-card-head">
          <div class="bl-operator-block">
            <span class="bl-operator-kicker">${demo ? "SAMPLE OPERATOR · NOT A REAL BUS COMPANY" : "BUS OPERATOR"}</span>
            <h3>${safeText(demo ? "BusLens Demo Travels" : operator)}</h3>
          </div>
          ${demo
            ? `<div class="bl-demo-warning">${safeText(getListingLabel(bus))}</div>`
            : `<div class="bl-source-label">${safeText(getListingLabel(bus))}</div>`}
        </div>

        <p class="bl-card-route"><strong>${safeText(source)}</strong> → <strong>${safeText(destination)}</strong></p>
        <div class="bl-card-schedule" aria-label="Journey schedule">
          <div class="bl-schedule-point"><strong>${safeText(departure)}</strong><small>DEPARTURE</small></div>
          <div class="bl-schedule-duration"><span class="bl-route-track" aria-hidden="true"><i></i></span><strong>${safeText(duration)}</strong><small>JOURNEY</small></div>
          <div class="bl-schedule-point bl-schedule-arrival"><strong>${safeText(arrival)}</strong><small>ARRIVAL</small></div>
        </div>
        <div class="bl-card-details">
          <span>🚌 ${safeText(type)}</span>
          <span>💺 ${seats > 0 ? seats + " seats shown" : "Seats not provided"}</span>
        </div>
        ${smartChoiceScores.has(bus) ? `
          <div class="bl-smart-choice" title="Relative estimate based on listed fare (60%) and journey duration (40%) across eligible listings in this search.">
            <span class="bl-smart-choice-score">${smartChoiceScores.get(bus)}</span>
            <span class="bl-smart-choice-copy">
              <strong>BusLens Smart Choice</strong>
              <span>${demo ? "Sample estimate only" : "Relative estimate · this search"} · price + journey time</span>
            </span>
          </div>
        ` : ""}
        <div class="bl-card-actions">
          <button type="button" class="bl-details-btn" data-details-index="${buses.indexOf(bus)}">View journey details</button>
          ${demo ? `<button type="button" class="bl-preview-booking-btn" data-preview-booking-index="${buses.indexOf(bus)}">Preview booking flow</button>` : ""}
          <button type="button" class="bl-compare-btn" data-compare-index="${allBuses.indexOf(bus)}" aria-pressed="${comparedBuses.includes(bus) ? "true" : "false"}" ${comparedBuses.includes(bus) ? "" : comparedBuses.length >= 3 ? "disabled" : ""}>${comparedBuses.includes(bus) ? "✓ Added to comparison" : "＋ Compare"}</button>
        </div>
        <div class="bl-card-footer">
          <div>
            <div class="bl-bus-price">${fare > 0 ? `₹${fare.toLocaleString("en-IN")}` : "Fare unavailable"}</div>
            <span class="bl-price-status ${verifiedLive ? "is-verified" : ""}">${verifiedLive ? "Provider fare · live verified" : demo ? "Sample fare · not bookable" : "Price not verified"}</span>
            ${renderFareBreakdown(bus, fare, demo)}
          </div>
          <div>${saveButton}${favouriteButton}${bookingButton}</div>
        </div>
        <p class="bl-bus-meta">
          ${safeText(bus.currency || "INR")}
          · ${verifiedLive ? "Verified live provider inventory" : demo ? "Demo sample" : isOperatorSubmittedBus(bus) ? "Operator-submitted database record" : "Unverified database record"}
          ${bus.last_updated || bus.lastUpdated
            ? ` · Updated: ${safeText(bus.last_updated || bus.lastUpdated)}`
            : ""}
        </p>
      </article>
    `;
  }).join("");

  resultsBox.querySelectorAll(".bl-compare-btn").forEach(button => {
    button.addEventListener("click", () => {
      const bus = allBuses[Number(button.dataset.compareIndex)];
      if (!bus) return;
      if (comparedBuses.includes(bus)) {
        comparedBuses = comparedBuses.filter(item => item !== bus);
      } else if (comparedBuses.length < 3) {
        comparedBuses.push(bus);
      }
      renderBuses(buses);
    });
  });

  resultsBox.querySelectorAll(".bl-remove-compare").forEach(button => {
    button.addEventListener("click", () => {
      comparedBuses.splice(Number(button.dataset.compareRemove), 1);
      renderBuses(buses);
    });
  });
  $("#blClearCompare")?.addEventListener("click", () => {
    comparedBuses = [];
    renderBuses(buses);
  });
  $("#blShareComparison")?.addEventListener("click", shareSelectedComparison);

  resultsBox.querySelectorAll(".bl-details-btn").forEach(button => {
    button.addEventListener("click", () => {
      const bus = buses[Number(button.dataset.detailsIndex)];
      if (!bus) return;
      let modal = document.getElementById("blJourneyDetails");
      if (!modal) {
        modal = document.createElement("div");
        modal.id = "blJourneyDetails";
        modal.innerHTML = '<section class="bl-details-panel" role="dialog" aria-modal="true" aria-labelledby="blDetailsTitle"><button type="button" class="bl-details-close" id="blDetailsClose">Close ✕</button><h2 id="blDetailsTitle">Journey details</h2><div id="blDetailsBody"></div></section>';
        document.body.appendChild(modal);
        modal.addEventListener("click", event => { if (event.target === modal) modal.classList.remove("open"); });
        modal.querySelector("#blDetailsClose").addEventListener("click", () => modal.classList.remove("open"));
      }
      const fare = getFare(bus);
      const fields = [
        ["Operator", getOperator(bus)],
        ["Route", getRouteName(bus, "source", "Not specified") + " → " + getRouteName(bus, "destination", "Not specified")],
        ["Departure", formatTime(getDepartureValue(bus))],
        ["Arrival", formatTime(getArrivalValue(bus))],
        ["Duration", formatDuration(getDuration(bus))],
        ["Bus type", getBusType(bus) || "Not specified"],
        ["Seats shown", getSeats(bus) > 0 ? getSeats(bus) : "Not provided"],
        ["Fare", fare > 0 ? "₹" + fare.toLocaleString("en-IN") : "Unavailable"],
        ["Currency", bus.currency || "INR"],
        ["Listing status", getListingLabel(bus)],
        ["Last updated", bus.last_updated || bus.lastUpdated || "Not provided"]
      ];
      const body = modal.querySelector("#blDetailsBody");
      const routeFrom = getRouteName(bus, "source", "Not specified");
      const routeTo = getRouteName(bus, "destination", "Not specified");
      const demoListing = isDemoBus(bus);
      const amenitySource = getValue(bus, ["amenities", "features", "facilities", "onboard_amenities"], []);
      const amenityList = Array.isArray(amenitySource)
        ? amenitySource.map(item => typeof item === "string" ? item : item?.name || item?.label).filter(Boolean)
        : typeof amenitySource === "string"
          ? amenitySource.split(/[,;|]/).map(item => item.trim()).filter(Boolean)
          : amenitySource && typeof amenitySource === "object"
            ? Object.entries(amenitySource).filter(([, enabled]) => enabled === true || enabled === "true").map(([name]) => name.replace(/[_-]/g, " "))
            : [];
      const routeStopSource = getValue(bus, ["route_stops", "intermediate_stops", "stops", "via"], []);
      const routeStops = Array.isArray(routeStopSource)
        ? routeStopSource.map(stop => typeof stop === "string" ? { name: stop } : stop && typeof stop === "object" ? { name: stop.name || stop.city || stop.location || stop.stop_name || stop.title, time: stop.time || stop.arrival_time || stop.departure_time } : null).filter(stop => stop && stop.name)
        : typeof routeStopSource === "string"
          ? routeStopSource.split(/[,;|]/).map(name => name.trim()).filter(Boolean).map(name => ({ name }))
          : [];
      const routeStopsMarkup = routeStops.length
        ? routeStops.map(stop => '<div class="bl-route-stop"><span class="bl-route-stop-dot" aria-hidden="true"></span><div><strong>' + safeText(stop.name) + '</strong>' + (stop.time ? '<small>' + safeText(stop.time) + '</small>' : '') + '</div></div>').join("")
        : '<p class="bl-route-stops-empty">Intermediate stops have not been provided for this listing.</p>';
      const normalizePoints = (source) => {
        const list = Array.isArray(source) ? source : source && typeof source === "object" ? [source] : typeof source === "string" ? source.split(/[;|]/).map(name => name.trim()).filter(Boolean).map(name => ({name})) : [];
        return list.map(point => {
          if (typeof point === "string") return {name:point};
          if (!point || typeof point !== "object") return null;
          const lat = Number(point.latitude ?? point.lat ?? point.location?.latitude ?? point.location?.lat);
          const lng = Number(point.longitude ?? point.lng ?? point.lon ?? point.location?.longitude ?? point.location?.lng);
          const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
          return {
            name: point.name || point.title || point.location_name || point.stop_name || point.city || "Named stop",
            address: point.address || point.full_address || point.address_line || point.location?.address || "",
            landmark: point.landmark || point.nearby_landmark || point.nearbyLandmark || "",
            time: point.time || point.pickup_time || point.departure_time || point.arrival_time || "",
            lat: hasCoords ? lat : null,
            lng: hasCoords ? lng : null
          };
        }).filter(Boolean);
      };
      const boardingPoints = normalizePoints(getValue(bus, ["boarding_points","boardingPoints","pickup_points","pickupPoints","boardingPointsList","pickup_locations"], []));
      const droppingPoints = normalizePoints(getValue(bus, ["dropping_points","droppingPoints","drop_points","dropPoints","dropoff_points","dropOffPoints","dropping_locations"], []));
      const pointCardMarkup = (point, kind) => {
        // Only create a map destination from an actual address or validated coordinates.
        // A stop name or landmark alone is not precise enough to imply a verified map pin.
        const mapQuery = point.lat !== null && point.lng !== null ? point.lat + "," + point.lng : point.address;
        const mapUrl = mapQuery ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(mapQuery) : "";
        const detailCount = [point.time,point.address,point.landmark].filter(Boolean).length;
        return '<article class="bl-stop-location-card"><div class="bl-stop-location-top"><span class="bl-stop-location-pin ' + kind + '">' + (kind === "pickup" ? "P" : "D") + '</span><div><strong>' + safeText(point.name) + '</strong><small>' + (point.time ? '<span class="bl-stop-time-label">TIME · </span>' + safeText(point.time) : "Timing not supplied") + '</small></div></div>' +
          (point.address ? '<p><b>Address</b> ' + safeText(point.address) + '</p>' : '') +
          (point.landmark ? '<p><b>Nearby landmark</b> ' + safeText(point.landmark) + '</p>' : '') +
          '<div class="bl-stop-card-footer"><span>' + detailCount + ' of 3 details supplied</span>' +
          (mapUrl ? '<a href="' + safeText(mapUrl) + '" target="_blank" rel="noopener noreferrer">Open address in Google Maps ↗</a>' : '<span class="bl-stop-location-unavailable">Precise map address not supplied</span>') + '</div></article>';
      };
      const locationDetailsMarkup = (points, kind, title, empty) => '<section class="bl-stop-locations"><div class="bl-stop-locations-head"><div><span>' + (kind === "pickup" ? "START YOUR JOURNEY" : "COMPLETE YOUR JOURNEY") + '</span><h3>' + title + '</h3></div><small>' + (points.length ? points.length + (points.length === 1 ? " point supplied" : " points supplied") : "Unavailable") + '</small></div>' +
        (points.length ? '<div class="bl-stop-location-grid">' + points.map(point => pointCardMarkup(point,kind)).join("") + '</div>' : '<p class="bl-stop-locations-empty">' + empty + '</p>') + '</section>';
      const boardingDropMarkup = locationDetailsMarkup(boardingPoints,"pickup","Boarding points","No verified boarding locations have been supplied for this listing.") +
        locationDetailsMarkup(droppingPoints,"drop","Dropping points","No verified drop-off locations have been supplied for this listing.");
      // Cancellation and refund terms are displayed only when explicitly supplied.
      const cancellationRaw = getValue(bus, ["cancellation_policy","cancellationPolicy","cancellation_policies","cancellationPolicies","refund_policy","refundPolicy","cancellation_terms","cancellationTerms"], null);
      const cancellationSlabsRaw = getValue(bus, ["cancellation_slabs","cancellationSlabs","cancellation_policy_slabs","cancellationPolicySlabs"], []);
      const refundProcessingRaw = getValue(bus, ["refund_processing_time","refundProcessingTime","refund_timeline","refundTimeline"], null);
      const cancellationText = typeof cancellationRaw === "string" ? cancellationRaw.trim()
        : cancellationRaw && typeof cancellationRaw === "object" && !Array.isArray(cancellationRaw)
          ? String(cancellationRaw.description || cancellationRaw.text || cancellationRaw.terms || cancellationRaw.policy || "").trim() : "";
      const cancellationSlabs = Array.isArray(cancellationSlabsRaw) ? cancellationSlabsRaw.filter(item => item && typeof item === "object" && !Array.isArray(item)) : [];
      const slabMarkup = cancellationSlabs.map(slab => {
        const label = slab.label || slab.time_window || slab.timeWindow || slab.window || slab.description || "";
        const refund = slab.refund_percentage ?? slab.refundPercentage ?? slab.refund_percent ?? null;
        const deduction = slab.deduction_percentage ?? slab.deductionPercentage ?? slab.deduction_percent ?? null;
        const charge = slab.cancellation_charge ?? slab.cancellationCharge ?? slab.cancellation_fee ?? slab.cancellationFee ?? null;
        const fromHours = slab.from_hours_before_departure ?? slab.fromHoursBeforeDeparture ?? null;
        const toHours = slab.to_hours_before_departure ?? slab.toHoursBeforeDeparture ?? null;
        const details = [];
        if (refund !== null && refund !== "") details.push("Refund: " + safeText(refund) + "%");
        if (deduction !== null && deduction !== "") details.push("Deduction: " + safeText(deduction) + "%");
        if (charge !== null && charge !== "") details.push("Cancellation charge: " + safeText(charge));
        if (fromHours !== null || toHours !== null) details.push("Hours before departure: " + (fromHours !== null ? safeText(fromHours) : "—") + " to " + (toHours !== null ? safeText(toHours) : "—"));
        return '<div class="bl-cancel-slab"><strong>' + safeText(label || "Provider policy window") + '</strong>' + (details.length ? '<span>' + details.join(" · ") + '</span>' : '') + '</div>';
      }).join("");
      const hasCancellationTerms = Boolean(cancellationText || slabMarkup);
      const refundProcessingText = typeof refundProcessingRaw === "string" || typeof refundProcessingRaw === "number"
        ? String(refundProcessingRaw).trim()
        : refundProcessingRaw && typeof refundProcessingRaw === "object"
          ? String(refundProcessingRaw.description || refundProcessingRaw.text || refundProcessingRaw.estimate || "").trim() : "";
      const cancellationSource = isDemoBus(bus) ? "BusLens sample listing"
        : isVerifiedLiveBus(bus) ? String(getValue(bus,["providerName","provider_name","source"],"Connected provider"))
        : isOperatorSubmittedBus(bus) ? "Operator-submitted information · not verified" : "Database record · not verified";
      const cancellationMarkup = '<section class="bl-cancellation-panel ' + (isDemoBus(bus) ? "demo" : hasCancellationTerms ? "supplied" : "unavailable") + '" aria-label="Cancellation and refund information">' +
        '<div class="bl-cancellation-heading"><div><span>CLEAR TERMS BEFORE YOU BOOK</span><h3>Cancellation & refunds</h3></div><span class="bl-cancellation-tag">' + (isDemoBus(bus) ? "SAMPLE ONLY" : hasCancellationTerms ? "TERMS SUPPLIED" : "NOT PROVIDED") + '</span></div>' +
        (isDemoBus(bus) ?
          '<div class="bl-cancellation-demo-preview"><p>This is where a real provider’s cancellation rules will appear. The example below shows the information format only — it contains no actual policy values.</p>' +
          '<div class="bl-cancellation-preview-row"><span class="bl-cancellation-preview-mark" aria-hidden="true">01</span><div><strong>Cancellation window</strong><small>Provider-defined time window</small></div><em>Not supplied</em></div>' +
          '<div class="bl-cancellation-preview-row"><span class="bl-cancellation-preview-mark" aria-hidden="true">02</span><div><strong>Refund or deduction</strong><small>Displayed when confirmed by provider</small></div><em>Not supplied</em></div>' +
          '<div class="bl-cancellation-preview-row"><span class="bl-cancellation-preview-mark" aria-hidden="true">03</span><div><strong>Refund processing</strong><small>Provider’s stated processing estimate</small></div><em>Not supplied</em></div>' +
          '<span class="bl-cancellation-preview-note">UI PREVIEW ONLY · NO CANCELLATION OR REFUND PROMISES</span></div>' :
          hasCancellationTerms ? '<div class="bl-cancellation-copy">' + (cancellationText ? '<p>' + safeText(cancellationText) + '</p>' : '') + slabMarkup + '</div>' :
          '<p class="bl-cancellation-empty">Cancellation policy not supplied by the provider. Check the provider’s full terms before booking.</p>') +
        (refundProcessingText ? '<div class="bl-refund-timing"><small>REFUND PROCESSING ESTIMATE · PROVIDER-SUPPLIED</small><strong>' + safeText(refundProcessingText) + '</strong></div>' : '') +
        '<div class="bl-cancellation-source">Information source: ' + safeText(cancellationSource) + (isDemoBus(bus) ? '. Sample only — not a real offer or booking.' : '. BusLens does not calculate or guarantee cancellation charges or refund timing.') + '</div></section>';
      const trackingLatRaw = getValue(bus, ["live_latitude", "liveLatitude", "gps_latitude", "gpsLatitude", "latitude"], null);
      const trackingLngRaw = getValue(bus, ["live_longitude", "liveLongitude", "gps_longitude", "gpsLongitude", "longitude"], null);
      const trackingLat = Number(trackingLatRaw), trackingLng = Number(trackingLngRaw);
      const trackingCoordsValid = trackingLatRaw !== null && trackingLatRaw !== "" && trackingLngRaw !== null && trackingLngRaw !== "" && Number.isFinite(trackingLat) && Number.isFinite(trackingLng) && trackingLat >= -90 && trackingLat <= 90 && trackingLng >= -180 && trackingLng <= 180;
      const trackingAllowed = isVerifiedLiveBus(bus) && !isDemoBus(bus);
      const trackingPosition = trackingAllowed && trackingCoordsValid;
      const trackingEtaRaw = trackingAllowed ? getValue(bus, ["live_eta", "liveEta", "estimated_arrival", "estimatedArrival", "eta"], null) : null;
      const trackingUpdatedRaw = trackingAllowed ? getValue(bus, ["gps_updated_at", "gpsUpdatedAt", "location_updated_at", "locationUpdatedAt", "tracking_updated_at"], null) : null;
      const trackingProgressRaw = trackingAllowed ? getValue(bus, ["journey_progress", "journeyProgress", "tracking_status", "trackingStatus"], null) : null;
      const trackingEta = trackingEtaRaw === null || trackingEtaRaw === "" ? "" : String(trackingEtaRaw);
      const trackingUpdated = trackingUpdatedRaw ? formatTime(trackingUpdatedRaw) : "";
      const trackingProgress = trackingProgressRaw === null || trackingProgressRaw === "" ? "" : String(trackingProgressRaw);
      const trackingMapUrl = trackingPosition ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(trackingLat + "," + trackingLng) : "";
      const trackingMarkup = '<section class="bl-live-tracking-card ' + (trackingPosition ? "available" : "unavailable") + '" aria-label="Live bus tracking information">' +
        '<div class="bl-live-tracking-head"><div><span>JOURNEY VISIBILITY</span><h3>Live bus tracking</h3></div><span class="bl-live-tracking-status">' + (trackingPosition ? "LIVE LOCATION" : "NOT AVAILABLE") + '</span></div>' +
        (trackingPosition
          ? '<p class="bl-live-tracking-copy">Latest provider location is available. Open the map to view the reported position.</p><div class="bl-live-tracking-map"><span aria-hidden="true">⌖</span><div><strong>Provider-reported bus position</strong><small>' + safeText(trackingLat.toFixed(5) + ", " + trackingLng.toFixed(5)) + '</small></div></div><a class="bl-live-tracking-link" href="' + trackingMapUrl + '" target="_blank" rel="noopener noreferrer">View reported location on map ↗</a>'
            : '<p class="bl-live-tracking-copy">' + (isDemoBus(bus) ? "Live tracking is not available in this sample preview. No simulated bus position is shown." : "The connected listing has not supplied a verified live GPS position. BusLens will show tracking here when provider location data is available.") + '</p>') +
        '<div class="bl-live-tracking-meta">' +
        (trackingEta ? '<span><small>PROVIDER ETA</small><strong>' + safeText(trackingEta) + '</strong></span>' : '<span><small>ARRIVAL ESTIMATE</small><strong>Not supplied</strong></span>') +
        (trackingUpdated ? '<span><small>LOCATION UPDATED</small><strong>' + safeText(trackingUpdated) + '</strong></span>' : '<span><small>LAST LOCATION UPDATE</small><strong>Not supplied</strong></span>') +
        (trackingProgress ? '<span><small>JOURNEY STATUS</small><strong>' + safeText(trackingProgress) + '</strong></span>' : '') +
        '</div><small class="bl-live-tracking-foot">Tracking is displayed only from provider-supplied, verified data. A live feed or ETA is not guaranteed.</small></section>';
      const operatorRating = getValue(bus, ["operator_rating", "rating", "average_rating"], null);
      const trustStatus = isDemoBus(bus)
        ? {label:"Demo sample",detail:"Illustrative listing only. No real operator or inventory is represented.",tone:"demo"}
        : isVerifiedLiveBus(bus)
          ? {label:"Live inventory verified",detail:"This listing passed BusLens provider-gateway checks for a live provider response. This is not a government accreditation or a quality certification of the operator.",tone:"verified"}
          : isOperatorSubmittedBus(bus)
            ? {label:"Operator-submitted · not verified",detail:"Information was submitted by an operator but has not passed BusLens live-inventory verification.",tone:"pending"}
            : {label:"Database record · not verified",detail:"This is a stored listing record. Live availability and operator claims have not been verified by BusLens.",tone:"unverified"};
      const trustSource = isDemoBus(bus) ? "BusLens sample data"
        : isVerifiedLiveBus(bus) ? (getValue(bus,["providerName","provider_name","source"],"Connected provider"))
        : isOperatorSubmittedBus(bus) ? "Operator submission"
        : "BusLens database";
      const trustUpdatedRaw = getValue(bus,["lastUpdated","last_updated","updated_at","updatedAt"],null);
      const trustUpdated = trustUpdatedRaw ? formatTime(trustUpdatedRaw) : "Update time not supplied";
      const trustPanelMarkup = '<section class="bl-trust-panel ' + trustStatus.tone + '" aria-label="Listing verification status">' +
        '<div class="bl-trust-head"><span class="bl-trust-icon" aria-hidden="true">' + (trustStatus.tone==="verified"?"✓":trustStatus.tone==="demo"?"i":"!") + '</span><div><span class="bl-trust-kicker">BUSLENS LISTING TRANSPARENCY</span><h3>' + trustStatus.label + '</h3></div><span class="bl-trust-state">' + (trustStatus.tone==="verified"?"LIVE FEED":trustStatus.tone==="demo"?"SAMPLE":"UNVERIFIED") + '</span></div>' +
        '<p>' + trustStatus.detail + '</p><div class="bl-trust-meta"><span><small>DATA SOURCE</small><strong>' + safeText(trustSource) + '</strong></span><span><small>LAST UPDATED</small><strong>' + safeText(trustUpdated) + '</strong></span></div>' +
        '<div class="bl-trust-foot">BusLens verification describes the listing feed status only. Always review the operator’s terms and final details before travelling.</div></section>';
      const operatorReviews = getValue(bus, ["review_count", "reviews_count", "rating_count"], null);
      const amenityMarkup = amenityList.length
        ? amenityList.map(item => `<span class="bl-amenity-chip"><i aria-hidden="true">✓</i>${safeText(item)}</span>`).join("")
        : '<p class="bl-amenity-empty">Amenities have not been supplied for this listing yet. BusLens will only show facilities confirmed by the operator or booking provider.</p>';
      const operatorRatingMarkup = operatorRating !== null && operatorRating !== "" && Number.isFinite(Number(operatorRating))
        ? `<div class="bl-operator-rating"><strong>★ ${safeText(operatorRating)}</strong>${operatorReviews !== null && operatorReviews !== "" ? `<span>${safeText(operatorReviews)} reviews</span>` : ""}<small>Source-provided rating</small></div>`
        : '<div class="bl-operator-rating is-unavailable"><strong>Rating unavailable</strong><small>No verified rating supplied</small></div>';
      body.innerHTML = `
        <section class="bl-details-summary">
          <div style="font-size:10px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:var(--muted,#687790);margin-bottom:9px">${demoListing ? "DEMO JOURNEY · NOT BOOKABLE" : isVerifiedLiveBus(bus) ? "LIVE-VERIFIED JOURNEY" : "JOURNEY INFORMATION"}</div>
          <div style="font-size:21px;font-weight:900;line-height:1.3;letter-spacing:-.6px">${safeText(routeFrom)} <span aria-hidden="true" style="color:var(--muted,#687790)">→</span> ${safeText(routeTo)}</div>
          <div class="bl-details-timeline">
            <div><strong style="display:block">${safeText(formatTime(getDepartureValue(bus)))}</strong><span style="display:block;color:var(--muted,#687790);font-weight:850;margin-top:4px">DEPARTURE</span></div>
            <div style="text-align:center;padding-top:2px"><span style="display:block;font-size:12px;font-weight:850;margin-bottom:9px;color:var(--muted,#687790)">${safeText(formatDuration(getDuration(bus)))}</span><span class="bl-route-track" aria-hidden="true"><i></i></span><span style="display:block;color:var(--muted,#687790);font-weight:850;margin-top:7px">JOURNEY</span></div>
            <div style="text-align:right"><strong style="display:block">${safeText(formatTime(getArrivalValue(bus)))}</strong><span style="display:block;color:var(--muted,#687790);font-weight:850;margin-top:4px">ARRIVAL</span></div>
          </div>
        </section>
        <section class="bl-route-stops-card" aria-label="Route stop information">
          <div class="bl-route-stops-heading"><div><span>YOUR ROUTE</span><h3>Stops along the way</h3></div><small>${routeStops.length ? routeStops.length + " listed" : "Details unavailable"}</small></div>
          <div class="bl-route-stop-list">
            <div class="bl-route-stop is-origin"><span class="bl-route-stop-dot" aria-hidden="true"></span><div><strong>${safeText(routeFrom)}</strong><small>Departure · ${safeText(formatTime(getDepartureValue(bus)))}</small></div></div>
            ${routeStopsMarkup}
            <div class="bl-route-stop is-destination"><span class="bl-route-stop-dot" aria-hidden="true"></span><div><strong>${safeText(routeTo)}</strong><small>Arrival · ${safeText(formatTime(getArrivalValue(bus)))}</small></div></div>
          </div>
          <p class="bl-route-stops-note">Only stops supplied by the listing are shown. Confirm boarding and drop-off details with the provider.</p>
        </section>
        ${boardingDropMarkup}
        ${cancellationMarkup}
        ${trackingMarkup}
        ${trustPanelMarkup}
        <section class="bl-operator-profile">
          <div class="bl-operator-profile-head">
            <div><span class="bl-operator-profile-kicker">OPERATOR SNAPSHOT</span><h3>${safeText(getOperator(bus))}</h3><p>${safeText(getBusType(bus) || "Bus type not provided")}</p></div>
            ${operatorRatingMarkup}
          </div>
          <div class="bl-operator-profile-divider"></div>
          <div class="bl-amenity-heading"><strong>Onboard amenities</strong><span>${amenityList.length ? amenityList.length + " supplied" : "Awaiting operator data"}</span></div>
          <div class="bl-amenity-list">${amenityMarkup}</div>
        </section>
        <h3 style="font-size:14px;margin:18px 0 8px">Bus and fare information</h3>
        ${fields.map(([label,value]) => '<div class="bl-details-row"><span>' + safeText(label) + '</span><strong>' + safeText(value) + '</strong></div>').join("")}
      `;
      if (demoListing) body.innerHTML += '<p class="bl-demo-warning">DEMO ONLY — This is sample information, not live operator inventory. It cannot be booked or paid for.</p>';
      else if (!isVerifiedLiveBus(bus)) body.innerHTML += '<p class="bl-demo-warning">This listing is not independently verified as live inventory and is not bookable through BusLens.</p>';
      modal.classList.add("open");
    });
  });

  resultsBox.querySelectorAll(".bl-preview-booking-btn").forEach(button => {
    button.addEventListener("click", () => {
      const bus = buses[Number(button.dataset.previewBookingIndex)];
      if (!bus || !isDemoBus(bus)) return;
      const baseFare = getFare(bus);
      const busType = getBusType(bus) || "Bus";
      const sleeper = /sleeper/i.test(busType);
      const routeFrom = getRouteName(bus, "source", "Origin");
      const routeTo = getRouteName(bus, "destination", "Destination");
      let modal = document.getElementById("blBookingPreview");
      if (!modal) {
        modal = document.createElement("div");
        modal.id = "blBookingPreview";
        document.body.appendChild(modal);
      }
      modal.innerHTML = `
        <section class="bl-booking-preview-panel" role="dialog" aria-modal="true" aria-labelledby="blBookingPreviewTitle">
          <div class="bl-booking-preview-top"><div><span class="bl-booking-preview-kicker">BUSLENS · PRODUCT PREVIEW</span><h2 id="blBookingPreviewTitle">Your journey, thoughtfully planned</h2></div><button type="button" class="bl-booking-preview-close" aria-label="Close preview">✕</button></div>
          <div class="bl-booking-demo-banner">DEMO ONLY · NOT A REAL RESERVATION · NO PAYMENT</div>
          <div class="bl-booking-route"><strong>${safeText(routeFrom)}</strong><span>→</span><strong>${safeText(routeTo)}</strong></div>
          <div class="bl-booking-section"><div class="bl-booking-section-title"><span>01</span><div><h3>Select your ${sleeper ? "berths" : "seats"}</h3><p>${safeText(busType)} · Select up to ${Math.max(1,Math.min(5,Number(document.querySelector("#travellers")?.value||1)))} sample ${sleeper ? "berths" : "seats"} for this journey.</p></div></div>
            <div class="bl-seat-legend"><span><i class="available"></i> Available</span><span><i class="selected"></i> Selected</span><span><i class="unavailable"></i> Unavailable</span></div>
            <div class="bl-seat-map ${sleeper ? "is-sleeper" : "is-seater"}">
              <div class="bl-seat-driver">${sleeper ? "FRONT OF BUS" : "DRIVER / FRONT"}</div>
              ${sleeper ? `<div class="bl-decks-scroll" aria-label="Swipe horizontally to view both sample decks">${["L","U"].map((deck,deckIndex)=>`<section class="bl-deck-card" aria-label="${deckIndex===0?"Lower deck":"Upper deck"}"><div class="bl-deck-label"><span>${deckIndex===0?"Lower deck":"Upper deck"}</span><small>${deckIndex===0?"DECK 1":"DECK 2"} · SAMPLE</small></div><div class="bl-deck-layout"><div class="bl-deck-side">${[1,2,3].map(n=>{const name=deck+n;const unavailable=["L3","U2"].includes(name);return `<button type="button" class="bl-seat ${unavailable?"unavailable":"available"}" data-seat="${name}" data-addon="60" ${unavailable?"disabled":""} aria-pressed="false"><strong>${name}</strong><small>${unavailable?"Unavailable":"Window berth"}</small><span class="bl-window-mark">WINDOW · +₹60</span></button>`;}).join("")}</div><div class="bl-deck-aisle">AISLE</div><div class="bl-deck-side">${[4,5,6].map(n=>{const name=deck+n;const unavailable=["L3","U2"].includes(name);return `<button type="button" class="bl-seat ${unavailable?"unavailable":"available"}" data-seat="${name}" data-addon="0" ${unavailable?"disabled":""} aria-pressed="false"><strong>${name}</strong><small>${unavailable?"Unavailable":"Standard berth"}</small></button>`;}).join("")}</div></div></section>`).join("")}</div><div class="bl-deck-progress" aria-label="Deck scroll position"><span class="bl-deck-progress-track"><span class="bl-deck-progress-thumb"></span></span><span class="bl-deck-progress-label">1 / 2 · Swipe for upper deck</span></div>` : `<div class="bl-deck-layout"><div class="bl-deck-side">${[1,2,3,4,5,6].map(n=>{const unavailable=[4].includes(n);const window=[1,3,5].includes(n);return `<button type="button" class="bl-seat ${unavailable?"unavailable":"available"}" data-seat="${n}" data-addon="${window?60:0}" ${unavailable?"disabled":""} aria-pressed="false"><strong>${n}</strong><small>${unavailable?"Unavailable":window?"Window · +₹60":"Standard"}</small></button>`;}).join("")}</div><div class="bl-deck-aisle">AISLE</div><div class="bl-deck-side">${[7,8,9,10,11,12].map(n=>{const unavailable=[9].includes(n);const window=[8,10,12].includes(n);return `<button type="button" class="bl-seat ${unavailable?"unavailable":"available"}" data-seat="${n}" data-addon="${window?60:0}" ${unavailable?"disabled":""} aria-pressed="false"><strong>${n}</strong><small>${unavailable?"Unavailable":window?"Window · +₹60":"Standard"}</small></button>`;}).join("")}</div></div>`}
            </div><p class="bl-seat-selection-status" id="blPreviewSelectionStatus">No ${sleeper?"berths":"seats"} selected yet. Choose the number you need; the fare updates automatically.</p><p class="bl-seat-price-note">Illustrative layout only — not a real operator floor plan. Sample window seats/berths include a ₹60 add-on.</p>
          </div>
          <div class="bl-booking-section"><div class="bl-booking-section-title"><span>02</span><div><h3>Boarding and dropping points</h3><p>Sample locations only; actual stops come from the operator.</p></div></div>
            <label class="bl-booking-select-label">BOARDING POINT<select id="blPreviewBoarding"><option>${safeText(routeFrom)} · Main bus stand · 5:30 PM (sample)</option><option>${safeText(routeFrom)} · Central pickup point · 5:50 PM (sample)</option></select></label>
            <label class="bl-booking-select-label">DROPPING POINT<select id="blPreviewDropping"><option>${safeText(routeTo)} · Central bus terminal · arrival-time stop (sample)</option><option>${safeText(routeTo)} · City centre stop · later stop (sample)</option></select></label>
          </div>
          <div class="bl-booking-section"><div class="bl-booking-section-title"><span>03</span><div><h3>Passenger information</h3><p>A clear passenger overview, without collecting personal information in this demo.</p></div></div><div class="bl-passenger-experience"><div class="bl-passenger-experience-head"><span>TRAVELLERS</span><strong>${Math.max(1,Math.min(5,Number(document.querySelector("#travellers")?.value||1)))} passenger(s) selected</strong></div><div class="bl-passenger-cards">${Array.from({length:Math.max(1,Math.min(5,Number(document.querySelector("#travellers")?.value||1)))},(_,i)=>'<div class="bl-passenger-card"><span class="bl-passenger-avatar" aria-hidden="true">'+(i+1)+'</span><div><strong>Passenger '+(i+1)+'</strong><small>Details added securely at provider checkout</small></div><span class="bl-passenger-pending">NOT ENTERED</span></div>').join("")}</div><div class="bl-passenger-privacy"><strong>Privacy by design</strong><span>No names, phone numbers, ages or identity details are requested or stored in this preview. Real passenger details should be entered only through an authorised, secure booking provider.</span></div></div></div>
          <aside class="bl-booking-summary"><div class="bl-itinerary-hero"><span class="bl-itinerary-eyebrow">YOUR SAMPLE ITINERARY</span><div class="bl-itinerary-route"><strong>${safeText(routeFrom)}</strong><span aria-hidden="true">→</span><strong>${safeText(routeTo)}</strong></div><div class="bl-itinerary-times"><div><small>DEPARTURE</small><strong>${safeText(formatTime(getDepartureValue(bus)))}</strong></div><i aria-hidden="true"></i><div><small>ARRIVAL</small><strong>${safeText(formatTime(getArrivalValue(bus)))}</strong></div></div><div class="bl-itinerary-meta"><span>${safeText(getBusType(bus)||"Bus type not supplied")}</span><span>${Math.max(1,Math.min(5,Number(document.querySelector("#travellers")?.value||1)))} passenger(s)</span></div></div><div class="bl-itinerary-stops"><div><span class="bl-itinerary-stop-dot"></span><section><small>BOARDING POINT</small><strong id="blPreviewBoardingSummary">Choose a point</strong></section></div><div><span class="bl-itinerary-stop-dot bl-itinerary-stop-dot--destination"></span><section><small>DROPPING POINT</small><strong id="blPreviewDroppingSummary">Choose a point</strong></section></div></div><div class="bl-itinerary-seat-row"><span>SELECTED ${sleeper?"BERTH":"SEAT"}</span><strong id="blPreviewSeat">None selected</strong></div><div class="bl-itinerary-fare-label">FARE BREAKDOWN · SAMPLE ONLY</div><div class="bl-itinerary-fare-row"><span>Base sample fare</span><strong id="blPreviewFare">${baseFare>0?formatINR(baseFare):"Unavailable"}</strong></div><div class="bl-itinerary-fare-row"><span>Seat / berth add-ons</span><strong id="blPreviewSeatAddon">${formatINR(0)}</strong></div><div class="bl-itinerary-fare-row"><span>Convenience fee (sample)</span><strong>${formatINR(25)}</strong></div><div class="bl-booking-total"><span>Estimated sample total</span><strong id="blPreviewTotal">${baseFare>0?formatINR(baseFare+25):"Unavailable"}</strong></div></aside>
          <section class="bl-journey-checklist" aria-label="Journey preparation checklist"><div class="bl-journey-checklist-head"><div><span>TRAVEL SMARTER</span><h3>Your journey checklist</h3></div><small>PREVIEW</small></div><div class="bl-journey-checklist-items"><div><i aria-hidden="true">01</i><span><strong>Confirm your boarding point</strong><small>Check the selected pickup location and provider instructions.</small></span></div><div><i aria-hidden="true">02</i><span><strong>Review reporting time</strong><small>Use the confirmed time shown on your real ticket.</small></span></div><div><i aria-hidden="true">03</i><span><strong>Keep your ticket handy</strong><small>Follow the operator’s accepted ticket and identification requirements.</small></span></div></div></section>
          <p class="bl-booking-preview-note">This interactive screen is a design demonstration only. Seats, stops and fares are fictional sample data and cannot be reserved or paid for.</p>
        </section>`;
      // Hydrate the itinerary summary explicitly from the selected sample bus.
      const itineraryRoute = modal.querySelector(".bl-itinerary-route");
      if (itineraryRoute) {
        const routeParts = itineraryRoute.querySelectorAll("strong");
        if (routeParts[0]) routeParts[0].textContent = routeFrom;
        if (routeParts[1]) routeParts[1].textContent = routeTo;
      }
      const itineraryTimes = modal.querySelectorAll(".bl-itinerary-times > div > strong");
      if (itineraryTimes[0]) itineraryTimes[0].textContent = formatTime(getDepartureValue(bus));
      if (itineraryTimes[1]) itineraryTimes[1].textContent = formatTime(getArrivalValue(bus));
      const itineraryMeta = modal.querySelectorAll(".bl-itinerary-meta > span");
      if (itineraryMeta[0]) itineraryMeta[0].textContent = busType;
      if (itineraryMeta[1]) itineraryMeta[1].textContent = String(Math.max(1,Math.min(5,Number(document.querySelector("#travellers")?.value||1)))) + " passenger(s)";
      modal.classList.add("open");
      const deckScroller = modal.querySelector(".bl-decks-scroll");
      if (deckScroller) {
        const progressLabel = modal.querySelector(".bl-deck-progress-label");
        const progressThumb = modal.querySelector(".bl-deck-progress-thumb");
        const updateDeckProgress = () => {
          const maxScroll = Math.max(1, deckScroller.scrollWidth - deckScroller.clientWidth);
          const ratio = Math.min(1, Math.max(0, deckScroller.scrollLeft / maxScroll));
          if (progressThumb) progressThumb.style.transform = `translateX(${ratio * 100}%)`;
          if (progressLabel) progressLabel.textContent = ratio > .5 ? "2 / 2 · Upper deck" : "1 / 2 · Swipe for upper deck";
        };
        deckScroller.addEventListener("scroll", updateDeckProgress, { passive: true });
        requestAnimationFrame(updateDeckProgress);
      }
      const close = () => modal.classList.remove("open");
      modal.querySelector(".bl-booking-preview-close").addEventListener("click", close);
      modal.onclick = event => { if (event.target === modal) close(); };
      const maxSelection = Math.max(1,Math.min(5,Number(document.querySelector("#travellers")?.value||1)));
      const updateSummary = () => {
        const seats = [...modal.querySelectorAll(".bl-seat.is-selected")];
        const addon = seats.reduce((sum,seat)=>sum+Number(seat.dataset.addon||0),0);
        const boarding = modal.querySelector("#blPreviewBoarding").value;
        const dropping = modal.querySelector("#blPreviewDropping").value;
        const names = seats.map(seat=>seat.dataset.seat);
        const baseTotal = baseFare>0?baseFare*seats.length:0;
        modal.querySelector("#blPreviewSeat").textContent = names.length ? names.join(", ") : "None selected";
        modal.querySelector("#blPreviewFare").textContent = baseFare>0?formatINR(baseTotal):"Unavailable";
        modal.querySelector("#blPreviewSeatAddon").textContent = formatINR(addon);
        modal.querySelector("#blPreviewBoardingSummary").textContent = boarding;
        modal.querySelector("#blPreviewDroppingSummary").textContent = dropping;
        modal.querySelector("#blPreviewTotal").textContent = baseFare>0?formatINR(baseTotal+addon+25):"Unavailable";
        modal.querySelector("#blPreviewSelectionStatus").textContent = names.length
          ? `${names.length} of ${maxSelection} selected: ${names.join(", ")}. Tap a selected berth/seat again to remove it.`
          : `No ${sleeper?"berths":"seats"} selected yet. Choose up to ${maxSelection}; the fare updates automatically.`;
      };
      modal.querySelectorAll(".bl-seat.available").forEach(seatButton => {
        seatButton.addEventListener("click", () => {
          const alreadySelected = seatButton.classList.contains("is-selected");
          if (!alreadySelected && modal.querySelectorAll(".bl-seat.is-selected").length >= maxSelection) {
            const status = modal.querySelector("#blPreviewSelectionStatus");
            status.textContent = `You selected the maximum of ${maxSelection}. Change the traveller count on the search form to select more.`;
            return;
          }
          seatButton.classList.toggle("is-selected",!alreadySelected);
          seatButton.setAttribute("aria-pressed",String(!alreadySelected));
          updateSummary();
        });
      });
      modal.querySelector("#blPreviewBoarding").addEventListener("change", updateSummary);
      modal.querySelector("#blPreviewDropping").addEventListener("change", updateSummary);
      updateSummary();
      modal.querySelector(".bl-booking-preview-close").focus();
    });
  });

  resultsBox.querySelectorAll(".bl-favourite-route").forEach(button => {
    button.addEventListener("click", () => {
      const key = "buslens_favourite_routes_v1";
      const source = button.dataset.source || "";
      const destination = button.dataset.destination || "";
      try {
        const stored = JSON.parse(localStorage.getItem(key) || "[]");
        const favourites = Array.isArray(stored) ? stored : [];
        const exists = favourites.some(item =>
          String(item.source).toLowerCase() === source.toLowerCase() &&
          String(item.destination).toLowerCase() === destination.toLowerCase()
        );
        if (exists) {
          button.textContent = "★ Already favourited";
          return;
        }
        favourites.unshift({source, destination, addedAt: new Date().toISOString()});
        localStorage.setItem(key, JSON.stringify(favourites.slice(0, 30)));
        button.textContent = "★ Added to favourites";
        button.disabled = true;
      } catch (error) {
        console.error("BusLens favourite route error:", error);
        alert("Could not save this favourite route on this device.");
      }
    });
  });

  resultsBox.querySelectorAll(".bl-save-journey").forEach(button => {
    button.addEventListener("click", async () => {
  const routeId = button.dataset.routeId;
const journeyDate = dateInput?.value || null;

      if (!routeId) {
        alert("Route ID is missing.");
        return;
      }

      try {
        const user = await getCurrentUser();
        if (!user) {
          alert("Please sign in to save a journey.");
          return;
        }

        button.disabled = true;
        button.textContent = "Saving...";
        const saved = await saveJourney(routeId, journeyDate);
        button.textContent = "Saved ✓";
        if (saved?.alreadySaved) {
          alert("This journey is already in your Saved Journeys.");
        } else {
          alert("Journey saved successfully!");
        }
      } catch (error) {
        console.error("BusLens save journey error:", error);
        button.textContent = "Save Journey";
        alert("Could not save journey. Please try again.");
      } finally {
        button.disabled = false;
      }
    });
  });
}

// ==========================================
// PROVIDER RESULT NORMALIZATION
// ==========================================

function getVerifiedProviderListings(gateway, searchedSource, searchedDestination) {
  const providers = Array.isArray(gateway?.providers) ? gateway.providers : [];

  return providers
    .filter(provider =>
      provider?.success === true &&
      provider?.status === "LIVE" &&
      Array.isArray(provider.results)
    )
    .flatMap(provider => provider.results)
    .filter(bus =>
      bus &&
      bus.isLiveVerified === true &&
      typeof bus.fare === "number" &&
      Number.isFinite(bus.fare) &&
      bus.fare >= 0
    )
    .map(bus => ({
      providerId: bus.providerId,
      providerTripId: bus.providerTripId,
      providerName: bus.providerName || "Verified provider",
      operator_name: bus.providerName || "Verified provider",
      source: bus.source || searchedSource,
      destination: bus.destination || searchedDestination,
      departure_time: bus.departureTime,
      arrival_time: bus.arrivalTime,
      bus_type: bus.busType || "Bus",
      is_ac: bus.isAC,
      fare: bus.fare,
      currency: bus.currency || "INR",
      available_seats: bus.availableSeats,
      bookingUrl: bus.bookingUrl || null,
      isBookable: bus.isBookable === true,
      isLiveVerified: true,
      lastUpdated: bus.lastUpdated || null,
      data_source: "PROVIDER_LIVE",
      _buslensSource: "PROVIDER_LIVE"
    }));
}

function getGatewayMessage(gateway) {
  if (!gateway) {
    return "Provider gateway could not be reached. Database listings, if any, are shown separately and are not live-verified.";
  }

  const summary = gateway.providerSummary || {};
  const checked = Number(summary.checked ?? summary.total ?? 0);
  const live = Number(summary.live ?? 0);

  if (gateway.status === "READY_FOR_PROVIDER_INTEGRATION" || checked === 0) {
    return "No authorized live bus inventory providers are connected yet. Database listings are not live-verified.";
  }

  if (live === 0) {
    return "No provider returned verified live inventory for this search. Database listings are not live-verified.";
  }

  return `${live} provider(s) returned verified live inventory. Provider results are shown separately from database records.`;
}

// Store a small, device-local history of successful searches.
function rememberRecentSearch(source, destination, date, demoMode) {
  try {
    const key = "buslens_recent_searches_v1";
    const existing = JSON.parse(localStorage.getItem(key) || "[]");
    const entry = {
      source,
      destination,
      journeyDate: date,
      demoMode: Boolean(demoMode),
      searchedAt: new Date().toISOString()
    };
    const deduped = Array.isArray(existing)
      ? existing.filter(item =>
          !(String(item.source).toLowerCase() === source.toLowerCase() &&
            String(item.destination).toLowerCase() === destination.toLowerCase() &&
            String(item.journeyDate || "") === date &&
            Boolean(item.demoMode) === Boolean(demoMode))
        )
      : [];
    localStorage.setItem(key, JSON.stringify([entry, ...deduped].slice(0, 10)));
  } catch (error) {
    console.warn("Could not save recent BusLens search on this device:", error);
  }
}

// ==========================================
// BUS SEARCH
// ==========================================

if (form) {
  form.addEventListener("submit", async event => {
    event.preventDefault();

    if (searchInProgress) return;

    const source = fromInput?.value?.trim();
    const destination = toInput?.value?.trim();
    const date = dateInput?.value;
    const passengerCount = Number($("#travellers")?.value || 1);

    if (!source || !destination || !date) {
      alert("Please enter source, destination and journey date.");
      return;
    }

    if (source.localeCompare(destination, undefined, { sensitivity: "accent" }) === 0) {
      alert("Choose two different cities for your journey.");
      toInput?.focus();
      return;
    }

    // Validate the date as a real YYYY-MM-DD calendar date.
    const dateMatch = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(date);
    if (!dateMatch) {
      alert("Please select a valid journey date.");
      return;
    }

    const selectedDate = new Date(
      Number(dateMatch[1]),
      Number(dateMatch[2]) - 1,
      Number(dateMatch[3])
    );
    if (
      selectedDate.getFullYear() !== Number(dateMatch[1]) ||
      selectedDate.getMonth() !== Number(dateMatch[2]) - 1 ||
      selectedDate.getDate() !== Number(dateMatch[3])
    ) {
      alert("Please select a valid journey date.");
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (selectedDate < today) {
      alert("Journey date cannot be in the past.");
      return;
    }

    if (!Number.isInteger(passengerCount) || passengerCount < 1 || passengerCount > 5) {
      alert("Please select between 1 and 5 passengers.");
      return;
    }

    if (source.toLowerCase() === destination.toLowerCase()) {
      alert("Source and destination must be different.");
      return;
    }

    searchInProgress = true;

    if (resultsBox) {
      resultsBox.innerHTML = `
        <div class="bl-search-loading">
          Searching ${demoMode ? "sample" : "bus"} listings...
        </div>
      `;
    }

    try {
      if (demoMode) {
        demoPreviewAvailable = false;
        const demoRows = await searchBuses(source, destination, date, true);
        allBuses = (Array.isArray(demoRows) ? demoRows : [])
          .filter(bus => String(bus.data_source || "").toUpperCase() === "DEMO")
          .map(bus => ({ ...bus, _buslensSource: "DEMO" }));

        showSearchStatus("Demo Mode: these are sample listings only. They are not live inventory and cannot be booked.");
      } else {
        let gateway = null;

        try {
          gateway = await validateInventorySearch(source, destination, date);
          console.log("BusLens gateway response:", gateway);
        } catch (gatewayError) {
          console.warn("BusLens inventory gateway unavailable:", gatewayError);
        }

        const databaseRows = await searchBuses(source, destination, date, false);

        // Check whether clearly-labelled sample data exists for this exact route/date.
        // Keep the rows in scope for the safe, explicitly labelled preview fallback below.
        let previewRows = [];
        try {
          previewRows = await searchBuses(source, destination, date, true);
          demoPreviewAvailable = Array.isArray(previewRows) &&
            previewRows.some(bus => String(bus.data_source || "").trim().toUpperCase() === "DEMO");
        } catch (previewError) {
          demoPreviewAvailable = false;
          console.warn("BusLens demo preview check unavailable:", previewError);
        }

        const databaseListings = (Array.isArray(databaseRows) ? databaseRows : [])
          .filter(bus => String(bus.data_source || "").trim().toUpperCase() !== "DEMO")
          .map(bus => ({ ...bus, _buslensSource: "DATABASE" }));

        const providerListings = getVerifiedProviderListings(
          gateway,
          source,
          destination
        );

        allBuses = [...providerListings, ...databaseListings];

        // If no genuine inventory exists but clearly-labelled DEMO rows do,
        // show those sample cards instead of leaving the search apparently broken.
        // They remain visibly marked DEMO and are never treated as bookable.
        if (allBuses.length === 0 && Array.isArray(previewRows) && previewRows.length > 0) {
          const demoRows = previewRows
            .filter(bus => String(bus.data_source || "").trim().toUpperCase() === "DEMO")
            .map(bus => ({ ...bus, _buslensSource: "DEMO" }));
          if (demoRows.length > 0) {
            allBuses = demoRows;
            demoMode = true;
            const demoToggleInput = $("#blDemoMode");
            if (demoToggleInput) demoToggleInput.checked = true;
            showSearchStatus("No verified live inventory is connected for this route. Showing clearly labelled SAMPLE listings only — not real buses and not bookable.");
          } else {
            showSearchStatus(getGatewayMessage(gateway));
          }
        } else {
          showSearchStatus(getGatewayMessage(gateway));
        }
      }

      // Keep listings with unknown seat counts visible.
      // Hide only listings that report fewer seats than requested.
      allBuses = allBuses.filter(bus => {
        const seats = getSeats(bus);
        return seats === 0 || seats >= passengerCount;
      });

      filteredBuses = [...allBuses];
      createFilterPanel();
      renderBuses(filteredBuses);
      updateFilterCount();
      rememberRecentSearch(source, destination, date, demoMode);
      // Smoothly scroll to bus results after search completes.
      if (resultsBox) {
        resultsBox.style.scrollMarginTop = "90px";
        resultsBox.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      }
    } catch (error) {
      console.error("BusLens search error:", error);
      allBuses = [];
      filteredBuses = [];

      if (resultsBox) {
        resultsBox.innerHTML = `
          <div class="bl-empty">
            <h3>Search failed</h3>
            <p>${safeText(error.message || "Please try again.")}</p>
          </div>
        `;
      }

    } finally {
      searchInProgress = false;
    }
  });
} else {
  console.error("BusLens: Search form not found.");
}

// ==========================================
// BACKEND CONNECTION
// ==========================================

(async function checkConnection() {
  try {
    const status = await testBackendConnection();
    console.log("BusLens backend:", status.message);
  } catch (error) {
    console.warn("BusLens connection error:", error);
  }
})();

// ==========================================
// READY
// ==========================================

console.log("BusLens V6 Search Controller Loaded.");


// ==========================================
// BUSLENS INTERNATIONAL-INSPIRED RESULTS POLISH
// Original styling: comparison clarity, journey hierarchy and pricing trust.
// ==========================================
(() => {
  if (document.getElementById("bl-results-premium-polish")) return;
  const style = document.createElement("style");
  style.id = "bl-results-premium-polish";
  style.textContent = `
    #busResults .bl-bus-card{
      position:relative;isolation:isolate;overflow:hidden;
      border:1px solid var(--line,#e1e9e5)!important;
      border-radius:22px!important;
      padding:20px!important;
      background:linear-gradient(150deg,var(--card,#fff) 0%,var(--surface,#fbfdfb) 100%)!important;
      box-shadow:0 8px 26px rgba(24,55,43,.055)!important;
      transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease!important;
    }
    #busResults .bl-bus-card:before{
      content:"";position:absolute;inset:0 auto 0 0;width:3px;
      background:linear-gradient(180deg,#2b9a70,#b8d9c8);opacity:.9;z-index:-1
    }
    #busResults .bl-bus-card:hover{
      transform:translateY(-2px);
      border-color:rgba(39,137,99,.35)!important;
      box-shadow:0 14px 34px rgba(24,55,43,.09)!important
    }
    #busResults .bl-card-head{gap:12px;align-items:center!important;margin-bottom:8px}
    #busResults .bl-operator-kicker{letter-spacing:1.15px;font-size:9px!important;font-weight:850!important;color:#718279!important}
    #busResults .bl-operator-block h3{font-size:18px!important;letter-spacing:-.35px;line-height:1.25}
    #busResults .bl-demo-warning,#busResults .bl-source-label{
      border-radius:999px!important;letter-spacing:.15px;line-height:1.35;
      padding:7px 10px!important;font-size:9px!important
    }
    #busResults .bl-card-route{
      display:flex;align-items:center;gap:8px;flex-wrap:wrap;
      margin:13px 0 8px!important;font-size:12px!important;
      color:var(--muted,#75847b)!important
    }
    #busResults .bl-card-route strong{
      color:var(--text,#1b2d25)!important;font-size:14px;letter-spacing:-.15px
    }
    #busResults .bl-card-schedule{
      position:relative;border:1px solid var(--line,#e7eee9)!important;
      border-radius:16px!important;background:var(--surface2,#f5f8f5)!important;
      padding:16px 14px!important;margin:12px 0!important
    }
    #busResults .bl-card-schedule .bl-route-track{
      display:block;width:46px;height:2px;margin:0 auto 6px;
      background:linear-gradient(90deg,#b4c8bd,#25865f);position:relative
    }
    #busResults .bl-card-schedule .bl-route-track:before,
    #busResults .bl-card-schedule .bl-route-track:after{
      content:"";position:absolute;top:50%;width:6px;height:6px;
      border:1.5px solid #25865f;background:var(--surface2,#f5f8f5);
      border-radius:50%;transform:translateY(-50%)
    }
    #busResults .bl-card-schedule .bl-route-track:before{left:0}
    #busResults .bl-card-schedule .bl-route-track:after{right:0}
    #busResults .bl-card-schedule .bl-schedule-duration strong{
      font-size:11px!important;font-weight:850;color:var(--text,#34483d)
    }
    #busResults .bl-card-schedule small{letter-spacing:.75px;font-size:9px!important;font-weight:750}
    #busResults .bl-card-details{gap:7px!important;margin:11px 0 14px!important}
    #busResults .bl-card-details span{
      display:inline-flex;align-items:center;gap:5px;
      padding:7px 10px;border:1px solid var(--line,#e7eee9);
      border-radius:9px;background:var(--surface,#fff);
      font-size:10px!important;font-weight:700;color:var(--muted,#607166)!important
    }
    #busResults .bl-card-actions{
      display:flex;align-items:center;flex-wrap:wrap;gap:8px!important;
      margin:0 0 13px!important;padding-bottom:13px!important;
      border-bottom:1px solid var(--line,#e8eee9)!important
    }
    #busResults .bl-card-actions button{
      min-height:38px;border-radius:11px!important;font-weight:800!important;
      letter-spacing:.05px;transition:background .15s ease,border-color .15s ease
    }
    #busResults .bl-card-actions .bl-details-btn{
      background:var(--surface2,#f2f6f3)!important;color:var(--text,#263a30)!important;
      border:1px solid var(--line,#e0e9e3)!important
    }
    #busResults .bl-card-actions .bl-compare-btn{
      background:transparent!important;color:#247553!important;
      border:1px solid rgba(36,117,83,.28)!important
    }
    #busResults .bl-card-footer{
      align-items:center!important;gap:14px!important;
      padding:2px 0 0!important
    }
    #busResults .bl-bus-price{
      font-size:27px!important;font-weight:900!important;
      letter-spacing:-1px;color:var(--text,#20372b)!important
    }
    #busResults .bl-price-status{border-radius:999px!important}
    #busResults .bl-fare-breakdown{margin-top:8px}
    #busResults .bl-card-footer>div:last-child{
      display:flex;align-items:center;justify-content:flex-end;
      flex-wrap:wrap;gap:7px
    }
    #busResults .bl-card-footer .bl-book-now{
      border-radius:11px!important;min-height:42px;padding:10px 16px!important;
      background:#176b50!important;box-shadow:0 5px 13px rgba(23,107,80,.15)
    }
    #busResults .bl-bus-meta{font-size:9px!important;line-height:1.6}
    .dark #busResults .bl-bus-card{
      background:linear-gradient(150deg,var(--card,#17231f),var(--surface,#1b2924))!important;
      border-color:var(--line,#34463d)!important;
      box-shadow:0 9px 28px rgba(0,0,0,.2)!important
    }
    .dark #busResults .bl-card-schedule{background:var(--surface2,#22332c)!important;border-color:var(--line,#3b5146)!important}
    .dark #busResults .bl-card-schedule .bl-route-track:before,.dark #busResults .bl-card-schedule .bl-route-track:after{background:var(--surface2,#22332c)}
    .dark #busResults .bl-card-details span{background:var(--surface2,#22332c);border-color:var(--line,#3b5146);color:var(--muted,#b0c1b6)!important}
    .dark #busResults .bl-card-actions .bl-details-btn{background:var(--surface2,#22332c)!important;color:var(--text,#eef5f0)!important;border-color:var(--line,#3b5146)!important}
    .dark #busResults .bl-bus-price,.dark #busResults .bl-card-route strong{color:var(--text,#eef5f0)!important}
    @media(max-width:560px){
      #busResults .bl-bus-card{padding:16px!important;border-radius:19px!important}
      #busResults .bl-card-head{align-items:flex-start!important}
      #busResults .bl-operator-block h3{font-size:16px!important}
      #busResults .bl-card-schedule{grid-template-columns:minmax(0,1fr) 70px minmax(0,1fr);padding:14px 8px!important}
      #busResults .bl-card-schedule strong{font-size:16px!important}
      #busResults .bl-card-details span{font-size:9px!important;padding:7px 8px}
      #busResults .bl-card-footer{align-items:flex-start!important;flex-direction:column!important}
      #busResults .bl-card-footer>div:last-child{width:100%;justify-content:flex-start}
      #busResults .bl-card-footer .bl-book-now{flex:1}
    }
    @media(prefers-reduced-motion:reduce){#busResults .bl-bus-card{transition:none!important}#busResults .bl-bus-card:hover{transform:none}}
  `;
  document.head.appendChild(style);
})();


// ==========================================
// BUSLENS COMPARISON WORKSPACE REFINEMENT
// ==========================================
(() => {
  if (document.getElementById("bl-comparison-workspace-polish")) return;
  const style = document.createElement("style");
  style.id = "bl-comparison-workspace-polish";
  style.textContent = `
    #busResults .bl-compare-panel{
      padding:clamp(15px,2.5vw,24px)!important;
      border-radius:24px!important;
      border:1px solid var(--line,#dfe9e2)!important;
      background:linear-gradient(145deg,var(--surface,#fff),var(--surface2,#f4f8f5))!important;
      box-shadow:0 14px 38px rgba(20,55,39,.075)!important
    }
    #busResults .bl-compare-heading{align-items:center!important;gap:12px}
    #busResults .bl-compare-kicker{letter-spacing:1.5px!important;font-size:9px!important;font-weight:900!important}
    #busResults .bl-compare-heading h3{font-size:20px!important;letter-spacing:-.6px;margin:3px 0 5px!important}
    #busResults .bl-compare-heading p{font-size:12px!important;color:var(--muted,#728078);margin:0}
    #busResults .bl-compare-count{
      white-space:nowrap;padding:8px 11px;border-radius:999px;
      background:rgba(32,128,88,.1);color:#247653;font-size:10px;font-weight:850
    }
    #busResults .bl-compare-scroll{
      overflow:auto;border:1px solid var(--line,#e2eae4);
      border-radius:16px;background:var(--card,#fff);
      scrollbar-width:thin;overscroll-behavior-x:contain
    }
    #busResults .bl-compare-table{
      min-width:560px;width:100%;border-collapse:separate;border-spacing:0;
      font-size:12px
    }
    #busResults .bl-compare-table th,#busResults .bl-compare-table td{
      padding:13px 14px;text-align:left;border-bottom:1px solid var(--line,#edf1ed);
      vertical-align:middle
    }
    #busResults .bl-compare-table thead th{
      background:var(--surface2,#f3f7f4);font-size:11px;font-weight:850;
      min-width:135px
    }
    #busResults .bl-compare-table thead th:first-child,
    #busResults .bl-compare-table tbody th{
      position:sticky;left:0;z-index:2;background:var(--surface2,#f3f7f4);
      min-width:115px
    }
    #busResults .bl-compare-table tbody th{font-size:10px;color:var(--muted,#718078);font-weight:800}
    #busResults .bl-compare-table tbody td{font-weight:700;color:var(--text,#26382e)}
    #busResults .bl-compare-table tbody tr:last-child th,
    #busResults .bl-compare-table tbody tr:last-child td{border-bottom:0}
    #busResults .bl-compare-operator{display:block;max-width:170px;overflow-wrap:anywhere;font-size:12px;line-height:1.4}
    #busResults .bl-remove-compare{
      margin-top:8px!important;padding:5px 9px!important;border-radius:8px!important;
      border:1px solid var(--line,#dce6df)!important;background:var(--card,#fff)!important;
      color:var(--muted,#718078)!important;font-size:9px!important;font-weight:800
    }
    #busResults .bl-compare-foot{
      display:flex;align-items:center;justify-content:space-between;gap:12px;
      flex-wrap:wrap;margin-top:13px;font-size:10px;color:var(--muted,#718078)
    }
    #busResults #blClearCompare{
      padding:8px 11px;border-radius:9px;border:1px solid var(--line,#dce6df);
      background:var(--card,#fff);color:var(--text,#34483c);font-size:10px;font-weight:800
    }
    .dark #busResults .bl-compare-panel{border-color:var(--line,#35483e)!important;background:linear-gradient(145deg,var(--surface,#18251f),var(--surface2,#202e27))!important}
    .dark #busResults .bl-compare-scroll{border-color:var(--line,#35483e);background:var(--card,#1b2922)}
    .dark #busResults .bl-compare-table thead th,.dark #busResults .bl-compare-table tbody th{background:var(--surface2,#24342b)}
    .dark #busResults .bl-compare-table td{color:var(--text,#edf5ef)}
    .dark #busResults .bl-compare-table th,.dark #busResults .bl-compare-table td{border-color:var(--line,#34463b)}
    .dark #busResults .bl-remove-compare,.dark #busResults #blClearCompare{background:var(--surface,#1b2922)!important;color:var(--text,#edf5ef)!important;border-color:var(--line,#405347)!important}
    @media(max-width:560px){
      #busResults .bl-compare-heading{align-items:flex-start!important;flex-direction:column}
      #busResults .bl-compare-heading h3{font-size:18px!important}
      #busResults .bl-compare-count{align-self:flex-start}
      #busResults .bl-compare-foot{align-items:flex-start;flex-direction:column}
    }
  `;
  document.head.appendChild(style);
})();


// Premium operator snapshot and amenity presentation; only source-supplied data is shown.
(() => {
  if (document.getElementById("bl-operator-profile-polish")) return;
  const style = document.createElement("style");
  style.id = "bl-operator-profile-polish";
  style.textContent = `
    #blJourneyDetails .bl-operator-profile{
      margin:16px 0 19px;padding:17px;border-radius:18px;
      border:1px solid var(--line,#e1e9e3);
      background:linear-gradient(145deg,var(--surface,#fff),var(--surface2,#f4f8f5));
      box-shadow:0 8px 22px rgba(24,55,43,.05)
    }
    #blJourneyDetails .bl-operator-profile-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
    #blJourneyDetails .bl-operator-profile-kicker{font-size:9px;font-weight:900;letter-spacing:1.4px;color:#26815b}
    #blJourneyDetails .bl-operator-profile-head h3{font-size:17px;letter-spacing:-.35px;margin:5px 0 3px}
    #blJourneyDetails .bl-operator-profile-head p{margin:0;color:var(--muted,#718078);font-size:11px}
    #blJourneyDetails .bl-operator-rating{
      display:flex;flex-direction:column;align-items:flex-end;gap:3px;
      padding:8px 10px;border-radius:12px;background:rgba(32,128,88,.09);
      color:#23734f;min-width:max-content
    }
    #blJourneyDetails .bl-operator-rating strong{font-size:13px}
    #blJourneyDetails .bl-operator-rating span,#blJourneyDetails .bl-operator-rating small{font-size:9px;color:var(--muted,#718078)}
    #blJourneyDetails .bl-operator-rating.is-unavailable{background:var(--surface2,#edf2ee);color:var(--muted,#718078)}
    #blJourneyDetails .bl-operator-profile-divider{height:1px;background:var(--line,#e5ece6);margin:14px 0}
    #blJourneyDetails .bl-amenity-heading{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px}
    #blJourneyDetails .bl-amenity-heading strong{font-size:12px}
    #blJourneyDetails .bl-amenity-heading span{font-size:9px;color:var(--muted,#718078)}
    #blJourneyDetails .bl-amenity-list{display:flex;flex-wrap:wrap;gap:7px}
    #blJourneyDetails .bl-amenity-chip{
      display:inline-flex;align-items:center;gap:6px;padding:7px 9px;
      border:1px solid var(--line,#e0e9e2);border-radius:9px;
      background:var(--card,#fff);font-size:10px;font-weight:750;color:var(--text,#34483b)
    }
    #blJourneyDetails .bl-amenity-chip i{font-style:normal;color:#21815a;font-weight:950}
    #blJourneyDetails .bl-amenity-empty{
      width:100%;margin:0;padding:10px 11px;border-radius:10px;
      background:var(--surface2,#f1f5f2);color:var(--muted,#718078);
      font-size:10px;line-height:1.55
    }
    .dark #blJourneyDetails .bl-operator-profile{background:linear-gradient(145deg,var(--surface,#192720),var(--surface2,#223229));border-color:var(--line,#3a4b40)}
    .dark #blJourneyDetails .bl-operator-profile-divider{background:var(--line,#3a4b40)}
    .dark #blJourneyDetails .bl-amenity-chip{background:var(--surface,#192720);border-color:var(--line,#3a4b40);color:var(--text,#edf5ef)}
    .dark #blJourneyDetails .bl-amenity-empty,.dark #blJourneyDetails .bl-operator-rating.is-unavailable{background:var(--surface2,#26372d)}
    @media(max-width:430px){#blJourneyDetails .bl-operator-profile-head{flex-direction:column}#blJourneyDetails .bl-operator-rating{align-items:flex-start}}
  `;
  document.head.appendChild(style);
})();

// BUSLENS ROUTE STOP TIMELINE

(() => {
  if (document.getElementById("bl-route-stops-polish")) return;
  const style = document.createElement("style");
  style.id = "bl-route-stops-polish";
  style.textContent = `
    #blJourneyDetails .bl-route-stops-card{margin:15px 0;padding:17px;border:1px solid var(--line,#e1e9e3);border-radius:18px;background:var(--card,#fff);box-shadow:0 7px 20px rgba(24,55,43,.045)}
    #blJourneyDetails .bl-route-stops-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:15px}
    #blJourneyDetails .bl-route-stops-heading span{font-size:9px;letter-spacing:1.35px;font-weight:900;color:#26815b}
    #blJourneyDetails .bl-route-stops-heading h3{font-size:15px;letter-spacing:-.25px;margin:4px 0 0}
    #blJourneyDetails .bl-route-stops-heading>small{font-size:9px;color:var(--muted,#718078);font-weight:800}
    #blJourneyDetails .bl-route-stop-list{position:relative;display:flex;flex-direction:column;gap:0;padding-left:3px}
    #blJourneyDetails .bl-route-stop-list:before{content:"";position:absolute;left:8px;top:9px;bottom:10px;width:1px;background:linear-gradient(180deg,#27845e,#c4d8cc 55%,#27845e)}
    #blJourneyDetails .bl-route-stop{position:relative;display:flex;align-items:flex-start;gap:13px;padding:7px 0 13px}
    #blJourneyDetails .bl-route-stop:last-child{padding-bottom:3px}
    #blJourneyDetails .bl-route-stop-dot{position:relative;z-index:1;flex:0 0 11px;width:11px;height:11px;margin-top:3px;border:2px solid #27845e;border-radius:50%;background:var(--card,#fff)}
    #blJourneyDetails .bl-route-stop.is-origin .bl-route-stop-dot,#blJourneyDetails .bl-route-stop.is-destination .bl-route-stop-dot{background:#27845e;box-shadow:0 0 0 3px rgba(39,132,94,.12)}
    #blJourneyDetails .bl-route-stop strong{display:block;font-size:11px;font-weight:850;color:var(--text,#2c4035)}
    #blJourneyDetails .bl-route-stop small{display:block;margin-top:3px;font-size:9px;color:var(--muted,#718078)}
    #blJourneyDetails .bl-route-stops-empty{margin:0;padding:10px;border-radius:10px;background:var(--surface2,#f2f6f3);font-size:10px;line-height:1.5;color:var(--muted,#718078)}
    #blJourneyDetails .bl-route-stops-note{margin:12px 0 0;padding-top:10px;border-top:1px solid var(--line,#e8eee9);font-size:9px;line-height:1.5;color:var(--muted,#718078)}
    .dark #blJourneyDetails .bl-route-stops-card{background:var(--surface,#192720);border-color:var(--line,#3a4b40)}
    .dark #blJourneyDetails .bl-route-stop strong{color:var(--text,#edf5ef)}
    .dark #blJourneyDetails .bl-route-stop-dot{background:var(--surface,#192720)}
    .dark #blJourneyDetails .bl-route-stop.is-origin .bl-route-stop-dot,.dark #blJourneyDetails .bl-route-stop.is-destination .bl-route-stop-dot{background:#27845e}
    .dark #blJourneyDetails .bl-route-stops-empty{background:var(--surface2,#26372d)}
  `;
  document.head.appendChild(style);
})();

 
// PREMIUM BOARDING & DROPPING POINT EXPERIENCE
(() => {
  if (document.getElementById("bl-pickup-drop-polish")) return;
  const style = document.createElement("style");
  style.id = "bl-pickup-drop-polish";
  style.textContent = `
    #blJourneyDetails .bl-stop-card-footer{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:12px;padding-top:10px;border-top:1px solid var(--line,#e5ece7)}
    #blJourneyDetails .bl-stop-card-footer>span:first-child{font-size:8px;font-weight:800;letter-spacing:.35px;color:var(--muted,#718078)}
    #blJourneyDetails .bl-stop-card-footer a{display:inline-flex;align-items:center;gap:5px;padding:7px 10px;border:1px solid rgba(39,132,94,.22);border-radius:9px;background:rgba(39,132,94,.07);font-size:9px;font-weight:850;color:var(--accent,#23815a);text-decoration:none}
    #blJourneyDetails .bl-stop-card-footer a:focus-visible{outline:2px solid #27845e;outline-offset:3px}
    #blJourneyDetails .bl-stop-time-label{font-size:8px;font-weight:950;letter-spacing:.5px;color:var(--muted,#718078)}
    #blJourneyDetails .bl-stop-card-footer .bl-stop-location-unavailable{padding:0;border:0;background:none;font-size:8px;font-weight:750}
    .dark #blJourneyDetails .bl-stop-card-footer{border-color:var(--line,#3a4b40)}
    .dark #blJourneyDetails .bl-stop-card-footer a{background:rgba(39,132,94,.13);border-color:rgba(90,190,140,.25);color:#83d5a8}
    #blBookingPreview .bl-booking-section:has(#blPreviewBoarding),
    #blBookingPreview .bl-booking-section:has(#blPreviewDropping){padding:18px;border:1px solid var(--line,#e2eae4);border-radius:20px;background:linear-gradient(145deg,var(--surface,#fff),var(--surface2,#f5f8f5));}
    #blBookingPreview .bl-booking-section:has(#blPreviewBoarding) .bl-booking-section-title{margin-bottom:16px}
    #blBookingPreview .bl-booking-select-label{display:block;position:relative;margin:12px 0 0;padding:13px 13px 12px 43px;border:1px solid var(--line,#dfe8e1);border-radius:14px;background:var(--card,#fff);font-size:9px;font-weight:900;letter-spacing:1px;color:var(--muted,#718078)}
    #blBookingPreview .bl-booking-select-label:before{content:"";position:absolute;left:16px;top:19px;width:12px;height:12px;border:3px solid #23815a;border-radius:50%;background:var(--card,#fff);box-shadow:0 0 0 4px rgba(35,129,90,.1)}
    #blBookingPreview .bl-booking-select-label:last-child:before{border-radius:3px;border-color:#d18a48;box-shadow:0 0 0 4px rgba(209,138,72,.12)}
    #blBookingPreview .bl-booking-select-label select{display:block;width:100%;margin-top:8px;padding:10px 34px 10px 0;border:0;border-top:1px solid var(--line,#e5ece7);border-radius:0;background:transparent;color:var(--text,#263a30);font:700 12px/1.45 inherit;letter-spacing:0;outline-offset:4px}
    #blBookingPreview .bl-booking-select-label select:focus-visible{outline:2px solid #27845e}
    #blBookingPreview .bl-pickup-route-visual{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:13px}
    #blBookingPreview .bl-pickup-route-stop{padding:11px;border-radius:13px;background:var(--surface2,#eef4ef);min-width:0}
    #blBookingPreview .bl-pickup-route-stop small{display:block;font-size:8px;font-weight:900;letter-spacing:1px;color:var(--muted,#718078)}
    #blBookingPreview .bl-pickup-route-stop strong{display:block;margin-top:5px;font-size:11px;overflow-wrap:anywhere;color:var(--text,#263a30)}
    #blBookingPreview .bl-pickup-route-stop span{display:block;margin-top:4px;font-size:9px;color:var(--muted,#718078)}
    #blBookingPreview .bl-pickup-map-preview{position:relative;display:flex;align-items:center;gap:10px;margin-top:12px;padding:12px;border:1px dashed var(--line,#cbd9cf);border-radius:13px;background:var(--card,#fff);overflow:hidden}
    #blBookingPreview .bl-pickup-map-preview:before{content:"";position:absolute;left:23px;top:0;bottom:0;width:2px;background:linear-gradient(#27845e,#d18a48);opacity:.45}
    #blBookingPreview .bl-pickup-map-pin{position:relative;z-index:1;display:grid;place-items:center;width:23px;height:23px;flex:0 0 23px;border-radius:50%;background:#e6f3eb;color:#20764f;font-size:11px;font-weight:900}
    #blBookingPreview .bl-pickup-map-copy{font-size:9px;line-height:1.5;color:var(--muted,#718078)}
    #blBookingPreview .bl-pickup-map-copy strong{display:block;font-size:10px;color:var(--text,#263a30)}
    #blBookingPreview .bl-pickup-sample-note{margin:10px 0 0;font-size:9px;line-height:1.5;color:var(--muted,#718078)}
    .dark #blBookingPreview .bl-booking-section:has(#blPreviewBoarding),.dark #blBookingPreview .bl-booking-section:has(#blPreviewDropping){background:linear-gradient(145deg,var(--surface,#192720),var(--surface2,#223229));border-color:var(--line,#3a4b40)}
    .dark #blBookingPreview .bl-booking-select-label,.dark #blBookingPreview .bl-pickup-map-preview{background:var(--card,#1b2922);border-color:var(--line,#3a4b40)}
    .dark #blBookingPreview .bl-booking-select-label select{color:var(--text,#edf5ef);border-color:var(--line,#3a4b40)}
    .dark #blBookingPreview .bl-pickup-route-stop{background:var(--surface2,#26372d)}
    .dark #blBookingPreview .bl-pickup-route-stop strong,.dark #blBookingPreview .bl-pickup-map-copy strong{color:var(--text,#edf5ef)}
    @media(max-width:430px){#blBookingPreview .bl-pickup-route-visual{grid-template-columns:1fr}}
  `;
  document.head.appendChild(style);
  const decorate = () => {
    const panel = document.getElementById("blBookingPreview");
    if (!panel) return;
    const boarding = panel.querySelector("#blPreviewBoarding");
    const dropping = panel.querySelector("#blPreviewDropping");
    if (!boarding || !dropping) return;
    const section = boarding.closest(".bl-booking-section");
    if (!section || section.querySelector(".bl-pickup-route-visual")) return;
    const visual = document.createElement("div");
    visual.className = "bl-pickup-route-visual";
    visual.innerHTML = '<div class="bl-pickup-route-stop"><small>ORIGIN · PICKUP</small><strong id="blPickupVisualName">Boarding point selected</strong><span id="blPickupVisualTime">Sample time</span></div><div class="bl-pickup-route-stop"><small>DESTINATION · DROP-OFF</small><strong id="blDropVisualName">Dropping point selected</strong><span id="blDropVisualTime">Sample time</span></div>';
    const map = document.createElement("div");
    map.className = "bl-pickup-map-preview";
    map.innerHTML = '<span class="bl-pickup-map-pin" aria-hidden="true">●</span><div class="bl-pickup-map-copy"><strong>Pickup → drop-off overview</strong>Illustrative route connection · no live map or location tracking</div>';
    const note = document.createElement("p");
    note.className = "bl-pickup-sample-note";
    note.textContent = "Sample locations and timings only. A real journey would display verified operator pickup details, landmark directions and confirmed timings.";
    section.append(visual,map,note);
    const update = () => {
      const b=boarding.options[boarding.selectedIndex]?.textContent||"Not selected";
      const d=dropping.options[dropping.selectedIndex]?.textContent||"Not selected";
      const parts = value => { const x=value.match(/(\d{1,2}:\d{2}\s*(?:AM|PM))/i); return x?x[1]:"Sample timing"; };
      panel.querySelector("#blPickupVisualName").textContent=b.split("·")[1]?.trim()||b;
      panel.querySelector("#blPickupVisualTime").textContent=parts(b);
      panel.querySelector("#blDropVisualName").textContent=d.split("·")[1]?.trim()||d;
      panel.querySelector("#blDropVisualTime").textContent=parts(d);
    };
    boarding.addEventListener("change",update);
    dropping.addEventListener("change",update);
    update();
  };
  const observer = new MutationObserver(decorate);
  observer.observe(document.body,{childList:true,subtree:true});
  decorate();
})();

 
/* VERIFIED PICKUP & DROP-OFF DETAILS */
(() => {
  if (document.getElementById("bl-verified-stop-details-style")) return;
  const style=document.createElement("style");
  style.id="bl-verified-stop-details-style";
  style.textContent=`
    .bl-stop-locations{margin:18px 0;padding:17px;border:1px solid var(--line,#e1e9e2);border-radius:19px;background:linear-gradient(145deg,var(--surface,#fff),var(--surface2,#f5f8f5))}
    .bl-stop-locations-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:13px}
    .bl-stop-locations-head span{font-size:9px;font-weight:950;letter-spacing:1.2px;color:var(--muted,#718078)}
    .bl-stop-locations-head h3{margin:3px 0 0;font-size:16px;letter-spacing:-.3px;color:var(--text,#263a30)}
    .bl-stop-locations-head>small{font-size:9px;font-weight:850;color:var(--muted,#718078);white-space:nowrap}
    .bl-stop-location-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
    .bl-stop-location-card{min-width:0;padding:13px;border:1px solid var(--line,#e2eae4);border-radius:14px;background:var(--card,#fff)}
    .bl-stop-location-top{display:flex;align-items:center;gap:9px}
    .bl-stop-location-pin{display:grid;place-items:center;width:29px;height:29px;flex:0 0 29px;border-radius:10px;font-size:11px;font-weight:950}
    .bl-stop-location-pin.pickup{background:#e4f5eb;color:#18764d}
    .bl-stop-location-pin.drop{background:#fff0e3;color:#a65c22}
    .bl-stop-location-top strong{display:block;font-size:12px;line-height:1.35;color:var(--text,#263a30);overflow-wrap:anywhere}
    .bl-stop-location-top small{display:block;margin-top:3px;font-size:10px;color:var(--muted,#718078)}
    .bl-stop-location-card p{margin:10px 0 0;font-size:10px;line-height:1.5;color:var(--muted,#718078);overflow-wrap:anywhere}
    .bl-stop-location-card p b{color:var(--text,#263a30)}
    .bl-stop-location-card a{display:inline-block;margin-top:11px;color:#167a57;font-size:10px;font-weight:900;text-decoration:underline;text-underline-offset:3px}
    .bl-stop-location-unavailable{display:inline-block;margin-top:11px;font-size:9px;color:var(--muted,#718078)}
    .bl-stop-locations-empty{margin:0;padding:12px;border:1px dashed var(--line,#d9e3db);border-radius:12px;color:var(--muted,#718078);font-size:11px;line-height:1.6}
    .dark .bl-stop-locations{background:linear-gradient(145deg,var(--surface,#192720),var(--surface2,#223229));border-color:var(--line,#3a4b40)}
    .dark .bl-stop-location-card{background:var(--card,#1b2922);border-color:var(--line,#3a4b40)}
    .dark .bl-stop-location-top strong,.dark .bl-stop-location-card p b,.dark .bl-stop-locations-head h3{color:var(--text,#edf5ef)}
    .dark .bl-stop-location-pin.pickup{background:#183d2e;color:#83e6b2}
    .dark .bl-stop-location-pin.drop{background:#493321;color:#ffc18a}
    .dark .bl-stop-location-card a{color:#80dfb5}
    @media(max-width:600px){.bl-stop-locations{padding:13px}.bl-stop-location-grid{grid-template-columns:1fr}.bl-stop-location-card{padding:12px}}
  `;
  document.head.appendChild(style);
})();

 
/* BUSLENS TRUST & VERIFICATION PANEL */
(() => {
  if(document.getElementById("bl-trust-panel-style")) return;
  const style=document.createElement("style");
  style.id="bl-trust-panel-style";
  style.textContent=`
    .bl-cancellation-panel{margin:18px 0;padding:17px;border:1px solid var(--line,#dce7df);border-radius:19px;background:linear-gradient(145deg,var(--surface,#fff),var(--surface2,#f4f8f5));color:var(--text,#263a30)}
    .bl-cancellation-heading{display:flex;align-items:center;justify-content:space-between;gap:10px}
    .bl-cancellation-heading>div>span{display:block;font-size:8px;font-weight:950;letter-spacing:1.1px;color:var(--muted,#718078)}
    .bl-cancellation-heading h3{margin:4px 0 0;font-size:14px;font-weight:900}
    .bl-cancellation-tag{padding:6px 8px;border-radius:8px;background:rgba(90,110,98,.09);font-size:8px;font-weight:950;letter-spacing:.5px;white-space:nowrap}
    .bl-cancellation-panel.demo{border-color:#ead7a9;background:linear-gradient(145deg,#fffaf0,#fff4db)}
    .bl-cancellation-demo-preview{margin-top:12px}
    .bl-cancellation-demo-preview>p{margin:0 0 11px;font-size:11px;line-height:1.65;color:var(--muted,#68796f)}
    .bl-cancellation-preview-row{display:grid;grid-template-columns:27px minmax(0,1fr) auto;align-items:center;gap:9px;padding:10px;margin-top:7px;border:1px solid rgba(145,157,146,.24);border-radius:12px;background:rgba(255,255,255,.46)}
    .bl-cancellation-preview-mark{display:grid;place-items:center;width:26px;height:26px;border-radius:9px;background:rgba(90,110,98,.1);font-size:9px;font-weight:950;color:var(--muted,#718078)}
    .bl-cancellation-preview-row>div{display:grid;gap:3px;min-width:0}
    .bl-cancellation-preview-row strong{font-size:10px}
    .bl-cancellation-preview-row small{font-size:9px;line-height:1.4;color:var(--muted,#718078)}
    .bl-cancellation-preview-row em{font-size:8px;font-style:normal;font-weight:850;color:var(--muted,#718078);white-space:nowrap}
    .bl-cancellation-preview-note{display:block;margin-top:10px;font-size:8px;font-weight:950;letter-spacing:.65px;line-height:1.5;color:#8c641c}
    .dark .bl-cancellation-demo-preview>p{color:#b2c2b7}
    .dark .bl-cancellation-preview-row{background:rgba(0,0,0,.12);border-color:var(--line,#3a4b40)}
    .dark .bl-cancellation-preview-mark{color:#b2c2b7;background:rgba(255,255,255,.08)}
    .dark .bl-cancellation-preview-note{color:#e7c47d}
    @media(max-width:420px){.bl-cancellation-preview-row{grid-template-columns:25px minmax(0,1fr);gap:8px}.bl-cancellation-preview-row em{grid-column:2}}
    .bl-cancellation-copy{margin-top:12px}
    .bl-cancellation-copy>p,.bl-cancellation-empty{margin:10px 0 0;font-size:11px;line-height:1.65;color:var(--muted,#68796f);white-space:pre-line}
    .bl-cancel-slab{display:grid;gap:5px;padding:11px 12px;margin-top:8px;border:1px solid var(--line,#e0e9e2);border-radius:12px;background:rgba(255,255,255,.48)}
    .bl-cancel-slab strong{font-size:11px}
    .bl-cancel-slab span{font-size:10px;line-height:1.55;color:var(--muted,#68796f)}
    .bl-refund-timing{display:grid;gap:5px;margin-top:12px;padding:11px 12px;border-radius:12px;background:rgba(22,134,93,.07)}
    .bl-refund-timing small{font-size:8px;font-weight:900;letter-spacing:.7px;color:var(--muted,#718078)}
    .bl-refund-timing strong{font-size:11px;overflow-wrap:anywhere}
    .bl-cancellation-source{margin-top:12px;padding-top:10px;border-top:1px solid var(--line,#e0e9e2);font-size:9px;line-height:1.55;color:var(--muted,#718078)}
    .dark .bl-cancellation-panel{background:linear-gradient(145deg,var(--surface,#192720),var(--surface2,#223229));border-color:var(--line,#3a4b40);color:var(--text,#edf5ef)}
    .dark .bl-cancellation-panel.demo{background:linear-gradient(145deg,#30291a,#3a301d);border-color:#66512c}
    .dark .bl-cancel-slab{background:rgba(0,0,0,.12);border-color:var(--line,#3a4b40)}
    .dark .bl-cancel-slab span,.dark .bl-cancellation-copy>p,.dark .bl-cancellation-empty,.dark .bl-cancellation-source{color:#b2c2b7}
    @media(max-width:420px){.bl-cancellation-panel{padding:13px}.bl-cancellation-heading h3{font-size:13px}.bl-cancellation-tag{font-size:7px;padding:5px 6px}}
    .bl-trust-panel{margin:18px 0;padding:17px;border:1px solid var(--line,#dce7df);border-radius:19px;background:linear-gradient(145deg,var(--surface,#fff),var(--surface2,#f4f8f5));color:var(--text,#263a30)}
    .bl-trust-head{display:flex;align-items:center;gap:10px;min-width:0}
    .bl-trust-icon{display:grid;place-items:center;width:34px;height:34px;flex:0 0 34px;border-radius:12px;background:#e9eef0;color:#52645a;font-weight:950;font-size:16px}
    .bl-trust-panel.verified{border-color:#b8dfc8;background:linear-gradient(145deg,#f5fcf7,#eaf7ef)}
    .bl-trust-panel.verified .bl-trust-icon{background:#d8f2e2;color:#18784d}
    .bl-trust-panel.demo{border-color:#ead7a9;background:linear-gradient(145deg,#fffaf0,#fff4db)}
    .bl-trust-panel.demo .bl-trust-icon{background:#f7e9c5;color:#8c641c}
    .bl-trust-panel.pending{border-color:#ead4a6}
    .bl-trust-panel.pending .bl-trust-icon,.bl-trust-panel.unverified .bl-trust-icon{background:#fff0d8;color:#94611b}
    .bl-trust-kicker{display:block;font-size:8px;font-weight:950;letter-spacing:1.2px;color:var(--muted,#718078)}
    .bl-trust-head h3{margin:3px 0 0;font-size:13px;line-height:1.3;font-weight:900}
    .bl-trust-state{margin-left:auto;padding:5px 7px;border-radius:7px;background:rgba(90,110,98,.09);font-size:8px;font-weight:950;letter-spacing:.7px;white-space:nowrap}
    .bl-trust-panel>p{margin:12px 0;color:var(--muted,#68796f);font-size:10px;line-height:1.6}
    .bl-trust-meta{display:grid;grid-template-columns:1fr 1fr;gap:9px}
    .bl-trust-meta>span{padding:10px;border:1px solid var(--line,#e0e9e2);border-radius:11px;background:rgba(255,255,255,.48);min-width:0}
    .bl-trust-meta small{display:block;font-size:8px;font-weight:900;letter-spacing:.9px;color:var(--muted,#718078)}
    .bl-trust-meta strong{display:block;margin-top:4px;font-size:10px;overflow-wrap:anywhere}
    .bl-trust-foot{margin-top:12px;padding-top:10px;border-top:1px solid var(--line,#e0e9e2);font-size:9px;line-height:1.55;color:var(--muted,#718078)}
    .dark .bl-trust-panel{background:linear-gradient(145deg,var(--surface,#192720),var(--surface2,#223229));border-color:var(--line,#3a4b40);color:var(--text,#edf5ef)}
    .dark .bl-trust-panel.verified{background:linear-gradient(145deg,#172d22,#1d3829);border-color:#315b42}
    .dark .bl-trust-panel.demo{background:linear-gradient(145deg,#30291a,#3a301d);border-color:#66512c}
    .dark .bl-trust-meta>span{background:rgba(0,0,0,.12);border-color:var(--line,#3a4b40)}
    .dark .bl-trust-panel>p,.dark .bl-trust-foot{color:#b2c2b7}
    @media(max-width:420px){.bl-trust-panel{padding:13px}.bl-trust-state{font-size:7px;padding:4px 5px}.bl-trust-meta{grid-template-columns:1fr}}
  `;
  document.head.appendChild(style);
})();

 
/* PREMIUM LIVE BUS TRACKING */
(() => {
  if (document.getElementById("bl-live-tracking-style")) return;
  const style = document.createElement("style");
  style.id = "bl-live-tracking-style";
  style.textContent = `
    .bl-live-tracking-card{margin:18px 0;padding:17px;border:1px solid var(--line,#dce7df);border-radius:19px;background:linear-gradient(145deg,var(--surface,#fff),var(--surface2,#f4f8f5));color:var(--text,#263a30)}
    .bl-live-tracking-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
    .bl-live-tracking-head>div>span{display:block;font-size:8px;font-weight:950;letter-spacing:1.1px;color:var(--muted,#718078)}
    .bl-live-tracking-head h3{margin:4px 0 0;font-size:15px;font-weight:900}
    .bl-live-tracking-status{padding:6px 8px;border-radius:8px;background:rgba(100,116,139,.1);font-size:8px;font-weight:950;letter-spacing:.5px;white-space:nowrap;color:var(--muted,#718078)}
    .bl-live-tracking-card.available{border-color:#b8dfc8;background:linear-gradient(145deg,#f5fcf7,#eaf7ef)}
    .bl-live-tracking-card.available .bl-live-tracking-status{background:#d8f2e2;color:#18784d}
    .bl-live-tracking-copy{margin:12px 0;color:var(--muted,#68796f);font-size:11px;line-height:1.6}
    .bl-live-tracking-map{display:flex;align-items:center;gap:11px;padding:13px;border:1px solid var(--line,#e0e9e2);border-radius:13px;background:var(--card,#fff)}
    .bl-live-tracking-map>span{display:grid;place-items:center;width:34px;height:34px;border-radius:11px;background:#e4f5eb;color:#18764d;font-size:22px}
    .bl-live-tracking-map strong,.bl-live-tracking-map small{display:block;overflow-wrap:anywhere}
    .bl-live-tracking-map strong{font-size:11px}.bl-live-tracking-map small{margin-top:4px;font-size:9px;color:var(--muted,#718078)}
    .bl-live-tracking-link{display:inline-block;margin-top:10px;padding:9px 12px;border:1px solid rgba(39,132,94,.25);border-radius:10px;color:#18764d;font-size:10px;font-weight:900;text-decoration:none}
    .bl-live-tracking-meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px}
    .bl-live-tracking-meta>span{min-width:0;padding:10px;border:1px solid var(--line,#e0e9e2);border-radius:11px;background:rgba(255,255,255,.48)}
    .bl-live-tracking-meta small{display:block;font-size:8px;font-weight:900;letter-spacing:.7px;color:var(--muted,#718078)}
    .bl-live-tracking-meta strong{display:block;margin-top:4px;font-size:10px;overflow-wrap:anywhere}
    .bl-live-tracking-foot{display:block;margin-top:12px;padding-top:10px;border-top:1px solid var(--line,#e0e9e2);font-size:9px;line-height:1.55;color:var(--muted,#718078)}
    .dark .bl-live-tracking-card{background:linear-gradient(145deg,var(--surface,#192720),var(--surface2,#223229));border-color:var(--line,#3a4b40);color:var(--text,#edf5ef)}
    .dark .bl-live-tracking-card.available{background:linear-gradient(145deg,#172d22,#1d3829);border-color:#315b42}
    .dark .bl-live-tracking-copy,.dark .bl-live-tracking-foot{color:#b2c2b7}
    .dark .bl-live-tracking-map,.dark .bl-live-tracking-meta>span{background:rgba(0,0,0,.12);border-color:var(--line,#3a4b40)}
    .dark .bl-live-tracking-map strong,.dark .bl-live-tracking-meta strong{color:var(--text,#edf5ef)}
    .dark .bl-live-tracking-link{color:#80dfb5;border-color:rgba(90,190,140,.25)}
    @media(max-width:420px){.bl-live-tracking-card{padding:13px}.bl-live-tracking-head h3{font-size:14px}.bl-live-tracking-meta{grid-template-columns:1fr}}
  `;
  document.head.appendChild(style);
})();

/* PREMIUM PASSENGER EXPERIENCE AND JOURNEY CHECKLIST */
(() => {
 if(document.getElementById("bl-passenger-experience-style")) return;
 const style=document.createElement("style");style.id="bl-passenger-experience-style";
 style.textContent=`
 .bl-passenger-experience{padding:13px;border:1px solid var(--line,#dfe7ee);border-radius:16px;background:var(--surface2,#f6f8fa)}
 .bl-passenger-experience-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px}
 .bl-passenger-experience-head span{font-size:8px;font-weight:950;letter-spacing:1px;color:var(--muted,#718096)}
 .bl-passenger-experience-head strong{font-size:10px}
 .bl-passenger-cards{display:grid;gap:8px}
 .bl-passenger-card{display:flex;align-items:center;gap:10px;min-width:0;padding:11px;border:1px solid var(--line,#dfe7ee);border-radius:12px;background:var(--surface,#fff)}
 .bl-passenger-avatar{display:grid;place-items:center;flex:none;width:31px;height:31px;border-radius:10px;background:rgba(22,134,93,.11);color:#16865d;font-size:11px;font-weight:950}
 .bl-passenger-card>div{display:grid;gap:3px;min-width:0;flex:1}
 .bl-passenger-card strong{font-size:11px}.bl-passenger-card small{font-size:9px;line-height:1.4;color:var(--muted,#718096)}
 .bl-passenger-pending{font-size:7px;font-weight:950;letter-spacing:.5px;color:var(--muted,#718096);white-space:nowrap}
 .bl-passenger-privacy{display:grid;gap:4px;margin-top:10px;padding:11px;border-radius:11px;background:rgba(22,134,93,.07)}
 .bl-passenger-privacy strong{font-size:10px;color:#16865d}.bl-passenger-privacy span{font-size:9px;line-height:1.55;color:var(--muted,#718096)}
 .bl-journey-checklist{margin-top:17px;padding:15px;border:1px solid var(--line,#dfe7ee);border-radius:16px;background:var(--surface,#fff)}
 .bl-journey-checklist-head{display:flex;justify-content:space-between;align-items:center;gap:10px}
 .bl-journey-checklist-head>div>span{font-size:8px;font-weight:950;letter-spacing:1px;color:var(--muted,#718096)}
 .bl-journey-checklist-head h3{margin:4px 0 0;font-size:14px}
 .bl-journey-checklist-head>small{padding:5px 7px;border-radius:7px;background:var(--surface2,#f4f6f8);font-size:8px;font-weight:900;color:var(--muted,#718096)}
 .bl-journey-checklist-items{display:grid;gap:12px;margin-top:13px}
 .bl-journey-checklist-items>div{display:flex;gap:10px;align-items:flex-start}
 .bl-journey-checklist-items i{display:grid;place-items:center;flex:none;width:25px;height:25px;border-radius:8px;background:rgba(22,134,93,.1);color:#16865d;font-size:8px;font-style:normal;font-weight:950}
 .bl-journey-checklist-items span{display:grid;gap:3px}
 .bl-journey-checklist-items strong{font-size:10px}.bl-journey-checklist-items small{font-size:9px;line-height:1.5;color:var(--muted,#718096)}
 .dark .bl-passenger-experience,.dark .bl-journey-checklist{background:var(--surface2,#202b39);border-color:var(--line,#334155)}
 .dark .bl-passenger-card{background:var(--surface,#17212e);border-color:var(--line,#334155)}
 .dark .bl-passenger-privacy{background:rgba(22,134,93,.13)}
 @media(max-width:420px){.bl-passenger-card{padding:9px}.bl-passenger-pending{font-size:7px}}
 `;document.head.appendChild(style);
})();

/* Premium itinerary-style booking summary */
const blItinerarySummaryStyle = document.createElement("style");
blItinerarySummaryStyle.textContent = `
.bl-booking-summary{gap:11px;padding:0;overflow:hidden}
.bl-itinerary-hero{padding:17px 17px 14px;background:linear-gradient(135deg,#123f35 0%,#176c53 58%,#2c8766 100%);color:#fff}
.bl-itinerary-eyebrow{font-size:8px;font-weight:950;letter-spacing:1.4px;opacity:.78}
.bl-itinerary-route{display:flex;align-items:center;gap:10px;margin-top:10px;flex-wrap:wrap}
.bl-itinerary-route strong{font-size:20px;letter-spacing:-.5px}
.bl-itinerary-route>span{font-size:16px;opacity:.75}
.bl-itinerary-times{display:grid;grid-template-columns:1fr 30px 1fr;align-items:center;gap:9px;margin-top:17px}
.bl-itinerary-times>div{display:grid;gap:4px}
.bl-itinerary-times small{font-size:8px;letter-spacing:1px;opacity:.72;font-weight:900}
.bl-itinerary-times strong{font-size:17px}
.bl-itinerary-times>i{height:1px;background:rgba(255,255,255,.48)}
.bl-itinerary-meta{display:flex;gap:8px;flex-wrap:wrap;margin-top:13px}
.bl-itinerary-meta span{padding:5px 8px;border:1px solid rgba(255,255,255,.25);border-radius:20px;background:rgba(255,255,255,.1);font-size:9px}
.bl-itinerary-stops{display:grid;gap:0;padding:15px 16px 7px}
.bl-itinerary-stops>div{display:flex;gap:10px;align-items:flex-start;min-width:0}
.bl-itinerary-stops>div+div{margin-top:8px}
.bl-itinerary-stop-dot{flex:none;width:9px;height:9px;margin:4px 0 0;border:2px solid #16865d;border-radius:50%;box-shadow:0 0 0 3px rgba(22,134,93,.1)}
.bl-itinerary-stop-dot--destination{border-color:#d18a45;box-shadow:0 0 0 3px rgba(209,138,69,.12)}
.bl-itinerary-stops section{display:grid;gap:4px;min-width:0}
.bl-itinerary-stops section small{font-size:8px;letter-spacing:.9px;color:var(--muted,#718096);font-weight:900}
.bl-itinerary-stops section strong{font-size:10px;line-height:1.45;overflow-wrap:anywhere}
.bl-itinerary-seat-row{display:flex;justify-content:space-between;gap:10px;padding:10px 16px;border-top:1px solid var(--line,#e1e8ed);border-bottom:1px solid var(--line,#e1e8ed);font-size:10px}
.bl-itinerary-seat-row span{font-size:8px;letter-spacing:.8px;color:var(--muted,#718096);font-weight:900}
.bl-itinerary-fare-label{padding:2px 16px 0;font-size:8px;letter-spacing:1px;font-weight:950;color:var(--muted,#718096)}
.bl-booking-summary>div:not(.bl-itinerary-hero):not(.bl-itinerary-stops):not(.bl-itinerary-seat-row){margin-left:16px;margin-right:16px}
.bl-booking-summary .bl-booking-total{margin:0!important;padding:13px 16px!important;border-top:1px solid var(--line,#dce4eb);background:rgba(22,134,93,.07);font-size:14px}
.dark .bl-itinerary-hero{background:linear-gradient(135deg,#102f2b 0%,#14513f 58%,#1e654d 100%)}
.dark .bl-booking-summary .bl-booking-total{background:rgba(22,134,93,.13)}
@media(max-width:420px){.bl-itinerary-route strong{font-size:18px}.bl-itinerary-times strong{font-size:15px}}
`;
document.head.appendChild(blItinerarySummaryStyle);
// Override the legacy summary flex rule: the hero and stop timeline are vertical sections.
const blItineraryLayoutFix = document.createElement("style");
blItineraryLayoutFix.textContent = ".bl-booking-summary>.bl-itinerary-hero{display:block!important;width:100%;box-sizing:border-box}.bl-booking-summary>.bl-itinerary-stops{display:grid!important;width:100%;box-sizing:border-box}.bl-booking-summary>.bl-itinerary-seat-row{display:flex!important;width:100%;box-sizing:border-box}.bl-booking-summary>.bl-booking-total{display:flex!important;width:100%;box-sizing:border-box}";
document.head.appendChild(blItineraryLayoutFix);
const blItineraryRowFix = document.createElement("style");
blItineraryRowFix.textContent = ".bl-booking-summary{display:grid!important;grid-template-columns:minmax(0,1fr)!important;align-items:stretch!important;width:100%!important;min-width:0!important}.bl-booking-summary>.bl-itinerary-hero{display:block!important;grid-column:1/-1!important;width:100%!important;min-width:0!important}.bl-booking-summary>.bl-itinerary-stops{display:grid!important;grid-column:1/-1!important;width:100%!important;min-width:0!important}.bl-booking-summary>.bl-itinerary-seat-row,.bl-booking-summary>.bl-itinerary-fare-row,.bl-booking-summary>.bl-booking-total{display:flex!important;grid-column:1/-1!important;justify-content:space-between!important;align-items:center!important;width:auto!important;min-width:0!important;gap:12px!important}.bl-booking-summary>.bl-itinerary-fare-row{margin:0 16px!important;padding:5px 0!important}.bl-booking-summary>.bl-itinerary-fare-row>span{flex:1 1 auto!important;text-align:left!important}.bl-booking-summary>.bl-itinerary-fare-row>strong{flex:0 0 auto!important;max-width:55%!important;text-align:right!important}.bl-booking-summary>.bl-itinerary-fare-label{display:block!important;grid-column:1/-1!important;width:auto!important}";
document.head.appendChild(blItineraryRowFix);

/* Keep departure and arrival labels directly above their values. */
const blItineraryTimeAlignment = document.createElement("style");
blItineraryTimeAlignment.textContent = ".bl-booking-summary .bl-itinerary-times{display:grid!important;grid-template-columns:minmax(0,1fr) 30px minmax(0,1fr)!important;align-items:center!important;gap:9px!important}.bl-booking-summary .bl-itinerary-times>div{display:flex!important;flex-direction:column!important;align-items:flex-start!important;justify-content:flex-start!important;gap:5px!important;min-width:0!important;text-align:left!important}.bl-booking-summary .bl-itinerary-times>div>small{display:block!important;position:static!important;order:0!important;line-height:1.25!important;margin:0!important}.bl-booking-summary .bl-itinerary-times>div>strong{display:block!important;position:static!important;order:1!important;line-height:1.25!important;margin:0!important;white-space:nowrap!important}.bl-booking-summary .bl-itinerary-times>i{display:block!important;position:static!important;align-self:center!important;width:100%!important;height:1px!important}";
document.head.appendChild(blItineraryTimeAlignment);

/* Stack boarding/drop-off labels above their own stop details. */
const blItineraryStopAlignment = document.createElement("style");
blItineraryStopAlignment.textContent = ".bl-booking-summary .bl-itinerary-stops>div{display:grid!important;grid-template-columns:9px minmax(0,1fr)!important;column-gap:10px!important;align-items:start!important}.bl-booking-summary .bl-itinerary-stops>div>.bl-itinerary-stop-dot{grid-column:1!important;grid-row:1!important;margin:3px 0 0!important}.bl-booking-summary .bl-itinerary-stops>div>section{grid-column:2!important;grid-row:1!important;display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:4px!important;min-width:0!important}.bl-booking-summary .bl-itinerary-stops section>small{display:block!important;position:static!important;order:0!important;margin:0!important;line-height:1.25!important}.bl-booking-summary .bl-itinerary-stops section>strong{display:block!important;position:static!important;order:1!important;margin:0!important;line-height:1.45!important;text-align:left!important;white-space:normal!important;overflow-wrap:anywhere!important}";
document.head.appendChild(blItineraryStopAlignment);


