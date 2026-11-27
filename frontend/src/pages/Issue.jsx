import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeCanvas } from "qrcode.react";
import { FilePlus2, FileText, Download, Printer, ScanSearch, QrCode, Wand2 } from "lucide-react";
import { api } from "../services/api.js";
import { Alert, CopyBox, PdfDropzone, Spinner } from "../components/ui.jsx";
import { today, verifyUrl } from "../utils/format.js";
import { downloadVerificationSlip, generateCertificateFile } from "../utils/pdf.js";

const initial = {
  studentName: "",
  studentId: "",
  courseName: "",
  institutionName: "Northbridge Institute of Technology",
  issueDate: today(),
};

const labels = {
  studentName: "Student name",
  studentId: "Student ID",
  courseName: "Course name",
  institutionName: "Institution name",
  issueDate: "Issue date",
};

export default function Issue() {
  const [form, setForm] = useState(initial);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const qrRef = useRef(null);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  function missingField() {
    return Object.keys(labels).find((k) => !form[k].trim());
  }

  function generatePdf() {
    const missing = missingField();
    if (missing) return setError(`Fill in "${labels[missing]}" first, then generate the PDF.`);
    setError("");
    setFile(generateCertificateFile(form));
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    const missing = missingField();
    if (missing) return setError(`${labels[missing]} is required.`);
    if (!file) return setError("Please upload a PDF certificate (or generate one from the details).");
    setBusy(true);
    try {
      const res = await api.issue(form, file);
      setResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setResult(null);
    setForm({ ...initial, issueDate: today() });
    setFile(null);
    setError("");
  }

  function qrDataUrl() {
    return qrRef.current?.toDataURL("image/png");
  }

  function downloadQr() {
    const url = qrDataUrl();
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = `qr-${result.certificate.certificateId}.png`;
    a.click();
  }

  if (result) {
    const { certificate: c, transaction: t } = result;
    const url = verifyUrl(c.certificateId);
    return (
      <div className="stack">
        <div className="page-head no-print">
          <div>
            <h1>Certificate issued</h1>
            <p>A real transaction was mined on the local blockchain.</p>
          </div>
          <button className="btn btn-secondary" onClick={reset}>
            <FilePlus2 size={16} /> Issue another
          </button>
        </div>

        <Alert kind="ok">
          <strong>Success.</strong> The hash of your PDF and the certificate details are now stored in the smart contract.
          Keep the original PDF unchanged - it is the only file that will verify as VALID.
        </Alert>

        <div className="grid cols-2">
          <div className="card">
            <h2 className="card-title">Blockchain record</h2>
            <dl className="kv">
              <dt>Certificate ID</dt>
              <dd><CopyBox value={c.certificateId} /></dd>
              <dt>Student</dt>
              <dd>{c.studentName} ({c.studentId})</dd>
              <dt>Course</dt>
              <dd>{c.courseName}</dd>
              <dt>Institution</dt>
              <dd>{c.institutionName}</dd>
              <dt>Issue date</dt>
              <dd>{c.issueDate}</dd>
              <dt>SHA-256 document hash</dt>
              <dd><CopyBox value={c.documentHash} /></dd>
              <dt>Transaction hash</dt>
              <dd><CopyBox value={t.hash} /></dd>
              <dt>Block number</dt>
              <dd>#{t.blockNumber}</dd>
              <dt>Transaction status</dt>
              <dd><span className="badge green">{t.status.toUpperCase()}</span></dd>
              <dt>Issuer wallet</dt>
              <dd><CopyBox value={c.issuerAddress} /></dd>
            </dl>
          </div>

          <div className="card" style={{ textAlign: "center" }}>
            <h2 className="card-title" style={{ justifyContent: "center" }}><QrCode size={18} /> Verification QR</h2>
            <div className="qr-wrap">
              <QRCodeCanvas value={url} size={200} level="M" marginSize={1} ref={qrRef} />
            </div>
            <p className="small muted" style={{ margin: "10px 0 14px", wordBreak: "break-all" }}>{url}</p>
            <div className="btn-row no-print" style={{ justifyContent: "center" }}>
              <button className="btn btn-secondary btn-small" onClick={downloadQr}><Download size={14} /> QR (PNG)</button>
              <button className="btn btn-secondary btn-small" onClick={() => downloadVerificationSlip(result, qrDataUrl(), url)}>
                <FileText size={14} /> Slip (PDF)
              </button>
              <button className="btn btn-secondary btn-small" onClick={() => window.print()}><Printer size={14} /> Print</button>
            </div>
            <div className="no-print" style={{ marginTop: 14 }}>
              <Link className="btn btn-primary" to={`/verify?id=${c.certificateId}`}><ScanSearch size={16} /> Verify this certificate</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Issue Certificate</h1>
          <p>Enter the details, attach the certificate PDF and record it on the blockchain.</p>
        </div>
      </div>

      <form className="card" onSubmit={submit}>
        <div className="form-grid">
          {Object.keys(labels).map((key) => (
            <div className="field" key={key}>
              <label htmlFor={key}>{labels[key]}</label>
              <input
                id={key}
                type={key === "issueDate" ? "date" : "text"}
                value={form[key]}
                onChange={set(key)}
                maxLength={120}
                disabled={busy}
                placeholder={key === "studentName" ? "e.g. Meera Nair" : key === "studentId" ? "e.g. NIT-2024-3001" : key === "courseName" ? "e.g. B.Sc in Mathematics" : ""}
              />
            </div>
          ))}
          <div className="field full">
            <label>Certificate PDF</label>
            <PdfDropzone file={file} onFile={setFile} />
            <div className="row small muted">
              No PDF handy? Use one from the <code>sample-certificates</code> folder, or
              <button type="button" className="btn btn-secondary btn-small" onClick={generatePdf} disabled={busy}>
                <Wand2 size={14} /> Generate PDF from these details
              </button>
            </div>
          </div>
        </div>

        {error && <div style={{ marginTop: 14 }}><Alert kind="error">{error}</Alert></div>}

        <div className="btn-row" style={{ marginTop: 18 }}>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            {busy ? (<><Spinner /> Waiting for blockchain confirmation...</>) : (<><FilePlus2 size={16} /> Issue on blockchain</>)}
          </button>
        </div>
        <p className="small muted" style={{ marginTop: 12 }}>
          Only the SHA-256 hash and the details above are stored on-chain - never the PDF itself.
        </p>
      </form>
    </div>
  );
}
