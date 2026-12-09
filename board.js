/* 페이지: 보드(index.html)   만든 사람: 강동현(2651001)
   맡은 기능: 필수 1 실시간 목록, 2 요청을 바꾸는 검색, 3 정렬 2가지, 5 찜과 찜 모두 지우기
   수업 밖 문법: 없음(있으면 그 줄 위에 // 출처: 주석)
   생성형 AI 사용 기록: 있음 / README.md의 생성형 AI 사용 내역에 기록 */

const LIKED_KEY = "final-liked";

let currentMovies = [];
let likedIds = loadLiked();

function loadLiked() {
  try {
    const raw = localStorage.getItem(LIKED_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.map((v) => Number(v)) : []);
  } catch (err) {
    return new Set();
  }
}

function saveLiked() {
  localStorage.setItem(LIKED_KEY, JSON.stringify([...likedIds]));
}

function updateCounts(visibleCount) {
  const countEl = document.getElementById("count");
  const likeCountEl = document.getElementById("likeCount");
  if (countEl) {
    countEl.textContent = visibleCount + "편";
  }
  if (likeCountEl) {
    likeCountEl.textContent = String(likedIds.size);
  }
}

function getSortedList(list) {
  const sortEl = document.getElementById("sort");
  const mode = sortEl ? sortEl.value : "rating-desc";
  const copy = [...list];

  if (mode === "rating-desc") {
    copy.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  } else if (mode === "popular") {
    copy.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
  } else if (mode === "title") {
    copy.sort((a, b) => (a.title || "").localeCompare(b.title || "", "ko"));
  }
  return copy;
}

function renderCards(list) {
  const board = document.getElementById("board");
  const sorted = getSortedList(list);
  updateCounts(sorted.length);

  if (sorted.length === 0) {
    board.innerHTML = "";
    setState(board, "empty", "조건에 맞는 영화가 없습니다.");
    return;
  }

  setState(board, "done", "");

  let html = "";
  for (const m of sorted) {
    const firstChar = m.title && m.title.length > 0 ? m.title[0] : "?";
    let poster = `<div class="poster-fallback">${escapeHTML(firstChar)}</div>`;
    if (m.poster !== null && m.poster !== undefined) {
      poster = `<img class="poster" src="${posterUrl(m.poster, "w342")}" alt="${escapeHTML(m.title)} 포스터">`;
    }

    let rating = "평점 없음";
    if (typeof m.rating === "number" && m.rating > 0) {
      rating = m.rating.toFixed(1);
    }

    const isLiked = likedIds.has(Number(m.id));
    const heart = isLiked ? "♥" : "♡";
    const likedClass = isLiked ? " liked" : "";

    html += `
      <article class="card" data-id="${m.id}">
        <a class="card-link" href="detail.html?id=${m.id}">
          ${poster}
          <span class="badge">${rating}</span>
          <h2>${escapeHTML(m.title)}</h2>
          <p class="year">${escapeHTML(m.year || "개봉일 미정")}</p>
        </a>
        <button type="button" class="like-btn${likedClass}" data-id="${m.id}" aria-label="찜하기">${heart}</button>
      </article>`;
  }

  board.innerHTML = html;
}

async function loadMovies(queryText) {
  const board = document.getElementById("board");
  setState(board, "loading", "영화 목록을 불러오는 중입니다.");
  try {
    const trimmed = (queryText || "").trim();
    const url = trimmed
      ? tmdbUrl("search/movie", { query: trimmed })
      : tmdbUrl("movie/now_playing", { region: "KR" });
    const data = await fetchJSON(url);
    currentMovies = Array.isArray(data.results) ? data.results.map(toMovie) : [];
    renderCards(currentMovies);
  } catch (err) {
    currentMovies = [];
    updateCounts(0);
    setState(board, "error", "목록을 불러오지 못했습니다(" + err.message + ")");
  }
}

const searchInput = document.getElementById("q");
if (searchInput) {
  searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      loadMovies(searchInput.value);
    }
  });
}

const sortSelect = document.getElementById("sort");
if (sortSelect) {
  sortSelect.addEventListener("change", () => {
    renderCards(currentMovies);
  });
}

const boardEl = document.getElementById("board");
if (boardEl) {
  boardEl.addEventListener("click", (event) => {
    const btn = event.target.closest(".like-btn");
    if (!btn) {
      return;
    }
    const id = Number(btn.dataset.id);
    if (!id) {
      return;
    }
    if (likedIds.has(id)) {
      likedIds.delete(id);
    } else {
      likedIds.add(id);
    }
    saveLiked();
    renderCards(currentMovies);
  });
}

const clearLikesBtn = document.getElementById("clearLikes");
if (clearLikesBtn) {
  clearLikesBtn.addEventListener("click", () => {
    likedIds.clear();
    saveLiked();
    renderCards(currentMovies);
  });
}

loadMovies("");