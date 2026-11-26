# BillBook testing

## Five sample invoices

These are hand-calculated amounts in rupees. Enter the products and quantities shown. For the fourth bill create a custom item named **Hessian Bag** at ₹19.99 with 12.5% tax. The automated test calculates and saves all five to a temporary SQLite database and checks these expectations.

| Bill | Items | Discount entered | Subtotal | Discount | Tax | Payable |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 | Assam Tea × 2 | None | 330.00 | 0.00 | 16.50 | 346.50 |
| 2 | Basmati Rice + Fresh Bananas | ₹10.00 | 160.00 | 10.00 | 5.25 | 155.25 |
| 3 | Coconut Cookies × 3 | 10% | 195.00 | 19.50 | 31.59 | 207.09 |
| 4 | Hessian Bag × 3 + Peanut Chikki | ₹0.01 | 94.97 | 0.01 | 9.25 | 104.21 |
| 5 | Kitchen Towels + Whole Wheat Flour × 2 | 12.5% | 245.00 | 30.63 | 25.40 | 239.77 |

Bill 2 allocates ₹7.00 to rice and ₹3.00 to bananas. Only rice has tax, so ₹105.00 × 5% gives ₹5.25. Bill 5 rounds the ₹30.625 discount to ₹30.63. The two taxable bases are ₹112.87 and ₹101.50, yielding line taxes of ₹20.32 and ₹5.08 after rounding.

## Workstation verification

- **Passed** · TypeScript check and seven automated tests, including the five fixtures above, decimal validation, catalogue creation/editing/deletion, profile and appearance persistence, invoice search and date boundaries, invoice snapshots, and invoice reference uniqueness.
- **Passed** · Reopened a disk-backed SQLite database and verified the five original invoices and their UPI payload fields. The fixture dates put the first bill yesterday and the other four today. Expected today is ₹706.32 across 4 bills, with a ₹176.58 average and ₹1,052.82 lifetime sales.
- **Passed** · Generated production JavaScript bundles for Android and iOS and generated the Android native project with Expo prebuild. The workstation had no Android SDK or attached smartphone. A native APK was not compiled or installed here.

Run `npm test` and `npm run typecheck` to reproduce the source checks.

## Physical smartphone acceptance checklist

All items below are pending. Use a standalone APK built using the README and a fictional shop profile and catalogue. When all five invoices are entered on the same local date on a fresh install, the dashboard should show ₹1,052.82 for today and lifetime sales, 5 bills, and a ₹210.56 average.

- [ ] Install and open the APK on a physical smartphone. Verify the launcher icon and startup splash.
- [ ] Turn on airplane mode, switch Wi-Fi off, and reopen BillBook. Save a profile, optionally choose a logo from a local image, and generate the five sample bills. Increase and decrease a quantity and remove a line before saving a sample bill.
- [ ] Open History, try the Today filter, and search by an item name and by an invoice number. Confirm that the dashboard and all five invoices match the expected amounts.
- [ ] Force-stop BillBook, open it again while offline, and confirm the profile, catalogue, appearance, and saved invoices persist.
- [ ] Add, edit and delete a fictional product. Verify that a previously saved invoice retains the original item and price. Switch to dark mode and check legibility on all five tabs.
- [ ] Save a PNG and view it in the device gallery. Verify the shop logo, date, line items, amounts, and QR. Repeat with an invoice longer than one screen and verify the first and last items appear in the image.
- [ ] Open the native share sheet from both a newly saved invoice and History. Try the WhatsApp share target if installed. Verify the image attaches and close the composer if you do not want to send it.
- [ ] For a UPI-app scan, use a UPI ID you control on the fictional test profile. The sample placeholder may be rejected by the UPI app. Scan the preview from a second phone and confirm the payable amount. Cancel before authorizing payment. BillBook should continue to show the recorded invoice and should make no payment claim.
