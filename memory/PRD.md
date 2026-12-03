# PRD — Mekari Expense "Create Purchase Invoice" Replica

## Problem Statement
User shared a screenshot of the Mekari Expense "Create purchase invoice" page and requested a pixel-perfect layout/placement replica.

## User Choices
1. UI persis gambar + fungsional penuh (save to DB, add/remove product rows, auto-calculation)
2. Blue onboarding tooltip EXCLUDED
3. Single page only: Create Purchase Invoice (no list page yet)

## Delivered (Phase 1-2 Complete, tested 100%)
### Layout (matches reference screenshot)
- Top header: mekari expense logo (teal+green bars), plus/search/bell (9+ badge)/apps-grid icons, avatar + "Christin Purnama Sari" / "PT Central Perk Indonesia"
- Left icon-only sidebar, invoice item active (blue highlight)
- Breadcrumb "Purchase invoice" + title "Create purchase invoice"
- Form grid (4 cols): Vendor*, Transaction no. (disabled [Auto-Generated]), Transaction date*, Order no., Organization, Reference no., Due date*, Request no., Requester, Warehouse, Term of payment, Currency
- "Price includes tax" checkbox (right aligned)
- Product table: Product | Description | Qty | Unit | Unit price (Rp prefix) | VAT % | WHT % | Amount (read-only) | remove (minus)
- Prefilled rows match screenshot exactly (Library-Go-Round 100×4.800.000=480.000.000; Copper Page Nib 50×320.000=16.000.000)
- "Search product" row adds new lines; totals summary + Cancel/Save buttons added below

### Backend (FastAPI + MongoDB)
- Idempotent seed on startup: vendors, products (with prices), warehouses, organizations, requesters, orders, requests, terms, currencies, units
- GET /api/master-data — all dropdown data
- POST /api/purchase-invoices — validates, auto-generates transaction_no (PI-YYYY-NNNN via counters collection), computes amounts/VAT/WHT/totals server-side, supports price_includes_tax mode
- GET /api/purchase-invoices — list saved invoices

### Frontend behavior
- All dropdowns from DB (custom SelectField), searchable product select, hidden native date inputs (D MMM YYYY display via dayjs), Indonesian number format (id-ID dots), live totals, validation, sonner toasts, data-testid on all controls
- After save: generated transaction no shown in Transaction no. field

## Update 2 — Rebranding AssistX Enterprise Procurement (Complete, tested 100%)
1. Vendor section REMOVED (frontend + backend model/validation)
2. Logo replaced with AssistX Enterprise image (/app/frontend/public/assistx-logo.png, sourced from Crunchbase kecilin-id, cropped) + "PROCUREMENT" text below
3. Fonts reduced/refined globally (title 22px, labels 13px, inputs 13.5px, height 40px)
4. Rp/% addon boxes now gray (bg #f9fafb, text #667085)
5. "Transaction date" → "Request Date" (field: request_date)
6. "Warehouse" → "Level of Urgency" (field: level_of_urgency, options Low/Medium/High/Critical)
7. "Order no." → "Client Name" (field: client_name, options PT Maju Bersama etc.)
8. "Request no." → "Detail Project" (field: detail_project, options Website Development etc.)
- Obsolete collections (master_vendors/orders/requests/warehouses) dropped on seed
- master-data keys: clients, projects, urgency_levels, organizations, requesters, terms, currencies, units, products

## Update 3 — Logo, Warna, Label Summary & Rumus Kalkulasi (Complete, tested 100%)
1. Logo AssistX Enterprise diperbesar (34px), "Procurement" tepat di bawah tulisan "AssistX"
2. Warna abu Rp/% dibuat 2 tone lebih gelap (bg #e4e7ec, teks #344054)
3. Label summary "VAT" → "Total VAT"
4. Label summary "WHT" → "Total WHT"
5. Centang "Price includes tax" → auto-isi VAT=11%, WHT=2% di semua baris (uncheck = kosongkan); baris baru saat tercentang juga otomatis terisi
6-9. Rumus disederhanakan (frontend + backend identik):
   - Subtotal = Σ(Qty × Unit price)
   - Total VAT = Σ(Qty × Unit price × VAT%)
   - Total WHT = Σ(Qty × Unit price × WHT%)
   - Total = Subtotal + Total VAT − Total WHT
   - Flag price_includes_tax TIDAK lagi mengubah matematika (hanya auto-isi persentase)
- Checkbox input diberi ukuran klik nyata 17x17 (tetap invisible) agar mudah diklik/diuji

## Update 4 — Purchase Request, Per-Item Tax, Kalender & List SKU (Complete, tested 100%)
1. "Price includes tax" → "Price Include VAT"
2. Checkbox baru "Price Include WHT" di bawahnya (auto-isi WHT 2%)
3. Include VAT/WHT per item: checkbox kecil di setiap baris kolom VAT & WHT (input % disabled saat unchecked); checkbox global = master toggle semua baris, tercentang otomatis bila semua baris tercentang
4. Kalender date picker (react-day-picker v8 popover) untuk Request Date & Due date — DateField kini button + popover kalender, bukan native input
5. Judul "Create purchase invoice" → "Create Purchase Request"
6. Tombol "Save" → "Submit" (data-testid submit-btn), toast "Purchase request ... submitted successfully"
7. Breadcrumb "Purchase invoice" → "Purchase Request"
8. Halaman baru "List SKU" di /sku (ikon Packages sidebar bernavigasi ke sana, react-router): tabel 8 SKU (SKU-0001..0008 ditambahkan ke seed products), pencarian nama/kode, hitungan SKU, empty state; sidebar active state mengikuti route
- Backend: field price_include_vat & price_include_wht menggantikan price_includes_tax; products punya field sku

## Update 5 — Rumus Amount Per Baris (Complete, tested 100%)
Amount per baris kini:
- Tanpa centang: Qty × Unit Price
- VAT dicentang: + (Qty × Unit Price × VAT%)
- WHT dicentang: − (Qty × Unit Price × WHT%)
Summary tetap: Subtotal = Σ base, Total VAT = Σ(base×VAT%), Total WHT = Σ(base×WHT%), Total = Subtotal + VAT − WHT (= Σ Amount baris). Diterapkan identik di frontend (lineAmount/computeTotals kini gated oleh includeVat/includeWht) dan backend (compute_invoice).

## Update 6 — Sidebar Berlabel (Complete, verified via screenshot)
- Sidebar diperlebar (228px) menjadi menu ikon + label
- Ikon Purchase Request diganti menjadi ShoppingCart + label "Purchase Request" (aktif di /)
- Label "Product List" untuk ikon Package (aktif di /sku), label "Home" untuk ikon rumah
- Receipts/Travel/Cards juga diberi label untuk konsistensi (placeholder, tidak bernavigasi)
- data-testid sidebar-* tidak berubah

## Update 7 — Product Detail + Sidebar 2 Panel (Complete, tested 100%)
- Sidebar diganti 2 panel persis referensi Mekari: icon rail (ikon purchasing aktif) + submenu "PURCHASING" (Purchases → /, Products → /sku aktif sesuai route, Vendors & Warehouses placeholder). testid: rail-*, submenu-*
- SKU code di Product List (/sku) bisa diklik (sku-link-{i}) → halaman Product Detail /sku/:sku
- Product Detail persis referensi: breadcrumb Products, judul + badge hijau "Active", kartu Product information (Product name, Product code/SKU, Description dengan See more/See less, Unit, + Unit price ekstra), Product images 5 thumbnail
- Edit pensil FUNGSIONAL: modal edit (nama, deskripsi, unit via dropdown, harga Rp) → PUT /api/products/{sku}, tersimpan ke MongoDB
- Backend: products diperkaya description/status/images (foto stok Unsplash terverifikasi, 5 per produk); seed model $setOnInsert-like — edit user TIDAK tertimpa saat restart; endpoint GET & PUT /api/products/{sku} dengan validasi + 404
- Breadcrumb List SKU → "Purchasing"; tooltip onboarding dikecualikan sesuai pilihan user
- CATATAN: edit paralel pada file yang sama bisa konflik (ProductUpdate class sempat hilang) — sudah diperbaiki

## Update 8 — Submenu Ramping + CRUD Produk + Upload Foto (Complete, tested 98%+, 0 bug nyata)
1-2. "Vendors" & "Warehouses" dihapus dari submenu (tinggal Purchases, Products)
3. Product List: tombol "Add Product" (modal: nama*, deskripsi, unit, harga; SKU otomatis berurutan mis. SKU-0009) + tombol trash per baris dengan modal konfirmasi hapus
4. Modal edit Product Detail: bagian "Product images" — thumbnail dengan tombol X hapus per foto, kotak "Upload" (maks 5 foto, 5MB; hilang saat penuh); perubahan foto langsung diterapkan (independen dari tombol Save)
- Backend baru: POST /api/products (auto-SKU), DELETE /api/products/{sku}, POST /api/products/{sku}/images (multipart, PIL resize 600px → JPEG base64 data URL disimpan di MongoDB), DELETE /api/products/{sku}/images/{index}; validasi lengkap (file non-gambar ditolak, maks 5, index invalid)
- pillow ditambahkan ke requirements.txt; data uji sudah dibersihkan (8 produk asli tersisa)

## Update 9 — Status Produk, Foto di Add Modal, PR Code & Submitted PR (Complete, tested)
1. Status Active/Inactive bisa diubah: dropdown Status di modal edit (detail) & modal Add Product; badge detail abu-abu saat Inactive; kolom Status (pill hijau/abu) di List SKU; produk Inactive DIFILTER dari dropdown & pencarian produk di Create Purchase Request
2. Upload foto langsung di modal Add Product: preview + tombol X hapus (client-side), foto diupload setelah produk dibuat saat Save (maks 5)
3. Label "Transaction no." → "PR Code" (testid pr-code-input)
4. PR Code auto-generate unik & berurutan tiap submit: format PR-2026-NNNN (counter MongoDB); field backend transaction_no → pr_code (migrasi $rename otomatis saat startup)
5. Halaman "Submitted PR" di /submitted (submenu antara Purchases & Products): tabel No/PR Code/Request Date/Client/Project/Requester/Urgency badge berwarna/Total, pencarian, empty state
- DATA DIBERSIHKAN: semua PR uji dihapus & counter direset — submit pertama user = PR-2026-0001; produk uji dihapus (8 produk asli utuh)

## Update 10 — PR Detail Page (Complete, tested 100%)
- Baris di Submitted PR bisa diklik (hover highlight, keyboard Enter juga) → /submitted/:prCode
- Halaman PR Detail: breadcrumb "Submitted PR", judul PR code + badge urgency, grid 2 kolom "Request information" (12 field termasuk Submitted at), tabel "Products" read-only (VAT/WHT %, Amount per baris), ringkasan Subtotal/Total VAT/Total WHT/Total
- Backend: GET /api/purchase-invoices/{pr_code} (404 jika tidak ada)
- PENTING: PR-2026-0001 adalah data ASLI user (submit dari UI) — jangan dihapus; counter di 2, submit berikutnya PR-2026-0003; produk uji dibersihkan (8 produk asli)

## Update 11 — Edit/Cancel PR + Export PDF & Excel (Complete, tested 100%, iteration_10)
User choices: (1a) edit INLINE di halaman PR Detail; (2b) hanya PR Submitted yang bisa export — Cancelled TIDAK bisa.
- Toolbar aksi di title row PR Detail (hanya view mode): Export PDF, Export Excel, Edit, Cancel PR (btn-danger-outline). Badge status (pr-status-badge): hijau "Submitted" / abu "Cancelled"
- EDIT INLINE (edit-pr-btn → pr-edit-form): form grid lengkap (DateField/SelectField prefilled), toggle global VAT/WHT, tabel line-items editable (qty/harga/VAT/WHT per baris, tambah via SearchableSelect, hapus), live totals, validasi; Save Changes → PUT, Discard → kembali tanpa simpan; setelah save muncul baris "Last updated" (prd-updated-at)
- CANCEL: cancel-pr-btn → modal konfirmasi (cancel-confirm-modal, dismiss/confirm) → POST cancel → badge Cancelled + cancelled-banner (dengan tanggal); Edit & Cancel PR disembunyikan, tombol export DISABLED
- EXPORT: download blob axios (responseType blob) → file {pr_code}.pdf / .xlsx; error blob di-parse untuk pesan toast
- Backend (sudah ada dari sesi sebelumnya): PUT /api/purchase-invoices/{pr_code} (400 jika Cancelled), POST .../cancel (400 jika sudah Cancelled), GET .../pdf & .../excel (reportlab/openpyxl). BARU: export return 400 "Cancelled purchase request cannot be exported" jika status Cancelled
- CSS baru: .pr-actions, .btn-with-icon, .btn-danger-outline, .status-badge.cancelled, .cancelled-banner; .detail-title-row flex-wrap
- DATA DIBERSIHKAN pasca-testing: 13 PR uji (PR-2026-0011..0023) & SKU-0009 dihapus; tersisa PR-2026-0001 (Submitted, ASLI user) & 8 produk asli; counter PR di 23 (kode berikutnya PR-2026-0024 — tetap unik)

## Update 12 — Auth + Role + User Management + Auto-fill Form (Complete, tested: iteration_11 + 29/29 UI regression)
Keputusan user yang dikonfirmasi:
- ID login user = Nama Lengkap; password dibuat sendiri saat mendaftar (min 6 char)
- User Pending TIDAK bisa login sampai di-approve Admin
- User biasa melihat semua submenu Purchasing (Purchases, Submitted PR, Products); Admin + User Management
- Urgency: 0–7 hari = Critical, 8–14 = High, 15–21 = Medium, 22+ = Low
- Department list baru (menggantikan Organization): Operations, AI, PM & Delivery, Marketing, Finance, Human Resources, Legal, Sales, Pre-Sales, Research and Development; Admin bisa menambah via User Management
- Department di form PR otomatis terisi dari department user login (role User; Admin kosong)

Fitur:
1. **Request Date otomatis = hari ini, disabled** (create); saat edit PR, request date asli dipertahankan & disabled. Backend memaksa server-side (override input client).
2. **Level of Urgency otomatis dari Due Date** (read-only badge + hint "Automatically set from Due date"); live di frontend (urgencyFromDueDate di format.js) & final di backend (derive_urgency); dihitung ulang saat edit relatif hari ini.
3. **Organization → Department**: label UI, field DB (migrasi $rename purchase_invoices), master_departments (master_organizations di-drop), PDF/Excel label ikut berubah; master-data key `departments`.
4. **Auth JWT (PyJWT, HS256, exp 7 hari)**: JWT_SECRET di backend/.env; password PBKDF2-SHA256 100k iter + salt. Seed Admin: ID "Admin"/password "Admin123", role Admin, status Approved, department "Administrator". Login case-insensitive via full_name_lower.
5. **Endpoint**: POST /api/auth/register, POST /api/auth/login (Pending→403 "awaiting admin approval", Rejected→403), GET /api/auth/me; GET /api/departments (PUBLIC untuk form register), POST /api/departments (admin); GET /api/users, POST /api/users/{id}/approve|/reject, DELETE /api/users/{id} (semua admin-only; akun Admin tidak bisa dimodifikasi/dihapus). SEMUA endpoint PR/produk/master-data kini di router `secured` (401 tanpa Bearer token).
6. **Frontend**: AuthContext (localStorage "assistx_auth", axios default header, interceptor 401→auto logout), halaman /login & /register (auth-card standalone, register: Nama Lengkap/Department dropdown/Password/Confirm → layar sukses menunggu approval), ProtectedRoute + AdminRoute (user biasa akses /users → redirect /), halaman /users User Management (tabel user + pill Pending/Approved/Rejected, Approve/Reject/Remove dengan modal konfirmasi, kartu Departments chips + add), TopHeader dinamis (avatar inisial, nama + department user, tombol logout), sidebar submenu "ADMIN → User Management" hanya untuk admin.
7. Create PR & Edit PR: Request Date input disabled (D MMM YYYY), Urgency display read-only, Department SelectField (prefilled dari user), default due date = today+30 (Low).

Testing:
- iteration_11: backend 15/16 (1 kegagalan artefak test), frontend fitur baru 100%.
- Regression UI mandiri via Playwright: 29/29 PASS (login, role access, register→pending→approve→login, add department, urgency Critical saat due+5d via kalender, PR detail edit/discard, products, submitted list, export buttons, /users redirect, dept prefill "Marketing", logout).
- DATA BERSIH: users = hanya Admin; departments = 10; PR = PR-2026-0001; produk = 8. Counter PR di 34 (kode berikutnya PR-2026-0035, tetap unik).

## Update 13 — Password Self-Service + Department Lock + Sidebar Admin Icon (Complete, tested: iteration_12 + 25/25 UI regression mandiri)
Keputusan user: opsi 1b (change password saat login + forgot password di halaman login dengan approval Admin).

Fitur:
1. **Change Password (self-service)**: klik chip profil di header → dropdown (Change Password / Log out) → modal (Current/New/Confirm, verifikasi password lama). Endpoint `POST /api/auth/change-password` (auth): 400 jika old salah / new <6 / new == old; sukses clear `must_change_password`.
2. **Forgot Password**: link "Forgot password?" di /login → form input ID (nama lengkap) → `POST /api/auth/forgot-password` (public): 404 unknown, 400 untuk Admin/Pending/Rejected/duplikat; sukses set `reset_requested=true` → layar sukses "hubungi administrator".
3. **Admin Reset Password**: di User Management, user dengan reset_requested menampilkan pill biru "Reset requested" + tombol "Reset Password" → `POST /api/users/{id}/reset-password` (admin-only) generate temporary password 10 char (alfabet tanpa karakter ambigu) → modal tampilkan SEKALI + tombol Copy; set `must_change_password=true`, clear `reset_requested`.
4. **Forced change**: login dengan temp password → `user.must_change_password=true` → modal Set a New Password WAJIB (tanpa tombol close/cancel, notice oranye) dirender TopHeader; setelah sukses modal hilang (AuthContext.updateUser memperbarui localStorage).
5. **Icon mata (Eye/EyeOff)** di SEMUA field password via komponen reusable `PasswordInput` (testid pola `{testId}-toggle`): login, register ×2, change password ×3.
6. **Department lock non-Admin**: role User → field Department di Create PR dan Edit PR menjadi input disabled berisi department pendaftaran (hint "Follows your registered department"); ditegakkan server-side: create/update PR memaksa `payload.department = user.department` untuk role User; Admin tetap dropdown bebas.
7. **Icon rail Admin baru**: ikon lucide `Users` di icon rail (bawah divider, hanya Admin) → /users; saat di /users panel submenu berganti "ADMIN → User Management" (purchasing rail icon kembali ke PURCHASING); section ADMIN DIHAPUS dari panel PURCHASING.

Field `users` baru: `must_change_password`, `reset_requested`, `reset_requested_at`, `password_reset_at`, `password_changed_at`. `public_user()` menyertakan must_change_password/reset_requested.

File baru: `components/fields/PasswordInput.jsx`, `components/ChangePasswordModal.jsx`. CSS baru: .password-wrap/.password-toggle, .user-menu/.user-chip-btn/.user-chevron, .forced-pw-notice, .temp-pass-box/.temp-pass-row, .status-pill.reset, .rail-divider, .forgot-row/.forgot-link.

Testing:
- Smoke backend curl 15/15; Playwright mandiri 25/25 PASS (eye toggles, forgot flow, forced modal tanpa close, dept lock create+edit, rail admin nav, change pw salah/benar, login pw baru).
- iteration_12: backend 23/23, frontend 34/35 (1 skipped: login sebagai user asli "Budi" — password tidak diketahui tester, bukan bug).
- CATATAN DATA: user "Budi" (Finance, Approved) adalah USER ASLI milik pemilik aplikasi — JANGAN dihapus/direset. Data akhir: users = Admin + Budi; PR = PR-2026-0001; departments 10; products 8. Counter PR di 38.

## Update 14 — Sidebar Satu Panel ala Mekari + Analytics/Budget/Vendors (Complete, tested: iteration_13 100% + 31/31 UI regression mandiri)
User meminta sidebar diubah seperti screenshot Mekari Expense TANPA mengubah konten halaman. Opsi rekomendasi dikonfirmasi: satu panel; Monitoring = Submitted PR + tombol Create PR; Katalog Barang = Product List; Analytics = dashboard PR; Budget & Vendor fungsional sederhana (admin).

Fitur:
1. **Sidebar single panel** (`IconSidebar.jsx` ditulis ulang, class `.sidebar-single` 248px; dua panel lama dihapus): section title uppercase letter-spacing (OVERVIEW/ACTIVITIES/SETTINGS), item ikon+label, item aktif pill biru muda, footer "AssistX Enterprise". Menu: OVERVIEW → Analytics (`menu-analytics`); ACTIVITIES → Monitoring Proses Pengadaan (`menu-monitoring`, /submitted, aktif juga saat di "/"), Katalog Barang (`menu-katalog`, /sku), Budget per Dept (`menu-budget`, /budget, admin), List Database Vendor (`menu-vendors`, /vendors, admin); SETTINGS → User Management (`menu-users`, /users, admin; section disembunyikan utk non-admin).
2. **Routing**: login/register/AdminRoute redirect → `/analytics`. Create PR tetap route "/" dan diakses via tombol baru **Create Purchase Request** (`create-pr-btn`) di halaman Submitted PR (breadcrumb jadi "Activities"). Konten halaman lama TIDAK berubah.
3. **Analytics** (/analytics, semua user): dari GET /api/purchase-invoices — KPI (Total PR, Total Nilai Submitted, Submitted, Cancelled), breakdown urgency, bar Nilai PR per Department, 5 PR terbaru klik ke detail.
4. **Budget per Dept** (/budget, admin): koleksi `department_budgets`; `GET /api/budgets` (admin) → rows {department, budget, used = Σ total PR Submitted per department (aggregate), remaining}; `PUT /api/budgets` {department, amount} upsert (400 invalid dept / amount negatif). UI: tabel 10 dept + progress bar (merah jika over) + modal Set Budget.
5. **Vendor database** (/vendors, admin): koleksi `vendors` (uuid, name unik case-insensitive, contact_person, phone, email, address, timestamps); `GET/POST /api/vendors`, `PUT/DELETE /api/vendors/{id}` (semua admin-only; duplicate → 400 "Vendor already exists"). UI: search + Add/Edit modal + delete confirm.

Testid baru: menu-{analytics|monitoring|katalog|budget|vendors|users}, sidebar-footer, create-pr-btn, kpi-grid/kpi-*-value, urgency-row-*, dept-bar-*, recent-pr-{i}, budget-row/amount/used/remaining-{i}, edit-budget-{i}, budget-modal/budget-amount-input/save-budget-btn, vendor-* (search/add/modal/name-input/contact/phone/email/address/save/edit-{i}/delete-{i}/delete-modal/confirm).

Testing:
- Smoke backend curl 12/12; Playwright mandiri 31/31 PASS (struktur sidebar, redirect, KPI, budget set 75jt, vendor CRUD via UI, role visibility + redirect /budget→/analytics utk user).
- iteration_13: backend 26/26 (100%), frontend 100%, 0 bug.
- Data akhir: users Admin + Budi (ASLI), PR hanya PR-2026-0001, vendors 0, department_budgets kosong (data uji dibersihkan), 10 departments, 8 products. Counter PR di 39.

## Test Status
iteration_1..8: pass.
iteration_9 (PR detail): backend 36/37 (1 artefak uji berulang yang sama, bukan bug), frontend 100%, 0 bug nyata.
iteration_10 (edit/cancel/export): backend 8/8 baru (44/45 total, 1 artefak test-logic lama), frontend 100%, 0 bug.
iteration_11 (auth/role/user mgmt/auto-fill): backend 15/16 (1 artefak test), frontend 100%; + regression Playwright mandiri 29/29 PASS.
iteration_12 (password self-service/dept lock/admin icon): backend 23/23, frontend 34/35 (1 skipped non-bug); + regression Playwright mandiri 25/25 PASS.
iteration_13 (sidebar single panel + analytics/budget/vendors): backend 26/26, frontend 100%; + regression Playwright mandiri 31/31 PASS.

## Future (on request)
Invoice list page, edit/delete, attachments, FX rates, auth.

## Phase 15: Requestor & Detail Project (agentic edit)
- Field "Requester" diganti **"Requestor"** di seluruh app (form create, edit, detail, tabel monitoring, PDF/Excel).
- Requestor **auto-filled dari nama pendaftaran** user yang login, tidak bisa diganti (disabled di UI + dipaksa di server: create pakai full_name user, edit mempertahankan requestor asli).
- **Detail Project** = combo-box creatable: pilih dari list ATAU ketik manual. Project baru otomatis masuk master list (tanpa duplikat, case-insensitive) setelah PR disubmit dan selanjutnya bisa dipilih via dropdown.

## Phase 16: UX Purchase Request lanjutan
- Submit PR → otomatis kembali ke halaman Monitoring Proses Pengadaan.
- Client Name = combo-box creatable (seperti Detail Project); client baru otomatis masuk master list.
- Menu sidebar baru (semua user): **List Client Name** & **List Detail Project** — kelola nama (add/rename/delete). Rename ikut memperbarui PR lama; delete hanya menghapus dari dropdown (PR lama tetap).
- Level of Urgency: tooltip penjelasan pada ikon "i" + nilai dihitung ulang otomatis setiap hari terhadap Due Date (list, detail, export).
- "Reference no." → **"Notes"**: pesan titipan bebas dari requestor (tampil juga di PDF/Excel).

## Phase 17: Notifikasi Due Date & susunan form
- Monitoring: kolom Due Date + badge "Due in Xd"/"Due today"/"Overdue Xd" untuk PR <= 7 hari, plus banner peringatan jumlah PR yang segera jatuh tempo.
- Form Create PR: dimulai dari kolom auto-fill (PR Code, Request Date, Requestor, Department), lalu Due date & Urgency otomatis, Client/Project, dan Notes di paling akhir.

## Phase 18: Status pengadaan per barang
- Sidebar: "Monitoring PR" (rename) + menu baru "Monitoring Pengadaan Perangkat" = list semua request barang lintas PR tanpa pengelompokan.
- Status per barang di halaman detail PR (sebelah Amount), hanya Admin yang bisa update: Baru, Product Sourcing, Negotiation, Partially Delivered (input qty + timestamp sebagai bukti history), Awaiting Payment, Awaiting Delivery, Received by Procurement, Completed. History pengiriman & status tersimpan.
- Status PR di Monitoring PR (sebelah Total), otomatis: Baru / In Progress / Completed (semua barang completed), terhubung dengan status barang.

## Phase 19: Expense chart, Database section, Payment List
- Analytics: line chart Total Expense per Bulan (X: "Nov 26", Y: nominal) dengan filter Cash Flow (tanggal bayar) vs Income Statement (PO terbit + invoice diterima).
- Data baru per barang: tanggal terbit PO + daftar invoice vendor (multi-invoice per barang: DP s/d pelunasan) + tanggal pembayaran per invoice — dikelola Admin dari modal status barang & Payment List.
- Sidebar: section DATABASE (Katalog Barang, List Client/Project, Vendor); Payment List di Activities: semua invoice diterima lintas PR, filter paid/unpaid, catat pembayaran.
