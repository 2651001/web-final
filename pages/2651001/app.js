const RESTROOM_BASE_URL = "https://apis.data.go.kr/1741000/public_restroom_info_v2";
const PAGE_SIZE = 200;

const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const resetBtn = document.getElementById("resetBtn");
const moreBtn = document.getElementById("moreBtn");
const resultCount = document.getElementById("resultCount");
const resultList = document.getElementById("resultList");

// 기본 지도 중심 (대전광역시)
const map = L.map("map").setView([36.3504, 127.3845], 12);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors"
}).addTo(map);

const markersLayer = L.layerGroup().addTo(map);
let allRestrooms = [];
let currentPage = 1;

const geocodeCache = new Map();
const markerById = new Map();

function pickField(raw, candidates) {
  if (!raw || typeof raw !== "object") return "";
  const lowerMap = new Map(
    Object.entries(raw).map(([k, v]) => [k.toLowerCase(), v])
  );
  for (const key of candidates) {
    const val = lowerMap.get(key.toLowerCase());
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      return String(val).trim();
    }
  }
  return "";
}

function inferFieldsFromEntries(raw) {
  const entries = Object.entries(raw || {}).filter(
    ([, v]) => typeof v === "string" && v.trim() !== ""
  );

  let inferredName = "";
  let inferredAddr = "";
  let inferredTime = "";

  for (const [key, val] of entries) {
    const k = key.toLowerCase();
    const v = val.trim();

    if (
      !inferredAddr &&
      (k.includes("addr") ||
        k.includes("rn") ||
        k.includes("lnm") ||
        k.includes("loc") ||
        /(시|도)\s+[가-힣]+(구|군|시)\s+/.test(v))
    ) {
      inferredAddr = v;
    }

    if (
      !inferredTime &&
      (k.includes("time") ||
        k.includes("open") ||
        k.includes("hour") ||
        /\d{1,2}:\d{2}|24시간|상시/.test(v))
    ) {
      inferredTime = v;
    }

    if (
      !inferredName &&
      (k.includes("nm") ||
        k.includes("name") ||
        k.includes("fclty") ||
        k.includes("toilet") ||
        k.includes("restroom") ||
        v.includes("화장실"))
    ) {
      inferredName = v;
    }
  }

  return { inferredName, inferredAddr, inferredTime };
}

function normalizeItem(raw, index) {
  const { inferredName, inferredAddr, inferredTime } = inferFieldsFromEntries(raw);

  const name =
    pickField(raw, [
      "PUBLFCLR_NM",
      "RESTROOM_NM",
      "FCLTY_NM",
      "TOILET_NM",
      "toiletNm",
      "publfclrNm",
      "restroomNm",
      "NM",
      "NAME"
    ]) ||
    inferredName ||
    `공중화장실 ${index + 1}`;

  const roadAddr = pickField(raw, [
    "REFINE_ROADNM_ADDR",
    "RN_ADDR",
    "RDNMADR",
    "ROAD_ADDR",
    "roadNmAddr",
    "rnAddr"
  ]);

  const lotAddr = pickField(raw, [
    "REFINE_LOTNO_ADDR",
    "LNM_ADDR",
    "LNMADR",
    "LOTNO_ADDR",
    "ADDR",
    "lotnoAddr",
    "lnmAddr"
  ]);

  const address = roadAddr || lotAddr || inferredAddr || "주소 정보 없음";

  const openTime =
    pickField(raw, [
      "OPEN_TIME_INFO",
      "OPEN_TIME",
      "OPN_TIME",
      "OPEN_HR",
      "openTime",
      "openTimeInfo"
    ]) ||
    inferredTime ||
    "개방시간 정보 없음";

  const phone = pickField(raw, ["TELNO", "MANAGE_INST_TELNO", "PHONE", "telno"]);

  const latStr = pickField(raw, ["REFINE_WGS84_LAT", "WGS84_LAT", "LAT", "lat", "Y"]);
  const lngStr = pickField(raw, ["REFINE_WGS84_LOGT", "WGS84_LOT", "LOT", "lng", "LON", "X"]);

  const lat = parseFloat(latStr);
  const lng = parseFloat(lngStr);

  const searchableRaw = Object.values(raw || {})
    .filter((v) => v !== null && v !== undefined && typeof v !== "object")
    .join(" ");

  return {
    id: pickField(raw, ["MANAGE_NO", "MNG_NO", "id"]) || `${name}-${address}-${index}`,
    name,
    roadAddr,
    lotAddr,
    address,
    openTime,
    phone,
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    searchableText: `${name} ${address} ${openTime} ${phone} ${searchableRaw}`.toLowerCase(),
    raw
  };
}

function extractJsonItems(data) {
  if (!data || typeof data !== "object") return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.items)) return data.items;
  if (Array.isArray(data.data)) return data.data;
  if (Array.isArray(data.body)) return data.body;

  const bodyItems = data?.response?.body?.items?.item || data?.response?.body?.items;
  if (Array.isArray(bodyItems)) return bodyItems;
  if (bodyItems && typeof bodyItems === "object") return [bodyItems];

  return [];
}

async function fetchRestroomsFromApi(pageNo = 1, numOfRows = PAGE_SIZE) {
  const serviceKey = getKey("PUBLIC_DATA_KEY");
  const opPath = getKey("RESTROOM_OP_PATH") || "/info_v2";

  if (!serviceKey) {
    throw new Error("keys.js에 PUBLIC_DATA_KEY가 없습니다.");
  }

  // serviceKey 이중 인코딩 방지를 위해 직접 조합
  const query = [
    `serviceKey=${serviceKey}`,
    `pageNo=${encodeURIComponent(pageNo)}`,
    `numOfRows=${encodeURIComponent(numOfRows)}`,
    `type=json`
  ].join("&");

  const url = `${RESTROOM_BASE_URL}${opPath}?${query}`;

  let rawItems = [];
  try {
    const json = await fetchJSON(url);
    rawItems = extractJsonItems(json);
  } catch (err) {
    // JSON 호출 실패 시 XML 시도
    if (String(err.message || "").includes("XML")) {
      rawItems = await fetchXML(url, "item");
    } else {
      throw err;
    }
  }

  return rawItems.map((item, idx) => normalizeItem(item, (pageNo - 1) * numOfRows + idx));
}

async function geocodeAddress(address) {
  if (!address || address === "주소 정보 없음") return null;
  if (geocodeCache.has(address)) return geocodeCache.get(address);

  const cleaned = address.replace(/\([^)]*\)/g, "").trim();

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=kr&q=${encodeURIComponent(cleaned)}`;
    const data = await fetchJSON(url);
    if (Array.isArray(data) && data.length > 0) {
      const coords = {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon)
      };
      geocodeCache.set(address, coords);
      return coords;
    }
  } catch {
    // 지오코딩 실패 시 무시
  }

  geocodeCache.set(address, null);
  return null;
}

function addOrFocusMarker(item, liElement, openPopup = true) {
  if (item.lat === null || item.lng === null) return false;

  let marker = markerById.get(item.id);
  if (!marker) {
    marker = L.marker([item.lat, item.lng]).addTo(markersLayer);
    marker.bindPopup(`
      <strong>${escapeHTML(item.name)}</strong><br/>
      ${escapeHTML(item.address)}<br/>
      개방시간: ${escapeHTML(item.openTime)}
      ${item.phone ? `<br/>전화: ${escapeHTML(item.phone)}` : ""}
    `);
    marker.on("click", () => {
      document.querySelectorAll(".result-item").forEach((el) => el.classList.remove("active"));
      if (liElement) {
        liElement.classList.add("active");
        liElement.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
    markerById.set(item.id, marker);
  }

  if (openPopup) {
    map.setView([item.lat, item.lng], 16);
    marker.openPopup();
  }
  return true;
}

async function locateAndShowItem(item, liElement) {
  if (item.lat !== null && item.lng !== null) {
    addOrFocusMarker(item, liElement, true);
    return;
  }

  setState(resultList, "loading", `"${item.name}" 주소를 지도 위치로 변환하는 중입니다...`);
  const coords = await geocodeAddress(item.roadAddr || item.lotAddr || item.address);

  if (coords) {
    item.lat = coords.lat;
    item.lng = coords.lng;
    addOrFocusMarker(item, liElement, true);
    setState(resultList, "done", "");
  } else {
    setState(
      resultList,
      "error",
      `"${item.name}"의 지도 좌표를 찾지 못했습니다. (주소: ${item.address})`
    );
  }
}

async function renderResults(items) {
  markersLayer.clearLayers();
  markerById.clear();
  resultList.innerHTML = "";
  resultCount.textContent = `${items.length}건`;

  if (items.length === 0) {
    setState(resultList, "empty", "조건에 맞는 공중화장실이 없습니다.");
    return;
  }

  items.forEach((item) => {
    const li = document.createElement("li");
    li.className = "result-item";
    li.innerHTML = `
      <div class="result-title">${escapeHTML(item.name)}</div>
      <div class="result-meta">📍 ${escapeHTML(item.address)}</div>
      <div class="result-meta">🕒 ${escapeHTML(item.openTime)}</div>
      <span class="badge">클릭하여 지도 위치 보기</span>
    `;

    li.addEventListener("click", async () => {
      document.querySelectorAll(".result-item").forEach((el) => el.classList.remove("active"));
      li.classList.add("active");
      await locateAndShowItem(item, li);
    });

    resultList.appendChild(li);

    if (item.lat !== null && item.lng !== null) {
      addOrFocusMarker(item, li, false);
    }
  });

  const topItems = items.slice(0, 5);
  const bounds = [];

  for (let i = 0; i < topItems.length; i++) {
    const item = topItems[i];
    if (item.lat === null || item.lng === null) {
      const coords = await geocodeAddress(item.roadAddr || item.lotAddr || item.address);
      if (coords) {
        item.lat = coords.lat;
        item.lng = coords.lng;
      }
    }
    if (item.lat !== null && item.lng !== null) {
      const liEl = resultList.children[i];
      addOrFocusMarker(item, liEl, false);
      bounds.push([item.lat, item.lng]);
    }
  }

  if (bounds.length > 0) {
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
  }

  setState(resultList, "done", "");
}

async function applySearch() {
  const keyword = searchInput.value.trim().toLowerCase();
  if (!keyword) {
    await renderResults(allRestrooms);
    return;
  }

  const filtered = allRestrooms.filter((item) => item.searchableText.includes(keyword));
  await renderResults(filtered);
}

async function loadInitialData() {
  setState(resultList, "loading", "공공데이터 API에서 공중화장실 정보를 불러오는 중입니다...");
  try {
    currentPage = 1;
    allRestrooms = await fetchRestroomsFromApi(currentPage, PAGE_SIZE);
    await renderResults(allRestrooms);
  } catch (err) {
    setState(resultList, "error", err.message);
  }
}

async function loadMoreData() {
  setState(resultList, "loading", `${currentPage + 1}페이지 데이터를 추가로 불러오는 중입니다...`);
  try {
    currentPage += 1;
    const more = await fetchRestroomsFromApi(currentPage, PAGE_SIZE);
    allRestrooms = allRestrooms.concat(more);
    await applySearch();
  } catch (err) {
    currentPage -= 1;
    setState(resultList, "error", `추가 데이터 로드 실패: ${err.message}`);
  }
}

searchBtn.addEventListener("click", applySearch);
searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") applySearch();
});
resetBtn.addEventListener("click", () => {
  searchInput.value = "";
  applySearch();
});
moreBtn.addEventListener("click", loadMoreData);

loadInitialData();