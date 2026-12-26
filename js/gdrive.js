(function (global) {
  const SAMPLE_PHOTOS = [
    {
      id: "sample-1",
      name: "校園晨光與升旗典禮",
      thumbUrl: "https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=800&q=80",
      fullUrl: "https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=1400&q=85",
      viewUrl: "https://drive.google.com/",
    },
    {
      id: "sample-2",
      name: "分組討論與實驗紀錄",
      thumbUrl: "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=800&q=80",
      fullUrl: "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1400&q=85",
      viewUrl: "https://drive.google.com/",
    },
    {
      id: "sample-3",
      name: "圖書館閱讀時光",
      thumbUrl: "https://images.unsplash.com/photo-1427504494785-3a9ca7044f45?auto=format&fit=crop&w=800&q=80",
      fullUrl: "https://images.unsplash.com/photo-1427504494785-3a9ca7044f45?auto=format&fit=crop&w=1400&q=85",
      viewUrl: "https://drive.google.com/",
    },
    {
      id: "sample-4",
      name: "美術課作品創作",
      thumbUrl: "https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=800&q=80",
      fullUrl: "https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1400&q=85",
      viewUrl: "https://drive.google.com/",
    },
  ];

  function upgradeThumbUrl(url, size) {
    if (!url) return "";
    return url.replace(/=s\d+$/, `=s${size}`);
  }

  async function fetchAlbumPhotos(album, driveConfig = {}) {
    const folderId = global.ClassStore.extractDriveFolderId(album.folderId);
    const maxPhotos = Number(driveConfig.maxPhotosPerAlbum) || 40;

    if (!folderId) {
      return {
        isDemo: true,
        notice: "此相簿尚未設定 Google Drive 資料夾 ID（目前顯示示範照片）。請至「後台管理 → 相簿管理」貼上您的 Google Drive 資料夾連結。",
        photos: SAMPLE_PHOTOS,
      };
    }

    if (driveConfig.mode === "appsScript" && driveConfig.appsScriptUrl) {
      const url = new URL(driveConfig.appsScriptUrl);
      url.searchParams.set("folderId", folderId);
      url.searchParams.set("limit", String(maxPhotos));

      const res = await fetch(url.toString());
      if (!res.ok) {
        throw new Error(`Apps Script 連線失敗 (${res.status})`);
      }
      const payload = await res.json();
      if (payload.error) {
        throw new Error(payload.error);
      }
      const files = Array.isArray(payload.files) ? payload.files : [];
      return {
        isDemo: false,
        photos: files.map((f) => ({
          id: f.id,
          name: f.name || "班級照片",
          thumbUrl: f.thumbUrl || `https://lh3.googleusercontent.com/d/${f.id}=w800`,
          fullUrl: f.fullUrl || `https://lh3.googleusercontent.com/d/${f.id}=w1600`,
          viewUrl: f.viewUrl || `https://drive.google.com/file/d/${f.id}/view`,
        })),
      };
    }

    if (driveConfig.apiKey) {
      const q = `'${folderId}' in parents and mimeType contains 'image/' and trashed = false`;
      const endpoint = new URL("https://www.googleapis.com/drive/v3/files");
      endpoint.searchParams.set("q", q);
      endpoint.searchParams.set("fields", "files(id,name,thumbnailLink,webViewLink,createdTime)");
      endpoint.searchParams.set("orderBy", "createdTime desc");
      endpoint.searchParams.set("pageSize", String(maxPhotos));
      endpoint.searchParams.set("key", driveConfig.apiKey.trim());

      const res = await fetch(endpoint.toString());
      const payload = await res.json();
      if (!res.ok) {
        const msg = payload?.error?.message || `Drive API 錯誤 (${res.status})`;
        throw new Error(msg);
      }
      const files = Array.isArray(payload.files) ? payload.files : [];
      return {
        isDemo: false,
        photos: files.map((f) => ({
          id: f.id,
          name: f.name ? f.name.replace(/\.[^.]+$/, "") : "班級照片",
          thumbUrl: f.thumbnailLink ? upgradeThumbUrl(f.thumbnailLink, 800) : `https://lh3.googleusercontent.com/d/${f.id}=w800`,
          fullUrl: f.thumbnailLink ? upgradeThumbUrl(f.thumbnailLink, 1600) : `https://lh3.googleusercontent.com/d/${f.id}=w1600`,
          viewUrl: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
        })),
      };
    }

    return {
      isDemo: true,
      folderId,
      notice: "已設定 Google Drive 資料夾，但尚未填寫 API Key 或 Apps Script 網址。您可點擊右上方「在 Google Drive 開啟」直接瀏覽，或至後台完成設定以啟用藝廊燈箱。",
      photos: [],
    };
  }

  global.GDriveAlbum = {
    fetchAlbumPhotos,
  };
})(window);
