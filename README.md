<div align="center">

<img src="assets/1-kapak.png" alt="Beko Kayıt Botu" width="100%">

# Beko Kayıt Botu

**Discord sunucuları için butonlu kayıt ve yetkili istatistik botu.**

Yeni üyeyi karşılar, yetkiliyi çağırır, formu açar, rolleri ve takma adı tek seferde ayarlar.

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=nodedotjs&logoColor=white)
![discord.js](https://img.shields.io/badge/discord.js-v14-5865F2?logo=discord&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-yerel-003B57?logo=sqlite&logoColor=white)

[Özellikler](#özellikler) · [Kurulum](#kurulum) · [Ayarlar](#ayarlar) · [Komutlar](#komutlar) · [Sorun giderme](#sorun-giderme)

</div>

## Tanıtım

<div align="center">
<img src="assets/tanitim.gif" alt="Üyenin katılmasından istatistiklere kadar kayıt akışı" width="800">

[Videoyu tam kalitede izle](assets/beko-kayit-tanitim.mp4)
</div>

> Görseller ve video, botun akışını gösteren temsili ekranlardır.

## Özellikler

- **Otomatik karşılama:** Katılan üyeye kayıtsız rolü verir; hesap yaşını ve üye sayısını gösteren bir hoş geldin mesajı gönderir.
- **Ses kanalı yönlendirmesi:** Üyeyi, tanımladığın kanallar arasından en az kişinin olduğu ve dolu olmayan kanala yönlendirir.
- **Yetkili çağırma:** Üye tek butonla yetkilileri etiketler. Bekleme süresi spam'i önler.
- **Butonlu kayıt:** Yetkili cinsiyeti seçer, açılan forma isim, yaş ve isteğe bağlı not girer.
- **Tek istekte güncelleme:** Roller ve takma ad (`⟡ İsim | Yaş`) birlikte değişir, kayıt yarım kalmaz.
- **İstatistikler:** Yetkili sıralaması, son 10 kayıt ve 1 gün, 3 gün, 1 hafta, 1 ay veya tüm zamanlar için kişisel sayılar.
- **Log:** Katılan ve kaydedilen üyeleri log kanalına yazar.
- **Güvenlik kontrolleri:** Minimum yaş, rol sırası ve çift kayıt kontrolü yapar. İsim veya not alanından `@everyone` atılamaz.
- **Yerel veritabanı:** Kayıtlar SQLite dosyasında tutulur, ayrı bir veritabanı sunucusu gerekmez.

## Ekran görüntüleri

| Hoş geldin mesajı | Kayıt formu |
| :---: | :---: |
| <img src="assets/2-hosgeldin.png" alt="Hoş geldin mesajı ve Yetkili çağır butonu"> | <img src="assets/3-kayit-formu.png" alt="İsim, yaş ve not alanları olan kayıt formu"> |
| **Kayıt tamam** | **Sıralama ve istatistik** |
| <img src="assets/4-kayit-tamam.png" alt="Kaydın tamamlandığını bildiren mesaj"> | <img src="assets/5-istatistik.png" alt="Yetkili sıralaması ve kişisel istatistikler"> |

## Kurulum

**Gereken:** [Node.js](https://nodejs.org) 20 veya üzeri ve bir Discord botu.

### 1. Discord botunu hazırla

1. [Discord Developer Portal](https://discord.com/developers/applications) üzerinden bir uygulama oluştur.
2. **Bot** sayfasından token'ı al ve şu iki izni aç:
   - **Server Members Intent**
   - **Message Content Intent**
3. Aşağıdaki bağlantıda `UYGULAMA_ID` yerine kendi Application ID'ni yazıp botu sunucuna ekle:

```text
https://discord.com/oauth2/authorize?client_id=UYGULAMA_ID&scope=bot&permissions=402869248
```

Bağlantı şu izinleri ister: Kanalları Gör, Mesaj Gönder, Bağlantı Yerleştir, Mesaj Geçmişini Oku, Rolleri Yönet, Kullanıcı Adlarını Yönet ve yetkili rolünü etiketleyebilmek için @everyone, @here ve Tüm Rollerden Bahset.

4. **Sunucu Ayarları → Roller** bölümünde botun rolünü, vereceği ve alacağı bütün rollerin **üstüne** taşı.

### 2. Projeyi indir

```bash
git clone https://github.com/Tiaminwst/beko-kayit-botu.git
cd beko-kayit-botu
npm install
```

Git yoksa yeşil **Code → Download ZIP** ile indir, klasörü çıkar ve içinde açtığın terminalde `npm install` yaz.

### 3. Ayarları doldur

`.env.example` dosyasını `.env` adıyla kopyala:

```bash
# Windows (CMD)
copy .env.example .env

# Linux, macOS, PowerShell
cp .env.example .env
```

Sonra `.env` dosyasını [ayarlar tablosuna](#ayarlar) göre doldur. ID kopyalamak için Discord'da **Kullanıcı Ayarları → Gelişmiş → Geliştirici Modu**'nu aç, ardından rol, kanal veya sunucuya sağ tıklayıp ID'yi kopyala.

### 4. Başlat

```bash
npm start
```

Terminalde `BotAdı hazır.` yazısını görürsen bot çalışıyor demektir.

> [!WARNING]
> `.env` dosyanı ve bot token'ını kimseyle paylaşma. Token sızarsa Developer Portal'dan hemen **Reset Token** yap.

## Ayarlar

| Değişken | Zorunlu | Açıklama |
| --- | :---: | --- |
| `BOT_TOKEN` | ✅ | Bot token'ı |
| `GUILD_ID` | ✅ | Botun çalışacağı sunucu |
| `UNREGISTERED_ROLE_ID` | ✅ | Yeni üyeye verilen kayıtsız rolü |
| `REGISTER_AUTH_ROLE_ID` | ✅ | Kayıt yetkilisi rolü |
| `REGISTERED_COMMON_ROLE_IDS` | ⚠️ | Her kayıtta verilen ortak roller |
| `MALE_ADD_ROLE_IDS` | ⚠️ | Erkek kaydında verilen roller |
| `FEMALE_ADD_ROLE_IDS` | ⚠️ | Kadın kaydında verilen roller |
| `MALE_REMOVE_ROLE_IDS` | | Erkek kaydında ek olarak alınan roller |
| `FEMALE_REMOVE_ROLE_IDS` | | Kadın kaydında ek olarak alınan roller |
| `WELCOME_CHANNEL_ID` | | Hoş geldin kanalı. Boşsa mesaj ve Yetkili çağır butonu gönderilmez |
| `LOG_CHANNEL_ID` | | Log kanalı. Boşsa log gönderilmez |
| `VOICE_CHANNEL_IDS` | | Kayıt bekleme ses kanalları |
| `PREFIX` | | Komut ön eki. Varsayılan: `.` |
| `MIN_REGISTER_AGE` | | Minimum kayıt yaşı. Varsayılan: `13` |
| `CALL_COOLDOWN_MINUTES` | | Yetkili çağırma bekleme süresi, dakika. Varsayılan: `15` |

`IDS` ile biten ayarlara virgülle ayırarak birden fazla ID yazabilirsin.

⚠️ Bot, üyenin kayıtlı olduğunu bu rollerden anlar. Ortak rolü ya da hem erkek hem kadın rolünü mutlaka doldur; yoksa aynı üye tekrar kaydedilebilir.

## Komutlar

Komutları kayıt yetkilisi rolü olanlar ve yöneticiler kullanabilir.

| Komut | Ne yapar |
| --- | --- |
| `.k <id veya @üye>` | Üyenin kaydını başlatır |
| `.kayıt <id veya @üye>` | `.k` ile aynı |
| `.kayıtlar` | İlk 10 yetkilinin sıralamasını gösterir |
| `.kayıtlarım` | Kendi kayıt istatistiklerini gösterir |

Komutlar Türkçe karakter olmadan da çalışır: `.kayit`, `.kayitlar`, `.kayitlarim`.

## Kayıt nasıl işler?

1. Üye sunucuya katılır, kayıtsız rolünü ve hoş geldin mesajını alır.
2. Ses kanalına geçer, isterse **Yetkili çağır** butonuna basar.
3. Yetkili `.k <id>` yazar ve cinsiyeti seçer.
4. Formda isim, yaş ve varsa notu girip gönderir.
5. Bot kayıtsız rolünü alır, kayıt rollerini verir, takma adı ayarlar ve kaydı loglar.

## Sorun giderme

| Sorun | Çözüm |
| --- | --- |
| `Used disallowed intents` | Developer Portal'da Server Members ve Message Content intent'lerini aç |
| `.env içinde ... ayarlanmalı` | Yazan ayar boş ya da ID hatalı. Dosya adının `.env` olduğunu da kontrol et |
| `Veremediğim roller` | Rol ID'si yanlış ya da botun rolü o rolün altında kalıyor |
| `Bu üyeyi düzenleyemiyorum` | Botun rolünü üyenin en yüksek rolünün üstüne taşı. Sunucu sahibi düzenlenemez |
| Bot komutlara cevap vermiyor | Message Content intent'ini, `PREFIX` ve `GUILD_ID` değerlerini kontrol et |

## Kaydedilen veriler

Bot; üyenin Discord ID'sini, kullanıcı adını, girilen isim, yaş, cinsiyet ve notu, kaydı yapan yetkiliyi ve zamanı `kayitlar.sqlite` dosyasında saklar. Bu dosya `.gitignore` içindedir, GitHub'a yüklenmez. Üyelerini hangi bilgileri tuttuğun konusunda bilgilendirmeni öneririz.

## İletişim

Soru, hata ve öneriler için Discord: **`why03796`**

Projeyi beğendiysen ⭐ bırakmayı unutma!
