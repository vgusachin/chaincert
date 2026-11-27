/**
 * Generates fictional sample certificate PDFs in sample-certificates/ plus
 * a deliberately TAMPERED copy of the first one (one word changed) for the tampering demo.
 *
 * Run:  npm run samples
 * All people and institutions below are fictional.
 */
const fs = require("fs");
const path = require("path");
const { jsPDF } = require("jspdf");

const OUT = path.join(__dirname, "..", "sample-certificates");

const samples = [
  {
    file: "certificate-aarav-mehta.pdf",
    studentName: "Aarav Mehta",
    studentId: "NIT-2022-1041",
    courseName: "B.Tech in Computer Science",
    institutionName: "Northbridge Institute of Technology",
    issueDate: "2026-05-30",
    grade: "First Class with Distinction",
  },
  {
    file: "certificate-diya-kapoor.pdf",
    studentName: "Diya Kapoor",
    studentId: "NIT-2023-2178",
    courseName: "Diploma in Data Science",
    institutionName: "Northbridge Institute of Technology",
    issueDate: "2026-06-12",
    grade: "First Class",
  },
  {
    file: "certificate-rohan-iyer.pdf",
    studentName: "Rohan Iyer",
    studentId: "NIT-2021-0866",
    courseName: "M.Sc in Cyber Security",
    institutionName: "Northbridge Institute of Technology",
    issueDate: "2026-07-04",
    grade: "Second Class (Upper Division)",
  },
];

function buildPdf(s) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();

  doc.setDrawColor(15, 31, 75);
  doc.setLineWidth(4);
  doc.rect(24, 24, W - 48, H - 48);
  doc.setDrawColor(109, 91, 208);
  doc.setLineWidth(1.2);
  doc.rect(34, 34, W - 68, H - 68);

  doc.setTextColor(15, 31, 75);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(26);
  doc.text(s.institutionName.toUpperCase(), W / 2, 100, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.setTextColor(110, 110, 130);
  doc.text("(Fictional institution - ChainCert demo material)", W / 2, 120, { align: "center" });

  doc.setTextColor(109, 91, 208);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(34);
  doc.text("Certificate of Completion", W / 2, 180, { align: "center" });

  doc.setTextColor(60, 60, 80);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(14);
  doc.text("This is to certify that", W / 2, 225, { align: "center" });

  doc.setTextColor(15, 31, 75);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(32);
  doc.text(s.studentName, W / 2, 270, { align: "center" });

  doc.setTextColor(60, 60, 80);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(14);
  doc.text(`Student ID: ${s.studentId}`, W / 2, 295, { align: "center" });
  doc.text("has successfully completed the programme", W / 2, 325, { align: "center" });

  doc.setTextColor(15, 31, 75);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text(s.courseName, W / 2, 360, { align: "center" });

  doc.setTextColor(60, 60, 80);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(14);
  doc.text(`Result: ${s.grade}`, W / 2, 392, { align: "center" });
  doc.text(`Date of issue: ${s.issueDate}`, W / 2, 416, { align: "center" });

  doc.setDrawColor(15, 31, 75);
  doc.setLineWidth(0.8);
  doc.line(110, H - 90, 290, H - 90);
  doc.line(W - 290, H - 90, W - 110, H - 90);
  doc.setFontSize(11);
  doc.text("Controller of Examinations", 200, H - 74, { align: "center" });
  doc.text("Registrar", W - 200, H - 74, { align: "center" });

  doc.setProperties({ title: `Certificate - ${s.studentName}`, author: s.institutionName });
  return Buffer.from(doc.output("arraybuffer"));
}

fs.mkdirSync(OUT, { recursive: true });

for (const s of samples) {
  fs.writeFileSync(path.join(OUT, s.file), buildPdf(s));
  console.log("Created", s.file);
}

// Tampered copy of the first certificate: the result line is changed, nothing else.
const tampered = { ...samples[0], grade: "Second Class" };
fs.writeFileSync(path.join(OUT, "TAMPERED-certificate-aarav-mehta.pdf"), buildPdf(tampered));
console.log("Created TAMPERED-certificate-aarav-mehta.pdf (same student, edited result)");

// Metadata used by scripts/seed.js
fs.writeFileSync(
  path.join(OUT, "samples.json"),
  JSON.stringify(
    samples.map(({ grade, ...rest }) => rest),
    null,
    2
  )
);
console.log("Created samples.json");
