# GitKo — Tarayıcı Tabanlı 3B MMORPG Motoru ve Eğitim Projesi

**GitKo**, modern web teknolojileri (**Three.js**, **WebGL2**, **ES Modules**, **Service Worker** ve **LocalStorage**) kullanılarak sıfırdan tarayıcı üzerinde çalışacak şekilde tasarlanmış, tamamen **çevrimdışı (offline) oynanabilir** bir 3B MMORPG eğitim ve mimari projesidir.

---

## 🎯 Eğitim Amaçları ve Neler Öğrenebilirsiniz?

Bu proje, büyük ölçekli bir 3B oyunun tarayıcıda nasıl çalıştığını uçtan uca incelemek isteyen geliştiriciler için açık kaynaklı bir laboratuvar niteliğindedir:

1. **İkili (Binary) 3B Varlık İşleme (`js/character.js`, `js/dxt.js`):**
   - İskelet hiyerarşisi (`joints`), quaternion/vektör anahtar kare interpolasyonu (`SLERP`), GPU/CPU deri ağırlıklandırma (`skinIndex`, `skinWeight`) ve parça birleştirme (`CN3Chr` / `CN3CPart` / `CN3CSkins` mimarisi).
   - Tarayıcıda S3TC/DXT desteklemeyen cihazlar için saf JavaScript ile **DXT1 / DXT3 / DXT5** doku sıkıştırma çözücüsü (`decodeDXT`) ve arka planda mipmap zinciri üretimi.
2. **Arazi ve Dünya Oluşturma (`js/terrain.js`, `js/water.js`, `js/objects.js`):**
   - Yükseklik haritaları (heightmap), çok katmanlı arazi kaplama (splat shading), dinamik su yansımaları, alfa kesimli (alpha-cutout) bitki örtüsü sıralaması ve görüş mesafesi (LOD/fog) optimizasyonu.
3. **Çevrimdışı Sunucu ve Gerçek Zamanlı Durum Öykünücüsü (`js/solo-sb.js`):**
   - Harici bir veritabanı veya arka uç sunucusu olmadan `localStorage` üzerinde tablo, RPC (`pus_liste`, `pus_al`, `mob_attack`, `loot_take_num` vb.) ve kanal yayın/abonelik (`Presence` / `Broadcast`) mekanizmalarının nasıl modellendiği.
4. **Otonom Açık Dünya Yapay Zekâsı (`js/bot-ai.js`):**
   - 500 adet otonom botun (250 Karus + 250 El Morad) devriye, yaratık avlama, parti kurma, PvP/PK tepkileri, pazar kurma ve bölgeler arası seyahat davranışlarının durum makineleriyle (state machine) yönetimi.
5. **Savaş, Ganimet ve Mağaza Sistemleri (`js/combat.js`, `js/loot.js`, `js/donanim.js`, `js/pus.js`):**
   - Hedef seçimi, saldırı menzili/zamanlaması, düşen ganimet sandıkları, donanım (silah/zırh/kanat) bağlama ve ücretsiz Power-Up Store (PUS) entegrasyonu.

---

## 🗂️ Proje Mimarisi

```text
GitKO/
├── index.html          # GitKo portal ana sayfası, sunucu durumu ve karakter girişi
├── oyun.html           # 3B WebGL oyun istemcisi ve HUD katmanı
├── magaza.html         # Power-Up Store (PUS) arayüzü
├── sw.js               # Çevrimdışı önbellekleme (Service Worker)
├── ko-manifest.json    # Varlık bütünlüğü ve sürüm manifesti
├── js/
│   ├── main.js         # Oyun döngüsü, kamera, sahne ve ağ/bot senkronizasyonu
│   ├── solo-sb.js      # Çevrimdışı veritabanı, RPC ve Presence/Broadcast öykünücüsü
│   ├── bot-ai.js       # 500 akıllı açık dünya bot motoru
│   ├── character.js    # İskelet, animasyon, DXT doku ve model yükleyici
│   ├── donanim.js      # Silah, zırh, kask, kalkan ve kanat giydirme sistemi
│   ├── combat.js       # Savaş mekanikleri ve yaratık yapay zekâsı
│   ├── loot.js         # Düşen ganimet sandıkları ve eşya toplama
│   └── pus.js          # Ücretsiz Power-Up Store arayüzü
└── assets/             # Dönüştürülmüş 3B modeller, dokular, haritalar ve sesler
```

---

## 🚀 Yerelde Çalıştırma

Proje statik HTML/JS/Asset yapısındadır; herhangi bir derleme (build) adımı gerektirmez:

```bash
# Proje klasöründe basit bir HTTP sunucusu başlatın
npx serve .
# veya Python ile
python -m http.server 8080
```

Ardından tarayıcıdan `http://localhost:8080` adresini açarak karakter oluşturup doğrudan Moradon dünyasına girebilirsiniz.

---

## 📝 Lisans ve Notlar

Bu depo yalnızca **eğitim, araştırma ve web grafik/oyun mimarisi öğrenimi** amacıyla hazırlanmıştır. Tüm oyun içi veriler tarayıcının yerel önbelleğinde (`localStorage`) saklanır ve tamamen ücretsiz/çevrimdışı deneyim sunar.
