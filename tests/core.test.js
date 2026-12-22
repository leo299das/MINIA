const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');

const { LauncherStore, generateOfflineUUID } = require('../electron/core/store');
const {
  buildJvmFlags,
  applyOptionsTxtOptimization,
  restoreOptionsTxtBackup,
  deduplicateModsFolder,
  syncSodiumOptions,
  syncCleanHudConfig
} = require('../electron/core/fpsOptimizer');
const { checkRules, mavenToRelativePath, getVersionManifest, resolveEffectiveVersionJson } = require('../electron/core/mojangEngine');
const { getFabricLoaders } = require('../electron/core/loaderEngine');
const { searchModrinth, FASTCLIENT_BUNDLE_MODS } = require('../electron/core/modrinthClient');
const { detectJavaRuntimes, ensureCompatibleJava } = require('../electron/core/javaManager');
const { listInstalledContent, toggleContentItem, backupWorldToZip, analyzeCrashLogs } = require('../electron/core/extrasManager');
const { findHorizonExecutables, getHorizonStatus, getHorizonReleaseInfo, syncHorizonConfig, buildRustSessionPayload } = require('../electron/core/horizonEngine');
const { isFileAlreadyValid } = require('../electron/core/fastDownloader');
const { installMiniaPvpPack, getPvpPackStatus } = require('../electron/core/pvpPackEngine');
const { MARKET_ITEMS, verifyOrderCode } = require('../electron/core/marketCatalog');
const {
  syncAccountSkinPack,
  buildCapePngBuffer,
  getAccountSkinPngBuffer,
  writeCustomSkinLoaderConfig
} = require('../electron/core/skinPackEngine');
const { startMicrosoftDeviceCode, formatUuid } = require('../electron/core/microsoftAuth');
const { compareSemver, isTrustedUpdateUrl } = require('../electron/core/autoUpdater');
const { createPublicServer } = require('../server/public-api');
const adminPath = path.join(__dirname, '..', 'admin-panel', 'server.js');
const hasPrivateAdmin = fs.existsSync(adminPath);
const crypto = require('crypto');

async function runTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mania-test-'));
  console.log('Running Mania Launcher tests in:', tmpDir);

  try {
    // 1. Store & Offline UUIDv3
    const uuidSteve = generateOfflineUUID('Steve');
    assert.strictEqual(uuidSteve, '5627dd98-e6be-3c21-b8a8-e92344183641', 'Offline UUIDv3 for Steve should match Minecraft spec');

    const store = new LauncherStore(tmpDir);
    assert(
      store.getState().servers.some((s) => s.address === 'play.minemc.sbs' && s.partner === true),
      'Partner server play.minemc.sbs should be configured by default'
    );
    assert(
      store.getState().profiles.some((p) => p.edition === 'rust' && p.loader === 'minia-rust'),
      'MINIA Rust Edition profile should be configured by default'
    );
    store.updateClientFeatures({ fullbright: true, hudKeystrokes: true });
    assert.strictEqual(store.getState().clientFeatures.fullbright, true);
    assert.strictEqual(store.getState().clientFeatures.hudKeystrokes, true);
    assert.strictEqual(store.getState().settings.backgroundImage, 'none');
    assert.strictEqual(store.getState().settings.backgroundType, 'preset');
    assert.strictEqual(store.getState().settings.backgroundPreset, 'voxel-aurora');
    assert.strictEqual(store.getState().settings.particlesEnabled, false);
    const acc = store.addAccount({ username: 'ManiaTester', skinPreset: 'creeper' });
    assert.strictEqual(acc.username, 'ManiaTester');
    assert.strictEqual(store.getState().activeAccountId, acc.id);
    assert.throws(() => store.addAccount({ username: 'a' }), /2-16 characters/);
    const msa = store.upsertMicrosoftAccount({
      username: 'PremiumPlayer',
      uuid: '11111111-2222-3333-4444-555555555555',
      accessToken: 'tok-abc',
      refreshToken: 'ref-xyz',
      expiresAt: Date.now() + 3600000,
      xuid: '2535412345'
    });
    assert.strictEqual(msa.type, 'microsoft');
    assert.strictEqual(msa.username, 'PremiumPlayer');
    assert.strictEqual(store.getState().activeAccountId, msa.id);
    assert.strictEqual(formatUuid('11111111222233334444555555555555'), '11111111-2222-3333-4444-555555555555');
    const devCode = await startMicrosoftDeviceCode();
    assert(devCode.userCode && devCode.deviceCode && devCode.directUri.includes('otc='), 'Microsoft Device Code flow should generate a valid code');
    const rustSess = buildRustSessionPayload(msa);
    assert(rustSess && rustSess.user_type === 'msa' && rustSess.access_token === 'tok-abc' && rustSess.uuid === '11111111222233334444555555555555', 'Rust Edition should serialize MSA --session-file payload');

    // 2. FPS Optimizer
    const flags25 = buildJvmFlags('zgc-lowlatency', 4096, 25);
    assert(flags25.includes('-Xmx4096M'));
    assert(flags25.includes('-XX:+UseZGC'));
    assert(!flags25.includes('-XX:+ZGenerational'), 'Java 25 should not pass deprecated ZGenerational flag');

    const instDir = path.join(tmpDir, 'inst-test');
    fs.mkdirSync(instDir, { recursive: true });
    fs.writeFileSync(path.join(instDir, 'options.txt'), 'renderDistance:16\nenableVsync:true\n', 'utf8');
    applyOptionsTxtOptimization(instDir, 'competitive');
    const patched = fs.readFileSync(path.join(instDir, 'options.txt'), 'utf8');
    assert(patched.includes('enableVsync:false'));
    assert(patched.includes('renderDistance:10'));
    assert(patched.includes('simulationDistance:5'));
    restoreOptionsTxtBackup(instDir);
    const restored = fs.readFileSync(path.join(instDir, 'options.txt'), 'utf8');
    assert(restored.includes('enableVsync:true'));

    // Deduplicate older mod versions + Clean HUD + Sodium config
    const dupeModsDir = path.join(tmpDir, 'dupe-mods');
    fs.mkdirSync(dupeModsDir, { recursive: true });
    fs.writeFileSync(path.join(dupeModsDir, 'sodium-fabric-0.9.2+mc26.3.jar'), 'old');
    fs.writeFileSync(path.join(dupeModsDir, 'sodium-fabric-0.9.4+mc26.3.jar'), 'new');
    const removedDupes = deduplicateModsFolder(dupeModsDir);
    assert.deepStrictEqual(removedDupes, ['sodium-fabric-0.9.2+mc26.3.jar']);
    assert(fs.existsSync(path.join(dupeModsDir, 'sodium-fabric-0.9.4+mc26.3.jar')));

    const hudCfg = fs.readFileSync(syncCleanHudConfig(instDir, { hudFps: true, hudPing: true, hudCoords: true }), 'utf8');
    assert(hudCfg.includes('Time.Enabled=false') && hudCfg.includes('Momentum.Enabled=false') && hudCfg.includes('FPS.Scale=0.85'));
    const sodCfg = JSON.parse(fs.readFileSync(syncSodiumOptions(instDir), 'utf8'));
    assert.strictEqual(sodCfg.performance.chunk_builder_threads, 3);

    // 3. Mojang rules & Maven path
    assert.strictEqual(checkRules([{ action: 'allow', os: { name: 'windows' } }]), true);
    assert.strictEqual(checkRules([{ action: 'allow', os: { name: 'osx' } }]), false);
    assert.strictEqual(
      mavenToRelativePath('net.fabricmc:fabric-loader:0.16.10'),
      'net/fabricmc/fabric-loader/0.16.10/fabric-loader-0.16.10.jar'
    );

    // 4. Live Mojang + Fabric + Modrinth API checks
    const sharedDir = path.join(tmpDir, 'shared');
    const manifest = await getVersionManifest(sharedDir, true);
    assert(manifest.versions.some((v) => v.id === '26.4'), 'Manifest should contain 26.4');
    assert(manifest.versions.some((v) => v.id === '1.20.4'), 'Manifest should contain 1.20.4');
    assert(manifest.versions.some((v) => v.id === '1.11.2'), 'Manifest should contain 1.11.2');

    const resolved111 = await resolveEffectiveVersionJson({ version: '1.11.2', loader: 'vanilla' }, sharedDir);
    assert(resolved111.effectiveJson.minecraftArguments, '1.11.2 uses legacy minecraftArguments');

    const resolved264 = await resolveEffectiveVersionJson({ version: '26.4', loader: 'fabric' }, sharedDir);
    assert(resolved264.effectiveJson.mainClass.includes('fabricmc'), '26.4 Fabric should merge Fabric mainClass');

    const fabricLoaders = await getFabricLoaders('1.20.4');
    assert(fabricLoaders.length > 0, 'Fabric loaders for 1.20.4 should exist');

    const modSearch = await searchModrinth({ query: 'sodium', projectType: 'mod', limit: 3 });
    assert(modSearch.hits.some((h) => h.slug === 'sodium'), 'Modrinth search should find sodium');

    const modpackSearch = await searchModrinth({ query: 'fabulously', projectType: 'modpack', limit: 3 });
    assert(modpackSearch.hits.length > 0, 'Modrinth search should return modpacks');

    const shaderSearch = await searchModrinth({ query: 'complementary', projectType: 'shader', limit: 3 });
    assert(shaderSearch.hits.length > 0, 'Modrinth search should return shaders');

    const rpSearch = await searchModrinth({ query: 'faithful', projectType: 'resourcepack', limit: 3 });
    assert(rpSearch.hits.length > 0, 'Modrinth search should return resource packs');

    assert(FASTCLIENT_BUNDLE_MODS.length >= 8, 'FastClient bundle should include core QoL & FPS mods');

    // MINIA Rust Edition release + PE .rdata rebranding check
    const horizonMeta = await getHorizonReleaseInfo();
    assert(horizonMeta.downloadUrl && horizonMeta.assetName.includes('windows'), 'MINIA Rust Windows binary release should be discoverable');
    const extrasFile = syncHorizonConfig(instDir, store.getState().clientFeatures);
    const extrasContent = fs.readFileSync(extrasFile, 'utf8');
    assert(extrasContent.includes('fullbright:true'));
    assert(!extrasContent.toLowerCase().includes('horizon'));
    assert.strictEqual(getHorizonStatus(path.join(tmpDir, 'empty-horizon')).installed, false);

    // Rust nested executable discovery (horizon-windows-x64/horizon-client.exe -> minia-rust.exe)
    const nestedRust = path.join(tmpDir, 'horizon-root', 'horizon-windows-x64');
    fs.mkdirSync(nestedRust, { recursive: true });
    fs.writeFileSync(path.join(nestedRust, 'horizon-client.exe'), 'exe');
    fs.writeFileSync(path.join(nestedRust, 'horizon-prepare.exe'), 'prep');
    const foundRust = findHorizonExecutables(path.join(tmpDir, 'horizon-root'));
    assert.strictEqual(foundRust.rawExePath, path.join(nestedRust, 'horizon-client.exe'));
    assert.strictEqual(foundRust.prepareExePath, path.join(nestedRust, 'horizon-prepare.exe'));

    // 5. Java detection & compatibility check
    const runtimes = await detectJavaRuntimes(path.join(tmpDir, 'runtimes'));
    assert(runtimes.length >= 1, 'At least one Java runtime should be detected');
    const mockRuntimes = [
      { path: 'C:\\Java21\\bin\\java.exe', major: 21, is64Bit: true, rawVersion: '21.0.5' },
      { path: 'C:\\Java25\\bin\\java.exe', major: 25, is64Bit: true, rawVersion: '25.0.5' }
    ];
    const picked25 = await ensureCompatibleJava(mockRuntimes, 25, path.join(tmpDir, 'runtimes'));
    assert.strictEqual(picked25.major, 25);

    // 6. Extras manager (mods + .hmod toggle, world ZIP backup, crash hints)
    const modsDir = path.join(instDir, 'mods');
    fs.mkdirSync(modsDir, { recursive: true });
    fs.writeFileSync(path.join(modsDir, 'sodium-test.jar'), 'dummy');
    fs.writeFileSync(path.join(modsDir, 'horizon-minimap.hmod'), 'dummy');
    let modsList = listInstalledContent(instDir, 'mods');
    assert.strictEqual(modsList.length, 2);
    assert.strictEqual(modsList[0].enabled, true);

    const toggledName = toggleContentItem(instDir, 'mods', 'sodium-test.jar');
    assert.strictEqual(toggledName, 'sodium-test.jar.disabled');
    modsList = listInstalledContent(instDir, 'mods');
    assert.strictEqual(modsList.find((m) => m.filename === 'sodium-test.jar.disabled').enabled, false);

    const worldDir = path.join(instDir, 'saves', 'TestWorld');
    fs.mkdirSync(worldDir, { recursive: true });
    fs.writeFileSync(path.join(worldDir, 'level.dat'), 'worlddata');
    const backup = backupWorldToZip(instDir, 'TestWorld', path.join(tmpDir, 'backups'));
    assert(fs.existsSync(backup.path));

    const hints = analyzeCrashLogs(['java.lang.OutOfMemoryError: Java heap space']);
    assert.strictEqual(hints[0].title, 'Out of Memory (RAM)');

    // 7. Fast downloader size check
    const fastTestFile = path.join(tmpDir, 'fast-sample.bin');
    fs.writeFileSync(fastTestFile, Buffer.alloc(1024, 1));
    assert.strictEqual(await isFileAlreadyValid(fastTestFile, { expectedSize: 1024, fastCheck: true }), true);
    assert.strictEqual(await isFileAlreadyValid(fastTestFile, { expectedSize: 2048, fastCheck: true }), false);

    // 8. MINIA PvP + Dark Client UI Resource Pack generator & Market entitlements
    console.log('[Test 8a] Installing PvP CleanPack...');
    const pvpPackRes = installMiniaPvpPack(instDir, 'minia-pvp-emerald', true);
    assert(fs.existsSync(pvpPackRes.zipPath), 'MINIA-PvP-CleanPack.zip should exist');
    const AdmZipCheck = require('adm-zip');
    const pvpZip = new AdmZipCheck(pvpPackRes.zipPath);
    assert(pvpZip.getEntry('assets/minecraft/textures/gui/sprites/widget/button.png'), 'Should include dark UI button');
    assert(pvpZip.getEntry('assets/minecraft/textures/gui/title/edition.png'), 'Should include MINIA CLIENT edition banner');
    assert(pvpZip.getEntry('assets/minecraft/textures/gui/title/mojangstudios.png'), 'Should include MINIA CLIENT custom splash');
    assert(pvpZip.getEntry('assets/minecraft/textures/gui/sprites/hud/hotbar.png'), 'Should include dark PvP hotbar');
    assert(pvpZip.getEntry('assets/minecraft/textures/gui/title/background/panorama_0.png'), 'Should include smooth twilight panorama');
    assert(FASTCLIENT_BUNDLE_MODS.some((m) => m.slug === 'simple-voice-chat'), 'Client pack should include Simple Voice Chat');
    assert(FASTCLIENT_BUNDLE_MODS.some((m) => m.slug === 'in-game-account-switcher'), 'Client pack should include In-Game Account Switcher');
    assert(FASTCLIENT_BUNDLE_MODS.some((m) => m.slug === 'resourcify'), 'Client pack should include Resourcify in-game RP browser');
    const pvpStat = getPvpPackStatus(instDir);
    assert.strictEqual(pvpStat.anyInstalled, true);
    assert.strictEqual(pvpStat.anyEnabled, true);

    store.purchaseMarketItemWithCoins('minemc-cape');
    assert(store.getState().market.unlockedItems.includes('minemc-cape'), 'Should unlock minemc-cape via coins');
    assert.strictEqual(store.getState().market.coins, 50);

    // Verify all Market catalog items use INR & existing artwork in public/market/
    for (const item of MARKET_ITEMS) {
      assert.strictEqual(typeof item.priceInr, 'number', `${item.id} should have INR price`);
      const artFile = path.join(__dirname, '..', 'public', item.image.replace(/^\.\//, ''));
      assert(fs.existsSync(artFile), `Missing launcher market artwork: ${artFile}`);
    }

    // Hardened Public API Server + Stealth 404 + Security Headers + Orders
    console.log('[Test 8b] Verifying hardened Public API & security headers...');
    const pubDataDir = path.join(tmpDir, 'pub-data');
    const pubServer = createPublicServer({ dataDir: pubDataDir });
    await new Promise((r) => pubServer.listen(0, '127.0.0.1', r));
    const pubBase = `http://127.0.0.1:${pubServer.address().port}`;
    try {
      const homeRes = await fetch(`${pubBase}/`);
      assert.strictEqual(homeRes.status, 200);
      assert.strictEqual(homeRes.headers.get('x-frame-options'), 'DENY');
      assert.strictEqual(homeRes.headers.get('x-content-type-options'), 'nosniff');
      assert(homeRes.headers.get('content-security-policy').includes("frame-ancestors 'none'"));
      await homeRes.text();

      for (const probe of ['/admin', '/.env', '/.git/config', '/wp-admin', '/minia-owner.vault.enc', '/api/admin/status']) {
        const probeRes = await fetch(`${pubBase}${probe}`);
        assert.strictEqual(probeRes.status, 404, `Probe path ${probe} must return stealth 404`);
        await probeRes.text();
      }

      const catRes = await fetch(`${pubBase}/api/public/catalog`);
      const catJson = await catRes.json();
      assert.strictEqual(catJson.currency, 'INR');
      assert(catJson.items.length >= 8);

      const ordRes = await fetch(`${pubBase}/api/public/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ign: 'ManiaTester', email: 'buyer@example.com', utr: 'UTR12345', itemIds: ['void-cloak', 'rank-doom_god'] })
      });
      assert.strictEqual(ordRes.status, 201);
      const ordJson = await ordRes.json();
      assert(ordJson.orderId.startsWith('ORD-'));
      assert.strictEqual(ordJson.totalInr, 2149);
      assert.strictEqual(ordJson.status, 'pending');

      const stPendingRes = await fetch(`${pubBase}/api/public/orders/status?orderId=${ordJson.orderId}`);
      const stPending = await stPendingRes.json();
      assert.strictEqual(stPending.orders[0].status, 'pending');
      assert.strictEqual(stPending.orders[0].email, undefined, 'Status endpoint must not leak buyer email');

      const ordRejectRes = await fetch(`${pubBase}/api/public/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ign: 'FakePayer', email: 'fake@example.com', utr: 'BADUTR000', itemIds: ['rank-vip'] })
      });
      const ordRejectJson = await ordRejectRes.json();

      const pres1 = await fetch(`${pubBase}/api/public/presence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId: 'cli-1', ign: 'ManiaTester', accountType: 'microsoft', status: 'playing', edition: 'java', version: '26.4' })
      });
      assert.strictEqual(pres1.status, 200);
      await pres1.text();

      const pres2 = await fetch(`${pubBase}/api/public/presence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId: 'cli-2', ign: 'PlayerTwo', accountType: 'offline', status: 'browsing', edition: 'rust', version: '26.3' })
      });
      assert.strictEqual(pres2.status, 200);
      await pres2.text();

      // CustomSkinAPI multiplayer skin & cape upload + retrieval
      const skinPng = getAccountSkinPngBuffer(acc);
      const capePng = buildCapePngBuffer('void-cloak');
      assert(skinPng && skinPng.length > 50, 'Account skin PNG should be generated');
      assert(capePng && capePng.length > 50, '64x32 Cape PNG should be generated');
      const syncRes = await fetch(`${pubBase}/api/public/csl/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ign: 'ManiaTester',
          model: 'default',
          skinPngBase64: skinPng.toString('base64'),
          capePngBase64: capePng.toString('base64')
        })
      });
      assert.strictEqual(syncRes.status, 200);
      await syncRes.text();

      const cslProfileRes = await fetch(`${pubBase}/api/public/csl/ManiaTester.json`);
      assert.strictEqual(cslProfileRes.status, 200);
      const cslProfile = await cslProfileRes.json();
      assert(cslProfile.skins?.default, 'CSL profile should return skin SHA-256 hash');
      assert(cslProfile.cape, 'CSL profile should return cape SHA-256 hash');

      const capeTexRes = await fetch(`${pubBase}/api/public/csl/textures/${cslProfile.cape}`);
      assert.strictEqual(capeTexRes.status, 200);
      assert.strictEqual(capeTexRes.headers.get('content-type'), 'image/png');
      const capeBytes = Buffer.from(await capeTexRes.arrayBuffer());
      assert.strictEqual(capeBytes[0], 0x89);
      assert.strictEqual(capeBytes[1], 0x50);

      // Reviews & Donations Public APIs
      const revPost = await fetch(`${pubBase}/api/public/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ign: 'ManiaTester', title: 'Super Clean', comment: 'Rust FPS and MineMC SMP are smooth!', target: 'both', rating: 5 })
      });
      assert.strictEqual(revPost.status, 201);
      const revPostJson = await revPost.json();
      assert(revPostJson.review.id.startsWith('REV-'));

      const revGet = await fetch(`${pubBase}/api/public/reviews`);
      const revGetJson = await revGet.json();
      assert.strictEqual(revGetJson.totalCount, 1);
      assert.strictEqual(revGetJson.averageRating, 5);

      const donPost = await fetch(`${pubBase}/api/public/donations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ign: 'DonorOne', amountInr: 250, utr: 'FAMPAY999888', cause: 'both', note: 'Keep hosting strong!' })
      });
      assert.strictEqual(donPost.status, 201);
      const donPostJson = await donPost.json();
      assert(donPostJson.donationId.startsWith('DON-'));

      const donGetPending = await fetch(`${pubBase}/api/public/donations`);
      const donGetPendingJson = await donGetPending.json();
      assert.strictEqual(donGetPendingJson.donations.length, 0, 'Unconfirmed donations stay hidden from Supporters Wall until verified');
    } finally {
      console.log('[Test 8c] Closing Public API test server...');
      pubServer.closeAllConnections?.();
      await new Promise((r) => pubServer.close(r));
    }

    if (hasPrivateAdmin) {
      console.log('[Test 8d] Verifying hidden Private Owner Admin backend...');
      const { createAdminServer } = require(adminPath);
      const admKeysDir = path.join(__dirname, '..', 'admin-panel', '.keys');
      const admVaultPath = path.join(tmpDir, 'test-admin.vault.enc');
      const admServer = createAdminServer({
        keysDir: admKeysDir,
        vaultPath: admVaultPath,
        publicDataDir: pubDataDir,
        secretPrefix: '/minia-test-secret'
      });
      await new Promise((r) => admServer.listen(0, '127.0.0.1', r));
      const admBase = `http://127.0.0.1:${admServer.address().port}`;
      try {
        // Without secret prefix -> Stealth 404
        assert.strictEqual((await fetch(`${admBase}/`)).status, 404);
        assert.strictEqual((await fetch(`${admBase}/admin`)).status, 404);
        assert.strictEqual((await fetch(`${admBase}/api/status`)).status, 404);

        const setupRes = await fetch(`${admBase}/minia-test-secret/api/auth/setup`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode: 'SuperSecret123' })
        });
        assert.strictEqual(setupRes.status, 200);
        const cookie = setupRes.headers.get('set-cookie').split(';')[0];

        const grantRes = await fetch(`${admBase}/minia-test-secret/api/gifts/grant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cookie },
          body: JSON.stringify({ buyerIgn: 'ManiaTester', itemId: 'void-cloak', grantCoins: 250, note: 'Test Gift' })
        });
        const grantJson = await grantRes.json();
        assert.strictEqual(grantRes.status, 200);
        assert(verifyOrderCode(grantJson.gift.key), 'Admin-minted gift key should verify via Ed25519 public key');
        const redeemed = store.redeemMarketOrderCode(grantJson.gift.key);
        assert(store.getState().market.unlockedItems.includes('void-cloak'));
        assert.strictEqual(redeemed.bonusCoins, 250);
        assert.strictEqual(store.getState().market.coins, 300);

        const annRes = await fetch(`${admBase}/minia-test-secret/api/announcements`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cookie },
          body: JSON.stringify({ badge: 'EVENT', title: 'Season 5', message: 'Free starter cloak live!' })
        });
        assert.strictEqual(annRes.status, 200);
        await annRes.text();

        const vaultRes = await fetch(`${admBase}/minia-test-secret/api/vault`, { headers: { Cookie: cookie } });
        const vaultJson = await vaultRes.json();
        assert.strictEqual(vaultJson.stats.loggedInNow, 2);
        assert.strictEqual(vaultJson.stats.playingNow, 1);
        assert.strictEqual(vaultJson.stats.microsoftNow, 1);
        assert.strictEqual(vaultJson.liveUsers.length, 2);

        // Owner Confirm Payment -> delivers Market key & marks mixed order confirmed
        const pendingOrd = vaultJson.orders.find((o) => o.ign === 'ManiaTester');
        const confirmRes = await fetch(`${admBase}/minia-test-secret/api/orders/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cookie },
          body: JSON.stringify({ orderId: pendingOrd.orderId })
        });
        const confirmJson = await confirmRes.json();
        assert.strictEqual(confirmRes.status, 200);
        assert.strictEqual(confirmJson.order.status, 'confirmed');
        assert.strictEqual(confirmJson.keys.length, 1, 'Should mint key for void-cloak in mixed order');
        assert(verifyOrderCode(confirmJson.keys[0]));

        // Owner Reject unpaid order
        const unpaidOrd = vaultJson.orders.find((o) => o.ign === 'FakePayer');
        const rejectRes = await fetch(`${admBase}/minia-test-secret/api/orders/reject`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cookie },
          body: JSON.stringify({ orderId: unpaidOrd.orderId })
        });
        assert.strictEqual(rejectRes.status, 200);
        const rejJson = await rejectRes.json();
        assert.strictEqual(rejJson.orders.find((o) => o.orderId === unpaidOrd.orderId).status, 'rejected');

        // Confirm pending Donation & moderate Review in Admin Console
        const pendingDon = vaultJson.donations.find((d) => d.ign === 'DonorOne');
        assert(pendingDon, 'Admin vault should list submitted donation');
        const donConfRes = await fetch(`${admBase}/minia-test-secret/api/donations/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cookie },
          body: JSON.stringify({ donationId: pendingDon.donationId })
        });
        assert.strictEqual(donConfRes.status, 200);
        const donConfJson = await donConfRes.json();
        assert.strictEqual(donConfJson.donations[0].status, 'confirmed');

        const revDelRes = await fetch(`${admBase}/minia-test-secret/api/reviews`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json', Cookie: cookie },
          body: JSON.stringify({ id: vaultJson.reviews[0].id })
        });
        assert.strictEqual(revDelRes.status, 200);
        const revDelJson = await revDelRes.json();
        assert.strictEqual(revDelJson.reviews.length, 0);
      } finally {
        console.log('[Test 8e] Closing Private Admin test server...');
        admServer.closeAllConnections?.();
        await new Promise((r) => admServer.close(r));
      }
    } else {
      const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
      const payloadB64 = Buffer.from(JSON.stringify({ itemId: 'void-cloak', grantCoins: 150 }), 'utf8').toString('base64url');
      const sigB64 = crypto.sign(null, Buffer.from(payloadB64, 'utf8'), privateKey).toString('base64url');
      const code = `MINIA1.${payloadB64}.${sigB64}`;
      assert(verifyOrderCode(code, publicKey.export({ type: 'spki', format: 'pem' })));
      assert.strictEqual(verifyOrderCode(`${code}tampered`, publicKey.export({ type: 'spki', format: 'pem' })), null);
    }
    assert.strictEqual(fs.existsSync(path.join(__dirname, '..', 'electron', 'core', 'adminVault.js')), false, 'No admin vault should live in client electron/');

    // 9. In-World Custom Skin Pack + CustomSkinLoader.json config
    const skinSync = syncAccountSkinPack({ account: acc, instanceDir: instDir });
    assert.strictEqual(skinSync.applied, true);
    assert(fs.existsSync(skinSync.zipPath), 'MINIA-CustomSkin.zip should be written to resourcepacks/');
    const optsWithSkin = fs.readFileSync(path.join(instDir, 'options.txt'), 'utf8');
    assert(optsWithSkin.includes('file/MINIA-CustomSkin.zip'), 'options.txt should enable custom skin resource pack');

    // 10. Auto-Updater Semver & Trusted HTTPS Host Checks
    assert.strictEqual(compareSemver('1.0.10', '1.0.2'), 1);
    assert.strictEqual(compareSemver('v1.0.0', '1.0.0'), 0);
    assert.strictEqual(isTrustedUpdateUrl('https://www.minemc.sbs/downloads/MINIA-Launcher-Setup-1.0.1.exe'), true);
    assert.strictEqual(isTrustedUpdateUrl('https://github.com/leo299das/MINIA/releases/download/v1.0.1/MINIA-Launcher-Setup-1.0.1.exe'), true);
    assert.strictEqual(isTrustedUpdateUrl('https://evil-site.example/payload.exe'), false);
    const cslCfgPath = writeCustomSkinLoaderConfig(instDir, 'https://www.minemc.sbs');
    assert(fs.existsSync(cslCfgPath), 'CustomSkinLoader.json should be written cleanly');
    const cslCfg = JSON.parse(fs.readFileSync(cslCfgPath, 'utf8'));
    assert.strictEqual(cslCfg.loadlist[0].type, 'CustomSkinAPI');
    assert.strictEqual(cslCfg.loadlist[0].root, 'https://www.minemc.sbs/api/public/csl/');

    console.log('ALL TESTS PASSED!');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
