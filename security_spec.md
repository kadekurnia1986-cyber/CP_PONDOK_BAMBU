# Security Specification — CekArmada

## 1. Data Invariants
1. Setiap dokumen `vehicles/{vehicleId}` harus memiliki `ownerId` yang sama persis dengan `request.auth.uid` pembuatnya dan `email_verified == true`.
2. Setiap dokumen `inspections/{inspectionId}` harus merujuk pada `vehicleId` yang benar-benar ada di koleksi `vehicles` (menggunakan `existsAfter`/`getAfter`) dan memiliki `ownerId` yang sama dengan `ownerId` kendaraan tersebut serta `request.auth.uid`.
3. `createdAt` dan `ownerId` (serta `vehicleId` pada laporan inspeksi) bersifat imutabel setelah dibuat dan timestamp wajib berasal dari `request.time`.
4. Daftar item `checklist` dibatasi 1–30 elemen dan elemen pertama diverifikasi tipenya sebagai `map` dengan kunci yang valid.
5. Pengguna hanya dapat membaca (`get`/`list`), memperbarui, dan menghapus dokumen yang `ownerId`-nya sama dengan `request.auth.uid` (atau admin terverifikasi).

## 2. The "Dirty Dozen" Payloads (Adversarial Cases)
1. **Unauthenticated Create**: Mengirim `vehicles` atau `inspections` tanpa login -> `PERMISSION_DENIED`.
2. **Unverified Email**: Pengguna dengan `email_verified: false` mencoba menulis -> `PERMISSION_DENIED`.
3. **Identity Spoofing**: Mengirim `ownerId: "other-user-uid"` saat `create` -> `PERMISSION_DENIED`.
4. **Orphaned Inspection**: Mengirim `inspections` dengan `vehicleId` yang tidak ada di `vehicles` -> `PERMISSION_DENIED`.
5. **Cross-Tenant Vehicle Attach**: Mengirim `inspections` dengan `vehicleId` milik pengguna lain -> `PERMISSION_DENIED`.
6. **Shadow Field Injection**: Menambahkan field liar `isAdmin: true` atau `approvedByBoss: true` -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: Mengirim `createdAt` atau `updatedAt` mundur/maju dari waktu klien -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Mengirim document ID berisi karakter ilegal (`../admin` atau string 200+ karakter) -> `PERMISSION_DENIED`.
9. **Resource Exhaustion (1MB String)**: Mengirim `notes` sepanjang 5000 karakter atau `plateNumber` 200 karakter -> `PERMISSION_DENIED`.
10. **Owner Mutation on Update**: Mengubah `ownerId` atau `createdAt` pada operasi `update` -> `PERMISSION_DENIED`.
11. **Blanket List Scraping**: Melakukan `list` pada `/vehicles` atau `/inspections` tanpa filter `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`.
12. **PII / User Profile Snooping**: Membaca `/users/{otherUid}` milik pengguna lain -> `PERMISSION_DENIED`.
