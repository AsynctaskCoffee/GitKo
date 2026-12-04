# GitKo External Koxp v2 (Harici Eklenti)

Bu klasör hem **GitKo** içinde dahili olarak hem de **harici (external)** olarak çalışan tüm benzer WebGL KO istemcilerine bağlanabilen tam kapsamlı Koxp eklentisini içerir.

## 🔌 Harici (External) Kullanım Yöntemleri

### 1. Chrome / Edge Tarayıcı Eklentisi Olarak
1. `chrome://extensions` (veya `edge://extensions`) adresini açın.
2. Sağ üstten **Geliştirici Modu (Developer Mode)** seçeneğini aktif edin.
3. **Paketlenmemiş Öğe Yükle (Load Unpacked)** diyerek `gitko-plugin/` klasörünü seçin.

### 2. Tampermonkey / Violentmonkey Userscript Olarak
- [gitko-koxp.user.js](gitko-koxp.user.js) dosyasını Tampermonkey'e ekleyin; `#sahne` / `#kohud` / `window.__ko` algılandığı anda otomatik bağlanır.

## ⚡ Özellikler
- **Attack:** Tüm joblar (Warrior, Rogue, Mage, Priest), hız/menzil ayarı, Oto Target, Seri Skill, Oto Buff/Wolf.
- **Loot & Pot:** Oto Kutu (`pet_topla`), Oto HP/MP %, kritik canda Oto Town %.
- **Kalıcı Bellek (`localStorage`):** Tüm ayarlar ve toplanan kutu sayacı `gitko_koxp_mem_v2` altında saklanır.
