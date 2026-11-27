import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Award, BadgeCheck, ShieldOff, RefreshCw, FilePlus2, ScanSearch, Database, Wallet, Boxes, Link2 } from "lucide-react";
import { api } from "../services/api.js";
import { Alert, Spinner, StatusBadge } from "../components/ui.jsx";
import { formatTimestamp, shorten } from "../utils/format.js";

function Stat({ icon: Icon, value, label, bg, color }) {
  return (
    <div className="card stat">
      <div className="stat-icon" style={{ background: bg, color }}>
        <Icon size={22} />
      </div>
      <div>
        <div className="stat-value">{value}</div>
        <div className="stat-label">{label}</div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api.dashboard());
    } catch (e) {
      setError(e.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const net = data?.network;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Issuer Dashboard</h1>
          <p>Live numbers read directly from the CertificateRegistry smart contract.</p>
        </div>
        <button className="btn btn-secondary" onClick={load} disabled={loading}>
          {loading ? <Spinner dark /> : <RefreshCw size={16} />} Refresh
        </button>
      </div>

      {error && (
        <Alert kind="error">
          {error}
          <div className="small" style={{ marginTop: 4 }}>
            Start everything with <code>npm start</code>, or see the README "Common errors" section.
          </div>
        </Alert>
      )}

      {loading && !data && !error && (
        <div className="card row">
          <Spinner dark /> Loading blockchain data...
        </div>
      )}

      {data && (
        <>
          <div className="grid cols-3">
            <Stat icon={Award} value={data.stats.total} label="Total certificates issued" bg="var(--purple-soft)" color="var(--purple)" />
            <Stat icon={BadgeCheck} value={data.stats.valid} label="Valid certificates" bg="var(--green-bg)" color="var(--green)" />
            <Stat icon={ShieldOff} value={data.stats.revoked} label="Revoked certificates" bg="var(--red-bg)" color="var(--red)" />
          </div>

          <div className="card">
            <h2 className="card-title">Quick actions</h2>
            <div className="btn-row">
              <Link className="btn btn-primary" to="/issue"><FilePlus2 size={16} /> Issue Certificate</Link>
              <Link className="btn btn-secondary" to="/verify"><ScanSearch size={16} /> Verify Certificate</Link>
              <Link className="btn btn-secondary" to="/records"><Database size={16} /> View Records</Link>
            </div>
          </div>

          <div className="grid cols-2">
            <div className="card">
              <h2 className="card-title">Recent certificates</h2>
              {data.recentCertificates.length === 0 ? (
                <div className="empty">No certificates issued yet. Issue your first one!</div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>ID</th><th>Student</th><th>Course</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {data.recentCertificates.map((c) => (
                        <tr key={c.certificateId}>
                          <td><Link to={`/verify?id=${c.certificateId}`} className="mono">{c.certificateId}</Link></td>
                          <td>{c.studentName}</td>
                          <td>{c.courseName}</td>
                          <td><StatusBadge revoked={c.isRevoked} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="stack">
              <div className="card">
                <h2 className="card-title"><Boxes size={18} /> Blockchain network</h2>
                <dl className="kv">
                  <dt>Status</dt>
                  <dd><span className={`pulse-dot${net.connected ? "" : " off"}`} /> {net.connected ? "Connected" : "Offline"}</dd>
                  <dt>Network</dt><dd>{net.networkName}</dd>
                  <dt>Chain ID</dt><dd>{net.chainId}</dd>
                  <dt>Latest block</dt><dd>#{net.blockNumber}</dd>
                  <dt>Contract</dt><dd className="mono">{shorten(net.contractAddress, 10, 8)}</dd>
                </dl>
              </div>
              <div className="card">
                <h2 className="card-title"><Wallet size={18} /> Issuer wallet</h2>
                <dl className="kv">
                  <dt>Address</dt><dd className="mono">{net.issuerAddress}</dd>
                  <dt>Balance</dt><dd>{Number(net.issuerBalanceEth).toFixed(4)} ETH <span className="muted small">(test funds)</span></dd>
                  <dt>Authorised</dt><dd>{net.issuerIsOwner ? <span className="badge green">Contract owner</span> : <span className="badge red">Not owner</span>}</dd>
                </dl>
              </div>
            </div>
          </div>

          <div className="card">
            <h2 className="card-title"><Link2 size={18} /> Latest transaction</h2>
            {data.latestTransaction ? (
              <dl className="kv">
                <dt>Type</dt>
                <dd><span className={`badge ${data.latestTransaction.type === "ISSUED" ? "blue" : "red"}`}>{data.latestTransaction.type}</span></dd>
                <dt>Certificate</dt><dd className="mono">{data.latestTransaction.certificateId}</dd>
                <dt>Transaction hash</dt><dd className="mono">{data.latestTransaction.transactionHash}</dd>
                <dt>Block number</dt><dd>#{data.latestTransaction.blockNumber}</dd>
                <dt>Time</dt><dd>{formatTimestamp(data.latestTransaction.timestamp)}</dd>
                <dt>Status</dt><dd><span className="badge green">CONFIRMED</span></dd>
              </dl>
            ) : (
              <div className="empty">No transactions yet.</div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
