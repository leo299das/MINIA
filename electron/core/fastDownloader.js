const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Configure high-concurrency Keep-Alive connection pool for global fetch()
try {
  const { Agent, setGlobalDispatcher } = require('undici');
  setGlobalDispatcher(
    new Agent({
      connections: 64,
      pipelining: 4,
      keepAliveTimeout: 30000,
      keepAliveMaxTimeout: 60000,
      connect: { timeout: 10000 }
    })
  );
} catch {
  // Fallback to default global dispatcher if undici module isn't directly exposed
}

function hashBuffer(buf, algo) {
  return crypto.createHash(algo).update(buf).digest('hex');
}

function hashFile(filePath, algo = 'sha1') {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash(algo);
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

async function isFileAlreadyValid(destPath, { expectedSha1, expectedSha256, expectedSize, fastCheck = true }) {
  if (!fs.existsSync(destPath)) return false;
  const stat = fs.statSync(destPath);
  if (stat.size <= 0) return false;

  if (expectedSize && stat.size !== expectedSize) {
    return false;
  }

  // Fast path: when file size matches expectedSize from manifest, skip expensive disk re-hashing
  if (fastCheck && expectedSize && stat.size === expectedSize) {
    return true;
  }

  if (expectedSha256) {
    const actual = await hashFile(destPath, 'sha256');
    return actual.toLowerCase() === expectedSha256.toLowerCase();
  }

  if (expectedSha1) {
    if (fastCheck) return true;
    const actual = await hashFile(destPath, 'sha1');
    return actual.toLowerCase() === expectedSha1.toLowerCase();
  }

  return true;
}

/**
 * Multi-connection parallel byte-range downloader for large files (>= 2 MB).
 */
async function downloadParallelRanges(url, destPath, totalSize, { headers = {}, onProgress, expectedSha1, expectedSha256 }) {
  const chunkSize = 2 * 1024 * 1024; // 2 MB chunks
  const parts = Math.ceil(totalSize / chunkSize);
  const concurrency = Math.min(12, parts);
  const tmpPath = `${destPath}.tmp.${process.pid}`;
  fs.mkdirSync(path.dirname(destPath), { recursive: true });

  const fd = await fs.promises.open(tmpPath, 'w+');
  let nextIdx = 0;
  let receivedBytes = 0;
  const startTime = Date.now();

  try {
    async function worker() {
      while (true) {
        const idx = nextIdx++;
        if (idx >= parts) break;
        const start = idx * chunkSize;
        const end = Math.min(totalSize - 1, start + chunkSize - 1);

        for (let attempt = 1; attempt <= 4; attempt++) {
          try {
            const res = await fetch(url, {
              headers: { ...headers, Range: `bytes=${start}-${end}` },
              redirect: 'follow'
            });
            if (res.status !== 206) {
              throw new Error(`Expected HTTP 206 for Range request, got ${res.status}`);
            }
            const buf = Buffer.from(await res.arrayBuffer());
            const expectedLen = end - start + 1;
            if (buf.length !== expectedLen) {
              throw new Error(`Range chunk length mismatch: got ${buf.length}, expected ${expectedLen}`);
            }
            await fd.write(buf, 0, buf.length, start);
            receivedBytes += buf.length;

            if (onProgress) {
              const elapsedSec = Math.max(0.1, (Date.now() - startTime) / 1000);
              onProgress({
                receivedBytes,
                totalBytes: totalSize,
                percent: Math.min(99, Math.round((receivedBytes / totalSize) * 100)),
                speedMBps: +(receivedBytes / 1048576 / elapsedSec).toFixed(2)
              });
            }
            break;
          } catch (err) {
            if (attempt === 4) throw err;
            await new Promise((r) => setTimeout(r, 250 * attempt));
          }
        }
      }
    }

    await Promise.all(Array.from({ length: concurrency }, () => worker()));
  } finally {
    await fd.close();
  }

  if (expectedSha256) {
    const actual = await hashFile(tmpPath, 'sha256');
    if (actual.toLowerCase() !== expectedSha256.toLowerCase()) {
      fs.unlinkSync(tmpPath);
      throw new Error(`SHA-256 mismatch for ${path.basename(destPath)}`);
    }
  }
  if (expectedSha1) {
    const actual = await hashFile(tmpPath, 'sha1');
    if (actual.toLowerCase() !== expectedSha1.toLowerCase()) {
      fs.unlinkSync(tmpPath);
      throw new Error(`SHA-1 mismatch for ${path.basename(destPath)}`);
    }
  }

  if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
  fs.renameSync(tmpPath, destPath);
  return { bytes: totalSize, path: destPath };
}

/**
 * Fast single-stream or auto-upgraded parallel range downloader with hash check & retries.
 */
async function fastDownloadFile(
  url,
  destPath,
  {
    expectedSha1 = '',
    expectedSha256 = '',
    expectedSize = 0,
    fastCheck = true,
    allowParallel = true,
    headers = {},
    retries = 3,
    onProgress
  } = {}
) {
  if (await isFileAlreadyValid(destPath, { expectedSha1, expectedSha256, expectedSize, fastCheck })) {
    return { skipped: true, bytes: expectedSize || 0, path: destPath };
  }

  fs.mkdirSync(path.dirname(destPath), { recursive: true });

  // Probe Content-Range on a 1-byte GET (authoritative total size even when HEAD differs on CDNs)
  if (allowParallel) {
    try {
      const probeRes = await fetch(url, {
        headers: { ...headers, Range: 'bytes=0-0' },
        redirect: 'follow'
      });
      if (probeRes.status === 206) {
        const cr = probeRes.headers.get('content-range') || '';
        const match = cr.match(/\/(\d+)$/);
        const len = match ? Number(match[1]) : (expectedSize || 0);
        try { await probeRes.body?.cancel(); } catch {}
        if (len >= 2 * 1024 * 1024) {
          return await downloadParallelRanges(probeRes.url || url, destPath, len, {
            headers,
            onProgress,
            expectedSha1,
            expectedSha256
          });
        }
      } else {
        try { await probeRes.body?.cancel(); } catch {}
      }
    } catch {
      // Fall through to standard streaming fetch
    }
  }

  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { headers, redirect: 'follow' });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);

      const total = Number(res.headers.get('content-length')) || expectedSize || 0;
      const chunks = [];
      let received = 0;
      const startTime = Date.now();

      if (res.body && onProgress && total > 512 * 1024) {
        const reader = res.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.length;
          const elapsedSec = Math.max(0.1, (Date.now() - startTime) / 1000);
          onProgress({
            receivedBytes: received,
            totalBytes: total,
            percent: Math.min(99, Math.round((received / total) * 100)),
            speedMBps: +(received / 1048576 / elapsedSec).toFixed(2)
          });
        }
      } else {
        chunks.push(Buffer.from(await res.arrayBuffer()));
        received = chunks[0].length;
      }

      const buf = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks);

      if (expectedSha256 && hashBuffer(buf, 'sha256').toLowerCase() !== expectedSha256.toLowerCase()) {
        throw new Error(`SHA-256 mismatch for ${path.basename(destPath)}`);
      }
      if (expectedSha1 && hashBuffer(buf, 'sha1').toLowerCase() !== expectedSha1.toLowerCase()) {
        throw new Error(`SHA-1 mismatch for ${path.basename(destPath)}`);
      }

      const tmpPath = `${destPath}.tmp.${process.pid}`;
      fs.writeFileSync(tmpPath, buf);
      if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
      fs.renameSync(tmpPath, destPath);
      return { skipped: false, bytes: buf.length, path: destPath };
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 250 * attempt));
      }
    }
  }
  throw lastErr;
}

/**
 * High-concurrency batch downloader for many small files (e.g. Minecraft assets & libraries).
 */
async function runFastPool(tasks, concurrency = 36, onItemDone) {
  let index = 0;
  let completed = 0;
  let downloadedBytes = 0;
  const total = tasks.length;
  const startTime = Date.now();

  async function worker() {
    while (true) {
      const current = index++;
      if (current >= total) break;
      const task = tasks[current];
      const res = await fastDownloadFile(task.url, task.dest, {
        expectedSha1: task.sha1 || '',
        expectedSize: task.size || 0,
        fastCheck: true,
        allowParallel: false // many small files: keep-alive pipelined pool is faster than HEAD per file
      });
      if (!res.skipped) downloadedBytes += res.bytes || 0;
      completed++;
      if (onItemDone) {
        const elapsedSec = Math.max(0.1, (Date.now() - startTime) / 1000);
        const speedMBps = +(downloadedBytes / 1048576 / elapsedSec).toFixed(2);
        onItemDone(completed, total, speedMBps, task);
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, Math.max(1, total)) }, () => worker());
  await Promise.all(workers);
  return { total, downloadedBytes };
}

module.exports = {
  fastDownloadFile,
  runFastPool,
  isFileAlreadyValid
};
