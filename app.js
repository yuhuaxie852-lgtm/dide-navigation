"use strict";

const data = window.DIDE_DATA;
const service = window.DideService;
const panel = document.querySelector("#panel");
const ui = document.querySelector("#interface");
const ending = document.querySelector("#ending");
const receipt = document.querySelector("#receipt");
const blood = document.querySelector("#blood");
const death = document.querySelector("#death");
const announcement = document.querySelector("#announcement");
const places = new Map(data.places.map(place => [place.id, place]));
const storageKey = "dide-navigation.visited.v1";
const visited = readVisited();
const map = new window.DideMap(document.querySelector("#map"), data, { onSelect: selectPlace });
map.setVisited(visited);

const popularIds = ["silent-hill", "busan-station", "raccoon-city", "gonjiam-asylum", "overlook-hotel", "kisaragi-station"];
const fleetIds = service.fleets.map(fleet => fleet.id);
const modeIds = service.modes.map(mode => mode.id);
const paymentMethods = ["欠款宝", "微骗"];
const extraPassengerRegions = new Set([0, 2, 4]);
const rideCues = [0.25, 0.6, 0.85];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const photoLicenses = { "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/", "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/", "CC BY-SA 3.0 RO": "https://creativecommons.org/licenses/by-sa/3.0/ro/", "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/" };
const iconPaths = {
  locate: '<circle cx="12" cy="12" r="5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  plus: '<path d="M5 12h14M12 5v14"/>', minus: '<path d="M5 12h14"/>',
  next: '<path d="m9 6 6 6-6 6"/>', back: '<path d="m15 6-6 6 6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  pin: '<path d="M19 10c0 5-7 10-7 10s-7-5-7-10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  train: '<rect x="5" y="4" width="14" height="13" rx="3"/><path d="M5 10h14M9 14h.01M15 14h.01M8 17l-2 3m10-3 2 3"/>',
  park: '<path d="M12 20v-7m-6 7h12M5 13l7-9 7 9h-5l2 3H8l2-3H5Z"/>',
  building: '<path d="M4 20h16M7 20V5h10v15M10 8h.01M14 8h.01M10 11h.01M14 11h.01M10 14h.01M14 14h.01M11 20v-3h2v3"/>',
  medical: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M12 8v8m-4-4h8"/>',
  car: '<path d="M5 16v2m14-2v2M4 16h16v-5l-2-1-2-5H8l-2 5-2 1v5Zm2-6h12M8 13h.01m8 0h.01"/>',
  grave: '<path d="M6 20v-8a6 6 0 0 1 12 0v8M4 20h16M12 9v6m-2-4h4"/>',
};

let stage = "home";
let tab = "taxi";
let query = "";
let showAll = false;
let destination = null;
let selectedFleets = new Set(fleetIds);
let selectedModes = new Set(modeIds);
let journey = null;
let tripNumber = 0;
let frame = null;

function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${iconPaths[name]}</svg>`;
}

function escapeMarkup(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function readVisited() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return new Set(Array.isArray(saved) ? saved.filter(id => places.has(id)) : []);
  } catch {
    return new Set();
  }
}

function storeVisited() {
  try {
    const saved = JSON.stringify([...visited]);
    localStorage.setItem(storageKey, saved);
    return localStorage.getItem(storageKey) === saved;
  } catch {
    return false;
  }
}

function setTab(next) {
  tab = next;
  render();
}

function showHome() {
  if (journey) {
    map.resetView();
    setTab("taxi");
    return;
  }
  reset();
}

function reset() {
  stopTripMotion();
  tab = "taxi";
  stage = "home";
  query = "";
  showAll = false;
  destination = null;
  selectedFleets = new Set(fleetIds);
  selectedModes = new Set(modeIds);
  journey = null;
  ending.hidden = true;
  ending.className = "ending";
  ui.inert = false;
  ui.classList.remove("monochrome", "disturbed");
  death.hidden = true;
  receipt.hidden = true;
  blood.classList.remove("visible");
  map.setSelected(null);
  map.setRoute(null);
  map.setVehicle(null);
  map.setVisited(visited);
  map.resetView();
  render();
}

function selectPlace(id) {
  if (journey || !places.has(id)) return;
  destination = places.get(id);
  map.setSelected(id);
  map.setRoute(map.route(id));
  stage = "details";
  setTab("taxi");
}

function goBack() {
  if (stage === "options") {
    stage = "details";
  } else {
    stage = "home";
    destination = null;
    map.setRoute(null);
    map.setSelected(null);
  }
  render();
}

function placeIcon(place) {
  const className = visited.has(place.id) ? "grave" : ({ "车站": "train", "渡口": "train", "医院": "medical", "酒店": "building", "建筑": "building", "景点": "park" })[place.kind] || "pin";
  return `<span class="place-icon ${className}">${icon(className)}</span>`;
}

function distance(km) {
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} 公里`;
}

function region(place) {
  return escapeMarkup(data.regions[place.region]);
}

function normalized(value) {
  return value.toLowerCase().normalize("NFKC").replace(/[\s·・《》'’_-]/g, "");
}

function searchPlaces() {
  const term = normalized(query);
  if (!term) return showAll ? data.places : popularIds.map(id => places.get(id)).filter(Boolean);
  return data.places.filter(place => [place.name, ...place.aliases].some(value => normalized(value).includes(term)))
    .sort((a, b) => Number(normalized(b.name) === term) - Number(normalized(a.name) === term));
}

function renderResults() {
  const results = searchPlaces();
  const label = panel.querySelector("#results-title");
  const list = panel.querySelector("#results");
  const expand = panel.querySelector("#all-places");
  label.textContent = query.trim() ? "搜索结果" : showAll ? "全部地点" : "推荐地点";
  expand.textContent = showAll ? "收起" : "浏览全部";
  expand.hidden = Boolean(query.trim());
  list.classList.toggle("expanded", showAll || Boolean(query.trim()));
  list.innerHTML = results.length ? results.map(place => {
    const route = map.route(place.id);
    return `<button type="button" class="result-row" data-place="${escapeMarkup(place.id)}">
      ${placeIcon(place)}<span class="result-title"><strong>${escapeMarkup(place.name)}</strong><small>${region(place)} · ${escapeMarkup(place.kind)}</small></span>
      <span class="quiet">${distance(route.km)}</span><span class="row-next">${icon("next")}</span>
    </button>`;
  }).join("") : '<p class="no-results">没有找到地点，试试其他地名。</p>';
}

function homeContent() {
  return `<div class="panel-body">
    <div class="panel-top"><h1>打车</h1><span class="quiet">出租车</span></div>
    <div class="trip-fields">
      <div class="trip-field"><span class="field-dot"></span><strong>家门口</strong><span class="quiet">上车地点</span></div>
      <div class="trip-field"><span class="field-dot destination"></span><input id="destination-search" type="search" aria-label="目的地" placeholder="你要去哪儿？" autocomplete="off" spellcheck="false" value="${escapeMarkup(query)}"><button class="icon-button" data-action="search" aria-label="搜索目的地" type="button">${icon("search")}</button></div>
    </div>
    <div class="section-heading"><h2 id="results-title">推荐地点</h2><button id="all-places" class="link-button" data-action="all" type="button"></button></div>
    <div id="results" class="result-list"></div>
  </div>`;
}

function panelTitle(title, back = false, label = "") {
  return `<div class="panel-top">${back ? `<button class="icon-button" type="button" data-action="back" aria-label="返回">${icon("back")}</button>` : ""}<h1>${escapeMarkup(title)}</h1>${label ? `<span class="quiet">${escapeMarkup(label)}</span>` : ""}</div>`;
}

function detailsContent() {
  const place = destination;
  const route = map.route(place.id);
  const photo = place.photo;
  const reviews = place.reviews || [];
  const photoContent = photo ? `<figure class="photo">
    <img src="${escapeMarkup(photo.src)}" alt="${escapeMarkup(photo.caption)}">
    <details><summary>${escapeMarkup(photo.caption)} · 图片来源</summary><a href="${escapeMarkup(photo.source)}" target="_blank" rel="noopener noreferrer">${escapeMarkup(photo.credit)}</a> · <a href="${escapeMarkup(photoLicenses[photo.license] || photo.source)}" target="_blank" rel="noopener noreferrer">${escapeMarkup(photo.license)}</a></details>
  </figure>` : "";
  return `<div class="panel-body">
    ${panelTitle(place.name, true)}<p class="details-meta">${region(place)} · ${escapeMarkup(place.kind)}</p>
    ${photoContent}
    <div class="summary-box summary-line"><p>家门口至目的地</p><strong>${distance(route.km)}</strong></div>
    ${reviews.length ? `<div class="section-heading"><h2>地点评价</h2><strong class="rating">★ ${place.rating.toFixed(1)}</strong></div>${reviews.map(review => `<p class="fare-review">${escapeMarkup(review)}</p>`).join("")}` : ""}
    <button class="primary panel-action" type="button" data-action="options">${icon("car")} 打车去这里</button>
  </div>`;
}

function optionsContent() {
  const route = map.route(destination.id);
  return `<div class="panel-body">
    ${panelTitle("选择出租车", true)}
    <div class="summary-box summary-line"><p>家门口 · ${escapeMarkup(destination.name)}</p><span class="quiet">${distance(route.km)}</span></div>
    <div class="section-heading"><h2>可选车队</h2><button id="fleet-toggle" class="link-button" data-action="all-fleets" type="button"></button></div>
    <div class="selection-list" aria-label="可选车队">${service.fleets.map(fleet => `<label class="selection-row${fleet.id === "zhuanshengben" ? " budget" : ""}">
      <input type="checkbox" data-fleet="${fleet.id}"${selectedFleets.has(fleet.id) ? " checked" : ""}>
      <span class="fleet-label"><strong>${escapeMarkup(fleet.name)}</strong><small>约 ${fleet.etaSeconds} 秒接驾</small></span>
      <span class="fleet-fare" data-quote="${fleet.id}"></span>
    </label>`).join("")}</div>
    <div class="section-heading"><h2>计价方式</h2></div>
    <div class="mode-list">${service.modes.map(mode => `<label class="mode-row"><input type="checkbox" data-mode="${mode.id}"${selectedModes.has(mode.id) ? " checked" : ""}>${escapeMarkup(mode.name)}</label>`).join("")}</div>
    <button id="book" class="primary panel-action" data-action="book" type="button">确认叫车</button>
    <p id="options-note" class="action-note"></p>
  </div>`;
}

function refreshOptions() {
  const km = map.route(destination.id).km;
  const quote = service.dispatch(selectedFleets, selectedModes, km);
  panel.querySelector("#fleet-toggle").textContent = selectedFleets.size === fleetIds.length ? "取消全选" : "全选";
  panel.querySelector("#book").disabled = !quote;
  panel.querySelector("#options-note").textContent = quote ? `已选 ${selectedFleets.size} 家 · 优先派最快到达的车辆` : "请选择车队和计价方式";
  for (const element of panel.querySelectorAll("[data-quote]")) {
    const offers = modeIds.filter(id => selectedModes.has(id)).map(id => service.quote(element.dataset.quote, id, km));
    if (!offers.length) {
      element.textContent = "—";
      continue;
    }
    const minimum = Math.min(...offers.map(offer => offer.minCents));
    const maximum = Math.max(...offers.map(offer => offer.maxCents));
    element.textContent = minimum === maximum ? service.formatMoney(minimum) : `${service.formatMoney(minimum)}–${(maximum / 100).toFixed(2)}`;
  }
}

function driverContent() {
  const { driver, fleet } = journey;
  return `<div class="driver-card"><span class="place-icon">${icon("car")}</span><div class="driver-identification"><strong>${escapeMarkup(driver.name)}</strong><small>${escapeMarkup(fleet.name)} · ${escapeMarkup(driver.car)}</small></div><span class="license">${escapeMarkup(driver.plate)}</span></div>`;
}

function progressContent() {
  return '<div class="progress" aria-hidden="true"><span id="trip-progress"></span></div>';
}

function boardingForm() {
  return `<form class="journey-form" data-form="board" novalidate>
    <fieldset class="form-group">
      <legend class="form-heading">乘车人数</legend>
      <div class="form-choices">${[1, 2, 3, 4].map(count => `<label class="form-choice"><input name="passenger-count" type="radio" value="${count}"${journey.passengerCount === count ? " checked" : ""}>${count} 人</label>`).join("")}</div>
    </fieldset>
    <div class="code-card"><span>本单手机尾号</span><strong id="expected-tail">${escapeMarkup(journey.driver.tail)}</strong></div>
    <label class="form-field" for="phone-tail"><span>核对手机尾号</span>
      <input class="form-input" id="phone-tail" name="phone-tail" type="text" inputmode="numeric" maxlength="4" autocomplete="off" spellcheck="false" aria-describedby="tail-error" placeholder="输入四位尾号" value="${escapeMarkup(journey.tailEntry)}">
    </label>
    <p class="form-error" id="tail-error" role="status" hidden></p>
    <button class="primary panel-action" type="submit">确认上车</button>
  </form>`;
}

function checkoutForm() {
  return `<form class="journey-form" data-form="pay" novalidate>
    <h2 class="form-heading">收银台</h2>
    <fieldset class="form-group">
      <legend class="form-heading">付款方式</legend>
      <div class="form-choices checkout-methods">${paymentMethods.map(method => `<label class="form-choice"><input name="payment-method" type="radio" value="${method}"${journey.paymentMethod === method ? " checked" : ""}>${method}</label>`).join("")}</div>
    </fieldset>
    <div class="code-card"><span>本单付款码</span><strong id="checkout-code">${journey.paymentCode}</strong></div>
    <label class="form-field" for="payment-code"><span>核对付款码</span>
      <input class="form-input" id="payment-code" name="payment-code" type="text" inputmode="numeric" maxlength="6" autocomplete="off" spellcheck="false" aria-describedby="payment-error" placeholder="输入六位付款码" value="${escapeMarkup(journey.paymentEntry)}">
    </label>
    <p class="form-error" id="payment-error" role="status" hidden></p>
    <button class="primary panel-action" type="submit">确认支付 ${service.formatMoney(journey.totalCents)}</button>
  </form>`;
}

function tripContent() {
  const mode = journey.quote.modeId === "fixed" ? "一口价" : "打表计价";
  const phase = {
    pickup: ["司机正在赶来", "接驾中"], boarding: ["司机已到达", "等待上车"],
    ride: ["行程中", "前往目的地"], arrived: ["已到达目的地", "待支付"], paid: ["支付成功", "订单已完成"],
  }[stage];
  const beforeRide = stage === "pickup" || stage === "boarding";
  const caption = beforeRide ? "上车地点" : "下车地点";
  const location = beforeRide ? "家门口" : journey.place.name;
  const fare = journey.quote.modeId === "meter" ? journey.meterCents : journey.quote.estimateCents;
  const fareLine = `<div class="summary-line"><p>${mode} · ${stage === "ride" ? "当前车费" : "车费"}</p><strong id="current-fare">${service.formatMoney(fare)}</strong></div>`;
  return `<div class="panel-body status-card">
    ${panelTitle(phase[0], false, phase[1])}
    ${stage === "boarding" ? "" : `<div class="summary-box"><div class="summary-line"><p>${caption}</p><strong>${escapeMarkup(location)}</strong></div>${beforeRide ? "" : `<p class="trip-passengers">乘车人数 ${journey.passengerCount} 人</p>`}${stage === "arrived" ? `<div class="checkout-fare">${fareLine}</div>` : ""}${["pickup", "ride"].includes(stage) ? progressContent() : ""}</div>`}
    ${stage === "arrived" ? "" : driverContent()}
    ${stage === "boarding" ? boardingForm() : ""}
    ${beforeRide ? `<div class="trip-actions">${stage === "pickup" ? '<button class="secondary" data-action="skip" type="button">跳过等车</button>' : ""}<button class="secondary" data-action="cancel" type="button">取消订单</button></div>` : ""}
    ${stage === "pickup" ? '<p class="action-note" id="time-left"></p>' : ""}
    ${stage === "ride" || stage === "paid" ? `<div class="summary-box ride-fare">${fareLine}</div>` : ""}
    ${stage === "ride" ? '<p class="action-note" id="time-left"></p><div class="trip-actions"><button class="secondary" data-action="skip" type="button">跳过行程</button></div>' : ""}
    ${stage === "arrived" ? checkoutForm() : ""}
    ${stage === "paid" ? `<p class="action-note">${journey.paymentMethod} · 已支付 ${service.formatMoney(journey.totalCents)}</p>` : ""}
  </div>`;
}

function render() {
  document.querySelector("#map-tab").setAttribute("aria-pressed", String(tab === "map"));
  document.querySelector("#taxi-tab").setAttribute("aria-pressed", String(tab === "taxi"));
  panel.hidden = tab === "map";
  if (panel.hidden) return;
  panel.classList.toggle("home-panel", stage === "home");
  const content = { home: homeContent, details: detailsContent, options: optionsContent }[stage] || tripContent;
  panel.innerHTML = content();
  panel.scrollTop = 0;
  if (stage === "home") renderResults();
  if (stage === "options") refreshOptions();
  if (journey) updateTripDisplay();
}

function compilePath(points) {
  const segments = [];
  let length = 0;
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1];
    const to = points[index];
    const size = Math.hypot(to.x - from.x, to.y - from.y);
    if (!size) continue;
    segments.push({ from, to, size, start: length, angle: Math.atan2(to.y - from.y, to.x - from.x) });
    length += size;
  }
  return { segments, length, start: points[0] };
}

function vehicleAt(progress) {
  const { segments, length, start } = journey.path;
  const position = progress * length;
  const segment = segments.find(item => position <= item.start + item.size) || segments.at(-1);
  if (!segment) {
    map.setVehicle(start);
    return;
  }
  const ratio = (position - segment.start) / segment.size;
  const x = segment.from.x + (segment.to.x - segment.from.x) * ratio;
  const y = segment.from.y + (segment.to.y - segment.from.y) * ratio;
  map.setVehicle({ x, y }, segment.angle);
}

function runTrip(phase, seconds, route) {
  stage = phase;
  journey.duration = seconds;
  journey.progress = 0;
  journey.path = compilePath(route.points);
  map.setRoute(route);
  vehicleAt(0);
  render();
  const start = Date.now();
  function tick() {
    if (!journey || stage !== phase) return;
    const now = Date.now();
    const progress = Math.min(1, Math.max(0, (now - start) / (seconds * 1000)));
    if (progress >= 1) {
      finishTrip();
      return;
    }
    if (phase === "ride") {
      const cue = rideCues.findLastIndex(at => journey.progress < at && progress >= at);
      if (cue >= 0) playRideCue(cue, now, progress);
      journey.meterCents = service.meter(journey.quote, progress);
    }
    journey.progress = progress;
    vehicleAt(now < journey.rewindUntil ? journey.rewindProgress : progress);
    updateTripDisplay();
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}

function playRideCue(index, now, progress) {
  if (index === 1 && !reducedMotion.matches) {
    journey.rewindUntil = now + 480;
    journey.rewindProgress = Math.max(0, progress - 0.075);
    return;
  }
  if (index === 2) {
    playNotice(journey.rideAudio);
    playNotice(journey.rideAudio, 0.34, 0.79);
    playInterference(journey.rideAudio, 0.37);
  }
  ui.classList.add("ride-glitch");
  journey.rideGlitchTimer = window.setTimeout(() => ui.classList.remove("ride-glitch"), 660);
}

function stopTripMotion() {
  cancelAnimationFrame(frame);
  frame = null;
  window.clearTimeout(journey?.rideGlitchTimer);
  ui.classList.remove("ride-glitch");
  closeAudio(journey?.rideAudio);
}

function finishTrip() {
  if (!["pickup", "ride"].includes(stage)) return;
  stopTripMotion();
  journey.progress = 1;
  vehicleAt(1);
  if (stage === "pickup") {
    stage = "boarding";
    announcement.textContent = "司机已到达，请核对手机尾号。";
  } else {
    journey.totalCents = service.meter(journey.quote, 1);
    journey.meterCents = journey.totalCents;
    const random = crypto.getRandomValues(new Uint32Array(1))[0];
    journey.paymentCode = String(random % 1_000_000).padStart(6, "0");
    stage = "arrived";
    announcement.textContent = "已到达目的地，可以支付车费。";
  }
  render();
}

function updateTripDisplay() {
  const bar = panel.querySelector("#trip-progress");
  const time = panel.querySelector("#time-left");
  const fare = panel.querySelector("#current-fare");
  if (bar) bar.style.width = `${journey.progress * 100}%`;
  if (time) time.textContent = `预计 ${Math.ceil((1 - journey.progress) * journey.duration)} 秒${stage === "pickup" ? "后接到您" : "后到达"}`;
  if (fare && stage === "ride" && journey.quote.modeId === "meter") fare.textContent = service.formatMoney(journey.meterCents);
}

function book() {
  if (stage !== "options") return;
  const route = map.route(destination.id);
  const quote = service.dispatch(selectedFleets, selectedModes, route.km);
  if (!quote) return;
  const seed = ++tripNumber + Date.now() % 100000;
  const fleet = service.fleets.find(item => item.id === quote.fleetId);
  journey = {
    place: destination, quote, fleet, driver: service.makeDriver(fleet.id, seed), route,
    passengerCount: 1, tailEntry: "", paymentEntry: "", paymentMethod: paymentMethods[0],
  };
  runTrip("pickup", quote.etaSeconds, map.pickupRoute(seed));
}

function validateCode(form, expected, label) {
  const input = form.querySelector(".form-input");
  if (input.value.normalize("NFKC") === expected) return true;
  const error = form.querySelector(".form-error");
  error.textContent = `${label}有误，请重新输入。`;
  error.hidden = false;
  input.setAttribute("aria-invalid", "true");
  input.focus();
  input.select();
  return false;
}

function startRide(form) {
  if (stage !== "boarding") return;
  if (!validateCode(form, journey.driver.tail, "手机尾号")) return;
  journey.rideAudio = makeAudio();
  playNotice(journey.rideAudio, 0.24);
  journey.meterCents = service.meter(journey.quote, 0);
  runTrip("ride", service.rideSeconds(journey.route.km), journey.route);
}

function cancelTrip() {
  if (!["pickup", "boarding"].includes(stage)) return;
  stopTripMotion();
  journey = null;
  stage = "options";
  map.setVehicle(null);
  map.setRoute(map.route(destination.id));
  render();
}

function makeAudio() {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return null;
    const audio = new Audio();
    audio.resume().catch(() => {});
    return audio;
  } catch {
    return null;
  }
}

function closeAudio(audio) {
  if (audio && audio.state !== "closed") audio.close().catch(() => {});
}

function playNotice(audio, delay = 0, pitch = 1) {
  if (!audio || audio.state === "closed") return;
  const now = audio.currentTime + delay;
  for (const [frequency, offset] of [[587, 0], [784, 0.14]]) {
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    const start = now + offset;
    tone.frequency.value = frequency * pitch;
    volume.gain.setValueAtTime(0.001, start);
    volume.gain.exponentialRampToValueAtTime(0.08, start + 0.018);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.17);
  }
}

function playInterference(audio, delay = 0) {
  if (!audio || audio.state === "closed") return;
  const now = audio.currentTime + delay;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.type = "triangle";
  tone.frequency.setValueAtTime(56, now);
  tone.frequency.exponentialRampToValueAtTime(29, now + 0.34);
  volume.gain.setValueAtTime(0.005, now);
  volume.gain.exponentialRampToValueAtTime(0.09, now + 0.045);
  volume.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
  tone.connect(volume).connect(audio.destination);
  tone.start(now);
  tone.stop(now + 0.35);
  const length = Math.floor(audio.sampleRate * 0.14);
  const samples = audio.createBuffer(1, length, audio.sampleRate);
  const channel = samples.getChannelData(0);
  for (let index = 0; index < length; index++) channel[index] = (Math.random() * 2 - 1) * (1 - index / length) * 0.08;
  const noise = audio.createBufferSource();
  noise.buffer = samples;
  noise.connect(audio.destination);
  noise.start(now + 0.06);
}

function drawBlood() {
  const canvas = document.createElement("canvas");
  const width = ending.clientWidth;
  const height = ending.clientHeight;
  const density = Math.min(window.devicePixelRatio, 2);
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  const context = canvas.getContext("2d");
  context.scale(density, density);
  const rect = receipt.getBoundingClientRect();
  let seed = 1942;
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function blot(x, y, radius, opacity) {
    context.beginPath();
    for (let point = 0; point < 19; point++) {
      const angle = (point / 19) * Math.PI * 2;
      const reach = radius * (0.51 + random() * 0.57);
      const a = x + Math.cos(angle) * reach;
      const b = y + Math.sin(angle) * reach * 0.66;
      if (point === 0) context.moveTo(a, b); else context.lineTo(a, b);
    }
    context.fillStyle = `rgba(77, 7, 13, ${opacity})`;
    context.fill();
  }
  for (const [x, y, size] of [[rect.right - 7, rect.top + 3, 29], [rect.left + 1, rect.bottom - 10, 19], [width * 0.12, height * 0.22, 12]]) {
    blot(x, y, size, 0.75);
    blot(x - size * 0.49, y + size * 0.16, size * 0.6, 0.38);
    for (let index = 0; index < 28; index++) {
      const angle = random() * Math.PI * 2;
      const reach = size * (0.44 + random() * 2.25);
      blot(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 0.6 + random() ** 3 * (size / 3.8), 0.22 + random() * 0.48);
    }
    context.lineCap = "round";
    for (let drip = 0; drip < 3; drip++) {
      const a = x + (random() - 0.5) * size;
      context.beginPath();
      context.strokeStyle = `rgba(65, 8, 13, ${0.35 + random() * 0.37})`;
      context.lineWidth = 0.6 + random() * 2.4;
      context.moveTo(a, y + 1);
      context.lineTo(a + random() * 1.8, y + (random() + 0.4) * size);
      context.stroke();
    }
  }
  blood.replaceChildren(canvas);
  blood.classList.add("visible");
}

function afterPayment(form) {
  if (stage !== "arrived") return;
  if (!validateCode(form, journey.paymentCode, "付款码")) return;
  stage = "paid";
  const audio = makeAudio();
  const { place, totalCents, passengerCount } = journey;
  const alightedCount = passengerCount + (extraPassengerRegions.has(place.region) ? 1 : -1);
  visited.add(place.id);
  const canReload = storeVisited();
  render();
  playNotice(audio);

  window.setTimeout(() => {
    ui.inert = true;
    ending.hidden = false;
    ending.classList.add("blackout");
  }, 780);
  window.setTimeout(() => {
    ending.classList.replace("blackout", "interference");
    ui.classList.add("monochrome", "disturbed");
    playInterference(audio);
  }, 1390);
  window.setTimeout(() => {
    ending.classList.remove("interference");
    ui.classList.remove("disturbed");
    receipt.innerHTML = `<p class="receipt-title">扣费通知</p>
      <p class="receipt-amount">已经从天地银行扣费 ${service.formatMoney(totalCents)}</p>
      <dl class="receipt-rows">
        <div class="receipt-row"><dt>下单人数</dt><dd>${passengerCount} 人</dd></div>
        <div class="receipt-row" id="receipt-alighted"><dt>下车人数</dt><dd>${passengerCount} 人</dd></div>
      </dl>
      <p class="receipt-note">${escapeMarkup(place.name)} · 行程已完成</p>`;
    receipt.hidden = false;
  }, 2050);
  window.setTimeout(() => {
    const row = receipt.querySelector("#receipt-alighted");
    row.querySelector("dd").textContent = `${alightedCount} 人`;
    row.classList.add("receipt-difference");
    playNotice(audio);
  }, 3620);
  window.setTimeout(drawBlood, 3850);
  window.setTimeout(() => {
    receipt.hidden = true;
    blood.classList.remove("visible");
    ending.classList.add("game-over");
    death.hidden = false;
    closeAudio(audio);
  }, 6950);
  window.setTimeout(() => {
    if (canReload) window.location.reload(); else reset();
  }, 9000);
}

const actions = {
  back: goBack,
  all: () => { showAll = !showAll; renderResults(); },
  search: () => panel.querySelector("#destination-search")?.focus(),
  options: () => { stage = "options"; map.setRoute(map.route(destination.id)); render(); },
  "all-fleets": () => {
    selectedFleets = selectedFleets.size === fleetIds.length ? new Set() : new Set(fleetIds);
    for (const input of panel.querySelectorAll("[data-fleet]")) input.checked = selectedFleets.has(input.dataset.fleet);
    refreshOptions();
  },
  book,
  cancel: cancelTrip,
  skip: finishTrip,
};

panel.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (button?.dataset.place) selectPlace(button.dataset.place);
  if (button?.dataset.action) actions[button.dataset.action]?.();
});
panel.addEventListener("input", event => {
  const input = event.target;
  if (input.id === "destination-search") {
    query = input.value;
    renderResults();
    return;
  }
  if (!input.classList.contains("form-input") || !journey) return;
  const entry = input.id === "phone-tail" ? "tailEntry" : "paymentEntry";
  input.value = input.value.normalize("NFKC").replace(/[^0-9]/g, "");
  journey[entry] = input.value;
  input.removeAttribute("aria-invalid");
  input.form.querySelector(".form-error").hidden = true;
});
panel.addEventListener("keydown", event => {
  if (event.target.id !== "destination-search" || event.key !== "Enter" || event.isComposing) return;
  const [first] = searchPlaces();
  if (first) selectPlace(first.id);
});
panel.addEventListener("change", ({ target }) => {
  if (target.name === "passenger-count" && stage === "boarding") {
    journey.passengerCount = Number(target.value);
    return;
  }
  if (target.name === "payment-method" && stage === "arrived") {
    journey.paymentMethod = target.value;
    return;
  }
  if (!target.dataset.fleet && !target.dataset.mode) return;
  const set = target.dataset.fleet ? selectedFleets : selectedModes;
  const value = target.dataset.fleet || target.dataset.mode;
  if (target.checked) set.add(value); else set.delete(value);
  refreshOptions();
});
panel.addEventListener("submit", event => {
  event.preventDefault();
  if (event.target.dataset.form === "board") startRide(event.target);
  if (event.target.dataset.form === "pay") afterPayment(event.target);
});

document.querySelector("#brand").addEventListener("click", showHome);
document.querySelector("#map-tab").addEventListener("click", () => setTab("map"));
document.querySelector("#taxi-tab").addEventListener("click", () => setTab("taxi"));
document.querySelector("#header-location").addEventListener("click", () => map.resetView());
document.querySelector("#header-location-icon").innerHTML = icon("locate");
for (const [selector, name, action] of [["#locate", "locate", () => map.resetView()], ["#zoom-in", "plus", () => map.zoomBy(1.27)], ["#zoom-out", "minus", () => map.zoomBy(1 / 1.27)]]) {
  const button = document.querySelector(selector);
  button.innerHTML = icon(name);
  button.addEventListener("click", action);
}

render();
