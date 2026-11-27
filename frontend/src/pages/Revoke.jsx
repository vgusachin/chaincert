import { useState } from "react";
import { Link } from "react-router-dom";
import { ShieldOff, Search, AlertTriangle } from "lucide-react";
import { api } from "../services/api.js";
import { Alert, CopyBox, Spinner, StatusBadge } from "../components/ui.jsx";

export default function Revoke() {
  const [id, setId] = useState("");
  const [cert, setCert] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);

  async function lookup(e) {
    e.preventDefault();
    setError("");
    setCert(null);
    setDone(null);
    setConfirming(false);
    if (!id.trim()) return setError("Enter a certificate ID.");
    setBusy(true);
    try {
      const res = await api.getCertificate(id.trim());
      setCert(res.certificate);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    setBusy(true);
    setError("");
    try {
      const res = await api.revoke(cert.certificateId);
      setDone(res);
      setCert({ ...cert, isRevoked: true });
      setConfirming(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Revoke Certificate</h1>
          <p>Revocation is a real blockchain transaction. The original record is kept and simply marked as revoked.</p>
        </div>
      </div>

      <form className="card" onSubmit={lookup}>
        <div className="field">
          <label htmlFor="rid">Certificate ID</label>
          <div className="row">
            <input
              id="rid"
              type="text"
              style={{ flex: 1, minWidth: 220 }}
              value={id}
              onChange={(e) => setId(e.target.value)}
              placeholder="e.g. CC-2026-1A2B3C4D"
              disabled={busy}
              spellCheck={false}
            />
            <button className="btn btn-secondary" type="submit" disabled={busy}>
              <Search size={16} /> Find certificate
            </button>
          </div>
        </div>
      </form>

      {error && <Alert kind="error">{error}</Alert>}

      {cert && (
        <div className="card">
          <h2 className="card-title">Certificate found</h2>
          <dl className="kv">
            <dt>Certificate ID</dt><dd className="mono">{cert.certificateId}</dd>
            <dt>Student</dt><dd>{cert.studentName} ({cert.studentId})</dd>
            <dt>Course</dt><dd>{cert.courseName}</dd>
            <dt>Issue date</dt><dd>{cert.issueDate}</dd>
            <dt>Status</dt><dd><StatusBadge revoked={cert.isRevoked} /></dd>
          </dl>

          {!cert.isRevoked && !confirming && (
            <div style={{ marginTop: 16 }}>
              <button className="btn btn-danger" onClick={() => setConfirming(true)}>
                <ShieldOff size={16} /> Revoke this certificate
              </button>
            </div>
          )}

          {confirming && (
            <div style={{ marginTop: 16 }}>
              <Alert kind="warn">
                <strong>Confirm revocation.</strong> This sends a transaction to the blockchain and cannot be undone. The
                certificate will verify as REVOKED from now on.
              </Alert>
              <div className="btn-row" style={{ marginTop: 12 }}>
                <button className="btn btn-danger" onClick={revoke} disabled={busy}>
                  {busy ? <><Spinner /> Waiting for confirmation...</> : <><AlertTriangle size={16} /> Yes, revoke it</>}
                </button>
                <button className="btn btn-secondary" onClick={() => setConfirming(false)} disabled={busy}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      )}

      {done && (
        <div className="card">
          <Alert kind="ok"><strong>Certificate revoked.</strong> {done.message}</Alert>
          <dl className="kv" style={{ marginTop: 14 }}>
            <dt>Revocation tx hash</dt><dd><CopyBox value={done.transaction.hash} /></dd>
            <dt>Block number</dt><dd>#{done.transaction.blockNumber}</dd>
            <dt>Status</dt><dd><span className="badge green">{done.transaction.status.toUpperCase()}</span></dd>
          </dl>
          <div style={{ marginTop: 14 }}>
            <Link className="btn btn-primary" to={`/verify?id=${done.certificateId}`}>Verify it now - should say REVOKED</Link>
          </div>
        </div>
      )}
    </div>
  );
}
