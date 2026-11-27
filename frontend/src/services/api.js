// Thin wrapper around the backend REST API. Every function throws Error(message) on failure,
// so pages can simply show err.message. We never invent a result when the backend/chain fails.

async function request(path, options) {
  let res;
  try {
    res = await fetch(path, options);
  } catch {
    throw new Error("Cannot reach the ChainCert backend. Is it running? (npm start from the project root)");
  }
  let body = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON response */
  }
  if (!res.ok || !body || body.success === false) {
    throw new Error((body && body.error) || `Request failed (HTTP ${res.status})`);
  }
  return body;
}

const json = (data) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});

export const api = {
  health: () => request("/api/health"),
  dashboard: () => request("/api/dashboard"),
  listCertificates: () => request("/api/certificates"),
  getCertificate: (id) => request(`/api/certificates/${encodeURIComponent(id)}`),
  transactions: () => request("/api/blockchain/transactions"),

  issue(fields, file) {
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => form.append(k, v));
    form.append("file", file);
    return request("/api/certificates/issue", { method: "POST", body: form });
  },

  verify(certificateId, file) {
    if (!file) return request("/api/certificates/verify", json({ certificateId }));
    const form = new FormData();
    form.append("certificateId", certificateId);
    form.append("file", file);
    return request("/api/certificates/verify", { method: "POST", body: form });
  },

  revoke: (certificateId) => request("/api/certificates/revoke", json({ certificateId })),
};
