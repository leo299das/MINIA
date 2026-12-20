const { BrowserWindow } = require('electron');
const https = require('https');

// Official public Minecraft Launcher desktop OAuth client ID (Live / Xbox Live)
const MSA_CLIENT_ID = '00000000402b5328';
const MSA_REDIRECT_URI = 'https://login.live.com/oauth20_desktop.srf';
const MSA_SCOPE = 'service::user.auth.xboxlive.com::MBI_SSL';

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
      width: 520,
      height: 680,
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
      const code = u.searchParams.get('code');
      const error = u.searchParams.get('error');
      const desc = u.searchParams.get('error_description');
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

    win.on('closed', () => {
      if (!settled) {
        settled = true;
        reject(new Error('Microsoft sign-in window was closed before completing login.'));
      }
    });

    win.loadURL(authUrl).catch((err) => finishError(err));
  });
}

async function exchangeCodeForLiveToken(code) {
  const form = new URLSearchParams({
    client_id: MSA_CLIENT_ID,
    code,
    grant_type: 'authorization_code',
    redirect_uri: MSA_REDIRECT_URI,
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

async function completeMinecraftAuthChain(liveTokenData) {
  const liveAccessToken = liveTokenData.access_token;
  if (!liveAccessToken) {
    throw new Error('Failed to obtain Microsoft Live access token.');
  }

  // 1. Authenticate with Xbox Live
  const xbl = await requestJson('https://user.auth.xboxlive.com/user/authenticate', {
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
      throw new Error('This Microsoft account does not have an Xbox profile yet. Sign into xbox.com once to create one.');
    }
    if (xerr === 2148916238) {
      throw new Error('Child account restriction: ask a family organizer to approve Xbox Live access.');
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
        'This Microsoft account does not own Minecraft: Java Edition (or Game Pass Java profile has not been initialized yet).'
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
  refreshMicrosoftSession,
  formatUuid
};
