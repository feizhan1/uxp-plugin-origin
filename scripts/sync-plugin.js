#!/usr/bin/env node

// 该脚本用于将本项目的 src/components、src/mock、src/panels 三个目录及其内容
// 同步替换到目标项目的 src 目录下对应的目录。
// 默认目标目录：/Users/feizhan/code/ps-plugin/react-plugin/src
// 可通过命令行参数 --target 覆盖。例如：
//   node scripts/sync-plugin.js --target=/absolute/path/to/target/src

import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { promises as fsp } from 'node:fs'
import process from 'node:process'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// 源项目 src 目录
const SOURCE_ROOT = path.resolve(__dirname, '..', 'src')
// 支持同步的子目录列表
const SYNC_DIRS = ['components', 'mock', 'panels']
// 默认目标 src 目录（可用 --target 覆盖）
const DEFAULT_TARGET_SRC = '/Users/feizhan/code/ps-plugin/react-plugin/src'

/*** 简单解析命令行参数（避免额外依赖） ***/
function parseArgs() {
  const args = process.argv.slice(2)
  const result = { target: DEFAULT_TARGET_SRC, dryRun: false, verbose: false }
  for (const arg of args) {
    if (arg.startsWith('--target=')) {
      result.target = arg.slice('--target='.length)
    } else if (arg === '--dry-run') {
      result.dryRun = true
    } else if (arg === '--verbose') {
      result.verbose = true
    }
  }
  return result
}

async function pathExists(p) {
  try {
    await fsp.stat(p)
    return true
  } catch (err) {
    if (err && err.code === 'ENOENT') return false
    throw err
  }
}

async function ensureDir(p) {
  await fsp.mkdir(p, { recursive: true })
}

async function removeDirIfExists(p) {
  if (await pathExists(p)) {
    await fsp.rm(p, { recursive: true, force: true })
  }
}

async function copyDirRecursive(src, dest, verbose = false) {
  const entries = await fsp.readdir(src, { withFileTypes: true })
  await ensureDir(dest)
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)
    if (entry.isDirectory()) {
      await copyDirRecursive(srcPath, destPath, verbose)
    } else if (entry.isSymbolicLink()) {
      const real = await fsp.readlink(srcPath)
      if (verbose) console.log(`拷贝符号链接: ${srcPath} -> ${destPath} (-> ${real})`)
      await fsp.symlink(real, destPath)
    } else if (entry.isFile()) {
      if (verbose) console.log(`拷贝文件: ${srcPath} -> ${destPath}`)
      await fsp.copyFile(srcPath, destPath)
    }
  }
}

async function main() {
  const { target, dryRun, verbose } = parseArgs()

  console.log('—— 同步工具启动 ——')
  console.log(`源目录: ${SOURCE_ROOT}`)
  console.log(`目标目录: ${target}`)
  if (dryRun) console.log('当前为演练模式（dry-run），不会实际写入。')

  // 校验源目录存在
  if (!(await pathExists(SOURCE_ROOT))) {
    console.error(`错误：源目录不存在: ${SOURCE_ROOT}`)
    process.exit(1)
  }

  // 校验并准备目标 src 目录
  if (!dryRun) {
    await ensureDir(target)
  }

  for (const sub of SYNC_DIRS) {
    const srcDir = path.join(SOURCE_ROOT, sub)
    const destDir = path.join(target, sub)

    if (!(await pathExists(srcDir))) {
      console.warn(`警告：跳过 ${sub}，因为源目录不存在: ${srcDir}`)
      continue
    }

    console.log(`同步目录: ${sub}`)

    if (dryRun) {
      console.log(`[dry-run] 将会删除并重建: ${destDir}`)
      continue
    }

    // 先删除目标目录
    await removeDirIfExists(destDir)
    // 重建并递归拷贝
    await ensureDir(destDir)
    await copyDirRecursive(srcDir, destDir, verbose)
  }

  console.log('—— 同步完成 ——')
}

main().catch((err) => {
  console.error('发生未预期的错误：')
  console.error(err)
  process.exit(1)
}) 