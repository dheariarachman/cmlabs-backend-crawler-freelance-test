# Web Crawler - CMLabs Pre Assessment Test

## 1. Gambaran Proyek

**Nama Proyek:** Web Crawler dengan UI Sederhana  
**Deskripsi:** Aplikasi web crawler yang dapat mengekstrak berbagai data dari website seperti link, meta tag, data SEO, konten teks, gambar, serta scanner untuk SPA (Single Page Application) dan PWA (Progressive Web App). Hasil crawling disimpan dalam file HTML dan riwayat disimpan di localStorage browser.  
**Target Pengguna:** Pengguna yang perlu melakukan analisis website sederhana

---

## 2. Fitur Utama

### 2.1 Crawling Website
- Input URL untuk crawling
- Pilih tipe data yang ingin diekstrak (bisa pilih lebih dari satu):
  - **Links** - Semua tag `<a>` dengan attribute `href`
  - **Meta Tags** - Tag meta seperti title, description, og:*, dll
  - **SEO Data** - Heading (H1, H2, H3), canonical, robots, keywords
  - **Text Content** - Semua teks visible dari halaman
  - **Images** - Semua URL gambar dengan alt text
  - **SPA Scanner** - Deteksi apakah website adalah Single Page Application
  - **PWA Scanner** - Deteksi apakah website adalah Progressive Web App (manifest, service worker, dll)
- Timeout 30 detik untuk setiap request
- User-Agent伪装 untuk menghindari blocking

### 2.2 Tampilan Hasil (Result Page)
- Tampilan hasil langsung di halaman utama
- Setiap section dapat di-collapse/expand dengan ikon chevron
- Menggunakan grid layout yang responsif
- Semua hasil ditampilkan (tidak ada limit)

### 2.3 Laporan HTML (Report Page)
- File HTML yang di-generate untuk setiap crawling
- Tersimpan di folder `/reports/`
- Format yang mudah dibaca:
  - Header dengan URL dan timestamp
  - Section untuk setiap tipe data
  - Collapsible sections dengan ikon chevron
  - Tampilan cards untuk SEO data
  - Tampilan grid untuk images dan links

### 2.4 Riwayat (History)
- Riwayat crawling disimpan di localStorage browser
- Maksimum 50 data riwayat
- Setiap riwayat menampilkan:
  - URL yang di-crawl
  - Timestamp
  - Opsi yang digunakan
- Tombol View untuk membuka laporan HTML
- Tombol Delete untuk menghapus riwayat

---

## 3. Spesifikasi Teknis

### 3.1 Teknologi yang Digunakan
- **Backend:** Node.js + Express.js
- **Browser Automation:** Puppeteer
- **HTML Parsing:** Cheerio
- **HTTP Client:** Axios
- **Configuration:** dotenv
- **Frontend:** HTML, CSS, Vanilla JavaScript

### 3.2 Struktur Folder
```
/crawler-app
├── server.js           # Express server & crawler logic
├── package.json        # Dependencies
├── .env                # Konfigurasi environment
├── .env.example        # Template konfigurasi
├── README.md           # Dokumen ini
├── public/
│   ├── index.html      # Halaman utama
│   ├── style.css       # Styling CSS
│   ├── config.js       # Konfigurasi frontend
│   └── app.js          # Frontend logic
└── reports/            # File laporan HTML (generated)
```

### 3.3 API Endpoints
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| POST | `/api/crawl` | Melakukan crawling URL |
| GET | `/api/reports/:filename` | Mengakses file laporan |

### 3.4 Format Request POST /api/crawl
```json
{
  "url": "https://example.com",
  "options": {
    "links": true,
    "meta": true,
    "seo": true,
    "text": true,
    "images": true,
    "spa": true,
    "pwa": true
  }
}
```

### 3.5 Format Response
```json
{
  "success": true,
  "url": "https://example.com",
  "options": { ... },
  "data": {
    "links": [...],
    "meta": { ... },
    "seo": { ... },
    "text": "...",
    "images": [...],
    "spa": { "isSPA": true, "framework": "React" },
    "pwa": { "isPWA": true, "hasManifest": true, "hasServiceWorker": true }
  },
  "filename": "report-1234567890.html",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

---

## 4. Kriteria Penerimaan

### 4.1 Fungsionalitas
- [x] User dapat input URL dan memilih opsi extraction
- [x] Crawler berhasil mengambil data dari berbagai website
- [x] Hasil displayed dengan collapsible sections
- [x] Laporan HTML di-generate dan dapat di-download
- [x] Riwayat tersimpan di localStorage
- [x] User dapat View dan Delete riwayat
- [x] SPA Scanner dapat mendeteksi framework JS yang digunakan
- [x] PWA Scanner dapat mendeteksi manifest.json dan service worker

### 4.2 UI/UX
- [x] Tampilan bersih dan responsif
- [x] Ikon chevron untuk collapsible sections
- [x] Loading indicator saat crawling
- [x] Error handling yang baik

### 4.3 Performa
- [x] Timeout 30 detik untuk request
- [x] Semua hasil ditampilkan tanpa limit di laporan
- [x] Riwayat maksimal 50 item di localStorage

---

## 5. Cara Menjalankan

```bash
# Install dependencies
npm install

# Jalankan server
npm start

# Buka browser
http://localhost:3000
```

---

## 6. Konfigurasi (.env)

Aplikasi ini menggunakan file `.env` untuk konfigurasi. Salin `.env.example` ke `.env` dan sesuaikan nilainya.

### Variabel yang Tersedia

| Variabel | Default | Deskripsi |
|----------|---------|-----------|
| PORT | 3000 | Port server |
| HOST | localhost | Host server |
| CRAWLER_TIMEOUT | 30000 | Timeout untuk static crawl (ms) |
| CRAWLER_DYNAMIC_TIMEOUT | 45000 | Timeout untuk dynamic/Puppeteer crawl (ms) |
| CRAWLER_DETECT_TIMEOUT | 15000 | Timeout untuk auto-detect page type (ms) |
| USER_AGENT | Mozilla/5.0... | User-Agent string untuk request |
| PUPPETEER_HEADLESS | new | Puppeteer headless mode |
| PUPPETEER_ARGS | --no-sandbox,... | Puppeteer arguments (comma-separated) |
| MAX_HISTORY | 50 | Maksimal riwayat di localStorage |
| REPORTS_DIR | reports | Direktori laporan HTML |

```bash
# Copy .env.example ke .env
cp .env.example .env

# Edit konfigurasi sesuai kebutuhan
nano .env
```

---

## 7. Catatan

Proyek ini dibuat untuk memenuhi tugas CMLabs Pre Assessment test untuk posisi Backend.
