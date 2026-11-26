# Development prompts

## Initial brief

Build BillBook – Smart Offline Billing as an Expo and TypeScript app for small shop owners. Store shop settings, products and invoices in SQLite. Support offline billing, locally generated UPI QR codes, invoice export, a sales dashboard, and bill history. Provide Android APK configuration and document which acceptance checks were performed.

## Implementation decisions

- Use integer paise for prices and basis points for percentages.
- Save a shop snapshot and item snapshots with each invoice so later edits preserve historical invoices.
- Store an optional shop logo as a resized local SQLite data URI to keep invoices self-contained.

## Verification and build

- Add fixed and percentage discounts. Allocate each discount across taxable items before rounding line taxes.
- Verify five bills against manually derived totals and check persistence by reopening the same SQLite file.
- Supply a local Gradle build path and an optional EAS preview profile. Record physical device and payment-app checks as pending until performed.
