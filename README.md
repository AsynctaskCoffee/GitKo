# GitKo — Tarayıcı Tabanlı 3B MMORPG Motoru ve Eğitim Projesi

> [!IMPORTANT]
> **YASAL UYARI / DISCLAIMER:**  
> Bu proje **yalnızca eğitim, araştırma ve web tabanlı 3B grafik/oyun motoru mimarisini inceleme** amacıyla hazırlanmıştır. Herhangi bir resmi oyun, yayıncı veya ticari sunucu ile bağlantısı yoktur; resmi oyun verileri veya sunucu altyapısı içermez. Tüm içerik tamamen ücretsiz, ticari olmayan ve tarayıcı içi çevrimdışı öğrenim amaçlıdır.

---

## 🎮 Proje Nedir?

**GitKo**, hiçbir kurulum, eklenti veya harici sunucu gerektirmeden doğrudan modern web tarayıcıları (**WebGL2 / Three.js / ES Modules**) üzerinde çalışan, **%100 çevrimdışı (offline)** oynanabilir bir 3B MMORPG eğitim ve mimari projesidir.

<table>
  <tr>
    <td align="center"><img src="assets/screenshots/portal.png" width="260" alt="GitKo Portal"/><br/><sub>GitKo Portal ve Sunucu Durumu</sub></td>
    <td align="center"><img src="assets/screenshots/moradon.png" width="260" alt="GitKo Moradon 3B"/><br/><sub>Moradon 3B Dünya ve Yaratıklar</sub></td>
    <td align="center"><img src="assets/screenshots/upgrade.png" width="260" alt="GitKo Anvil Upgrade"/><br/><sub>Moradon Magic Anvil & Upgrade</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="assets/screenshots/eslant.png" width="260" alt="GitKo Eslant Boss"/><br/><sub>Eslant ve Bosslar (Talos Sv.140)</sub></td>
    <td align="center" colspan="2"><img src="assets/screenshots/cz_pk.png" width="260" alt="GitKo Colony Zone PK"/><br/><sub>Colony Zone (CZ) Botlarla Canlı PK</sub></td>
  </tr>
</table>

---

## 🧠 Normalde Masaüstü Olan Bir Oyun Tarayıcıda Nasıl Çalışır?

Geleneksel masaüstü MMORPG'ler **C++ / DirectX** üzerinde çalışır ve özel ikili (binary) dosya formatları kullanır. GitKo, bu masaüstü mimarisini tarayıcı standartlarına şu katmanlarla taşır:

1. **İkili (Binary) 3B Model ve İskelet Dönüşümü (`js/character.js`):**
   - Masaüstü istemcilerin kullandığı iskelet hiyerarşisi (`joints`), quaternion/vektör animasyon anahtar kareleri (`SLERP`) ve deri ağırlıklandırma (`skinIndex`, `skinWeight`) verileri `.bin` + `meta.json` formatına dönüştürülür.
   - Tarayıcıda `ArrayBuffer` ve `DataView` ile sıfır kopyalama (zero-copy) prensibiyle okunup doğrudan Three.js `BufferGeometry` ve `SkinnedMesh` nesnelerine bağlanır.
2. **DirectX Doku (DXT1 / DXT3 / DXT5) Çözücü (`js/dxt.js`):**
   - Masaüstü oyunlar GPU sıkıştırması için `.dxt` (S3TC) dokuları kullanır. WebGL'in bunu desteklemediği veya mobil cihazların açamadığı durumlarda `decodeDXT` algoritması dokuları saf JavaScript ile RGBA8 piksellere çözer ve arka planda mipmap zinciri üretir.
3. **Arazi, Su ve Gölgelendiriciler (`js/terrain.js`, `js/water.js`, `js/objects.js`):**
   - Yükseklik haritaları (heightmap) ve çok katmanlı arazi dokuları özel GLSL fragment/vertex shader'ları ile birleştirilir; alfa kesimli (alpha-cutout) bitki örtüsü ve uzaklık sisi (`VIEW_DIST`, `WORLD_DIST`) ile 60 FPS hedeflenir.
4. **Sunucusuz Yerel Öykünme (`js/solo-sb.js`, `sw.js`):**
   - Gerçek bir arka uç (backend) sunucusu yerine `localStorage` üzerinde tablo/RPC öykünücüsü ve `Service Worker` ile çevrimdışı varlık önbelleklemesi yapılır.
5. **500 Akıllı Açık Dünya Botu (`js/bot-ai.js`):**
   - Tarayıcı ana döngüsü içinde 250 Karus + 250 El Morad otonom botun devriye, yaratık avlama, parti kurma, pazar kurma ve PvP tepkileri durum makineleri (state machine) ile simüle edilir.

---

## ☁️ Ek Bilgi: Önceki Sürümde Neden Supabase Kullanılmıştı?

Projenin ilk aşamasında hızlı prototipleme amacıyla **Supabase** tercih edilmişti; çünkü:
- Özel bir Node.js/C++ oyun sunucusu yazmadan **PostgreSQL veritabanı**, **Auth (kimlik doğrulama)**, **Storage (harita/model varlıkları)** ve **Realtime (WebSocket Presence & Broadcast)** özelliklerini tek yerden sunuyordu.
- Ancak harici bir Supabase projesine bağımlılık; ücretsiz kota sınırları, API anahtarı gereksinimi ve sunucu kapanınca oyunun tamamen erişilemez hale gelmesi gibi kısıtlar doğuruyordu.
- **GitKo** ile bu bağımlılık tamamen kaldırılarak aynı arayüz (`js/solo-sb.js`) tarayıcı içi `localStorage` + `Service Worker` öykünücüsüne taşındı; böylece proje sıfır maliyetle, kurulumsuz ve %100 çevrimdışı incelenebilir hale geldi.

---

## 🌐 Bu Projeyi Gerçek Bir Online Sunucu Olarak Yayınlamak İçin Neler Gerekir?

Şu anki yapı tek oyunculu ve tarayıcı içi (`localStorage`) çalışmaktadır. Projeyi gerçek çok oyunculu (**Online MMORPG**) bir sunucuya dönüştürmek için şu teknik bileşenler gereklidir:

1. **Otoriter Oyun Sunucusu (Authoritative Game Server):**
   - **Teknoloji:** Düşük gecikmeli **WebSocket** (`uWebSockets.js`, `ws`, Go `gorilla/websocket` veya Rust `tokio-tungstenite`) ya da WebRTC DataChannel.
   - **Sorumluluk:** Oyuncu hareket doğrulaması (speed-hack önleme), sunucu taraflı hasar/HP/MP hesaplaması, drop/ganimet üretimi ve AI mob/bot döngüsünün merkezi olarak çalıştırılması.
2. **Veritabanı ve Kalıcılık Katmanı (Persistence):**
   - **PostgreSQL / Supabase:** Hesaplar, karakterler, envanter, banka, klan ve görev durumları için ilişkisel veritabanı.
   - **Redis:** Aktif oturumlar, anlık bölge/kanal (zone/channel) durumu, pazar listeleri ve pub/sub mesajlaşması.
3. **Alan Bazlı Yayın (Spatial / AOI Interest Management):**
   - Her oyuncuya tüm haritadaki 500+ varlığı göndermek yerine yalnızca görüş menzilindeki (ör. 80–120m yarıçapındaki) oyuncuların ve mobların konum/animasyon paketlerinin (`pos`, `attack`, `chat`) iletilmesi.
4. **Statik Varlık Dağıtımı (CDN) ve Güvenlik:**
   - `.bin`, `.png`, harita ve ses dosyalarının **Cloudflare / S3 / GitHub Pages** gibi bir CDN üzerinden sıkıştırılmış (`gzip`/`brotli`) sunulması.
   - Tüm trafik için **HTTPS / WSS (TLS)**, JWT tabanlı kimlik doğrulama ve sunucu taraflı RPC/paket hız sınırlaması (rate limiting).

---

## 🗂️ Proje Yapısı

```text
GitKO/
├── index.html          # GitKo portal ana sayfası, sunucu durumu ve karakter girişi
├── oyun.html           # 3B WebGL oyun istemcisi ve HUD arayüzü
├── magaza.html         # Power-Up Store (PUS) sayfası
├── sw.js               # Çevrimdışı önbellekleme (Service Worker)
├── ko-manifest.json    # Varlık hash'leri ve sürüm manifesti
├── js/
│   ├── main.js         # Ana oyun döngüsü, kamera, sahne ve ağ senkronizasyonu
│   ├── solo-sb.js      # Çevrimdışı veritabanı, RPC (PUS/Loot/Combat) ve Presence öykünücüsü
│   ├── bot-ai.js       # 500 akıllı açık dünya bot motoru
│   ├── character.js    # İskelet, animasyon, DXT doku ve 3B model yükleyici
│   ├── donanim.js      # Silah, zırh, kask, kalkan ve kanat giydirme sistemi
│   ├── combat.js       # Savaş mekanikleri ve yaratık yapay zekâsı
│   ├── loot.js         # Düşen 3B ganimet sandıkları ve eşya toplama
│   └── pus.js          # Ücretsiz Power-Up Store arayüzü
├── gitko-plugin/       # Harici (External) Chrome Eklentisi & Tampermonkey Koxp v2
└── assets/             # Dönüştürülmüş 3B modeller (.bin), PNG dokular, haritalar ve sesler
```

---

## ⚡ Harici (External) Eklenti: GitKo Koxp v2

[gitko-plugin/](gitko-plugin/) klasörü, hem oyun içinde dahili hem de **harici (external)** olarak tüm benzer WebGL KO istemcilerine bağlanabilen tam kapsamlı bir otomasyon eklentisi içerir:
- **Kurulum:** `chrome://extensions` üzerinden **Paketlenmemiş Öğe Yükle** ile `gitko-plugin/` klasörünü seçebilir veya [gitko-koxp.user.js](gitko-plugin/gitko-koxp.user.js) dosyasını Tampermonkey'e ekleyebilirsiniz.
- **Özellikler:** Tüm joblar (Warrior, Rogue, Mage, Priest) için seri skill, Oto Target, Oto Kutu (`pet_topla`), Oto HP/MP %, Oto Town % ve `localStorage` tabanlı kalıcı bellek.

---

## 🚀 Yerelde Çalıştırma

Proje saf statik HTML/JS/Asset yapısındadır; derleme (build) adımı gerektirmez:

```bash
npx serve .
# veya
python -m http.server 8080
```

Tarayıcıdan `http://localhost:8080` adresini açarak karakter oluşturup doğrudan Moradon dünyasına girebilirsiniz.
