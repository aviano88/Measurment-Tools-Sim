// All user-facing strings (SPEC §5.5). Per-tool and Angka Penting strings will live in
// i18n/id/<module>.ts and load with their lazy chunk (docs/DECISIONS.md).
export const id = {
  app: {
    skipToContent: 'Lewati ke konten',
    loading: 'Memuat…',
  },
  nav: {
    label: 'Navigasi utama',
    home: 'Beranda',
    results: 'Hasil Saya',
    settings: 'Pengaturan',
    about: 'Tentang',
  },
  tools: {
    'jangka-sorong': {
      title: 'Jangka Sorong',
      summary: 'Mengukur dimensi luar, dalam, dan kedalaman dengan skala nonius.',
    },
    mikrometer: {
      title: 'Mikrometer Sekrup',
      summary: 'Mengukur ketebalan dan diameter kecil sampai 0,01 mm.',
    },
    busur: {
      title: 'Busur Derajat & Bevel Protractor',
      summary: 'Mengukur sudut dengan busur derajat dan bevel protractor bernonius.',
    },
    multimeter: {
      title: 'Multimeter Digital',
      summary: 'Mengukur tegangan, arus, resistansi, kontinuitas, dan dioda.',
    },
    'tang-ampere': {
      title: 'Tang Ampere',
      summary: 'Mengukur arus tanpa memutus rangkaian, termasuk arus asut (inrush).',
    },
    'pressure-gauge': {
      title: 'Pressure Gauge',
      summary: 'Membaca pressure gauge Bourdon dan melakukan kalibrasi dengan metode pembanding.',
    },
    megger: {
      title: 'Insulation Tester',
      summary: 'Menguji tahanan isolasi motor dan kabel ("megger") dengan prosedur K3 lengkap.',
    },
  },
  angkaPenting: {
    title: 'Angka Penting & Ketelitian',
    summary: 'NST, ketidakpastian, aturan angka penting, pembulatan, dan jenis kesalahan.',
  },
  modes: {
    label: 'Mode',
    belajar: 'Belajar',
    latihan: 'Latihan',
    ujian: 'Ujian',
  },
  home: {
    trainee: 'Peserta: {name}',
    participantNo: 'No. peserta: {value}',
    group: 'Kelas/angkatan: {value}',
    toolsHeading: 'Pilih alat ukur',
    notStarted: 'Belum dimulai',
    learnDone: 'Belajar ✓',
    practice: 'Latihan: {answered} soal, {percent}% benar',
    exam: 'Ujian: lulus {passed} dari {taken}, skor terbaik {best}',
    lessons: 'Pelajaran: {done} dari {total} kuis dikerjakan',
    finalQuiz: 'Kuis akhir: skor terbaik {best}',
  },
  firstLaunch: {
    heading: 'Selamat datang',
    intro: 'Isi data peserta sebelum mulai berlatih.',
    name: 'Nama peserta',
    nameRequired: 'Nama peserta wajib diisi.',
    participantNo: 'Nomor peserta (opsional)',
    group: 'Kelas/angkatan (opsional)',
    notice: 'Data hanya disimpan di perangkat ini.',
    submit: 'Mulai',
  },
  settings: {
    heading: 'Pengaturan',
    quality: 'Kualitas grafis',
    qualityHint: 'Otomatis: kualitas dipilih saat alat pertama kali dibuka.',
    quality_auto: 'Otomatis',
    quality_low: 'Rendah',
    quality_medium: 'Sedang',
    quality_high: 'Tinggi',
    tier_low: 'Rendah',
    tier_medium: 'Sedang',
    tier_high: 'Tinggi',
    sound: 'Suara',
    soundOn: 'Aktifkan suara',
    volume: 'Volume',
    accessibility: 'Aksesibilitas',
    reduceMotion: 'Kurangi animasi',
    theme: 'Tema',
    theme_light: 'Terang',
    theme_dark: 'Gelap',
    savedNotice: 'Pengaturan tersimpan otomatis di perangkat ini.',
    detected: 'Hasil deteksi otomatis: {tier}.',
    loupe: 'Kaca pembesar',
    loupePlacement: 'Posisi',
    loupeView: 'Sudut pandang',
    loupePlacement_corner: 'Di pojok layar',
    loupePlacement_pointer: 'Mengikuti penunjuk',
    loupeView_perpendicular: 'Selalu tegak lurus skala',
    loupeView_camera: 'Ikuti sudut kamera (paralaks terlihat)',
  },
  scene: {
    loading: 'Memuat tampilan 3D…',
    noWebgl:
      'Browser ini tidak mendukung WebGL2, jadi tampilan 3D tidak dapat dibuka. Gunakan Chrome, Edge, Firefox, atau Safari versi terbaru, dan pastikan akselerasi perangkat keras (hardware acceleration) aktif.',
    loadFailed: 'Tampilan 3D gagal dimuat. Periksa koneksi, lalu muat ulang halaman.',
    contextLost: 'Grafis 3D terhenti sementara. Sedang dipulihkan…',
    toolbar: 'Kontrol kamera dan alat',
    loupe: 'Kaca pembesar (L)',
    magnification: 'Perbesaran {value}×',
    reset: 'Reset',
    partsHeading: 'Bagian aktif',
    partsHint:
      'Pilih bagian, lalu geser dengan tombol − / +, tombol panah (Shift = kasar, Ctrl = sangat kasar), atau roda mouse.',
    stepDown: 'Kurangi',
    stepUp: 'Tambah',
    memoryTest: 'Uji memori: pasang ulang alat 20×',
    memoryResult: 'Geometri {g0} → {g1}, tekstur {t0} → {t1} (selisih ≤ 2 = lulus).',
  },

  tool: {
    variant: 'Varian alat',
  },
  learn: {
    step: 'Langkah {n} dari {total}',
    back: 'Kembali',
    next: 'Lanjut',
    repeat: 'Ulangi langkah',
    waiting: 'Lakukan langkah ini pada model 3D; langkah berikutnya muncul otomatis.',
    done: '✓ Langkah selesai.',
    pickObject: 'Pilih benda (eksplorasi bebas)',
    pickNone: '— pilih —',
    rightHint: 'Ikuti langkah di panel kiri. Model 3D bisa diputar dengan menyeret area kosong.',
    guidedHeading: 'Latihan terbimbing',
    guidedIntro: 'Sekarang kerjakan {count} soal dengan petunjuk di panel kanan.',
    guidedProgress: 'Soal terbimbing {n} dari {count}',
    finished: '✓ Belajar selesai. Lanjutkan ke Latihan untuk soal acak.',
    toPractice: 'Ke Latihan',
  },
  practice: {
    heading: 'Soal latihan',
    check: 'Periksa',
    hint1: 'Petunjuk 1',
    hint2: 'Petunjuk 2',
    reveal: 'Tunjukkan jawaban',
    revealed: 'Jawaban ditampilkan; soal ini tidak dihitung sebagai jawaban Anda.',
    newQuestion: 'Soal baru',
    next: 'Soal berikutnya',
    stats: 'Dijawab: {answered} · Benar: {percent}% · Beruntun: {streak}',
  },
  answer: {
    label: 'Jawaban',
    unit: 'Satuan',
    unitNone: '– satuan –',
    uncertainty: 'Ketidakpastian (± Δx)',
    preview: 'Terbaca: {value} — {sigFigs} angka penting.',
    ambiguous: 'Maksud Anda {decimal} atau {thousands}?',
    error: {
      empty: 'Tulis jawaban dulu.',
      'invalid-number': 'Angka tidak dapat dibaca. Contoh penulisan: 23,45',
      'unknown-unit': 'Satuan "{unit}" tidak dikenal.',
      'unit-mismatch': 'Satuan nilai dan ketidakpastian harus sama.',
      'ambiguous-dot': 'Titik di angka ini bisa berarti koma desimal atau pemisah ribuan.',
    },
    warning: {
      'trailing-zeros-ambiguous':
        'Nol di belakang bilangan bulat tidak dihitung sebagai angka penting; gunakan notasi ilmiah, misalnya 3,50 × 10³.',
    },
  },
  feedback: {
    correct: '✓ Benar',
    incorrect: '✗ Belum tepat',
    diagnoses: 'Mengapa?',
    explanation: 'Pembahasan',
    why: 'Kenapa jawaban saya salah?',
    showIn3d: 'Tunjukkan di model 3D',
    safety: '⚠ Pelanggaran K3: {message}',
  },
  exam: {
    heading: 'Ujian',
    intro:
      'Ujian {count} soal, waktu {minutes} menit. Tanpa petunjuk; jawaban dan pembahasan ditampilkan setelah selesai.',
    introNoLimit:
      'Ujian {count} soal tanpa batas waktu. Tanpa petunjuk; jawaban dan pembahasan ditampilkan setelah selesai.',
    start: 'Mulai ujian',
    leftHint: 'Selama ujian tidak ada petunjuk. Gunakan model 3D untuk mengukur.',
    resumed: 'Ujian dilanjutkan. Waktu tetap berjalan sejak ujian dimulai.',
    progress: 'Soal {n} dari {count}',
    time: 'Sisa waktu {clock}',
    save: 'Simpan & lanjut',
    skip: 'Lewati',
    timeUp: 'Waktu habis; soal yang belum dijawab bernilai 0.',
    resultHeading: 'Hasil ujian',
    score: 'Skor {score}',
    passed: '✓ Lulus (batas {passing})',
    failed: '✗ Belum lulus (batas {passing})',
    duration: 'Durasi {clock}',
    review: 'Pembahasan per soal',
    yourAnswer: 'Jawaban Anda',
    correctAnswer: 'Jawaban benar',
    points: 'nilai {score}',
    skipped: '(dilewati)',
    notReached: '(belum dijawab)',
    again: 'Ujian baru',
  },
  pages: {
    hasil: 'Hasil Saya',
    instruktur: 'Mode Instruktur',
    tentang: 'Tentang',
  },
  placeholder: {
    body: 'Bagian ini sedang dibangun.',
    back: 'Kembali ke Beranda',
  },
  notFound: {
    heading: 'Halaman tidak ditemukan',
    body: 'Alamat "{path}" tidak dikenal.',
  },
  about: {
    disclaimer:
      'Nilai standar dalam simulator ini untuk keperluan pelatihan. Selalu rujuk edisi standar terbaru dan prosedur perusahaan.',
  },
  config: {
    heading: 'Sebagian konfigurasi tidak valid. Nilai bawaan dipakai untuk bagian tersebut:',
    fetch: '{file}: gagal dimuat.',
    parse: '{file}: bukan JSON yang valid.',
    type: '{file} → {key}: tipe harus {expected}.',
    value: '{file} → {key}: nilai harus {expected}.',
    missing: '{file} → {key}: tidak ada, nilai bawaan dipakai.',
    unknown: '{file} → {key}: kunci tidak dikenal, diabaikan.',
  },
  storage: {
    saveFailed:
      'Data tidak dapat disimpan di perangkat ini (penyimpanan penuh atau diblokir browser).',
  },
  // Keys produced by core/check (criteria and shared diagnosis rules).
  check: {
    value: { pass: 'Nilai benar.', fail: 'Nilai belum tepat.' },
    sigFigs: {
      pass: 'Angka penting sesuai ketelitian alat.',
      fail: 'Angka penting belum sesuai ketelitian alat. Contoh penulisan: {example}.',
    },
    unit: { pass: 'Satuan benar.', fail: 'Satuan harus {unit}.' },
    uncertainty: {
      pass: 'Penulisan ketidakpastian benar.',
      fail: 'Penulisan ketidakpastian belum benar.',
    },
  },
  diagnosis: {
    unitMissing: 'Satuan belum ditulis. Tambahkan satuan {unit}.',
    unitWrong: 'Satuan {given} tidak sesuai; gunakan {unit}.',
    sigfigTooFew: 'Penulisan kurang teliti. Tulis sesuai ketelitian alat, misalnya {example}.',
    sigfigTooMany:
      'Terlalu banyak angka: alat ini hanya teliti sampai {resolution}. Tulis seperti {example}.',
    uncertaintyMissing: 'Tuliskan juga ketidakpastiannya: (x₀ ± Δx) satuan.',
    uncertaintyWrong: 'Nilai ketidakpastian belum tepat; seharusnya Δx = {expected}.',
    uncertaintyDecimals: 'x₀ harus ditulis sampai tempat desimal yang sama dengan Δx.',
    roundingConvention:
      'Jawaban diterima. Anda memakai aturan pembulatan yang lain: ada aturan genap–ganjil dan aturan "5 dibulatkan ke atas".',
  },
} as const;

type Leaves<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${Prefix}${K}` : Leaves<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<typeof id>;

/** For keys built at runtime (tool modules, config); unknown keys still render as the key. */
export const tk = (key: string, params?: Record<string, string | number>) =>
  t(key as MessageKey, params);

/** Strings of lazily loaded modules (tools, Angka Penting), keyed by namespace, e.g. 'js'. */
const modules: Record<string, unknown> = {};

export function registerStrings(namespace: string, strings: Record<string, unknown>): void {
  modules[namespace] = strings;
}

/** Looks up a string and fills `{param}` placeholders. Unknown keys return the key itself. */
export function t(key: MessageKey, params: Record<string, string | number> = {}): string {
  const parts = key.split('.');
  let node: unknown = parts[0] !== undefined && parts[0] in modules ? modules : id;
  for (const part of parts) {
    node =
      typeof node === 'object' && node !== null
        ? (node as Record<string, unknown>)[part]
        : undefined;
  }
  if (typeof node !== 'string') return key;
  return node.replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match));
}
