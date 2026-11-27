import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { api } from "../services/api.js";
import { Alert, Spinner, StatusBadge } from "../components/ui.jsx";
import { formatTimestamp, shorten } from "../utils/format.js";

export default function Records() {
  const [certs, setCerts] = useState([]);
  const [txs, setTxs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [c, t] = await Promise.all([api.listCertificates(), api.transactions()]);
      setCerts(c.certificates);
      setTxs(t.transactions);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return certs;
    return certs.filter((c) =>
      [c.certificateId, c.studentName, c.studentId, c.courseName].some((v) => v.toLowerCase().includes(q))
    );
  }, [certs, query]);

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Records</h1>
          <p>Every certificate and transaction below is read from the smart contract and its event log.</p>
        </div>
        <button className="btn btn-secondary" onClick={load} disabled={loading}>
          {loading ? <Spinner dark /> : <RefreshCw size={16} />} Refresh
        </button>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <div className="card">
        <div className="row spread" style={{ marginBottom: 12 }}>
          <h2>Certificates ({certs.length})</h2>
          <input
            type="text"
            placeholder="Search name, ID, course..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ minWidth: 240 }}
          />
        </div>
        {filtered.length === 0 ? (
          <div className="empty">{loading ? "Loading..." : "No certificates found."}</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Certificate ID</th><th>Student</th><th>Course</th><th>Issued</th><th>Block</th><th>Status</th><th /></tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.certificateId}>
                    <td className="mono">{c.certificateId}</td>
                    <td>{c.studentName}<div className="small muted">{c.studentId}</div></td>
                    <td>{c.courseName}</td>
                    <td>{c.issueDate}</td>
                    <td>{c.blockNumber != null ? `#${c.blockNumber}` : "-"}</td>
                    <td><StatusBadge revoked={c.isRevoked} /></td>
                    <td><Link className="btn btn-secondary btn-small" to={`/verify?id=${c.certificateId}`}>Verify</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h2 className="card-title">Blockchain transactions ({txs.length})</h2>
        {txs.length === 0 ? (
          <div className="empty">{loading ? "Loading..." : "No transactions yet."}</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Type</th><th>Certificate</th><th>Transaction hash</th><th>Block</th><th>Time</th><th>Status</th></tr>
              </thead>
              <tbody>
                {txs.map((t) => (
                  <tr key={t.transactionHash}>
                    <td><span className={`badge ${t.type === "ISSUED" ? "blue" : "red"}`}>{t.type}</span></td>
                    <td className="mono">{t.certificateId}</td>
                    <td className="mono" title={t.transactionHash}>{shorten(t.transactionHash, 14, 10)}</td>
                    <td>#{t.blockNumber}</td>
                    <td>{formatTimestamp(t.timestamp)}</td>
                    <td><span className="badge green">CONFIRMED</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
