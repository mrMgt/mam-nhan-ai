(function () {
  "use strict";

  const DATA = window.MAM_NHAN_AI_DATA || { virtues: [], works: [] };
  const QUIZZES = window.MAM_NHAN_AI_QUIZZES || [];
  const STORAGE_KEY = "mam_nhan_ai_progress_v1";

  const VIRTUE_EMOJI = {
    nhan: "❤️",
    nghia: "🌾",
    le: "🪷",
    tri: "🏮",
    tin: "⭐"
  };

  const VIRTUE_FOLDER_MAP = {
    nhan: "01_nhan_yeu_thuong",
    nghia: "02_nghia_biet_on",
    le: "03_le_le_phep",
    tri: "04_tri_ham_hoc",
    tin: "05_tin_that_tha"
  };

  const state = {
    view: "library",
    role: "kid",
    soundEnabled: true,
    virtueFilter: "all",
    categoryFilter: "all",
    ageFilter: "all",
    statusFilter: "all",
    searchQuery: "",
    learnedIds: new Set(),
    favoriteIds: new Set(),
    dailyWorkId: null,
    activeWorkId: null,
    filteredWorks: [],
    // Quiz state
    quizVirtue: "all",
    quizList: [],
    quizIndex: 0,
    quizScore: 0,
    quizAnswered: false
  };

  // ---------- Persistence ----------
  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.learnedIds)) {
        state.learnedIds = new Set(parsed.learnedIds);
      }
      if (Array.isArray(parsed.favoriteIds)) {
        state.favoriteIds = new Set(parsed.favoriteIds);
      }
      if (typeof parsed.soundEnabled === "boolean") {
        state.soundEnabled = parsed.soundEnabled;
      }
      if (parsed.role === "parent" || parsed.role === "kid") {
        state.role = parsed.role;
      }
    } catch (_) {
      // Ignore storage errors in restricted environments
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          learnedIds: Array.from(state.learnedIds),
          favoriteIds: Array.from(state.favoriteIds),
          soundEnabled: state.soundEnabled,
          role: state.role
        })
      );
    } catch (_) {
      // Ignore storage errors
    }
  }

  // ---------- Helpers ----------
  function normalizeVi(str) {
    return (str || "")
      .toLowerCase()
      .replace(/đ/g, "d")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getVirtueMeta(virtueId) {
    return DATA.virtues.find((v) => v.id === virtueId) || {
      id: virtueId,
      name: virtueId,
      fullName: virtueId,
      color: "#15803D",
      bgSoft: "#DCFCE7"
    };
  }

  function getTreeStage(count, total) {
    const ratio = total > 0 ? count / total : 0;
    if (count === 0) return { emoji: "🌰", label: "Hạt giống" };
    if (ratio < 0.25) return { emoji: "🌱", label: "Mầm non" };
    if (ratio < 0.55) return { emoji: "🌿", label: "Cây xanh" };
    if (ratio < 0.85) return { emoji: "🌸", label: "Nở hoa" };
    return { emoji: "🌳", label: "Đại thụ" };
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2600);
  }

  // ---------- Gentle Web Audio Chimes ----------
  let audioCtx = null;
  function playChime(type) {
    if (!state.soundEnabled) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      if (!audioCtx) audioCtx = new AudioContext();
      if (audioCtx.state === "suspended") audioCtx.resume();

      const now = audioCtx.currentTime;
      const notes =
        type === "success"
          ? [523.25, 659.25, 783.99]
          : type === "wrong"
          ? [330, 293.66]
          : [587.33, 783.99];

      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.001, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.1, now + idx * 0.08 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.22);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.24);
      });
    } catch (_) {
      // Ignore audio failures
    }
  }

  // ---------- Speech Synthesis (Nghe đọc tiếng Việt) ----------
  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    const btn = document.getElementById("speakBtn");
    const lbl = document.getElementById("speakBtnLabel");
    if (btn) btn.classList.remove("speaking");
    if (lbl) lbl.textContent = "Nghe đọc bài";
  }

  function speakWork(work) {
    if (!("speechSynthesis" in window)) {
      showToast("Trình duyệt chưa hỗ trợ tính năng đọc giọng nói.");
      return;
    }

    const btn = document.getElementById("speakBtn");
    const lbl = document.getElementById("speakBtnLabel");
    if (btn && btn.classList.contains("speaking")) {
      stopSpeaking();
      return;
    }

    window.speechSynthesis.cancel();
    const textToRead = `${work.title}. ${work.content}. Bài học rút ra cho bé: ${work.lesson}`;
    const utter = new SpeechSynthesisUtterance(textToRead);
    utter.lang = "vi-VN";
    utter.rate = 0.92;
    utter.pitch = 1.04;

    const voices = window.speechSynthesis.getVoices();
    const viVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("vi"));
    if (viVoice) utter.voice = viVoice;

    utter.onstart = () => {
      if (btn) btn.classList.add("speaking");
      if (lbl) lbl.textContent = "Đang đọc (bấm để dừng)";
    };
    utter.onend = () => stopSpeaking();
    utter.onerror = () => stopSpeaking();

    window.speechSynthesis.speak(utter);
  }

  // ---------- Daily Pick ----------
  function pickDailyWork(forceRandom) {
    if (!DATA.works.length) return null;
    if (!forceRandom && state.dailyWorkId) {
      const existing = DATA.works.find((w) => w.id === state.dailyWorkId);
      if (existing) return existing;
    }
    if (!forceRandom) {
      const today = new Date();
      const dayIndex =
        (today.getFullYear() * 366 + (today.getMonth() + 1) * 31 + today.getDate()) %
        DATA.works.length;
      state.dailyWorkId = DATA.works[dayIndex].id;
      return DATA.works[dayIndex];
    }
    const candidates = DATA.works.filter((w) => w.id !== state.dailyWorkId);
    const picked = candidates[Math.floor(Math.random() * candidates.length)] || DATA.works[0];
    state.dailyWorkId = picked.id;
    return picked;
  }

  function renderDailySeed() {
    const work = pickDailyWork(false);
    const body = document.getElementById("dailySeedBody");
    if (!work || !body) return;
    const vMeta = getVirtueMeta(work.virtue);
    body.innerHTML = `
      <div class="card-top-row">
        <span class="virtue-badge badge-${work.virtue}">${VIRTUE_EMOJI[work.virtue] || ""} ${escapeHtml(vMeta.name)}</span>
        <span class="category-tag">${escapeHtml(work.categoryLabel)}</span>
      </div>
      <h3>${escapeHtml(work.title)}</h3>
      <div class="daily-excerpt">${escapeHtml(work.content)}</div>
      <p class="daily-lesson"><strong>Bài học:</strong> ${escapeHtml(work.lesson)}</p>
    `;
  }

  // ---------- Garden Progress & Virtue Pills ----------
  function renderGarden() {
    const learnedEl = document.getElementById("learnedTotalText");
    if (learnedEl) {
      learnedEl.textContent = `${state.learnedIds.size} / ${DATA.works.length}`;
    }

    const container = document.getElementById("virtueTreesContainer");
    if (!container) return;

    container.innerHTML = DATA.virtues
      .map((v) => {
        const vWorks = DATA.works.filter((w) => w.virtue === v.id);
        const learnedCount = vWorks.filter((w) => state.learnedIds.has(w.id)).length;
        const pct = vWorks.length ? Math.round((learnedCount / vWorks.length) * 100) : 0;
        const stage = getTreeStage(learnedCount, vWorks.length);
        return `
          <button type="button" class="tree-card" data-virtue="${v.id}" title="Lọc theo chủ đề ${escapeHtml(v.name)} (${stage.label})">
            <div class="tree-stage-emoji" aria-hidden="true">${stage.emoji}</div>
            <div class="tree-name">${VIRTUE_EMOJI[v.id]} ${escapeHtml(v.name)}</div>
            <div class="tree-progress-text">${learnedCount}/${vWorks.length} • ${stage.label}</div>
            <div class="tree-bar">
              <div class="tree-bar-fill" style="width:${pct}%; background:${v.color};"></div>
            </div>
          </button>
        `;
      })
      .join("");

    container.querySelectorAll(".tree-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.virtueFilter = btn.dataset.virtue;
        renderVirtuePills();
        renderWorks();
      });
    });
  }

  function renderVirtuePills() {
    const bar = document.getElementById("virtueFilterBar");
    if (!bar) return;

    const allBtn = `
      <button type="button" class="virtue-pill ${state.virtueFilter === "all" ? "active" : ""}" data-virtue="all" role="tab" aria-selected="${state.virtueFilter === "all"}">
        🌿 Tất cả <span class="pill-count">${DATA.works.length}</span>
      </button>
    `;

    const virtueBtns = DATA.virtues
      .map((v) => {
        const count = DATA.works.filter((w) => w.virtue === v.id).length;
        const active = state.virtueFilter === v.id;
        return `
          <button type="button" class="virtue-pill ${active ? "active" : ""}" data-virtue="${v.id}" role="tab" aria-selected="${active}">
            ${VIRTUE_EMOJI[v.id]} ${escapeHtml(v.name)} <span class="pill-count">${count}</span>
          </button>
        `;
      })
      .join("");

    bar.innerHTML = allBtn + virtueBtns;
    bar.querySelectorAll(".virtue-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        state.virtueFilter = pill.dataset.virtue;
        renderVirtuePills();
        renderWorks();
      });
    });
  }

  // ---------- Filtering & Works Grid ----------
  function computeFilteredWorks() {
    const q = normalizeVi(state.searchQuery);
    return DATA.works.filter((w) => {
      if (state.virtueFilter !== "all" && w.virtue !== state.virtueFilter) return false;
      if (state.categoryFilter !== "all" && w.category !== state.categoryFilter) return false;
      if (state.ageFilter !== "all") {
        if (state.ageFilter === "4-6" && w.ageGroup === "7-10") return false;
        if (state.ageFilter === "7-10" && w.ageGroup === "4-6") return false;
      }
      if (state.statusFilter === "learned" && !state.learnedIds.has(w.id)) return false;
      if (state.statusFilter === "unlearned" && state.learnedIds.has(w.id)) return false;
      if (state.statusFilter === "favorite" && !state.favoriteIds.has(w.id)) return false;

      if (q) {
        const hay = normalizeVi(
          `${w.title} ${w.content} ${w.meaning} ${w.lesson} ${w.categoryLabel} ${w.realLifeExample}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderWorks() {
    state.filteredWorks = computeFilteredWorks();
    const grid = document.getElementById("worksGrid");
    const empty = document.getElementById("emptyState");
    const summary = document.getElementById("resultsSummary");
    const resetBtn = document.getElementById("resetFiltersBtn");

    const hasActiveFilter =
      state.virtueFilter !== "all" ||
      state.categoryFilter !== "all" ||
      state.ageFilter !== "all" ||
      state.statusFilter !== "all" ||
      state.searchQuery.trim() !== "";

    if (resetBtn) resetBtn.hidden = !hasActiveFilter;

    if (summary) {
      const vLabel =
        state.virtueFilter === "all"
          ? ""
          : ` trong chủ đề <strong>${escapeHtml(getVirtueMeta(state.virtueFilter).name)}</strong>`;
      summary.innerHTML = `Đang hiển thị <strong>${state.filteredWorks.length}</strong> / ${DATA.works.length} tác phẩm${vLabel}`;
    }

    if (!grid || !empty) return;

    if (state.filteredWorks.length === 0) {
      grid.innerHTML = "";
      empty.hidden = false;
      return;
    }

    empty.hidden = true;
    grid.innerHTML = state.filteredWorks
      .map((w) => {
        const vMeta = getVirtueMeta(w.virtue);
        const isLearned = state.learnedIds.has(w.id);
        const isFav = state.favoriteIds.has(w.id);
        return `
          <article class="work-card ${isLearned ? "is-learned" : ""}" data-id="${w.id}" tabindex="0" role="button" aria-label="Đọc bài ${escapeHtml(w.title)}">
            <div>
              <div class="card-top-row">
                <span class="virtue-badge badge-${w.virtue}">${VIRTUE_EMOJI[w.virtue]} ${escapeHtml(vMeta.name)}</span>
                <span class="category-tag">${escapeHtml(w.categoryLabel)}</span>
              </div>
              <h3 class="card-title">${escapeHtml(w.title)}</h3>
              <p class="card-excerpt">${escapeHtml(w.content)}</p>
              <p class="card-lesson-preview">💡 ${escapeHtml(w.lesson)}</p>
            </div>
            <div class="card-footer-row">
              <span class="status-pill ${isLearned ? "learned" : ""}">
                ${isLearned ? "✅ Đã học" : `👶 ${escapeHtml(w.ageGroup)} tuổi`}
                ${isFav ? " • ★" : ""}
              </span>
              <span class="card-read-link">Đọc &amp; Nghe →</span>
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll(".work-card").forEach((card) => {
      card.addEventListener("click", () => openWorkModal(card.dataset.id));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openWorkModal(card.dataset.id);
        }
      });
    });
  }

  function resetAllFilters() {
    state.virtueFilter = "all";
    state.categoryFilter = "all";
    state.ageFilter = "all";
    state.statusFilter = "all";
    state.searchQuery = "";

    document.getElementById("searchInput").value = "";
    document.getElementById("clearSearchBtn").hidden = true;
    document.getElementById("categoryFilter").value = "all";
    document.getElementById("ageFilter").value = "all";
    document.getElementById("statusFilter").value = "all";

    renderVirtuePills();
    renderWorks();
  }

  // ---------- Reader Modal & Markdown Export ----------
  function buildMarkdownForWork(w) {
    const vMeta = getVirtueMeta(w.virtue);
    const glossaryLines =
      w.glossary && w.glossary.length
        ? w.glossary.map((g) => `- **${g.word}**: ${g.meaning}`).join("\n")
        : "- *Ngôn từ trong sáng, dễ hiểu với các bé 4 - 10 tuổi.*";

    return `# ${w.title}

- **Thể loại:** ${w.categoryLabel}
- **Phẩm chất:** ${vMeta.fullName}
- **Độ tuổi khuyến nghị:** ${w.ageGroup} tuổi
- **Nguồn:** ${w.sourceNote}

## 📜 Tác phẩm

\`\`\`text
${w.content}
\`\`\`

## 🔎 Chú thích từ khó

${glossaryLines}

## 💡 Ý nghĩa & Bài học cho bé

- **Ý nghĩa:** ${w.meaning}
- **Bài học rút ra:** ${w.lesson}

## 🌱 Ví dụ thực tế gần gũi

${w.realLifeExample}

## 👨‍👩‍👧‍👦 Gợi ý cho phụ huynh & giáo viên

${w.parentTip}
`;
  }

  function downloadTextFile(filename, content) {
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function openWorkModal(workId) {
    const work = DATA.works.find((w) => w.id === workId);
    if (!work) return;
    stopSpeaking();
    state.activeWorkId = work.id;

    const vMeta = getVirtueMeta(work.virtue);
    const modal = document.getElementById("readerModal");

    document.getElementById("modalBadges").innerHTML = `
      <span class="virtue-badge badge-${work.virtue}">${VIRTUE_EMOJI[work.virtue]} ${escapeHtml(vMeta.fullName)}</span>
      <span class="pill-tag">${escapeHtml(work.categoryLabel)}</span>
      <span class="pill-tag">👶 ${escapeHtml(work.ageGroup)} tuổi</span>
    `;
    document.getElementById("printMeta").textContent = `${vMeta.name} • ${work.categoryLabel} • ${work.ageGroup} tuổi`;
    document.getElementById("modalTitle").textContent = work.title;
    document.getElementById("modalSource").textContent = `Nguồn: ${work.sourceNote}`;
    document.getElementById("modalWorkContent").textContent = work.content;

    const glossaryBox = document.getElementById("modalGlossary");
    if (work.glossary && work.glossary.length > 0) {
      glossaryBox.innerHTML = `<ul class="glossary-list">${work.glossary
        .map((g) => `<li><strong>${escapeHtml(g.word)}:</strong> ${escapeHtml(g.meaning)}</li>`)
        .join("")}</ul>`;
    } else {
      glossaryBox.innerHTML = `<p>Ngôn từ trong sáng, ngắn gọn, rất gần gũi để bé dễ đọc và ghi nhớ ngay.</p>`;
    }

    document.getElementById("modalMeaning").textContent = work.meaning;
    document.getElementById("modalLesson").textContent = work.lesson;
    document.getElementById("modalExample").textContent = work.realLifeExample;
    document.getElementById("modalParentTip").textContent = work.parentTip;

    updateModalButtons();

    const list = state.filteredWorks.length ? state.filteredWorks : DATA.works;
    const idx = list.findIndex((w) => w.id === work.id);
    document.getElementById("prevWorkBtn").disabled = idx <= 0;
    document.getElementById("nextWorkBtn").disabled = idx === -1 || idx >= list.length - 1;

    modal.hidden = false;
    document.body.style.overflow = "hidden";
    document.getElementById("closeModalBtn").focus();
  }

  function updateModalButtons() {
    const id = state.activeWorkId;
    if (!id) return;
    const isLearned = state.learnedIds.has(id);
    const isFav = state.favoriteIds.has(id);

    const learnedBtn = document.getElementById("toggleLearnedBtn");
    learnedBtn.classList.toggle("active", isLearned);
    learnedBtn.textContent = isLearned ? "✅ Đã học (Bỏ đánh dấu)" : "🌱 Đánh dấu đã học";

    const favBtn = document.getElementById("favoriteBtn");
    favBtn.classList.toggle("active", isFav);
    favBtn.setAttribute("aria-pressed", String(isFav));
    favBtn.textContent = isFav ? "★ Đã yêu thích" : "☆ Yêu thích";
  }

  function closeWorkModal() {
    stopSpeaking();
    document.getElementById("readerModal").hidden = true;
    document.body.style.overflow = "";
    state.activeWorkId = null;
  }

  function navigateModal(delta) {
    const list = state.filteredWorks.length ? state.filteredWorks : DATA.works;
    const idx = list.findIndex((w) => w.id === state.activeWorkId);
    if (idx === -1) return;
    const next = list[idx + delta];
    if (next) openWorkModal(next.id);
  }

  // ---------- Quiz Engine ----------
  function startQuiz() {
    const virtue = document.getElementById("quizVirtueSelect").value;
    state.quizVirtue = virtue;
    const pool = virtue === "all" ? [...QUIZZES] : QUIZZES.filter((q) => q.virtue === virtue);
    // Shuffle Fisher-Yates
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    state.quizList = pool.slice(0, 10);
    state.quizIndex = 0;
    state.quizScore = 0;
    state.quizAnswered = false;
    renderQuizStage();
  }

  function renderQuizStage() {
    const stage = document.getElementById("quizStage");
    if (!stage) return;

    if (!state.quizList.length) {
      stage.innerHTML = `<p>Chưa có câu hỏi cho chủ đề này.</p>`;
      return;
    }

    if (state.quizIndex >= state.quizList.length) {
      const total = state.quizList.length;
      const pct = Math.round((state.quizScore / total) * 100);
      const cheer =
        pct >= 80
          ? "Tuyệt vời! Bé xứng đáng là Bông Hoa Nhân Ái chăm ngoan!"
          : pct >= 50
          ? "Khá lắm! Bé hãy đọc thêm vài bài nữa để nhớ thật chắc nhé!"
          : "Cố gắng lên nhé bé! Cùng bố mẹ khám phá lại thư viện rồi thử lại nào!";
      stage.innerHTML = `
        <div class="quiz-summary">
          <div style="font-size:3rem;" aria-hidden="true">${pct >= 80 ? "🏆" : "🌟"}</div>
          <h3>Hoàn thành lượt chơi!</h3>
          <div class="score-big">${state.quizScore} / ${total} câu đúng</div>
          <p>${cheer}</p>
          <div style="margin-top:16px; display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" id="quizPlayAgainBtn">🎲 Chơi lượt mới</button>
            <button type="button" class="btn btn-ghost" id="quizBackLibBtn">📚 Quay về thư viện</button>
          </div>
        </div>
      `;
      document.getElementById("quizPlayAgainBtn").addEventListener("click", startQuiz);
      document.getElementById("quizBackLibBtn").addEventListener("click", () => switchView("library"));
      return;
    }

    const q = state.quizList[state.quizIndex];
    const vMeta = getVirtueMeta(q.virtue);
    stage.innerHTML = `
      <div class="quiz-progress-row">
        <span>Câu ${state.quizIndex + 1} / ${state.quizList.length}</span>
        <span>Điểm hiện tại: <strong>${state.quizScore}</strong> ⭐</span>
      </div>
      <div class="quiz-question-card">
        <span class="virtue-badge badge-${q.virtue}">${VIRTUE_EMOJI[q.virtue]} Chủ đề ${escapeHtml(vMeta.name)}</span>
        <h3 class="quiz-question-text">${escapeHtml(q.question)}</h3>
        <div class="quiz-options">
          ${q.options
            .map(
              (opt, idx) => `
              <button type="button" class="quiz-option-btn" data-index="${idx}">
                ${String.fromCharCode(65 + idx)}. ${escapeHtml(opt)}
              </button>
            `
            )
            .join("")}
        </div>
        <div class="quiz-feedback" id="quizFeedback" hidden></div>
      </div>
    `;

    stage.querySelectorAll(".quiz-option-btn").forEach((btn) => {
      btn.addEventListener("click", () => handleQuizAnswer(Number(btn.dataset.index)));
    });
  }

  function handleQuizAnswer(chosenIdx) {
    if (state.quizAnswered) return;
    state.quizAnswered = true;
    const q = state.quizList[state.quizIndex];
    const isCorrect = chosenIdx === q.correctIndex;
    if (isCorrect) state.quizScore += 1;
    playChime(isCorrect ? "success" : "wrong");

    const buttons = document.querySelectorAll("#quizStage .quiz-option-btn");
    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === q.correctIndex) btn.classList.add("correct");
      else if (idx === chosenIdx) btn.classList.add("wrong");
    });

    const feedback = document.getElementById("quizFeedback");
    feedback.hidden = false;
    feedback.innerHTML = `
      <div>
        <strong>${isCorrect ? "🎉 Chính xác!" : "💡 Chưa đúng rồi!"}</strong>
        <p style="margin:4px 0 0; font-size:0.92rem;">${escapeHtml(q.explanation)}</p>
      </div>
      <button type="button" class="btn btn-primary" id="nextQuizBtn">
        ${state.quizIndex + 1 >= state.quizList.length ? "Xem kết quả" : "Câu tiếp theo →"}
      </button>
    `;
    document.getElementById("nextQuizBtn").addEventListener("click", () => {
      state.quizIndex += 1;
      state.quizAnswered = false;
      renderQuizStage();
    });
  }

  // ---------- View & Role Switching ----------
  function switchView(viewName) {
    state.view = viewName;
    document.querySelectorAll(".view-section").forEach((sec) => {
      const match = sec.id === `view-${viewName}`;
      sec.hidden = !match;
      sec.classList.toggle("active", match);
    });
    document.querySelectorAll(".nav-tab").forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.view === viewName);
    });
    if (viewName === "quiz" && state.quizList.length === 0) {
      startQuiz();
    }
  }

  function applyRole(role) {
    state.role = role;
    document.body.classList.toggle("mode-kid", role === "kid");
    document.body.classList.toggle("mode-parent", role === "parent");
    document.querySelectorAll(".role-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.role === role);
    });
    saveProgress();
  }

  function applySoundIcon() {
    const btn = document.getElementById("soundToggleBtn");
    if (!btn) return;
    btn.textContent = state.soundEnabled ? "🔊" : "🔇";
    btn.setAttribute("aria-pressed", String(state.soundEnabled));
  }

  // ---------- Event Wiring ----------
  function bindEvents() {
    document.querySelectorAll(".nav-tab").forEach((tab) => {
      tab.addEventListener("click", () => switchView(tab.dataset.view));
    });

    document.getElementById("brandHomeBtn").addEventListener("click", (e) => {
      e.preventDefault();
      switchView("library");
    });

    document.querySelectorAll(".role-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyRole(btn.dataset.role);
        showToast(
          btn.dataset.role === "parent"
            ? "Đã bật chế độ Phụ huynh & Giáo viên (hiển thị gợi ý giảng dạy)."
            : "Đã bật chế độ Bé Khám Phá."
        );
      });
    });

    document.getElementById("soundToggleBtn").addEventListener("click", () => {
      state.soundEnabled = !state.soundEnabled;
      applySoundIcon();
      saveProgress();
      showToast(state.soundEnabled ? "Đã bật âm thanh khích lệ." : "Đã tắt âm thanh.");
    });

    // Daily Pick
    document.getElementById("openDailyBtn").addEventListener("click", () => {
      if (state.dailyWorkId) openWorkModal(state.dailyWorkId);
    });
    document.getElementById("shuffleDailyBtn").addEventListener("click", () => {
      pickDailyWork(true);
      renderDailySeed();
      playChime("tap");
    });

    // Search & Filters
    const searchInput = document.getElementById("searchInput");
    const clearSearchBtn = document.getElementById("clearSearchBtn");
    searchInput.addEventListener("input", () => {
      state.searchQuery = searchInput.value;
      clearSearchBtn.hidden = !state.searchQuery;
      renderWorks();
    });
    clearSearchBtn.addEventListener("click", () => {
      searchInput.value = "";
      state.searchQuery = "";
      clearSearchBtn.hidden = true;
      renderWorks();
      searchInput.focus();
    });

    document.getElementById("categoryFilter").addEventListener("change", (e) => {
      state.categoryFilter = e.target.value;
      renderWorks();
    });
    document.getElementById("ageFilter").addEventListener("change", (e) => {
      state.ageFilter = e.target.value;
      renderWorks();
    });
    document.getElementById("statusFilter").addEventListener("change", (e) => {
      state.statusFilter = e.target.value;
      renderWorks();
    });

    document.getElementById("resetFiltersBtn").addEventListener("click", resetAllFilters);
    document.getElementById("emptyResetBtn").addEventListener("click", resetAllFilters);

    // Modal Controls
    document.getElementById("closeModalBtn").addEventListener("click", closeWorkModal);
    document.getElementById("readerModal").addEventListener("click", (e) => {
      if (e.target.id === "readerModal") closeWorkModal();
    });
    document.addEventListener("keydown", (e) => {
      const modal = document.getElementById("readerModal");
      if (modal.hidden) return;
      if (e.key === "Escape") closeWorkModal();
      else if (e.key === "ArrowLeft") navigateModal(-1);
      else if (e.key === "ArrowRight") navigateModal(1);
    });

    document.getElementById("prevWorkBtn").addEventListener("click", () => navigateModal(-1));
    document.getElementById("nextWorkBtn").addEventListener("click", () => navigateModal(1));

    document.getElementById("speakBtn").addEventListener("click", () => {
      const work = DATA.works.find((w) => w.id === state.activeWorkId);
      if (work) speakWork(work);
    });

    document.getElementById("toggleLearnedBtn").addEventListener("click", () => {
      const id = state.activeWorkId;
      if (!id) return;
      if (state.learnedIds.has(id)) {
        state.learnedIds.delete(id);
        showToast("Đã bỏ đánh dấu bài học.");
      } else {
        state.learnedIds.add(id);
        playChime("success");
        showToast("🌱 Tuyệt vời! Bé vừa gieo thêm 1 hạt mầm!");
      }
      saveProgress();
      updateModalButtons();
      renderGarden();
      renderWorks();
    });

    document.getElementById("favoriteBtn").addEventListener("click", () => {
      const id = state.activeWorkId;
      if (!id) return;
      if (state.favoriteIds.has(id)) {
        state.favoriteIds.delete(id);
      } else {
        state.favoriteIds.add(id);
        playChime("tap");
      }
      saveProgress();
      updateModalButtons();
      renderWorks();
    });

    document.getElementById("copyMdBtn").addEventListener("click", async () => {
      const work = DATA.works.find((w) => w.id === state.activeWorkId);
      if (!work) return;
      const md = buildMarkdownForWork(work);
      try {
        await navigator.clipboard.writeText(md);
        showToast("📋 Đã sao chép nội dung Markdown!");
      } catch (_) {
        showToast("Không thể sao chép tự động, bạn hãy dùng nút Tải .md nhé.");
      }
    });

    document.getElementById("downloadMdBtn").addEventListener("click", () => {
      const work = DATA.works.find((w) => w.id === state.activeWorkId);
      if (!work) return;
      const folder = VIRTUE_FOLDER_MAP[work.virtue] || "tac-pham";
      downloadTextFile(`${folder}_${work.id}.md`, buildMarkdownForWork(work));
      showToast("⬇️ Đang tải file Markdown...");
    });

    document.getElementById("printWorkBtn").addEventListener("click", () => {
      window.print();
    });

    // Quiz
    document.getElementById("quizVirtueSelect").addEventListener("change", startQuiz);
    document.getElementById("restartQuizBtn").addEventListener("click", startQuiz);

    // Guide Actions
    document.getElementById("downloadTemplateBtn").addEventListener("click", () => {
      const template = `# Tên tác phẩm

- **Thể loại:** Ca dao & Tục ngữ / Truyện ngụ ngôn / Thơ ca
- **Phẩm chất:** Chủ đề Nhân / Nghĩa / Lễ / Trí / Tín
- **Độ tuổi khuyến nghị:** 4-10 tuổi
- **Nguồn:** Sưu tầm dân gian

## 📜 Tác phẩm

\`\`\`text
(Dán nội dung tác phẩm tại đây)
\`\`\`

## 🔎 Chú thích từ khó

- **Từ khó**: Giải thích ngắn gọn cho bé.

## 💡 Ý nghĩa & Bài học cho bé

- **Ý nghĩa:** ...
- **Bài học rút ra:** ...

## 🌱 Ví dụ thực tế gần gũi

(Tình huống cụ thể giúp bé thực hành hàng ngày)

## 👨‍👩‍👧‍👦 Gợi ý cho phụ huynh & giáo viên

(Câu hỏi trò chuyện cùng bé)
`;
      downloadTextFile("mau_dong_gop_mam_nhan_ai.md", template);
      showToast("⬇️ Đã tải mẫu đóng góp Markdown!");
    });

    document.getElementById("resetProgressBtn").addEventListener("click", () => {
      if (state.learnedIds.size === 0 && state.favoriteIds.size === 0) {
        showToast("Tiến độ hiện đang trống.");
        return;
      }
      state.learnedIds.clear();
      state.favoriteIds.clear();
      saveProgress();
      renderGarden();
      renderWorks();
      showToast("Đã đặt lại tiến độ học tập trên thiết bị.");
    });
  }

  // ---------- Init ----------
  function init() {
    loadProgress();
    applyRole(state.role);
    applySoundIcon();

    const navCount = document.getElementById("navTotalCount");
    if (navCount) navCount.textContent = String(DATA.works.length);

    renderGarden();
    renderDailySeed();
    renderVirtuePills();
    renderWorks();
    bindEvents();
  }

  init();
})();
