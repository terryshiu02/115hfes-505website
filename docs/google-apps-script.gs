/**
 * Google Apps Script 範例：無需 Google Cloud API Key 即可讓班級網站讀取 Google Drive 相簿資料夾
 *
 * 使用步驟：
 * 1. 前往 https://script.google.com/ 建立新專案
 * 2. 貼上此程式碼並儲存
 * 3. 點擊右上角「部署」→「新增部署作業」→ 類型選「網頁應用程式」
 *    - 執行身分：我 (Me)
 *    - 誰可以存取：所有人 (Anyone)
 * 4. 複製產生的「網頁應用程式網址」，貼到班級網站「後台管理 → Google Drive 設定」中
 */
function doGet(e) {
  var folderId = e && e.parameter && e.parameter.folderId;
  var limit = Number((e && e.parameter && e.parameter.limit) || 40);

  if (!folderId) {
    return jsonOutput({ error: "缺少 folderId 參數" });
  }

  try {
    var folder = DriveApp.getFolderById(folderId);
    var files = folder.getFiles();
    var result = [];

    while (files.hasNext() && result.length < limit) {
      var file = files.next();
      var mime = file.getMimeType() || "";
      if (mime.indexOf("image/") === 0) {
        var id = file.getId();
        result.push({
          id: id,
          name: file.getName().replace(/\.[^.]+$/, ""),
          thumbUrl: "https://lh3.googleusercontent.com/d/" + id + "=w800",
          fullUrl: "https://lh3.googleusercontent.com/d/" + id + "=w1600",
          viewUrl: file.getUrl(),
          createdTime: file.getDateCreated().toISOString()
        });
      }
    }

    result.sort(function (a, b) {
      return b.createdTime.localeCompare(a.createdTime);
    });

    return jsonOutput({ files: result });
  } catch (err) {
    return jsonOutput({ error: err.message });
  }
}

function jsonOutput(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
