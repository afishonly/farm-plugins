#!/usr/bin/env node
/**
 * 生成插件仓库清单与安装包。
 *
 * 用法：node scripts/build-repo.js
 * 产物：
 *   packages/<id>-<version>.tar.gz   插件安装包（根目录含 plugin.json / index.js）
 *   plugins.json                      仓库清单（供面板插件更新器读取）
 *
 * 安装包只含运行时需要的文件（排除 host-patch/、test/、README）。
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const PACKAGES_DIR = path.join(ROOT, 'packages');
const PLUGINS = ['pet-travel', 'pet-travel-generic', 'solar-calendar', 'qiongniang', 'kaiye-daji', 'baodan-jihua', 'canting-xiangju'];
const RUNTIME_FILES = [
    'plugin.json',
    'index.js',
    'provider.js',
    'routes.js',
    'service.js',
    'automation.js',
    'travel-client.js',
    'proto',
    'frontend',
    'data',
];

function sha256Hex(file) {
    return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function main() {
    fs.mkdirSync(PACKAGES_DIR, { recursive: true });
    const entries = [];
    for (const id of PLUGINS) {
        const dir = path.join(ROOT, id);
        const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'plugin.json'), 'utf8'));
        const version = String(manifest.version || '0.0.0');
        const pkgName = `${id}-${version}.tar.gz`;
        const pkgPath = path.join(PACKAGES_DIR, pkgName);
        // 打包：只含运行时文件，根目录即插件根。
        const staging = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'farm-plugin-pkg-'));
        const pkgRoot = path.join(staging, id);
        fs.mkdirSync(pkgRoot, { recursive: true });
        for (const name of RUNTIME_FILES) {
            const src = path.join(dir, name);
            if (!fs.existsSync(src)) continue;
            const dst = path.join(pkgRoot, name);
            fs.cpSync(src, dst, { recursive: true });
        }
        execFileSync('tar', ['-czf', pkgPath, '-C', staging, id], { stdio: 'inherit' });
        fs.rmSync(staging, { recursive: true, force: true });
        const stat = fs.statSync(pkgPath);
        entries.push({
            id,
            name: manifest.name || id,
            version,
            package: `packages/${pkgName}`,
            sha256: sha256Hex(pkgPath),
            size: stat.size,
            notes: manifest.windowText || '',
            publishedAt: Date.now(),
        });
        console.log(`built ${pkgName} (${stat.size} bytes, sha256 ${entries[entries.length - 1].sha256.slice(0, 12)}…)`);
    }
    const manifestOut = { plugins: entries };
    fs.writeFileSync(path.join(ROOT, 'plugins.json'), JSON.stringify(manifestOut, null, 2) + '\n');
    console.log('wrote plugins.json');
}

main();
