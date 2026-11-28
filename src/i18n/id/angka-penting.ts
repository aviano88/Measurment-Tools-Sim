// Angka Penting & Ketelitian module (namespace "ap"), loaded with the module chunk (SPEC §16).
export const angkaPenting = {
  intro:
    'Sembilan pelajaran singkat tentang membaca alat ukur dan menulis hasilnya dengan benar. Setiap pelajaran berisi penjelasan, latihan interaktif, dan kuis 5 soal.',
  backToIndex: '← Daftar pelajaran',
  quizBest: 'Kuis: skor terbaik {score}',
  tryIt: 'Coba sendiri',
  quizHeading: 'Kuis singkat (5 soal)',
  quizStart: 'Mulai kuis',
  quizAgain: 'Ulangi kuis',
  finishQuiz: 'Lihat hasil',
  correctAnswer: 'Jawaban benar: {answer}.',
  final: {
    title: 'Kuis akhir',
    summary: '20 soal acak dari semua pelajaran.',
    intro:
      'Kuis akhir berisi {count} soal acak dari L1–L9. Pembahasan ditampilkan setelah semua soal dijawab; skornya disimpan di Hasil Saya.',
  },
  rounding: {
    even: 'Instruktur memilih aturan genap–ganjil: angka 5 tepat dibulatkan ke angka genap terdekat.',
    up: 'Instruktur memilih aturan "5 dibulatkan ke atas".',
    both: 'Jawaban dengan aturan pembulatan yang lain tetap diterima, dengan catatan.',
  },
  lessons: {
    l1: {
      title: 'Pengukuran dan Nilai Skala Terkecil (NST)',
      paragraphs: [
        'Mengukur berarti membandingkan suatu besaran dengan satuan baku. Hasil ukur selalu terdiri atas angka dan satuan.',
        'Nilai skala terkecil (NST) adalah nilai terkecil yang masih dapat dibaca dari alat: selisih dua garis skala terdekat, atau satu digit terakhir pada alat digital.',
        'Istilah "ketelitian alat" sering dipakai untuk NST, misalnya "jangka sorong dengan ketelitian 0,05 mm".',
      ],
      examples: [],
      table: [
        ['Mistar (pembanding)', '1 mm'],
        ['Jangka sorong', '0,1 / 0,05 / 0,02 mm'],
        ['Mikrometer sekrup', '0,01 mm (0,001 mm dengan nonius)'],
        ['Busur derajat', '1°'],
        ['Bevel protractor', '5′'],
        ['Pressure gauge 0–10 bar', '0,2 bar'],
        ['Multimeter digital', 'tergantung range (range 6 V → 0,001 V)'],
        ['Tang ampere', 'range 60 A → 0,01 A'],
        ['Insulation tester ("megger")', 'tergantung range (3 digit penting)'],
      ],
    },
    l2: {
      title: 'Ketidakpastian pengukuran tunggal',
      paragraphs: [
        'Alat analog: Δx = ½ × NST. Alat digital: Δx = 1 digit terakhir (atau sesuai spesifikasi pabrik bila diminta).',
        'Hasil ditulis x = (x₀ ± Δx) satuan, dengan x₀ ditulis sampai tempat desimal yang sama dengan Δx.',
        'Ketidakpastian relatif = Δx / x × 100%. Makin kecil ketidakpastian relatif, makin banyak angka penting: sekitar 10% → 2 AP, 1% → 3 AP, 0,1% → 4 AP.',
      ],
      examples: [
        'Mistar, bacaan 12,5 cm → (12,50 ± 0,05) cm',
        'Jangka sorong 0,1 mm, bacaan 23,4 mm → (23,40 ± 0,05) mm',
        'Mikrometer, bacaan 5,73 mm → (5,730 ± 0,005) mm',
        'Multimeter range 6 V, tampilan 5.012 → (5,012 ± 0,001) V (resolusi), atau (5,01 ± 0,03) V (spesifikasi akurasi)',
      ],
    },
    l3: {
      title: 'Pengukuran berulang',
      paragraphs: [
        'Bila diukur berulang kali, hasil terbaik adalah rata-rata x̄ = Σxᵢ / n.',
        'Ketidakpastiannya: Δx = (1/n)·√[(nΣxᵢ² − (Σxᵢ)²)/(n − 1)], sama dengan simpangan baku dibagi √n.',
        'Δx dibulatkan menjadi 1 angka penting, lalu x̄ ditulis sampai tempat desimal yang sama.',
      ],
      examples: [
        '12,35; 12,40; 12,35; 12,45; 12,40 mm → x̄ = 12,39 mm, Δx ≈ 0,019 mm → (12,39 ± 0,02) mm',
      ],
    },
    l4: {
      title: 'Aturan angka penting',
      paragraphs: [
        'Semua angka bukan nol adalah angka penting. Angka nol di antara angka bukan nol juga angka penting.',
        'Angka nol di depan (sebelah kiri angka bukan nol pertama) bukan angka penting. Angka nol di belakang koma desimal adalah angka penting.',
        'Angka nol di belakang bilangan bulat tanpa koma dianggap bukan angka penting (konvensi buku Indonesia). Gunakan notasi ilmiah agar jelas: 3,50 × 10³ berarti 3 angka penting. Pada notasi ilmiah, semua angka mantisa adalah angka penting.',
        'Bilangan eksak (hasil membilang, konstanta pasti) tidak membatasi jumlah angka penting.',
      ],
      examples: [
        '14,256 → 5 AP',
        '7000,2003 → 8 AP',
        '2,50 → 3 AP',
        '0,0042 → 2 AP',
        '3500 → 2 AP (tulis 3,50 × 10³ untuk 3 AP)',
        '2,30 × 10⁻⁴ → 3 AP',
        '100,0 → 4 AP',
      ],
    },
    l5: {
      title: 'Pembulatan',
      paragraphs: [
        'Bagian yang dibuang kurang dari 5: dibulatkan ke bawah. Lebih dari 5 (termasuk 5 yang diikuti angka bukan nol): dibulatkan ke atas.',
        'Tepat 5 (diikuti nol atau tidak ada angka lagi): menurut aturan genap–ganjil, angka sebelumnya dinaikkan bila ganjil dan dibiarkan bila genap. Menurut aturan "5 ke atas", selalu dinaikkan. Kedua aturan dipakai di buku pelajaran.',
      ],
      examples: [
        '7,85 → 7,8 (genap–ganjil) / 7,9 (ke atas)',
        '7,75 → 7,8',
        '2,45 → 2,4 (genap–ganjil) / 2,5 (ke atas)',
        '2,451 → 2,5 (kedua aturan)',
      ],
    },
    l6: {
      title: 'Operasi angka penting',
      paragraphs: [
        'Penjumlahan dan pengurangan: hasil hanya boleh memiliki satu angka taksiran, yaitu sebanyak tempat desimal paling sedikit di antara bilangan yang dijumlahkan.',
        'Perkalian dan pembagian: hasil memiliki angka penting sebanyak bilangan dengan angka penting paling sedikit. Pangkat dan akar: angka penting sama dengan bilangan pokoknya.',
        'Bilangan eksak (2, ½, π sebagai konstanta) tidak membatasi hasil. Hitung tanpa membulatkan di tengah jalan; bulatkan hanya hasil akhir.',
      ],
      examples: [
        '12,3 + 1,25 = 13,55 → 13,6',
        '2,5 × 3,14 = 7,85 → 7,8 (genap–ganjil) / 7,9 (ke atas)',
        '(2,4)² = 5,76 → 5,8',
        'Luas penampang kawat A = π d² / 4 dengan d dari mikrometer: π dan 4 eksak',
        'Industri: P = V × I; I = P / V; PV dari sinyal 4–20 mA; error %FS pada kalibrasi',
      ],
    },
    l7: {
      title: 'Akurasi, presisi, dan resolusi',
      paragraphs: [
        'Akurasi (ketepatan): kedekatan hasil dengan nilai sebenarnya. Presisi: kedekatan hasil-hasil pengukuran berulang satu sama lain. Resolusi: perubahan terkecil yang dapat ditampilkan alat.',
        'Kata "ketelitian" dipakai untuk dua hal: untuk NST alat ("ketelitian 0,05 mm") dan untuk presisi. Perhatikan konteksnya.',
        'Resolusi tidak sama dengan akurasi: multimeter dapat menampilkan 5.012 V, tetapi nilai sebenarnya bisa berbeda sampai ±0,027 V.',
      ],
      examples: [],
    },
    l8: {
      title: 'Jenis kesalahan',
      paragraphs: [
        'Kesalahan umum (kekeliruan/keteledoran): salah baca, salah catat, salah memakai alat. Dihindari dengan teliti dan mengikuti prosedur.',
        'Kesalahan sistematis: selalu ke arah yang sama, misalnya kesalahan titik nol, kalibrasi, paralaks, gesekan, terlalu kencang (overtightening), atau alat yang sudah lelah. Diperbaiki dengan koreksi dan kalibrasi.',
        'Kesalahan acak: berubah-ubah tanpa pola, misalnya fluktuasi, getaran, pulsasi, dan noise. Dikurangi dengan pengukuran berulang.',
      ],
      examples: [],
    },
    l9: {
      title: 'Memilih alat ukur yang tepat',
      paragraphs: [
        'Pilih alat dengan NST dan rentang yang sesuai kebutuhan: ketelitian yang diperlukan menentukan alatnya.',
        'Untuk tekanan berpulsasi, pilih rentang gauge sehingga tekanan maksimum ≤ 2/3 skala penuh dan gunakan snubber.',
      ],
      examples: [
        'Diameter kawat 0,8 mm → mikrometer',
        'Panjang pipa 2 m → meteran',
        'Tekanan kerja 6 bar berpulsasi → gauge 0–10 bar dengan snubber',
      ],
    },
  },
  q: {
    l1: {
      vernier:
        'Sebuah jangka sorong memiliki {n} skala nonius yang panjangnya {span} mm. Berapa NST-nya?',
      micrometer:
        'Ulir mikrometer memiliki kisar {pitch} mm dan skala putarnya {n} bagian. Berapa NST-nya?',
      ruler: 'Sebuah mistar memiliki {n} garis per sentimeter. Berapa NST-nya?',
      dial: 'Pada sebuah pressure gauge, antara angka 0 dan 1 bar terdapat {n} bagian kecil. Berapa NST-nya?',
      digital: 'Multimeter 6000 count dipakai pada range {range} V. Berapa resolusinya (NST)?',
    },
    l2: {
      mistar: 'Bacaan mistar (NST 1 mm): {reading}. Tuliskan hasilnya dengan ketidakpastian.',
      jangka010:
        'Bacaan jangka sorong (NST 0,1 mm): {reading}. Tuliskan hasilnya dengan ketidakpastian.',
      jangka005:
        'Bacaan jangka sorong (NST 0,05 mm): {reading}. Tuliskan hasilnya dengan ketidakpastian.',
      mikrometer:
        'Bacaan mikrometer (NST 0,01 mm): {reading}. Tuliskan hasilnya dengan ketidakpastian.',
      multimeter:
        'Tampilan multimeter (resolusi 0,001 V): {reading}. Tuliskan hasilnya dengan ketidakpastian berdasarkan resolusi.',
    },
    l3: 'Sebuah benda diukur 5 kali: {values} mm. Tuliskan hasilnya sebagai (x̄ ± Δx) mm.',
    l4: 'Berapa jumlah angka penting pada bilangan {number}?',
    l5: {
      sigfigs: 'Bulatkan {value} menjadi {n} angka penting.',
      decimals: 'Bulatkan {value} menjadi {n} angka di belakang koma.',
    },
    l6: {
      add: 'Hasil pengukuran: {a} + {b} = ? (tulis dengan angka penting yang benar)',
      sub: 'Hasil pengukuran: {a} − {b} = ? (tulis dengan angka penting yang benar)',
      mul: 'Hasil pengukuran: {a} × {b} = ? (tulis dengan angka penting yang benar)',
      div: 'Hasil pengukuran: {a} ÷ {b} = ? (tulis dengan angka penting yang benar)',
      pow: 'Hasil pengukuran: ({a})² = ? (tulis dengan angka penting yang benar)',
    },
    l7: 'Nilai sebenarnya {truth}. Lima hasil ukur: {values}. Bagaimana pengukuran ini?',
  },
  explain: {
    write: 'Tulis hasil: {answer}.',
    l1: {
      vernier:
        '{n} skala nonius = {span} mm, jadi selisih tiap garis nonius dengan skala utama = 1 mm / {n} = {lc} mm.',
      micrometer: 'NST = kisar / jumlah skala putar = {pitch} mm / {n} = {lc} mm.',
      ruler: '1 cm = 10 mm dibagi {n} garis, jadi NST = {lc} mm.',
      dial: '1 bar dibagi {n} bagian, jadi NST = 1 bar / {n} = {lc} bar.',
      digital: 'Range {range} V dengan 6000 count menampilkan digit terakhir {lc} V.',
    },
    l2: {
      analog:
        'Alat analog: Δx = ½ × NST = ½ × {lc} = {delta}; x₀ ditulis sampai tempat desimal yang sama.',
      digital: 'Alat digital: Δx = 1 digit terakhir = {delta}.',
    },
    l3: {
      mean: 'Σx = {sum}; x̄ = {sum} / {n} = {mean}.',
      squares: 'Σx² = {squares}.',
      delta: 'Δx = (1/n)·√[(nΣx² − (Σx)²)/(n − 1)] ≈ {delta}, dibulatkan menjadi 1 angka penting.',
    },
    l4: 'Pada {number}, angka penting: {digits} → {count} angka penting.',
    l6: {
      unrounded: 'Hasil tanpa pembulatan: {value}.',
      decimals: 'Aturan penjumlahan/pengurangan: hasil sampai {n} angka di belakang koma.',
      sigfigs: 'Aturan perkalian/pembagian/pangkat: hasil {n} angka penting.',
    },
    l7: {
      0: 'Hasil dekat nilai sebenarnya dan berdekatan satu sama lain: akurat dan presisi.',
      1: 'Rata-ratanya dekat nilai sebenarnya, tetapi hasilnya tersebar: akurat, tidak presisi.',
      2: 'Hasilnya berdekatan, tetapi semuanya bergeser dari nilai sebenarnya: presisi, tidak akurat.',
      3: 'Hasilnya tersebar dan bergeser dari nilai sebenarnya: tidak akurat dan tidak presisi.',
    },
    l8: {
      umum: 'Kesalahan umum: kekeliruan manusia saat membaca, mencatat, atau memakai alat.',
      sistematis:
        'Kesalahan sistematis: selalu ke arah yang sama; diperbaiki dengan koreksi atau kalibrasi.',
      acak: 'Kesalahan acak: berubah-ubah tanpa pola; dikurangi dengan pengukuran berulang.',
    },
    l9: {
      wire: 'Diameter kawat 0,8 mm perlu ketelitian 0,01 mm: mikrometer.',
      pipeLength: 'Panjang 2 m melebihi rentang jangka sorong dan mikrometer: meteran.',
      pulsating:
        'Tekanan kerja 6 bar berpulsasi: gauge 0–10 bar (maksimum ≤ 2/3 skala penuh) dengan snubber.',
      bore: 'Diameter dalam 25 mm: rahang dalam jangka sorong.',
      motorCurrent: 'Arus tanpa memutus kabel: tang ampere pada satu konduktor.',
      insulation:
        'Tahanan isolasi motor diukur dengan insulation tester ("megger"), bukan multimeter.',
      battery: 'Tegangan baterai: multimeter pada V⎓.',
      bevelAngle: 'Sudut bevel sampai 5′: bevel protractor.',
    },
  },
  rule: {
    down: '{value}: angka yang dibuang kurang dari 5, dibulatkan ke bawah → {result}.',
    up: '{value}: angka yang dibuang lebih dari 5, dibulatkan ke atas → {result}.',
    tieEven: '{value}: angka yang dibuang tepat 5; aturan genap–ganjil → {result}.',
    tieUp: '{value}: angka yang dibuang tepat 5; aturan "5 ke atas" → {result}.',
  },
  option: {
    l7: {
      both: 'Akurat dan presisi',
      accurate: 'Akurat, tidak presisi',
      precise: 'Presisi, tidak akurat',
      neither: 'Tidak akurat dan tidak presisi',
    },
    l8: { umum: 'Kesalahan umum', sistematis: 'Kesalahan sistematis', acak: 'Kesalahan acak' },
  },
  scenario: {
    zero: 'Jangka sorong menunjukkan 0,05 mm saat rahang dirapatkan, dan semua hasil ukur tidak dikoreksi.',
    parallax: 'Pressure gauge selalu dibaca dari samping kiri, tidak tegak lurus.',
    calibration:
      'Multimeter sudah lewat jadwal kalibrasi dan selalu menunjukkan 0,5% lebih tinggi.',
    overtight:
      'Thimble mikrometer diputar terlalu kencang tanpa ratchet, sehingga hasil selalu lebih kecil.',
    friction: 'Jarum pressure gauge tertahan gesekan dan baru bergerak setelah diketuk.',
    misread: 'Peserta membaca skala utama 24 mm padahal seharusnya 23 mm.',
    miswrite: 'Hasil 5,73 mm tercatat sebagai 5,37 mm di lembar kerja.',
    wrongTool: 'Arus diukur dengan probe di jack VΩ, bukan di jack A.',
    fluctuation: 'Tegangan jaringan naik-turun sedikit selama pengukuran.',
    vibration: 'Meja ukur bergetar karena mesin di dekatnya menyala.',
    pulsation: 'Jarum gauge bergetar mengikuti pulsasi pompa.',
    noise: 'Digit terakhir multimeter berubah-ubah ±1 karena noise listrik.',
  },
  need: {
    wire: 'Mengukur diameter kawat sekitar 0,8 mm dengan ketelitian 0,01 mm.',
    pipeLength: 'Mengukur panjang pipa sekitar 2 m.',
    pulsating: 'Memantau tekanan kerja 6 bar yang berpulsasi.',
    bore: 'Mengukur diameter dalam bushing sekitar 25 mm.',
    motorCurrent: 'Mengukur arus motor tanpa memutus kabel.',
    insulation: 'Mengukur tahanan isolasi belitan motor.',
    battery: 'Mengukur tegangan baterai 12 V.',
    bevelAngle: 'Mengukur sudut bevel pelat sampai ketelitian 5′.',
  },
  instrument: {
    mikrometer: 'Mikrometer sekrup',
    meteran: 'Meteran (pita ukur)',
    gaugeSnubber: 'Pressure gauge 0–10 bar dengan snubber',
    jangkaSorong: 'Jangka sorong',
    tangAmpere: 'Tang ampere',
    megger: 'Insulation tester',
    multimeter: 'Multimeter digital',
    bevel: 'Bevel protractor',
  },
  widget: {
    newOne: 'Soal baru',
    l1: {
      intro: 'Perhatikan potongan skala berikut, lalu tentukan NST-nya.',
      ruler: 'Potongan mistar',
      vernier: 'Skala utama (atas) dan skala nonius (bawah)',
      dial: 'Potongan skala pressure gauge',
      explainRuler: 'Ada {n} garis tiap 1 cm, jadi NST = {lc}.',
      explainVernier: 'Nonius ini punya {n} bagian, jadi NST = 1 mm / {n} = {lc}.',
      explainDial: 'Antara dua angka (1 bar) ada {n} bagian, jadi NST = {lc}.',
    },
    l2: { intro: 'Tuliskan bacaan berikut dalam bentuk (x₀ ± Δx).' },
    l3: {
      intro:
        'Ukur poros yang sama 5 kali dengan jangka sorong 0,05 mm. Hasilnya sedikit berbeda setiap kali.',
      measure: 'Ukur',
      compute: 'Hitung x̄ dan Δx, lalu tulis hasilnya sebagai (x̄ ± Δx) mm.',
    },
    l4: {
      intro: 'Ketuk angka-angka yang termasuk angka penting, lalu tulis jumlahnya.',
      digits: 'Angka penting yang dipilih',
      count: 'Jumlah angka penting',
      countLabel: 'Jumlah angka penting',
    },
    l5: { intro: 'Permainan pembulatan: bulatkan bilangan berikut.' },
    l6: {
      intro:
        'Kalkulator angka penting: masukkan dua hasil ukur, pilih operasi, lalu lihat hasil sebelum dan sesudah pembulatan.',
      compute: 'Hitung',
      operation: 'Operasi',
      exactLabel: 'B adalah bilangan eksak (tidak membatasi angka penting)',
      unrounded: 'Tanpa pembulatan',
      result: 'Hasil',
      exact: 'Semua bilangan eksak: hasil tidak dibulatkan.',
    },
    l7: {
      target: 'Diagram sasaran dengan titik-titik hasil ukur',
      bias: 'Pergeseran dari pusat (bias)',
      spread: 'Sebaran (spread)',
    },
    l8: { intro: 'Tentukan jenis kesalahan pada setiap situasi.' },
    l9: { intro: 'Pilih alat ukur yang paling tepat untuk setiap kebutuhan.' },
  },
};
