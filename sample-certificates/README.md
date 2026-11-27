# Sample certificates

These PDFs are created by `npm run samples` (also run automatically by `npm run setup` and `npm start`).
All students and the institution are **fictional**.

| File | Purpose |
|------|---------|
| `certificate-aarav-mehta.pdf` | Sample certificate 1 (issued automatically on first start) |
| `certificate-diya-kapoor.pdf` | Sample certificate 2 |
| `certificate-rohan-iyer.pdf` | Sample certificate 3 |
| `TAMPERED-certificate-aarav-mehta.pdf` | Same layout as certificate 1 with the result edited - use it to demonstrate TAMPERED |
| `samples.json` | Student details used by `npm run seed` |

If you re-run `npm run samples`, the PDFs are regenerated and their bytes (and therefore hashes) may differ from
ones already issued on a running chain. Restart the demo (`npm start`) afterwards so everything is issued fresh.
