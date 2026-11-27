import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Alert, Spinner } from "./ui.jsx";

/**
 * Camera QR scanner. Calls onScan(certificateId) when a ChainCert QR code is read.
 * If the camera is missing or permission is denied, shows a message - the page always keeps
 * a manual certificate-ID box as the fallback.
 */
export default function QRScanner({ onScan, onClose }) {
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(true);
  const scannerRef = useRef(null);
  const doneRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const scanner = new Html5Qrcode("qr-reader");
    scannerRef.current = scanner;

    function extractId(text) {
      try {
        const url = new URL(text);
        return url.searchParams.get("id");
      } catch {
        return /^[A-Za-z0-9._-]+$/.test(text.trim()) ? text.trim() : null; // plain ID in the QR
      }
    }

    scanner
      .start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          if (doneRef.current) return;
          const id = extractId(decodedText);
          if (!id) {
            setError("That QR code is not a ChainCert certificate code.");
            return;
          }
          doneRef.current = true;
          onScan(id);
        },
        () => {}
      )
      .then(() => !cancelled && setStarting(false))
      .catch((err) => {
        if (cancelled) return;
        setStarting(false);
        const msg = String(err || "");
        if (/permission|denied|NotAllowed/i.test(msg)) {
          setError("Camera permission was denied. Allow camera access in the browser, or type the certificate ID below.");
        } else if (/NotFound|no camera|Requested device not found/i.test(msg)) {
          setError("No camera was found on this device. Please type the certificate ID instead.");
        } else {
          setError("Could not start the camera (" + msg + "). Please type the certificate ID instead.");
        }
      });

    return () => {
      cancelled = true;
      const s = scannerRef.current;
      if (s) {
        Promise.resolve(s.isScanning ? s.stop() : null)
          .catch(() => {})
          .finally(() => {
            try {
              s.clear();
            } catch {
              /* ignore */
            }
          });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="stack">
      <div id="qr-reader" />
      {starting && (
        <div className="row muted small">
          <Spinner dark /> Starting camera...
        </div>
      )}
      {error && <Alert kind="warn">{error}</Alert>}
      <button type="button" className="btn btn-secondary btn-small" onClick={onClose}>
        Close scanner
      </button>
    </div>
  );
}
