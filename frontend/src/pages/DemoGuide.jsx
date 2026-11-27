import { Link } from "react-router-dom";
import { Clock } from "lucide-react";

const steps = [
  {
    time: "0:00",
    title: "Explain the problem",
    body: "Fake degrees and edited certificates are common, and checking one means phoning the institution. A PDF alone proves nothing - anyone can edit it.",
    say: "How can an employer be sure this PDF is exactly what the university issued?",
  },
  {
    time: "0:45",
    title: "Issue a new certificate",
    body: "Fill in the form (fictional student) and upload a PDF from the sample-certificates folder, or use 'Generate PDF'. Press 'Issue on blockchain'.",
    link: { to: "/issue", label: "Open Issue Certificate" },
    say: "The app hashes the exact bytes of the PDF with SHA-256 and sends a transaction to our smart contract.",
  },
  {
    time: "1:30",
    title: "Show the transaction hash and block number",
    body: "Point at the transaction hash, block number and issuer wallet on the success screen. These came from a real mined transaction on the local Hardhat chain.",
    say: "Only the hash and the details are stored on-chain - not the PDF. Block numbers only go up; history is append-only.",
  },
  {
    time: "2:00",
    title: "Scan the QR code",
    body: "Open Verify and press 'Scan QR' (or scan with a phone on the same Wi-Fi if you open the app via your laptop's IP). If there is no camera, paste the certificate ID.",
    link: { to: "/verify", label: "Open Verify Certificate" },
    say: "The QR code contains a link with the certificate ID. Scanning it looks the record up on the blockchain.",
  },
  {
    time: "2:30",
    title: "Verify the original PDF",
    body: "Upload the original PDF and verify. Result: VALID. Note that without a PDF the result is only 'Document not provided'.",
    say: "Knowing an ID is not proof. The file's hash must match the on-chain hash.",
  },
  {
    time: "3:15",
    title: "Modify the PDF and show TAMPERED",
    body: "Upload TAMPERED-certificate-aarav-mehta.pdf against Aarav's certificate (or any edited/different PDF). Result: TAMPERED, with both hashes side by side and the differing characters in red.",
    say: "One changed word gives a totally different SHA-256 hash. The blockchain record cannot be quietly edited to match.",
  },
  {
    time: "4:00",
    title: "Revoke the certificate and show REVOKED",
    body: "Go to Revoke, find the certificate, confirm. Show the revocation transaction hash, then verify again: REVOKED. The record is still there, only flagged.",
    link: { to: "/revoke", label: "Open Revoke" },
    say: "Revocation is also a transaction. History is preserved - we can see it was issued, and when it was revoked.",
  },
  {
    time: "4:30",
    title: "Why blockchain makes it tamper-evident",
    body: "Each block contains the hash of the previous block, so changing old data would break every later block. On a public network thousands of independent nodes would reject such a change.",
    say: "Honest caveat: this is a single local development node. It demonstrates the idea; it is not decentralised.",
  },
];

const glossary = [
  ["SHA-256", "A hash function: turns any file into a 64-hex-character fingerprint. Same file, same hash; any change, a completely different hash. It cannot be reversed."],
  ["Smart contract", "A program stored on the blockchain. Ours (CertificateRegistry) stores hashes and refuses duplicates or unauthorised changes."],
  ["Ethereum", "A programmable blockchain platform. We run a private, local copy for the demo using Hardhat."],
  ["Transaction", "A signed request to change the blockchain's state, such as issuing or revoking a certificate. It costs gas (fake ETH here)."],
  ["Block", "A batch of transactions linked to the previous block by its hash, forming a chain."],
  ["QR verification", "The QR code only holds a link with the certificate ID. The trust comes from comparing the PDF hash with the blockchain record."],
];

export default function DemoGuide() {
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Demo Guide</h1>
          <p>A 5-minute presentation sequence. Run through it once beforehand.</p>
        </div>
      </div>

      <ol className="steps">
        {steps.map((s) => (
          <li key={s.title}>
            <div className="row spread">
              <strong>{s.title}</strong>
              <span className="badge gray"><Clock size={12} /> {s.time}</span>
            </div>
            <p style={{ margin: "6px 0" }}>{s.body}</p>
            <p className="small muted"><em>Say: </em>{s.say}</p>
            {s.link && <Link className="btn btn-secondary btn-small" style={{ marginTop: 8 }} to={s.link.to}>{s.link.label}</Link>}
          </li>
        ))}
      </ol>

      <div className="card">
        <h2 className="card-title">Key concepts (for questions)</h2>
        <dl className="kv" style={{ gridTemplateColumns: "150px 1fr" }}>
          {glossary.map(([term, def]) => (
            <div key={term} style={{ display: "contents" }}>
              <dt><strong>{term}</strong></dt>
              <dd>{def}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
