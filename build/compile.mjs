import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const base = path.join(root, 'imgui-base');
const cacheRoot = path.join(root, '.imgui-cache');
const sourceExts = new Set(['.cpp', '.h']);
const fixedBackend = ['web.cpp', 'imgui/imgui.cpp', 'imgui/imgui_draw.cpp', 'imgui/imgui_tables.cpp', 'imgui/imgui_widgets.cpp', 'imgui/imgui_impl_opengl3.cpp'];
const compilerArgs = ['-std=c++20', '-O1', '-Iimgui', '-DIMGUI_IMPL_OPENGL_ES2', '-Wno-nontrivial-memcall', '-c'];
const buildTimeoutMs = 120000;

const sha = (value) => crypto.createHash('sha256').update(value).digest('hex');
const safeId = (id) => String(id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'demo';
const safePath = (p) => {
  const normalized = path.posix.normalize(String(p || '').replace(/\\/g, '/')).replace(/^\/+/, '');
  if (!normalized || normalized === '.' || normalized.includes('..') || normalized.startsWith('.')) throw new Error(`Caminho inválido: ${p}`);
  return normalized;
};

async function exists(file) { try { await fs.access(file); return true; } catch { return false; } }
async function readJson(file, fallback) { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return fallback; } }
async function writeJson(file, value) { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file, JSON.stringify(value, null, 2)); }
async function removeRecursive(target) {
  if (!await exists(target)) return;
  const entries = await fs.readdir(target);
  for (const entry of entries) {
    const full = path.join(target, entry);
    const info = await fs.lstat(full);
    if (info.isDirectory()) await removeRecursive(full);
    else await fs.unlink(full);
  }
  await fs.rmdir(target);
}
async function copyRecursive(source, target) {
  const info = await fs.lstat(source);
  if (info.isDirectory()) {
    await fs.mkdir(target, { recursive: true });
    for (const entry of await fs.readdir(source)) await copyRecursive(path.join(source, entry), path.join(target, entry));
  } else await fs.copyFile(source, target);
}

function commandFor(cwd, args) {
  const emxx = process.env.EMXX || 'em++';
  return {
    cmd: emxx,
    args,
    cwd,
    env: { ...process.env, HOME: cwd, NO_PROXY: '*', no_proxy: '*', http_proxy: '', https_proxy: '' },
  };
}

async function run(command, timeoutMs = buildTimeoutMs) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(command.cmd, command.args, { cwd: command.cwd, env: command.env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = ''; let stderr = ''; let timedOut = false;
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeoutMs);
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      resolve({ code: code ?? 1, signal, stdout, stderr, timedOut, durationMs: Date.now() - started });
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      resolve({ code: 127, signal: null, stdout, stderr: `${stderr}\n${error.message}`, timedOut, durationMs: Date.now() - started });
    });
  });
}

async function hasEmxx() {
  const check = await run(commandFor(root, ['--version']), 3000);
  if (check.code === 0) return { mode: 'local', version: (check.stdout || check.stderr).trim().split('\n')[0] };
  if (process.env.EMSCRIPTEN_IMAGE && await exists('/usr/bin/docker')) return { mode: 'docker', version: process.env.EMSCRIPTEN_IMAGE };
  return null;
}

function dockerCommand(work, args, cache = path.join(root, '.imgui-cache'), artifact = null) {
  const image = process.env.EMSCRIPTEN_IMAGE || 'emscripten/emsdk:3.1.74';
  const volumes = ['-v', `${work}:/work`, '-v', `${cache}:/cache`];
  if (artifact) volumes.push('-v', `${artifact}:/artifact`);
  return { cmd: 'docker', cwd: root, args: ['run', '--rm', '--network=none', '--memory=1g', '--cpus=2', ...volumes, '-w', '/work', image, 'em++', ...args], env: { ...process.env } };
}

function parseDiagnostics(text) {
  const diagnostics = [];
  const re = /(?:^|\n)([^:\n]+):(\d+)(?::(\d+))?:\s*(?:fatal error|error|warning):\s*(.+)/g;
  let match;
  while ((match = re.exec(text))) diagnostics.push({ file: match[1], line: Number(match[2]), column: Number(match[3] || 1), severity: /warning/i.test(match[0]) ? 'warning' : 'error', message: match[4].trim() });
  return diagnostics;
}

export async function compileProject({ projectId, files }) {
  const id = safeId(projectId);
  const toolchain = await hasEmxx();
  if (!toolchain) return { ok: false, code: 'EMSCRIPTEN_UNAVAILABLE', message: 'Emscripten não está disponível neste ambiente. Configure em++ ou EMSCRIPTEN_IMAGE para ativar a compilação real.', diagnostics: [], reused: 0, compiled: 0 };

  const work = path.join(root, '.compile-work', id);
  const cache = path.join(cacheRoot, id);
  const artifact = path.join(root, 'public', 'preview', id);
  await removeRecursive(work);
  await fs.mkdir(work, { recursive: true });
  await fs.mkdir(cache, { recursive: true });
  await fs.mkdir(artifact, { recursive: true });

  await copyRecursive(path.join(base, 'imgui'), path.join(work, 'imgui'));
  for (const rel of fixedBackend) {
    const src = path.join(base, rel); const dst = path.join(work, rel);
    await fs.mkdir(path.dirname(dst), { recursive: true }); await fs.copyFile(src, dst);
  }
  const userCpp = [];
  for (const [raw, content] of Object.entries(files || {})) {
    const rel = safePath(raw);
    if (rel.startsWith('imgui/') || rel === 'web.cpp') continue;
    const dst = path.join(work, rel);
    await fs.mkdir(path.dirname(dst), { recursive: true }); await fs.writeFile(dst, String(content ?? ''));
    if (path.extname(rel) === '.cpp') userCpp.push(rel);
  }
  if (!userCpp.length) return { ok: false, code: 'MISSING_ENTRY', message: 'O projeto precisa conter pelo menos um arquivo .cpp com void RenderOlarMundo().', diagnostics: [], reused: 0, compiled: 0 };

  const allCpp = [...fixedBackend, ...userCpp.filter((f) => !fixedBackend.includes(f))];
  const state = await readJson(path.join(cache, 'manifest.json'), { objects: {} });
  const compilerKey = toolchain.version;
  const objects = []; let reused = 0; let compiled = 0; let combined = '';
  for (const rel of allCpp) {
    const src = path.join(work, rel); const content = await fs.readFile(src);
    const key = sha(`${compilerKey}\0${compilerArgs.join(' ')}\0${rel}\0${content.toString('base64')}`);
    const objName = `${sha(rel).slice(0, 12)}.o`; const obj = path.join(cache, objName);
    const previous = state.objects[rel];
    if (previous?.key === key && await exists(obj)) { reused++; objects.push(obj); combined += `${rel} ${key}\n`; continue; }
    const args = [...compilerArgs, rel, '-o', `/cache/${objName}`];
    const result = toolchain.mode === 'docker' ? await run(dockerCommand(work, args, cache), buildTimeoutMs) : await run(commandFor(work, [...compilerArgs, rel, '-o', obj]), buildTimeoutMs);
    combined += `${rel} ${key}\n`;
    if (result.code !== 0) return { ok: false, code: result.timedOut ? 'TIMEOUT' : 'COMPILE_ERROR', message: result.timedOut ? 'A compilação excedeu o limite de 120 segundos.' : 'A compilação falhou.', diagnostics: parseDiagnostics(`${result.stdout}\n${result.stderr}`), raw: `${result.stdout}\n${result.stderr}`, reused, compiled };
    if (toolchain.mode === 'docker') await fs.copyFile(path.join(work, 'cache', objName), obj).catch(() => {});
    state.objects[rel] = { key, object: objName }; compiled++; objects.push(obj);
  }
  state.compiler = compilerKey; state.lastSourceSignature = sha(combined); await writeJson(path.join(cache, 'manifest.json'), state);

  const linkArgs = [...objects, '-o', path.join(artifact, 'index.html'), '--shell-file', path.join(work, 'shell.html'), '-s', 'ALLOW_MEMORY_GROWTH=1', '-s', 'ENVIRONMENT=web', '-s', 'NO_EXIT_RUNTIME=1', '-s', 'MIN_WEBGL_VERSION=1', '-s', 'MAX_WEBGL_VERSION=1'];
  await fs.writeFile(path.join(work, 'shell.html'), '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#10151f"><div id="boot-status" style="position:fixed;z-index:10;left:8px;top:8px;padding:5px 8px;background:#162233;color:#91a8bd;font:12px monospace;white-space:pre-wrap;max-width:90vw">WASM: carregando...</div><canvas id="canvas" tabindex="0" autofocus style="display:block;width:100vw;height:100vh;touch-action:none"></canvas><script>var boot=document.getElementById("boot-status");var Module={canvas:document.getElementById("canvas"),onRuntimeInitialized:function(){boot.textContent="WASM: runtime inicializado";},onAbort:function(reason){boot.textContent="WASM abortado: "+reason;},printErr:function(text){boot.textContent="WASM: "+text;}};window.addEventListener("error",function(event){boot.textContent="JS: "+event.message;});</script>{{{ SCRIPT }}}');
  const link = toolchain.mode === 'docker' ? await run(dockerCommand(work, [...objects.map((o) => `/cache/${path.basename(o)}`), '-o', '/artifact/index.html', '--shell-file', '/work/shell.html', '-s', 'ALLOW_MEMORY_GROWTH=1', '-s', 'ENVIRONMENT=web', '-s', 'NO_EXIT_RUNTIME=1', '-s', 'MIN_WEBGL_VERSION=1', '-s', 'MAX_WEBGL_VERSION=1'], cache, artifact), buildTimeoutMs) : await run(commandFor(work, linkArgs), buildTimeoutMs);
  if (link.code !== 0) return { ok: false, code: link.timedOut ? 'TIMEOUT' : 'LINK_ERROR', message: link.timedOut ? 'O link excedeu o limite de 120 segundos.' : 'O link do WebAssembly falhou.', diagnostics: parseDiagnostics(`${link.stdout}\n${link.stderr}`), raw: `${link.stdout}\n${link.stderr}`, reused, compiled };
  const filesOut = await fs.readdir(artifact);
  const buildId = sha(`${id}:${state.lastSourceSignature}:${Date.now()}`).slice(0, 16);
  await writeJson(path.join(artifact, 'build.json'), { buildId, sourceSignature: state.lastSourceSignature, files: filesOut, toolchain });
  return { ok: true, buildId, sourceSignature: state.lastSourceSignature, reused, compiled, toolchain, diagnostics: [], preview: `/preview/${id}/index.html?build=${buildId}` };
}

export { safeId, safePath, readJson, writeJson, exists, root };
