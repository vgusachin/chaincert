/**
 * Issues the 3 sample certificates through the running backend API
 * (each one is a real transaction on the local blockchain).
 *
 * Run:  npm run seed      (node + deployed contract + backend must be running)
 * Skips the whole seed if the registry already holds certificates.
 */
const fs = require("fs");
const path = require("path");

const API = process.env.API_URL || "http://127.0.0.1:4000";
const DIR = path.join(__dirname, "..", "sample-certificates");

async function main() {
  const metaFile = path.join(DIR, "samples.json");
  if (!fs.existsSync(metaFile)) {
    console.error("Sample PDFs not found. Run: npm run samples");
    process.exit(1);
  }

  const dash = await (await fetch(`${API}/api/dashboard`)).json();
  if (!dash.success) throw new Error(dash.error || "Backend dashboard call failed");
  if (dash.stats.total > 0) {
    console.log(`Registry already has ${dash.stats.total} certificate(s) - skipping seed.`);
    return;
  }

  const samples = JSON.parse(fs.readFileSync(metaFile, "utf8"));
  const pdfFiles = ["certificate-aarav-mehta.pdf", "certificate-diya-kapoor.pdf", "certificate-rohan-iyer.pdf"];

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const form = new FormData();
    for (const key of ["studentName", "studentId", "courseName", "institutionName", "issueDate"]) {
      form.append(key, s[key]);
    }
    const bytes = fs.readFileSync(path.join(DIR, pdfFiles[i]));
    form.append("file", new Blob([bytes], { type: "application/pdf" }), pdfFiles[i]);

    const res = await fetch(`${API}/api/certificates/issue`, { method: "POST", body: form });
    const body = await res.json();
    if (!body.success) throw new Error(`Seeding ${s.studentName} failed: ${body.error}`);
    console.log(`Issued ${body.certificate.certificateId} for ${s.studentName} (tx ${body.transaction.hash.slice(0, 12)}...)`);
  }
}

main().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
