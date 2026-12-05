export interface UserPortalPageEntry {
  id: string;
  title: string;
  subtitle: string;
  route: string;
}

export const USER_PORTAL_PAGES: Record<string, UserPortalPageEntry> = {
  dashboard: {
    id: 'dashboard',
    title: 'Beranda Galeri Sriwedari',
    subtitle: 'Ringkasan koleksi tari, jadwal terdekat & poin budaya',
    route: '/dashboard',
  },
  gallery: {
    id: 'gallery',
    title: 'Koleksi Galeri Seni Tari',
    subtitle: 'Arsip foto/video tarian, gending pengiring & ulasan',
    route: '/galeri',
  },
  costumes: {
    id: 'costumes',
    title: 'Katalog Busana Adat Keraton',
    subtitle: 'Lihat harga sewa, ukuran, rating & ketersediaan stok',
    route: '/kostum',
  },
  booking: {
    id: 'booking',
    title: 'Formulir Sewa Busana (3 Tahap)',
    subtitle: 'Pilih kostum, durasi, kupon diskon & metode bayar',
    route: '/pesan',
  },
  schedule: {
    id: 'schedule',
    title: 'Jadwal & Peta Kursi Pagelaran',
    subtitle: 'Pilih zona VIP/Reguler/Balkon & nomor kursi teater',
    route: '/jadwal',
  },
  'schedule-today': {
    id: 'schedule-today',
    title: 'Pentas Hari Ini',
    subtitle: 'Pertunjukan panggung Wayang Orang Sriwedari terdekat',
    route: '/jadwal/hari-ini',
  },
  profile: {
    id: 'profile',
    title: 'Profil, Pesanan & E-Tiket Saya',
    subtitle: 'Unggah bukti transfer, pantau QC deposit & wishlist',
    route: '/profil',
  },
  tickets: {
    id: 'tickets',
    title: 'E-Tiket QR Boarding Pass Saya',
    subtitle: 'Lihat kode booking & kursi pertunjukan Anda',
    route: '/profil?tab=tickets',
  },
  about: {
    id: 'about',
    title: 'Tentang Galeri Sriwedari',
    subtitle: '3 Pilar pelestarian budaya, alamat & jam operasional',
    route: '/tentang',
  },
  history: {
    id: 'history',
    title: 'Kronik Sejarah Taman Sriwedari (1899)',
    subtitle: 'Sejak era Pakubuwana X hingga Gedung Wayang Orang 1910',
    route: '/tentang/sejarah',
  },
  curators: {
    id: 'curators',
    title: 'Dewan Kurator & Maestro Sriwedari',
    subtitle: 'Profil para empu, konservator kain & maestro gamelan',
    route: '/tentang/kurator',
  },
  blog: {
    id: 'blog',
    title: 'Warta & Artikel Budaya',
    subtitle: 'Telaah filosofi tari, anatomi omprok & sejarah wayang',
    route: '/warta',
  },
  'blog-bedhaya': {
    id: 'blog-bedhaya',
    title: 'Artikel: Filosofi Sembilan Penari Bedhaya Ketawang',
    subtitle: 'Warta Budaya • Filosofi Seni',
    route: '/warta/filosofi-bedhaya-ketawang',
  },
  'blog-omprok': {
    id: 'blog-omprok',
    title: 'Artikel: Anatomi Mahkota Omprok Gandrung',
    subtitle: 'Warta Budaya • Busana Pusaka',
    route: '/warta/anatomi-omprok-gandrung',
  },
  'blog-wayang': {
    id: 'blog-wayang',
    title: 'Artikel: 125 Tahun Wayang Orang Sriwedari',
    subtitle: 'Warta Budaya • Sejarah Lakon',
    route: '/warta/sejarah-wayang-orang-sriwedari',
  },
};

export const USER_PORTAL_STATIC_KNOWLEDGE = {
  tentangSriwedari: {
    judul: 'Menjaga Napas Kebudayaan Keraton Surakarta',
    ringkasan:
      'Galeri Sriwedari adalah pusat digitalisasi dan pelestarian karya seni tari tradisional, busana adat pementasan, dan denyut panggung Wayang Orang Sriwedari sejak masa Sri Susuhunan Pakubuwana X.',
    pilarPelestarian: [
      'Didirikan Sejak 1899: Taman Sriwedari dibangun sebagai taman rekreasi dan kebudayaan rakyat (Kebon Rojo) oleh Pakubuwana X, menghidupkan tradisi wayang orang setiap malam.',
      'Busana Pakem Adat: Merawat ratusan koleksi busana panggung, mahkota omprok, topeng kayu, hingga dodot keraton asli dengan standar kurasi ketat.',
      'Regenerasi Seniman: Mewadahi generasi muda dan sanggar tari Nusantara untuk terus berkarya, menyewa busana, dan mementaskan lakon budaya adiluhung.',
    ],
  },
  sejarah1899: [
    {
      era: 'Tahun 1899 — Era Pakubuwana X',
      judul: 'Pendirian Kebon Raja Sriwedari',
      uraian:
        'Taman Sriwedari didirikan sebagai tempat rekreasi keluarga istana dan hiburan rakyat (bonrojo). Nama Sriwedari diambil dari mitologi pewayangan yang berarti taman surga yang indah di Kahyangan.',
    },
    {
      era: 'Tahun 1910 — Lahirnya Gedung Wayang Orang',
      judul: 'Panggung Wayang Orang Paling Legendaris',
      uraian:
        'Kelompok kesenian Wayang Orang Sriwedari mulai menggelar pertunjukan rutin setiap malam. Para seniman keraton membawa tradisi tari beksan keluar dari tembok istana untuk dinikmati seluruh masyarakat.',
    },
    {
      era: 'Era Modern & Digitalisasi',
      judul: 'Galeri Sriwedari: Arsip Budaya & Sewa Busana',
      uraian:
        'Seluruh dokumentasi panggung, filosofi tari, koleksi busana adat, dan pemesanan tiket terhubung dalam satu ekosistem terpadu.',
    },
  ],
  dewanKurator: [
    {
      nama: 'K.R.M. Sasangka Hadiningrat',
      peran: 'Kurator Utama & Pengawas Pakem Keraton (Senior Kurator)',
      asal: 'Keraton Surakarta Hadiningrat',
      biografi:
        'Mengabdi lebih dari 35 tahun dalam pelestarian tari Bedhaya, Srimpi, dan tata busana adat pusaka keraton Surakarta.',
    },
    {
      nama: 'Dra. Nyi Ayu Condrowati',
      peran: 'Kurator Kostum & Tekstil Batik Kuno (Konservasi Kain)',
      asal: 'Paguyuban Busana Sriwedari',
      biografi:
        'Pakar konservasi kain dodot ageng, prada emas, dan pemeliharaan mahkota omprok kuningan tari tradisional.',
    },
    {
      nama: 'Ki Anom Sutrisno',
      peran: 'Sutradara & Pengarah Musik Gamelan (Maestro Gamelan)',
      asal: 'Gedung Wayang Orang Sriwedari',
      biografi:
        'Memimpin aransemen gending gamelan kyai pelog-salendro dan pelatihan koreografi wayang orang lintas generasi.',
    },
  ],
  wartaBudaya: [
    {
      pageId: 'blog-bedhaya',
      judul: 'Filosofi Sembilan Penari dalam Sakralitas Tari Bedhaya Ketawang',
      kategori: 'Filosofi Seni',
      isiLengkap:
        'Ditarikan sembilan penari putri terpilih dalam balutan dodot kampuh pengantin Jawa. Angka sembilan melambangkan delapan penjuru mata angin dan satu titik pusat kosmos (kiblat papat lima pancer) serta sembilan lubang hawa tubuh manusia. Diiringi tembang Ketawang dan gamelan laras pelog sebagai doa keselamatan dan ketenteraman jagat raya.',
    },
    {
      pageId: 'blog-omprok',
      judul: 'Mengenal Anatomi & Keanggunan Mahkota Omprok Gandrung Banyuwangi',
      kategori: 'Busana Pusaka',
      isiLengkap:
        'Mahkota omprok terbuat dari kulit kerbau atau kuningan berlapis prada emas berukir Antakusuma. Bagian belakang memiliki ornamen garuda mungkur dan kembang goyang sebagai simbol kewaspadaan, keanggunan, dan syukur masyarakat Osing atas panen raya Blambangan, dipadukan ilat-ilatan bordir emas dan jarik batik Gajah Oling.',
    },
    {
      pageId: 'blog-wayang',
      judul: 'Perjalanan 125 Tahun Wayang Orang Sriwedari: Dari Istana ke Rakyat',
      kategori: 'Sejarah Lakon',
      isiLengkap:
        'Berdiri sejak 1899 pada masa Pakubuwana X sebagai Kebon Rojo. Gedung Wayang Orang (GWO) Sriwedari rutin menggelar epos Ramayana dan Mahabharata lengkap dengan gamelan ageng.',
    },
  ],
  rekomendasiGendingPengiring: [
    {
      nama: 'Ladrang Wilujeng',
      laras: 'Slendro Manyura',
      karakter: 'Irama lambat–khidmat • Kendang sabet & rebab dominan, suasana damai pendopo kraton Surakarta',
    },
    {
      nama: 'Ketawang Subakastawa',
      laras: 'Pelog Nem',
      karakter: 'Irama agung • Vokal sindhen & gender barung lembut pengiring tari klasik keraton',
    },
    {
      nama: 'Ayak-Ayak Sriwedari',
      laras: 'Slendro Sanga',
      karakter: 'Irama dinamis • Bonang penerus & saron bersahutan pengiring adegan wayang wong dan tari heroik',
    },
  ],
  alurFiturPortalUser: {
    sewaBusana:
      'Menu Kostum (/kostum) -> Formulir Sewa 3 Tahap (/pesan): (1) Data Diri, (2) Pilih Kostum Multi-Item, Ukuran & Durasi, (3) Kupon Diskon & Metode Bayar (QRIS / Virtual Account / Tunai). Tersedia deposit keamanan standar dan inspeksi QC retur Grade A (refund penuh) hingga Grade D.',
    tiketPagelaran:
      'Menu Jadwal (/jadwal) atau Pentas Hari Ini (/jadwal/hari-ini) -> Peta Kursi Teater 3 Zona (VIP, Reguler, Balkon) anti double-booking (maksimal 5 kursi per transaksi) -> E-Tiket QR Boarding Pass tersimpan di Profil (/profil?tab=tickets).',
    profilDanPoin:
      'Menu Profil (/profil) memuat Pesanan Sewa (unggah bukti bayar & pantau refund deposit QC), E-Tiket QR, Wishlist/Favorit, dan Poin Budaya.',
    galeriDanAudio:
      'Menu Galeri (/galeri) memuat filter kategori Tari Tradisional, Tari Kreasi, tipe Foto/Video, fitur Suka & Wishlist, Rekomendasi Gending Pengiring, ulasan terkurasi, serta tombol langsung Sewa Kostum Terkait.',
  },
};
