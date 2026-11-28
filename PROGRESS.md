# PROGRESS

Status per phase (SPEC §21). Legenda: ✅ selesai · 🔄 sedang dikerjakan · ⬜ belum.

| Phase | Isi                                                                     | Status |
| ----- | ----------------------------------------------------------------------- | ------ |
| 0     | Setup proyek, tooling, layer rules, config, i18n, router, store, shell  | 🔄     |
| 1     | Core: Dec, parser, angka penting, ketidakpastian, engine skala, checker | ⬜     |
| 2     | Fondasi scene 3D                                                        | ⬜     |
| 3     | Jangka sorong + controller mode + panel feedback (**review**)           | ⬜     |
| 4     | Modul Angka Penting (L1–L9 + kuis akhir)                                | ⬜     |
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
- [ ] Deploy pertama ke Vercel — dijalankan pemilik proyek (`vercel --prod`), lihat laporan Phase 0

Ukuran (gzip): initial 7,9 KB / 250 KB · total 9,1 KB / 700 KB.

## Catatan

- `three@0.187.0` sudah terpasang dan di-pin, tetapi belum di-import (mulai Phase 2).
- Pengaturan kualitas, suara, dan kurangi animasi baru disimpan; efeknya diterapkan mulai Phase 2.

## Known issues / belum dikerjakan

- Override config dari instruktur (SPEC §5.4) belum digabung — Phase 11.
- Progres per kartu di beranda masih "Belum dimulai" — diisi saat alat pertama selesai (Phase 3).
- Item array di config belum divalidasi per elemen — ditambah saat phase yang membacanya.
- Pengaturan "tampilan satuan" (SPEC §2) belum jelas maksudnya — menunggu jawaban pemilik proyek.
- Belum ada cara mengganti peserta di perangkat yang sama — menunggu jawaban pemilik proyek.
