export function shorten(value, head = 10, tail = 8) {
  if (!value) return "-";
  const s = String(value);
  return s.length <= head + tail + 3 ? s : `${s.slice(0, head)}...${s.slice(-tail)}`;
}

export function formatTimestamp(unixSeconds) {
  if (!unixSeconds) return "-";
  return new Date(unixSeconds * 1000).toLocaleString();
}

export function verifyUrl(certificateId) {
  return `${window.location.origin}/verify?id=${encodeURIComponent(certificateId)}`;
}

/** SHA-256 of a File using the browser's Web Crypto API (same result as the backend). */
export async function sha256File(file) {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function today() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}
