// Strings for the jangka sorong tool (namespace "js"), loaded with the tool chunk.
export const jangkaSorong = {
  variant: {
    'js-010': 'NST 0,1 mm (10 skala nonius = 9 mm)',
    'js-005': 'NST 0,05 mm (20 skala nonius = 39 mm)',
    'js-002': 'NST 0,02 mm (50 skala nonius = 49 mm)',
  },
  part: {
    beam: 'Batang skala utama',
    mainScale: 'Skala utama (angka = cm, garis kecil = 1 mm)',
    outsideJawFixed: 'Rahang tetap luar (bawah)',
    outsideJawMovable: 'Rahang geser luar (bawah)',
    insideJawFixed: 'Rahang tetap dalam (atas)',
    insideJawMovable: 'Rahang geser dalam (atas)',
    slider: 'Rahang geser',
    vernier: 'Skala nonius',
    depthRod: 'Batang pengukur kedalaman',
    roller: 'Roda penggerak',
    lock: 'Sekrup pengunci',
    object: 'Benda ukur (klik untuk memasang/melepas)',
    mainLineMarker: 'Garis skala utama yang dibaca',
    vernierLineMarker: 'Garis nonius yang segaris',
  },
  preset: { front: 'Tampak depan', scale: 'Lihat dekat skala', jaws: 'Rahang', depth: 'Kedalaman' },
  object: {
    blok: 'Balok baja (panjang)',
    poros: 'Poros (diameter luar)',
    pipaOd: 'Pipa (diameter luar)',
    pipaId: 'Pipa (diameter dalam)',
    cincin: 'Cincin/bushing (diameter dalam)',
    blokLubang: 'Blok berlubang (kedalaman)',
    bautFlats: 'Baut (lebar kunci kepala)',
    bautThread: 'Baut (diameter ulir)',
  },
  toast: {
    locked: 'Sekrup pengunci masih terkunci.',
    placed: 'Benda dipasang di rahang.',
    removed: 'Benda dilepas dari rahang.',
  },
  q: {
    read: 'Sekrup pengunci terkunci. Berapa bacaan jangka sorong ini?',
    zeroError:
      'Rapatkan rahang tanpa benda, lalu tentukan kesalahan titik nol (e) jangka sorong ini.',
    uncertainty:
      'Tuliskan bacaan jangka sorong ini lengkap dengan ketidakpastiannya: (x₀ ± Δx) mm.',
    repeated:
      'Diameter sebuah poros diukur 5 kali dengan jangka sorong ini: {values} mm. Tuliskan hasilnya sebagai (x̄ ± Δx) mm.',
    measure: {
      blok: {
        outside:
          'Ukur panjang balok baja dengan rahang luar. Klik balok di meja untuk memasangnya, lalu rapatkan rahang sampai menyentuh.',
      },
      poros: {
        outside:
          'Ukur diameter poros dengan rahang luar. Klik poros untuk memasangnya, lalu rapatkan rahang sampai menyentuh.',
      },
      pipa: {
        outside:
          'Ukur diameter luar pipa {label} dengan rahang luar. Klik pipa untuk memasangnya, lalu rapatkan rahang sampai menyentuh.',
        inside:
          'Ukur diameter dalam pipa {label} dengan rahang dalam (atas). Klik pipa untuk memasangnya, lalu buka rahang sampai menyentuh dinding dalam.',
      },
      cincin: {
        inside:
          'Ukur diameter dalam cincin dengan rahang dalam (atas). Klik cincin untuk memasangnya, lalu buka rahang sampai menyentuh dinding dalam.',
      },
      'blok-lubang': {
        depth:
          'Ukur kedalaman lubang dengan batang pengukur kedalaman. Klik blok untuk memasangnya di ujung batang, lalu dorong slider sampai batang menyentuh dasar lubang.',
      },
      baut: {
        flats:
          'Ukur lebar kunci (jarak antar-sisi datar) kepala baut {label} dengan rahang luar. Klik baut untuk memasangnya.',
        thread: 'Ukur diameter ulir baut {label} dengan rahang luar. Klik baut untuk memasangnya.',
      },
    },
  },
  hint: {
    look: 'Lihat garis skala utama tepat di sebelah kiri garis 0 nonius, lalu cari garis nonius yang paling segaris.',
    main: 'Skala utama menunjukkan {main} mm.',
    contact:
      'Pastikan rahang benar-benar menyentuh benda (terdengar bunyi "tik"), lalu baca seperti biasa.',
    zero: 'Rapatkan rahang. Jika nol nonius di kiri nol skala utama, kesalahannya negatif: e = −(n − i) × NST.',
    zeroIndex: 'Garis nonius yang segaris adalah garis ke-{index}.',
    mean: 'Jumlahkan kelima hasil lalu bagi 5 untuk mendapat x̄.',
    repeatedFormula:
      'Δx = (1/n)·√[(nΣx² − (Σx)²)/(n − 1)], lalu bulatkan Δx menjadi 1 angka penting.',
  },
  explain: {
    main: 'Skala utama: garis tepat di kiri nol nonius = {main} mm.',
    vernier: 'Garis nonius yang segaris: garis ke-{index}.',
    fraction: 'Nilai nonius: {index} × {lc} mm = {fraction} mm.',
    reading: 'Bacaan: {main} mm + {fraction} mm = {reading} mm.',
    zero: 'Koreksi titik nol: {reading} mm − ({e}) mm = {result} mm.',
    zeroNegative:
      'Nol nonius di kiri nol skala utama, jadi kesalahan negatif: e = −({n} − {index}) × {lc} mm = {e}.',
    uncertainty: 'Ketidakpastian bacaan tunggal: Δx = ½ × NST = ½ × {lc} mm = {delta} mm.',
    mean: 'Jumlah = {sum} mm; rata-rata x̄ = {sum} / 5 = {mean} mm.',
    repeatedDelta: 'Δx = s/√n ≈ {delta} mm, dibulatkan menjadi 1 angka penting.',
    write: 'Tulis hasil: {answer}.',
  },
  diagnosis: {
    noContact:
      'Bacaan Anda sesuai posisi rahang, tetapi rahang belum menyentuh benda. Rapatkan sampai menyentuh, lalu baca lagi.',
    zeroNotCorrected: 'Hasil belum dikoreksi kesalahan titik nol (e = {e}). Hasil = bacaan − e.',
    zeroWrongSign: 'Tanda koreksi terbalik: hasil = bacaan − e, bukan bacaan + e (e = {e}).',
    zeroNegative:
      'Nol nonius berada di kiri nol skala utama, jadi kesalahannya negatif: e = −(n − i) × NST = {e} (garis ke-{index}, NST {lc} mm).',
    mainNextLine: 'Skala utama dibaca 1 mm terlalu besar; ambil garis tepat di kiri nol nonius.',
    mainPrevLine: 'Skala utama dibaca 1 mm terlalu kecil; ambil garis tepat di kiri nol nonius.',
    vernierNotMultiplied:
      'Nomor garis nonius harus dikalikan NST ({lc}): garis ke-{index} bernilai {index} × NST.',
    vernierOffByOne:
      'Selisih satu garis nonius. Cari garis yang paling segaris (lihat tegak lurus, gunakan kaca pembesar).',
    cmMm: 'Angka pada skala utama dalam cm, sedangkan garis kecil = 1 mm. Periksa satuan dan letak koma.',
    inchScale: 'Anda membaca skala inci ({inch}"). Gunakan skala mm.',
    sigfigTooFew:
      'Nilainya benar, tetapi tulis sampai {decimals} angka di belakang koma, misalnya {example}.',
    sigfigTooMany: 'Terlalu banyak angka di belakang koma untuk NST {lc}. Tulis seperti {example}.',
  },
  procedure: {
    zeroChecked: 'Titik nol diperiksa sebelum mengukur.',
    zeroNotChecked:
      'Titik nol tidak diperiksa sebelum mengukur (rapatkan rahang tanpa benda dulu).',
  },
  learn: {
    parts:
      'Kenali bagian-bagian jangka sorong: batang skala utama, rahang luar (bawah) untuk dimensi luar, rahang dalam (atas) untuk diameter dalam, skala nonius pada rahang geser, batang pengukur kedalaman, roda penggerak, dan sekrup pengunci.',
    nst: 'Nilai skala terkecil (NST) = d / n. Satu bagian skala utama d = 1 mm dan nonius punya n = {n} bagian, jadi NST = 1 mm / {n} = {lc} mm. Garis-garis nonius berjarak {spacing} mm ({kd} × 1 mm dikurangi NST), sehingga tiap garis nonius bergeser {lc} mm terhadap garis skala utama di dekatnya.',
    zero: 'Periksa titik nol: rapatkan rahang sampai menutup (geser ke kiri, roda mouse, atau tombol −). Jika nol nonius tidak tepat segaris dengan nol skala utama, ada kesalahan titik nol (e).',
    zeroResult:
      'Rahang rapat. Nol nonius berada di kiri nol skala utama, jadi kesalahannya negatif: e = −(n − i) × NST = −({n} − {index}) × {lc} = {e} mm. Jika nol nonius di kanan, e positif dan dibaca seperti biasa. Setiap hasil ukur dikoreksi: hasil = bacaan − e.',
    clamp:
      'Klik balok di meja untuk memasangnya. Rapatkan rahang dengan roda penggerak (roda mouse atau tombol − / +) sampai menyentuh, lalu klik sekrup pengunci agar bacaan tidak bergeser.',
    main: 'Baca skala utama: garis tepat di sebelah kiri nol nonius. Di sini {main} mm. Angka pada batang adalah cm; satu garis kecil = 1 mm.',
    vernier:
      'Cari garis nonius yang paling segaris dengan salah satu garis skala utama. Lihat tegak lurus agar tidak terjadi paralaks (gunakan kaca pembesar). Di sini garis ke-{index}.',
    calc: 'Hitung: hasil = skala utama + (i × NST) − e = {main} + ({index} × {lc}) − 0 = {reading} mm.',
    write:
      'Tulis hasil sesuai NST: {reading} mm. Jika diminta ketidakpastian: Δx = ½ × NST = {delta} mm, jadi ({padded} ± {delta}) mm.',
    inside:
      'Ukur diameter dalam: klik cincin untuk memasangnya di rahang dalam (atas), lalu buka rahang sampai menyentuh dinding dalam.',
    depth:
      'Ukur kedalaman: klik blok berlubang, lalu dorong slider sampai batang pengukur kedalaman menyentuh dasar lubang. Batang menonjol sejauh bukaan rahang.',
  },
};
