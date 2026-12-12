// دالة Netlify: تستلم رد الضيف وترسله لبوت التليگرام.
// التوكن يبقى بمتغيرات البيئة فقط (مو بالصفحة ولا بـ GitHub).
const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  body: JSON.stringify(body),
});

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { ok: false, error: 'method_not_allowed' });

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return json(500, { ok: false, error: 'not_configured' });

  // اختياري: حصر الطلبات بموقعك فقط (مثال: https://yoursite.netlify.app)
  const allowed = process.env.ALLOWED_ORIGIN;
  const origin = event.headers.origin || event.headers.Origin;
  if (allowed && origin && origin !== allowed) return json(403, { ok: false, error: 'forbidden' });

  if ((event.body || '').length > 2000) return json(413, { ok: false, error: 'too_large' });
  let data;
  try { data = JSON.parse(event.body || '{}'); } catch { return json(400, { ok: false, error: 'bad_json' }); }

  if (data.website) return json(200, { ok: true });   // honeypot: البوتات تعبّيه، تجاهلها بصمت

  const name = String(data.name ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  const status = data.status;
  if (name.length < 2 || name.length > 80 || (status !== 'yes' && status !== 'no')) {
    return json(400, { ok: false, error: 'invalid_input' });
  }

  const when = new Intl.DateTimeFormat('ar-IQ', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Baghdad' }).format(new Date());
  // نص عادي بدون parse_mode حتى ما ينحقن أي تنسيق من اسم الضيف
  const text = status === 'yes'
    ? `✅ تأكيد حضور\nالاسم: ${name}\nالرد: سيحضر\n${when}`
    : `❌ اعتذار عن الحضور\nالاسم: ${name}\nالرد: يعتذر\n${when}`;

  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
    if (!r.ok) return json(502, { ok: false, error: 'telegram_failed' });
    return json(200, { ok: true });
  } catch {
    return json(502, { ok: false, error: 'telegram_unreachable' });
  }
};
