import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Camera, ScanSearch, CheckCircle2, XCircle, AlertTriangle, ShieldOff, FileQuestion } from "lucide-react";
import { api } from "../services/api.js";
import { Alert, CopyBox, DiffHash, PdfDropzone, Spinner } from "../components/ui.jsx";
import QRScanner from "../components/QRScanner.jsx";

const META = {
  VALID: { label: "VALID", Icon: CheckCircle2, color: "var(--green)" },
  TAMPERED: { label: "TAMPERED", Icon: XCircle, color: "var(--red)" },
  REVOKED: { label: "REVOKED", Icon: ShieldOff, color: "var(--red)" },
  NOT_FOUND: { label: "NOT FOUND", Icon: XCircle, color: "var(--red)" },
  DOCUMENT_NOT_PROVIDED: { label: "DOCUMENT NOT PROVIDED", Icon: FileQuestion, color: "var(--amber)" },
};

function Result({ r }) {
  const m = META[r.status];
  const c = r.certificate;
  return (
    <div className={`result ${r.status}`}>
      <div className="result-head">
        <m.Icon size={42} color={m.color} />
        <div>
          <div className="result-title">{m.label}</div>
          <div>{r.message}</div>
        </div>
      </div>

      {r.status === "DOCUMENT_NOT_PROVIDED" && (
        <div className="explain">
          <strong>Record found is not the same as document verified.</strong> Anyone can type a certificate ID. Upload the
          original PDF above and verify again to prove the file itself is genuine.
        </div>
      )}

      {r.status === "TAMPERED" && (
        <div className="explain stack">
          <div>
            <strong>Hash mismatch.</strong> The file you uploaded produces a different SHA-256 fingerprint than the one
            the issuer stored on the blockchain. Even a one-character change (or a single pixel) in a PDF produces a
            completely different hash, so this file is not the original certificate.
          </div>
          <div>
            <div className="small muted" style={{ marginBottom: 4 }}>Original hash on blockchain</div>
            <DiffHash value={r.onChainHash} />
          </div>
          <div>
            <div className="small muted" style={{ marginBottom: 4 }}>Hash of uploaded file (differences in red)</div>
            <DiffHash value={r.uploadedHash} other={r.onChainHash} />
          </div>
        </div>
      )}

      {r.status === "VALID" && (
        <div className="explain stack">
          <div>
            <strong>Document verified.</strong> The SHA-256 hash of the uploaded file is identical to the hash stored on
            the blockchain.
          </div>
          <div>
            <div className="small muted" style={{ marginBottom: 4 }}>Matching hash</div>
            <CopyBox value={r.onChainHash} />
          </div>
        </div>
      )}

      {r.status === "REVOKED" && r.documentChecked && (
        <div className="explain">
          The uploaded file {r.hashMatches ? "matches" : "does not match"} the stored hash, but the issuer has revoked this
          certificate, so it must not be accepted.
        </div>
      )}

      {c && (
        <div className="card" style={{ marginTop: 16 }}>
          <h3 style={{ marginBottom: 10 }}>Certificate record (from blockchain)</h3>
          <dl className="kv">
            <dt>Certificate ID</dt><dd className="mono">{c.certificateId}</dd>
            <dt>Student</dt><dd>{c.studentName} ({c.studentId})</dd>
            <dt>Course</dt><dd>{c.courseName}</dd>
            <dt>Institution</dt><dd>{c.institutionName}</dd>
            <dt>Issue date</dt><dd>{c.issueDate}</dd>
            <dt>Issuer wallet</dt><dd className="mono">{c.issuerAddress}</dd>
            <dt>Revoked</dt><dd>{c.isRevoked ? "Yes" : "No"}</dd>
            <dt>Document checked</dt><dd>{r.documentChecked ? "Yes - hash compared" : "No - record lookup only"}</dd>
          </dl>
        </div>
      )}
    </div>
  );
}

export default function Verify() {
  const [params, setParams] = useSearchParams();
  const [id, setId] = useState(params.get("id") || "");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const resultRef = useRef(null);

  async function run(certificateId, f) {
    const clean = certificateId.trim();
    if (!clean) return setError("Enter a certificate ID (or scan a QR code).");
    setBusy(true);
    setError("");
    setResult(null);
    try {
      setResult(await api.verify(clean, f));
    } catch (e) {
      setError(e.message); // blockchain/backend failure: no verification result is shown
    } finally {
      setBusy(false);
    }
  }

  // Opened from a QR code / link: /verify?id=... -> look up the record automatically.
  useEffect(() => {
    const qid = params.get("id");
    if (qid) {
      setId(qid);
      run(qid, null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (result && resultRef.current) resultRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [result]);

  function submit(e) {
    e.preventDefault();
    setParams(id.trim() ? { id: id.trim() } : {});
    run(id, file);
  }

  function onScan(scannedId) {
    setScanning(false);
    setId(scannedId);
    setParams({ id: scannedId });
    run(scannedId, file);
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Verify Certificate</h1>
          <p>Public verification. Enter or scan the certificate ID, then upload the original PDF to prove it is untouched.</p>
        </div>
      </div>

      <form className="card" onSubmit={submit}>
        <div className="stack">
          <div className="field">
            <label htmlFor="cid">Certificate ID</label>
            <div className="row">
              <input
                id="cid"
                type="text"
                style={{ flex: 1, minWidth: 220 }}
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder="e.g. CC-2026-1A2B3C4D"
                disabled={busy}
                spellCheck={false}
              />
              <button type="button" className="btn btn-secondary" onClick={() => setScanning((s) => !s)}>
                <Camera size={16} /> {scanning ? "Hide scanner" : "Scan QR"}
              </button>
            </div>
          </div>

          {scanning && <QRScanner onScan={onScan} onClose={() => setScanning(false)} />}

          <div className="field">
            <label>Original certificate PDF (needed to verify the document itself)</label>
            <PdfDropzone file={file} onFile={setFile} label="Click to choose the PDF you received, or drag it here" />
            {file && (
              <button type="button" className="btn btn-secondary btn-small" style={{ alignSelf: "flex-start" }} onClick={() => setFile(null)}>
                Remove file
              </button>
            )}
          </div>

          <div className="btn-row">
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? <Spinner /> : <ScanSearch size={16} />}
              {busy ? " Checking blockchain..." : file ? "Verify document" : "Look up record only"}
            </button>
          </div>
        </div>
      </form>

      {error && (
        <Alert kind="error">
          <strong>Verification could not be completed.</strong> {error}
        </Alert>
      )}

      {!result && !error && !busy && (
        <Alert kind="info">
          Without a PDF, only the <em>existence</em> of the record can be checked - the result will say "Document not
          provided". Upload the file for a full VALID / TAMPERED verdict.
        </Alert>
      )}

      <div ref={resultRef}>{result && <Result r={result} />}</div>
    </div>
  );
}
