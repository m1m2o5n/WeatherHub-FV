const apiKey = "5559cf41152a0a98168aaf2240a76c59";

const quickCities = [
  { name: "القاهرة" }, { name: "الرياض" }, { name: "دبي" },
  { name: "بغداد"  }, { name: "بيروت"  }, { name: "عمان" },
  { name: "الكويت" }, { name: "الدوحة" },
];

// ===== INIT MAP =====
const map = L.map("map", { center: [26, 30], zoom: 4 });

L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
  attribution: "© OpenStreetMap © CARTO", maxZoom: 19,
}).addTo(map);

// ===== ICONS =====
function makeIcon(emoji, color = "#4facfe") {
  return L.divIcon({
    html: `<div style="
      background:rgba(15,12,41,0.92);border:2px solid ${color};
      border-radius:50% 50% 50% 0;transform:rotate(-45deg);
      width:36px;height:36px;display:flex;align-items:center;justify-content:center;
      box-shadow:0 4px 15px ${color}66;
    "><span style="transform:rotate(45deg);font-size:16px;">${emoji}</span></div>`,
    className: "", iconSize: [36,36], iconAnchor: [18,36], popupAnchor: [0,-38],
  });
}

// ===== STATE =====
let currentMarker = null;
let compareMode   = false;
let slotAData     = null;
let slotBData     = null;
let markerA       = null;
let markerB       = null;

// ===== COMPARE TOGGLE =====
document.getElementById("compareToggleBtn").addEventListener("click", () => {
  compareMode = !compareMode;
  const btn = document.getElementById("compareToggleBtn");
  btn.classList.toggle("active", compareMode);
  btn.textContent = compareMode ? "✅ وضع المقارنة" : "⚖️ مقارنة";

  document.getElementById("normalPanel").style.display  = compareMode ? "none"  : "block";
  document.getElementById("comparePanel").style.display = compareMode ? "block" : "none";

  if (compareMode) {
    showHint("اضغط على الخريطة لاختيار المدينة الأولى (أ)");
    // clear previous
    slotAData = null; slotBData = null;
    if (markerA) { map.removeLayer(markerA); markerA = null; }
    if (markerB) { map.removeLayer(markerB); markerB = null; }
    renderSlots();
  } else {
    hideHint();
    if (markerA) { map.removeLayer(markerA); markerA = null; }
    if (markerB) { map.removeLayer(markerB); markerB = null; }
  }
});

// ===== MAP CLICK =====
map.on("click", async e => {
  if (compareMode) {
    await handleCompareClick(e.latlng.lat, e.latlng.lng);
  } else {
    fetchWeatherByCoords(e.latlng.lat, e.latlng.lng, false);
  }
});

// ===== COMPARE CLICK HANDLER =====
async function handleCompareClick(lat, lon) {
  const data = await fetchWeatherRaw(lat, lon);
  if (!data) return;

  if (!slotAData) {
    slotAData = data;
    if (markerA) map.removeLayer(markerA);
    markerA = L.marker([lat, lon], { icon: makeIcon(getWeatherEmoji(data.weather[0].id), "#4facfe") })
      .addTo(map).bindPopup(`<div class="popup-city" style="color:#4facfe;">أ · ${data.name}</div><div class="popup-temp">${Math.round(data.main.temp)}°C</div>`).openPopup();
    showHint("ممتاز! الآن اختر المدينة الثانية (ب)");
    renderSlots();
  } else if (!slotBData) {
    slotBData = data;
    if (markerB) map.removeLayer(markerB);
    markerB = L.marker([lat, lon], { icon: makeIcon(getWeatherEmoji(data.weather[0].id), "#ff6b6b") })
      .addTo(map).bindPopup(`<div class="popup-city" style="color:#ff6b6b;">ب · ${data.name}</div><div class="popup-temp">${Math.round(data.main.temp)}°C</div>`).openPopup();
    hideHint();
    renderSlots();
    renderCompareResult();
    // fit map to both markers
    if (markerA && markerB) {
      map.fitBounds(L.latLngBounds(markerA.getLatLng(), markerB.getLatLng()), { padding: [60,60] });
    }
  } else {
    // reset and start over
    slotAData = data; slotBData = null;
    if (markerA) map.removeLayer(markerA);
    if (markerB) { map.removeLayer(markerB); markerB = null; }
    markerA = L.marker([lat, lon], { icon: makeIcon(getWeatherEmoji(data.weather[0].id), "#4facfe") })
      .addTo(map).bindPopup(`<div class="popup-city" style="color:#4facfe;">أ · ${data.name}</div><div class="popup-temp">${Math.round(data.main.temp)}°C</div>`).openPopup();
    showHint("اختر المدينة الثانية (ب)");
    renderSlots();
    document.getElementById("compareResult").innerHTML = "";
  }
}

// ===== RENDER SLOTS =====
function renderSlots() {
  renderSlot("slotA", slotAData, "#4facfe", "أ", () => {
    slotAData = null;
    if (markerA) { map.removeLayer(markerA); markerA = null; }
    renderSlots();
    document.getElementById("compareResult").innerHTML = "";
    showHint("اضغط على الخريطة لاختيار المدينة الأولى (أ)");
  });
  renderSlot("slotB", slotBData, "#ff6b6b", "ب", () => {
    slotBData = null;
    if (markerB) { map.removeLayer(markerB); markerB = null; }
    renderSlots();
    document.getElementById("compareResult").innerHTML = "";
    if (slotAData) showHint("اختر المدينة الثانية (ب)");
  });
}

function renderSlot(id, data, color, label, onClear) {
  const el = document.getElementById(id);
  if (!data) {
    el.classList.remove("filled");
    el.querySelector(".slot-info").innerHTML = `<div class="slot-empty">اضغط على الخريطة لاختيار مدينة</div>`;
    const old = el.querySelector(".slot-clear");
    if (old) old.remove();
    return;
  }
  el.classList.add("filled");
  const emoji = getWeatherEmoji(data.weather[0].id);
  const temp  = Math.round(data.main.temp);
  el.querySelector(".slot-info").innerHTML = `
    <div class="slot-city">${emoji} ${data.name}</div>
    <div class="slot-temp">${temp}°C</div>
    <div class="slot-desc">${data.weather[0].description}</div>`;
  let clearBtn = el.querySelector(".slot-clear");
  if (!clearBtn) {
    clearBtn = document.createElement("button");
    clearBtn.className = "slot-clear";
    clearBtn.textContent = "✕";
    el.appendChild(clearBtn);
  }
  clearBtn.onclick = onClear;
}

// ===== COMPARE RESULT =====
function renderCompareResult() {
  const a = slotAData, b = slotBData;
  if (!a || !b) return;

  const rows = [
    { key: "🌡️ الحرارة",  vA: Math.round(a.main.temp),     vB: Math.round(b.main.temp),     unit: "°C",   better: "high" },
    { key: "💧 الرطوبة",  vA: a.main.humidity,              vB: b.main.humidity,              unit: "%",    better: "low"  },
    { key: "💨 الرياح",   vA: +a.wind.speed.toFixed(1),     vB: +b.wind.speed.toFixed(1),     unit: "m/s",  better: "low"  },
    { key: "🔵 الضغط",   vA: a.main.pressure,              vB: b.main.pressure,              unit: "hPa",  better: "none" },
    { key: "👁️ الرؤية",  vA: +(a.visibility/1000).toFixed(1), vB: +(b.visibility/1000).toFixed(1), unit: "كم", better: "high" },
    { key: "🌡️ يشعر كـ", vA: Math.round(a.main.feels_like), vB: Math.round(b.main.feels_like), unit: "°C",  better: "none" },
  ];

  let winsA = 0, winsB = 0;

  const rowsHTML = rows.map(r => {
    let classA = "tie", classB = "tie";
    if (r.better === "high") {
      if (r.vA > r.vB)       { classA = "win-a"; winsA++; }
      else if (r.vB > r.vA)  { classB = "win-b"; winsB++; }
    } else if (r.better === "low") {
      if (r.vA < r.vB)       { classA = "win-a"; winsA++; }
      else if (r.vB < r.vA)  { classB = "win-b"; winsB++; }
    }
    return `
      <div class="compare-row">
        <div class="compare-val ${classA}">${r.vA}${r.unit}</div>
        <div class="compare-key">${r.key}</div>
        <div class="compare-val ${classB}">${r.vB}${r.unit}</div>
      </div>`;
  }).join("");

  const winner = winsA > winsB
    ? `<span style="color:#4facfe;">🏆 ${a.name} أفضل</span>`
    : winsB > winsA
    ? `<span style="color:#ff6b6b;">🏆 ${b.name} أفضل</span>`
    : `<span style="color:rgba(255,255,255,0.6);">🤝 تعادل</span>`;

  document.getElementById("compareResult").innerHTML = `
    <div class="compare-result">
      <div class="compare-title" style="margin-bottom:6px;">
        <span style="color:#4facfe;">${a.name}</span>
        <span style="color:rgba(255,255,255,0.3);margin:0 6px;">vs</span>
        <span style="color:#ff6b6b;">${b.name}</span>
      </div>
      ${rowsHTML}
      <div class="compare-winner-bar">${winner}</div>
    </div>`;
}

// ===== QUICK CITY CLICK IN COMPARE MODE =====
function handleCityChipClick(data) {
  if (compareMode) {
    const lat = data.coord.lat, lon = data.coord.lon;
    handleCompareClick(lat, lon);
  } else {
    fetchWeatherByCoords(data.coord.lat, data.coord.lon, true);
  }
}

// ===== FETCH RAW (returns data or null) =====
async function fetchWeatherRaw(lat, lon) {
  try {
    const res  = await fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric&lang=ar`);
    const data = await res.json();
    return data.cod === 200 ? data : null;
  } catch { return null; }
}

// ===== NORMAL FETCH BY COORDS =====
async function fetchWeatherByCoords(lat, lon, flyTo = true) {
  showPanelLoading();
  const data = await fetchWeatherRaw(lat, lon);
  if (!data) { showPanelError(); return; }
  if (currentMarker) map.removeLayer(currentMarker);
  currentMarker = L.marker([lat, lon], { icon: makeIcon(getWeatherEmoji(data.weather[0].id)) })
    .addTo(map).bindPopup(buildPopup(data), { maxWidth: 260 }).openPopup();
  if (flyTo) map.flyTo([lat, lon], 9, { duration: 1.5 });
  showWeatherPanel(data);
}

// ===== FETCH BY CITY NAME =====
async function fetchWeatherByCity(city) {
  showPanelLoading();
  try {
    const res  = await fetch(`https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${apiKey}&units=metric&lang=ar`);
    const data = await res.json();
    if (data.cod !== 200) { showPanelError("المدينة غير موجودة"); return; }
    if (compareMode) {
      handleCompareClick(data.coord.lat, data.coord.lon);
    } else {
      if (currentMarker) map.removeLayer(currentMarker);
      currentMarker = L.marker([data.coord.lat, data.coord.lon], { icon: makeIcon(getWeatherEmoji(data.weather[0].id)) })
        .addTo(map).bindPopup(buildPopup(data), { maxWidth: 260 }).openPopup();
      map.flyTo([data.coord.lat, data.coord.lon], 9, { duration: 1.5 });
      showWeatherPanel(data);
    }
  } catch { showPanelError(); }
}

// ===== POPUP =====
function buildPopup(d) {
  const emoji = getWeatherEmoji(d.weather[0].id);
  const temp  = Math.round(d.main.temp);
  const feels = Math.round(d.main.feels_like);
  return `
    <div class="popup-city">${d.name}, ${d.sys.country}</div>
    <div style="display:flex;align-items:center;gap:10px;margin:8px 0;">
      <span style="font-size:32px;">${emoji}</span>
      <div><div class="popup-temp">${temp}°C</div><div class="popup-desc">${d.weather[0].description}</div></div>
    </div>
    <div class="popup-grid">
      <div class="popup-stat"><div class="popup-slabel">يشعر كـ</div><div class="popup-sval">${feels}°C</div></div>
      <div class="popup-stat"><div class="popup-slabel">الرطوبة</div><div class="popup-sval">${d.main.humidity}%</div></div>
      <div class="popup-stat"><div class="popup-slabel">الرياح</div><div class="popup-sval">${d.wind.speed.toFixed(1)} m/s</div></div>
      <div class="popup-stat"><div class="popup-slabel">الضغط</div><div class="popup-sval">${d.main.pressure} hPa</div></div>
    </div>`;
}

// ===== SIDE PANEL =====
function showWeatherPanel(d) {
  const emoji = getWeatherEmoji(d.weather[0].id);
  const temp  = Math.round(d.main.temp);
  const feels = Math.round(d.main.feels_like);
  const vis   = d.visibility != null ? (d.visibility/1000).toFixed(1) + " كم" : "--";
  document.getElementById("currentWeatherPanel").innerHTML = `
    <div class="weather-card">
      <div class="wc-city">${d.name}</div>
      <div class="wc-country">${d.sys.country} · ${new Date().toLocaleDateString("ar-EG",{weekday:"long",month:"short",day:"numeric"})}</div>
      <div class="wc-main"><div class="wc-temp">${temp}°</div><span class="wc-emoji">${emoji}</span></div>
      <div class="wc-desc">${d.weather[0].description} · يشعر كـ ${feels}°C</div>
      <div class="wc-stats">
        <div class="wc-stat"><div class="wc-stat-label">💧 الرطوبة</div><div class="wc-stat-val">${d.main.humidity}%</div></div>
        <div class="wc-stat"><div class="wc-stat-label">💨 الرياح</div><div class="wc-stat-val">${d.wind.speed.toFixed(1)} m/s</div></div>
        <div class="wc-stat"><div class="wc-stat-label">🔵 الضغط</div><div class="wc-stat-val">${d.main.pressure} hPa</div></div>
        <div class="wc-stat"><div class="wc-stat-label">👁️ الرؤية</div><div class="wc-stat-val">${vis}</div></div>
      </div>
    </div>`;
}
function showPanelLoading() {
  document.getElementById("currentWeatherPanel").innerHTML =
    `<div class="loading-card"><div class="spinner"></div> جاري جلب البيانات...</div>`;
}
function showPanelError(msg = "حدث خطأ، حاول مرة أخرى") {
  document.getElementById("currentWeatherPanel").innerHTML =
    `<div class="panel-placeholder"><div class="panel-placeholder-icon">⚠️</div><p>${msg}</p></div>`;
}

// ===== HINT =====
function showHint(msg) {
  const h = document.getElementById("compareHint");
  h.textContent = msg; h.classList.add("show");
}
function hideHint() {
  document.getElementById("compareHint").classList.remove("show");
}

// ===== QUICK CITIES =====
async function loadQuickCities() {
  const list = document.getElementById("citiesList");
  list.innerHTML = `<div class="loading-card"><div class="spinner"></div> جاري التحميل...</div>`;
  const results = await Promise.all(
    quickCities.map(c =>
      fetch(`https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(c.name)}&appid=${apiKey}&units=metric&lang=ar`)
        .then(r => r.json()).catch(() => null)
    )
  );
  list.innerHTML = "";
  results.forEach(d => {
    if (!d || d.cod !== 200) return;
    const emoji = getWeatherEmoji(d.weather[0].id);
    const temp  = Math.round(d.main.temp);
    const chip  = document.createElement("div");
    chip.className = "city-chip";
    chip.innerHTML = `
      <div>
        <div class="city-chip-name">${emoji} ${d.name}</div>
        <div class="city-chip-desc">${d.weather[0].description}</div>
      </div>
      <div class="city-chip-temp">${temp}°C</div>`;
    chip.addEventListener("click", () => handleCityChipClick(d));
    list.appendChild(chip);
  });
}

// ===== SEARCH =====
document.getElementById("mapSearchBtn").addEventListener("click", () => {
  const city = document.getElementById("mapSearchInput").value.trim();
  if (!city) return;
  fetchWeatherByCity(city);
});
document.getElementById("mapSearchInput").addEventListener("keydown", e => {
  if (e.key === "Enter") document.getElementById("mapSearchBtn").click();
});

// ===== GPS =====
document.getElementById("mapGpsBtn").addEventListener("click", () => {
  if (!navigator.geolocation) return alert("المتصفح لا يدعم GPS");
  const btn = document.getElementById("mapGpsBtn");
  btn.textContent = "⏳ ..."; btn.disabled = true;
  navigator.geolocation.getCurrentPosition(
    pos => {
      if (compareMode) handleCompareClick(pos.coords.latitude, pos.coords.longitude);
      else fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude, true);
      btn.textContent = "📍 موقعي"; btn.disabled = false;
    },
    () => { btn.textContent = "📍 موقعي"; btn.disabled = false; alert("تعذّر تحديد الموقع"); },
    { timeout: 10000 }
  );
});

// ===== EMOJI =====
function getWeatherEmoji(code) {
  if (code >= 200 && code < 300) return "⛈️";
  if (code >= 300 && code < 400) return "🌦️";
  if (code >= 500 && code < 600) return "🌧️";
  if (code >= 600 && code < 700) return "❄️";
  if (code >= 700 && code < 800) return "🌫️";
  if (code === 800)               return "☀️";
  if (code === 801)               return "🌤️";
  if (code >= 802 && code <= 804) return "☁️";
  return "🌡️";
}

// ===== START =====
loadQuickCities();