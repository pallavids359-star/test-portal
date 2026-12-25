// Talks to the Node backend.
export async function api(url, body, opt = {}) {
  const form = body instanceof FormData;
  let r;
  try {
    r = await fetch('/api' + url, {
      method: opt.method || (body === undefined ? 'GET' : 'POST'),
      headers: { 'X-CBT': '1', ...(body !== undefined && !form ? { 'Content-Type': 'application/json' } : {}), ...opt.headers },
      body: body === undefined ? undefined : form ? body : JSON.stringify(body)
    });
  } catch {
    throw Object.assign(new Error('The server cannot be reached. Check the network cable or Wi-Fi.'), { net: true });
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong. Try again.'), { status: r.status, rows: j.rows });
  return j;
}
export const toast = text => dispatchEvent(new CustomEvent('cbt-toast', { detail: text }));
// Shows an error. When the login has ended, the app goes back to the sign-in page.
export const fail = e => { if (e.status === 401) dispatchEvent(new Event('cbt-signed-out')); toast(e.message); };
