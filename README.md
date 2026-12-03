# GitKo

Tarayıcıda tamamen **çevrimdışı (offline)** çalışabilen, **GitHub Pages** üzerinde statik olarak yayınlanabilen 3D Knight Online Web istemcisi.

## Özellikler
- **Harici Sunucu / Supabase Gerektirmez:** Tüm hesaplar, karakterler, envanter, depo, PM geçmişi ve sıralamalar tarayıcı içinde (`localStorage` + `IndexedDB`) kalıcı olarak saklanır. İlk ziyaret sonrasında Service Worker (`sw.js`) ile tamamen internetsiz oynanabilir.
- **Tüm 21 OpenKO Haritası (`zones/`):** Moradon, Luferson (`karus2004`), El Morad (`elmo2004`), Eslant (`eslantzone`), Ronark Land (`freezone_b`), Ardream (`freezone`), Delos (`war_a`), Battle/Clan/Dungeon haritaları dahil. Oyun içi sohbetten `/tp list` ve `/tp <harita>` ile tüm haritalara ışınlanabilirsiniz.
- **100 Akıllı AI Bot (50 Karus + 50 El Morad):**
  - Moradon'da tezgâh açıp gerçek eşya satan 14 pazar botu, Magic Anvil'de item basan botlar ve Arena düellocuları.
  - Ronark Land & Ardream'de devriye gezen, Stealth/Kite/Pot/Heal kullanan PK ekipleri.
  - Eslant, Luferson ve El Morad slotlarında mob kesen EXP partileri.
  - Sohbete, buff/heal isteklerine, PM'lere, parti davetlerine ve PvP saldırılarına akıllı tepki veren NPC yapay zekâsı.

## Hızlı Başlangıç
- **Varsayılan Solo Giriş:** `ID: solo` · `Şifre: solo123` (veya kendi hesabınızı oluşturabilirsiniz; giriş bilgileri tarayıcıda kaydedilir).
- **Canlı Adres (GitHub Pages):** `https://asynctaskcoffee.github.io/GitKo/`
