import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

import { generateOfflineUUID } from '../src/core/md5.js';
import {
  LOW_END_TIERS,
  buildMobileJvmArgs,
  generateMobileOptionsTxt,
  generateMobileClientConfig
} from '../src/core/lowEndOptimizer.js';
import { getDefaultMobileState } from '../src/core/mobileStore.js';
import {
  fetchMojangVersions,
  fetchMojangVersionDetail,
  searchModrinthMobile
} from '../src/core/mobileApi.js';

async function runTests() {
  console.log('Running MINIA Mobile tests...');

  // 1. Offline UUIDv3 parity with desktop MINIA Launcher
  assert.strictEqual(generateOfflineUUID('Steve'), '5627dd98-e6be-3c21-b8a8-e92344183641');

  // 2. Low-End Optimizer Presets & Config Generators
  assert.strictEqual(LOW_END_TIERS.potato.ramMB, 640);
  assert.strictEqual(LOW_END_TIERS.potato.renderDistance, 3);
  const jvm = buildMobileJvmArgs(640, true);
  assert(jvm.includes('-Xmx640M'));
  assert(jvm.includes('-XX:+UseG1GC'));

  const opts = generateMobileOptionsTxt('potato');
  assert(opts.includes('renderDistance:3'));
  assert(opts.includes('entityShadows:false'));
  assert(opts.includes('particles:2'));

  const cfg = generateMobileClientConfig({ touchScheme: 'dpad', hudFps: true }, 'potato');
  assert(cfg.includes('touch_scheme:dpad'));
  assert(cfg.includes('resolution_scale:40'));
  assert(cfg.includes('hud_fps:true'));
  assert(!cfg.toLowerCase().includes('horizon') && !cfg.toLowerCase().includes('starling'));

  // 3. Default Mobile Store (Java + Rust Edition + play.minemc.sbs)
  const state = getDefaultMobileState();
  assert(state.profiles.some((p) => p.edition === 'rust' && p.loader === 'minia-rust'));
  assert(state.profiles.some((p) => p.edition === 'java'));
  assert(state.servers.some((s) => s.address === 'play.minemc.sbs' && s.partner === true));

  // 4. Android native project & MiniaBridgePlugin self-contained check
  const pluginPath = path.resolve('android/app/src/main/java/com/minialauncher/mobile/MiniaBridgePlugin.java');
  assert(fs.existsSync(pluginPath));
  const pluginSrc = fs.readFileSync(pluginPath, 'utf8');
  assert(pluginSrc.includes('MINIA/instances/'), 'MiniaBridgePlugin should manage local MINIA instances');
  assert(!pluginSrc.includes('playhorizon') && !pluginSrc.includes('zalithlauncher'), 'No external Horizon/Zalith redirects allowed');
  assert(fs.existsSync(path.resolve('android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png')));

  // 5. Live Mojang & Modrinth APIs
  const manifest = await fetchMojangVersions();
  assert(manifest.versions.some((v) => v.id === '26.4'));

  const verDetail = await fetchMojangVersionDetail('1.20.4');
  assert(verDetail.clientJarUrl.includes('piston-data.mojang.com'));

  const modSearch = await searchModrinthMobile({ query: 'sodium', projectType: 'mod', limit: 3 });
  assert(modSearch.hits.some((h) => h.slug === 'sodium'));

  const packSearch = await searchModrinthMobile({ query: 'fabulously', projectType: 'modpack', limit: 3 });
  assert(packSearch.hits.length > 0);

  console.log('ALL MOBILE TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('MOBILE TEST FAILED:', err);
  process.exit(1);
});
