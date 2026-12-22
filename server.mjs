import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { compileProject, safeId, safePath, readJson, writeJson, root } from './build/compile.mjs';

const PORT = Number(process.env.PORT || 3000);
const publicDir = path.join(root, 'public');
const projectsDir = path.join(root, '.projects');
const maxBody = 6 * 1024 * 1024;
const defaultFiles = {
  'menu.cpp': '#include "imgui.h"\n\nvoid RenderOlarMundo() {\n    ImGui::Begin("OlarMundo");\n    ImGui::Text("Funcionando");\n    ImGui::End();\n}\n',
  'README.md': '# OlarMundo\\n\\nEdite menu.cpp e clique em Executar. O runtime é Dear ImGui oficial compilado via Emscripten.',
};

const send = (res, status, data, type = 'application/json; charset=utf-8') => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }); res.end(type.startsWith('application/json') && !Buffer.isBuffer(data) ? JSON.stringify(data) : data); };
const parseJson = async (req) => { let body = ''; for await (const chunk of req) { body += chunk; if (body.length > maxBody) throw new Error('Payload excede o limite.'); } return body ? JSON.parse(body) : {}; };
const projectPath = (id) => path.join(projectsDir, safeId(id), 'files.json');
async function loadFiles(id) { return readJson(projectPath(id), defaultFiles); }
async function saveFiles(id, files) {
  const normalized = {};
  for (const [name, content] of Object.entries(files || {})) { const safe = safePath(name); if (safe.length > 240) throw new Error('Nome de arquivo longo demais.'); if (String(content).length > 1_500_000) throw new Error(`Arquivo grande demais: ${safe}`); normalized[safe] = String(content); }
  if (!Object.keys(normalized).some((name) => name.toLowerCase().endsWith('.cpp'))) throw new Error('O projeto precisa conter pelo menos um arquivo .cpp.');
  await writeJson(projectPath(id), normalized); return normalized;
}
async function serveStatic(req, res, pathname) {
  const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\//, '');
  const file = path.resolve(publicDir, rel);
  if (!file.startsWith(publicDir) || !(await fs.stat(file).catch(() => null))) return false;
  const ext = path.extname(file); const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
  send(res, 200, await fs.readFile(file), types[ext] || 'application/octet-stream'); return true;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`); const pathname = url.pathname;
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS' }); return res.end(); }
    if (pathname === '/api/health' && req.method === 'GET') return send(res, 200, { ok: true, service: 'dear-imgui-studio' });
    if (pathname === '/api/project' && req.method === 'GET') { const id = safeId(url.searchParams.get('id') || 'demo'); return send(res, 200, { projectId: id, files: await loadFiles(id) }); }
    if (pathname === '/api/files' && req.method === 'PUT') { const data = await parseJson(req); const files = await saveFiles(data.projectId || 'demo', data.files); return send(res, 200, { ok: true, files }); }
    if (pathname === '/api/files/rename' && req.method === 'POST') { const data = await parseJson(req); const files = await loadFiles(data.projectId || 'demo'); const from = safePath(data.from); const to = safePath(data.to); if (!files[from]) throw new Error('Arquivo de origem não encontrado.'); if (files[to]) throw new Error('Já existe um arquivo com esse nome.'); files[to] = files[from]; delete files[from]; return send(res, 200, { ok: true, files }); }
    if (pathname === '/api/files' && req.method === 'DELETE') { const id = safeId(url.searchParams.get('id') || 'demo'); const name = safePath(url.searchParams.get('name')); const files = await loadFiles(id); const cppCount = Object.keys(files).filter((file) => file.toLowerCase().endsWith('.cpp')).length; if (name.toLowerCase().endsWith('.cpp') && cppCount <= 1) throw new Error('O projeto precisa manter pelo menos um arquivo .cpp.'); delete files[name]; await saveFiles(id, files); return send(res, 200, { ok: true, files }); }
    if (pathname === '/api/upload' && req.method === 'POST') {
      const data = await parseJson(req); const id = data.projectId || 'demo'; const name = safePath(data.name); const files = await loadFiles(id);
      if (name.toLowerCase().endsWith('.zip')) return send(res, 400, { ok: false, message: 'ZIP recebido. Extração deve ser feita pelo worker Emscripten no próximo build; envie arquivos .cpp/.h individualmente para edição imediata.' });
      files[name] = Buffer.from(String(data.contentBase64 || ''), 'base64').toString('utf8'); await saveFiles(id, files); return send(res, 200, { ok: true, name, files });
    }
    if (pathname === '/api/compile' && req.method === 'POST') {
      const data = await parseJson(req); const id = data.projectId || 'demo'; const files = await saveFiles(id, data.files || await loadFiles(id)); const result = await compileProject({ projectId: id, files });
      await writeJson(path.join(projectsDir, safeId(id), 'last-build.json'), result); return send(res, result.ok ? 200 : 422, result);
    }
    if (pathname === '/api/status' && req.method === 'GET') { const id = safeId(url.searchParams.get('id') || 'demo'); return send(res, 200, await readJson(path.join(projectsDir, id, 'last-build.json'), { ok: false, message: 'Nenhum build executado ainda.' })); }
    if (pathname.startsWith('/preview/')) return serveStatic(req, res, pathname);
    if (await serveStatic(req, res, pathname)) return;
    send(res, 404, { error: 'Not found' });
  } catch (error) { send(res, 400, { ok: false, code: 'REQUEST_ERROR', message: error.message }); }
});
await fs.mkdir(projectsDir, { recursive: true });
server.listen(PORT, '0.0.0.0', () => console.log(`Dear ImGui Studio listening on ${PORT}`));
