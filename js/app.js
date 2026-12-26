(function () {
  const { loadSiteData, extractDriveFolderId, escapeHtml } = window.ClassStore;
  const { fetchAlbumPhotos } = window.GDriveAlbum;

  let siteData = null;
  let annFilter = "全部";
  let hwFilter = "全部";
  let albumFilter = "全部";
  let activeAlbumId = null;
  let activePhotos = [];
  let lightboxIndex = 0;

  const $ = (id) => document.getElementById(id);

  function initNav() {
    const toggle = $("menuToggle");
    const links = $("navLinks");
    toggle.addEventListener("click", () => links.classList.toggle("open"));
    links.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => links.classList.remove("open"));
    });
  }

  function renderSiteInfo() {
    const info = siteData.siteInfo || {};
    const className = info.className || "班級網站";
    document.title = `${className}｜${info.schoolName || "班級網站"}`;
    $("brandBadge").textContent = className.slice(0, 1);
    $("navClassName").textContent = className;
    $("navSchoolName").textContent = info.schoolName || "";
    $("heroAcademicYear").textContent = info.academicYear || "";
    $("heroTitle").textContent = className;
    $("heroSubtitle").textContent = info.subtitle || "";
    $("heroMotto").textContent = info.motto || "";
    $("heroTeacher").textContent = `👩‍🏫 導師：${info.teacherName || "班導師"}`;
    $("heroEmail").textContent = `✉️ ${info.contactEmail || ""}`;
    $("footerNote").textContent = info.footerNote || "";

    $("statAnnouncements").textContent = (siteData.announcements || []).length;
    $("statHomework").textContent = (siteData.homework || []).length;
    $("statAlbums").textContent = (siteData.albums || []).length;
    $("statEvents").textContent = (siteData.events || []).length;
  }

  function renderFilterTabs(containerId, items, current, onSelect) {
    const categories = ["全部", ...new Set(items.map((x) => x.category || x.subject).filter(Boolean))];
    const container = $(containerId);
    container.innerHTML = categories
      .map(
        (cat) =>
          `<button class="tab-btn ${cat === current ? "active" : ""}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
      )
      .join("");
    container.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => onSelect(btn.dataset.cat));
    });
  }

  function renderAnnouncements() {
    const list = [...(siteData.announcements || [])].sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
      return (b.date || "").localeCompare(a.date || "");
    });

    renderFilterTabs("annFilters", list, annFilter, (cat) => {
      annFilter = cat;
      renderAnnouncements();
    });

    const filtered = annFilter === "全部" ? list : list.filter((a) => a.category === annFilter);
    const grid = $("announcementsGrid");
    if (!filtered.length) {
      grid.innerHTML = `<div class="card empty-state">目前沒有符合分類的公告。</div>`;
      return;
    }

    grid.innerHTML = filtered
      .map(
        (item) => `
      <article class="card ann-card ${item.pinned ? "is-pinned" : ""}">
        <div class="ann-meta">
          <div style="display:flex;gap:0.4rem;align-items:center">
            ${item.pinned ? `<span class="badge badge-pinned">📌 置頂</span>` : ""}
            <span class="badge badge-primary">${escapeHtml(item.category || "公告")}</span>
          </div>
          <span>${escapeHtml(item.date || "")}</span>
        </div>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.content)}</p>
      </article>`
      )
      .join("");
  }

  function renderHomework() {
    const list = [...(siteData.homework || [])].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    renderFilterTabs("hwFilters", list, hwFilter, (cat) => {
      hwFilter = cat;
      renderHomework();
    });

    const filtered = hwFilter === "全部" ? list : list.filter((h) => h.subject === hwFilter);
    const container = $("homeworkList");
    if (!filtered.length) {
      container.innerHTML = `<div class="card empty-state">目前沒有作業項目。</div>`;
      return;
    }

    container.innerHTML = filtered
      .map(
        (item) => `
      <div class="card hw-item">
        <div class="hw-subject">${escapeHtml(item.subject || "作業")}</div>
        <div class="hw-body">
          <h4>${escapeHtml(item.title)}</h4>
          <p>${escapeHtml(item.note || "")}</p>
        </div>
        <div class="hw-due">
          <div>指派：${escapeHtml(item.date || "—")}</div>
          <div>繳交：<strong>${escapeHtml(item.dueDate || "—")}</strong></div>
        </div>
      </div>`
      )
      .join("");
  }

  function renderScheduleAndEvents() {
    const schedule = siteData.schedule || { periods: [], days: {} };
    const dayNames = Object.keys(schedule.days || {});
    const jsDay = new Date().getDay(); // 1=Mon ... 5=Fri
    const todayMap = { 1: "週一", 2: "週二", 3: "週三", 4: "週四", 5: "週五" };
    const todayLabel = todayMap[jsDay] || "";

    const thead = `<thead><tr><th>節次</th>${dayNames
      .map((d) => `<th class="${d === todayLabel ? "is-today" : ""}">${escapeHtml(d)}${d === todayLabel ? " (今日)" : ""}</th>`)
      .join("")}</tr></thead>`;

    const tbodyRows = (schedule.periods || [])
      .map((period, idx) => {
        const cells = dayNames
          .map((d) => {
            const subj = (schedule.days[d] && schedule.days[d][idx]) || "—";
            return `<td class="${d === todayLabel ? "is-today" : ""}">${escapeHtml(subj)}</td>`;
          })
          .join("");
        return `<tr><th>${escapeHtml(period.label)}<span class="period-time">${escapeHtml(period.time)}</span></th>${cells}</tr>`;
      })
      .join("");

    $("scheduleTable").innerHTML = `${thead}<tbody>${tbodyRows}</tbody>`;

    const events = [...(siteData.events || [])].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    const eventsEl = $("eventsList");
    if (!events.length) {
      eventsEl.innerHTML = `<div class="empty-state">尚無近期活動。</div>`;
      return;
    }
    eventsEl.innerHTML = events
      .map((evt) => {
        const parts = (evt.date || "").split("-");
        const month = parts[1] ? `${Number(parts[1])}月` : "";
        const day = parts[2] || "—";
        return `
        <div class="event-item">
          <div class="event-date-box">
            <span class="month">${escapeHtml(month)}</span>
            <span class="day">${escapeHtml(day)}</span>
          </div>
          <div>
            <div style="font-weight:700">${escapeHtml(evt.title)}</div>
            <div style="font-size:0.82rem;color:var(--ink-muted)">
              <span class="badge">${escapeHtml(evt.type || "活動")}</span>
              ${escapeHtml(evt.location || "")}
            </div>
          </div>
        </div>`;
      })
      .join("");
  }

  function renderAlbums() {
    const albums = [...(siteData.albums || [])].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    renderFilterTabs("albumFilters", albums, albumFilter, (cat) => {
      albumFilter = cat;
      renderAlbums();
    });

    const filtered = albumFilter === "全部" ? albums : albums.filter((a) => a.category === albumFilter);
    const grid = $("albumsGrid");
    if (!filtered.length) {
      grid.innerHTML = `<div class="card empty-state">目前沒有相簿。</div>`;
      return;
    }

    grid.innerHTML = filtered
      .map(
        (alb) => `
      <article class="card album-card ${alb.id === activeAlbumId ? "is-selected" : ""}" data-album-id="${escapeHtml(alb.id)}">
        <div class="album-cover">
          <img src="${escapeHtml(alb.coverUrl || "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=900&q=80")}" alt="${escapeHtml(alb.title)}" loading="lazy" />
          <span class="badge">${escapeHtml(alb.category || "相簿")}</span>
        </div>
        <div class="album-info">
          <h3>${escapeHtml(alb.title)}</h3>
          <p>${escapeHtml(alb.description || "")}</p>
          <div style="font-size:0.8rem;color:var(--ink-muted)">📅 ${escapeHtml(alb.date || "")} · 點擊瀏覽照片</div>
        </div>
      </article>`
      )
      .join("");

    grid.querySelectorAll(".album-card").forEach((card) => {
      card.addEventListener("click", () => openAlbum(card.dataset.albumId));
    });
  }

  async function openAlbum(albumId) {
    const album = (siteData.albums || []).find((a) => a.id === albumId);
    if (!album) return;
    activeAlbumId = albumId;
    renderAlbums();

    const viewer = $("albumViewer");
    viewer.style.display = "block";
    $("viewerTitle").textContent = album.title;
    $("viewerDesc").textContent = album.description || "";

    const folderId = extractDriveFolderId(album.folderId);
    const driveLink = $("viewerDriveLink");
    if (folderId) {
      driveLink.href = `https://drive.google.com/drive/folders/${folderId}`;
      driveLink.style.display = "inline-flex";
    } else {
      driveLink.style.display = "none";
    }

    $("viewerNotice").innerHTML = "";
    $("photoGrid").innerHTML = `<div class="empty-state">正在從 Google Drive 載入照片...</div>`;
    viewer.scrollIntoView({ behavior: "smooth", block: "nearest" });

    try {
      const result = await fetchAlbumPhotos(album, siteData.driveConfig);
      activePhotos = result.photos || [];
      if (result.notice) {
        $("viewerNotice").innerHTML = `<div class="notice-box">${escapeHtml(result.notice)}</div>`;
      }

      if (!activePhotos.length && result.folderId) {
        $("photoGrid").innerHTML = `
          <iframe
            src="https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(result.folderId)}#grid"
            style="width:100%;height:460px;border:1px solid var(--border);border-radius:12px;grid-column:1 / -1;"
            title="Google Drive 相簿預覽">
          </iframe>`;
        return;
      }

      if (!activePhotos.length) {
        $("photoGrid").innerHTML = `<div class="empty-state">這個資料夾目前沒有圖片。</div>`;
        return;
      }

      $("photoGrid").innerHTML = activePhotos
        .map(
          (photo, idx) => `
        <div class="photo-tile" data-idx="${idx}">
          <img src="${escapeHtml(photo.thumbUrl)}" alt="${escapeHtml(photo.name)}" loading="lazy" />
          <div class="photo-caption">${escapeHtml(photo.name)}</div>
        </div>`
        )
        .join("");

      $("photoGrid").querySelectorAll(".photo-tile").forEach((tile) => {
        tile.addEventListener("click", () => openLightbox(Number(tile.dataset.idx)));
      });
    } catch (err) {
      $("viewerNotice").innerHTML = `<div class="notice-box">⚠️ 無法載入 Google Drive 照片：${escapeHtml(err.message)}。請確認資料夾已設為「知道連結的使用者可檢視」，並檢查後台 API 設定。</div>`;
      $("photoGrid").innerHTML = "";
    }
  }

  function openLightbox(index) {
    if (!activePhotos.length) return;
    lightboxIndex = (index + activePhotos.length) % activePhotos.length;
    const photo = activePhotos[lightboxIndex];
    $("lightboxImg").src = photo.fullUrl;
    $("lightboxImg").alt = photo.name;
    $("lightboxCaption").textContent = `${photo.name} (${lightboxIndex + 1} / ${activePhotos.length})`;
    $("lbOpenDrive").href = photo.viewUrl || photo.fullUrl;
    $("lightbox").classList.add("open");
  }

  function closeLightbox() {
    $("lightbox").classList.remove("open");
  }

  function initLightbox() {
    $("closeViewerBtn").addEventListener("click", () => {
      $("albumViewer").style.display = "none";
      activeAlbumId = null;
      renderAlbums();
    });
    $("lbClose").addEventListener("click", closeLightbox);
    $("lbPrev").addEventListener("click", () => openLightbox(lightboxIndex - 1));
    $("lbNext").addEventListener("click", () => openLightbox(lightboxIndex + 1));
    $("lightbox").addEventListener("click", (e) => {
      if (e.target === $("lightbox")) closeLightbox();
    });
    document.addEventListener("keydown", (e) => {
      if (!$("lightbox").classList.contains("open")) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") openLightbox(lightboxIndex - 1);
      if (e.key === "ArrowRight") openLightbox(lightboxIndex + 1);
    });
  }

  function renderHonors() {
    const honors = [...(siteData.honors || [])].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    const grid = $("honorsGrid");
    if (!honors.length) {
      grid.innerHTML = `<div class="card empty-state">尚無榮譽紀錄。</div>`;
      return;
    }
    grid.innerHTML = honors
      .map(
        (h) => `
      <article class="card honor-card">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.8rem;color:var(--ink-muted)">
          <span class="badge badge-pinned">🏅 ${escapeHtml(h.category || "榮譽")}</span>
          <span>${escapeHtml(h.date || "")}</span>
        </div>
        <h3>${escapeHtml(h.title)}</h3>
        <div class="honor-student">${escapeHtml(h.student || "")}</div>
        <p style="margin:0;font-size:0.9rem;color:var(--ink-muted)">${escapeHtml(h.description || "")}</p>
      </article>`
      )
      .join("");
  }

  async function bootstrap() {
    initNav();
    initLightbox();
    try {
      siteData = await loadSiteData();
      renderSiteInfo();
      renderAnnouncements();
      renderHomework();
      renderScheduleAndEvents();
      renderAlbums();
      renderHonors();
    } catch (err) {
      document.body.innerHTML = `<div class="container" style="padding:4rem 0;text-align:center"><h2>無法載入班級網站資料</h2><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  bootstrap();
})();
