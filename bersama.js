// ===== Bersama: dipakai Index, LayarQR, Backend, Admin, Kasir, Laporan =====
const API = location.pathname.includes("halamankakek-dev")
  ? "https://script.google.com/macros/s/AKfycbz5dM9RL_vzKIID3G5obX5Z7At6IKO1qbliEqY6xky4di-wzoGOPeR6VLpgKp7RrU7x/exec"
  : "https://script.google.com/macros/s/AKfycbztycJL_nVoCHQ0eoumyOMVkt24qMDNQOLVqL1Xjxu3Kdb8a5QDFMHnJvRWDxG0aXIDUg/exec";
const QRIS_STATIS = "00020101021126570011ID.DANA.WWW011893600915303853634902090385363490303UMI51440014ID.CO.QRIS.WWW0215ID10266777679430303UMI5204581253033605802ID5922Halaman Kakek, Makanan6011Tasikmalaya61054611563048BCC";

const el = id => document.getElementById(id);
// Kelompok 16: teks dari data tidak boleh masuk innerHTML mentah.
// amanTeks untuk isi dan atribut, kutipJs untuk nama di dalam
// onclick='fungsi(...)' yang dibungkus kutip satu.
const amanTeks = s => String(s ?? "").replace(/[&<>"']/g, c =>
  ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const kutipJs = s => String(s ?? "")
  .replace(/\\/g, "\\\\").replace(/'/g, "\\'")
  .replace(/\r/g, "\\r").replace(/\n/g, "\\n");
const rp = n => "Rp" + Number(n).toLocaleString("id-ID");
const pad = n => String(n).padStart(2, "0");
const rpSingkat = n => {
  n = Number(n || 0);
  if(n >= 1000000)
    return "Rp" + (n / 1000000).toFixed(1).replace(".", ",").replace(",0", "") + "jt";
  if(n >= 1000)
    return "Rp" + Math.round(n / 1000) + "rb";
  return rp(n);
};
const tglStr = d =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
const isAktifMenu = x => x.aktif === true || x.aktif === "TRUE" ||
  x.aktif === "true" || x.aktif === undefined;
const tanggalDari = p => {
  if(p.tanggal) return p.tanggal;
  const d = new Date(p.waktu);
  return isNaN(d) ? "" : tglStr(d);
};
const pisahItem = s => {
  const m = String(s).match(/^(.*) x(\d+)$/);
  return m ? { nama: m[1], qty: +m[2] } : { nama: s, qty: 1 };
};
// Kelompok 17: format baru catatan menempel di rincian[].catatan dan
// sisa catatan di catatanSisa, pesanan lama tetap diurai dari teks
const pisahCatatan = p => {
  const rincian = Array.isArray(p.rincian) ? p.rincian : [];
  if(rincian.some(x => x && "catatan" in x)){
    const catatanPerItem = {};
    rincian.forEach(x => {
      if(x.catatan) catatanPerItem[x.nama] = x.catatan;
    });
    const catatanSisa = Array.isArray(p.catatanSisa)
      ? p.catatanSisa.filter(Boolean)
      : String(p.catatan || "").split(" | ").map(s => s.trim())
          .filter(s => s && !/^Diskon\s+\d+%:/.test(s));
    return { catatanPerItem, catatanSisa };
  }
  const catatanPerItem = {}, catatanSisa = [];
  const namaItemPesanan =
    String(p.pesanan || "").split(", ").map(s => pisahItem(s).nama);
  String(p.catatan || "").split(" | ").forEach(bagian => {
    const teks = bagian.trim();
    if(!teks || /^Diskon\s+\d+%:/.test(teks)) return;
    const titik = teks.indexOf(": ");
    const namaCatatan = titik > 0 ? teks.slice(0, titik).trim() : "";
    const isiCatatan = titik > 0 ? teks.slice(titik + 2).trim() : "";
    if(namaCatatan && isiCatatan && namaItemPesanan.includes(namaCatatan))
      catatanPerItem[namaCatatan] = isiCatatan;
    else catatanSisa.push(teks);
  });
  return { catatanPerItem, catatanSisa };
};
const hargaMinMax = subs => {
  if(!subs.length) return null;
  const grups = [...new Set(subs.map(v => v.grup))];
  let min = 0, max = 0;
  grups.forEach(g => {
    const harga = subs.filter(v => v.grup === g).map(v => Number(v.harga) || 0);
    min += Math.min(...harga);
    max += Math.max(...harga);
  });
  return { min, max };
};
const gerbangAdmin = async bukaPanel => {
  if(!tiketAdmin()){ kembaliKeAdmin(); return; }
  try{
    const hasil = await kirimServer({ action: "cekSesi", tiket: tiketAdmin() });
    if(!hasil.ok || hasil.jenis !== "admin"){ kembaliKeAdmin(); return; }
  }catch(e){
    info("Gagal terhubung, coba muat ulang halaman");
    return;
  }
  bukaPanel();
};
const dariAdmin = () =>
  new URLSearchParams(location.search).get("dari") === "admin";
const tanpaPopupAdmin = () => dariAdmin() || !!tiketAdmin();
// Kelompok 6: kirim bertiket
const kirimBertiket = async (data, tiket, saatTidakBerhak) => {
  const hasil = await kirimServer({ ...data, tiket });
  if(!hasil.ok && hasil.pesan === "Tidak berhak") saatTidakBerhak();
  return hasil;
};
// Kelompok 7: format tanggal
const formatTanggal = (tgl, gaya) =>
  new Date(tgl + "T00:00:00").toLocaleDateString("id-ID",
    gaya || {day:"numeric", month:"long", year:"numeric"});
const labelTanggal = tgl => formatTanggal(tgl);
// Kelompok 8: filter varian menu
const cocokVarian = (v, m) => v.kategori === m.kategori && v.menu === m.nama;
const ambilTiket = nama => sessionStorage.getItem(nama) || "";
const tiketAdmin = () => ambilTiket("tiketAdmin");
const tiketKasir = () => ambilTiket("tiketKasir");
const tiketAktif = () => tiketKasir() || tiketAdmin();
const kembaliKeAdmin = () => {
  sessionStorage.removeItem("tiketAdmin");
  location.replace("admin.html");
};
const kirimServer = async data => {
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify(data)
  });
  return res.json();
};
const ambilJson = async url => {
  const batal = new AbortController();
  const timer = setTimeout(() => batal.abort(), 15000);
  try{
    const res = await fetch(url, { signal: batal.signal });
    return await res.json();
  }finally{ clearTimeout(timer); }
};
const pasangLink = (rel, href) => {
  const link = document.createElement("link");
  link.rel = rel;
  link.href = href;
  document.head.appendChild(link);
  return link;
};
// Kelompok 12: polling pintar, anti tumpang tindih, berhenti saat tab
// sembunyi, jeda naik kalau tidak ada perubahan, balik cepat kalau ada
// perubahan. Fungsi yang dipolling mengembalikan true kalau data berubah.
const aturPolling = (fn, { jedaAwal, jedaMaks }) => {
  let timer = null, jeda = jedaAwal, jalan = false, berhenti = false;
  const jadwal = () => {
    clearTimeout(timer);
    if(!berhenti && !document.hidden) timer = setTimeout(tick, jeda);
  };
  const tick = async () => {
    if(berhenti || jalan || document.hidden){ jadwal(); return; }
    jalan = true;
    let berubah = false;
    try{ berubah = await fn(); }catch(e){}
    jalan = false;
    jeda = berubah ? jedaAwal : Math.min(jeda * 2, jedaMaks);
    jadwal();
  };
  const saatTerlihat = () => {
    if(document.hidden) clearTimeout(timer);
    else { jeda = jedaAwal; tick(); }
  };
  const saatOnline = () => { jeda = jedaAwal; tick(); };
  document.addEventListener("visibilitychange", saatTerlihat);
  window.addEventListener("online", saatOnline);
  tick();
  return {
    segarkan: () => { jeda = jedaAwal; tick(); },
    berhenti: () => {
      berhenti = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", saatTerlihat);
      window.removeEventListener("online", saatOnline);
    }
  };
};
// Kelompok 19: error halaman dicatat di perangkat dulu, dikirim
// ke server sesudah action catatError ada. Maksimal 20 catatan,
// pesan yang sama dalam 10 detik tidak dicatat berulang.
const catatErrorHalaman = (pesan, sumber) => {
  try{
    const antre = JSON.parse(localStorage.getItem("antreErrorHK") || "[]");
    const kini = Date.now();
    if(antre.some(x => x.pesan === pesan && kini - x.waktu < 10000)) return;
    antre.push({ pesan: String(pesan).slice(0, 300),
      sumber: String(sumber || location.pathname).slice(0, 200), waktu: kini });
    localStorage.setItem("antreErrorHK", JSON.stringify(antre.slice(-20)));
  }catch(e){}
};
window.addEventListener("error", e =>
  catatErrorHalaman(e.message || "Error tanpa pesan",
    (e.filename || "") + ":" + (e.lineno || "")));
window.addEventListener("unhandledrejection", e =>
  catatErrorHalaman(e.reason && e.reason.message || e.reason || "Promise gagal"));
const kirimAntreError = async () => {
  let antre = [];
  try{ antre = JSON.parse(localStorage.getItem("antreErrorHK") || "[]"); }
  catch(e){}
  if(!antre.length || !tiketAktif()) return;
  const hasil = await kirimServer(
    { action: "catatError", tiket: tiketAktif(), error: antre });
  if(hasil.ok) localStorage.removeItem("antreErrorHK");
};

// ===== Penyamaran PIN: tampil titik-titik di semua browser =====
// Kolomnya teks biasa, bukan password, supaya Chrome tidak menganggapnya
// sandi dan tidak memunculkan peringatan sandi bocor. Nilai asli disimpan
// di belakang layar, kolom hanya menampilkan titik-titik.
const samaranPin = new WeakMap();
const tampilSamaran = input => {
  const data = samaranPin.get(input);
  if(data) input.value = "•".repeat(data.nilai.length);
};
const pasangSamaran = input => {
  if(!input || samaranPin.has(input)) return;
  const data = { nilai: "" };
  samaranPin.set(input, data);
  input.type = "text";
  ["autocomplete", "autocapitalize", "autocorrect"]
    .forEach(a => input.setAttribute(a, "off"));
  input.spellcheck = false;
  const sisip = teks => {
    const awal = input.selectionStart ?? data.nilai.length;
    const akhir = input.selectionEnd ?? awal;
    data.nilai = data.nilai.slice(0, awal) + teks + data.nilai.slice(akhir);
    tampilSamaran(input);
    const posisi = awal + teks.length;
    input.setSelectionRange(posisi, posisi);
  };
  const hapus = maju => {
    let awal = input.selectionStart ?? data.nilai.length;
    let akhir = input.selectionEnd ?? awal;
    if(awal === akhir){
      if(maju) akhir = Math.min(data.nilai.length, akhir + 1);
      else awal = Math.max(0, awal - 1);
    }
    data.nilai = data.nilai.slice(0, awal) + data.nilai.slice(akhir);
    tampilSamaran(input);
    input.setSelectionRange(awal, awal);
  };
  input.addEventListener("beforeinput", e => {
    if(e.inputType.startsWith("insert")){
      const teks = e.data ??
        (e.dataTransfer ? e.dataTransfer.getData("text") : null);
      if(teks === null) return;
      e.preventDefault();
      sisip(teks);
    }else if(e.inputType === "deleteContentBackward" ||
             e.inputType === "deleteByCut"){
      e.preventDefault();
      hapus(false);
    }else if(e.inputType === "deleteContentForward"){
      e.preventDefault();
      hapus(true);
    }
  });
  input.addEventListener("paste", e => {
    e.preventDefault();
    sisip((e.clipboardData || window.clipboardData).getData("text"));
  });
  input.addEventListener("input", () => {
    // Cadangan kalau browser tidak mengirim beforeinput:
    // tampilan yang bukan titik-titik dianggap ketikan asli
    if(/[^•]/.test(input.value)){
      data.nilai = input.value.replace(/•/g, "");
      tampilSamaran(input);
    }
  });
};
const nilaiSamaran = input =>
  samaranPin.get(input)?.nilai ?? input.value;
const kosongkanSamaran = input => {
  const data = samaranPin.get(input);
  if(data) data.nilai = "";
  input.value = "";
};

// ===== Cek PIN dan modal password =====
let pesanPinTerakhir = "";
let tiketDiskonTerakhir = "";
const cekPinJenis = async (jenis, pin) => {
  try{
    const hasil = await kirimServer(
      { action: "cekPin", jenis, pin: String(pin || "") });
    pesanPinTerakhir = hasil.pesan || "";
    if(hasil.ok && hasil.tiketDiskon) tiketDiskonTerakhir = hasil.tiketDiskon;
    return hasil.ok === true;
  }catch(e){ pesanPinTerakhir = "Gagal terhubung, coba lagi"; return false; }
};
const cekPinAdmin = pin => cekPinJenis("admin", pin);
const mintaPassword = judul => {
  if(!el("modalPw")){
    document.body.insertAdjacentHTML("beforeend", `
    <div id="modalPw" class="modalTengah no-print"><div class="kotakPw">
      <div class="ikonPw">🔒</div><h3>Password</h3><p id="pwJudul"></p>
      <input id="pwInput" type="text" inputmode="numeric" placeholder="••••••">
      <div class="tombolPw"><button id="pwBatal">Batal</button><button id="pwOke">Oke</button></div>
    </div></div>`);
  }
  return new Promise(resolve => {
    const modal = el("modalPw"), input = el("pwInput");
    pasangSamaran(input);
    el("pwJudul").textContent = judul;
    kosongkanSamaran(input);
    modal.style.display = "flex";
    setTimeout(() => input.focus(), 50);
    const selesai = nilai => {
      modal.style.display = "none";
      el("pwOke").onclick = el("pwBatal").onclick = input.onkeydown = null;
      resolve(nilai);
    };
    el("pwOke").onclick = () => selesai(nilaiSamaran(input));
    el("pwBatal").onclick = () => selesai(null);
    input.onkeydown = e => { if(e.key === "Enter") selesai(nilaiSamaran(input)); };
  });
};
const mintaPinAdmin = async (judul, pesanSalah) => {
  const pin = await mintaPassword(judul);
  if(pin === null) return false;
  if(!(await cekPinAdmin(pin))){
    info(pesanPinTerakhir || pesanSalah || "PIN admin salah");
    return false;
  }
  return true;
};

// Kelompok 9: login PIN Admin dan Kasir, kolom pin dan tombol btnMasuk
const loginPin = async ({jenis, namaTiket, wajibIsi, saatBerhasil}) => {
  const pin = nilaiSamaran(el("pin")).trim();
  if(wajibIsi && !pin){ info("Masukkan PIN dulu"); return; }
  const btn = el("btnMasuk");
  btn.disabled = true; btn.textContent = "Memeriksa...";
  let hasil = null;
  try{
    hasil = await kirimServer({ action: "login", jenis, pin });
  }catch(e){ info("Gagal terhubung, coba lagi"); }
  btn.disabled = false; btn.textContent = "Masuk";
  if(!hasil) return;
  if(!hasil.ok){ info(hasil.pesan || "PIN salah"); return; }
  sessionStorage.setItem(namaTiket, hasil.tiket);
  kosongkanSamaran(el("pin"));
  // Kelompok 19: kirim antrean error begitu ada tiket
  kirimAntreError().catch(() => {});
  saatBerhasil(hasil);
};
const enterPin = fn => el("pin").addEventListener("keydown", e => {
  if(e.key === "Enter") fn();
});

// ===== Modal tanya dan info =====
const tanya = (teks, opsi) => {
  opsi = opsi || {};
  if(!el("modalTanya")){
    document.body.insertAdjacentHTML("beforeend", `
    <div id="modalTanya" class="modalTengah no-print"><div class="kotakTanya">
      <div class="ikonTanya" id="tanyaIkon">⚠️</div>
      <h3 id="tanyaJudul">Yakin?</h3><p id="tanyaTeks"></p>
      <div class="tombolTanya"><button id="tanyaBatal">Batal</button><button id="tanyaOke">Oke</button></div>
    </div></div>`);
  }
  return new Promise(resolve => {
    const modal = el("modalTanya");
    el("tanyaIkon").textContent = opsi.ikon || "⚠️";
    el("tanyaJudul").textContent = opsi.judul || "Yakin?";
    el("tanyaTeks").textContent = teks;
    const oke = el("tanyaOke"), batal = el("tanyaBatal");
    oke.textContent = opsi.oke || "Oke";
    batal.textContent = opsi.batal || "Batal";
    oke.classList.toggle("aman", !opsi.bahaya);
    batal.style.display = opsi.satuTombol ? "none" : "block";
    modal.style.display = "flex";
    const selesai = nilai => {
      modal.style.display = "none";
      oke.onclick = batal.onclick = null;
      resolve(nilai);
    };
    oke.onclick = () => selesai(true);
    batal.onclick = () => selesai(false);
  });
};
const info = teks =>
  tanya(teks, { ikon: "ℹ️", judul: "Perhatian", satuTombol: true });

// ===== Popup hasil simpan dan hapus =====
const popupHasil = (ikon, judul, teks, bahaya) =>
  tanya(teks, { ikon, judul, oke: "OK", bahaya, satuTombol: true });
const popupTersimpan = teks =>
  popupHasil("✅", "Data Tersimpan", teks || "Data berhasil disimpan.");
const popupTerhapus = teks =>
  popupHasil("✅", "Berhasil Dihapus", teks || "Data berhasil dihapus.");
const popupGagal = (teks, judul) =>
  popupHasil("❌", judul || "Gagal Menyimpan", teks || "Gagal menyimpan, coba lagi", true);

// ===== Popup sentuh, layar penuh, layar tetap menyala =====
let sudahSentuh = false;
let tanpaFullscreen = false;
const jagaLayar = async () => { try{ await navigator.wakeLock.request("screen"); }catch(e){} };
const masukFullscreen = () => {
  if(tanpaFullscreen) return;
  if(!document.fullscreenElement && document.documentElement.requestFullscreen)
    document.documentElement.requestFullscreen().catch(() => {});
};
// Tetap function: dipanggil dari onclick di HTML
function aktifkanSentuh(){
  sudahSentuh = true;
  el("popupSentuh").style.display = "none";
  masukFullscreen();
  jagaLayar();
  if(window.saatSentuh) window.saatSentuh();
}
document.addEventListener("pointerdown", () => {
  if(sudahSentuh) masukFullscreen();
  if(window.saatPointerDown) window.saatPointerDown();
});
document.addEventListener("visibilitychange", () => {
  if(document.visibilityState === "visible" && sudahSentuh) jagaLayar();
});
const siapkanSentuh = opsi => {
  opsi = opsi || {};
  document.body.insertAdjacentHTML("afterbegin", `
  <div id="popupSentuh" class="no-print" onclick="aktifkanSentuh()"><div class="kotakSentuh">
    <span class="ikonSentuh">👆</span><b>Sentuh Layar</b>
    <p>${opsi.teks || "Sentuh layar untuk layar penuh dan layar tetap menyala"}</p>
  </div></div>`);
  if(opsi.tanpaPopup){
    sudahSentuh = true;
    tanpaFullscreen = true;
    el("popupSentuh").style.display = "none";
    jagaLayar();
  }
};

// ===== QRIS =====
const isQris = p => String(p.metode).toUpperCase().includes("QRIS");
const crc16 = teks => {
  let crc = 0xFFFF;
  for(let i = 0; i < teks.length; i++){
    crc ^= teks.charCodeAt(i) << 8;
    for(let j = 0; j < 8; j++)
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
    crc &= 0xFFFF;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
};
const qrisDinamis = total => {
  const nominal = String(Math.round(Number(total) || 0));
  let kode = QRIS_STATIS.replace("010211", "010212").slice(0, -8);
  const posisi = kode.indexOf("scope") >= 0 ? 0 : kode.indexOf("5802ID");
  kode = kode.slice(0, posisi) + "54" + String(nominal.length).padStart(2, "0") +
    nominal + kode.slice(posisi) + "6304";
  return kode + crc16(kode);
};
// Kelompok 17: format baru diskon tersimpan sebagai objek,
// pesanan lama tetap dibaca dari teks catatan
const diskonDari = p => {
  if(p.diskon && Number(p.diskon.persen) > 0) return {
    persen: Number(p.diskon.persen),
    potongan: Number(p.diskon.potongan) || 0,
    subtotal: Number(p.diskon.subtotal) || 0
  };
  const pr = String(p.catatan || "").match(
    /Diskon\s+(\d+)%:\s*[−-]\s*Rp([\d.]+)\s+dari\s+Rp([\d.]+)/);
  if(!pr) return null;
  return {
    persen: Number(pr[1]),
    potongan: Number(pr[2].replace(/\./g, "")),
    subtotal: Number(pr[3].replace(/\./g, ""))
  };
};

// Poster QRIS dinamis untuk Kasir dan LayarQR: krem hijau, logo QRIS
// besar di atas, logo kakek hitam di tengah QR tingkat Q, bingkai
// melengkung, nomor nota di baris NMID. Halaman yang memanggil harus
// memuat library QRCode dan font Fraunces + Plus Jakarta Sans.
const muatGambar = src => new Promise(resolve => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});
const buatKanvasQris = async p => {
  const [logoQris, logoKakek] = await Promise.all(
    [muatGambar("qris.png"), muatGambar("logo.png")]);
  try{ await document.fonts.load("600 78px Fraunces"); }catch(e){}
  const W = 1080, H = 1580;
  const HIJAU = "#5f7355", GELAP = "#2f3a2a", KREM = "#f7f5ee", ABU = "#6b7763";
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d");
  x.fillStyle = KREM; x.fillRect(0, 0, W, H);
  x.save();
  x.beginPath(); x.roundRect(36, 36, W - 72, H - 72, 104); x.clip();
  x.fillStyle = HIJAU; x.fillRect(0, 0, W, 50);
  const tengah = (teks, font, y, warna) => {
    x.font = font; x.fillStyle = warna; x.textAlign = "center";
    x.fillText(teks, W / 2, y);
  };
  let y = 80;
  if(logoQris){
    const lc = document.createElement("canvas");
    lc.width = logoQris.naturalWidth; lc.height = logoQris.naturalHeight;
    const lx = lc.getContext("2d");
    lx.drawImage(logoQris, 0, 0);
    const piksel = lx.getImageData(0, 0, lc.width, lc.height);
    let minX = lc.width, maxX = 0, minY = lc.height, maxY = 0;
    for(let j = 0; j < lc.height; j++) for(let i = 0; i < lc.width; i++){
      const k = (j * lc.width + i) * 4;
      const abu = (piksel.data[k] + piksel.data[k + 1] + piksel.data[k + 2]) / 3;
      if(piksel.data[k + 3] > 128 && abu < 140){
        piksel.data[k] = piksel.data[k + 1] = piksel.data[k + 2] = 0;
        piksel.data[k + 3] = 255;
        if(i < minX) minX = i; if(i > maxX) maxX = i;
        if(j < minY) minY = j; if(j > maxY) maxY = j;
      }else piksel.data[k + 3] = 0;
    }
    lx.putImageData(piksel, 0, 0);
    const lebarLogo = 620;
    const tinggiLogo = Math.round(lebarLogo * (maxY - minY + 1) / (maxX - minX + 1));
    x.drawImage(lc, minX, minY, maxX - minX + 1, maxY - minY + 1,
      (W - lebarLogo) / 2, y, lebarLogo, tinggiLogo);
    y += tinggiLogo + 26;
  }else{
    tengah("QRIS", "700 120px 'Plus Jakarta Sans', sans-serif", y + 110, "#000");
    y += 150;
  }
  x.fillStyle = HIJAU; x.fillRect(W / 2 - 90, y, 180, 8);
  x.font = "600 78px Fraunces, Georgia, serif"; x.fillStyle = GELAP;
  try{ x.letterSpacing = "9px"; }catch(e){}
  x.textAlign = "center";
  x.fillText("HALAMAN KAKEK", W / 2, y + 108);
  try{ x.letterSpacing = "0px"; }catch(e){}
  tengah("Makanan · NMID: ID1026677767943 · " + p.nota,
    "400 30px 'Plus Jakarta Sans', sans-serif", y + 160, ABU);
  tengah("Rp. " + Number(p.total).toLocaleString("id-ID"),
    "600 104px Fraunces, Georgia, serif", y + 272, GELAP);
  const bx = 190, by = y + 306, bs = 700;
  x.fillStyle = "#ffffff";
  x.beginPath(); x.roundRect(bx, by, bs, bs, 110); x.fill();
  x.strokeStyle = HIJAU; x.lineWidth = 6; x.stroke();
  const wadah = document.createElement("div");
  new QRCode(wadah, { text: qrisDinamis(p.total), width: 600, height: 600,
    correctLevel: QRCode.CorrectLevel.Q });
  const qrCanvas = wadah.querySelector("canvas");
  if(qrCanvas) x.drawImage(qrCanvas, (W - 600) / 2, by + 50, 600, 600);
  if(logoKakek){
    const s = 205, cx = W / 2, cy = by + 350;
    const lc = document.createElement("canvas");
    lc.width = lc.height = 740;
    const lx = lc.getContext("2d");
    lx.drawImage(logoKakek,
      logoKakek.naturalWidth * 0.269, logoKakek.naturalHeight * 0.055,
      logoKakek.naturalWidth * 0.462, logoKakek.naturalHeight * 0.506,
      0, 0, 740, 740);
    const piksel = lx.getImageData(0, 0, 740, 740);
    for(let i = 0; i < piksel.data.length; i += 4){
      const abu = (piksel.data[i] + piksel.data[i + 1] + piksel.data[i + 2]) / 3;
      const nilai = abu < 175 ? 0 : 255;
      piksel.data[i] = piksel.data[i + 1] = piksel.data[i + 2] = nilai;
    }
    lx.putImageData(piksel, 0, 0);
    x.fillStyle = "#ffffff";
    x.beginPath(); x.arc(cx, cy, s / 2 + 15, 0, Math.PI * 2); x.fill();
    x.save();
    x.beginPath(); x.arc(cx, cy, s / 2, 0, Math.PI * 2); x.clip();
    x.drawImage(lc, cx - s / 2, cy - s / 2, s, s);
    x.restore();
    x.strokeStyle = "#000"; x.lineWidth = 7;
    x.beginPath(); x.arc(cx, cy, s / 2, 0, Math.PI * 2); x.stroke();
  }
  const ly = by + bs + 36;
  ["1. Buka aplikasi", "2. Scan QRIS", "3. Bayar"].forEach((t, i) => {
    const px = 90 + i * 330;
    x.fillStyle = "#ffffff";
    x.beginPath(); x.roundRect(px, ly, 280, 64, 32); x.fill();
    x.strokeStyle = "#d8dfc9"; x.lineWidth = 3; x.stroke();
    x.font = "400 29px 'Plus Jakarta Sans', sans-serif";
    x.fillStyle = GELAP; x.textAlign = "center";
    x.fillText(t, px + 140, ly + 42);
  });
  tengah("DANA · OVO · GoPay · ShopeePay · LinkAja · m-Banking",
    "400 30px 'Plus Jakarta Sans', sans-serif", ly + 116, ABU);
  x.fillStyle = HIJAU; x.fillRect(0, H - 120, W, 120);
  tengah("SATU QRIS UNTUK SEMUA",
    "700 40px 'Plus Jakarta Sans', sans-serif", H - 66, "#ffffff");
  x.restore();
  x.strokeStyle = HIJAU; x.lineWidth = 6;
  x.beginPath(); x.roundRect(36, 36, W - 72, H - 72, 104); x.stroke();
  return c;
};
// Kelompok 10: poster QRIS Kasir dan LayarQR, gagal buat poster balik ke QR polos
const isiPosterQris = async (id, p, gayaImg, ukuranCadangan, masihBerlaku) => {
  el(id).innerHTML = "Memuat QRIS...";
  try{
    const c = await buatKanvasQris(p);
    if(masihBerlaku && !masihBerlaku()) return;
    el(id).innerHTML = "";
    const img = document.createElement("img");
    img.src = c.toDataURL("image/jpeg", 0.92);
    img.style.cssText = gayaImg;
    el(id).appendChild(img);
  }catch(e){
    if(masihBerlaku && !masihBerlaku()) return;
    el(id).innerHTML = "";
    new QRCode(el(id), {text:qrisDinamis(p.total),
      width:ukuranCadangan, height:ukuranCadangan,
      correctLevel:QRCode.CorrectLevel.M});
    el(id).removeAttribute("title");
    el(id).querySelectorAll("[title]").forEach(x => x.removeAttribute("title"));
  }
};

// ===== Best Seller =====
const peringkatBestSeller = (menuBestSeller, m) =>
  menuBestSeller.findIndex(b =>
    typeof b === "string" ? b === m.nama
      : b.nama === m.nama && (!b.kategori || b.kategori === m.kategori));
const badgeBestSeller = (menuBestSeller, m, kelas) => {
  const peringkat = peringkatBestSeller(menuBestSeller, m);
  if(peringkat < 0 || peringkat > 2) return "";
  return `<span class="${kelas}">${"⭐".repeat(3 - peringkat)} Best Seller ${peringkat + 1}</span>`;
};

// ===== Menu etalase: dipakai Index dan LayarQR =====
// Nama diberi akhiran Etalase supaya tidak bentrok dengan
// variabel Backend dan Kasir yang namanya mirip.
const dataEtalase = { menu: [], kategori: [], varian: [], bestSeller: [], katAktif: null };
const varianEtalase = m => dataEtalase.varian.filter(v => cocokVarian(v, m));
const hargaRingkasEtalase = m => {
  const hasil = hargaMinMax(varianEtalase(m));
  if(!hasil) return rp(m.harga);
  return hasil.min === hasil.max ? rp(hasil.min)
    : rp(hasil.min) + " - " + rp(hasil.max);
};
const chipsVarianEtalase = m => {
  const subs = varianEtalase(m);
  if(!subs.length) return "";
  const grups = [...new Set(subs.map(v => v.grup))];
  return grups.map(g => `<div class="baris-chip">${subs
    .filter(v => v.grup === g)
    .map(v => `<span class="chip">${amanTeks(v.pilihan)}${Number(v.harga) > 0 ? " · " + rp(v.harga) : ""}</span>`)
    .join("")}</div>`).join("");
};
let tandaEtalase = "";
const muatEtalase = async () => {
  const data = await (await fetch(API)).json();
  const tandaBaru = JSON.stringify(
    ["menu", "kategori", "varian", "bestSeller"].map(kunci => data[kunci] || []));
  if(tandaBaru === tandaEtalase) return false;
  tandaEtalase = tandaBaru;
  ["menu", "kategori", "varian", "bestSeller"].forEach(kunci => {
    dataEtalase[kunci] = data[kunci] || [];
  });
  renderEtalase();
  return true;
};
// Kelompok 12: etalase Index dan LayarQR, segarkan tiap 30 detik,
// berhenti saat tab sembunyi, langsung segar saat kembali terlihat
const mulaiEtalase = () =>
  aturPolling(muatEtalase, { jedaAwal: 30000, jedaMaks: 30000 });
// Tetap function: dipanggil dari onclick di HTML
function pilihKategoriEtalase(nama){
  dataEtalase.katAktif = nama;
  renderEtalase();
}
const renderEtalase = () => {
  if(!dataEtalase.katAktif){
    el("daftar").innerHTML = `<div class="grid">${dataEtalase.kategori.map(k => `
      <div class="kat" onclick="pilihKategoriEtalase('${kutipJs(k.nama)}')">
        <div class="ikon">${amanTeks(k.ikon)}</div>
        <div class="teks"><b>${amanTeks(k.nama)}</b><small>${dataEtalase.menu.filter(m => m.kategori === k.nama).length} menu</small></div>
        <div class="panah">›</div>
      </div>`).join("")}</div>`;
    return;
  }
  const items = dataEtalase.menu.filter(m => m.kategori === dataEtalase.katAktif);
  el("daftar").innerHTML = `
    <button type="button" class="kembali" onclick="pilihKategoriEtalase(null)"><span class="ikon-tombol">←</span>Semua Kategori</button>
    ${items.map(m => {
      const aktif = isAktifMenu(m);
      return `<div class="item ${aktif ? "" : "habis"}">
        <div class="item-atas">
          <div class="ikon">${amanTeks(m.ikon)}</div>
          <div class="info"><b>${amanTeks(m.nama)}</b>${badgeBestSeller(dataEtalase.bestSeller, m, "badge badge-best")}${m.badge && !/best seller/i.test(m.badge) ? `<span class="badge">${amanTeks(m.badge)}</span>` : ""}${aktif ? "" : '<span class="label-habis">HABIS</span>'}
          <div class="sub-info">${amanTeks(m.kategori)} · ${hargaRingkasEtalase(m)}</div>
          ${m.desc ? `<small>${amanTeks(m.desc)}</small>` : ""}</div>
        </div>
        ${chipsVarianEtalase(m)}
      </div>`;
    }).join("") || '<div class="kosong">Belum ada menu di kategori ini</div>'}`;
};

// ===== Logo di semua halaman =====
const pasangLogo = () => {
  const diIndex = document.body.classList.contains("halaman-index") ||
    document.body.classList.contains("halaman-layarqr");
  const lebar = diIndex ? 280 : 200;
  document.querySelectorAll("#login, .wrap").forEach(wadah => {
    if(wadah.querySelector(".logoHK")) return;
    const img = document.createElement("img");
    img.src = "logo.png";
    img.alt = "Logo Halaman Kakek Coffee";
    img.className = "logoHK";
    img.style.cssText = "width:" + lebar + "px;height:auto;display:block;margin:0 auto 10px;clip-path:inset(0 3% 0 3%)";
    const kepala = wadah.querySelector(".kepala");
    if(kepala && diIndex) kepala.insertBefore(img, kepala.firstChild);
    else if(kepala) wadah.insertBefore(img, kepala);
    else wadah.insertBefore(img, wadah.firstChild);
  });
};

// ===== Kredit di semua halaman =====
const pasangKredit = () => {
  document.querySelectorAll("#login, .wrap").forEach(wadah => {
    if(wadah.querySelector(".kreditAthena")) return;
    const kredit = document.createElement("div");
    kredit.className = "kreditAthena no-print";
    kredit.style.cssText = "width:fit-content;text-align:center;margin:36px 0 0 auto";
    kredit.innerHTML = `
      <span style="display:block;font-size:10px;font-weight:700;letter-spacing:3px;color:#8a9682;margin-bottom:2px">SUPPORTED BY</span>
      <img src="athena-tulisan2.jpg" alt="Athena Digital Solutions" style="width:140px!important;height:auto;display:block;margin:0 auto">`;
    wadah.appendChild(kredit);
  });
};

// ===== Tombol Keluar di Backend, Kasir, Laporan =====
const keluarHalaman = () => {
  const admin = tiketAdmin(), kasir = tiketKasir();
  sessionStorage.removeItem("tiketAdmin");
  sessionStorage.removeItem("tiketKasir");
  [admin, kasir].forEach(tiket => {
    if(tiket) kirimServer({ action: "keluar", tiket }).catch(() => {});
  });
  location.replace(admin ? "admin" : "kasir");
};
const pasangTombolKeluar = () => {
  const kelas = document.body.classList;
  if(kelas.contains("halaman-index") || kelas.contains("halaman-admin") ||
     kelas.contains("halaman-layarqr")) return;
  const wadah = document.querySelector(".wrap");
  if(!wadah || wadah.querySelector(".btn-keluar-halaman")) return;
  const tombol = document.createElement("button");
  tombol.type = "button";
  tombol.className = "btn-keluar btn-keluar-halaman no-print";
  tombol.style.marginLeft = "8px";
  tombol.innerHTML = `<span class="ikon-tombol"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg></span>Keluar`;
  tombol.onclick = keluarHalaman;
  const btnAdmin = wadah.querySelector(".btn-admin");
  if(btnAdmin) btnAdmin.after(tombol);
  else wadah.insertBefore(tombol, wadah.firstChild);
};

// ===== Penanda DEV di Kasir dan Admin =====
const pasangPenandaDev = () => {
  if(!location.pathname.includes("halamankakek-dev")){
    pasangLink("icon", "logo.png");
    pasangLink("apple-touch-icon", "logo.png");
    return;
  }
  if(document.querySelector(".penandaDev")) return;
  if(!document.title.startsWith("[DEV]"))
    document.title = "[DEV] " + document.title;
  const ikon = pasangLink("icon", "data:" + "image/svg+xml," + encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'>" +
    "<circle cx='50' cy='50' r='48' fill='#c0392b'/>" +
    "<text x='50' y='62' font-size='34' font-weight='700' " +
    "font-family='sans-serif' fill='#fff' text-anchor='middle'>DEV</text></svg>"));
  pasangLink("apple-touch-icon", ikon.href);
  const penanda = document.createElement("div");
  penanda.className = "penandaDev no-print";
  penanda.textContent = "DEV";
  penanda.style.cssText =
    "position:fixed;left:10px;bottom:10px;z-index:9999;" +
    "background:#c0392b;color:#fff;font-weight:700;font-size:12px;" +
    "letter-spacing:2px;padding:4px 10px;border-radius:999px;" +
    "pointer-events:none";
  document.body.appendChild(penanda);
};
const pasangLogoKredit = () => {
  [pasangLogo, pasangKredit, pasangTombolKeluar, pasangPenandaDev]
    .forEach(pasang => pasang());
};
if(document.readyState === "loading")
  document.addEventListener("DOMContentLoaded", pasangLogoKredit);
else pasangLogoKredit();
