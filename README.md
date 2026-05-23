# Warung Digital - Next.js POS System

Aplikasi Point of Sale (POS) modern untuk warung/toko kelontong berbasis web, dibangun dengan Next.js 14+ dan Firebase.

## 🚀 Fitur Utama

- **Kasir & Transaksi**: Proses penjualan dengan cepat dan mudah
- **Manajemen Produk**: Tambah, edit, hapus produk dengan kategori
- **Manajemen Kategori**: Organisir produk berdasarkan kategori
- **Banner Promosi**: Tampilkan promosi di halaman utama
- **Zona Pengiriman**: Konfigurasi area pengiriman
- **Jam Operasional**: Atur jam buka/tutup toko
- **Responsive Design**: Tampilan optimal di desktop, tablet, dan mobile
- **Real-time Database**: Data tersinkronisasi langsung dengan Firebase
- **Performance Optimized**: Caching layer untuk response time lebih cepat

## 🛠️ Tech Stack

- **Frontend**: Next.js 14+ (App Router), React 18, TypeScript
- **Styling**: Tailwind CSS, Shadcn/ui components
- **Backend**: Next.js API Routes
- **Database**: Firebase Realtime Database
- **Authentication**: Firebase Auth (opsional)
- **Deployment**: Vercel (recommended), Netlify, atau server Node.js

## 📋 Prerequisites

Sebelum menjalankan proyek ini, pastikan Anda telah menginstal:

- [Node.js](https://nodejs.org/) (versi 18.x atau lebih baru)
- [npm](https://www.npmjs.com/) atau [yarn](https://yarnpkg.com/)
- [Firebase Project](https://console.firebase.google.com/)

## ⚙️ Instalasi

### 1. Clone Repository

```bash
git clone https://github.com/USERNAME_ANDA/warung-digital.git
cd warung-digital
```

### 2. Install Dependencies

```bash
npm install
# atau
yarn install
```

### 3. Setup Firebase

1. Buka [Firebase Console](https://console.firebase.google.com/)
2. Buat project baru atau gunakan project yang sudah ada
3. Aktifkan **Realtime Database**
4. Dapatkan konfigurasi Firebase dari Project Settings

### 4. Konfigurasi Environment Variables

Buat file `.env.local` di root directory dan isi dengan konfigurasi Firebase Anda:

```bash
cp .env.example .env.local
```

Kemudian edit `.env.local`:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
```

> ⚠️ **Penting**: Jangan commit file `.env.local` ke Git! File ini sudah dimasukkan ke `.gitignore`.

## 🏃‍♂️ Menjalankan Aplikasi

### Development Mode

```bash
npm run dev
# atau
yarn dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser Anda.

### Build untuk Production

```bash
npm run build
npm start
```

## 🌐 Deployment

### Deploy ke Vercel (Recommended)

1. Push kode ke repository GitHub
2. Buka [vercel.com](https://vercel.com) dan login dengan GitHub
3. Klik "New Project" dan import repository Anda
4. Tambahkan environment variables di Vercel Dashboard
5. Klik "Deploy"

### Deploy ke Platform Lain

Aplikasi ini juga bisa di-deploy ke:
- **Netlify**: Ikuti panduan di [netlify.com](https://netlify.com)
- **Railway**: Support untuk Next.js dengan server
- **Self-hosted**: Gunakan `npm run build` dan `npm start`

## 📁 Struktur Folder

```
warung-digital/
├── src/
│   ├── app/                  # Next.js App Router
│   │   ├── api/              # API Routes
│   │   │   ├── products/     # Products API
│   │   │   ├── categories/   # Categories API
│   │   │   ├── banners/      # Banners API
│   │   │   └── ...           # API lainnya
│   │   ├── page.tsx          # Homepage
│   │   ├── layout.tsx        # Root layout
│   │   └── globals.css       # Global styles
│   ├── components/           # Reusable components
│   ├── lib/                  # Utility functions & configs
│   │   ├── firebase.ts       # Firebase configuration
│   │   └── utils.ts          # Helper functions
│   └── types/                # TypeScript type definitions
├── public/                   # Static assets
├── .env.example              # Template environment variables
├── .gitignore                # Git ignore rules
├── next.config.js            # Next.js configuration
├── tailwind.config.js        # Tailwind CSS configuration
├── tsconfig.json             # TypeScript configuration
└── package.json              # Project dependencies
```

## 🔥 API Endpoints

Aplikasi ini menyediakan beberapa API endpoints:

| Endpoint | Method | Deskripsi |
|----------|--------|-----------|
| `/api/products` | GET, POST | Daftar produk / Tambah produk |
| `/api/products/[id]` | PUT, DELETE | Update / Hapus produk |
| `/api/categories` | GET | Daftar kategori |
| `/api/banners` | GET, POST | Daftar banner / Tambah banner |
| `/api/operational` | GET | Jam operasional toko |
| `/api/delivery-zone` | GET | Zona pengiriman |

> 💡 **Note**: Semua endpoint sudah dioptimasi dengan caching untuk performa lebih baik.

## 🎨 Customization

### Mengganti Tema Warna

Edit `tailwind.config.js` untuk menyesuaikan warna tema:

```js
module.exports = {
  theme: {
    extend: {
      colors: {
        primary: '#your-color',
        secondary: '#your-color',
      }
    }
  }
}
```

### Menambah Fitur Baru

1. Buat component baru di `src/components/`
2. Tambahkan API route di `src/app/api/` jika diperlukan
3. Update types di `src/types/`

## 🤝 Contributing

Kami terbuka untuk kontribusi! Silakan:

1. Fork repository ini
2. Buat branch fitur (`git checkout -b feature/amazing-feature`)
3. Commit perubahan (`git commit -m 'Add amazing feature'`)
4. Push ke branch (`git push origin feature/amazing-feature`)
5. Buat Pull Request

## 📄 License

Proyek ini dilisensikan di bawah [MIT License](LICENSE).

## 🆘 Troubleshooting

### Error: Firebase not initialized
- Pastikan file `.env.local` sudah dibuat dengan benar
- Restart development server setelah mengubah env variables

### Error: Module not found
- Jalankan `npm install` atau `yarn install`
- Hapus `node_modules` dan `package-lock.json`, lalu install ulang

### Build Failed di Vercel
- Cek environment variables di Vercel Dashboard
- Pastikan semua `NEXT_PUBLIC_*` variables sudah ditambahkan

## 📞 Support

Jika mengalami masalah atau punya pertanyaan:
- Buka [Issues](https://github.com/USERNAME_ANDA/warung-digital/issues)
- Email: support@example.com

---

**Dibuat dengan ❤️ menggunakan Next.js dan Firebase**
