var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => FreyaGDriveSyncPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian5 = require("obsidian");

// src/settings-tab.ts
var import_obsidian3 = require("obsidian");

// src/drive-api.ts
var import_obsidian2 = require("obsidian");

// src/oauth.ts
var import_obsidian = require("obsidian");
var OAUTH_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
var OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
var OAUTH_SCOPE = "https://www.googleapis.com/auth/drive.file";
var LOOPBACK_PORT = 53682;
var REDIRECT_URI = `http://127.0.0.1:${LOOPBACK_PORT}/callback`;
var CONFIG_PREFIX = "FREYA-GDRIVE-SYNC:";
function base64UrlEncode(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function generatePkcePair() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const verifier = base64UrlEncode(bytes);
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const challenge = base64UrlEncode(new Uint8Array(digest));
  return { verifier, challenge };
}
function buildAuthUrl(clientId, codeChallenge) {
  const params = new URLSearchParams({
    client_id: clientId.trim(),
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    scope: OAUTH_SCOPE,
    access_type: "offline",
    prompt: "consent",
    code_challenge: codeChallenge,
    code_challenge_method: "S256"
  });
  return `${OAUTH_AUTH_URL}?${params.toString()}`;
}
function extractAuthCode(input) {
  const trimmed = input.trim();
  if (trimmed.includes("code=")) {
    try {
      const url = new URL(trimmed);
      const code = url.searchParams.get("code");
      if (code) return code;
    } catch {
      const match = trimmed.match(/[?&]code=([^&]+)/);
      if (match) return decodeURIComponent(match[1]);
    }
  }
  return trimmed;
}
async function exchangeCodeForTokens(settings, codeOrUrl, codeVerifier) {
  const code = extractAuthCode(codeOrUrl);
  if (!code) throw new Error("\u6388\u6743\u7801\u4E3A\u7A7A\uFF0C\u8BF7\u7C98\u8D34\u5B8C\u6574\u7684\u56DE\u8C03\u7F51\u5740\u6216\u6388\u6743\u7801\u3002");
  const body = new URLSearchParams({
    client_id: settings.clientId.trim(),
    client_secret: settings.clientSecret.trim(),
    code,
    code_verifier: codeVerifier,
    grant_type: "authorization_code",
    redirect_uri: REDIRECT_URI
  });
  const resp = await (0, import_obsidian.requestUrl)({
    url: OAUTH_TOKEN_URL,
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    throw: false
  });
  if (resp.status < 200 || resp.status >= 300) {
    throw new Error(`\u6362\u53D6\u4EE4\u724C\u5931\u8D25 (${resp.status}): ${resp.text}`);
  }
  const json = resp.json;
  if (!json.access_token) {
    throw new Error("Google \u672A\u8FD4\u56DE access_token\uFF0C\u8BF7\u91CD\u8BD5\u6388\u6743\u3002");
  }
  const refreshToken = json.refresh_token || settings.refreshToken;
  if (!refreshToken) {
    throw new Error("\u672A\u6536\u5230 refresh_token\uFF0C\u8BF7\u5728 Google \u8D26\u53F7\u6743\u9650\u9875\u64A4\u9500\u65E7\u6388\u6743\u540E\u91CD\u65B0\u70B9\u51FB\u6388\u6743\u3002");
  }
  const expiresIn = Number(json.expires_in || 3500);
  return {
    accessToken: json.access_token,
    refreshToken,
    expiry: Date.now() + (expiresIn - 120) * 1e3
  };
}
async function ensureAccessToken(settings, onSave) {
  if (settings.accessToken && Date.now() < settings.accessTokenExpiry) {
    return settings.accessToken;
  }
  if (!settings.clientId || !settings.refreshToken) {
    throw new Error("\u5C1A\u672A\u5B8C\u6210 Google Drive \u6388\u6743\uFF0C\u8BF7\u5148\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u5B8C\u6210\u6388\u6743\u6216\u5BFC\u5165\u914D\u7F6E\u4E32\u3002");
  }
  const body = new URLSearchParams({
    client_id: settings.clientId.trim(),
    client_secret: settings.clientSecret.trim(),
    refresh_token: settings.refreshToken.trim(),
    grant_type: "refresh_token"
  });
  const resp = await (0, import_obsidian.requestUrl)({
    url: OAUTH_TOKEN_URL,
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    throw: false
  });
  if (resp.status < 200 || resp.status >= 300) {
    throw new Error(`\u5237\u65B0 Google \u8BBF\u95EE\u4EE4\u724C\u5931\u8D25 (${resp.status}): ${resp.text}`);
  }
  const json = resp.json;
  settings.accessToken = json.access_token;
  settings.accessTokenExpiry = Date.now() + (Number(json.expires_in || 3500) - 120) * 1e3;
  await onSave();
  return settings.accessToken;
}
function waitForDesktopOAuthCallback(timeoutMs = 18e4) {
  if (!import_obsidian.Platform.isDesktopApp) {
    return Promise.reject(new Error("\u79FB\u52A8\u7AEF\u4E0D\u652F\u6301\u672C\u5730\u56DE\u8C03\u7AEF\u53E3\uFF0C\u8BF7\u4F7F\u7528\u300C\u5BFC\u5165\u914D\u7F6E\u4E32\u300D\u3002"));
  }
  const nodeRequire = window.require;
  if (!nodeRequire) {
    return Promise.reject(new Error("\u5F53\u524D\u73AF\u5883\u65E0\u6CD5\u542F\u52A8\u672C\u5730\u56DE\u8C03\u670D\u52A1\u3002"));
  }
  const http = nodeRequire("http");
  return new Promise((resolve, reject) => {
    let settled = false;
    const server = http.createServer((req, res) => {
      try {
        const reqUrl = new URL(req.url || "/", `http://127.0.0.1:${LOOPBACK_PORT}`);
        if (reqUrl.pathname !== "/callback") {
          res.writeHead(404);
          res.end("Not found");
          return;
        }
        const err = reqUrl.searchParams.get("error");
        const code = reqUrl.searchParams.get("code");
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        if (err || !code) {
          res.end("<h2>\u6388\u6743\u672A\u5B8C\u6210</h2><p>\u53EF\u4EE5\u5173\u95ED\u6B64\u9875\u9762\u56DE\u5230 Obsidian \u91CD\u8BD5\u3002</p>");
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            server.close();
            reject(new Error(`Google \u6388\u6743\u88AB\u62D2\u7EDD\u6216\u5931\u8D25: ${err || "\u7F3A\u5C11 code"}`));
          }
          return;
        }
        res.end(
          "<html><body style='font-family:sans-serif;text-align:center;padding:48px;'><h2>Google Drive \u6388\u6743\u6210\u529F</h2><p>\u53EF\u4EE5\u5173\u95ED\u6B64\u6807\u7B7E\u9875\u5E76\u56DE\u5230 Obsidian\u3002</p></body></html>"
        );
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          server.close();
          resolve(code);
        }
      } catch (e) {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          server.close();
          reject(e);
        }
      }
    });
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        server.close();
        reject(new Error("\u7B49\u5F85\u6D4F\u89C8\u5668\u6388\u6743\u8D85\u65F6\uFF083 \u5206\u949F\uFF09\uFF0C\u8BF7\u91CD\u8BD5\u3002"));
      }
    }, timeoutMs);
    server.on("error", (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(`\u672C\u5730\u56DE\u8C03\u7AEF\u53E3 ${LOOPBACK_PORT} \u542F\u52A8\u5931\u8D25: ${err.message}`));
      }
    });
    server.listen(LOOPBACK_PORT, "127.0.0.1");
  });
}
function exportMobileConfig(settings) {
  const payload = {
    clientId: settings.clientId.trim(),
    clientSecret: settings.clientSecret.trim(),
    refreshToken: settings.refreshToken.trim(),
    remoteFolderName: settings.remoteFolderName.trim(),
    remoteFolderId: settings.remoteFolderId.trim()
  };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return CONFIG_PREFIX + base64UrlEncode(bytes);
}
function parseMobileConfig(raw) {
  const cleaned = raw.replace(/[\s\u200B-\u200D\uFEFF]+/g, "");
  const idx = cleaned.indexOf(CONFIG_PREFIX);
  if (idx < 0) {
    throw new Error("\u672A\u68C0\u6D4B\u5230 FREYA-GDRIVE-SYNC: \u914D\u7F6E\u4E32\uFF0C\u8BF7\u5148\u5728\u7535\u8111\u7AEF\u70B9\u51FB\u300C\u590D\u5236\u914D\u7F6E\u4E32\u300D\u518D\u7C98\u8D34\u6216\u4F7F\u7528\u300C\u4ECE\u526A\u8D34\u677F\u5BFC\u5165\u300D\u3002");
  }
  const b64 = cleaned.slice(idx + CONFIG_PREFIX.length).replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - b64.length % 4);
  const binary = atob(b64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const parsed = JSON.parse(new TextDecoder().decode(bytes));
  if (!parsed.clientId || !parsed.refreshToken) {
    throw new Error("\u914D\u7F6E\u4E32\u7F3A\u5C11\u5FC5\u8981\u6388\u6743\u4FE1\u606F\uFF08clientId / refreshToken\uFF09\u3002");
  }
  return {
    clientId: String(parsed.clientId || ""),
    clientSecret: String(parsed.clientSecret || ""),
    refreshToken: String(parsed.refreshToken || ""),
    remoteFolderName: String(parsed.remoteFolderName || ""),
    remoteFolderId: String(parsed.remoteFolderId || ""),
    accessToken: "",
    accessTokenExpiry: 0
  };
}

// src/drive-api.ts
var DRIVE_API = "https://www.googleapis.com/drive/v3";
var DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";
var FOLDER_MIME = "application/vnd.google-apps.folder";
var CHUNK_SIZE = 4 * 1024 * 1024;
var REQUEST_TIMEOUT_MS = 45e3;
function escapeQuery(val) {
  return val.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
function requestUrlWithTimeout(param, timeoutMs = REQUEST_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`\u7F51\u7EDC\u8BF7\u6C42\u8D85\u65F6 (${Math.round(timeoutMs / 1e3)}s)`));
    }, timeoutMs);
    (0, import_obsidian2.requestUrl)(param).then(
      (res) => {
        clearTimeout(timer);
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}
var GoogleDriveClient = class {
  constructor(settings, saveDataFn) {
    this.settings = settings;
    this.saveDataFn = saveDataFn;
    this.pendingFolders = /* @__PURE__ */ new Map();
  }
  async authedRequest(param, retries = 3, timeoutMs = REQUEST_TIMEOUT_MS) {
    let lastErr = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const token = await ensureAccessToken(this.settings, this.saveDataFn);
        const headers = {
          ...param.headers || {},
          Authorization: `Bearer ${token}`
        };
        const resp = await requestUrlWithTimeout({ ...param, headers, throw: false }, timeoutMs);
        if (resp.status === 401 && attempt < retries) {
          this.settings.accessToken = "";
          this.settings.accessTokenExpiry = 0;
          continue;
        }
        if ((resp.status === 429 || resp.status >= 500) && attempt < retries) {
          await sleep(800 * Math.pow(2, attempt));
          continue;
        }
        return resp;
      } catch (e) {
        lastErr = e;
        if (attempt < retries) {
          await sleep(1e3 * Math.pow(2, attempt));
          continue;
        }
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error("Google Drive \u8BF7\u6C42\u91CD\u8BD5\u591A\u6B21\u540E\u4ECD\u5931\u8D25\u3002");
  }
  async testConnection() {
    const resp = await this.authedRequest({
      url: `${DRIVE_API}/about?fields=user(emailAddress,displayName)`,
      method: "GET"
    });
    if (resp.status < 200 || resp.status >= 300) {
      throw new Error(`\u8FDE\u63A5\u6D4B\u8BD5\u5931\u8D25 (${resp.status}): ${resp.text}`);
    }
    const user = resp.json?.user || {};
    return {
      email: user.emailAddress || "",
      displayName: user.displayName || ""
    };
  }
  async ensureRootFolder(folderName) {
    const targetName = folderName.trim();
    if (!targetName) throw new Error("\u4E91\u7AEF\u6839\u6587\u4EF6\u5939\u540D\u4E0D\u80FD\u4E3A\u7A7A\u3002");
    if (this.settings.remoteFolderId) {
      const check = await this.authedRequest({
        url: `${DRIVE_API}/files/${encodeURIComponent(this.settings.remoteFolderId)}?fields=id,name,trashed`,
        method: "GET"
      });
      if (check.status === 200 && check.json && !check.json.trashed) {
        return check.json.id;
      }
    }
    const q = `name = '${escapeQuery(targetName)}' and mimeType = '${FOLDER_MIME}' and 'root' in parents and trashed = false`;
    const listResp = await this.authedRequest({
      url: `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=5`,
      method: "GET"
    });
    if (listResp.status < 200 || listResp.status >= 300) {
      throw new Error(`\u67E5\u8BE2\u4E91\u7AEF\u6839\u76EE\u5F55\u5931\u8D25 (${listResp.status}): ${listResp.text}`);
    }
    const existing = listResp.json?.files?.[0];
    if (existing?.id) {
      this.settings.remoteFolderId = existing.id;
      await this.saveDataFn();
      return existing.id;
    }
    const createdId = await this.createFolder(targetName, "root");
    this.settings.remoteFolderId = createdId;
    await this.saveDataFn();
    return createdId;
  }
  async createFolder(name, parentId) {
    const resp = await this.authedRequest({
      url: `${DRIVE_API}/files?fields=id`,
      method: "POST",
      headers: { "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify({
        name,
        mimeType: FOLDER_MIME,
        parents: [parentId]
      })
    });
    if (resp.status < 200 || resp.status >= 300 || !resp.json?.id) {
      throw new Error(`\u521B\u5EFA\u4E91\u7AEF\u6587\u4EF6\u5939 "${name}" \u5931\u8D25 (${resp.status}): ${resp.text}`);
    }
    return resp.json.id;
  }
  async listAllRecursive(rootFolderId) {
    const files = /* @__PURE__ */ new Map();
    const folders = /* @__PURE__ */ new Map();
    folders.set("", rootFolderId);
    const queue = [{ id: rootFolderId, prefix: "" }];
    const listSingleFolder = async (folderId) => {
      const all = [];
      let pageToken = "";
      do {
        const q = `'${escapeQuery(folderId)}' in parents and trashed = false`;
        const url = `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=${encodeURIComponent("nextPageToken,files(id,name,mimeType,md5Checksum,modifiedTime,size)")}&pageSize=1000` + (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "");
        const resp = await this.authedRequest({ url, method: "GET" });
        if (resp.status < 200 || resp.status >= 300) {
          throw new Error(`\u5217\u51FA\u4E91\u7AEF\u76EE\u5F55\u5931\u8D25 (${resp.status}): ${resp.text}`);
        }
        const batch = resp.json?.files || [];
        all.push(...batch);
        pageToken = resp.json?.nextPageToken || "";
      } while (pageToken);
      return all;
    };
    const concurrency = Math.max(1, Math.min(4, this.settings.concurrency || 3));
    while (queue.length > 0) {
      const batch = queue.splice(0, concurrency);
      const results = await Promise.all(
        batch.map(async (item) => ({
          item,
          children: await listSingleFolder(item.id)
        }))
      );
      for (const { item, children } of results) {
        for (const child of children) {
          const id = String(child.id || "");
          const name = String(child.name || "");
          const mimeType = String(child.mimeType || "");
          if (!id || !name) continue;
          const relPath = item.prefix ? `${item.prefix}/${name}` : name;
          if (mimeType === FOLDER_MIME) {
            if (!folders.has(relPath)) {
              folders.set(relPath, id);
              queue.push({ id, prefix: relPath });
            }
          } else if (!mimeType.startsWith("application/vnd.google-apps.")) {
            const modTime = child.modifiedTime ? Date.parse(String(child.modifiedTime)) : 0;
            const existing = files.get(relPath);
            if (!existing || modTime >= existing.modifiedTime) {
              files.set(relPath, {
                id,
                name,
                path: relPath,
                mimeType,
                md5Checksum: child.md5Checksum ? String(child.md5Checksum).toLowerCase() : void 0,
                modifiedTime: modTime,
                size: Number(child.size || 0),
                parentId: item.id
              });
            }
          }
        }
      }
    }
    return { files, folders };
  }
  async ensureSingleSegment(segmentPath, segmentName, parentId, folders) {
    const cached = folders.get(segmentPath);
    if (cached) return cached;
    const inflight = this.pendingFolders.get(segmentPath);
    if (inflight) return inflight;
    const task = (async () => {
      const created = await this.createFolder(segmentName, parentId);
      folders.set(segmentPath, created);
      return created;
    })();
    this.pendingFolders.set(segmentPath, task);
    try {
      return await task;
    } finally {
      this.pendingFolders.delete(segmentPath);
    }
  }
  async ensureRemoteFolderPath(relFolderPath, rootFolderId, folders) {
    if (!relFolderPath) return rootFolderId;
    const cached = folders.get(relFolderPath);
    if (cached) return cached;
    const parts = relFolderPath.split("/");
    let currentPath = "";
    let parentId = rootFolderId;
    for (const part of parts) {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      parentId = await this.ensureSingleSegment(currentPath, part, parentId, folders);
    }
    return parentId;
  }
  async putWithRetry(url, body, headers, retries = 2) {
    let lastErr = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const resp = await requestUrlWithTimeout(
          { url, method: "PUT", headers, body, throw: false },
          6e4
        );
        if ((resp.status === 429 || resp.status >= 500) && attempt < retries) {
          await sleep(1e3 * Math.pow(2, attempt));
          continue;
        }
        return resp;
      } catch (e) {
        lastErr = e;
        if (attempt < retries) {
          await sleep(1200 * Math.pow(2, attempt));
          continue;
        }
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error("PUT \u4E0A\u4F20\u8D85\u65F6\u6216\u65AD\u5F00\u3002");
  }
  async uploadFile(relPath, data, existingRemoteId, rootFolderId, folders) {
    const slashIdx = relPath.lastIndexOf("/");
    const parentRel = slashIdx >= 0 ? relPath.slice(0, slashIdx) : "";
    const fileName = slashIdx >= 0 ? relPath.slice(slashIdx + 1) : relPath;
    if (!existingRemoteId && data.byteLength === 0) {
      const parentId = await this.ensureRemoteFolderPath(parentRel, rootFolderId, folders);
      const resp = await this.authedRequest({
        url: `${DRIVE_API}/files?fields=id,md5Checksum,modifiedTime,size`,
        method: "POST",
        headers: { "Content-Type": "application/json; charset=UTF-8" },
        body: JSON.stringify({ name: fileName, parents: [parentId] })
      });
      if (resp.status < 200 || resp.status >= 300) {
        throw new Error(`\u521B\u5EFA\u7A7A\u6587\u4EF6 "${relPath}" \u5931\u8D25 (${resp.status}): ${resp.text}`);
      }
      return this.parseUploadResult(resp.json);
    }
    if (existingRemoteId && data.byteLength <= CHUNK_SIZE) {
      const resp = await this.authedRequest(
        {
          url: `${DRIVE_UPLOAD_API}/files/${encodeURIComponent(existingRemoteId)}?uploadType=media&fields=id,md5Checksum,modifiedTime,size`,
          method: "PATCH",
          headers: { "Content-Type": "application/octet-stream" },
          body: data
        },
        3,
        6e4
      );
      if (resp.status < 200 || resp.status >= 300) {
        throw new Error(`\u66F4\u65B0\u6587\u4EF6 "${relPath}" \u5931\u8D25 (${resp.status}): ${resp.text}`);
      }
      return this.parseUploadResult(resp.json);
    }
    let lastErr = null;
    for (let sessionAttempt = 0; sessionAttempt < 2; sessionAttempt++) {
      try {
        let initUrl;
        let initMethod;
        let initBody;
        if (existingRemoteId) {
          initUrl = `${DRIVE_UPLOAD_API}/files/${encodeURIComponent(existingRemoteId)}?uploadType=resumable&fields=id,md5Checksum,modifiedTime,size`;
          initMethod = "PATCH";
          initBody = JSON.stringify({});
        } else {
          const parentId = await this.ensureRemoteFolderPath(parentRel, rootFolderId, folders);
          initUrl = `${DRIVE_UPLOAD_API}/files?uploadType=resumable&fields=id,md5Checksum,modifiedTime,size`;
          initMethod = "POST";
          initBody = JSON.stringify({ name: fileName, parents: [parentId] });
        }
        const initResp = await this.authedRequest({
          url: initUrl,
          method: initMethod,
          headers: {
            "Content-Type": "application/json; charset=UTF-8",
            "X-Upload-Content-Type": "application/octet-stream",
            "X-Upload-Content-Length": String(data.byteLength)
          },
          body: initBody
        });
        if (initResp.status < 200 || initResp.status >= 300) {
          throw new Error(`\u521D\u59CB\u5316\u4E0A\u4F20 "${relPath}" \u5931\u8D25 (${initResp.status}): ${initResp.text}`);
        }
        const uploadUrl = initResp.headers["location"] || initResp.headers["Location"];
        if (!uploadUrl) {
          throw new Error(`\u521D\u59CB\u5316\u4E0A\u4F20 "${relPath}" \u672A\u8FD4\u56DE Location \u5934\u3002`);
        }
        const total = data.byteLength;
        if (total <= CHUNK_SIZE) {
          const putResp = await this.putWithRetry(uploadUrl, data, {
            "Content-Type": "application/octet-stream"
          });
          if (putResp.status < 200 || putResp.status >= 300) {
            throw new Error(`\u4E0A\u4F20 "${relPath}" \u5931\u8D25 (${putResp.status}): ${putResp.text}`);
          }
          return this.parseUploadResult(putResp.json);
        }
        let offset = 0;
        while (offset < total) {
          const end = Math.min(offset + CHUNK_SIZE, total);
          const chunk = data.slice(offset, end);
          const putResp = await this.putWithRetry(uploadUrl, chunk, {
            "Content-Type": "application/octet-stream",
            "Content-Range": `bytes ${offset}-${end - 1}/${total}`
          });
          if (putResp.status === 200 || putResp.status === 201) {
            return this.parseUploadResult(putResp.json);
          }
          if (putResp.status !== 308) {
            throw new Error(`\u5206\u7247\u4E0A\u4F20 "${relPath}" \u5931\u8D25 (${putResp.status}): ${putResp.text}`);
          }
          offset = end;
        }
        throw new Error(`\u5206\u7247\u4E0A\u4F20 "${relPath}" \u672A\u6536\u5230\u5B8C\u6210\u54CD\u5E94\u3002`);
      } catch (e) {
        lastErr = e;
        if (sessionAttempt === 0) {
          await sleep(1500);
          continue;
        }
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(`\u4E0A\u4F20 "${relPath}" \u5931\u8D25\u3002`);
  }
  parseUploadResult(json) {
    return {
      id: String(json?.id || ""),
      md5Checksum: String(json?.md5Checksum || "").toLowerCase(),
      modifiedTime: json?.modifiedTime ? Date.parse(String(json.modifiedTime)) : Date.now(),
      size: Number(json?.size || 0)
    };
  }
  async downloadFile(remoteId) {
    const resp = await this.authedRequest(
      {
        url: `${DRIVE_API}/files/${encodeURIComponent(remoteId)}?alt=media`,
        method: "GET"
      },
      3,
      9e4
    );
    if (resp.status < 200 || resp.status >= 300) {
      throw new Error(`\u4E0B\u8F7D\u4E91\u7AEF\u6587\u4EF6 (${remoteId}) \u5931\u8D25 (${resp.status}): ${resp.text}`);
    }
    return resp.arrayBuffer;
  }
  async trashFile(remoteId) {
    const resp = await this.authedRequest({
      url: `${DRIVE_API}/files/${encodeURIComponent(remoteId)}`,
      method: "PATCH",
      headers: { "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify({ trashed: true })
    });
    if (resp.status < 200 || resp.status >= 300) {
      throw new Error(`\u79FB\u5165 Google Drive \u56DE\u6536\u7AD9\u5931\u8D25 (${resp.status}): ${resp.text}`);
    }
  }
};

// src/settings-tab.ts
var GDriveSyncSettingTab = class extends import_obsidian3.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    this.pendingVerifier = "";
    this.manualCodeInput = "";
    this.importConfigInput = "";
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    const { settings } = this.plugin.pluginData;
    const isAuthed = Boolean(settings.clientId && settings.refreshToken);
    containerEl.createEl("h2", { text: "Google Drive Sync\uFF08\u8DE8\u5E73\u53F0\u514D\u8D39\u540C\u6B65\uFF09" });
    const statusP = containerEl.createEl("p");
    statusP.createSpan({ text: "\u6388\u6743\u72B6\u6001\uFF1A" });
    statusP.createSpan({
      text: isAuthed ? "\u5DF2\u6388\u6743 Google Drive" : "\u5C1A\u672A\u6388\u6743",
      cls: isAuthed ? "gdrive-sync-status-ok" : "gdrive-sync-status-warn"
    });
    if (this.plugin.pluginData.lastSyncAt > 0) {
      statusP.createSpan({
        text: `  |  \u4E0A\u6B21\u540C\u6B65\uFF1A${new Date(this.plugin.pluginData.lastSyncAt).toLocaleString()}`
      });
    }
    const guide = containerEl.createDiv({ cls: "gdrive-sync-guide" });
    guide.createEl("strong", { text: "\u9996\u6B21\u914D\u7F6E\u6B65\u9AA4\uFF08\u4EC5\u9700 5 \u5206\u949F\uFF0C\u5B8C\u5168\u514D\u8D39\u3001\u76F4\u8FDE\u4F60\u7684 Google Drive\uFF09\uFF1A" });
    const ol = guide.createEl("ol");
    ol.createEl("li", {
      text: "\u6253\u5F00 Google Cloud Console \u2192 \u65B0\u5EFA\u9879\u76EE \u2192 \u5728\u300CAPI \u548C\u670D\u52A1 \u2192 \u5E93\u300D\u4E2D\u542F\u7528 Google Drive API\u3002"
    });
    ol.createEl("li", {
      text: "\u5728\u300COAuth \u540C\u610F\u5C4F\u5E55\u300D\u9009 External\uFF08\u5916\u90E8\uFF09\uFF0C\u586B\u5199\u5E94\u7528\u540D\u5E76\u5C06\u4F60\u7684 Gmail \u52A0\u4E3A\u6D4B\u8BD5\u7528\u6237\uFF08\u63A8\u8350\u70B9\u51FB\u300C\u53D1\u5E03\u5E94\u7528\u300D\u907F\u514D\u6BCF 7 \u5929\u8FC7\u671F\uFF09\u3002"
    });
    ol.createEl("li", {
      text: "\u5728\u300C\u51ED\u636E \u2192 \u521B\u5EFA\u51ED\u636E \u2192 OAuth \u5BA2\u6237\u7AEF ID\u300D\u9009\u62E9\u300C\u684C\u9762\u5E94\u7528\uFF08Desktop app\uFF09\u300D\uFF0C\u5C06\u5BA2\u6237\u7AEF ID \u548C\u5BA2\u6237\u7AEF\u5BC6\u94A5\u586B\u5165\u4E0B\u65B9\u3002"
    });
    ol.createEl("li", {
      text: "\u7535\u8111\u7AEF\u70B9\u51FB\u300C\u4E00\u952E\u767B\u5F55 Google \u6388\u6743\u300D\u540E\uFF0C\u70B9\u51FB\u300C\u5BFC\u51FA\u624B\u673A\u914D\u7F6E\u4E32\u300D\u53D1\u7ED9 iPhone\uFF0C\u624B\u673A\u7AEF\u76F4\u63A5\u7C98\u8D34\u5BFC\u5165\u5373\u53EF\u3002"
    });
    containerEl.createEl("h3", { text: "\u591A\u8BBE\u5907\u5FEB\u901F\u914D\u7F6E\uFF08Mac \u21C4 iPhone\uFF09" });
    new import_obsidian3.Setting(containerEl).setName("\u5BFC\u51FA\u914D\u7F6E\u4E32\uFF08\u4F9B iPhone \u5BFC\u5165\uFF09").setDesc("\u5728\u7535\u8111\u7AEF\u5B8C\u6210\u6388\u6743\u540E\u70B9\u6B64\u590D\u5236\uFF0C\u53D1\u7ED9\u624B\u673A\u5E76\u5728\u624B\u673A\u7AEF\u4E0B\u65B9\u7C98\u8D34\u5BFC\u5165\u5373\u53EF\u514D\u91CD\u65B0\u6388\u6743\u3002").addButton(
      (btn) => btn.setButtonText("\u590D\u5236\u914D\u7F6E\u4E32").setCta().onClick(async () => {
        if (!settings.clientId || !settings.refreshToken) {
          new import_obsidian3.Notice("\u8BF7\u5148\u5B8C\u6210 Google \u6388\u6743\u518D\u5BFC\u51FA\u914D\u7F6E\u4E32\u3002");
          return;
        }
        const cfgStr = exportMobileConfig(settings);
        await navigator.clipboard.writeText(cfgStr);
        new import_obsidian3.Notice("\u5DF2\u590D\u5236\u914D\u7F6E\u4E32\u5230\u526A\u8D34\u677F\uFF01\u8BF7\u59A5\u5584\u4FDD\u7BA1\u52FF\u5916\u6CC4\u3002");
      })
    );
    let importInputEl = null;
    const doImportConfig = async (rawStr) => {
      try {
        const imported = parseMobileConfig(rawStr);
        Object.assign(settings, imported);
        this.importConfigInput = "";
        if (importInputEl) importInputEl.value = "";
        await this.plugin.savePluginData();
        new import_obsidian3.Notice("\u914D\u7F6E\u4E32\u5BFC\u5165\u6210\u529F\uFF01\u6B63\u5728\u6D4B\u8BD5\u8FDE\u63A5...");
        const client = new GoogleDriveClient(settings, () => this.plugin.savePluginData());
        const info = await client.testConnection();
        new import_obsidian3.Notice(`\u8FDE\u63A5\u6210\u529F\uFF1A${info.email || info.displayName}`);
        this.display();
      } catch (e) {
        new import_obsidian3.Notice(`\u5BFC\u5165\u5931\u8D25\uFF1A${e instanceof Error ? e.message : String(e)}`, 8e3);
      }
    };
    new import_obsidian3.Setting(containerEl).setName("\u4ECE\u526A\u8D34\u677F\u4E00\u952E\u5BFC\u5165\uFF08iPhone \u6700\u63A8\u8350\uFF09").setDesc("\u5148\u5728\u5FAE\u4FE1/\u5907\u5FD8\u5F55\u91CC\u590D\u5236\u6574\u6BB5 FREYA-GDRIVE-SYNC:... \u914D\u7F6E\u4E32\uFF0C\u518D\u76F4\u63A5\u70B9\u6B64\u6309\u94AE\u3002").addButton(
      (btn) => btn.setButtonText("\u4ECE\u526A\u8D34\u677F\u5BFC\u5165").setCta().onClick(async () => {
        try {
          const clip = await navigator.clipboard.readText();
          if (!clip) {
            new import_obsidian3.Notice("\u526A\u8D34\u677F\u4E3A\u7A7A\uFF0C\u8BF7\u5148\u590D\u5236\u7535\u8111\u7AEF\u5BFC\u51FA\u7684\u914D\u7F6E\u4E32\u3002");
            return;
          }
          await doImportConfig(clip);
        } catch (e) {
          new import_obsidian3.Notice(
            `\u8BFB\u53D6\u526A\u8D34\u677F\u5931\u8D25\uFF08\u8BF7\u5141\u8BB8\u7C98\u8D34\u6743\u9650\uFF0C\u6216\u7C98\u8D34\u5230\u4E0B\u65B9\u8F93\u5165\u6846\uFF09\uFF1A${e instanceof Error ? e.message : String(e)}`,
            8e3
          );
        }
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u624B\u52A8\u7C98\u8D34\u5BFC\u5165\u914D\u7F6E\u4E32\uFF08\u5907\u7528\uFF09").setDesc("\u82E5\u526A\u8D34\u677F\u6743\u9650\u53D7\u9650\uFF0C\u53EF\u7C98\u8D34\u5230\u4E0B\u65B9\u8F93\u5165\u6846\u518D\u70B9\u5BFC\u5165\u3002").addText((text) => {
      importInputEl = text.inputEl;
      text.setPlaceholder("\u7C98\u8D34 FREYA-GDRIVE-SYNC:...").setValue(this.importConfigInput).onChange((v) => {
        this.importConfigInput = v;
      });
    }).addButton(
      (btn) => btn.setButtonText("\u5BFC\u5165").onClick(async () => {
        const val = (importInputEl?.value || this.importConfigInput || "").trim();
        await doImportConfig(val);
      })
    );
    containerEl.createEl("h3", { text: "Google OAuth \u6388\u6743\u8BBE\u7F6E" });
    new import_obsidian3.Setting(containerEl).setName("Client ID\uFF08\u5BA2\u6237\u7AEF ID\uFF09").setDesc("Google Cloud Console \u4E2D\u300C\u684C\u9762\u5E94\u7528\u300DOAuth \u51ED\u636E\u7684\u5BA2\u6237\u7AEF ID").addText(
      (text) => text.setPlaceholder("xxxx.apps.googleusercontent.com").setValue(settings.clientId).onChange(async (v) => {
        settings.clientId = v.trim();
        await this.plugin.savePluginData();
      })
    );
    new import_obsidian3.Setting(containerEl).setName("Client Secret\uFF08\u5BA2\u6237\u7AEF\u5BC6\u94A5\uFF09").setDesc("Google Cloud Console \u4E2D\u5BF9\u5E94\u7684\u5BA2\u6237\u7AEF\u5BC6\u94A5").addText((text) => {
      text.inputEl.type = "password";
      text.setPlaceholder("GOCSPX-...").setValue(settings.clientSecret).onChange(async (v) => {
        settings.clientSecret = v.trim();
        await this.plugin.savePluginData();
      });
    });
    if (import_obsidian3.Platform.isDesktopApp) {
      new import_obsidian3.Setting(containerEl).setName("\u684C\u9762\u7AEF\u4E00\u952E\u6388\u6743").setDesc("\u81EA\u52A8\u6253\u5F00\u6D4F\u89C8\u5668\u767B\u5F55 Google \u8D26\u53F7\u5E76\u63A5\u6536\u6388\u6743\u7ED3\u679C\u3002").addButton(
        (btn) => btn.setButtonText(isAuthed ? "\u91CD\u65B0\u6388\u6743" : "\u4E00\u952E\u767B\u5F55 Google \u6388\u6743").setCta().onClick(async () => {
          if (!settings.clientId || !settings.clientSecret) {
            new import_obsidian3.Notice("\u8BF7\u5148\u586B\u5199 Client ID \u548C Client Secret\u3002");
            return;
          }
          try {
            const { verifier, challenge } = await generatePkcePair();
            this.pendingVerifier = verifier;
            const url = buildAuthUrl(settings.clientId, challenge);
            const codePromise = waitForDesktopOAuthCallback();
            window.open(url);
            new import_obsidian3.Notice("\u5DF2\u5728\u6D4F\u89C8\u5668\u6253\u5F00 Google \u6388\u6743\u9875\uFF0C\u8BF7\u5B8C\u6210\u767B\u5F55\u786E\u8BA4...", 6e3);
            const code = await codePromise;
            const tokens = await exchangeCodeForTokens(settings, code, verifier);
            settings.accessToken = tokens.accessToken;
            settings.refreshToken = tokens.refreshToken;
            settings.accessTokenExpiry = tokens.expiry;
            await this.plugin.savePluginData();
            new import_obsidian3.Notice("Google Drive \u6388\u6743\u6210\u529F\uFF01");
            this.display();
          } catch (e) {
            new import_obsidian3.Notice(`\u6388\u6743\u5931\u8D25\uFF1A${e instanceof Error ? e.message : String(e)}`, 8e3);
          }
        })
      );
    }
    new import_obsidian3.Setting(containerEl).setName("\u624B\u52A8\u6388\u6743\uFF08\u5907\u7528\uFF09").setDesc("\u5982\u679C\u6D4F\u89C8\u5668\u6CA1\u6709\u81EA\u52A8\u8DF3\u56DE Obsidian\uFF0C\u53EF\u70B9\u51FB\u300C\u6253\u5F00\u6388\u6743\u9875\u300D\uFF0C\u518D\u628A\u8DF3\u8F6C\u540E\u5730\u5740\u680F\u5B8C\u6574\u7F51\u5740\u7C98\u8D34\u5230\u6B64\u5904\u3002").addButton(
      (btn) => btn.setButtonText("\u6253\u5F00\u6388\u6743\u9875").onClick(async () => {
        if (!settings.clientId) {
          new import_obsidian3.Notice("\u8BF7\u5148\u586B\u5199 Client ID\u3002");
          return;
        }
        const { verifier, challenge } = await generatePkcePair();
        this.pendingVerifier = verifier;
        window.open(buildAuthUrl(settings.clientId, challenge));
        new import_obsidian3.Notice("\u8BF7\u5B8C\u6210\u767B\u5F55\u540E\u590D\u5236\u8DF3\u8F6C\u540E\u7684\u5B8C\u6574\u7F51\u5740\u5E76\u7C98\u8D34\u5230\u53F3\u4FA7\u8F93\u5165\u6846\u3002", 6e3);
      })
    ).addText(
      (text) => text.setPlaceholder("\u7C98\u8D34 http://127.0.0.1:53682/callback?code=...").setValue(this.manualCodeInput).onChange((v) => {
        this.manualCodeInput = v;
      })
    ).addButton(
      (btn) => btn.setButtonText("\u786E\u8BA4").onClick(async () => {
        try {
          if (!this.pendingVerifier) {
            throw new Error("\u8BF7\u5148\u70B9\u51FB\u300C\u6253\u5F00\u6388\u6743\u9875\u300D\u751F\u6210\u6388\u6743\u4F1A\u8BDD\u3002");
          }
          const tokens = await exchangeCodeForTokens(
            settings,
            this.manualCodeInput,
            this.pendingVerifier
          );
          settings.accessToken = tokens.accessToken;
          settings.refreshToken = tokens.refreshToken;
          settings.accessTokenExpiry = tokens.expiry;
          this.manualCodeInput = "";
          await this.plugin.savePluginData();
          new import_obsidian3.Notice("Google Drive \u624B\u52A8\u6388\u6743\u6210\u529F\uFF01");
          this.display();
        } catch (e) {
          new import_obsidian3.Notice(`\u6388\u6743\u5931\u8D25\uFF1A${e instanceof Error ? e.message : String(e)}`, 8e3);
        }
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u6D4B\u8BD5 Google Drive \u8FDE\u63A5").setDesc("\u68C0\u67E5\u5F53\u524D\u6388\u6743\u662F\u5426\u6709\u6548\u3002").addButton(
      (btn) => btn.setButtonText("\u6D4B\u8BD5\u8FDE\u63A5").onClick(async () => {
        try {
          const client = new GoogleDriveClient(settings, () => this.plugin.savePluginData());
          const info = await client.testConnection();
          new import_obsidian3.Notice(`\u8FDE\u63A5\u6B63\u5E38\uFF01\u5F53\u524D\u8D26\u53F7\uFF1A${info.email || info.displayName}`);
        } catch (e) {
          new import_obsidian3.Notice(`\u8FDE\u63A5\u5931\u8D25\uFF1A${e instanceof Error ? e.message : String(e)}`, 8e3);
        }
      })
    );
    containerEl.createEl("h3", { text: "\u540C\u6B65\u9009\u9879" });
    new import_obsidian3.Setting(containerEl).setName("Google Drive \u4E91\u7AEF\u76EE\u5F55\u540D").setDesc("\u7559\u7A7A\u5219\u9ED8\u8BA4\u4F7F\u7528\u5F53\u524D\u4ED3\u5E93\u540D\u79F0\uFF08Mac \u548C iPhone \u8BF7\u4FDD\u6301\u4E00\u81F4\uFF09\u3002").addText(
      (text) => text.setPlaceholder(this.app.vault.getName()).setValue(settings.remoteFolderName).onChange(async (v) => {
        const next = v.trim();
        if (next !== settings.remoteFolderName) {
          settings.remoteFolderName = next;
          settings.remoteFolderId = "";
          await this.plugin.savePluginData();
        }
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u542F\u52A8\u65F6\u81EA\u52A8\u540C\u6B65").setDesc("\u6253\u5F00 Obsidian 5 \u79D2\u540E\u81EA\u52A8\u6267\u884C\u4E00\u6B21\u540C\u6B65\u3002").addToggle(
      (toggle) => toggle.setValue(settings.autoSyncOnStartup).onChange(async (v) => {
        settings.autoSyncOnStartup = v;
        await this.plugin.savePluginData();
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u5B9A\u65F6\u81EA\u52A8\u540C\u6B65\u95F4\u9694\uFF08\u5206\u949F\uFF09").setDesc("\u586B 0 \u8868\u793A\u4EC5\u624B\u52A8\u540C\u6B65\uFF1B\u63A8\u8350 5 \u6216 10 \u5206\u949F\u3002").addText(
      (text) => text.setValue(String(settings.autoSyncIntervalMinutes)).onChange(async (v) => {
        const num = Math.max(0, Math.floor(Number(v) || 0));
        settings.autoSyncIntervalMinutes = num;
        await this.plugin.savePluginData();
        this.plugin.restartAutoSyncTimer();
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u540C\u6B65 .obsidian \u914D\u7F6E\u76EE\u5F55").setDesc("\u9ED8\u8BA4\u5173\u95ED\u3002\u4EC5\u540C\u6B65\u7B14\u8BB0\u548C\u9644\u4EF6\u66F4\u5B89\u5168\uFF0C\u907F\u514D\u7535\u8111\u63D2\u4EF6\u62D6\u6162\u6216\u5F71\u54CD iPhone\u3002").addToggle(
      (toggle) => toggle.setValue(settings.syncConfigDir).onChange(async (v) => {
        settings.syncConfigDir = v;
        await this.plugin.savePluginData();
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u6392\u9664\u6587\u4EF6/\u76EE\u5F55\uFF08\u6BCF\u884C\u4E00\u4E2A\uFF09").setDesc("\u4EE5 / \u7ED3\u5C3E\u8868\u793A\u6392\u9664\u6574\u4E2A\u76EE\u5F55\uFF0C\u4F8B\u5982 node_modules/ \u6216 .venv/\u3002").addTextArea((area) => {
      area.inputEl.rows = 5;
      area.setValue(settings.excludePatterns.join("\n")).onChange(async (v) => {
        settings.excludePatterns = v.split("\n").map((s) => s.trim()).filter(Boolean);
        await this.plugin.savePluginData();
      });
    });
    new import_obsidian3.Setting(containerEl).setName("\u624B\u52A8\u64CD\u4F5C").setDesc(
      this.plugin.isSyncing ? `\u6B63\u5728\u540C\u6B65\uFF1A${this.plugin.lastProgressText}` : "\u7ACB\u5373\u89E6\u53D1\u540C\u6B65\uFF08\u5C0F\u6587\u4EF6/\u7B14\u8BB0\u4F18\u5148\uFF0C\u6BCF 20 \u4E2A\u6587\u4EF6\u81EA\u52A8\u4FDD\u5B58\u65AD\u70B9\uFF09\u3002"
    ).addButton(
      (btn) => btn.setButtonText(this.plugin.isSyncing ? "\u505C\u6B62\u540C\u6B65" : "\u7ACB\u5373\u540C\u6B65").setCta().onClick(async () => {
        if (this.plugin.isSyncing) {
          this.plugin.cancelSync();
          this.display();
          return;
        }
        await this.plugin.triggerSync(false);
        this.display();
      })
    ).addButton(
      (btn) => btn.setButtonText("\u91CD\u7F6E\u540C\u6B65\u5FEB\u7167").onClick(async () => {
        this.plugin.pluginData.lastSyncState = {};
        await this.plugin.savePluginData();
        new import_obsidian3.Notice("\u5DF2\u91CD\u7F6E\u540C\u6B65\u5FEB\u7167\uFF0C\u4E0B\u6B21\u540C\u6B65\u5C06\u5168\u91CF\u6BD4\u5BF9 MD5\u3002");
        this.display();
      })
    );
    if (this.plugin.pluginData.lastSyncLog.length > 0) {
      containerEl.createEl("h3", { text: "\u6700\u8FD1\u540C\u6B65\u65E5\u5FD7" });
      const box = containerEl.createDiv({ cls: "gdrive-sync-log-box" });
      box.setText(this.plugin.pluginData.lastSyncLog.join("\n"));
    }
  }
};

// src/sync-engine.ts
var import_obsidian4 = require("obsidian");

// src/md5.ts
var S = [
  7,
  12,
  17,
  22,
  7,
  12,
  17,
  22,
  7,
  12,
  17,
  22,
  7,
  12,
  17,
  22,
  5,
  9,
  14,
  20,
  5,
  9,
  14,
  20,
  5,
  9,
  14,
  20,
  5,
  9,
  14,
  20,
  4,
  11,
  16,
  23,
  4,
  11,
  16,
  23,
  4,
  11,
  16,
  23,
  4,
  11,
  16,
  23,
  6,
  10,
  15,
  21,
  6,
  10,
  15,
  21,
  6,
  10,
  15,
  21,
  6,
  10,
  15,
  21
];
var K = new Uint32Array(64);
for (let i = 0; i < 64; i++) {
  K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
}
function leftRotate(x, c) {
  return (x << c | x >>> 32 - c) >>> 0;
}
function toHexLE(n) {
  let s = "";
  for (let i = 0; i < 4; i++) {
    s += (n >>> i * 8 & 255).toString(16).padStart(2, "0");
  }
  return s;
}
function md5Buffer(input) {
  const src = input instanceof Uint8Array ? input : new Uint8Array(input);
  const origLen = src.length;
  const bitLen = origLen * 8;
  const padLen = (56 - (origLen + 1) % 64 + 64) % 64;
  const totalLen = origLen + 1 + padLen + 8;
  const buf = new Uint8Array(totalLen);
  buf.set(src);
  buf[origLen] = 128;
  const view = new DataView(buf.buffer);
  view.setUint32(totalLen - 8, bitLen >>> 0, true);
  view.setUint32(totalLen - 4, Math.floor(bitLen / 4294967296) >>> 0, true);
  let a0 = 1732584193;
  let b0 = 4023233417;
  let c0 = 2562383102;
  let d0 = 271733878;
  const M = new Uint32Array(16);
  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let j = 0; j < 16; j++) {
      M[j] = view.getUint32(offset + j * 4, true);
    }
    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;
    for (let i = 0; i < 64; i++) {
      let F;
      let g;
      if (i < 16) {
        F = B & C | ~B & D;
        g = i;
      } else if (i < 32) {
        F = D & B | ~D & C;
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = 7 * i % 16;
      }
      F = F + A + K[i] + M[g] >>> 0;
      A = D;
      D = C;
      C = B;
      B = B + leftRotate(F, S[i]) >>> 0;
    }
    a0 = a0 + A >>> 0;
    b0 = b0 + B >>> 0;
    c0 = c0 + C >>> 0;
    d0 = d0 + D >>> 0;
  }
  return toHexLE(a0) + toHexLE(b0) + toHexLE(c0) + toHexLE(d0);
}

// src/sync-engine.ts
var PLUGIN_ID = "freya-gdrive-sync";
function shouldExcludePath(relPath, configDir, settings) {
  const norm = (0, import_obsidian4.normalizePath)(relPath);
  const parts = norm.split("/");
  const baseName = parts[parts.length - 1];
  if (baseName === ".DS_Store" || baseName === "Thumbs.db" || baseName === "desktop.ini") {
    return true;
  }
  if (norm === `${configDir}/plugins/${PLUGIN_ID}/data.json`) {
    return true;
  }
  if (norm === configDir || norm.startsWith(`${configDir}/`)) {
    if (!settings.syncConfigDir) return true;
    if (norm === `${configDir}/workspace.json` || norm === `${configDir}/workspace-mobile.json`) {
      return true;
    }
  }
  for (const rawPattern of settings.excludePatterns) {
    const p = rawPattern.trim();
    if (!p) continue;
    if (p.endsWith("/")) {
      const dirPrefix = p.slice(0, -1);
      if (norm === dirPrefix || norm.startsWith(p) || parts.includes(dirPrefix)) {
        return true;
      }
    } else if (baseName === p || norm === p) {
      return true;
    }
  }
  return false;
}
function formatConflictStamp(d = /* @__PURE__ */ new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
function buildConflictPath(relPath) {
  const stamp = formatConflictStamp();
  const slash = relPath.lastIndexOf("/");
  const dir = slash >= 0 ? relPath.slice(0, slash + 1) : "";
  const file = slash >= 0 ? relPath.slice(slash + 1) : relPath;
  const dot = file.lastIndexOf(".");
  if (dot > 0) {
    return `${dir}${file.slice(0, dot)}.conflict-${stamp}${file.slice(dot)}`;
  }
  return `${dir}${file}.conflict-${stamp}`;
}
async function listLocalFiles(app, settings) {
  const adapter = app.vault.adapter;
  const configDir = app.vault.configDir;
  const result = /* @__PURE__ */ new Map();
  const queue = [""];
  while (queue.length > 0) {
    const current = queue.shift();
    let listed;
    try {
      listed = await adapter.list(current);
    } catch {
      continue;
    }
    for (const folder of listed.folders) {
      const norm = (0, import_obsidian4.normalizePath)(folder);
      if (!shouldExcludePath(norm, configDir, settings)) {
        queue.push(norm);
      }
    }
    for (const file of listed.files) {
      const norm = (0, import_obsidian4.normalizePath)(file);
      if (shouldExcludePath(norm, configDir, settings)) continue;
      const st = await adapter.stat(norm);
      if (st && st.type === "file") {
        result.set(norm, { path: norm, mtime: st.mtime, size: st.size });
      }
    }
  }
  return result;
}
async function ensureLocalParent(app, relPath) {
  const slash = relPath.lastIndexOf("/");
  if (slash < 0) return;
  const parent = relPath.slice(0, slash);
  const parts = parent.split("/");
  let curr = "";
  for (const p of parts) {
    curr = curr ? `${curr}/${p}` : p;
    if (!await app.vault.adapter.exists(curr)) {
      await app.vault.adapter.mkdir(curr);
    }
  }
}
async function runPool(items, concurrency, worker) {
  let idx = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const current = items[idx++];
      await worker(current);
    }
  });
  await Promise.all(runners);
}
async function runTwoWaySync(app, pluginData, saveDataFn, onProgress, shouldCancel) {
  const settings = pluginData.settings;
  const configDir = app.vault.configDir;
  const client = new GoogleDriveClient(settings, saveDataFn);
  const logs = [];
  const log = (msg) => {
    const line = `[${(/* @__PURE__ */ new Date()).toLocaleTimeString()}] ${msg}`;
    logs.push(line);
    onProgress?.(msg);
  };
  const stats = {
    uploaded: 0,
    downloaded: 0,
    deletedLocal: 0,
    trashedRemote: 0,
    conflicts: 0,
    unchanged: 0,
    errors: []
  };
  const folderName = settings.remoteFolderName.trim() || app.vault.getName();
  log(`\u8FDE\u63A5 Google Drive \u76EE\u5F55\u300C${folderName}\u300D...`);
  const rootFolderId = await client.ensureRootFolder(folderName);
  log("\u6B63\u5728\u626B\u63CF\u672C\u5730\u4E0E\u4E91\u7AEF\u6587\u4EF6...");
  const [localFiles, remoteTree] = await Promise.all([
    listLocalFiles(app, settings),
    client.listAllRecursive(rootFolderId)
  ]);
  const remoteFiles = /* @__PURE__ */ new Map();
  for (const [p, meta] of remoteTree.files) {
    if (!shouldExcludePath(p, configDir, settings)) {
      remoteFiles.set(p, meta);
    }
  }
  log(`\u626B\u63CF\u5B8C\u6210\uFF1A\u672C\u5730 ${localFiles.size} \u4E2A\u6587\u4EF6\uFF0C\u4E91\u7AEF ${remoteFiles.size} \u4E2A\u6587\u4EF6`);
  const prevState = pluginData.lastSyncState || {};
  const nextState = { ...prevState };
  const allPaths = /* @__PURE__ */ new Set([
    ...localFiles.keys(),
    ...remoteFiles.keys(),
    ...Object.keys(prevState)
  ]);
  const pathList = Array.from(allPaths).sort((a, b) => {
    const sa = localFiles.get(a)?.size ?? remoteFiles.get(a)?.size ?? 0;
    const sb = localFiles.get(b)?.size ?? remoteFiles.get(b)?.size ?? 0;
    return sa - sb || a.localeCompare(b);
  });
  const concurrency = Math.max(1, Math.min(4, settings.concurrency || 3));
  let processed = 0;
  let dirtySinceSave = 0;
  const uploadLocalToRemote = async (relPath, local, existingRemoteId, cachedBuf, cachedMd5) => {
    const buf = cachedBuf ?? await app.vault.adapter.readBinary(relPath);
    const localMd5 = cachedMd5 ?? md5Buffer(buf);
    const res = await client.uploadFile(
      relPath,
      buf,
      existingRemoteId,
      rootFolderId,
      remoteTree.folders
    );
    const latestStat = await app.vault.adapter.stat(relPath);
    nextState[relPath] = {
      localMtime: latestStat?.mtime ?? local.mtime,
      md5: res.md5Checksum || localMd5,
      remoteId: res.id,
      remoteModifiedTime: res.modifiedTime,
      size: res.size || buf.byteLength
    };
    stats.uploaded++;
    log(`\u2191 \u4E0A\u4F20: ${relPath}`);
  };
  const downloadRemoteToLocal = async (relPath, remote) => {
    const buf = await client.downloadFile(remote.id);
    await ensureLocalParent(app, relPath);
    await app.vault.adapter.writeBinary(relPath, buf);
    const st = await app.vault.adapter.stat(relPath);
    const dlMd5 = remote.md5Checksum || md5Buffer(buf);
    nextState[relPath] = {
      localMtime: st?.mtime ?? Date.now(),
      md5: dlMd5,
      remoteId: remote.id,
      remoteModifiedTime: remote.modifiedTime,
      size: buf.byteLength
    };
    stats.downloaded++;
    log(`\u2193 \u4E0B\u8F7D: ${relPath}`);
  };
  await runPool(pathList, concurrency, async (relPath) => {
    if (shouldCancel?.()) return;
    try {
      const local = localFiles.get(relPath);
      const remote = remoteFiles.get(relPath);
      const prev = prevState[relPath];
      if (!local && !remote) {
        delete nextState[relPath];
        return;
      }
      if (local && !remote) {
        if (prev) {
          const buf = await app.vault.adapter.readBinary(relPath);
          const localMd5 = md5Buffer(buf);
          if (localMd5 === prev.md5) {
            await app.vault.adapter.remove(relPath);
            delete nextState[relPath];
            stats.deletedLocal++;
            log(`\xD7 \u5220\u9664\u672C\u5730(\u4E91\u7AEF\u5DF2\u5220): ${relPath}`);
          } else {
            await uploadLocalToRemote(relPath, local, null, buf, localMd5);
          }
        } else {
          await uploadLocalToRemote(relPath, local, null);
        }
      } else if (!local && remote) {
        if (prev && prev.remoteId === remote.id && (!remote.md5Checksum || remote.md5Checksum === prev.md5)) {
          await client.trashFile(remote.id);
          delete nextState[relPath];
          stats.trashedRemote++;
          log(`\xD7 \u79FB\u5165\u4E91\u7AEF\u56DE\u6536\u7AD9(\u672C\u5730\u5DF2\u5220): ${relPath}`);
        } else {
          await downloadRemoteToLocal(relPath, remote);
        }
      } else if (local && remote) {
        if (prev && local.mtime === prev.localMtime && remote.md5Checksum && remote.md5Checksum === prev.md5) {
          nextState[relPath] = {
            ...prev,
            remoteId: remote.id,
            remoteModifiedTime: remote.modifiedTime
          };
          stats.unchanged++;
          return;
        }
        const buf = await app.vault.adapter.readBinary(relPath);
        const localMd5 = md5Buffer(buf);
        const remoteMd5 = remote.md5Checksum;
        if (remoteMd5 && localMd5 === remoteMd5) {
          nextState[relPath] = {
            localMtime: local.mtime,
            md5: localMd5,
            remoteId: remote.id,
            remoteModifiedTime: remote.modifiedTime,
            size: local.size
          };
          stats.unchanged++;
          return;
        }
        const localChanged = !prev || localMd5 !== prev.md5;
        const remoteChanged = !prev || !remoteMd5 || remoteMd5 !== prev.md5;
        if (localChanged && !remoteChanged) {
          await uploadLocalToRemote(relPath, local, remote.id, buf, localMd5);
        } else if (!localChanged && remoteChanged) {
          await downloadRemoteToLocal(relPath, remote);
        } else {
          const conflictPath = buildConflictPath(relPath);
          await ensureLocalParent(app, conflictPath);
          if (local.mtime >= remote.modifiedTime) {
            const remoteBuf = await client.downloadFile(remote.id);
            await app.vault.adapter.writeBinary(conflictPath, remoteBuf);
            const cStat = await app.vault.adapter.stat(conflictPath);
            await uploadLocalToRemote(relPath, local, remote.id, buf, localMd5);
            if (cStat) {
              await uploadLocalToRemote(
                conflictPath,
                { path: conflictPath, mtime: cStat.mtime, size: remoteBuf.byteLength },
                null,
                remoteBuf
              );
            }
          } else {
            await app.vault.adapter.writeBinary(conflictPath, buf);
            const cStat = await app.vault.adapter.stat(conflictPath);
            await downloadRemoteToLocal(relPath, remote);
            if (cStat) {
              await uploadLocalToRemote(
                conflictPath,
                { path: conflictPath, mtime: cStat.mtime, size: buf.byteLength },
                null,
                buf,
                localMd5
              );
            }
          }
          stats.conflicts++;
          log(`! \u51B2\u7A81\u5DF2\u4FDD\u7559\u526F\u672C: ${conflictPath}`);
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      stats.errors.push(`${relPath}: ${msg}`);
      log(`\u2717 \u5931\u8D25 ${relPath}: ${msg}`);
    } finally {
      processed++;
      dirtySinceSave++;
      onProgress?.(`(${processed}/${pathList.length}) ${relPath.split("/").pop() || relPath}`);
      if (dirtySinceSave >= 20) {
        dirtySinceSave = 0;
        pluginData.lastSyncState = nextState;
        pluginData.lastSyncLog = logs.slice(-80);
        await saveDataFn();
      }
    }
  });
  pluginData.lastSyncState = nextState;
  pluginData.lastSyncAt = Date.now();
  pluginData.lastSyncLog = logs.slice(-80);
  await saveDataFn();
  return stats;
}

// src/types.ts
var DEFAULT_SETTINGS = {
  clientId: "",
  clientSecret: "",
  refreshToken: "",
  accessToken: "",
  accessTokenExpiry: 0,
  remoteFolderName: "",
  remoteFolderId: "",
  syncConfigDir: false,
  autoSyncOnStartup: true,
  autoSyncIntervalMinutes: 5,
  excludePatterns: [
    ".DS_Store",
    "Thumbs.db",
    ".git/",
    "node_modules/",
    ".trash/",
    ".weread-cache/",
    ".venv/",
    "venv/"
  ],
  concurrency: 4
};
var DEFAULT_PLUGIN_DATA = {
  settings: { ...DEFAULT_SETTINGS },
  lastSyncState: {},
  lastSyncAt: 0,
  lastSyncLog: []
};

// src/main.ts
var FreyaGDriveSyncPlugin = class extends import_obsidian5.Plugin {
  constructor() {
    super(...arguments);
    this.pluginData = { ...DEFAULT_PLUGIN_DATA, settings: { ...DEFAULT_SETTINGS } };
    this.isSyncing = false;
    this.lastProgressText = "";
    this.cancelRequested = false;
    this.statusBarEl = null;
    this.ribbonIconEl = null;
    this.autoSyncTimerId = null;
  }
  async onload() {
    await this.loadPluginData();
    this.ribbonIconEl = this.addRibbonIcon(
      "refresh-cw",
      "\u540C\u6B65\u5230 Google Drive",
      async () => {
        await this.triggerSync(false);
      }
    );
    if (import_obsidian5.Platform.isDesktopApp) {
      this.statusBarEl = this.addStatusBarItem();
      this.updateStatusBar("GDrive \u5C31\u7EEA");
    }
    this.addCommand({
      id: "sync-now",
      name: "\u7ACB\u5373\u540C\u6B65 Google Drive",
      callback: async () => {
        await this.triggerSync(false);
      }
    });
    this.addSettingTab(new GDriveSyncSettingTab(this.app, this));
    this.restartAutoSyncTimer();
    if (this.pluginData.settings.autoSyncOnStartup && this.pluginData.settings.clientId && this.pluginData.settings.refreshToken) {
      window.setTimeout(() => {
        void this.triggerSync(true);
      }, 5e3);
    }
  }
  onunload() {
    this.clearAutoSyncTimer();
  }
  async loadPluginData() {
    const raw = await this.loadData();
    this.pluginData = {
      settings: {
        ...DEFAULT_SETTINGS,
        ...raw?.settings || {},
        excludePatterns: raw?.settings?.excludePatterns ?? [...DEFAULT_SETTINGS.excludePatterns]
      },
      lastSyncState: raw?.lastSyncState || {},
      lastSyncAt: raw?.lastSyncAt || 0,
      lastSyncLog: raw?.lastSyncLog || []
    };
  }
  async savePluginData() {
    await this.saveData(this.pluginData);
  }
  clearAutoSyncTimer() {
    if (this.autoSyncTimerId !== null) {
      window.clearInterval(this.autoSyncTimerId);
      this.autoSyncTimerId = null;
    }
  }
  restartAutoSyncTimer() {
    this.clearAutoSyncTimer();
    const mins = this.pluginData.settings.autoSyncIntervalMinutes;
    if (mins > 0) {
      this.autoSyncTimerId = window.setInterval(() => {
        if (this.pluginData.settings.clientId && this.pluginData.settings.refreshToken) {
          void this.triggerSync(true);
        }
      }, mins * 60 * 1e3);
      this.registerInterval(this.autoSyncTimerId);
    }
  }
  updateStatusBar(text) {
    if (this.statusBarEl) {
      this.statusBarEl.setText(text);
    }
  }
  cancelSync() {
    if (this.isSyncing) {
      this.cancelRequested = true;
      new import_obsidian5.Notice("\u6B63\u5728\u505C\u6B62\u540C\u6B65\uFF08\u5DF2\u5B8C\u6210\u7684\u6587\u4EF6\u5DF2\u4FDD\u5B58\u65AD\u70B9\uFF09...");
    }
  }
  async triggerSync(silent) {
    if (this.isSyncing) {
      if (!silent) new import_obsidian5.Notice(`Google Drive \u6B63\u5728\u540C\u6B65\uFF1A${this.lastProgressText || "\u8BF7\u7A0D\u5019..."}`);
      return;
    }
    if (!this.pluginData.settings.clientId || !this.pluginData.settings.refreshToken) {
      if (!silent) new import_obsidian5.Notice("\u8BF7\u5148\u5728\u300CGoogle Drive Sync\u300D\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u5B8C\u6210\u6388\u6743\u6216\u5BFC\u5165\u914D\u7F6E\u4E32\u3002");
      return;
    }
    this.isSyncing = true;
    this.cancelRequested = false;
    this.lastProgressText = "\u8FDE\u63A5\u4E2D...";
    this.ribbonIconEl?.addClass("gdrive-sync-spinning");
    this.updateStatusBar("GDrive \u540C\u6B65\u4E2D...");
    if (!silent) new import_obsidian5.Notice("\u5F00\u59CB\u540C\u6B65 Google Drive...");
    try {
      const stats = await runTwoWaySync(
        this.app,
        this.pluginData,
        () => this.savePluginData(),
        (msg) => {
          this.lastProgressText = msg;
          this.updateStatusBar(`GDrive: ${msg.slice(0, 32)}`);
        },
        () => this.cancelRequested
      );
      const prefix = this.cancelRequested ? "\u5DF2\u505C\u6B62\uFF08\u5DF2\u4FDD\u5B58\u65AD\u70B9\uFF09\uFF1A" : "\u540C\u6B65\u5B8C\u6210\uFF1A";
      const summary = `${prefix}\u2191${stats.uploaded} \u2193${stats.downloaded}` + (stats.deletedLocal + stats.trashedRemote > 0 ? ` \xD7${stats.deletedLocal + stats.trashedRemote}` : "") + (stats.conflicts > 0 ? ` \u51B2\u7A81${stats.conflicts}` : "") + (stats.errors.length > 0 ? ` \u5931\u8D25${stats.errors.length}` : "");
      this.lastProgressText = summary;
      this.updateStatusBar(`GDrive ${(/* @__PURE__ */ new Date()).toLocaleTimeString().slice(0, 5)}`);
      const hasChanges = stats.uploaded + stats.downloaded + stats.deletedLocal + stats.trashedRemote + stats.conflicts + stats.errors.length > 0;
      if (!silent || hasChanges) {
        new import_obsidian5.Notice(summary, stats.errors.length > 0 ? 8e3 : 4e3);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.lastProgressText = `\u5931\u8D25: ${msg}`;
      this.updateStatusBar("GDrive \u540C\u6B65\u5931\u8D25");
      new import_obsidian5.Notice(`Google Drive \u540C\u6B65\u5931\u8D25\uFF1A${msg}`, 8e3);
    } finally {
      this.isSyncing = false;
      this.cancelRequested = false;
      this.ribbonIconEl?.removeClass("gdrive-sync-spinning");
    }
  }
};
