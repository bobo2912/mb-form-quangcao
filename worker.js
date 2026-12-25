// ============================================================================
// Cloudflare Worker — PROXY tới Apps Script + phục vụ file tĩnh
// Dùng cho chế độ "Workers" (lệnh `npx wrangler deploy`).
//
//  - Mọi request /api  → proxy sang Apps Script (ẩn URL Google khỏi trình duyệt)
//  - Mọi request khác  → trả file tĩnh trong thư mục public/ (index.html, ...)
//
// Cấu hình ở wrangler.jsonc (main = worker.js, assets.directory = ./public)
// ============================================================================

// >>> exec URL của web app Apps Script (chỉ nằm phía máy chủ, trình duyệt không thấy) <<<
const EXEC_URL = 'https://script.google.com/macros/s/AKfycbwMtvn8nnISuTL2Io_VpxmGj__Uc40QQkzOufFSx5L6jZV-DxmkkBl495UFBfvApiF2/exec';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // ----- Định tuyến /api -> Apps Script -----
    if (url.pathname === '/api') {
      try {
        if (request.method === 'GET') {
          const target = EXEC_URL + url.search; // giữ nguyên ?action=...&segment=...
          const upstream = await fetch(target, { method: 'GET', redirect: 'follow' });
          return passthrough(upstream);
        }
        if (request.method === 'POST') {
          const bodyText = await request.text();
          const upstream = await fetch(EXEC_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: bodyText,
            redirect: 'follow'
          });
          return passthrough(upstream);
        }
        return json({ status: 'error', message: 'Method not allowed' }, 405);
      } catch (err) {
        return json({ status: 'error', message: 'Proxy error: ' + err.message }, 502);
      }
    }

    // ----- Còn lại: trả file tĩnh trong public/ -----
    return env.ASSETS.fetch(request);
  }
};

async function passthrough(upstream) {
  const text = await upstream.text();
  return new Response(text, {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}
