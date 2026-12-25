// ============================================================================
// Cloudflare Pages Function — PROXY tới Apps Script
// File này đặt tại: functions/api.js  → xử lý mọi request tới đường dẫn /api
//
// Vai trò: trình duyệt nhân viên chỉ gọi tới chính domain Cloudflare (/api),
// KHÔNG chạm tới script.google.com. Function này (chạy trên máy chủ Cloudflare,
// ngoài mạng ngân hàng) mới gọi sang Apps Script. Nhờ vậy vượt được chặn.
//
// GET  /api?action=getSlotCounts&segment=Mass   → đọc lịch slot
// GET  /api?action=checkToken&token=MB-XXXX     → kiểm tra token
// POST /api  (body JSON {action:'submit', formData:{...}}) → ghi đăng ký
// ============================================================================

// >>> Dán đúng exec URL của web app Apps Script vào đây <<<
// (URL này KHÔNG lộ ra trình duyệt nhân viên — chỉ nằm ở phía máy chủ Cloudflare)
const EXEC_URL = 'https://script.google.com/macros/s/AKfycbyaHI-88Pfr_4s1_oaJUgnQQFCov0fGlYh4wJvJJa1ZFhbOrZPzsjvA3OQ_v_sVEbxygQ/exec';

export async function onRequest(context) {
  const { request } = context;
  const method = request.method.toUpperCase();

  try {
    if (method === 'GET') {
      const url = new URL(request.url);
      // chuyển tiếp nguyên query string (?action=...&segment=...) sang Apps Script
      const target = EXEC_URL + url.search;
      const upstream = await fetch(target, { method: 'GET', redirect: 'follow' });
      return passthrough(upstream);
    }

    if (method === 'POST') {
      const bodyText = await request.text();
      const upstream = await fetch(EXEC_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // tránh preflight phía Apps Script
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

// Trả lại nguyên văn JSON từ Apps Script cho trình duyệt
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
