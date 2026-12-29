#!/usr/bin/env node
/**
 * 把朗读资源（chotu-tts-web 的模型 / 词表 / 音色 / wasm）落到 public/tts/<version>/。
 *
 * 这些文件不进 git：本地开发先跑一次 `pnpm tts:fetch`，Docker 构建在独立层里自动执行。
 * 资源路径带版本号、内容由清单里的 sha256 锁定，所以客户端可以按 immutable 长缓存；
 * 已存在且哈希一致的文件直接跳过，脚本可以反复执行。
 *
 * 升级 chotu-tts-web 或换资源时：内容变了就 bump version 并更新清单，否则旧客户端会继续用缓存。
 */
import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const OUT_ROOT = resolve(ROOT, 'public', 'tts')
const PACKAGE_DIR = resolve(ROOT, 'node_modules', 'chotu-tts-web')
const FETCH_TIMEOUT_MS = 60_000
const FETCH_RETRIES = 3

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

async function readIfValid(path, expectedSha) {
  try {
    const bytes = await readFile(path)
    return sha256(bytes) === expectedSha ? bytes : null
  } catch (error) {
    if (error?.code === 'ENOENT') return null
    throw error
  }
}

async function fetchRemote(url) {
  let lastError
  for (let attempt = 1; attempt <= FETCH_RETRIES; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return Buffer.from(await res.arrayBuffer())
    } catch (error) {
      lastError = error
      if (attempt < FETCH_RETRIES) await new Promise(done => setTimeout(done, attempt * 1000))
    }
  }
  throw new Error(`${url} 下载失败：${lastError?.message ?? lastError}`)
}

async function loadEntry(entry) {
  if (entry.fromPackage) {
    try {
      return await readFile(join(PACKAGE_DIR, entry.fromPackage))
    } catch (error) {
      if (error?.code === 'ENOENT') throw new Error(`node_modules 里没有 chotu-tts-web/${entry.fromPackage}，先执行 pnpm install`)
      throw error
    }
  }
  return await fetchRemote(entry.url)
}

async function main() {
  const manifest = JSON.parse(await readFile(join(HERE, 'tts-assets.json'), 'utf8'))
  const outDir = join(OUT_ROOT, manifest.version)

  let downloaded = 0
  let cached = 0
  for (const entry of manifest.files) {
    const target = join(outDir, entry.path)
    // 已落地且哈希一致：跳过，保证 Docker 重建 / 本地重复执行不重复下载
    if (await readIfValid(target, entry.sha256)) {
      cached += 1
      continue
    }
    const bytes = await loadEntry(entry)
    const actualSha = sha256(bytes)
    if (bytes.length !== entry.bytes || actualSha !== entry.sha256) {
      throw new Error(
        `${entry.path} 校验失败：清单要求 ${entry.bytes} bytes / ${entry.sha256}，实际 ${bytes.length} bytes / ${actualSha}。`
        + ' 资源或 chotu-tts-web 版本变了的话，请更新 scripts/tts-assets.json 的版本号和校验值。',
      )
    }
    await mkdir(dirname(target), { recursive: true })
    // 先写临时文件再 rename，避免半截文件被当成已缓存
    const tmp = `${target}.${process.pid}.tmp`
    await writeFile(tmp, bytes)
    await rename(tmp, target)
    downloaded += 1
    console.log(`[tts-assets] ↓ ${entry.path} (${Math.max(1, Math.round(bytes.length / 1024))} KB)`)
  }

  // 只保留当前版本的目录，旧版本顺手清掉
  for (const name of await readdir(OUT_ROOT)) {
    if (name === manifest.version) continue
    const full = join(OUT_ROOT, name)
    if (/^v[\w.-]+$/.test(name) && (await stat(full)).isDirectory()) {
      await rm(full, { recursive: true, force: true })
      console.log(`[tts-assets] - 移除旧版本 ${name}`)
    }
  }

  console.log(`[tts-assets] ${manifest.version} 就绪（下载 ${downloaded}，命中 ${cached}）→ ${relative(ROOT, outDir)}`)
}

main().catch((error) => {
  console.error(`[tts-assets] ${error?.message ?? error}`)
  process.exitCode = 1
})
