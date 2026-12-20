# HAVOC Mk III oynanış kontrolü

20 Aralık 2026, Unity 6000.7.1f1 ve URP 17.7.0. Bu klasördeki PNG dosyaları çalışan Unity uygulamasından alındı. Blender renderları ve WebGL görüntüleri diğer klasörlerde tutuluyor.

| Test | Gözlem |
| --- | --- |
| macOS, Apple Silicon | Metal uygulaması garaj, kalkış, Skull Pass, patlama, Dust City ve drift görüntülerini kaydetti. |
| Otomatik sürüş | Mac uygulamasının sabit zaman adımlarıyla yapılan testinde üç tur 71,48 simülasyon saniyesinde, Deathmatch 10 elemeyle 75,85 simülasyon saniyesinde bitti. Bunlar performans ölçümü değildir. |
| Android ARM64 | APK imzası doğrulandı. Android 16 API 36 emülatörüne kuruldu. İki moda da menüden dokunarak girildi. Son çalıştırmanın Unity hata günlüğü temizdi. |
| iOS ARM64 | Unity Xcode projesini üretti. Xcode 27.3 generic iOS Release derlemesi imzasız tamamlandı. Simülatör ve iPhone testi yapılmadı. |
| WebGL | 22 simülasyon testi, dokunmatik arayüz, klavye, iki LAN istemcisi ve maç ödülü kaydı kontrolleri geçti. |

Fiziksel cihazda termal test, kare süresi, bellek ve pil tüketimi henüz ölçülmedi. APK test imzalıdır. iOS çıktısı dağıtıma hazır değildir. Derleme ve kontrol komutları için [PLAYTEST.md](../../PLAYTEST.md) dosyasına bakın.

## Mobil performans

[Ham ölçümler](AndroidFrames.csv) Android 16 ARM64 emülatöründen alındı. 1300 × 650 görünümde SwiftShader kullanıldı. Her satır yaklaşık 2,5 saniyelik bir ölçümdür. Ölçek ve detay kademesi bir sonraki aralık için seçilir. İki koşuda aynı kontrol sırası uygulandı. Aracın konumu ve makinenin yükü her karede birebir eşlenmedi.

| Skull Pass | Önce | Sonra |
| --- | --- | --- |
| Son üç aralığın ortalama kare süreleri | 222,2 / 218,1 / 213,9 ms | 68,0 / 68,0 / 61,1 ms |
| Son aralıkta 95. yüzdelik | 400 ms | 100 ms |
| Yarışta tek bellek örneği, PSS | 267.064 KiB | 268.838 KiB |

60 FPS için kare başına bütçe 16,7 ms. Bu emülatör o hedefi karşılamadı. İkinci koşunun son bölümünde görüntü ölçeği %72’ye indi, orta detaylı araç kullanıldı, kamera gölgeleri, son işleme ve MSAA kapandı. Garaja dönüldüğünde ilk ayarlar geri yüklenir. Dust City örnekleri kararlı performans yorumu için kısa. Bu testten fiziksel telefonun hızı veya pil ömrü çıkarılamaz.

## Kapsam ve kalan işler

| Alan | Oyunda denenen değişiklik | Açık kalan kontrol veya üretim işi |
| --- | --- | --- |
| Sürüş | Dört temas noktası, yük dağılımı, fren ve kayma | Farklı dokunmatik cihazlarda hassasiyet ayarı ve sürücü testleri |
| HAVOC | Yeni zırh, mühimmat beslemesi, amortisörler, boya ve çizikler | El yapımı panel dokuları, her parçaya ayrı hasar |
| Skull Pass | Bazalt sütunlar, sıcak çatlaklar, asma köprü | Daha fazla yol varyasyonu ve çevre yıkımı |
| Işık ve efektler | Nitro alevleri, parçacıklar, tünel geçişi, kamera | Gerçek ekranlarda parlaklık ve hareket konforu |
| Çarpışma | Darbe hasarı, kopan plakalar, parçalar ve duvar tepkisi | Sürekli gövde deformasyonu, genişletilmiş hasar bölgeleri |
| Rakipler | Hedef seçimi, füze, mayın, EMP ve darbe ile eleme | Birden fazla zorluk seviyesinde denge testi |
| Dust City | Dört bölge, sokak tabelaları, kırılan variller | Sınırları olan arena, daha geniş açık dünya henüz yok |
| Garaj | Kamera yakınlaştırma, boya, saldırı uyarıları | Web’deki yükseltme ve ekonomi akışının Unity karşılığı |
| Ses | Hıza tepki veren motor, rüzgâr, darbe ve müzik | Gerçek araç kayıtları ve telefon hoparlörlerinde miks |
| Performans | Uyarlamalı çözünürlük ve detay, Android ölçümü | Fiziksel Android ve iOS üzerinde uzun oturum, ısı ve pil ölçümü |

## Analog direksiyon

AndroidSteering.png sürükleme sırasında, AndroidRace.png bırakıldıktan sonra ve AndroidCity.png sola tam dönüşte alındı. Tarayıcıda Playwright iki eşzamanlı dokunuş, kısmi sol, tam sağ, parmak iptali ve fareyle bırakmayı sınar. LAN sunucusunda +0,38 ve −0,56 girdileri ile merkeze dönüş doğrulandı.


## Kamera ve patlama kontrolü

[Mk III sesli kayıt](HavocMkIII.mp4) macOS oynatıcısının 30 kare/sn sabit adımlı otomatik sürüşüdür. İlk 36 saniye Skull Pass, kalan 24 saniye Dust City’dir. Ses Unity’nin stereo çıkışıdır.

Önceki sürümden [HAVOC, 60 saniye](Havoc3.mp4) yenilenen pistte geçişleri, silahları ve nitro kademelerini gösterir. Bu sessiz kayıt, 30 kare/sn sabit simülasyonla otomatik sürüşten alındı.

Önceki sürümden [Skull Pass, 8 saniye](SkullPass.mp4) otomatik direksiyon, roket ve nitro girdileriyle kaydedilen sessiz Unity oynanışıdır. [Kalkış](Grid.png) geri sayımdaki kamera geçişini gösterir. [Patlama](Blast.png) aynı efekti karşılaştırılabilir bir konumda incelemek için inceleme modunda tetiklenir. Tarayıcıdaki karşılıkları için [kalkışa](../playtest/grid.png) ve [yarışa](../playtest/race.png) bakın.
