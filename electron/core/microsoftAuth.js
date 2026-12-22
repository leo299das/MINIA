const { BrowserWindow, shell } = require('electron');
const https = require('https');

// Official public Minecraft Launcher desktop OAuth client ID (Live / Xbox Live)
const MSA_CLIENT_ID = '00000000402b5328';
const MSA_REDIRECT_URI = 'https://login.live.com/oauth20_desktop.srf';
const MSA_SCOPE = 'service::user.auth.xboxlive.com::MBI_SSL';
const DESKTOP_CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';

function formatUuid(rawHex) {
  const clean = String(rawHex || '').replace(/-/g, '').trim();
  if (clean.length !== 32) return clean;
  return `${clean.slice(0, 8)}-${clean.slice(8, 12)}-${clean.slice(12, 16)}-${clean.slice(16, 20)}-${clean.slice(20, 32)}`;
}

function requestJson(urlStr, { method = 'GET', headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlStr);
    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: parsed.pathname + parsed.search,
        method,
        headers: {
          Accept: 'application/json',
          'User-Agent': DESKTOP_CHROME_UA,
          ...headers
        }
      },
      (res) => {
        const chunks = [];
        res.on('data', (d) => chunks.push(d));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let data = null;
          try {
            data = text ? JSON.parse(text) : {};
          } catch {
            data = { raw: text };
          }
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(data);
          } else {
            const err = new Error(
              data?.error_description ||
                data?.errorMessage ||
                data?.Message ||
                data?.error ||
                `HTTP ${res.statusCode} from ${parsed.hostname}`
            );
            err.statusCode = res.statusCode;
            err.payload = data;
            reject(err);
          }
        });
      }
    );
    req.on('error', reject);
    req.setTimeout(20000, () => {
      req.destroy(new Error(`Request to ${parsed.hostname} timed out.`));
    });
    if (body) req.write(body);
    req.end();
  });
}

function openMicrosoftOAuthPopup(parentWindow) {
  return new Promise((resolve, reject) => {
    const authUrl =
      'https://login.live.com/oauth20_authorize.srf?' +
      new URLSearchParams({
        client_id: MSA_CLIENT_ID,
        response_type: 'code',
        redirect_uri: MSA_REDIRECT_URI,
        scope: MSA_SCOPE,
        prompt: 'select_account'
      }).toString();

    const win = new BrowserWindow({
      width: 540,
      height: 700,
      parent: parentWindow && !parentWindow.isDestroyed() ? parentWindow : undefined,
      modal: Boolean(parentWindow && !parentWindow.isDestroyed()),
      title: 'Sign in with Microsoft — MINIA Launcher',
      autoHideMenuBar: true,
      backgroundColor: '#0b1018',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        partition: `msa-login-${Date.now()}`
      }
    });

    win.webContents.setUserAgent(DESKTOP_CHROME_UA);

    // Keep auth popups inside the same login window instead of spawning dead popups
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (url && /^https?:\/\//i.test(url)) {
        win.loadURL(url).catch(() => {});
      }
      return { action: 'deny' };
    });

    let settled = false;

    const finishSuccess = (code) => {
      if (settled) return;
      settled = true;
      if (!win.isDestroyed()) win.close();
      resolve(code);
    };

    const finishError = (err) => {
      if (settled) return;
      settled = true;
      if (!win.isDestroyed()) win.close();
      reject(err);
    };

    const inspectUrl = (targetUrl) => {
      if (!targetUrl || !targetUrl.startsWith(MSA_REDIRECT_URI)) return false;
      const u = new URL(targetUrl);
      const hashParams = new URLSearchParams(String(u.hash || '').replace(/^#/, ''));
      const code = u.searchParams.get('code') || hashParams.get('code');
      const error = u.searchParams.get('error') || hashParams.get('error');
      const desc = u.searchParams.get('error_description') || hashParams.get('error_description');
      if (error) {
        finishError(new Error(desc || `Microsoft login failed (${error}).`));
        return true;
      }
      if (code) {
        finishSuccess(code);
        return true;
      }
      return false;
    };

    win.webContents.on('will-redirect', (event, url) => {
      if (inspectUrl(url)) event.preventDefault();
    });
    win.webContents.on('will-navigate', (event, url) => {
      if (inspectUrl(url)) event.preventDefault();
    });
    win.webContents.on('did-navigate', (_, url) => {
      inspectUrl(url);
    });
    win.webContents.on('did-navigate-in-page', (_, url) => {
      inspectUrl(url);
    });

    win.on('closed', () => {
      if (!settled) {
        settled = true;
        reject(new Error('Microsoft sign-in window closed. Try "Sign in via Browser Code" if popup is blocked.'));
      }
    });

    win.loadURL(authUrl, { userAgent: DESKTOP_CHROME_UA }).catch((err) => finishError(err));
  });
}

async function exchangeCodeForLiveToken(code) {
  const form = new URLSearchParams({
    client_id: MSA_CLIENT_ID,
    code,
    grant_type: 'authorization_code',
    redirect_uri: MSA_REDIRECT_URI
  }).toString();

  return await requestJson('https://login.live.com/oauth20_token.srf', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(form)
    },
    body: form
  });
}

async function refreshLiveToken(refreshToken) {
  const form = new URLSearchParams({
    client_id: MSA_CLIENT_ID,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
    scope: MSA_SCOPE
  }).toString();

  return await requestJson('https://login.live.com/oauth20_token.srf', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(form)
    },
    body: form
  });
}

async function startMicrosoftDeviceCode() {
  const form = new URLSearchParams({
    client_id: MSA_CLIENT_ID,
    scope: MSA_SCOPE,
    response_type: 'device_code'
  }).toString();

  const data = await requestJson('https://login.live.com/oauth20_connect.srf', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(form)
    },
    body: form
  });

  if (!data?.device_code || !data?.user_code) {
    throw new Error('Could not initialize Microsoft device login code.');
  }
  const verificationUri = data.verification_uri || 'https://www.microsoft.com/link';
  const directUri = `${verificationUri}?otc=${encodeURIComponent(data.user_code)}`;
  return {
    deviceCode: data.device_code,
    userCode: data.user_code,
    verificationUri,
    directUri,
    intervalSec: Math.max(3, Number(data.interval || 5)),
    expiresInSec: Number(data.expires_in || 900)
  };
}

async function pollMicrosoftDeviceCode(deviceCode, intervalSec = 5, expiresInSec = 300, signal) {
  const deadline = Date.now() + Math.min(expiresInSec, 600) * 1000;
  let waitMs = Math.max(3, intervalSec) * 1000;

  while (Date.now() < deadline) {
    if (signal?.aborted) {
      throw new Error('Microsoft browser sign-in cancelled.');
    }
    await new Promise((r) => setTimeout(r, waitMs));
    if (signal?.aborted) {
      throw new Error('Microsoft browser sign-in cancelled.');
    }

    const form = new URLSearchParams({
      client_id: MSA_CLIENT_ID,
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      device_code: deviceCode
    }).toString();

    try {
      const liveToken = await requestJson('https://login.live.com/oauth20_token.srf', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(form)
        },
        body: form
      });
      return await completeMinecraftAuthChain(liveToken);
    } catch (err) {
      const code = err?.payload?.error || '';
      if (code === 'authorization_pending') {
        continue;
      }
      if (code === 'slow_down') {
        waitMs += 3000;
        continue;
      }
      if (code === 'expired_token') {
        throw new Error('Microsoft sign-in code expired. Click "Browser Code Sign-In" to get a fresh code.');
      }
      if (code === 'authorization_declined') {
        throw new Error('Microsoft sign-in was cancelled in your browser.');
      }
      throw err;
    }
  }
  throw new Error('Timed out waiting for Microsoft browser sign-in.');
}

async function completeMinecraftAuthChain(liveTokenData) {
  const liveAccessToken = liveTokenData.access_token;
  if (!liveAccessToken) {
    throw new Error('Failed to obtain Microsoft Live access token.');
  }

  // 1. Authenticate with Xbox Live (try raw token first, then `t=` prefix if needed)
  let xbl;
  try {
    xbl = await requestJson('https://user.auth.xboxlive.com/user/authenticate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        Properties: {
          AuthMethod: 'RPS',
          SiteName: 'user.auth.xboxlive.com',
          RpsTicket: liveAccessToken
        },
        RelyingParty: 'http://auth.xboxlive.com',
        TokenType: 'JWT'
      })
    });
  } catch {
    xbl = await requestJson('https://user.auth.xboxlive.com/user/authenticate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        Properties: {
          AuthMethod: 'RPS',
          SiteName: 'user.auth.xboxlive.com',
          RpsTicket: `t=${liveAccessToken}`
        },
        RelyingParty: 'http://auth.xboxlive.com',
        TokenType: 'JWT'
      })
    });
  }

  const xblToken = xbl?.Token;
  const uhs = xbl?.DisplayClaims?.xui?.[0]?.uhs;
  if (!xblToken || !uhs) {
    throw new Error('Xbox Live authentication failed to return a user hash.');
  }

  // 2. Authorize XSTS token for Minecraft Services
  let xsts;
  try {
    xsts = await requestJson('https://xsts.auth.xboxlive.com/xsts/authorize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        Properties: {
          SandboxId: 'RETAIL',
          UserTokens: [xblToken]
        },
        RelyingParty: 'rp://api.minecraftservices.com/',
        TokenType: 'JWT'
      })
    });
  } catch (err) {
    const xerr = err?.payload?.XErr;
    if (xerr === 2148916233) {
      throw new Error('This Microsoft account has no Xbox profile yet. Sign into xbox.com once in your browser.');
    }
    if (xerr === 2148916238) {
      throw new Error('Child/Teen account restriction: ask a family organizer to enable Xbox multiplayer access.');
    }
    if (xerr === 2148916235) {
      throw new Error('Xbox Live is unavailable in your account region.');
    }
    throw err;
  }

  const xstsToken = xsts?.Token;
  const xuid = xsts?.DisplayClaims?.xui?.[0]?.uhs || uhs;
  if (!xstsToken) {
    throw new Error('Failed to obtain Xbox XSTS security token.');
  }

  // 3. Log into Minecraft Services
  const mcAuth = await requestJson('https://api.minecraftservices.com/authentication/login_with_xbox', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identityToken: `XBL3.0 x=${uhs};${xstsToken}`
    })
  });

  const mcAccessToken = mcAuth?.access_token;
  if (!mcAccessToken) {
    throw new Error('Minecraft Services login did not return an access token.');
  }

  // 4. Fetch Java Edition profile (proves ownership + gets UUID, username & skin URL)
  let profile;
  try {
    profile = await requestJson('https://api.minecraftservices.com/minecraft/profile', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${mcAccessToken}`
      }
    });
  } catch (err) {
    if (err.statusCode === 404) {
      throw new Error(
        'This Microsoft account does not own Minecraft: Java Edition (or Xbox Game Pass Java profile has not been initialized on minecraft.net yet).'
      );
    }
    throw err;
  }

  if (!profile?.id || !profile?.name) {
    throw new Error('Minecraft profile response was missing username or UUID.');
  }

  const activeSkin = (profile.skins || []).find((s) => s.state === 'ACTIVE') || profile.skins?.[0] || null;
  const expiresInSec = Number(mcAuth.expires_in || liveTokenData.expires_in || 86400);

  return {
    username: profile.name,
    uuid: formatUuid(profile.id),
    accessToken: mcAccessToken,
    refreshToken: liveTokenData.refresh_token || '',
    expiresAt: Date.now() + expiresInSec * 1000,
    xuid: String(xuid || '0'),
    skinUrl: activeSkin?.url || ''
  };
}

async function signInWithMicrosoft(parentWindow) {
  const code = await openMicrosoftOAuthPopup(parentWindow);
  const liveTokenData = await exchangeCodeForLiveToken(code);
  return await completeMinecraftAuthChain(liveTokenData);
}

async function signInWithMicrosoftDeviceFlow(onCodeReady, signal) {
  const dev = await startMicrosoftDeviceCode();
  if (typeof onCodeReady === 'function') {
    onCodeReady(dev);
  } else {
    shell.openExternal(dev.directUri).catch(() => {});
  }
  return await pollMicrosoftDeviceCode(dev.deviceCode, dev.intervalSec, dev.expiresInSec, signal);
}

async function refreshMicrosoftSession(refreshToken) {
  if (!refreshToken) {
    throw new Error('No Microsoft refresh token saved. Please sign in again.');
  }
  const liveTokenData = await refreshLiveToken(refreshToken);
  return await completeMinecraftAuthChain({
    ...liveTokenData,
    refresh_token: liveTokenData.refresh_token || refreshToken
  });
}

module.exports = {
  signInWithMicrosoft,
  signInWithMicrosoftDeviceFlow,
  startMicrosoftDeviceCode,
  refreshMicrosoftSession,
  formatUuid
};
