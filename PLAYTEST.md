# NitroClash · İlk sürüş

Mevcut Next.js tanıtım sitesi bağımsız çalışır. Oynanabilir sürüm `preview/` içinde WebGL 2 ile çalışıyor. Unity sürümünde üç tek oyunculu mod, yedi bot ve dokunmatik kontroller bulunur. Tarayıcı görüntüleri Unity çıktısı değildir.

## V6 · Sürüş ve kamera

Skull Pass yaklaşık 1,174 km uzunluğunda. Dört tur toplam 4,70 km sürüyor. Yarış çizgisini önce Pure Race'te deneyin.

- İlk rampaya 282. metrede soldan, yüksek rampaya 748. metrede sağdan girin. Her ikisinin yanında düz geçiş var. Havadayken aracı hafifçe düzeltin. Kontrollü iniş 18 nitro ve kısa süreli hızlanma kazandırır.
- Virajda arka taraf kayarken joystick'i ters yöne kırın. Kontra direksiyon yanal hızı azaltır. Hafif duvar temasının hız kaybını sert çarpmayla karşılaştırın.
- Son turda 478. metrede solda ve 944. metrede sağda kırılabilir bariyerler çıkar. İlk çarpan araç hızının %10’unu kaybeder ve yolu açar.
- Web'de **Shop → Career** altında her modun rekorunu ve dört madalyasını görün. Yarışlarda ilk üç, galibiyet, iki temiz iniş ve üç kusursuz drift hedefleri var. Deathmatch’te sürüş hedeflerinin yerini beş ve on eleme alır. Her madalya ilk kazanıldığında 100 jeton ve 50 XP verir. Unity, Combat ve Pure için kişisel yarış sürelerini ayrı tutar.
- Web'de **Pause → Graphics → Ultra** hız arttıkça kenarlara bulanıklık ekler. Otomatik profilde bu ek çizim yapılmaz. Sistem hareket azaltma tercihi açıksa kamera yatışı ve hız efektleri kapanır. Tek oyuncuda fizik 60 Hz çalışır. Yüksek yenileme hızlarında ara kareler çizilir.
- Web testinde telefonu yarış sırasında ve garajda çevirin. Joystick ve sağ düğmeler görünür kalmalı. 390 × 844'ten 844 × 390'a geçişi, mağazayı ve kariyer ekranını `npm run verify:public` ile kontrol edin.

## İlk yarış

- **Pure Race** ile Skull Pass'te silahsız dört tur atın. Önce drift çıkışlarını ve nitro zamanlamasını deneyin.
- **Combat Race** başlangıcında silahlar sekiz saniye kapalıdır. Web sürümünde HAVOC 1000 canla başlar. Altı saniye boyunca hasar almadığınızda canınız %55 seviyesine kadar saniyede 24 puan yenilenir. Yeniden doğduğunuzda dört saniye korunursunuz.
- **Deathmatch** için Dust City'ye geçin. İlk iki saniyenin ardından silahlar açılır. Binalar görüş hattını keser.
- Web sürümünde duraklatma menüsünden direksiyon hassasiyetini ve kontrol tarafını seçin. İki parmakla dönerken ateş düğmesini yatay sürükleyin. Parmağı bırakınca namlu ileri döner.
- `cd preview && node balance.mjs` aynı çizgide giden sürücüyü dört ateş ve nitro ayarıyla sınar. Sürücü özel güç kullanmaz. Ardından üç modda sekiz botun eleme sayılarını ölçer. Bu koşular cihaz performansını veya insan oyuncuların deneyimini ölçmez.

## HAVOC · Skull Pass sürüş testi

- Tüneli geçince sol şeritteki turkuaz okları takip edin. Rampa 282. metrede başlar ve 294. metrede biter. Rampayı 80 km/sa üzerindeki hızla terk edin. Yere düz inerken araca çarpmadan 18 nitro kazanın. Sağ şerit düz devam eder.
- Virajda joystick ile yön verirken drift düğmesini basılı tutun. Kayma başladıktan sonra 0,78–1,12 saniye arasında **Release!** uyarısını gördüğünüzde bırakın. Zamanında bırakmak 9 nitro ve 0,31 saniye ek hızlanma sağlar.
- Web sürümünde duraklatma menüsünden joystick tarafı ve grafik profili değiştirilebilir. Auto mobilde çözünürlüğü kare süresine göre ayarlar. Performance dinamik gölgeleri ve bazı parçacıkları kapatır. Ultra daha yüksek çözünürlüğe izin verir. Ayarlar bu tarayıcıda kalır.
- Web'de tek oyunculu maçın sonunda **Watch replay** ile son dört saniyeyi izleyin. Tekrarı Esc ile veya ekrandaki düğmeyle kapatın. Aynı maç için ödül yalnızca bir defa verilir.
- Web'de Dust City varillerini roketle patlatın. Rakibi bariyere iterek son darbeyi vurmayı deneyin. Eleme başına 24 nitro kazanılır. Nitro kapasitesi 100 ile sınırlıdır.

Araç geometrisini `art-source/blender/havoc.py` üretir. Pistteki rampa ve çevre değişikliklerini Unity'ye aktarmak için `preview` dizininde `npm run stages` çalıştırın. Rampa ölçüleri değişirse `sim.js` ve `NitroRacing.cs` değerlerini eşleştirin.

## HAVOC Mk III · Önceki sürüm

[Sesli oynanış kaydı](design/unity/HavocMkIII.mp4) Skull Pass ve Dust City’yi aynı videoda gösterir. [Test raporunda](design/unity/README.md) Android ölçümleri ve iki sürüm arasındaki farklar yer alır.

- Unity garajında gövde rengini seçin. Inspect düğmesi kamerayı yaklaştırır. Aracı sürükleyerek farklı açılardan inceleyin. Renk sonraki oturum için kaydedilir.
- Dört tekerleğin temas noktaları ayrı hesaplanır. İki tekerlek asfalttayken diğer ikisini kuma geçirin. Tutuş kademeli değişir. Virajlarda bordür üzerinden geçişi ve rampada havadayken azalan dönüşü deneyin.
- Rakiplerin ateş hattından kaçın. Füze kilidi uyarısı geldiğinde yön değiştirin. Mayın döşeyen rakibin arkasına yaklaşırken çizgi değiştirin. Yüksek kapanma hızında darbeler hasar verir. Son darbeyle yapılan elemelerde Takedown yazısı görünür.
- Dust City’de soğutma tanklarını, antenleri, güneş panellerini ve yük konteynerlerini kullanarak yön bulun. Yol kenarlarındaki variller çarpınca parçalanır ve yeni maçta geri gelir.

## Canlı web sürümü

- [Ana sayfa](https://nitroclash.net/) kökteki Next.js projesinden yayınlanır. Vercel proje adı `nitro-clash`. Önceki koleksiyon sayfası `/club` altında.
- [Oyun](https://play.nitroclash.net/) ayrı bir statik Vercel projesidir. Proje adı `nitroclash-play`. `preview/` içinde `npm ci`, `npm test` ve `npm run build:public` çalıştırın. Yalnızca `dist-public/` içindeki statik çıktıyı yayınlayın. Bu derleme doku dosyalarını WebP'ye dönüştürür, kaynak PNG'leri korur ve LAN düğmesini gizler.
- `?mode=deathmatch`, `?mode=pure` ve `?mode=race` ilgili modu seçer. `?garage=1` garajı açar. İlerleme tarayıcıda ve kullanılan alan adında kalır. Genel sürümde rakipler bottur.
- Yerel ağ testi için aşağıdaki standart derlemeyi kullanın. `npm run verify` yerel sunucunun LAN desteğini gerektirir.

## Önizlemeyi başlatma

Node 24 ile repo kökünden çalıştırın.

```sh
cd preview
npm ci
npm run build
npm start
```

[Tarayıcıda aç](http://127.0.0.1:4187). Aynı güvenilir yerel ağdaki başka cihazlarla oynamak için son komut yerine `HOST=0.0.0.0 npm start` çalıştırın. Telefonda Mac'in yerel IP adresini ve 4187 portunu kullanın. Vite geliştirme sunucusu yalnızca tek oyuncu içindir.

- **Play** ile tek başına oynanır. **LAN** aynı modu seçmiş en fazla dört tarayıcıyı tek odada birleştirir. İlk katılan yarışı başlatır. Sekiz araçlık kadroyu botlar tamamlar. Yarış sürerken yeni oyuncu katılamaz. Eşli oyunda duraklatma sadece yerel kontrolleri bırakır.
- Otomatik gaz açık. A/D veya yön tuşları direksiyon, aşağı ok ya da S fren, Shift drift, boşluk nitro, F ateş, J/L nişan, Q toplanan güç, Esc duraklatma.
- **Skull Pass** dört turdan oluşur. Direksiyon gövdeyi pistin doğrultusuna göre döndürür. Kayma sırasında tekerleklerin tutunması gecikir. Virajın dışına savrulmayı direksiyonla dengeleyin. Pure Race boyunca sadece nitro toplanır. Combat Race pistinde ayrıca özel güç kutuları bulunur.
- **Dust City** sınırları belli serbest sürüş arenasıdır. İlk 10 eleme veya 150 saniye sonunda en yüksek skor kazanır. Freni basılı tutarak geri gidin. Binalar ateşi engeller.
- Garajda aracı sürükleyin. Body Kits altında Havoc, Bastion ve Surge aynı şasinin farklı güç, zırh ve hız ayarlarıdır. Yükseltme tek oyuncuda motor ve silahı birlikte geliştirir. Boyalar, puan ve jetonlar tarayıcıda ilgili adresin yerel depolamasına yazılır. Gerçek ödeme ve sunucuda hesap yoktur.

## HAVOC sürüşü ve silahlar

Sol joystick yatay hareketi okur. İlk %9 merkezde kalır. Drift tuşuna basarken viraja girin. Kayma sürdükçe çarpan x6 seviyesine kadar artar ve nitro daha hızlı dolar. Yön değiştirmek için 0,65 saniyeniz var. Darbe zinciri keser. Dust City'de asfalt dışına çıkınca hız, yol tutuşu ve lastik sesi değişir.

Skull Pass’te öndeki hareketli aracı 5–26 metre geriden aynı çizgide takip edin. İki araç da 65 km/sa üzerinde giderken **SLIPSTREAM** göstergesi yanar. Nitro kullanmıyorken depoya saniyede 7 ek birim gelir. Virajda 0,42 saniyeden uzun süre kontrollü kayın, ardından fren yapmadan drift tuşunu bırakın. **DRIFT BOOST** kısa süreli hız kazandırır. Nitro düğmesini basılı tutarsanız 0,55 ve 1,25 saniyede ikinci ve üçüncü kademeye geçersiniz. Hızın yanındaki sayı vitestir.

Web'de makineli tüfek ileri ateş eder. Mermiler 42 metreye kadar gider. Kesintisiz 36 atışın ardından silah 1,5 saniye soğur. Kısa serilerle nişan alın. Yarışta her isabet 1,4 nitro kazandırır. Kırmızı ok son hasarın geldiği yönü gösterir.

Kutudan tek seferde bir güç alabilirsiniz. Ateş düğmesinin üstündeki güç adına dokunun veya Q tuşuna basın.

| Web gücü | Kullanım |
| --- | --- |
| Rocket | İki adet düz uçan roket |
| Mine | Arkaya bırakılan mayın |
| EMP | 24 metre içinde görüş hattındaki silahları 2,2 saniye susturur |
| Hunter | 0,65 saniye kilitlenme gerektiren güdümlü füze |
| Shield | 5 saniye koruma |
| Repair | En fazla 300 can yeniler |
| Overdrive | 4 saniye boyunca nitro tüketimini durdurur |
| Assist | 6 saniye nişan yardımı |
| Smoke | 4 saniye boyunca kilitlenmeyi engeller |
| Shockwave | Yakındaki araçları savurur |

Süspansiyon ve gövde hareketi yay ve sönümleme ile modellenir. Hasar arttıkça gövde ezilir, cam çatlar ve iki arka zırh parçası kademeli olarak ayrılır. Tamir gövdeyi can seviyesine göre yeniler. Yeniden doğuş hasarı tamamen temizler. Unity duraklatma ekranında titreşim kapatılabilir. Tarayıcı titreşimi cihaz ve tarayıcı desteğine bağlıdır, hareket azaltma tercihi açıksa devre dışı kalır.

## Doğrulama

`preview` dizininde `npm test` simülasyonu denetler. Çalışan yerel sunucuda `npm run verify` iki Chromium oturumuyla LAN yarışını, mobil ölçüleri ve menüleri sınar. `npm run finish` boş bir Deathmatch odasında tam maç oynatır ve ödülün sayfa yenilemesinden sonra kaldığını kontrol eder. Statik paket için ayrıca `npm run build:public` ve `npm run verify:public` çalıştırın. Tarayıcı testleri `design/playtest/` altına ekran görüntüleri yazar. Playwright Chromium kurulumu veya `CHROME_PATH` ile belirtilmiş bir Chromium çalıştırılabilir dosyası gerekir.

## Üç boyutlu varlıklar

- Blender 5.3 kaynak modeli `art-source/blender/Havoc.blend`. Tekerlek merkezleri arası mesafe 2,86 metre. +X ileri, +Z yukarı. Chassis, Turret, FrontLeft, FrontRight, RearLeft ve RearRight ayrı mesh'lerdir.
- GLB dosyaları `preview/public/`, FBX dosyaları `game/NitroClash/Assets/Art/Havoc/` altında. Havoc, Havoc1 ve Havoc2 sırasıyla 149.028, 67.055 ve 14.898 üçgen içerir. Tarayıcı masaüstünde garaj için yüksek, dokunmatik cihazda garaj ve oyuncunun yarışı için orta, rakipler için düşük detay kullanır.
- `blender -b --factory-startup --python-exit-code 1 -P art-source/blender/verify.py` FBX dosyalarını geri okuyarak denetler. Aynı komutta `havoc.py` çalıştırmak kaynak modeli, stüdyo render'larını ve dışa aktarımları yeniden üretir. Elle yapılan değişiklikleri önce ayrı bir dosyaya kaydedin.
- Garaj zemini ve arka planı sabit görsel, araç gerçek zamanlı 3D. Pist ve arena gerçek zamanlı geometri, uzak gökyüzü panoramadır.

## HAVOC ve Unity

Unity Hub üzerinden `game/NitroClash` klasörünü Unity 6000.7.1f1 ile açın. URP 17.7.0 kullanılır. Başlangıç sahnesi `Assets/Driving/SkullPass.unity`. Play ile garaj açılır. Modu seçmeden aracı sürükleyerek döndürebilirsiniz. A/D veya yön tuşları direksiyon, S veya aşağı ok fren, Shift drift, boşluk nitro, F ateş ve Esc duraklatma için kullanılır. Telefonda yatay oynanır. Soldaki joystick’i yatay sürükleyin. Merkezdeki %9 boşluk küçük titreşimleri filtreler. Kenara yaklaştıkça dönüş artar. Bırakınca direksiyon girdisi sıfırlanır. Başka bir parmakla aynı anda drift, nitro veya ateş kullanılabilir.

Skull Pass dört turluk yarış, Dust City ise rampalı ve sokaklı bir arenadır. Deathmatch 10 elemede veya 150 saniyede biter. Mavi kutular nitro ve yeşil kutular tamir verir. Unity sürümünde Pure Race silahsızdır. Diğer iki modda makineli tüfekle nişan alın. Kutulardan roket, mayın veya EMP toplayıp Q ya da güç düğmesiyle kullanın. LAN, kayıtlı yükseltmeler, gövde kitleri, çarpışma deformasyonu ve devrilen variller yalnızca tarayıcı sürümündedir.

`preview` içinde `npm run track` merkez çizgisini, `npm run stages` ise WebGL haritalarını, tabela ve şerit dokularını Unity için dışa aktarır. İkinci komut Playwright Chromium gerektirir. Her iki motor rota ve ortam geometrisini paylaşır. Oyun simülasyonları ayrıdır. Unity her bölgeyi ilk girişte malzemeye ve konuma göre gruplar. Blender kaynaklarındaki cam, kokpit, jant, difüzör ve kule hareket noktaları üç detay seviyesinde dışa aktarılır.

### Derlemeler

Depo kökünden, Unity projesi editörde kapalıyken çalıştırın. Hedef platformun modülü gerekir.

```sh
UNITY=/Applications/Unity/Hub/Editor/6000.7.1f1/Unity.app/Contents/MacOS/Unity
"$UNITY" -batchmode -quit -projectPath "$PWD/game/NitroClash" -buildTarget StandaloneOSX -executeMethod NitroBuild.Mac
"$UNITY" -batchmode -quit -projectPath "$PWD/game/NitroClash" -buildTarget Android -executeMethod NitroBuild.Android
"$UNITY" -batchmode -quit -projectPath "$PWD/game/NitroClash" -buildTarget iOS -executeMethod NitroBuild.IOS
```

Çıktılar yerel `game/NitroClash/Builds/` klasöründe tutulur ve Git'e dahil edilmez. Mac uygulaması `NitroClash.app`, ARM64 Android test paketi `NitroClash.apk`, Xcode projesi `iOS/Unity-iPhone.xcodeproj` altındadır. Android paketi test anahtarıyla imzalanır. iOS cihazında çalıştırmak için Apple imzalaması gerekir. Bu makinedeki imzasız iOS derlemesi `iOS-unsigned/NitroClash.app` altındadır.

### Kontrol

```sh
PLAYER=game/NitroClash/Builds/NitroClash.app/Contents/MacOS/NitroClash
"$PLAYER" -batchmode -nitroSmoke -logFile /tmp/nitro-smoke.log
"$PLAYER" -screen-fullscreen 0 -screen-width 1280 -screen-height 640 -nitroReview -logFile /tmp/nitro-review.log
```

İlk kontrol roket, mayın, EMP ve gövde onarımını sınar, iki modda simülasyonu bitişe taşır ve `NITRO FINISHED` satırlarını yazar. İkinci kontrol garaj, kalkış, yarış, patlama, şehir ve drift için altı kare kaydeder ve konumlarını `NITRO CHECK` satırlarında gösterir. Son incelemenin görüntüleri `design/unity` ve `design/playtest` altındadır.

## Yarış açılışı ve görsel efektler

Mevcut üç saniyelik geri sayımda kamera HAVOC’un yanından takip konumuna geçer. Web sürümünde sistemin hareket azaltma ayarı açıksa takip konumu sabit kalır. Geri sayım maçın simülasyon saatini kullanır.

Skull Pass işaretleri ve Dust City elektrik hatları ile su kuleleri `preview/scenery.js` içinde tanımlıdır. Geometriyi değiştirdikten sonra `preview` içinde `npm run stages` ile iki Unity sahnesinin verilerini güncelleyin. Araç boyası, görüş açısına göre panorama dokusundan yansıma örnekler. Yakındaki araçların ve binaların birebir yansıması hesaplanmaz. Unity'de aynı anda altı patlama tek dinamik mesh üzerinde çizilir. Patlama ışığı ve nitro parlaması için yerel aydınlatma hesaplanır.

[Skull Pass klibi](design/unity/SkullPass.mp4) Unity macOS oynatıcısının otomatik sürüş kaydıdır. Sessizdir. Sabit simülasyon adımı kullanır, cihazın gerçek kare hızını göstermez. Tekrar üretmek için yukarıdaki oynatıcıyı `-nitroReview` yerine `-nitroFilm` ile açın. Uygulamanın kalıcı veri klasöründeki `Film` altında 0000–0239 numaralı JPEG kareleri yenilenir. Bunları 30 kare/sn ile birleştirin.

## Üretim öncesinde

Fiziksel telefonlarda kare süresi, termal davranış ve bellek ölçülmedi. 60 FPS bir hedeftir. Unity garajındaki arka plan ve uzak gökyüzü sabit görsellerdir. Tüm rakipler aynı araç ailesini kullanır. Açık dünya akışı, internet üzerinden eşleşme, hesaplar, gerçek ödeme ve mağaza yayını yoktur.


## İki modlu sesli kayıt

macOS oynatıcısında `-nitroReel` geçici bir otomatik sürüş başlatır. 36. saniyede Dust City’ye geçer. Unity’nin ürettiği 1.800 kareyi ve stereo sesi birleştirmek için aşağıdaki komutları kullanın. Önceki aynı isimli kareler ve ses yenilenir. Ses açık olmalıdır. Günlükte `NITRO AUDIO 48000 Stereo` görüldüğünde örnek hızını 48000 seçin. Kayıt için gerçek zamanlı cihaz performansı gerekmez.

```sh
PLAYER=game/NitroClash/Builds/NitroClash.app/Contents/MacOS/NitroClash
"$PLAYER" -screen-fullscreen 0 -screen-width 1280 -screen-height 640 -nitroReel -logFile /tmp/nitro-reel.log
REEL="$HOME/Library/Application Support/QuestGalaxy/NitroClash/Reel"
ffmpeg -framerate 30 -i "$REEL/%04d.jpg" -f f32le -ar 48000 -ac 2 -i "$REEL/mix.f32" -frames:v 1800 -c:v libx264 -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart design/unity/HavocMkIII.mp4
```

## Önceki Skull Pass sürüş kaydı

[HAVOC ile 60 saniyelik sürüş](design/unity/Havoc3.mp4) Unity macOS oyuncusundan alınmış sessiz kayıttır. Yeniden üretmek için uygulamayı `-nitroLap` ile başlatın. Bu seçenek `Film` klasöründeki 0000–1799 numaralı JPEG dosyalarını yeniler. Kareleri saniyede 30 kare hızında birleştirin. Kayıt, gerçek cihaz hızını ölçmez.
