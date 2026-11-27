import { useState } from "react";
import { Copy, Check, AlertTriangle, Info, CheckCircle2 } from "lucide-react";

export function Spinner({ dark }) {
  return <span className={`spinner${dark ? " dark" : ""}`} aria-label="Loading" />;
}

export function Alert({ kind = "info", children }) {
  const Icon = kind === "error" || kind === "warn" ? AlertTriangle : kind === "ok" ? CheckCircle2 : Info;
  return (
    <div className={`alert ${kind}`} role={kind === "error" ? "alert" : undefined}>
      <Icon size={18} style={{ flex: "none", marginTop: 2 }} />
      <div>{children}</div>
    </div>
  );
}

/** Monospace value with a copy button. */
export function CopyBox({ value }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable (non-secure context) - user can still select the text */
    }
  };
  return (
    <div className="hash-box">
      <span>{value}</span>
      <button type="button" className="copy-btn" onClick={copy} title="Copy" aria-label="Copy to clipboard">
        {copied ? <Check size={16} /> : <Copy size={16} />}
      </button>
    </div>
  );
}

/** Hash with characters that differ from `other` highlighted. */
export function DiffHash({ value, other }) {
  return (
    <div className="hash-box">
      <span>
        {[...value].map((ch, i) => (
          <span key={i} className={`ch${other && other[i] !== ch ? " diff" : ""}`}>
            {ch}
          </span>
        ))}
      </span>
    </div>
  );
}

export function StatusBadge({ revoked }) {
  return revoked ? <span className="badge red">REVOKED</span> : <span className="badge green">ACTIVE</span>;
}

export function PdfDropzone({ file, onFile, label = "Click to choose a PDF, or drag it here" }) {
  const [over, setOver] = useState(false);
  const pick = (f) => {
    if (f) onFile(f);
  };
  return (
    <label
      className={`dropzone${over ? " over" : ""}${file ? " has-file" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        pick(e.dataTransfer.files?.[0]);
      }}
    >
      <input type="file" accept="application/pdf,.pdf" onChange={(e) => pick(e.target.files?.[0])} />
      {file ? (
        <span>
          <strong>{file.name}</strong> ({(file.size / 1024).toFixed(1)} KB) - click to change
        </span>
      ) : (
        label
      )}
    </label>
  );
}
