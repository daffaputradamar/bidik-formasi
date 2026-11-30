// Pemetaan kasar provinsi → kata kunci yang biasa muncul di teks "lokasi formasi"
// (nama provinsi, singkatan Polda/Kanwil, ibu kota, dan kab/kota utama).
// Lokasi di data SSCASN berupa teks bebas nama unit kerja, jadi deteksi ini
// bersifat perkiraan: unit pusat tanpa nama daerah tidak akan terdeteksi.
export const WILAYAH: Record<string, string[]> = {
  "Aceh": ["Aceh", "Sabang", "Lhokseumawe", "Langsa", "Meulaboh", "Subulussalam", "Pidie", "Bireuen", "Gayo Lues", "Simeulue", "Nagan Raya", "Bener Meriah"],
  "Sumatera Utara": ["Sumatera Utara", "Sumut", "Medan", "Binjai", "Pematangsiantar", "Pematang Siantar", "Deli Serdang", "Langkat", "Karo", "Simalungun", "Asahan", "Labuhanbatu", "Tapanuli", "Nias", "Sibolga", "Padangsidimpuan", "Tebing Tinggi", "Tanjungbalai", "Toba", "Samosir", "Dairi", "Mandailing Natal", "Serdang Bedagai", "Batu Bara", "Humbang Hasundutan", "Pakpak Bharat", "Gunungsitoli", "Padang Lawas"],
  "Sumatera Barat": ["Sumatera Barat", "Sumbar", "Padang", "Bukittinggi", "Payakumbuh", "Solok", "Sawahlunto", "Pariaman", "Agam", "Pasaman", "Pesisir Selatan", "Tanah Datar", "Lima Puluh Kota", "Dharmasraya", "Mentawai", "Sijunjung", "Padang Panjang"],
  "Riau": ["Riau", "Pekanbaru", "Dumai", "Kampar", "Bengkalis", "Siak", "Indragiri", "Rokan", "Pelalawan", "Kuantan Singingi", "Meranti"],
  "Kepulauan Riau": ["Kepulauan Riau", "Kepri", "Batam", "Tanjungpinang", "Tanjung Pinang", "Bintan", "Karimun", "Natuna", "Lingga", "Anambas"],
  "Jambi": ["Jambi", "Muaro Jambi", "Batanghari", "Batang Hari", "Bungo", "Tebo", "Merangin", "Sarolangun", "Kerinci", "Sungai Penuh", "Tanjung Jabung"],
  "Sumatera Selatan": ["Sumatera Selatan", "Sumsel", "Palembang", "Prabumulih", "Lubuklinggau", "Pagar Alam", "Banyuasin", "Musi", "Ogan", "Muara Enim", "Lahat", "Empat Lawang", "Penukal Abab"],
  "Bangka Belitung": ["Bangka Belitung", "Babel", "Bangka", "Belitung", "Pangkalpinang", "Pangkal Pinang"],
  "Bengkulu": ["Bengkulu", "Rejang Lebong", "Kepahiang", "Lebong", "Mukomuko", "Seluma", "Kaur"],
  "Lampung": ["Lampung", "Bandar Lampung", "Metro", "Pringsewu", "Pesawaran", "Tanggamus", "Way Kanan", "Tulang Bawang", "Mesuji", "Pesisir Barat"],
  "DKI Jakarta": ["DKI Jakarta", "Jakarta", "Metro Jaya", "Kepulauan Seribu"],
  "Banten": ["Banten", "Serang", "Tangerang", "Cilegon", "Lebak", "Pandeglang"],
  "Jawa Barat": ["Jawa Barat", "Jabar", "Bandung", "Bogor", "Bekasi", "Depok", "Cimahi", "Cirebon", "Sukabumi", "Tasikmalaya", "Banjar", "Cianjur", "Garut", "Sumedang", "Majalengka", "Kuningan", "Indramayu", "Subang", "Purwakarta", "Karawang", "Ciamis", "Pangandaran"],
  "Jawa Tengah": ["Jawa Tengah", "Jateng", "Semarang", "Surakarta", "Solo", "Magelang", "Salatiga", "Pekalongan", "Tegal", "Banyumas", "Cilacap", "Purbalingga", "Banjarnegara", "Kebumen", "Purworejo", "Wonosobo", "Boyolali", "Klaten", "Sukoharjo", "Wonogiri", "Karanganyar", "Sragen", "Grobogan", "Blora", "Rembang", "Pati", "Kudus", "Jepara", "Demak", "Temanggung", "Kendal", "Batang", "Pemalang", "Brebes", "Purwokerto"],
  "DI Yogyakarta": ["Yogyakarta", "DIY", "Sleman", "Bantul", "Kulon Progo", "Gunungkidul", "Gunung Kidul"],
  "Jawa Timur": ["Jawa Timur", "Jatim", "Surabaya", "Malang", "Batu", "Kediri", "Blitar", "Madiun", "Mojokerto", "Pasuruan", "Probolinggo", "Sidoarjo", "Gresik", "Lamongan", "Tuban", "Bojonegoro", "Ngawi", "Magetan", "Ponorogo", "Pacitan", "Trenggalek", "Tulungagung", "Nganjuk", "Jombang", "Lumajang", "Jember", "Bondowoso", "Situbondo", "Banyuwangi", "Bangkalan", "Sampang", "Pamekasan", "Sumenep", "Madura"],
  "Bali": ["Bali", "Denpasar", "Badung", "Gianyar", "Tabanan", "Buleleng", "Jembrana", "Klungkung", "Bangli", "Karangasem"],
  "Nusa Tenggara Barat": ["Nusa Tenggara Barat", "NTB", "Mataram", "Lombok", "Sumbawa", "Bima", "Dompu"],
  "Nusa Tenggara Timur": ["Nusa Tenggara Timur", "NTT", "Kupang", "Flores", "Sumba", "Manggarai", "Ende", "Sikka", "Belu", "Alor", "Lembata", "Rote Ndao", "Timor Tengah", "Ngada", "Nagekeo", "Malaka", "Sabu Raijua"],
  "Kalimantan Barat": ["Kalimantan Barat", "Kalbar", "Pontianak", "Singkawang", "Sambas", "Ketapang", "Sintang", "Sanggau", "Kapuas Hulu", "Kubu Raya", "Landak", "Bengkayang", "Mempawah", "Melawi", "Sekadau", "Kayong Utara"],
  "Kalimantan Tengah": ["Kalimantan Tengah", "Kalteng", "Palangka Raya", "Palangkaraya", "Kotawaringin", "Kapuas", "Barito", "Katingan", "Gunung Mas", "Pulang Pisau", "Seruyan", "Lamandau", "Sukamara", "Murung Raya"],
  "Kalimantan Selatan": ["Kalimantan Selatan", "Kalsel", "Banjarmasin", "Banjarbaru", "Tanah Laut", "Tanah Bumbu", "Kotabaru", "Tapin", "Hulu Sungai", "Tabalong", "Balangan", "Barito Kuala"],
  "Kalimantan Timur": ["Kalimantan Timur", "Kaltim", "Samarinda", "Balikpapan", "Bontang", "Kutai", "Berau", "Paser", "Penajam Paser Utara", "Mahakam Ulu"],
  "Kalimantan Utara": ["Kalimantan Utara", "Kaltara", "Tarakan", "Bulungan", "Nunukan", "Malinau", "Tana Tidung"],
  "Sulawesi Utara": ["Sulawesi Utara", "Sulut", "Manado", "Bitung", "Tomohon", "Kotamobagu", "Minahasa", "Bolaang Mongondow", "Sangihe", "Talaud", "Sitaro"],
  "Gorontalo": ["Gorontalo", "Boalemo", "Pohuwato", "Bone Bolango"],
  "Sulawesi Tengah": ["Sulawesi Tengah", "Sulteng", "Palu", "Poso", "Donggala", "Banggai", "Morowali", "Tolitoli", "Toli-Toli", "Buol", "Parigi Moutong", "Sigi", "Tojo Una-Una"],
  "Sulawesi Barat": ["Sulawesi Barat", "Sulbar", "Mamuju", "Majene", "Polewali Mandar", "Mamasa", "Pasangkayu"],
  "Sulawesi Selatan": ["Sulawesi Selatan", "Sulsel", "Makassar", "Parepare", "Palopo", "Gowa", "Maros", "Bone", "Bulukumba", "Wajo", "Luwu", "Toraja", "Pinrang", "Sidenreng Rappang", "Soppeng", "Enrekang", "Takalar", "Jeneponto", "Bantaeng", "Sinjai", "Pangkajene", "Barru", "Selayar"],
  "Sulawesi Tenggara": ["Sulawesi Tenggara", "Sultra", "Kendari", "Baubau", "Bau-Bau", "Kolaka", "Konawe", "Muna", "Buton", "Bombana", "Wakatobi"],
  "Maluku": ["Maluku", "Ambon", "Tual", "Seram", "Buru", "Kepulauan Aru", "Tanimbar"],
  "Maluku Utara": ["Maluku Utara", "Malut", "Ternate", "Tidore", "Halmahera", "Kepulauan Sula", "Morotai", "Taliabu"],
  "Papua": ["Papua", "Jayapura", "Keerom", "Sarmi", "Biak Numfor", "Kepulauan Yapen", "Waropen", "Supiori", "Mamberamo Raya"],
  "Papua Barat": ["Papua Barat", "Manokwari", "Fakfak", "Kaimana", "Teluk Bintuni", "Teluk Wondama", "Pegunungan Arfak"],
  "Papua Barat Daya": ["Papua Barat Daya", "Sorong", "Raja Ampat", "Maybrat", "Tambrauw"],
  "Papua Selatan": ["Papua Selatan", "Merauke", "Boven Digoel", "Mappi", "Asmat"],
  "Papua Tengah": ["Papua Tengah", "Nabire", "Mimika", "Timika", "Paniai", "Dogiyai", "Deiyai", "Intan Jaya", "Puncak Jaya"],
  "Papua Pegunungan": ["Papua Pegunungan", "Jayawijaya", "Wamena", "Lanny Jaya", "Tolikara", "Yahukimo", "Yalimo", "Nduga", "Pegunungan Bintang", "Mamberamo Tengah"],
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** Regex berbatas kata supaya "Malang" tidak cocok dengan "Pemalang". */
export function buatRegex(kataKunci: string[]): RegExp | null {
  const kk = kataKunci.map((k) => k.trim()).filter(Boolean)
  if (kk.length === 0) return null
  // Yang lebih panjang dulu agar "Papua Barat Daya" menang atas "Papua".
  kk.sort((a, b) => b.length - a.length)
  return new RegExp(`(?<![A-Za-z])(?:${kk.map(esc).join("|")})(?![A-Za-z])`, "i")
}

const KATA_KE_PROVINSI = new Map<string, string>()
for (const [nama, kata] of Object.entries(WILAYAH)) {
  for (const k of kata) if (!KATA_KE_PROVINSI.has(k.toLowerCase())) KATA_KE_PROVINSI.set(k.toLowerCase(), nama)
}
const RE_SEMUA = buatRegex(Object.values(WILAYAH).flat())!

const cache = new Map<string, string | null>()

/** Perkiraan provinsi dari teks lokasi; null bila tidak ada nama daerah (umumnya kantor pusat). */
export function tebakProvinsi(lokasi: string): string | null {
  const hit = cache.get(lokasi)
  if (hit !== undefined) return hit
  // Nama instansi di depan ("Kepolisian Negara Republik Indonesia | ...") bukan petunjuk lokasi.
  const tanpaInstansi = lokasi.includes("|") ? lokasi.slice(lokasi.indexOf("|") + 1) : lokasi
  const m = RE_SEMUA.exec(tanpaInstansi)
  const hasil = m ? KATA_KE_PROVINSI.get(m[0].toLowerCase()) ?? null : null
  cache.set(lokasi, hasil)
  return hasil
}
