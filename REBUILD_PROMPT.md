# MASTER PROMPT — Aplikasi Procurement "AssistX Enterprise"

> Dokumen ini adalah spesifikasi lengkap untuk membangun ulang aplikasi sampai kondisi saat ini.
> Berikan seluruh isi dokumen ini sebagai prompt kepada agent/developer baru.
> Tech stack wajib: **FastAPI (Python) + React + MongoDB**.

---

## 1. GAMBARAN UMUM

Bangun aplikasi procurement internal bernama **AssistX Enterprise — Procurement** dengan UI meniru gaya Mekari Expense (clean, putih, aksen biru). Aplikasi memiliki **autentikasi berbasis role** dan 8 halaman:

| Route | Halaman | Akses |
|---|---|---|
| `/login` | Sign in (+ Forgot password) | Publik |
| `/register` | Registrasi user | Publik |
| `/analytics` | Analytics (dashboard PR, landing setelah login) | Login |
| `/` | Create Purchase Request (diakses via tombol di halaman Submitted PR) | Login |
| `/submitted` | Submitted PR / Monitoring Proses Pengadaan | Login |
| `/submitted/:prCode` | PR Detail (view + edit inline + cancel + export) | Login |
| `/sku` | Product List (Katalog Barang) | Login |
| `/sku/:sku` | Product Detail | Login |
| `/budget` | Budget per Dept | Admin saja |
| `/vendors` | List Database Vendor | Admin saja |
| `/users` | User Management | Admin saja |

Bahasa UI: Inggris. Format angka: Indonesia (`id-ID`, titik ribuan). Format tanggal tampilan: `D MMM YYYY` (dayjs).

### Autentikasi & Role (WAJIB)
- **Admin** seeded: ID login `Admin`, password `Admin123`, role Admin, status Approved, department "Administrator". Akun Admin tidak bisa di-approve/reject/remove/reset.
- **User** mendaftar dengan: **Nama Lengkap** (menjadi ID login, case-insensitive, min 3 char, unik), **Department** (dropdown), **Password** (buatan sendiri, min 6 char) → status **Pending** → TIDAK bisa login sampai di-approve Admin. Rejected juga tidak bisa login.
- JWT (PyJWT HS256, exp 7 hari), secret di `backend/.env` (`JWT_SECRET`); password di-hash PBKDF2-SHA256 (100.000 iterasi + salt hex).
- Role access: Admin melihat semua halaman + User Management; User biasa melihat seluruh bagian Purchasing (Purchases, Submitted PR, Products). Route `/users` untuk user biasa di-redirect ke `/`.
- **TopHeader** menampilkan avatar inisial + **nama lengkap user login** dan **department-nya** di bawah nama. Chip profil adalah tombol dropdown (Change Password / Log out) + tombol logout ikon terpisah.

### Password Self-Service (WAJIB)
- **Icon mata (Eye/EyeOff)** di SEMUA input password (login, register ×2, change password ×3) via komponen reusable `PasswordInput` (toggle ber-testid `{testId}-toggle`).
- **Change Password** (user login): modal dari dropdown profil — Current/New/Confirm; password lama diverifikasi; new min 6 & harus berbeda.
- **Forgot Password** (halaman login): link "Forgot password?" → form input ID → membuat reset request (`reset_requested=true`); pesan sukses mengarahkan menghubungi administrator. Ditolak untuk: nama tidak ditemukan (404), akun Admin, Pending/Rejected, atau permintaan duplikat.
- **Admin reset**: di User Management, user dengan reset request menampilkan pill "Reset requested" + tombol **Reset Password** → backend generate **temporary password 10 karakter** (tanpa karakter ambigu), ditampilkan SEKALI di modal dengan tombol Copy; set `must_change_password=true`.
- **Forced change**: login dengan temporary password → modal "Set a New Password" WAJIB (tanpa tombol close/cancel, notice oranye) hingga user menyimpan password baru.

### Aturan otomatis form PR (WAJIB, ditegakkan juga di backend)
- **Request Date** = otomatis tanggal HARI INI, field disabled (tidak bisa diisi manual). Saat edit PR, request date asli dipertahankan & tetap disabled. Backend meng-override input client.
- **Level of Urgency** = otomatis dari selisih hari ini → Due Date (read-only, live saat due date berubah, dihitung ulang saat edit relatif hari ini):
  - 0–7 hari = **Critical**, 8–14 = **High**, 15–21 = **Medium**, ≥22 = **Low** (lewat jatuh tempo = Critical).
- **Department** (pengganti field "Organization"):
  - Role **User**: TERKUNCI — input disabled berisi department pendaftaran (hint "Follows your registered department"); server-side memaksa `department = user.department` pada create & update PR.
  - Role **Admin**: dropdown bebas; default kosong.
- Default Due Date form = hari ini + 30 hari.

---

## 2. ARSITEKTUR & ATURAN TEKNIS

- Backend FastAPI di port 8001, semua route berprefix `/api`, dikelola supervisor.
- Frontend React (CRA + craco, alias `@` = `src/`), port 3000.
- MongoDB via Motor (async). **Gunakan UUID (string), JANGAN ObjectId.** Semua query keluar mengecualikan `_id`.
- Env: frontend memakai `REACT_APP_BACKEND_URL`; backend memakai `MONGO_URL` + `DB_NAME`. Jangan hardcode URL.
- Datetime selalu `datetime.now(timezone.utc).isoformat()`.
- Library backend tambahan: `pillow`, `python-multipart`, `reportlab>=4.0.0`, `openpyxl>=3.1.0`, `pyjwt`.
- Library frontend: `axios`, `react-router-dom`, `dayjs`, `sonner` (toast), `lucide-react` (ikon), `react-day-picker` v8 (kalender).
- Semua elemen interaktif & informasi penting wajib punya `data-testid` (kebab-case).

---

## 3. DESIGN SYSTEM

- Font: **Figtree** (Google Fonts), fallback sans-serif.
- Warna utama: biru `#2e6be6` (hover lebih gelap), teks judul `#101828`, teks gelap `#344054`, teks sekunder `#667085`, border `#d0d5dd`, border tipis `#eaecf0`, latar konten putih, latar app `#f6f7f9`.
- Merah destruktif `#d92d20` (hover `#b42318`); hijau badge `#47cd89`; abu badge `#98a1b0`.
- Judul halaman 22px/700; label field 13px; input 13.5px tinggi 40px radius 8px; tombol `.btn` tinggi 40px radius 8px 13.5px/600.
- Badge pill (`border-radius: 999px`): status hijau (Submitted/Active), abu (Cancelled/Inactive); urgency: Low abu, Medium biru muda, High oranye, Critical merah muda.
- Addon input (prefix `Rp` / suffix `%`): kotak abu `#e4e7ec`, teks `#344054`.
- Modal: overlay `rgba(16,24,40,0.45)`, kotak putih radius 14px, header/body/footer terpisah border tipis.
- Toast memakai Sonner, ikuti tema aplikasi.

### Top Header
Logo gambar **AssistX Enterprise** (file `frontend/public/assistx-logo.png`) dengan teks kecil "PROCUREMENT" di bawahnya; kanan: ikon plus, search, lonceng dengan badge merah "9+", grid apps, **avatar inisial + nama lengkap user login / department user** (`header-user-name`, `header-user-department`), dan **tombol logout** (`header-logout-btn`).

### Sidebar SATU PANEL (gaya Mekari Expense) — WAJIB
Satu panel putih lebar 248px di kiri (di bawah TopHeader), BUKAN dua panel. Isi:
- Section title uppercase kecil ber-letter-spacing: **OVERVIEW**, **ACTIVITIES**, **SETTINGS**.
- Item menu = tombol dengan ikon lucide (17px) + label 13px, radius 8px; item aktif = pill biru muda (`#eef4ff`) + teks/ikon biru + semibold.
- Struktur menu:
  - OVERVIEW → **Analytics** (`menu-analytics`, ikon BarChart3) → `/analytics` — semua user.
  - ACTIVITIES → **Monitoring Proses Pengadaan** (`menu-monitoring`, ikon ClipboardList) → `/submitted`, AKTIF juga saat route `/`; **Katalog Barang** (`menu-katalog`, ikon Package) → `/sku`; **Budget per Dept** (`menu-budget`, ikon Wallet, admin-only) → `/budget`; **List Database Vendor** (`menu-vendors`, ikon Building2, admin-only) → `/vendors`.
  - SETTINGS → **User Management** (`menu-users`, ikon Users, admin-only) → `/users`. Section SETTINGS disembunyikan seluruhnya untuk non-admin.
- Footer kecil abu di bawah: "AssistX Enterprise" (`sidebar-footer`).
- Redirect default setelah login/register dan redirect AdminRoute non-admin = `/analytics`.
- Create Purchase Request TIDAK ada di menu; diakses via tombol primary **"Create Purchase Request"** (`create-pr-btn`, ikon Plus) di toolbar halaman Submitted PR; breadcrumb halaman Submitted PR = "Activities".

### Halaman Auth & User Management
- **Login/Register**: layout standalone terpusat (`auth-shell` + `auth-card` putih radius 16, shadow lembut) berisi logo AssistX + "PROCUREMENT", judul, error box merah muda, tombol primary full-width, link silang login↔register.
- **Register**: field Full Name / Department (SelectField dari GET /api/departments) / Password / Confirm Password; validasi client-side; setelah sukses tampil layar sukses (ikon centang hijau) "awaiting admin approval" + tombol ke Sign in.
- **User Management** (`/users`, admin): tabel user (No | Full Name | Department | Role | Status pill: Pending oranye/Approved hijau/Rejected merah muda | Registered | Actions). Actions: Approve (btn primary kecil, untuk Pending/Rejected), Reject (btn danger-outline kecil, untuk Pending), Remove (btn secondary kecil + ikon trash, dengan modal konfirmasi) — baris Admin tanpa aksi ("-"). Di bawahnya kartu **Departments**: chips daftar department + input & tombol Add (POST /api/departments).

---

## 4. BACKEND — API CONTRACT LENGKAP

### Model Pydantic
```
LineItemIn: product(str), description(str=""), qty(float), unit(str="Pcs"),
            unit_price(float), vat_percent(float=0), wht_percent(float=0)

PurchaseInvoiceIn: request_date(str=""), due_date(str), client_name="", department="",
    reference_no="", detail_project="", requester="", level_of_urgency="",
    term_of_payment="", currency="IDR - Indonesian Rupiah",
    price_include_vat(bool=False), price_include_wht(bool=False),
    line_items(List[LineItemIn])

ProductUpdate: name(str), description="", unit="Pcs", unit_price(float=0), status="Active"
RegisterIn: full_name(str), department(str), password(str)
LoginIn: login_id(str), password(str)
DepartmentIn: name(str)
```

### Skema koleksi `users`
`id`(uuid), `full_name`, `full_name_lower`(untuk lookup unik case-insensitive), `department`, `role`("Admin"|"User"), `status`("Pending"|"Approved"|"Rejected"), `password_salt`, `password_hash`, `created_at`, `approved_at`, `rejected_at`, `must_change_password`(bool), `reset_requested`(bool), `reset_requested_at`, `password_reset_at`, `password_changed_at`.

### Rumus kalkulasi (server-side, identik dengan frontend)
```
base       = qty × unit_price          (per item)
vat_amount = base × vat_percent / 100
wht_amount = base × wht_percent / 100
amount     = base + vat_amount − wht_amount   (per item)
subtotal   = Σ base
vat_total  = Σ vat_amount
wht_total  = Σ wht_amount
total      = subtotal + vat_total − wht_total
```

### Endpoint
**Publik (tanpa token):**
| Method & Path | Perilaku |
|---|---|
| `POST /api/auth/register` | Validasi (nama ≥3 unik case-insensitive, department valid, password ≥6) → buat user Pending |
| `POST /api/auth/login` | Verifikasi kredensial (401 "Invalid ID or password"); Pending → 403 "Your account is awaiting admin approval"; Rejected → 403 "Your registration was rejected..."; sukses → `{token, user}` (user memuat `must_change_password`) |
| `POST /api/auth/forgot-password` | `{login_id}`; 404 "No account found with that name"; Admin → 400; Pending/Rejected → 400; duplikat → 400 "already been submitted"; sukses set `reset_requested=true` |
| `GET /api/departments` | Daftar nama department (dipakai form register) |

**Butuh Bearer token (user Approved):** semua endpoint di bawah — tanpa token → 401.
| Method & Path | Perilaku |
|---|---|
| `GET /api/auth/me` | Profil user login |
| `POST /api/auth/change-password` | `{old_password, new_password}`; 400 "Current password is incorrect" / new <6 / new == old; sukses update hash + clear `must_change_password` |
| `GET /api/master-data` | Satu payload: `clients, projects, urgency_levels, departments, requesters, terms, currencies, units, products` |
| `GET /api/products/{sku}` | Detail produk, 404 jika tidak ada |
| `POST /api/products` | Tambah produk; SKU auto berurutan `SKU-NNNN`; validasi nama/unit/harga/status |
| `PUT /api/products/{sku}` | Update name/description/unit/unit_price/status; validasi status hanya `Active`/`Inactive` |
| `DELETE /api/products/{sku}` | Hapus produk |
| `POST /api/products/{sku}/images` | Upload multipart; tolak non-gambar; maks 5 foto ("Maximum 5 images per product"); resize PIL sisi terpanjang 600px → JPEG base64 data-URL disimpan di array `images` |
| `DELETE /api/products/{sku}/images/{index}` | Hapus foto per index; 400 jika index invalid |
| `POST /api/purchase-invoices` | **Server meng-override**: `request_date` = hari ini (UTC), `level_of_urgency` = derive dari due_date. Validasi (due_date wajib; minimal 1 line item; qty>0; harga≥0; VAT/WHT 0–100 dengan pesan `Line {n}: ...`); generate `pr_code` unik berurutan `PR-YYYY-NNNN` via koleksi `counters`; hitung totals; simpan dengan `id`(uuid4), `status="Submitted"`, `created_at` |
| `GET /api/purchase-invoices` | List semua, sort `created_at` desc |
| `GET /api/purchase-invoices/{pr_code}` | Detail; 404 "Purchase request not found" |
| `PUT /api/purchase-invoices/{pr_code}` | Edit PR: **request_date asli dipertahankan**, urgency dihitung ulang dari due_date baru; recompute totals, set `updated_at`. **Jika status Cancelled → 400 "Cancelled purchase request cannot be edited"** |
| `POST /api/purchase-invoices/{pr_code}/cancel` | Set `status="Cancelled"` + `cancelled_at`. Jika sudah Cancelled → 400 "Purchase request is already cancelled" |
| `GET /api/purchase-invoices/{pr_code}/pdf` | PDF via ReportLab (A4; header "AssistX Enterprise — Procurement", judul "Purchase Request {pr_code}", status, grid info 2 pasang kolom **dengan label Department**, tabel produk bergaris, blok totals kanan). `Content-Disposition: attachment; filename="{pr_code}.pdf"`. **Jika Cancelled → 400 "Cancelled purchase request cannot be exported"** |
| `GET /api/purchase-invoices/{pr_code}/excel` | XLSX via OpenPyXL (sheet "Purchase Request": judul, status, pasangan info, tabel produk berheader abu + border, totals; number_format `#,##0`). Attachment `{pr_code}.xlsx`. **Jika Cancelled → 400 sama seperti PDF** |

**Admin-only (403 untuk role User):**
| Method & Path | Perilaku |
|---|---|
| `GET /api/users` | Daftar semua user (tanpa field password), sort created_at desc |
| `POST /api/users/{id}/approve` | Status → Approved + `approved_at`; akun Admin → 400 |
| `POST /api/users/{id}/reject` | Status → Rejected + `rejected_at`; akun Admin → 400 |
| `DELETE /api/users/{id}` | Hapus user; akun Admin → 400 "Admin account cannot be removed" |
| `POST /api/users/{id}/reset-password` | Generate temporary password 10 char → return `{temp_password, user}`; set `must_change_password=true`, clear `reset_requested`; akun Admin → 400 |
| `POST /api/departments` | Tambah department (unik case-insensitive) → return daftar terbaru |
| `GET /api/budgets` | Rows `{department, budget, used, remaining}` utk 10 department; `used` = Σ `total` PR status Submitted per department (aggregate) |
| `PUT /api/budgets` | `{department, amount}` upsert ke koleksi `department_budgets`; 400 jika department tidak valid atau amount < 0 |
| `GET /api/vendors` | Daftar vendor sort by name |
| `POST /api/vendors` | `{name*, contact_person, phone, email, address}`; name unik case-insensitive → 400 "Vendor already exists" |
| `PUT /api/vendors/{id}` | Update vendor (cek duplikat nama exclude diri sendiri) |
| `DELETE /api/vendors/{id}` | Hapus vendor (aksi eksplisit admin dengan modal konfirmasi) |

### Skema koleksi tambahan
- `department_budgets`: `{department, amount, updated_at}` (upsert per department).
- `vendors`: `{id(uuid), name, contact_person, phone, email, address, created_at, updated_at}`.

### Seed data (idempotent saat startup; JANGAN menimpa edit user — pakai pola insert-if-missing)
- `master_clients`: PT Maju Bersama, PT Sinar Teknologi, CV Karya Digital, PT Nusantara Sejahtera, PT Central Perk Indonesia
- `master_projects`: Website Development, Mobile App Project, AI Implementation, Data Center Upgrade, Office Renovation
- `master_urgency`: Low, Medium, High, Critical
- `master_departments`: Operations, AI, PM & Delivery, Marketing, Finance, Human Resources, Legal, Sales, Pre-Sales, Research and Development (Admin dapat menambah via User Management)
- `users`: seed akun Admin (lihat bagian Autentikasi)
- `master_requesters`: Christin Purnama Sari, Budi Santoso, Andi Wijaya, Siti Rahma
- `master_terms`: Net 15, Net 30, Net 45, Net 60, Cash on Delivery
- `master_currencies`: IDR - Indonesian Rupiah, USD - US Dollar, SGD - Singapore Dollar, EUR - Euro
- `master_units`: Pcs, Box, Unit, Set, Pack
- `master_products` — 8 produk (sku, name, unit=Pcs, unit_price, description, status=Active, images = 5 URL foto stok Unsplash yang relevan per produk):
  1. SKU-0001 The Library-Go-Round — 4.800.000
  2. SKU-0002 Copper Page Nib Bookends — 320.000
  3. SKU-0003 Golden Quill Pen Set — 750.000
  4. SKU-0004 Marble Desk Organizer — 1.250.000
  5. SKU-0005 Leather Bound Journal — 450.000
  6. SKU-0006 Vintage Brass Compass — 890.000
  7. SKU-0007 Artisan Coffee Hamper — 650.000
  8. SKU-0008 Premium Tea Collection — 520.000

---

## 5. FRONTEND — SPESIFIKASI PER HALAMAN

### Helper (`src/lib/format.js`)
`formatID` (toLocaleString id-ID), `parseNumeric` (strip non-digit), `currencyPrefix` (IDR→Rp, USD→$, SGD→S$, EUR→€), `computeTotals(lines)` dan `lineAmount(line)` yang meniru rumus backend — persen hanya dihitung bila checkbox include per item tercentang.

### Komponen field custom (bukan elemen HTML default)
- **SelectField**: tombol trigger + dropdown menu custom, opsi ber-testid `{testId}-option-{slug}`, chevron,状態 selected bercentang.
- **DateField**: tombol + popover kalender `react-day-picker`, tampilan `D MMM YYYY`, ikon Calendar.
- **SearchableSelect**: input pencarian produk + dropdown hasil filter (menampilkan nama + harga terformat), dipakai untuk menambah baris produk.

### 5a. Create Purchase Request (`/`)
- Breadcrumb "Purchase Request", judul "Create Purchase Request".
- Grid form 4 kolom: **PR Code** (disabled, tampil `[Auto-Generated]`, terisi kode setelah submit) · **Request Date** (input DISABLED, otomatis hari ini, hint "Automatically set to today") · Client Name · **Department** (prefilled dari department user login) · Reference no. (input teks) · Due date* (DateField, default hari ini+30) · Detail Project (combo-box: pilih dari list ATAU ketik manual; project baru otomatis masuk master list saat submit) · **Requestor** (disabled, auto-filled dari nama pendaftaran user login; server-side juga memaksa) · **Level of Urgency** (display read-only berisi badge urgency otomatis dari Due date, hint "Automatically set from Due date") · Term of payment · Currency. Dropdown dari `GET /api/master-data`.
- Prefill demo 2 baris: "The Library-Go-Round" (Hampers for division, 100 Pcs × 4.800.000, VAT 11% on) dan "Copper Page Nib Bookends" (Hampers for staff, 50 Pcs × 320.000, WHT 5% on).
- Dua checkbox global "**Price Include VAT**" & "**Price Include WHT**": master toggle semua baris (centang → isi default VAT 11 / WHT 2 di tiap baris; hapus centang → kosongkan); otomatis tercentang bila semua baris tercentang.
- Tabel line items: Product (SelectField, hanya produk **Active**) | Description | Qty (numeric) | Unit (SelectField) | Unit price (prefix Rp, format id-ID) | VAT (checkbox per item + input % disabled bila unchecked, clamp 0–100) | WHT (idem) | Amount (read-only, live) | tombol minus hapus baris. Baris terakhir = SearchableSelect "Search product" untuk menambah baris (default qty 1, harga produk, ikut status toggle global).
- Ringkasan kanan-bawah: Subtotal, Total VAT, Total WHT (ditampilkan dengan minus), Total.
- Validasi sebelum submit: tanggal wajib, minimal 1 baris, qty > 0; tampilkan pesan error per field + toast.
- Tombol **Cancel** (reset ke prefill) dan **Submit** (POST; sukses → toast "Purchase request {kode} submitted successfully", kode tampil di field PR Code; loading state anti double-submit).

### 5b. Submitted PR (`/submitted`)
- Breadcrumb "Purchasing", judul "Submitted PR", kotak pencarian (PR code/client/project/requestor) + penghitung "N PR".
- Tabel: No. | PR Code (badge) | Request Date | Client Name | Detail Project | Requestor | Urgency (badge warna) | Total (kanan, prefix currency).
- Baris klik-able (hover highlight, Enter keyboard) → `/submitted/{pr_code}`. Empty state & loading state.

### 5c. PR Detail (`/submitted/:prCode`) — TERMASUK FITUR EDIT/CANCEL/EXPORT
**Mode View:**
- Breadcrumb "Submitted PR" (navigasi kembali), judul = PR code, **badge status** (`pr-status-badge`: hijau "Submitted" / abu "Cancelled"), badge urgency.
- **Toolbar aksi di kanan title row** (`pr-actions`, hanya di mode view):
  - `Export PDF` (`export-pdf-btn`, ikon FileText) & `Export Excel` (`export-excel-btn`, ikon FileSpreadsheet) — tombol sekunder; **disabled bila status Cancelled** (tooltip "Cancelled purchase request cannot be exported").
  - `Edit` (`edit-pr-btn`, ikon Pencil) & `Cancel PR` (`cancel-pr-btn`, ikon Ban, gaya outline merah) — **hanya tampil bila status Submitted**.
- Bila Cancelled: tampil **banner merah muda** (`cancelled-banner`, ikon AlertCircle): "This purchase request was cancelled on {tanggal}. It can no longer be edited or exported."
- Kartu "Request information": grid 2 kolom pasangan label–nilai (PR Code, Request Date, Due date, Client Name, Organization, Reference no., Detail Project, Requestor, Level of Urgency badge, Term of payment, Currency, Submitted at `D MMM YYYY, HH:mm`, dan **Last updated** bila `updated_at` ada).
- Tabel "Products" read-only (Product, Description, Qty, Unit, Unit price, VAT %, WHT %, Amount) + ringkasan totals sama seperti create.
- **Export**: `axios.get(..., { responseType: "blob" })` → buat object URL → anchor `download="{pr_code}.pdf|.xlsx"` → klik → revoke. Error blob di-parse JSON untuk pesan toast. State loading "Exporting...".

**Mode Edit (inline, `pr-edit-form`)** — klik Edit mengganti isi halaman menjadi form:
- Sama persis dengan form Create (grid field prefilled dari data PR, PR Code disabled, toggle global VAT/WHT, tabel line-items editable + SearchableSelect tambah baris, live totals, validasi sama). Mapping: baris ber-`includeVat = vat_percent > 0`, dst.
- Tombol bawah: **Discard** (`discard-edit-btn`, kembali ke view tanpa simpan, toast info) dan **Save Changes** (`save-edit-btn`, PUT; sukses → toast, kembali ke view dengan data respons; error → tampilkan `detail` dari backend).

**Cancel PR:**
- Klik → modal konfirmasi (`cancel-confirm-modal`): judul "Cancel Purchase Request", teks "Are you sure you want to cancel **{pr_code}**? This action cannot be undone. A cancelled purchase request can no longer be edited or exported.", tombol **Keep PR** (`dismiss-cancel-btn`) dan **Yes, Cancel PR** (`confirm-cancel-btn`, merah, loading "Cancelling...").
- Sukses → status/banner/tombol ter-update tanpa reload (set state dari respons), toast sukses.

### 5d. Product List (`/sku`)
- Breadcrumb "Purchasing", judul "List SKU", pencarian nama/kode, penghitung, tombol **Add Product**.
- Tabel: No. | SKU (link klik → detail) | Product Name | Unit | Status (pill hijau/abu) | Unit Price | tombol trash per baris (modal konfirmasi hapus → DELETE).
- Modal Add Product: nama* , deskripsi, unit (dropdown), harga (prefix Rp), status (dropdown), dan **upload foto** (preview + X hapus client-side; foto diupload setelah produk dibuat, maks 5). SKU dibuat otomatis backend.

### 5e. Product Detail (`/sku/:sku`)
- Breadcrumb "Products", judul nama produk + badge status (hijau Active / abu Inactive).
- Kartu "Product information": Product name, Product code (SKU), Description (See more/See less bila panjang), Unit, Unit price — dengan tombol pensil **Edit** → modal edit (nama, deskripsi, unit dropdown, harga Rp, status dropdown) → PUT.
- Bagian "Product images": 5 thumbnail; dalam modal edit, tiap foto punya tombol X hapus dan ada kotak "Upload" (maks 5, 5MB; hilang saat penuh); perubahan foto langsung diterapkan (independen dari Save).
- Produk Inactive tidak muncul di dropdown/pencarian produk pada form Create/Edit PR.

---

## 6. KONVENSI data-testid PENTING (untuk automation)
`pr-code-input, request-date-input, due-date-input, client-name-select, submit-btn, cancel-btn, line-row-{i}, product-select-{i}, qty-input-{i}, unit-price-input-{i}, include-vat-{i}, vat-input-{i}, include-wht-{i}, wht-input-{i}, amount-display-{i}, remove-line-{i}, search-product-input, subtotal-value, vat-total-value, wht-total-value, grand-total-value, price-include-vat-checkbox, price-include-wht-checkbox` — halaman create.
`pr-search-input, pr-table, pr-row-{i}, pr-code-{i}` — submitted list.
`pr-detail-title, pr-status-badge, pr-detail-urgency, pr-actions, export-pdf-btn, export-excel-btn, edit-pr-btn, cancel-pr-btn, cancelled-banner, pr-info-grid, prd-code, prd-request-date, prd-due-date, prd-client, prd-department, prd-project, prd-submitted-at, prd-updated-at, prd-items-table, prd-item-{i}, prd-summary, prd-subtotal, prd-vat-total, prd-wht-total, prd-grand-total, pr-edit-form, edit-request-date-input, edit-due-date-input, edit-client-select, edit-department-select, edit-detail-project-select, edit-requester-select, edit-urgency-display, edit-term-select, edit-currency-select, edit-include-vat-checkbox, edit-include-wht-checkbox, edit-line-row-{i}, edit-product-select-{i}, edit-qty-input-{i}, edit-unit-price-input-{i}, edit-vat-input-{i}, edit-wht-input-{i}, edit-amount-display-{i}, edit-remove-line-{i}, edit-search-product-input, edit-subtotal-value, edit-grand-total-value, save-edit-btn, discard-edit-btn, cancel-confirm-modal, cancel-confirm-text, dismiss-cancel-btn, confirm-cancel-btn, close-cancel-modal-btn` — PR detail.
`login-page, login-id-input, login-password-input, login-submit-btn, login-error, goto-register-link` — login.
`register-page, register-name-input, register-department-select, register-password-input, register-confirm-input, register-submit-btn, register-error, register-success, goto-login-link` — register.
`header-user-name, header-user-department, header-logout-btn` — top header.
`submenu-users, users-table, user-row-{i}, user-name-{i}, user-status-{i}, approve-user-{i}, reject-user-{i}, remove-user-{i}, remove-confirm-modal, confirm-remove-btn, dismiss-remove-btn, departments-card, departments-list, department-chip-{i}, new-department-input, add-department-btn` — user management.
Catatan form PR: `request-date-input` & `edit-request-date-input` adalah input DISABLED; `urgency-display` & `edit-urgency-display` adalah display read-only; `department-select` menggantikan organization-select.

---

## 7. KEPUTUSAN PRODUK YANG SUDAH DIKONFIRMASI USER (JANGAN DIUBAH)
1. Edit PR dilakukan **inline di halaman PR Detail** (bukan redirect ke form create).
2. **Hanya PR berstatus Submitted yang bisa di-export**; PR Cancelled ditolak backend (400) dan tombolnya disabled di UI.
3. PR Cancelled **tidak bisa diedit** (backend 400 + tombol Edit disembunyikan).
4. Checkbox VAT/WHT bekerja **per item**, checkbox global hanyalah master toggle.
5. Rumus Amount/Total persis seperti Bagian 4 (flag price_include_* TIDAK mengubah matematika, hanya auto-isi persentase default VAT 11% / WHT 2%).
6. PR Code format `PR-YYYY-NNNN`, unik & berurutan, dibuat SAAT submit (bukan saat load form).
7. Vendors & Warehouses TIDAK ada di menu.
8. Onboarding tooltip biru dari referensi TIDAK dibuat.
9. **Request Date otomatis hari ini & tidak bisa diisi manual** (create); saat edit, request date asli dipertahankan.
10. **Urgency otomatis dari Due Date**: 0–7 hari Critical, 8–14 High, 15–21 Medium, ≥22 Low (read-only; final ditentukan backend).
11. **"Organization" sudah di-rename menjadi "Department"** dengan daftar 10 department baru; satu daftar dipakai untuk pendaftaran & form PR; Admin bisa menambah department dari halaman User Management.
12. **Kredensial Admin**: ID `Admin` / password `Admin123`. ID login user = Nama Lengkap; password dibuat sendiri saat mendaftar.
13. **User baru wajib menunggu approval Admin** sebelum bisa login; Admin bisa approve/reject/remove user.
14. Role User biasa melihat semua submenu Purchasing (Purchases, Submitted PR, Products); halaman User Management hanya untuk Admin.
15. Department di form PR **otomatis terisi** dari department user login.
16. Header menampilkan nama & department user login (bukan lagi "Christin Purnama Sari").
17. **Icon mata (show/hide)** wajib ada di semua input password.
18. **Change password oleh user sendiri** via dropdown profil header (verifikasi password lama).
19. **Forgot password**: user ajukan reset dari halaman login → Admin generate temporary password (10 char, tampil sekali + Copy) → user login dengan temp password → **dipaksa** set password baru (modal tidak bisa ditutup).
20. **Department TERKUNCI untuk non-Admin** di form Create/Edit PR (UI disabled + server-side enforcement); Admin bebas memilih.
21. **Menu Admin/User Management berada di sidebar satu panel** section SETTINGS (admin-only).
22. **Sidebar = SATU panel gaya Mekari** dengan section OVERVIEW/ACTIVITIES/SETTINGS persis seperti Bagian "Sidebar SATU PANEL"; konten halaman existing TIDAK berubah, hanya navigasi.
23. **Analytics** adalah landing page setelah login (semua user): KPI Total PR / Total Nilai Submitted / Submitted / Cancelled, breakdown urgency, bar Nilai PR per Department, 5 PR terbaru klik ke detail — semua dihitung dari GET /api/purchase-invoices.
24. **Budget per Dept** (admin): tabel 10 department dengan Budget (set via modal, upsert), Terpakai (otomatis dari total PR Submitted per department), Sisa, dan progress bar (merah jika over budget).
25. **List Database Vendor** (admin): CRUD vendor lengkap (search, add/edit modal, delete confirm); nama vendor unik.

## 8. KRITERIA SELESAI
- Semua flow di atas berfungsi end-to-end dari UI (bukan hanya API).
- `esbuild`/build frontend tanpa error; backend tanpa error di log.
- Uji end-to-end: create PR → muncul di Submitted → detail → edit (totals ter-update) → export PDF/Excel terunduh → cancel (badge/banner/blokir edit & export) → regression form create & products tidak rusak.
- Bersihkan seluruh data uji setelah testing (PR uji dihapus dari `purchase_invoices`, produk uji dihapus).

### Phase 15 — Requestor & Detail Project creatable
- Label "Requester" → "Requestor" di semua tempat (create, edit, detail, tabel, PDF/Excel export).
- Requestor auto-filled dari `full_name` user login, input disabled; backend memaksa: POST set requester = full_name user, PUT mempertahankan requester asli.
- Detail Project memakai komponen `ComboBoxField` (dropdown + ketik manual, opsi 'Use "..." (new)', Enter/klik-luar commit). Backend `ensure_master_project()` menambah project baru ke `master_projects` (anti-duplikat case-insensitive) saat create/update PR; frontend refresh master-data setelah submit/save.
- Test IDs tetap: `requester-select` (kini input disabled), `detail-project-select`, `edit-requester-select`, `edit-detail-project-select`; tambahan: `{testId}-create-option`.

### Phase 16 — Submit redirect, Client combobox, Master list pages, urgency harian, Notes
- Create PR: setelah submit sukses `navigate("/submitted")`.
- Client Name memakai `ComboBoxField` (sama seperti Detail Project); backend `ensure_master_client()` dipanggil di POST/PUT purchase-invoices.
- Endpoint `/api/master-list/{kind}` (kind: `clients`|`projects`): GET (name + used_in_pr), POST {name}, PUT {old_name,new_name} (cascade update_many ke field PR terkait), DELETE ?name= (hanya hapus dari master; PR lama tetap).
- Halaman `pages/MasterList.jsx` dirender di route `/clients` dan `/projects` (ProtectedRoute, semua user); sidebar items `menu-clients` ("List Client Name", icon Contact) & `menu-projects` ("List Detail Project", icon FolderKanban) di section ACTIVITIES setelah Katalog Barang.
- `with_live_urgency()`: GET list/detail/export menghitung ulang level_of_urgency dari due_date vs hari ini (skip Cancelled) — urgency berubah dari hari ke hari.
- Tooltip urgency: `.info-tooltip-wrap`/`.info-tooltip` hover di label Level of Urgency (create + edit) menjelaskan 0–7 Critical, 8–14 High, 15–21 Medium, 22+ Low.
- Label "Reference no." → "Notes" di create/edit/detail/PDF/Excel; field DB tetap `reference_no`, placeholder "Any message or request from the requestor (optional)".
- Test IDs baru: `menu-clients`, `menu-projects`, `masterlist-*` (search-input, count, table, row-{i}, name-{i}, usage-{i}, edit/delete-masterlist-{i}, modal, name-input, save/cancel, delete modal), `urgency-info-wrap`, `urgency-tooltip`, `client-name-select(-create-option)`.

### Phase 17 — Due date warning & form order
- SubmittedPR: helper `daysToDue(inv)` (diff hari, skip Cancelled) dan `dueWarning(inv)` (<0 "Overdue Xd" merah, 0 "Due today" merah, 1-7 "Due in Xd" amber). Banner `.due-alert` (testid `due-alert`) tampil jika ada PR due <= 7 hari. Kolom tabel: No | PR Code | Request Date | Client | Project | Requestor | **Due Date** (testid `pr-due-{i}`, badge `pr-due-badge-{i}`) | Urgency | Total; grid `42px 128px 108px 1fr 1fr 0.85fr 150px 95px 140px`.
- Create PR form order: PR Code, Request Date, Requestor, Department (auto-fill) → Due date, Level of Urgency, Client Name, Detail Project → Term of payment, Currency, Notes (`.notes-field` grid-column span 2, paling akhir).

### Phase 18 — Item procurement status
- Line item fields: `item_id` (uuid), `item_status` (default "Baru"), `delivered_qty`, `delivery_log` [{qty,timestamp,by}], `status_history` [{status,timestamp,by,delivered_qty?}]. `merge_item_tracking(computed_lines, existing)` menjaga status saat PUT PR (match item_id; frontend edit meneruskan `item_id`). Backfill startup untuk PR lama.
- ITEM_STATUSES: Baru, Product Sourcing, Negotiation, Partially Delivered, Awaiting Payment, Awaiting Delivery, Received by Procurement, Completed.
- `PUT /api/purchase-invoices/{pr}/items/{item_id}/status` (admin only; body {status, delivered_qty}); Partially Delivered wajib qty>0, kumulatif <= qty item; tolak PR Cancelled.
- `GET /api/procurement-items`: flat list item lintas PR non-Cancelled. `pr_progress_status()` → field `progress_status` di semua respons invoice (Baru/In Progress/Completed/Cancelled).
- Frontend: sidebar "Monitoring PR" + "Monitoring Pengadaan Perangkat" (menu-perangkat, /items, PackageSearch); `ProcurementItems.jsx` export `ITEM_STATUSES`/`itemStatusClass`; PRDetail kolom Status (btn `prd-item-status-btn-{i}`, modal `item-status-modal`, select `item-status-select`, input `delivered-qty-input`, history `delivery-history`/`status-history`); SubmittedPR kolom Status (`pr-progress-{i}`). Grid: prd-table 9 kolom, pr-table 10 kolom.

### Phase 19 — Expense chart, Database section, invoices
- Item fields tambahan: `po_date` (str) & `invoices[]` {invoice_id, invoice_no, invoice_date, amount, payment_date, created_at, by}; dipertahankan di merge_item_tracking; backfill startup ($or elemMatch item_id/invoices missing).
- Endpoints (require_admin, PR non-Cancelled): PUT /purchase-invoices/{pr}/items/{iid}/po-date {po_date}; POST .../items/{iid}/invoices {invoice_no, invoice_date, amount>0}; PUT .../invoices/{inv_id}/payment {payment_date, ""=batal}; DELETE .../invoices/{inv_id}. GET /payment-list (baris per invoice, non-cancelled, sort invoice_date desc). GET /expense-chart → [{month, label "Nov 26", cash_flow(payment_date), income_statement(invoice_date & po_date terisi)}].
- Sidebar SECTIONS: OVERVIEW(Analytics) / ACTIVITIES(Monitoring PR, Monitoring Pengadaan Perangkat, Payment List /payments icon Receipt, Budget admin) / DATABASE(Katalog, Clients, Projects, Vendors admin) / SETTINGS(Users).
- `PaymentList.jsx`: filter All/Unpaid/Paid (payment-filter-btn), unpaid total pill, Catat Bayar modal (payment-date-input, save/clear). PRDetail modal: blok `po-invoice-block` (po-date-input + save-po-date-btn; invoice-no/date/amount-input + add-invoice-btn; delete-invoice-{id} konfirmasi 2-klik).
- Analytics: recharts LineChart (expense-chart-card, toggle expense-basis-cash_flow/income_statement, compactRp y-ticks rb/jt/M).
