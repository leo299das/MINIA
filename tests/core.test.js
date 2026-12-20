const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');

const { LauncherStore, generateOfflineUUID } = require('../electron/core/store');
const { buildJvmFlags, applyOptionsTxtOptimization, restoreOptionsTxtBackup } = require('../electron/core/fpsOptimizer');
const { checkRules, mavenToRelativePath, getVersionManifest, resolveEffectiveVersionJson } = require('../electron/core/mojangEngine');
const { getFabricLoaders } = require('../electron/core/loaderEngine');
const { searchModrinth, FASTCLIENT_BUNDLE_MODS } = require('../electron/core/modrinthClient');
const { detectJavaRuntimes, ensureCompatibleJava } = require('../electron/core/javaManager');
const { listInstalledContent, toggleContentItem, backupWorldToZip, analyzeCrashLogs } = require('../electron/core/extrasManager');
const { findHorizonExecutables, getHorizonStatus, getHorizonReleaseInfo, syncHorizonConfig } = require('../electron/core/horizonEngine');
const { isFileAlreadyValid } = require('../electron/core/fastDownloader');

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
    assert.strictEqual(store.getState().settings.backgroundImage, 'minemc-2.jpg');
    assert.strictEqual(store.getState().settings.particlesEnabled, false);
    const acc = store.addAccount({ username: 'ManiaTester', skinPreset: 'creeper' });
    assert.strictEqual(acc.username, 'ManiaTester');
    assert.strictEqual(store.getState().activeAccountId, acc.id);
    assert.throws(() => store.addAccount({ username: 'a' }), /2-16 characters/);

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
    restoreOptionsTxtBackup(instDir);
    const restored = fs.readFileSync(path.join(instDir, 'options.txt'), 'utf8');
    assert(restored.includes('enableVsync:true'));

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

    console.log('ALL TESTS PASSED!');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
