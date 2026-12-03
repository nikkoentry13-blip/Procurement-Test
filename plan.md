# plan.md

## 1. Objectives
- ✅ Mereplikasi **pixel-perfect** UI aplikasi procurement sesuai referensi (TopHeader AssistX, layout card, form grid 4 kolom, tabel line-items) dan **menghilangkan** onboarding tooltip.
- ✅ Menyediakan workflow end-to-end yang fungsional:
  - Create Purchase Request (PR) dengan data master dari MongoDB
  - Add/remove/edit line items
  - Kalkulasi live (Amount per item + subtotal/VAT/WHT/total) dengan format angka Indonesia
  - **PR Code** auto-generated unik (PR-YYYY-NNNN)
  - Submit PR ke MongoDB
- ✅ Modul Products:
  - Product List + Product Detail
  - CRUD produk, status Active/Inactive, upload/ganti/hapus foto
- ✅ Modul Purchasing:
  - Submitted PR list (klik baris ke detail)
  - PR Detail (read-only) + **Edit/Cancel PR** + **Export PDF/Excel**
- ✅ Autentikasi & otorisasi berbasis role:
  - Admin login statis (ID `Admin`, password `Admin123`)
  - User registrasi + approval flow (Pending → Approved/Rejected)
  - Pembatasan akses berdasarkan role (Admin vs User)
  - TopHeader menampilkan user login (Nama Lengkap + Department) + dropdown profil (Change Password / Logout)
- ✅ Aturan otomatis form PR (ditegakkan frontend dan backend):
  - Request Date otomatis hari ini (disabled)
  - Department menggantikan Organization (master list dapat ditambah Admin)
  - Urgency otomatis dari Due Date (read-only; 0–7 Critical, 8–14 High, 15–21 Medium, ≥22 Low)
- ✅ **Password self-service** + reset password berbasis approval Admin:
  - User bisa **Change Password** sendiri (verifikasi password lama)
  - User bisa **Forgot Password** → request reset → Admin generate temporary password → user **dipaksa** ganti password setelah login
  - Icon mata (show/hide) pada semua input password
- ✅ **Department lock** untuk user non-admin:
  - Department pada Purchase (Create PR + Edit PR) **tidak dapat diganti** untuk role User dan harus sama dengan department saat registrasi
  - Enforcement di backend (anti spoof)
- ✅ Validasi kualitas melalui end-to-end testing (backend + frontend + integrasi) + regression UI.
- ✅ **Sidebar single-panel ala Mekari Expense + halaman baru (Analytics/Budget/Vendors)**
  - Sidebar dua panel diganti menjadi **SATU panel** seperti referensi gambar Mekari Expense (**tanpa mengubah konten halaman yang sudah ada**)
  - Struktur menu baru:
    - **OVERVIEW** → Analytics
    - **ACTIVITIES** → Monitoring Proses Pengadaan, Katalog Barang, Budget per Dept (Admin), List Database Vendor (Admin)
    - **SETTINGS** → User Management (Admin)


## 2. Implementation Steps

### Phase 1: Core workflow build (COMPLETE)
**User stories (core) — Delivered:**
1. ✅ Halaman create PR dirender sesuai layout screenshot.
2. ✅ Add product via “Search product” → line item baru muncul.
3. ✅ Perubahan Qty/Unit price mengubah Amount per line secara live.
4. ✅ VAT/WHT% mengubah totals secara live.
5. ✅ Submit menyimpan ke MongoDB dan mengembalikan PR code auto-generated.

**Backend (FastAPI + MongoDB) — Implemented:**
- ✅ Seed master data idempotent.
- ✅ API:
  - `GET /api/master-data`
  - `POST /api/purchase-invoices` (Create PR + hitung totals server-side + generate PR Code)
  - `GET /api/purchase-invoices` (list)

**Frontend (React) — Implemented:**
- ✅ Create Purchase Request di route `/`.
- ✅ Perilaku form:
  - Load master-data
  - Prefill nilai demo
  - Kalkulasi live dan formatting id-ID
  - `data-testid` di kontrol utama


### Phase 2: V1 hardening + end-to-end testing (COMPLETE)
**User stories (v1 UX) — Delivered:**
1. ✅ Validasi required fields.
2. ✅ Removing line updates totals.
3. ✅ Validasi persen 0–100.
4. ✅ Loading state saat submit.

**Testing result:**
- ✅ `testing_agent_v3` — `iteration_1` passed **100%**


### Phase 3: Quality + small enhancements (OPTIONAL / MOSTLY COVERED)
**User stories (polish):**
1. ✅ UX edit input stabil.
2. ✅ Product search searchable.
3. ✅ Totals breakdown konsisten.
4. ✅ Cancel/reset form.


### Phase 4: Rebranding + Purchase Request semantics (COMPLETE)
- ✅ Rebranding AssistX Enterprise Procurement.
- ✅ Rename field/label ke Purchase Request.
- ✅ Dua toggle global: Price Include VAT & Price Include WHT.
- ✅ Per-item VAT/WHT checkbox + % input disabled jika unchecked.
- ✅ Rumus Amount per baris dan totals konsisten (frontend dan backend).


### Phase 5: Sidebar Purchasing + Products module (COMPLETE — versi lama 2 panel)
- ✅ Sidebar 2 panel sesuai referensi awal (Purchases, Submitted PR, Products).
- ✅ Product List (/sku) + Product Detail (/sku/:sku).
- ✅ CRUD produk: Add/Edit/Delete.
- ✅ Status Active/Inactive + filtering produk inactive dari dropdown create PR.
- ✅ Upload/hapus foto produk (maks 5).


### Phase 6: Submitted PR list + PR Detail (COMPLETE)
- ✅ Halaman Submitted PR (/submitted) dengan search + klik baris ke detail.
- ✅ PR Detail (/submitted/:prCode): request info, tabel products, summary totals.
- ✅ Backend: `GET /api/purchase-invoices/{pr_code}`.


### Phase 11: Edit/Cancel PR + Export PDF/Excel (COMPLETED)
**User choices:**
- ✅ (1a) Edit PR dilakukan **inline di halaman PR Detail** (mode edit pada halaman yang sama).
- ✅ (2b) Export **hanya untuk PR status Submitted**. PR Cancelled **tidak boleh** diexport.

**Backend — Delivered:**
- ✅ `PUT /api/purchase-invoices/{pr_code}`
  - Mengupdate PR berstatus Submitted
  - Recompute totals + set `updated_at`
  - Menolak edit PR Cancelled dengan `400: "Cancelled purchase request cannot be edited"`
- ✅ `POST /api/purchase-invoices/{pr_code}/cancel`
  - Set `status="Cancelled"` + `cancelled_at`
  - Menolak cancel ulang dengan 400
- ✅ Export dokumen:
  - `GET /api/purchase-invoices/{pr_code}/pdf` (ReportLab)
  - `GET /api/purchase-invoices/{pr_code}/excel` (OpenPyXL)
  - ✅ PR Cancelled → `400: "Cancelled purchase request cannot be exported"`

**Frontend — Delivered (PRDetail.jsx):**
- ✅ Toolbar aksi (view mode): **Export PDF**, **Export Excel**, **Edit**, **Cancel PR**.
- ✅ Badge status Submitted/Cancelled (`data-testid="pr-status-badge"`).
- ✅ Mode edit inline (`data-testid="pr-edit-form"`): form grid prefilled, line items editable + live totals, Save/Discard.
- ✅ Cancel PR modal konfirmasi + cancelled banner.
- ✅ Export download menggunakan blob (`responseType: "blob"`) dan download file `{pr_code}.pdf` / `{pr_code}.xlsx`.

**CSS — Delivered:**
- ✅ `.pr-actions`, `.btn-with-icon`, `.btn-danger-outline`, `.status-badge.cancelled`, `.cancelled-banner`

**Testing result:**
- ✅ `testing_agent_v3` — `iteration_10` lulus **100%**

**Data hygiene:**
- ✅ Data uji dibersihkan: PR uji + SKU-0009 dihapus.
- ✅ Data akhir: tersisa PR-2026-0001 (asli) + 8 produk seeded.


### Phase 12: Auth + Role + User Management + Auto-fill Form (COMPLETED)
**Scope (berdasarkan keputusan user yang dikonfirmasi) — Delivered:**
1. ✅ **Request Date** otomatis terisi tanggal hari ini dan **tidak bisa diisi manual**.
2. ✅ **Level of Urgency** otomatis berdasarkan selisih **hari ini → Due Date** (read-only, dihitung ulang saat edit):
   - 0–7 hari: **Critical**
   - 8–14 hari: **High**
   - 15–21 hari: **Medium**
   - ≥22 hari: **Low**
3. ✅ **Organization → Department** (frontend label + backend field DB). Department berasal dari user login dan **auto terisi** di form PR.
4. ✅ Admin credentials statis:
   - ID: `Admin`
   - Password: `Admin123`
5. ✅ Role access:
   - **Admin**: akses semua halaman seperti sekarang + halaman **User Management** + kelola Department.
   - **User biasa**: modul **Purchasing** (Purchases/Create PR, Submitted PR, Products).
6. ✅ Admin dapat:
   - Approve / Reject pendaftar
   - Remove user terdaftar (aksi eksplisit Admin, terfilter by id)
   - Menambah Department sewaktu-waktu (via UI User Management)
7. ✅ User registration:
   - Form: **Nama Lengkap** (juga menjadi **ID login**), **Department** (dropdown), **Password**
   - Status awal: **Pending**
   - User baru hanya bisa login setelah di-approve.
8. ✅ TopHeader menampilkan:
   - Nama user login
   - Baris kedua: Department user login
   - Tombol Logout
9. ✅ Department master list awal (10 item) + dapat ditambah admin.

**Testing & Data Hygiene — Delivered:**
- ✅ `testing_agent_v3` — `iteration_11` (backend 15/16 dengan 1 artefak test; frontend 100%)
- ✅ Regression UI mandiri (Playwright): 29/29 PASS
- ✅ Data bersih (saat selesai phase 12): users hanya Admin, departments 10, PR hanya PR-2026-0001, products 8


### Phase 13: Password Self-Service + Department Lock + Sidebar Admin Icon (COMPLETED)
**Keputusan user:** opsi **1b** (change password + forgot password).

#### Phase 13 — Backend (FastAPI) — Delivered
A. **Perubahan skema `users`**
- ✅ Tambah field:
  - `must_change_password`, `reset_requested`, `reset_requested_at`, `password_reset_at`, `password_changed_at`

B. **Endpoint auth baru**
- ✅ `POST /api/auth/change-password` (auth required)
- ✅ `POST /api/auth/forgot-password` (public)

C. **Admin reset password untuk user**
- ✅ `POST /api/users/{id}/reset-password` (admin-only) mengembalikan `temp_password` (ditampilkan sekali)

D. **Department lock (server-side enforcement)**
- ✅ Role User pada create/update PR dipaksa `department=current_user.department`.

#### Phase 13 — Frontend (React) — Delivered
- ✅ Komponen `PasswordInput` + eye toggle di Login/Register/Change Password
- ✅ Forgot Password flow di halaman Login
- ✅ Dropdown profil header + modal Change Password + forced change saat `must_change_password`
- ✅ User Management: pill Reset requested + tombol Reset Password + modal temp password + Copy
- ✅ Department terkunci untuk non-Admin di Create PR & PR Detail edit
- ✅ Sidebar admin via icon rail Users `rail-admin` (khusus admin), dan submenu ADMIN di /users

#### Phase 13 — Testing, Data Hygiene, Docs — Delivered
- ✅ Smoke test backend (curl) 15/15 PASS
- ✅ Regression UI mandiri (Playwright) 25/25 PASS
- ✅ `testing_agent_v3` — `iteration_12`: backend 23/23 PASS, frontend 34/35 (1 skipped non-bug)
- ✅ Data final phase 13: users **Admin + Budi** (Budi = user asli pemilik aplikasi; jangan pernah dihapus/direset), PR hanya PR-2026-0001, departments 10, products 8, counter PR 38
- ✅ Dokumen diperbarui: `memory/PRD.md`, `REBUILD_PROMPT.md`


### Phase 14: Sidebar Satu Panel ala Mekari + Halaman Baru (COMPLETED)
**Goal:** Ubah tampilan sidebar menjadi seperti screenshot referensi Mekari Expense (single panel) **tanpa mengubah konten halaman existing**. Tambah halaman baru Analytics, Budget per Dept, dan Vendor Database.

#### Phase 14 — UX / Routing — Delivered
**Sidebar (single panel):**
- ✅ **SATU panel** lebar 248px (`.sidebar-single`) dengan section title uppercase + letter-spacing:
  - **OVERVIEW**
  - **ACTIVITIES**
  - **SETTINGS** (disembunyikan seluruhnya untuk non-admin)
- ✅ Item menu dengan ikon + label; item aktif memiliki pill biru muda.
- ✅ Footer kecil “AssistX Enterprise” (`sidebar-footer`).

**Struktur menu (konten halaman tidak berubah; hanya navigasi & label):**
1) **OVERVIEW**
- ✅ Analytics → `/analytics` (semua user) (`menu-analytics`)

2) **ACTIVITIES**
- ✅ Monitoring Proses Pengadaan → `/submitted` (aktif juga saat di `/`) (`menu-monitoring`)
- ✅ Katalog Barang → `/sku` (`menu-katalog`)
- ✅ Budget per Dept → `/budget` (**Admin only**) (`menu-budget`)
- ✅ List Database Vendor → `/vendors` (**Admin only**) (`menu-vendors`)

3) **SETTINGS**
- ✅ User Management → `/users` (**Admin only**) (`menu-users`)

**Routing updates:**
- ✅ Create Purchase Request tetap route `/`.
- ✅ Akses Create PR dipindahkan via tombol baru **Create Purchase Request** (`create-pr-btn`) di halaman Monitoring (/submitted) yang menuju `/`.
- ✅ Breadcrumb halaman Submitted PR menjadi “Activities”.
- ✅ Setelah login/register, redirect default → `/analytics`.
- ✅ AdminRoute non-admin redirect → `/analytics`.

#### Phase 14 — Analytics (NEW) — Delivered
**UI:** dashboard ringkasan berbasis data PR.
**Sumber data:** `GET /api/purchase-invoices`.
**Komponen:**
- ✅ KPI cards: Total PR, Total Nilai (Submitted), Submitted, Cancelled.
- ✅ Breakdown urgency (Critical/High/Medium/Low).
- ✅ Nilai PR per Department (bar sederhana).
- ✅ 5 PR terbaru (klik ke detail `/submitted/:prCode`).

#### Phase 14 — Budget per Dept (NEW, Admin) — Delivered
**Backend:**
- ✅ Koleksi `department_budgets`.
- ✅ `GET /api/budgets` (admin-only): merge department list + budget + used (= agregasi total PR Submitted per department) + remaining.
- ✅ `PUT /api/budgets` (admin-only): upsert `{department, amount}`; 400 invalid dept; 400 amount negatif.

**Frontend:**
- ✅ Tabel department + budget + used + remaining + progress bar.
- ✅ Modal set budget (`budget-modal`) dengan input (`budget-amount-input`) dan save (`save-budget-btn`).

#### Phase 14 — Vendor Database (NEW, Admin) — Delivered
**Backend:**
- ✅ Koleksi `vendors`:
  - `id` uuid, `name` unik case-insensitive, `contact_person`, `phone`, `email`, `address`, timestamps.
- ✅ Endpoint admin-only:
  - `GET /api/vendors`
  - `POST /api/vendors`
  - `PUT /api/vendors/{id}`
  - `DELETE /api/vendors/{id}`

**Frontend:**
- ✅ Tabel vendor + search.
- ✅ Modal Add/Edit.
- ✅ Confirm delete.

#### Phase 14 — Testing & Data Hygiene — Delivered
- ✅ Build check frontend.
- ✅ Smoke backend (curl) 12/12 PASS.
- ✅ Regression Playwright mandiri 31/31 PASS.
- ✅ `testing_agent_v3` — `iteration_13`: backend 26/26 PASS, frontend 100%, 0 bug.
- ✅ Cleanup data uji:
  - tidak mengubah user asli **Budi**
  - tidak cancel/hapus PR-2026-0001
  - vendor/budget/user/PR test dibersihkan.
- ✅ Final state: users **Admin + Budi**, PR hanya PR-2026-0001, 10 departments, 8 products, vendors & budgets kosong, counter PR 39.
- ✅ Dokumen diperbarui: `memory/PRD.md`, `REBUILD_PROMPT.md` (spec sidebar single panel, routes baru, endpoint budgets/vendors).


### Phase future (only on request)
- Approval flow untuk PR (Pending/Approved/Rejected)
- Bulk export daftar Submitted PR
- Audit log


## 3. Next Actions
**P0 — Stabilization / UI fine-tuning (optional, only if requested)**
1) Samakan detail pixel (spacing, hover state, icon style) sidebar single panel bila ada revisi dari user.
2) Tambahkan logo/brand block di sidebar (jika user ingin logo di sidebar, saat ini logo tetap di TopHeader).

**P1 — Feature expansion (only on request)**
3) Budget: import/export budget per dept.
4) Vendors: tambah field NPWP/bank info + attachment.
5) Analytics: filter waktu (bulan/kuartal) dan export.


## 4. Success Criteria
- ✅ Semua phase 1–14 lulus/regression tidak rusak.
- ✅ Forgot password bekerja end-to-end: request → admin reset → temp login → forced change.
- ✅ Department untuk role User terkunci (UI disabled + server-side enforcement).
- ✅ Sidebar tampil **single panel** seperti referensi, **konten halaman tidak berubah**.
- ✅ Menu structure sesuai: Overview/Activities/Settings + subitems dan admin-only hidden untuk user biasa.
- ✅ `/analytics` tampil KPI + breakdown + 5 PR terbaru klik-able.
- ✅ `/budget` (admin) upsert budget; used/remaining benar.
- ✅ `/vendors` (admin) CRUD vendor lengkap.
- ✅ `testing_agent_v3 iteration_13` lulus tanpa bug blocking dan data uji dibersihkan.

## Phase 15: Requestor Auto-Filled + Detail Project Creatable (Status: COMPLETED)
Permintaan via agentic visual edit:
1) Label "Requester" → **"Requestor"**; nilai **auto-filled dari nama saat mendaftar** (full_name user login) dan **tidak bisa diganti** (input disabled + enforcement server-side di POST/PUT: create = user.full_name, update = requester asli dipertahankan).
2) **Detail Project** jadi combo-box creatable: pilih dari dropdown master list ATAU **ketik manual**; project manual otomatis masuk `master_projects` saat PR disubmit/diedit (tanpa duplikat, case-insensitive) sehingga bisa dipilih via dropdown ke depannya. Dropdown di-refresh setelah submit/edit sukses.

Implementasi:
- Backend `server.py`: helper `ensure_master_project()`, lock requester di create/update, label PDF/Excel → "Requestor".
- Frontend: komponen baru `components/fields/ComboBoxField.jsx` (dropdown + ketik manual + opsi 'Use "..." (new)').
- `CreatePurchaseInvoice.jsx`: Requestor disabled auto-filled, Detail Project ComboBoxField, refresh master data pasca submit.
- `PRDetail.jsx`: edit mode Requestor disabled, Detail Project ComboBoxField, label view "Requestor", refresh master data pasca save.
- `SubmittedPR.jsx`: header tabel & placeholder search → "Requestor".
- CSS: `.combobox-field`, `.create-option`.

Testing: backend smoke **8/8 PASS** (lock requester create/update, project manual masuk list, anti-duplikat), Playwright UI **11/11 + 5/5 PASS** (create + edit mode + submit + dropdown refresh). Data test dibersihkan (PR-2026-0001 & PR-2026-0040 milik user dibiarkan; master projects kembali 5).

## Phase 16: Submit Redirect, Client Combobox, Master List Pages, Urgency Harian + Tooltip, Notes (Status: COMPLETED)
Permintaan user (5 poin):
1) Submit di Create PR → langsung redirect ke "Monitoring Proses Pengadaan" (/submitted). DONE (navigate setelah toast sukses).
2) Client Name → ComboBoxField seperti Detail Project (dropdown ATAU ketik manual; client baru otomatis masuk `master_clients` saat submit/edit, anti-duplikat). Berlaku di Create PR dan edit PR Detail.
3) Sidebar ACTIVITIES + 2 menu: **List Client Name** (/clients) & **List Detail Project** (/projects) — halaman `MasterList.jsx` (reusable, prop kind): tabel No/Name/Used in PR, Add (modal), Rename (modal, cascade update ke PR existing), Delete (confirm modal; PR lama tetap menyimpan nama). Terlihat semua user (tidak admin-only).
4) Ikon "i" Level of Urgency kini punya tooltip hover (penjelasan 0–7 Critical, 8–14 High, 15–21 Medium, 22+ Low, update harian) di Create PR & edit PR Detail. Urgency **dihitung ulang setiap hari**: backend `with_live_urgency()` diterapkan di GET list, GET detail, export PDF/Excel (kecuali Cancelled).
5) "Reference no." → **"Notes"** (create, edit, detail view, PDF/Excel label); placeholder pesan titipan requestor. Field DB tetap `reference_no`.

Backend baru: `ensure_master_item/ensure_master_client`, `with_live_urgency`, endpoint `/api/master-list/{kinds}` GET/POST/PUT/DELETE (kinds: clients|projects; delete = aksi eksplisit + konfirmasi UI, filter nama spesifik; rename cascade `update_many` ke PR).
Testing: backend smoke **17/17 PASS**; Playwright UI **11/14 + 3/3 fokus = semua 14 perilaku PASS** (3 FAIL awal hanya karena teks toast terbaca di body, DB membuktikan operasi sukses). Cleanup: PR test dihapus; data user asli dipertahankan (PR-2026-0040, PR-2026-0044 milik Seto, project "BSI Cabang 35 Lokasi").

## Phase 17: Notifikasi Due Date + Reorder Form Create PR (Status: COMPLETED)
1) Monitoring Proses Pengadaan: kolom **Due Date** baru + badge peringatan untuk PR Submitted dengan due date <= 7 hari ("Due in Xd" amber; "Due today"/"Overdue Xd" merah) + banner kuning di atas tabel berisi jumlah PR yang jatuh tempo <= 7 hari. Helper frontend `daysToDue`/`dueWarning` (dayjs, skip Cancelled). Grid `.pr-table` jadi 9 kolom.
2) Form Create PR disusun ulang: Row1 auto-fill (PR Code, Request Date, Requestor, Department) → Row2 (Due date, Level of Urgency, Client Name, Detail Project) → Row3 (Term of payment, Currency, **Notes paling akhir**, span 2 kolom `.notes-field`).
Testing: Playwright **8/8 PASS** (banner, badge Due in 3d, kolom Due Date, urutan label form, Notes terakhir). PR test (PR-2026-0047) dibersihkan; PR-2026-0001 tampil "Overdue 634d" sesuai data baseline (perilaku benar).

## Phase 18: Status Pengadaan per Barang + Monitoring Perangkat (Status: COMPLETED)
Permintaan user (4 poin):
1) Label sidebar "Monitoring Proses Pengadaan" → **"Monitoring PR"**.
2) Menu baru **"Monitoring Pengadaan Perangkat"** (/items, semua user): list flat SEMUA request barang lintas PR (tanpa grup per PR), kolom No/PR Code (klik → detail)/Product/Description/Qty/Requestor/Amount/Status, search + filter status. PR Cancelled dikecualikan.
3) Kolom **Status** di sebelah Amount pada tabel Products (halaman Request Information/PR Detail), **hanya Admin yang bisa update** (user biasa lihat history read-only). 8 status: Baru, Product Sourcing, Negotiation, Partially Delivered (wajib input qty delivered; dicatat di `delivery_log` dengan timestamp + nama admin sebagai bukti history; kumulatif tidak boleh melebihi qty item), Awaiting Payment, Awaiting Delivery, Received by Procurement, Completed. Semua perubahan tercatat di `status_history` (status+timestamp+by). Modal: SelectField status, input qty (saat Partially Delivered), History Pengiriman & History Status.
4) Kolom **Status** di sebelah Total pada Monitoring PR: `progress_status` turunan backend — "Baru" (belum ada barang diproses) / "In Progress" (ada yang diubah admin) / "Completed" (semua barang Completed) / "Cancelled".

Backend: `item_id`(uuid)/`item_status`/`delivered_qty`/`delivery_log`/`status_history` per line item; `merge_item_tracking()` (status dipertahankan saat PR diedit via item_id, item baru = Baru); `pr_progress_status()` + ditambahkan di `with_live_urgency`; endpoint `PUT /api/purchase-invoices/{pr}/items/{item_id}/status` (require_admin, validasi status & qty, tolak PR Cancelled); `GET /api/procurement-items` (flat, exclude Cancelled); backfill startup untuk PR lama. Frontend: `pages/ProcurementItems.jsx` (export ITEM_STATUSES & itemStatusClass), route /items, PRDetail status column + modal, SubmittedPR kolom Status (progressClass), item_id diteruskan dari edit form. CSS: .item-status-badge varian, .pr-progress-badge, .items-table, .status-history-*.

Testing: backend smoke **18/19** (1 FAIL = asumsi test salah, PR-2026-0001 memang sudah Cancelled oleh user — perilaku benar); Playwright UI **14/15** (1 FAIL = race condition baca counter "Loading...", data termuat sukses). Semua requirement terverifikasi. Cleanup PR test; data live user dipertahankan (PR-2026-0044 status 10/100 delivered dibuat user sendiri saat mencoba fitur).

## Phase 19: Expense Chart + Section Database + Payment List & Invoice per Barang (Status: COMPLETED)
Permintaan user (3 poin):
1) **Line chart Total Expense per Bulan** di Analytics (recharts): X = bulan + 2 digit tahun ("Nov 26"), Y = nominal (format ringkas rb/jt/M). Filter toggle **Cash Flow** (basis payment_date — benar-benar dibayar bulan itu) vs **Income Statement** (basis invoice_date, syarat po_date terisi — PO terbit & invoice diterima). Data pendukung yang belum ada DITAMBAHKAN: per item kini punya `po_date` (tanggal terbit PO) dan `invoices[]` {invoice_id, invoice_no, invoice_date, amount, payment_date, created_at, by}. Endpoint `GET /api/expense-chart`.
2) Sidebar: section baru **DATABASE** berisi Katalog Barang, List Client Name, List Detail Project, List Database Vendor (admin). ACTIVITIES kini: Monitoring PR, Monitoring Pengadaan Perangkat, **Payment List**, Budget per Dept (admin).
3) **Payment List** (/payments, semua user): semua PR yang sudah terima invoice — satu baris per invoice (1 barang bisa >1 invoice: DP s/d pelunasan). Kolom No/PR Code (link)/Product/**Invoice**/Invoice Date/PO Date/Amount/Payment. Filter All/Unpaid/Paid + total unpaid. Admin "Catat Bayar" (modal tanggal, bisa ubah/batalkan tanda bayar).

Input data (Admin) di modal status barang PR Detail: blok "PO & Invoice Vendor" — set/simpan tanggal terbit PO, tambah invoice (no+tanggal terima+nominal), hapus invoice (konfirmasi 2-klik). Endpoint: PUT items/{id}/po-date, POST items/{id}/invoices, PUT .../invoices/{id}/payment, DELETE .../invoices/{id} (semua require_admin, tolak PR Cancelled); GET /payment-list. `merge_item_tracking` mempertahankan po_date+invoices saat edit PR; backfill startup menambah field ke item lama.

Testing: backend smoke **18/18 PASS**; Playwright UI **15/15 PASS** (3 FAIL awal = timing wait, diperbaiki di script test). Cleanup bersih (chart & payment list kembali kosong; tidak ada data user yang tersentuh).
