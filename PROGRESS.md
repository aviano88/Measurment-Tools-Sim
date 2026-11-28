# PROGRESS

Status per phase (SPEC §21). Legenda: ✅ selesai · 🔄 sedang dikerjakan · ⬜ belum.

| Phase | Isi                                                                     | Status |
| ----- | ----------------------------------------------------------------------- | ------ |
| 0     | Setup proyek, tooling, layer rules, config, i18n, router, store, shell  | ✅     |
| 1     | Core: Dec, parser, angka penting, ketidakpastian, engine skala, checker | ✅     |
| 2     | Fondasi scene 3D                                                        | ✅     |
| 3     | Jangka sorong + controller mode + panel feedback (**review**)           | ✅     |
| 4     | Modul Angka Penting (L1–L9 + kuis akhir)                                | ✅     |
| 5     | Mikrometer                                                              | ⬜     |
| 6     | Busur & bevel protractor                                                | ⬜     |
| 7     | Multimeter                                                              | ⬜     |
| 8     | Tang ampere                                                             | ⬜     |
| 9     | Pressure gauge + kalibrasi                                              | ⬜     |
| 10    | Megger + prosedur K3                                                    | ⬜     |
| 11    | Hasil, instruktur, kode ujian, export, offline, docs, final pass        | ⬜     |

## Phase 0 — checklist

- [x] Vite 8 + TypeScript 6.0 (strict, `noUncheckedIndexedAccess`), versi dependency di-pin persis
- [x] ESLint + Prettier, layer rules diuji dengan file pelanggaran sementara
- [x] Vitest (21 tes), `scripts/size.mjs` + tes
- [x] `CLAUDE.md`, `PROGRESS.md`, `docs/DECISIONS.md`; SPEC dipindah ke `docs/SPEC.md`
- [x] Config loader + validator per kunci + fallback ke default + banner masalah config
- [x] `public/config/app.json` dan `standards.json` (isi SPEC §19)
- [x] Kerangka i18n (`t()` dengan key bertipe)
- [x] Hash router untuk semua route §2, store, storage berversi
- [x] Form pertama buka (nama wajib), beranda 8 kartu, shell Pengaturan, placeholder route lain
- [x] Tema terang/gelap, tombol "lewati ke konten", fokus pindah ke judul saat ganti halaman
- [x] `vercel.json`
- [x] Deploy pertama ke Vercel — dijalankan pemilik proyek

Ukuran (gzip): initial 7,9 KB / 250 KB · total 9,1 KB / 700 KB.

## Phase 1 — checklist

- [x] `core/decimal`: `Dec` (BigInt), operasi, pembulatan half-even/half-up/floor/ceil/trunc, `divPrecise`, `sqrtPrecise`, format koma/titik dan notasi ilmiah
- [x] `core/sigfig`: hitung angka penting (aturan §7.7 + konfigurasi nol di belakang bilangan bulat), `roundToSigFigs`, `computeWithSigFigs` (tambah/kurang/kali/bagi/pangkat/akar, bilangan eksak, π)
- [x] `core/input`: parser jawaban §7.6 (koma/titik, ribuan, notasi ilmiah termasuk ³ dan ⁻⁴, ±, derajat-menit, prefiks tanpa satuan, `1.500` ambigu), tabel satuan + konversi
- [x] `core/uncertainty`: ½ NST / 1 NST, spesifikasi alat, penulisan (x₀ ± Δx), relatif, pengukuran berulang
- [x] `core/scales`: engine vernier generik, mikrometer (+ varian vernier 0,001 mm), dial + paralaks, helper bevel
- [x] `core/rng`: mulberry32 + `int`, `pick`, `decStep`, `normal` (Irwin–Hall)
- [x] `core/check`: checker (nilai, angka penting, satuan, ketidakpastian, prosedur), aturan diagnosis bersama, scoring dengan redistribusi bobot
- [x] Tes: 98 tes, termasuk semua vektor §20.1 milik Phase 1 dan uji 1000 posisi acak (§9.9, §10.8)

Ukuran (gzip): initial 8,3 KB / 250 KB · total 9,6 KB / 700 KB (core belum dipakai UI).

Vektor §20.1 yang **belum** di Phase 1 karena modulnya dibuat di phase alat: listrik & instrumen
(4–20 mA, imbalance, autorange, solver rangkaian, fasor tang ampere → Phase 7–8), insulation
(→ Phase 10), kalibrasi (→ Phase 9), dan aturan diagnosis per alat (→ phase masing-masing).

## Phase 2 — checklist

- [x] `scene/stage.ts`: renderer (ACES, sRGB, shadow PCF), RoomEnvironment + PMREM, lampu kunci + hemisphere, meja ESD, loop render on-demand, resize, pemulihan context WebGL hilang, overlay debug (`?debug=1`)
- [x] `materials.ts` (semua material §6.4 + normal map knurl prosedural + varian hover), `dispose.ts`
- [x] `scale-lines.ts`: garis instanced (bidang datar, busur dial, silinder) dari posisi `core/scales`
- [x] `glyph-atlas.ts`: atlas 64 karakter (⎓ digambar sebagai vektor), teks digabung jadi satu geometri per grup
- [x] `lcd.ts`: 7-segmen + titik desimal + minus, annunciator, bargraph
- [x] `camera-rig.ts`: fov 32°, near 1 / far 20000, OrbitControls teredam, preset beranimasi 600 ms (instan saat kurangi animasi)
- [x] `interaction.ts`: drag sumbu, rotasi, drag-and-snap bidang; hover (kursor, tint, tooltip); roda = halus, Shift = kasar; panah (+Shift/Ctrl); OrbitControls mati saat drag
- [x] `loupe.ts`: render target, perbesaran 4×/8×, pojok atau ikut penunjuk, tegak lurus atau ikut kamera
- [x] `sound.ts`: semua bunyi sintetis §6.12, mute + volume
- [x] `quality.ts`: tier rendah/sedang/tinggi + deteksi otomatis 2 detik
- [x] Layar tool (`ui/tool-screen.ts`): kanvas, toolbar preset/loupe/reset, panel bagian aktif dengan − / + (tahan = ulang), tombol L, cek WebGL2
- [x] Demo `#/demo` (`tools/demo`): skala nonius js-005, slider, LCD, kenop berdetent, pengunci
- [x] Diuji di Chrome: render, drag, keyboard, −/+, loupe, kunci, kenop, uji memori 20× (geometri 20 → 19, tekstur 8 → 8), keluar-masuk 18× tanpa kebocoran context

Ukuran (gzip): initial termasuk three + scene 156,2 KB / 250 KB · demo 3,2 KB / 60 KB · total 160,7 KB / 700 KB.

## Phase 3 — checklist

- [x] `public/config/tools/jangka-sorong.json`: varian js-010/js-005/js-002, rentang benda, pipa, baut, kesalahan nol, bantuan kontak, bobot jenis soal
- [x] Generator soal (`core/questions/jangka-sorong.ts`): baca bacaan, ukur benda (8 kombinasi benda/pengukuran), kesalahan titik nol, ketidakpastian, pengukuran berulang; petunjuk dan pembahasan per soal
- [x] Aturan diagnosis §9.8 (+ `js-no-contact`, `js-zero-negative`), masing-masing dengan tes jawaban salah dan jawaban benar
- [x] Model 3D: batang, rahang luar/dalam, slider, pelat nonius per varian, batang kedalaman, roda penggerak berknurl, sekrup pengunci, marking, penanda garis untuk pembahasan
- [x] Benda ukur prosedural: balok, poros, pipa (OD/ID), cincin, blok berlubang, baut (lebar kunci/ulir); klik untuk memasang/melepas
- [x] Batasan kontak analitik + bantuan kontak, bunyi kontak, event `jaw:contact`/`jaw:closed`/`lock:on`, catatan prosedur `zeroChecked`
- [x] Belajar: 11 langkah (§9.6) dengan kamera, highlight berdenyut + label, loupe, langkah otomatis lanjut; 3 soal terbimbing; pilih benda bebas
- [x] Latihan: soal acak ber-seed, Petunjuk 1/2, Tunjukkan jawaban, feedback (kriteria ✓/✗, diagnosis, link pelajaran, pembahasan yang bisa ditunjukkan di 3D), statistik sesi
- [x] Ujian: 10 soal / 20 menit (app.json), tanpa petunjuk, simpan per jawaban, lanjut setelah keluar (waktu tetap berjalan), skor, lulus/tidak, pembahasan per soal, riwayat
- [x] Input jawaban: koma/titik, satuan dropdown, ± jika diminta, pratinjau "Terbaca: …", pertanyaan untuk `1.500`, Enter untuk kirim
- [x] Progres per kartu di beranda; riwayat dan sesi ujian tersimpan (`app/records.ts`)
- [x] Ganti mode tidak memuat ulang 3D; runtime 3D + mode dimuat lazy (`modes/session.ts`); demo `#/demo` dihapus

§9.9: posisi garis semua varian = fungsi `core/scales` (uji 1000 posisi); batasan kontak (uji 1000 target acak); kunci dan kesalahan nol berfungsi di 3D; ketiga mode berjalan; setiap aturan diagnosis punya tes.

Ukuran (gzip): initial (shell + three + scene + mode) 177,3 KB / 250 KB · jangka-sorong 12,0 KB / 60 KB · total 191,1 KB / 700 KB.

Diuji di Chrome (lebar 902 px): seluruh 11 langkah Belajar, soal terbimbing, Latihan (petunjuk, input ambigu), Ujian (mulai, keluar-masuk lalu lanjut, lewati, hasil, riwayat), ganti varian, uji memori 20× (geometri 20 → 20, tekstur 7 → 7), keluar-masuk 10× tanpa kebocoran.

## Phase 4 — checklist

- [x] Modul `src/learn/` sebagai chunk lazy sendiri; route `#/angka-penting`, `#/angka-penting/l1` … `l9`, `#/angka-penting/kuis-akhir`
- [x] Materi L1–L9 dalam Bahasa Indonesia (§16), termasuk tabel NST tujuh alat (L1) dan catatan aturan pembulatan yang dipilih instruktur (L5)
- [x] Widget: L1 Tentukan NST (potongan mistar/nonius/dial SVG), L2 menyusun (x₀ ± Δx), L3 ukur 5× + x̄ dan Δx, L4 ketuk angka penting, L5 permainan pembulatan, L6 kalkulator angka penting, L7 diagram sasaran + klasifikasi data, L8 jenis kesalahan, L9 memilih alat
- [x] Kuis mini 5 soal per pelajaran (seed, tanpa soal kembar), skor terbaik disimpan; kuis akhir 20 soal (setiap pelajaran ≥ 2 soal), pembahasan di akhir, tersimpan di riwayat
- [x] Link "Kenapa jawaban saya salah?" dari feedback alat menuju pelajaran yang relevan
- [x] Progres modul di kartu beranda
- [x] Tes: setiap soal hasil generator (200 seed × 9 pelajaran) menerima jawaban benarnya sendiri; semua key teks ada

Ukuran (gzip): initial 178,8 KB / 250 KB · Angka Penting 15,1 KB / 40 KB · jangka-sorong 12,3 KB / 60 KB · total 207,2 KB / 700 KB.

Diuji di Chrome: indeks, L1 (dial, jawaban salah + pembahasan, kuis mini sampai skor tersimpan), L4 (ketuk digit), L6 (vektor §20.1: 7,8; 13,6; 5,8; eksak), L7 (slider + data), L8, L9, kuis akhir 20 soal sampai riwayat dan kartu beranda.

## Catatan

- Pengaturan kualitas, suara, kurangi animasi, dan kaca pembesar dipakai saat layar 3D dibuka.

## Known issues / belum dikerjakan

- Teks materi L1–L9 perlu ditinjau instruktur; sumber teks untuk `docs/CONTENT.md` dibuat di Phase 11.

- **Perlu keputusan:** kriteria prosedur (cek titik nol di ujian) membuat jawaban salah tetapi tidak mengurangi skor.
- **Perlu dicek instruktur:** tebal dinding pipa (Sch 40/STD) di `jangka-sorong.json` adalah nilai tambahan, belum ada di SPEC.
- Skala inci (opsional, default mati) belum digambar; `inchScale` di config diabaikan dulu.
- Soal pengukuran berulang jangka sorong menampilkan 5 hasil sebagai teks; di L3 trainee "mengukur" 5× lewat tombol, belum di model 3D.
- Batang kedalaman tidak terlihat di dalam lubang; kontak ditandai bunyi dan bacaan.
- Tata letak tablet masih ditumpuk (kanvas, soal, langkah); laci/bottom sheet §18.1 belum dibuat.
- Kode ujian, kode verifikasi, dan halaman Hasil Saya: Phase 11.

- Bunyi (WebAudio) dan sentuhan di tablet Android sungguhan belum diuji oleh Claude — perlu dicek manual.
- Deteksi kualitas otomatis mengukur fps 2 detik; jika tab tidak terlihat, hasilnya diabaikan dan diulang di kunjungan berikutnya.
- Kabel uji (`leads.ts`) dan label kanvas statis (nameplate) dibuat saat pertama dipakai (Phase 7 / Phase 3).

- Pengecekan jawaban pilihan (`choice`) dan soal prosedur penuh belum ada — dibuat saat soal jenis itu pertama dipakai.

- Override config dari instruktur (SPEC §5.4) belum digabung — Phase 11.
- Item array di config belum divalidasi per elemen — ditambah saat phase yang membacanya.
- Pengaturan "tampilan satuan" (SPEC §2) belum jelas maksudnya — menunggu jawaban pemilik proyek.
- Belum ada cara mengganti peserta di perangkat yang sama — menunggu jawaban pemilik proyek.
