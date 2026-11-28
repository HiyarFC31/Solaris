import type {
  BeardStyleId,
  GraphicsQuality,
  HairColorId,
  HairStyleId,
  LanguageCode,
  OutfitId,
  TimeOfDayPhase,
  WeaponId,
  WeatherType,
} from './types';

export interface LanguageOption {
  id: LanguageCode;
  name: string;
  flag: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { id: 'tr', name: 'Türkçe', flag: 'TR' },
  { id: 'en', name: 'English', flag: 'EN' },
  { id: 'de', name: 'Deutsch', flag: 'DE' },
  { id: 'ru', name: 'Русский', flag: 'RU' },
  { id: 'ja', name: '日本語', flag: 'JA' },
];

const LANG_STORAGE_KEY = 'solaris_bay_lang';

export function loadSavedLanguage(): LanguageCode {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'tr' || saved === 'en' || saved === 'de' || saved === 'ru' || saved === 'ja') {
        return saved;
      }
    }
  } catch {
    // ignore storage access issues
  }
  return 'tr';
}

export function saveLanguage(lang: LanguageCode): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    }
  } catch {
    // ignore storage access issues
  }
}

export function getNumberLocale(lang: LanguageCode): string {
  switch (lang) {
    case 'en':
      return 'en-US';
    case 'de':
      return 'de-DE';
    case 'ru':
      return 'ru-RU';
    case 'ja':
      return 'ja-JP';
    default:
      return 'tr-TR';
  }
}

export interface TranslationSet {
  weapons: Record<WeaponId, { name: string; shortName: string }>;
  cameraModes: readonly [string, string, string];
  weather: Record<WeatherType, string>;
  timeOfDay: Record<TimeOfDayPhase, string>;
  quality: Record<GraphicsQuality, string>;
  title: {
    tagline: string;
    settingsBtn: string;
    settingsHeroBtn: string;
    soundOn: string;
    soundOff: string;
    description: string;
    startBtn: string;
    enterHint: string;
    controlsLine: string;
  };
  settings: {
    title: string;
    subtitle: string;
    languageTitle: string;
    onlineTitle: string;
    statusConnected: (count: number) => string;
    statusConnecting: string;
    statusError: string;
    statusOffline: string;
    playerNameLabel: string;
    roomLabel: string;
    playOnline: string;
    disconnectOnline: string;
    playersInRoom: (room: string) => string;
    youTag: string;
    sensitivityLabel: string;
    cameraLabel: string;
    weatherLabel: string;
    timeOfDayLabel: string;
    qualityLabel: string;
    soundOn: string;
    soundOff: string;
    touchOn: string;
    touchOff: string;
    close: string;
  };
  hud: {
    radarLabel: string;
    wideLabel: string;
    openFullMap: string;
    zoomRadar: string;
    legendShop: string;
    legendClothing: string;
    legendBarber: string;
    legendTarget: string;
    legendMission: string;
    legendSpray: string;
    legendAirport: string;
    freeRoamTitle: string;
    freeRoamObjective: string;
    getContract: (index: number, total: number) => string;
    evadeLabel: (pct: number) => string;
    heliLabel: string;
    roadblockLabel: string;
    wantedLabel: string;
    settingsOnline: string;
    onlineBadge: (count: number) => string;
    connectingBadge: string;
    pauseLabel: string;
    stateDriving: string;
    stateAim: string;
    stateOnFoot: string;
    meleeLabel: string;
    reloadingLabel: (pct: number) => string;
    hideChat: string;
    showChat: (count: number) => string;
    chatEmpty: (room: string) => string;
    chatPlaceholder: string;
    sendChat: string;
    bustedWarning: string;
    nitro: string;
    damage: string;
    vehicleControls: string;
    planeControls: string;
    altitudeLabel: string;
    reloadBtn: string;
    holsterBtn: string;
    dropBtn: string;
    aimHint: string;
    skipCutscene: string;
  };
  modals: {
    paused: string;
    wasted: string;
    busted: string;
    wastedSub: string;
    bustedSub: string;
    cash: string;
    completedContracts: string;
    vehiclesHijacked: string;
    rampBonus: string;
    ctrlMove: string;
    ctrlMoveVal: string;
    ctrlAim: string;
    ctrlAimVal: string;
    ctrlFire: string;
    ctrlFireVal: string;
    ctrlGear: string;
    ctrlGearVal: string;
    ctrlVehicle: string;
    ctrlVehicleVal: string;
    ctrlMisc: string;
    ctrlMiscVal: string;
    resume: string;
    settingsOnline: string;
    restart: string;
    playAgain: string;
    continueAfterWasted: string;
    continueAfterBusted: string;
    resetAll: string;
    preservedHint: string;
  };
  map: {
    title: string;
    subtitle: string;
    close: string;
    landmarksTitle: string;
    shopTitle: string;
    shopDesc: string;
    clothingTitle: string;
    clothingDesc: string;
    barberTitle: string;
    barberDesc: string;
    hubTitle: string;
    hubDesc: string;
    activeTargetDesc: string;
    sprayTitle: string;
    sprayDesc: string;
    pierTitle: string;
    pierDesc: string;
    airportTitle: string;
    airportDesc: string;
    legendPlayer: string;
    legendPolice: string;
    legendGang: string;
  };
  shop: {
    subtitle: string;
    exitAria: string;
    equipped: string;
    owned: string;
    statDamage: string;
    statMelee: string;
    statMag: string;
    statRange: string;
    meleeNote: string;
    ammoNote: (mag: number, reserve: number, total: number) => string;
    selected: string;
    equip: string;
    buy: (price: number) => string;
    armorTitle: string;
    healthTitle: string;
    current: (val: number, max: number) => string;
    exitBtn: string;
  };
  clothing: {
    title: string;
    subtitle: string;
    exitAria: string;
    outfitsTitle: string;
    equipped: string;
    owned: string;
    selected: string;
    equip: string;
    buy: (price: number) => string;
    sunglassesTitle: string;
    sunglassesOn: string;
    sunglassesOff: string;
    exitBtn: string;
    outfits: Record<OutfitId, { name: string; desc: string }>;
  };
  barber: {
    title: string;
    subtitle: string;
    exitAria: string;
    hairStyleTitle: string;
    hairColorTitle: string;
    beardStyleTitle: string;
    equipped: string;
    owned: string;
    selected: string;
    equip: string;
    buy: (price: number) => string;
    exitBtn: string;
    hairStyles: Record<HairStyleId, string>;
    hairColors: Record<HairColorId, string>;
    beardStyles: Record<BeardStyleId, string>;
  };
  touch: {
    steerHint: string;
    moveHint: string;
    shop: string;
    clothing: string;
    barber: string;
    map: string;
    holster: string;
    drop: string;
    exitCar: string;
    enterCar: string;
    drift: string;
    nitro: string;
    brake: string;
    reverse: string;
    gas: string;
    climb: string;
    dive: string;
    aim: string;
    sprint: string;
    jump: string;
    hit: string;
    slash: string;
    fire: string;
  };
  engine: {
    welcomeToast: (name: string) => string;
    weatherToasts: Record<WeatherType, string>;
    timeOfDayToasts: Record<TimeOfDayPhase, string>;
    qualityToast: (label: string) => string;
    offlineToast: string;
    apkOnlineMissingUrlToast: string;
    onlineConnectedToast: (room: string) => string;
    playerJoinedToast: (name: string) => string;
    playerLeftToast: (name: string) => string;
    shotByPlayerToast: (name: string) => string;
    cameraToast: (label: string) => string;
    sprayToast: string;
    sprayPrompt: string;
    shopPrompt: string;
    clothingPrompt: string;
    barberPrompt: string;
    enterCarPrompt: (carLabel: string) => string;
    noWeaponToast: string;
    holsterToast: string;
    noEquipWeaponToast: string;
    equippedToast: (shortName: string) => string;
    noDropWeaponToast: string;
    droppedToast: (shortName: string) => string;
    noAmmoToast: string;
    insufficientFundsToast: (price: number) => string;
    boughtToast: (name: string) => string;
    buyWeaponFirstToast: string;
    ammoAddedToast: (shortName: string, pack: number) => string;
    armorFullToast: string;
    armorBoughtToast: string;
    healthFullToast: string;
    healthBoughtToast: string;
    outOfAmmoToast: string;
    stuntBonusToast: (bonus: number) => string;
    evadedToast: (name: string) => string;
    gamepadConnectedToast: (name: string) => string;
    gamepadDisconnectedToast: string;
    outfitEquippedToast: (name: string) => string;
    outfitBoughtToast: (name: string) => string;
    sunglassesOnToast: string;
    sunglassesOffToast: string;
    hairEquippedToast: (name: string) => string;
    hairBoughtToast: (name: string) => string;
    hairColorToast: (name: string) => string;
    beardEquippedToast: (name: string) => string;
    beardBoughtToast: (name: string) => string;
  };
  gamepad: {
    title: string;
    connected: string;
    waiting: string;
    hapticsOn: string;
    hapticsOff: string;
    controlsSummary: string;
  };
  pwa: {
    installApp: string;
    installIOS: string;
    iosTitle: string;
    iosStep1: string;
    iosStep2: string;
    offlineBanner: string;
    close: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationSet> = {
  tr: {
    weapons: {
      unarmed: { name: 'Silahsız (Yumruk)', shortName: 'Yumruk' },
      knife: { name: 'Komando Bıçağı', shortName: 'Bıçak' },
      pistol: { name: '9mm Tabanca', shortName: 'Tabanca' },
      smg: { name: 'MP-7 Makineli', shortName: 'MP-7' },
      shotgun: { name: 'Pompalı Tüfek', shortName: 'Pompalı' },
      rifle: { name: 'M4 Taktik Tüfek', shortName: 'M4' },
    },
    cameraModes: ['Yakın', 'Geniş', 'Sinematik'],
    weather: { sunny: 'Güneşli', rainy: 'Yağmurlu', foggy: 'Sisli' },
    timeOfDay: {
      morning: 'Sabah',
      afternoon: 'Öğleden Sonra',
      evening: 'Akşam',
      night: 'Gece',
    },
    quality: {
      high: 'Yüksek',
      balanced: 'Dengeli',
      performance: 'Performans',
    },
    title: {
      tagline: 'ANTALYA // OPEN DISTRICT 3D',
      settingsBtn: 'Ayarlar',
      settingsHeroBtn: 'Ayarlar',
      soundOn: 'Ses Açık',
      soundOff: 'Sessiz',
      description:
        'Frank ile gün batımında Antalya sokaklarında yüksel. Araç gasp et, 5 yıldızlı polis helikopterlerinden kaç, rampa akrobasisi yap ve 12 hikaye görevini tamamla.',
      startBtn: 'Oyuna Başla',
      enterHint: '[Enter] veya [Boşluk]',
      controlsLine:
        'PC: WASD Hareket · F Araç Bin/İn · Sol Tık Ateş · Shift Depar/Nitro · Mobil/Tablet: Ekran Çubuğu & Kaydırarak Kamera',
    },
    settings: {
      title: 'AYARLAR',
      subtitle: 'THEFT AT SOLARIS // DİL, KAMERA VE KONTROL AYARLARI',
      languageTitle: 'Oyun Dili',
      onlineTitle: 'Online Çok Oyunculu',
      statusConnected: (count) => `Çevrimiçi • ${count} Oyuncu`,
      statusConnecting: 'Bağlanıyor...',
      statusError: 'Bağlantı Hatası',
      statusOffline: 'Çevrimdışı',
      playerNameLabel: 'Oyuncu Adı',
      roomLabel: 'Sunucu Odası',
      playOnline: 'Online Oyna',
      disconnectOnline: 'Online Bağlantıyı Kes',
      playersInRoom: (room) => `Odadaki Oyuncular (${room}):`,
      youTag: '(Sen)',
      sensitivityLabel: 'Fare Bakış Hassasiyeti',
      cameraLabel: 'Kamera Mesafesi',
      weatherLabel: 'Hava Durumu',
      timeOfDayLabel: 'Günün Zamanı',
      qualityLabel: 'Grafik Kalitesi',
      soundOn: 'Ses Açık',
      soundOff: 'Ses Kapalı',
      touchOn: 'Dokunmatik Açık',
      touchOff: 'Dokunmatik Kapalı',
      close: 'Kapat',
    },
    hud: {
      radarLabel: 'RADAR',
      wideLabel: 'GENİŞ',
      openFullMap: 'Tam Harita [TAB]',
      zoomRadar: 'Radar Yakınlaştırma',
      legendShop: 'Silahçı',
      legendClothing: 'Kıyafetçi',
      legendBarber: 'Berber',
      legendTarget: 'Hedef',
      legendMission: 'Görev',
      legendSpray: 'Boyahane',
      legendAirport: 'Havalimanı',
      freeRoamTitle: 'Serbest Dolaşım',
      freeRoamObjective: 'Görev başlat: Haritadaki [G] görev noktasına git',
      getContract: (i, t) => `SIRADAKİ GÖREV (${i}/${t})`,
      evadeLabel: (pct) => `KAÇIŞ %${pct}`,
      heliLabel: 'HELİ',
      roadblockLabel: 'BARİKAT',
      wantedLabel: 'ARANMA',
      settingsOnline: 'Ayarlar / Online',
      onlineBadge: (count) => `ONLINE (${count})`,
      connectingBadge: 'BAĞLANIYOR',
      pauseLabel: 'Duraklat',
      stateDriving: 'SÜRÜŞTE',
      stateAim: 'NİŞAN',
      stateOnFoot: 'YAYA',
      meleeLabel: 'YAKIN',
      reloadingLabel: (pct) => `DOLUYOR %${pct}`,
      hideChat: 'Sohbeti Gizle',
      showChat: (count) => `Online Sohbet (${count})`,
      chatEmpty: (room) => `Oda: ${room} — Henüz mesaj yok.`,
      chatPlaceholder: 'Mesaj yaz...',
      sendChat: 'Mesaj Gönder',
      bustedWarning: 'TUTUKLANMA RİSKİ — KAÇ!',
      nitro: 'NİTRO',
      damage: 'HASAR',
      vehicleControls: '[F] İn · [Shift] Nitro · [Boşluk] Drift · [H] Korna',
      planeControls: '[W/S] Gaz · [Boşluk] Yüksel · [Ctrl/Z] Alçal · [Shift] Turbo · [F] İn',
      altitudeLabel: 'İRTİFA',
      reloadBtn: '[R] Şarjör',
      holsterBtn: '[X] Kılıf',
      dropBtn: '[G] Bırak',
      aimHint: '[Sağ Tık / V] Nişan',
      skipCutscene: 'Geç [Space]',
    },
    modals: {
      paused: 'DURAKLATILDI',
      wasted: 'FRANK HASTANELİK',
      busted: 'FRANK TUTUKLANDI',
      wastedSub: 'WASTED — SAĞLIK TÜKENDİ',
      bustedSub: 'BUSTED — POLİS TARAFINDAN YAKALANDIN',
      cash: 'Nakit',
      completedContracts: 'Tamamlanan Kontrat',
      vehiclesHijacked: 'Gasp Edilen Araç',
      rampBonus: 'Rampa Bonusu',
      ctrlMove: 'Hareket / Sürüş',
      ctrlMoveVal: 'WASD / Ok Tuşları',
      ctrlAim: 'Nişan Al / Etrafa Bak',
      ctrlAimVal: 'Sağ Tık (veya V) / Fare / Q-E',
      ctrlFire: 'Ateş / Şarjör / Silahlar',
      ctrlFireVal: 'Sol Tık (J) / R / 0-5',
      ctrlGear: 'Kılıf / Yere Bırak / Mağaza',
      ctrlGearVal: 'X / G / B (Antalya Arms)',
      ctrlVehicle: 'Araç Bin-İn / Nitro / Uçuş',
      ctrlVehicleVal: 'F / Shift / Boşluk-Ctrl',
      ctrlMisc: 'Kamera / Harita / Hava Durumu',
      ctrlMiscVal: 'C Tuşu / Tab / T Tuşu',
      resume: 'Devam Et',
      settingsOnline: 'Ayarlar / Online',
      restart: 'Yeniden Başlat',
      playAgain: 'Kaldığın Yerden Devam Et',
      continueAfterWasted: 'Hastaneden Çık (Devam Et)',
      continueAfterBusted: 'Kefaletle Çık (Devam Et)',
      resetAll: 'Oyunu Sıfırla',
      preservedHint: 'Silahların, paran (sadece $150 masraf) ve görev ilerlemen korunur.',
    },
    map: {
      title: 'Antalya — Şehir Haritası',
      subtitle: 'Silahçı, Görev Merkezi, Boyahane, Beydağları ve Aktif Hedefler',
      close: 'Kapat [TAB / ESC]',
      landmarksTitle: 'Önemli Noktalar & Mesafeler',
      shopTitle: 'Silahçı (Antalya Arms)',
      shopDesc: 'Silah, mermi ve çelik yelek',
      clothingTitle: 'Kıyafetçi (Antalya Style)',
      clothingDesc: 'Ceket, takım elbise ve gözlük',
      barberTitle: 'Berber (Antalya Cuts)',
      barberDesc: 'Saç kesimi, boya ve sakal tıraşı',
      hubTitle: 'Görev Merkezi',
      hubDesc: 'Palmiye Meydanı kontrat noktası',
      activeTargetDesc: 'Aktif görev hedefi',
      sprayTitle: 'Polis Boyahanesi',
      sprayDesc: '$200 ile aranmayı sıfırla',
      pierTitle: 'Konyaaltı İskelesi',
      pierDesc: 'Batı sahili & teslimat noktası',
      airportTitle: 'Antalya Havalimanı',
      airportDesc: 'Güney otoyolu ucunda 236m pist, uçulabilir jetler ve kule',
      legendPlayer: 'Oyuncu (Mevcut Konum & Yön)',
      legendPolice: 'Polis Devriyesi',
      legendGang: 'Çete Hedefleri',
    },
    shop: {
      subtitle: 'SİLAH, CEPHANE & EKİPMAN MAĞAZASI',
      exitAria: 'Mağazadan Çık',
      equipped: 'KUŞANILDI',
      owned: 'SAHİP',
      statDamage: 'Hasar',
      statMelee: 'Tip: Yakın',
      statMag: 'Şarjör',
      statRange: 'Menzil',
      meleeNote: 'Cephaneye gerek yok · Sınırsız yakın dövüş',
      ammoNote: (mag, res, tot) => `Mevcut Mermi: ${mag} / ${res} (Toplam ${tot})`,
      selected: 'Seçili',
      equip: 'Kuşan',
      buy: (price) => `Satın Al · $${price}`,
      armorTitle: 'Çelik Yelek (+50)',
      healthTitle: 'İlk Yardım Kiti (+50)',
      current: (val, max) => `Mevcut: ${val}/${max}`,
      exitBtn: 'Mağazadan Çık [ESC]',
    },
    clothing: {
      title: 'ANTALYA STYLE',
      subtitle: 'KIYAFET, TAKIM ELBİSE & AKSESUAR BUTİĞİ',
      exitAria: 'Kıyafetçiden Çık',
      outfitsTitle: 'Kıyafet Kombinleri',
      equipped: 'GİYİLİYOR',
      owned: 'DOLAPTA',
      selected: 'Giyiliyor',
      equip: 'Giy',
      buy: (price) => `Satın Al · $${price}`,
      sunglassesTitle: 'Güneş Gözlüğü',
      sunglassesOn: 'Gözlük Takılı (Çıkar)',
      sunglassesOff: 'Gözlük Çıkarıldı (Tak)',
      exitBtn: 'Butikten Çık [ESC]',
      outfits: {
        biker: { name: 'Gece Sürücüsü', desc: 'Siyah deri ceket, turkuaz tişört ve koyu kot' },
        miami: { name: 'Antalya Beyazı', desc: 'Açık keten ceket, neon mercan tişört ve bej pantolon' },
        tuxedo: { name: 'VIP Smokin', desc: 'Keskin siyah takım, beyaz gömlek ve klasik rugan' },
        street: { name: 'Neon Sokak', desc: 'Mor bomber ceket, altın tişört ve kırmızı sneaker' },
        tactical: { name: 'Taktik Operasyon', desc: 'Zeytin yeşili zırhlı ceket ve komando pantolonu' },
        gold: { name: 'Bordo Patron', desc: 'Bordo deri ceket, siyah gömlek ve altın taban' },
      },
    },
    barber: {
      title: 'ANTALYA CUTS',
      subtitle: 'BERBER, SAÇ TASARIMI & SAKAL TIRAŞI SALONU',
      exitAria: 'Berberden Çık',
      hairStyleTitle: 'Saç Modelleri',
      hairColorTitle: 'Saç & Sakal Rengi',
      beardStyleTitle: 'Sakal & Tıraş',
      equipped: 'SEÇİLİ',
      owned: 'AÇIK',
      selected: 'Kullanılıyor',
      equip: 'Uygula',
      buy: (price) => `Tıraş Ol · $${price}`,
      exitBtn: 'Berberden Çık [ESC]',
      hairStyles: {
        pompadour: 'Klasik Pompadour',
        buzz: '3 Numara Kısa',
        fade: 'Kutu Fade Kesim',
        slick: 'Arkaya Taralı',
        afro: 'Hacimli Afro',
        bald: 'Tam Kazıtma (Kel)',
      },
      hairColors: {
        black: 'Kuzgun Siyah',
        brown: 'Kestane Kahve',
        blonde: 'Güneş Sarısı',
        red: 'Ateş Kızılı',
        silver: 'Gümüş Platin',
        neon: 'Akdeniz Turkuaz',
      },
      beardStyles: {
        stubble: 'Kirli Sakal',
        clean: 'Sinekkaydı Tıraş',
        goatee: 'Keçi Sakal & Bıyık',
        full: 'Dolgun Tam Sakal',
      },
    },
    touch: {
      steerHint: 'Sol / Sağ Direksiyon',
      moveHint: 'Hareket',
      shop: 'Silahçı',
      clothing: 'Kıyafet',
      barber: 'Berber',
      map: 'Harita',
      holster: 'Kılıf',
      drop: 'Bırak',
      exitCar: 'İn',
      enterCar: 'Araca Bin',
      drift: 'Drift',
      nitro: 'Nitro',
      brake: 'Fren',
      reverse: 'Geri',
      gas: 'Gaz',
      climb: 'Yüksel',
      dive: 'Alçal',
      aim: 'Nişan',
      sprint: 'Depar',
      jump: 'Zıpla',
      hit: 'Vur',
      slash: 'Kes',
      fire: 'Ateş',
    },
    engine: {
      welcomeToast: (name) => `Hoş geldin ${name}! Araca bin [F] veya haritadaki [G] görev noktasına git`,
      weatherToasts: {
        sunny: 'Hava Durumu: Güneşli — Kuru asfalt ve net görüş!',
        rainy: 'Hava Durumu: Yağmurlu — Islak asfaltta yol tutuşu azaldı!',
        foggy: 'Hava Durumu: Sisli — Görüş mesafesi düştü, zemin nemli!',
      },
      timeOfDayToasts: {
        morning: 'Zaman Dilimi: Sabah — Beydağları üzerinden altın Akdeniz gündoğumu.',
        afternoon: 'Zaman Dilimi: Öğleden Sonra — Parlak Antalya güneşi ve turkuaz deniz.',
        evening: 'Zaman Dilimi: Akşam — Kaleiçi ve Konyaaltı üzerinde kızıl gün batımı.',
        night: 'Zaman Dilimi: Gece — Sokak lambaları, yıldızlar ve neon ışıklar devrede.',
      },
      qualityToast: (label) => `Grafik Kalitesi: ${label}`,
      offlineToast: 'Çevrimdışı (Tek Oyunculu) moda geçildi.',
      apkOnlineMissingUrlToast: 'APK çevrimiçi modu için VITE_WS_URL sunucu adresi gerekli. Tek oyunculu modda devam ediliyor.',
      onlineConnectedToast: (room) => `Online Oda Bağlandı (${room})!`,
      playerJoinedToast: (name) => `${name} Antalya'ya katıldı!`,
      playerLeftToast: (name) => `${name} oyundan ayrıldı.`,
      shotByPlayerToast: (name) => `${name} sana ateş açtı!`,
      cameraToast: (label) => `Kamera: ${label}`,
      sprayToast: 'Boyahane: Aranma Sıfırlandı & Araç Onarıldı (-$200)',
      sprayPrompt: 'Polis Boyahanesi — İçeri Gir ($200)',
      shopPrompt: '[B] Antalya Arms Silah Mağazasına Gir',
      clothingPrompt: '[B] Antalya Style Kıyafet Mağazasına Gir',
      barberPrompt: '[B] Antalya Cuts Berber Salonuna Gir',
      enterCarPrompt: (carLabel) => `[F] ${carLabel} Aracına Bin`,
      noWeaponToast: 'Bu silaha sahip değilsin! Antalya Arms [B] mağazasından alabilirsin.',
      holsterToast: 'Silah kılıfa kondu (Yumruk Modu)',
      noEquipWeaponToast: 'Elinde kuşanacak silah yok!',
      equippedToast: (shortName) => `${shortName} kuşanıldı`,
      noDropWeaponToast: 'Elinde bırakacak silah yok.',
      droppedToast: (shortName) => `${shortName} yere bırakıldı`,
      noAmmoToast: 'Yedek mermi yok! Silahçıdan cephane al.',
      insufficientFundsToast: (price) => `Yetersiz bakiye! ($${price} gerekli)`,
      boughtToast: (name) => `${name} satın alındı!`,
      buyWeaponFirstToast: 'Önce silahı satın almalısın!',
      ammoAddedToast: (shortName, pack) => `${shortName}: +${pack} mermi eklendi`,
      armorFullToast: 'Çelik yelek zaten dolu!',
      armorBoughtToast: '+50 Çelik Yelek alındı',
      healthFullToast: 'Sağlık zaten tam!',
      healthBoughtToast: '+50 İlk Yardım Paketi alındı',
      outOfAmmoToast: 'Mermi bitti! Silahçıdan [B] cephane al.',
      stuntBonusToast: (bonus) => `Havada Kalma Bonusu! +$${bonus}`,
      evadedToast: (name) => `${name} polis takibinden kurtuldu!`,
      gamepadConnectedToast: (name) => `${name} kontrolcüsü bağlandı!`,
      gamepadDisconnectedToast: 'Kontrolcü bağlantısı kesildi.',
      outfitEquippedToast: (name) => `${name} kıyafeti giyildi`,
      outfitBoughtToast: (name) => `${name} satın alındı ve giyildi!`,
      sunglassesOnToast: 'Güneş gözlüğü takıldı',
      sunglassesOffToast: 'Güneş gözlüğü çıkarıldı',
      hairEquippedToast: (name) => `Saç modeli uygulandı: ${name}`,
      hairBoughtToast: (name) => `Yeni saç kesimi: ${name}!`,
      hairColorToast: (name) => `Saç/Sakal rengi değişti: ${name}`,
      beardEquippedToast: (name) => `Sakal stili uygulandı: ${name}`,
      beardBoughtToast: (name) => `Yeni tıraş tamamlandı: ${name}!`,
    },
    gamepad: {
      title: 'PS5 DualSense / Kontrolcü',
      connected: 'Bağlı',
      waiting: 'USB / Bluetooth ile bağlayıp bir tuşa basın',
      hapticsOn: 'Titreşim Açık',
      hapticsOff: 'Titreşim Kapalı',
      controlsSummary:
        'LS: Hareket · RS: Kamera · L2/R2: Nişan/Ateş (Fren/Gaz) · △: Araç · ×: Zıpla/Nitro · □: Şarjör/Drift · R1: Silah · L1: Kılıf/Korna · Touchpad: Harita',
    },
    pwa: {
      installApp: 'Uygulamayı Yükle',
      installIOS: 'Ana Ekrana Ekle (iOS)',
      iosTitle: 'iPhone / iPad Kurulumu',
      iosStep1: '1. Safari alt çubuğundaki Paylaş simgesine dokunun.',
      iosStep2: '2. Aşağı kaydırıp "Ana Ekrana Ekle" seçeneğine dokunun.',
      offlineBanner: 'Çevrimdışı Mod — Önbellekteki oyun verileri kullanılıyor.',
      close: 'Kapat',
    },
  },

  en: {
    weapons: {
      unarmed: { name: 'Unarmed (Fists)', shortName: 'Fists' },
      knife: { name: 'Combat Knife', shortName: 'Knife' },
      pistol: { name: '9mm Pistol', shortName: 'Pistol' },
      smg: { name: 'MP-7 SMG', shortName: 'MP-7' },
      shotgun: { name: 'Pump Shotgun', shortName: 'Shotgun' },
      rifle: { name: 'M4 Tactical Rifle', shortName: 'M4' },
    },
    cameraModes: ['Near', 'Wide', 'Cinematic'],
    weather: { sunny: 'Sunny', rainy: 'Rainy', foggy: 'Foggy' },
    timeOfDay: {
      morning: 'Morning',
      afternoon: 'Afternoon',
      evening: 'Evening',
      night: 'Night',
    },
    quality: {
      high: 'High',
      balanced: 'Balanced',
      performance: 'Performance',
    },
    title: {
      tagline: 'ANTALYA // OPEN DISTRICT 3D',
      settingsBtn: 'Settings',
      settingsHeroBtn: 'Settings',
      soundOn: 'Sound On',
      soundOff: 'Muted',
      description:
        'Rise through the sunset streets of Antalya as Frank. Hijack rides, evade 5-star police choppers, hit ramp stunts, and complete 12 story contracts.',
      startBtn: 'Start Game',
      enterHint: '[Enter] or [Space]',
      controlsLine:
        'PC: WASD Move · F Enter/Exit · Left Click Fire · Shift Sprint/Nitro · Mobile/Tablet: On-Screen Stick & Drag Camera',
    },
    settings: {
      title: 'SETTINGS',
      subtitle: 'THEFT AT SOLARIS // LANGUAGE, CAMERA & CONTROLS',
      languageTitle: 'Game Language',
      onlineTitle: 'Online Multiplayer',
      statusConnected: (count) => `Online • ${count} Players`,
      statusConnecting: 'Connecting...',
      statusError: 'Connection Error',
      statusOffline: 'Offline',
      playerNameLabel: 'Player Name',
      roomLabel: 'Server Room',
      playOnline: 'Play Online',
      disconnectOnline: 'Disconnect Online',
      playersInRoom: (room) => `Players in Room (${room}):`,
      youTag: '(You)',
      sensitivityLabel: 'Mouse Look Sensitivity',
      cameraLabel: 'Camera Distance',
      weatherLabel: 'Weather',
      timeOfDayLabel: 'Time of Day',
      qualityLabel: 'Graphics Quality',
      soundOn: 'Sound On',
      soundOff: 'Sound Off',
      touchOn: 'Touch Controls On',
      touchOff: 'Touch Controls Off',
      close: 'Close',
    },
    hud: {
      radarLabel: 'RADAR',
      wideLabel: 'WIDE',
      openFullMap: 'Full Map [TAB]',
      zoomRadar: 'Zoom Radar',
      legendShop: 'Gun Shop',
      legendClothing: 'Clothing',
      legendBarber: 'Barber',
      legendTarget: 'Target',
      legendMission: 'Mission',
      legendSpray: 'Pay-n-Spray',
      legendAirport: 'Airport',
      freeRoamTitle: 'Free Roam',
      freeRoamObjective: 'Start a mission: Head to the [G] beacon on the map',
      getContract: (i, t) => `NEXT MISSION (${i}/${t})`,
      evadeLabel: (pct) => `EVADE ${pct}%`,
      heliLabel: 'CHOPPER',
      roadblockLabel: 'BLOCK',
      wantedLabel: 'WANTED',
      settingsOnline: 'Settings & Online',
      onlineBadge: (count) => `ONLINE (${count})`,
      connectingBadge: 'CONNECTING',
      pauseLabel: 'Pause',
      stateDriving: 'DRIVING',
      stateAim: 'AIMING',
      stateOnFoot: 'ON FOOT',
      meleeLabel: 'MELEE',
      reloadingLabel: (pct) => `RELOAD ${pct}%`,
      hideChat: 'Hide Chat',
      showChat: (count) => `Online Chat (${count})`,
      chatEmpty: (room) => `Room: ${room} — No messages yet.`,
      chatPlaceholder: 'Type a message...',
      sendChat: 'Send Message',
      bustedWarning: 'BUSTED RISK — RUN!',
      nitro: 'NITRO',
      damage: 'ARMOR',
      vehicleControls: '[F] Exit · [Shift] Nitro · [Space] Drift · [H] Horn',
      planeControls: '[W/S] Throttle · [Space] Climb · [Ctrl/Z] Dive · [Shift] Boost · [F] Exit',
      altitudeLabel: 'ALT',
      reloadBtn: '[R] Reload',
      holsterBtn: '[X] Holster',
      dropBtn: '[G] Drop',
      aimHint: '[Right Click / V] Aim',
      skipCutscene: 'Skip [Space]',
    },
    modals: {
      paused: 'PAUSED',
      wasted: 'WASTED',
      busted: 'BUSTED',
      wastedSub: 'WASTED — HEALTH DEPLETED',
      bustedSub: 'BUSTED — CAUGHT BY THE POLICE',
      cash: 'Cash',
      completedContracts: 'Contracts Completed',
      vehiclesHijacked: 'Vehicles Hijacked',
      rampBonus: 'Stunt Bonus',
      ctrlMove: 'Move / Drive',
      ctrlMoveVal: 'WASD / Arrow Keys',
      ctrlAim: 'Aim / Look Around',
      ctrlAimVal: 'Right Click (or V) / Mouse / Q-E',
      ctrlFire: 'Fire / Reload / Weapons',
      ctrlFireVal: 'Left Click (J) / R / 0-5',
      ctrlGear: 'Holster / Drop / Gun Shop',
      ctrlGearVal: 'X / G / B (Antalya Arms)',
      ctrlVehicle: 'Enter-Exit / Nitro / Flight',
      ctrlVehicleVal: 'F / Shift / Space-Ctrl',
      ctrlMisc: 'Camera / Map / Weather',
      ctrlMiscVal: 'C Key / Tab / T Key',
      resume: 'Resume',
      settingsOnline: 'Settings & Online',
      restart: 'Restart',
      playAgain: 'Continue',
      continueAfterWasted: 'Leave Hospital (Continue)',
      continueAfterBusted: 'Post Bail (Continue)',
      resetAll: 'Reset All Progress',
      preservedHint: 'Your weapons, outfits, cash (-$150 fee) and mission progress are kept.',
    },
    map: {
      title: 'Antalya — City Map',
      subtitle: 'Gun Shop, Mission Hub, Spray Shop, Beydağları Peaks & Active Targets',
      close: 'Close [TAB / ESC]',
      landmarksTitle: 'Landmarks & Distances',
      shopTitle: 'Gun Shop (Antalya Arms)',
      shopDesc: 'Weapons, ammo and body armor',
      clothingTitle: 'Clothing Store (Antalya Style)',
      clothingDesc: 'Jackets, suits and sunglasses',
      barberTitle: 'Barber Shop (Antalya Cuts)',
      barberDesc: 'Haircuts, dye and beard shave',
      hubTitle: 'Mission Hub',
      hubDesc: 'Palm Plaza contract point',
      activeTargetDesc: 'Active mission target',
      sprayTitle: 'Police Spray Shop',
      sprayDesc: 'Clear wanted stars for $200',
      pierTitle: 'Konyaaltı Pier',
      pierDesc: 'West coast & drop-off point',
      airportTitle: 'Antalya Airport',
      airportDesc: 'South expressway, 236m runway, flyable jets & ATC tower',
      legendPlayer: 'Player (Position & Heading)',
      legendPolice: 'Police Patrol',
      legendGang: 'Gang Targets',
    },
    shop: {
      subtitle: 'WEAPONS, AMMO & TACTICAL GEAR',
      exitAria: 'Exit Shop',
      equipped: 'EQUIPPED',
      owned: 'OWNED',
      statDamage: 'Damage',
      statMelee: 'Type: Melee',
      statMag: 'Mag',
      statRange: 'Range',
      meleeNote: 'No ammo needed · Unlimited melee',
      ammoNote: (mag, res, tot) => `Ammo: ${mag} / ${res} (Total ${tot})`,
      selected: 'Equipped',
      equip: 'Equip',
      buy: (price) => `Buy · $${price}`,
      armorTitle: 'Body Armor (+50)',
      healthTitle: 'First Aid Kit (+50)',
      current: (val, max) => `Current: ${val}/${max}`,
      exitBtn: 'Exit Shop [ESC]',
    },
    clothing: {
      title: 'ANTALYA STYLE',
      subtitle: 'CLOTHING, SUITS & FASHION BOUTIQUE',
      exitAria: 'Exit Clothing Store',
      outfitsTitle: 'Outfits & Styles',
      equipped: 'WEARING',
      owned: 'OWNED',
      selected: 'Wearing',
      equip: 'Wear',
      buy: (price) => `Buy · $${price}`,
      sunglassesTitle: 'Sunglasses',
      sunglassesOn: 'Wearing Shades (Remove)',
      sunglassesOff: 'No Shades (Put On)',
      exitBtn: 'Exit Boutique [ESC]',
      outfits: {
        biker: { name: 'Night Rider', desc: 'Black leather jacket, teal tee and dark denim' },
        miami: { name: 'Antalya White', desc: 'Crisp linen blazer, coral tee and sand chinos' },
        tuxedo: { name: 'VIP Tuxedo', desc: 'Tailored black suit, white shirt and dress shoes' },
        street: { name: 'Neon Street', desc: 'Violet bomber jacket, gold tee and red kicks' },
        tactical: { name: 'Spec Ops', desc: 'Olive armored jacket and tactical combat pants' },
        gold: { name: 'Crimson Boss', desc: 'Burgundy leather jacket with gold-sole kicks' },
      },
    },
    barber: {
      title: 'ANTALYA CUTS',
      subtitle: 'BARBER SHOP, HAIR STYLING & SHAVE',
      exitAria: 'Exit Barber Shop',
      hairStyleTitle: 'Hairstyles',
      hairColorTitle: 'Hair & Beard Color',
      beardStyleTitle: 'Beard & Shave',
      equipped: 'ACTIVE',
      owned: 'UNLOCKED',
      selected: 'Applied',
      equip: 'Apply',
      buy: (price) => `Style · $${price}`,
      exitBtn: 'Exit Barber [ESC]',
      hairStyles: {
        pompadour: 'Classic Pompadour',
        buzz: 'Buzz Cut',
        fade: 'High Top Fade',
        slick: 'Slick Back',
        afro: 'Full Afro',
        bald: 'Clean Shaved',
      },
      hairColors: {
        black: 'Jet Black',
        brown: 'Chestnut Brown',
        blonde: 'Solar Blonde',
        red: 'Crimson Red',
        silver: 'Platinum Silver',
        neon: 'Antalya Teal',
      },
      beardStyles: {
        stubble: 'Designer Stubble',
        clean: 'Clean Shave',
        goatee: 'Goatee & Mustache',
        full: 'Full Beard',
      },
    },
    touch: {
      steerHint: 'Left / Right Steer',
      moveHint: 'Move',
      shop: 'Shop',
      clothing: 'Clothes',
      barber: 'Barber',
      map: 'Map',
      holster: 'Holster',
      drop: 'Drop',
      exitCar: 'Exit',
      enterCar: 'Enter Car',
      drift: 'Drift',
      nitro: 'Nitro',
      brake: 'Brake',
      reverse: 'Rev',
      gas: 'Gas',
      climb: 'Climb',
      dive: 'Dive',
      aim: 'Aim',
      sprint: 'Sprint',
      jump: 'Jump',
      hit: 'Punch',
      slash: 'Slash',
      fire: 'Fire',
    },
    engine: {
      welcomeToast: (name) => `Welcome ${name}! Enter a car [F] or head to the [G] mission marker`,
      weatherToasts: {
        sunny: 'Weather: Sunny — Dry asphalt and clear visibility!',
        rainy: 'Weather: Rainy — Reduced grip on wet roads!',
        foggy: 'Weather: Foggy — Low visibility and damp asphalt!',
      },
      timeOfDayToasts: {
        morning: 'Time of Day: Morning — Crisp Mediterranean sunrise over Antalya.',
        afternoon: 'Time of Day: Afternoon — Bright coastal sun and turquoise waters.',
        evening: 'Time of Day: Evening — Golden-violet sunset across Konyaaltı Bay.',
        night: 'Time of Day: Night — Streetlamps, stars, and city neon illuminated.',
      },
      qualityToast: (label) => `Graphics Quality: ${label}`,
      offlineToast: 'Switched to Offline (Single Player) mode.',
      apkOnlineMissingUrlToast: 'Online mode in APK requires VITE_WS_URL configured at build time. Staying in Single Player.',
      onlineConnectedToast: (room) => `Connected to Online Room (${room})!`,
      playerJoinedToast: (name) => `${name} joined Antalya!`,
      playerLeftToast: (name) => `${name} left the game.`,
      shotByPlayerToast: (name) => `${name} shot at you!`,
      cameraToast: (label) => `Camera: ${label}`,
      sprayToast: 'Spray Shop: Wanted Cleared & Car Repaired (-$200)',
      sprayPrompt: 'Police Spray Shop — Enter ($200)',
      shopPrompt: '[B] Enter Antalya Arms Gun Shop',
      clothingPrompt: '[B] Enter Antalya Style Clothing Store',
      barberPrompt: '[B] Enter Antalya Cuts Barber Shop',
      enterCarPrompt: (carLabel) => `[F] Enter ${carLabel}`,
      noWeaponToast: 'You do not own this weapon! Buy it at Antalya Arms [B].',
      holsterToast: 'Weapon holstered (Fists Mode)',
      noEquipWeaponToast: 'No weapon to equip!',
      equippedToast: (shortName) => `Equipped ${shortName}`,
      noDropWeaponToast: 'No weapon to drop.',
      droppedToast: (shortName) => `Dropped ${shortName}`,
      noAmmoToast: 'No reserve ammo! Buy more at the gun shop.',
      insufficientFundsToast: (price) => `Not enough cash! ($${price} required)`,
      boughtToast: (name) => `Purchased ${name}!`,
      buyWeaponFirstToast: 'Buy the weapon first!',
      ammoAddedToast: (shortName, pack) => `${shortName}: +${pack} rounds added`,
      armorFullToast: 'Body armor is already full!',
      armorBoughtToast: '+50 Body Armor equipped',
      healthFullToast: 'Health is already full!',
      healthBoughtToast: '+50 First Aid Kit used',
      outOfAmmoToast: 'Out of ammo! Visit Gun Shop [B].',
      stuntBonusToast: (bonus) => `Air Stunt Bonus! +$${bonus}`,
      evadedToast: (name) => `${name} evaded the police!`,
      gamepadConnectedToast: (name) => `${name} controller connected!`,
      gamepadDisconnectedToast: 'Controller disconnected.',
      outfitEquippedToast: (name) => `Wearing ${name}`,
      outfitBoughtToast: (name) => `Bought & equipped ${name}!`,
      sunglassesOnToast: 'Sunglasses equipped',
      sunglassesOffToast: 'Sunglasses removed',
      hairEquippedToast: (name) => `Hairstyle changed: ${name}`,
      hairBoughtToast: (name) => `Fresh haircut: ${name}!`,
      hairColorToast: (name) => `Hair/Beard color: ${name}`,
      beardEquippedToast: (name) => `Beard style applied: ${name}`,
      beardBoughtToast: (name) => `Fresh shave complete: ${name}!`,
    },
    gamepad: {
      title: 'PS5 DualSense / Controller',
      connected: 'Connected',
      waiting: 'Connect via USB / Bluetooth and press any button',
      hapticsOn: 'Haptics On',
      hapticsOff: 'Haptics Off',
      controlsSummary:
        'LS: Move · RS: Camera · L2/R2: Aim/Fire (Brake/Gas) · △: Car · ×: Jump/Nitro · □: Reload/Drift · R1: Weapon · L1: Holster/Horn · Touchpad: Map',
    },
    pwa: {
      installApp: 'Install App',
      installIOS: 'Install on iOS',
      iosTitle: 'Install on iPhone / iPad',
      iosStep1: '1. Tap the Share button in the Safari toolbar.',
      iosStep2: '2. Scroll down and tap "Add to Home Screen".',
      offlineBanner: 'Offline Mode — Cached game assets are in use.',
      close: 'Close',
    },
  },

  de: {
    weapons: {
      unarmed: { name: 'Unbewaffnet (Fäuste)', shortName: 'Fäuste' },
      knife: { name: 'Kampfmesser', shortName: 'Messer' },
      pistol: { name: '9mm Pistole', shortName: 'Pistole' },
      smg: { name: 'MP-7 Maschinenpistole', shortName: 'MP-7' },
      shotgun: { name: 'Schrotflinte', shortName: 'Schrot' },
      rifle: { name: 'M4 Taktikgewehr', shortName: 'M4' },
    },
    cameraModes: ['Nah', 'Weit', 'Kino'],
    weather: { sunny: 'Sonnig', rainy: 'Regnerisch', foggy: 'Neblig' },
    timeOfDay: {
      morning: 'Morgen',
      afternoon: 'Nachmittag',
      evening: 'Abend',
      night: 'Nacht',
    },
    quality: {
      high: 'Hoch',
      balanced: 'Ausgewogen',
      performance: 'Leistung',
    },
    title: {
      tagline: 'ANTALYA // OPEN DISTRICT 3D',
      settingsBtn: 'Einstellungen',
      settingsHeroBtn: 'Einstellungen',
      soundOn: 'Ton An',
      soundOff: 'Stumm',
      description:
        'Steige mit Frank bei Sonnenuntergang in Antalya auf. Klau Autos, entkomme 5-Sterne-Polizeihubschraubern, mach Rampen-Stunts und schließe 12 Story-Aufträge ab.',
      startBtn: 'Spiel Starten',
      enterHint: '[Enter] oder [Leertaste]',
      controlsLine:
        'PC: WASD Bewegung · F Ein/Aussteigen · Linksklick Schießen · Shift Sprint/Nitro · Mobil: Joystick & Kamera ziehen',
    },
    settings: {
      title: 'EINSTELLUNGEN',
      subtitle: 'THEFT AT SOLARIS // SPRACHE, KAMERA & STEUERUNG',
      languageTitle: 'Spielsprache',
      onlineTitle: 'Online-Mehrspieler',
      statusConnected: (count) => `Online • ${count} Spieler`,
      statusConnecting: 'Verbinde...',
      statusError: 'Verbindungsfehler',
      statusOffline: 'Offline',
      playerNameLabel: 'Spielername',
      roomLabel: 'Serverraum',
      playOnline: 'Online Spielen',
      disconnectOnline: 'Online Trennen',
      playersInRoom: (room) => `Spieler im Raum (${room}):`,
      youTag: '(Du)',
      sensitivityLabel: 'Maus-Empfindlichkeit',
      cameraLabel: 'Kameradistanz',
      weatherLabel: 'Wetter',
      timeOfDayLabel: 'Tageszeit',
      qualityLabel: 'Grafikqualität',
      soundOn: 'Ton An',
      soundOff: 'Ton Aus',
      touchOn: 'Touch-Steuerung An',
      touchOff: 'Touch-Steuerung Aus',
      close: 'Schließen',
    },
    hud: {
      radarLabel: 'RADAR',
      wideLabel: 'WEIT',
      openFullMap: 'Stadtkarte [TAB]',
      zoomRadar: 'Radar-Zoom',
      legendShop: 'Waffenladen',
      legendClothing: 'Mode',
      legendBarber: 'Friseur',
      legendTarget: 'Ziel',
      legendMission: 'Mission',
      legendSpray: 'Lackiererei',
      legendAirport: 'Flughafen',
      freeRoamTitle: 'Freies Spiel',
      freeRoamObjective: 'Mission starten: Zum [G]-Missionspunkt auf der Karte gehen',
      getContract: (i, t) => `NÄCHSTE MISSION (${i}/${t})`,
      evadeLabel: (pct) => `FLUCHT ${pct}%`,
      heliLabel: 'HELI',
      roadblockLabel: 'SPERRE',
      wantedLabel: 'GESUCHT',
      settingsOnline: 'Einstellungen & Online',
      onlineBadge: (count) => `ONLINE (${count})`,
      connectingBadge: 'VERBINDET',
      pauseLabel: 'Pause',
      stateDriving: 'FAHREN',
      stateAim: 'ZIELEN',
      stateOnFoot: 'ZU FUSS',
      meleeLabel: 'NAHKAMPF',
      reloadingLabel: (pct) => `LADEN ${pct}%`,
      hideChat: 'Chat ausblenden',
      showChat: (count) => `Online-Chat (${count})`,
      chatEmpty: (room) => `Raum: ${room} — Noch keine Nachrichten.`,
      chatPlaceholder: 'Nachricht schreiben...',
      sendChat: 'Senden',
      bustedWarning: 'VERHAFTUNGSGEFAHR — LAUF!',
      nitro: 'NITRO',
      damage: 'ZUSTAND',
      vehicleControls: '[F] Aussteigen · [Shift] Nitro · [Leertaste] Drift · [H] Hupe',
      planeControls: '[W/S] Schub · [Leertaste] Steigen · [Strg/Z] Sinken · [Shift] Turbo · [F] Raus',
      altitudeLabel: 'HÖHE',
      reloadBtn: '[R] Nachladen',
      holsterBtn: '[X] Wegstecken',
      dropBtn: '[G] Ablegen',
      aimHint: '[Rechtsklick / V] Zielen',
      skipCutscene: 'Überspringen [Space]',
    },
    modals: {
      paused: 'PAUSIERT',
      wasted: 'AUSSER GEFECHT',
      busted: 'VERHAFTET',
      wastedSub: 'WASTED — GESUNDHEIT AUFGEBRAUCHT',
      bustedSub: 'BUSTED — VON DER POLIZEI GEFASST',
      cash: 'Bargeld',
      completedContracts: 'Erledigte Aufträge',
      vehiclesHijacked: 'Geklaute Fahrzeuge',
      rampBonus: 'Rampen-Bonus',
      ctrlMove: 'Bewegen / Fahren',
      ctrlMoveVal: 'WASD / Pfeiltasten',
      ctrlAim: 'Zielen / Umschauen',
      ctrlAimVal: 'Rechtsklick (oder V) / Maus / Q-E',
      ctrlFire: 'Schießen / Nachladen / Waffen',
      ctrlFireVal: 'Linksklick (J) / R / 0-5',
      ctrlGear: 'Wegstecken / Ablegen / Laden',
      ctrlGearVal: 'X / G / B (Antalya Arms)',
      ctrlVehicle: 'Ein-Aussteigen / Nitro / Flug',
      ctrlVehicleVal: 'F / Shift / Leertaste-Strg',
      ctrlMisc: 'Kamera / Karte / Wetter',
      ctrlMiscVal: 'C-Taste / Tab / T-Taste',
      resume: 'Fortsetzen',
      settingsOnline: 'Einstellungen & Online',
      restart: 'Neu Starten',
      playAgain: 'Weiter',
      continueAfterWasted: 'Klinik verlassen (Weiter)',
      continueAfterBusted: 'Kaution zahlen (Weiter)',
      resetAll: 'Alles zurücksetzen',
      preservedHint: 'Waffen, Outfits, Geld (-$150 Gebühr) und Missionsfortschritt bleiben erhalten.',
    },
    map: {
      title: 'Antalya — Stadtkarte',
      subtitle: 'Waffenladen, Auftragszentrum, Lackiererei, Beydağları-Berge & Ziele',
      close: 'Schließen [TAB / ESC]',
      landmarksTitle: 'Wichtige Orte & Distanzen',
      shopTitle: 'Waffenladen (Antalya Arms)',
      shopDesc: 'Waffen, Munition & Schutzweste',
      clothingTitle: 'Bekleidung (Antalya Style)',
      clothingDesc: 'Jacken, Anzüge & Sonnenbrillen',
      barberTitle: 'Friseur (Antalya Cuts)',
      barberDesc: 'Haarschnitte, Farbe & Bartrasur',
      hubTitle: 'Auftragszentrum',
      hubDesc: 'Palmenplatz-Auftragspunkt',
      activeTargetDesc: 'Aktives Missionsziel',
      sprayTitle: 'Polizei-Lackiererei',
      sprayDesc: 'Fahndung für $200 löschen',
      pierTitle: 'Konyaaltı-Pier',
      pierDesc: 'Westküste & Lieferpunkt',
      airportTitle: 'Antalya Flughafen',
      airportDesc: 'Süd-Autobahn, 236m Startbahn & fliegbare Jets',
      legendPlayer: 'Spieler (Position & Richtung)',
      legendPolice: 'Polizeistreife',
      legendGang: 'Gang-Ziele',
    },
    shop: {
      subtitle: 'WAFFEN, MUNITION & AUSRÜSTUNG',
      exitAria: 'Laden verlassen',
      equipped: 'AUSGERÜSTET',
      owned: 'IM BESITZ',
      statDamage: 'Schaden',
      statMelee: 'Typ: Nahkampf',
      statMag: 'Magazin',
      statRange: 'Reichweite',
      meleeNote: 'Keine Munition nötig · Unbegrenzter Nahkampf',
      ammoNote: (mag, res, tot) => `Munition: ${mag} / ${res} (Gesamt ${tot})`,
      selected: 'Aktiv',
      equip: 'Ausrüsten',
      buy: (price) => `Kaufen · $${price}`,
      armorTitle: 'Schutzweste (+50)',
      healthTitle: 'Erste-Hilfe-Set (+50)',
      current: (val, max) => `Aktuell: ${val}/${max}`,
      exitBtn: 'Laden Verlassen [ESC]',
    },
    clothing: {
      title: 'ANTALYA STYLE',
      subtitle: 'MODE, ANZÜGE & ACCESSOIRE-BOUTIQUE',
      exitAria: 'Boutique verlassen',
      outfitsTitle: 'Outfits & Stile',
      equipped: 'GETRAGEN',
      owned: 'IM BESITZ',
      selected: 'Aktiv',
      equip: 'Anziehen',
      buy: (price) => `Kaufen · $${price}`,
      sunglassesTitle: 'Sonnenbrille',
      sunglassesOn: 'Brille Auf (Absetzen)',
      sunglassesOff: 'Keine Brille (Aufsetzen)',
      exitBtn: 'Boutique Verlassen [ESC]',
      outfits: {
        biker: { name: 'Night Rider', desc: 'Schwarze Lederjacke, Petrol-Shirt & Denim' },
        miami: { name: 'Antalya Weiß', desc: 'Weißes Sakko, Korallen-Shirt & Beige-Hose' },
        tuxedo: { name: 'VIP-Smoking', desc: 'Schwarzer Anzug, weißes Hemd & Lackschuhe' },
        street: { name: 'Neon-Street', desc: 'Violette Bomberjacke & Gold-Shirt' },
        tactical: { name: 'Taktik-Ops', desc: 'Olivgrüne Einsatzjacke & Kampfhose' },
        gold: { name: 'Boss Bordeaux', desc: 'Weinrote Lederjacke & Goldsohlen' },
      },
    },
    barber: {
      title: 'ANTALYA CUTS',
      subtitle: 'FRISEURSALON, HAARSTYLING & RASUR',
      exitAria: 'Friseur verlassen',
      hairStyleTitle: 'Frisuren',
      hairColorTitle: 'Haar- & Bartfarbe',
      beardStyleTitle: 'Bart & Rasur',
      equipped: 'AKTIV',
      owned: 'FREI',
      selected: 'Aktiv',
      equip: 'Anwenden',
      buy: (price) => `Schneiden · $${price}`,
      exitBtn: 'Friseur Verlassen [ESC]',
      hairStyles: {
        pompadour: 'Klassik-Pompadour',
        buzz: 'Kurzhaarschnitt',
        fade: 'Box Fade',
        slick: 'Zurückgekämmt',
        afro: 'Voller Afro',
        bald: 'Glattrasiert',
      },
      hairColors: {
        black: 'Tiefschwarz',
        brown: 'Kastanienbraun',
        blonde: 'Sonnenblond',
        red: 'Feuerrot',
        silver: 'Platin-Silber',
        neon: 'Antalya-Türkis',
      },
      beardStyles: {
        stubble: 'Dreitagebart',
        clean: 'Glattrasur',
        goatee: 'Spitzbart',
        full: 'Vollbart',
      },
    },
    touch: {
      steerHint: 'Links / Rechts Lenken',
      moveHint: 'Bewegen',
      shop: 'Laden',
      clothing: 'Kleidung',
      barber: 'Friseur',
      map: 'Karte',
      holster: 'Holster',
      drop: 'Ablegen',
      exitCar: 'Raus',
      enterCar: 'Einsteigen',
      drift: 'Drift',
      nitro: 'Nitro',
      brake: 'Bremse',
      reverse: 'Rück',
      gas: 'Gas',
      climb: 'Steigen',
      dive: 'Sinken',
      aim: 'Zielen',
      sprint: 'Sprint',
      jump: 'Springen',
      hit: 'Schlag',
      slash: 'Hieb',
      fire: 'Feuer',
    },
    engine: {
      welcomeToast: (name) => `Willkommen ${name}! Steig ein [F] oder geh zum [G]-Missionspunkt`,
      weatherToasts: {
        sunny: 'Wetter: Sonnig — Trockener Asphalt und klare Sicht!',
        rainy: 'Wetter: Regnerisch — Weniger Haftung auf nasser Straße!',
        foggy: 'Wetter: Neblig — Geringere Sicht und feuchter Boden!',
      },
      timeOfDayToasts: {
        morning: 'Tageszeit: Morgen — Klarer Mittelmeer-Sonnenaufgang über Antalya.',
        afternoon: 'Tageszeit: Nachmittag — Helle Küstensonne und türkisblaues Meer.',
        evening: 'Tageszeit: Abend — Goldvioletter Sonnenuntergang über Konyaaltı.',
        night: 'Tageszeit: Nacht — Straßenlaternen, Sterne und Stadtlichter aktiv.',
      },
      qualityToast: (label) => `Grafikqualität: ${label}`,
      offlineToast: 'In den Offline-Modus (Einzelspieler) gewechselt.',
      apkOnlineMissingUrlToast: 'Für den APK-Onlinemodus muss VITE_WS_URL konfiguriert sein. Einzelspieler bleibt aktiv.',
      onlineConnectedToast: (room) => `Mit Online-Raum verbunden (${room})!`,
      playerJoinedToast: (name) => `${name} ist Antalya beigetreten!`,
      playerLeftToast: (name) => `${name} hat das Spiel verlassen.`,
      shotByPlayerToast: (name) => `${name} hat auf dich geschossen!`,
      cameraToast: (label) => `Kamera: ${label}`,
      sprayToast: 'Lackiererei: Fahndung gelöscht & Wagen repariert (-$200)',
      sprayPrompt: 'Polizei-Lackiererei — Hineinfahren ($200)',
      shopPrompt: '[B] Antalya Arms Waffenladen betreten',
      clothingPrompt: '[B] Antalya Style Modeboutique betreten',
      barberPrompt: '[B] Antalya Cuts Friseursalon betreten',
      enterCarPrompt: (carLabel) => `[F] In ${carLabel} einsteigen`,
      noWeaponToast: 'Diese Waffe gehört dir nicht! Kauf sie bei Antalya Arms [B].',
      holsterToast: 'Waffe weggesteckt (Faust-Modus)',
      noEquipWeaponToast: 'Keine Waffe zum Ausrüsten!',
      equippedToast: (shortName) => `${shortName} ausgerüstet`,
      noDropWeaponToast: 'Keine Waffe zum Ablegen.',
      droppedToast: (shortName) => `${shortName} abgelegt`,
      noAmmoToast: 'Keine Reservemunition! Kauf welche im Waffenladen.',
      insufficientFundsToast: (price) => `Nicht genug Geld! ($${price} benötigt)`,
      boughtToast: (name) => `${name} gekauft!`,
      buyWeaponFirstToast: 'Kaufe zuerst die Waffe!',
      ammoAddedToast: (shortName, pack) => `${shortName}: +${pack} Schuss hinzugefügt`,
      armorFullToast: 'Schutzweste ist bereits voll!',
      armorBoughtToast: '+50 Schutzweste angelegt',
      healthFullToast: 'Gesundheit ist bereits voll!',
      healthBoughtToast: '+50 Erste-Hilfe-Set verwendet',
      outOfAmmoToast: 'Keine Munition! Besuche Waffenladen [B].',
      stuntBonusToast: (bonus) => `Stunt-Bonus! +$${bonus}`,
      evadedToast: (name) => `${name} hat die Polizei abgehängt!`,
      gamepadConnectedToast: (name) => `${name}-Controller verbunden!`,
      gamepadDisconnectedToast: 'Controller getrennt.',
      outfitEquippedToast: (name) => `Outfit angelegt: ${name}`,
      outfitBoughtToast: (name) => `${name} gekauft und angezogen!`,
      sunglassesOnToast: 'Sonnenbrille aufgesetzt',
      sunglassesOffToast: 'Sonnenbrille abgesetzt',
      hairEquippedToast: (name) => `Frisur geändert: ${name}`,
      hairBoughtToast: (name) => `Neuer Haarschnitt: ${name}!`,
      hairColorToast: (name) => `Haar-/Bartfarbe: ${name}`,
      beardEquippedToast: (name) => `Bartstil: ${name}`,
      beardBoughtToast: (name) => `Frische Rasur: ${name}!`,
    },
    gamepad: {
      title: 'PS5 DualSense / Controller',
      connected: 'Verbunden',
      waiting: 'Per USB / Bluetooth verbinden und Taste drücken',
      hapticsOn: 'Vibration An',
      hapticsOff: 'Vibration Aus',
      controlsSummary:
        'LS: Bewegen · RS: Kamera · L2/R2: Zielen/Feuer (Bremse/Gas) · △: Auto · ×: Sprung/Nitro · □: Laden/Drift · R1: Waffe · L1: Holster/Hupe · Touchpad: Karte',
    },
    pwa: {
      installApp: 'App installieren',
      installIOS: 'Auf iOS installieren',
      iosTitle: 'Auf iPhone / iPad installieren',
      iosStep1: '1. Tippe in Safari auf das Teilen-Symbol.',
      iosStep2: '2. Scrolle nach unten und tippe auf "Zum Home-Bildschirm".',
      offlineBanner: 'Offline-Modus — Zwischengespeicherte Spieldaten aktiv.',
      close: 'Schließen',
    },
  },

  ru: {
    weapons: {
      unarmed: { name: 'Без оружия (Кулаки)', shortName: 'Кулаки' },
      knife: { name: 'Боевой нож', shortName: 'Нож' },
      pistol: { name: 'Пистолет 9мм', shortName: 'Пистолет' },
      smg: { name: 'Пистолет-пулемёт MP-7', shortName: 'MP-7' },
      shotgun: { name: 'Дробовик', shortName: 'Дробовик' },
      rifle: { name: 'Тактическая винтовка M4', shortName: 'M4' },
    },
    cameraModes: ['Близко', 'Широко', 'Кино'],
    weather: { sunny: 'Ясно', rainy: 'Дождь', foggy: 'Туман' },
    timeOfDay: {
      morning: 'Утро',
      afternoon: 'День',
      evening: 'Вечер',
      night: 'Ночь',
    },
    quality: {
      high: 'Высокое',
      balanced: 'Баланс',
      performance: 'Скорость',
    },
    title: {
      tagline: 'ANTALYA // OPEN DISTRICT 3D',
      settingsBtn: 'Настройки',
      settingsHeroBtn: 'Настройки',
      soundOn: 'Звук Вкл',
      soundOff: 'Без звука',
      description:
        'Покоряй улицы Антальи на закате вместе с Фрэнком. Угоняй авто, уходи от полицейских вертолётов на 5 звёздах, прыгай с трамплинов и выполни 12 сюжетных миссий.',
      startBtn: 'Начать игру',
      enterHint: '[Enter] или [Пробел]',
      controlsLine:
        'ПК: WASD Движение · F Сесть/Выйти · ЛКМ Огонь · Shift Бег/Нитро · Моб.: Джойстик и вращение камеры',
    },
    settings: {
      title: 'НАСТРОЙКИ',
      subtitle: 'THEFT AT SOLARIS // ЯЗЫК, КАМЕРА И УПРАВЛЕНИЕ',
      languageTitle: 'Язык игры',
      onlineTitle: 'Сетевая игра (Онлайн)',
      statusConnected: (count) => `В сети • ${count} игр.`,
      statusConnecting: 'Подключение...',
      statusError: 'Ошибка связи',
      statusOffline: 'Офлайн',
      playerNameLabel: 'Имя игрока',
      roomLabel: 'Комната сервера',
      playOnline: 'Играть онлайн',
      disconnectOnline: 'Отключиться',
      playersInRoom: (room) => `Игроки в комнате (${room}):`,
      youTag: '(Вы)',
      sensitivityLabel: 'Чувствительность мыши',
      cameraLabel: 'Дистанция камеры',
      weatherLabel: 'Погода',
      timeOfDayLabel: 'Время суток',
      qualityLabel: 'Качество графики',
      soundOn: 'Звук Вкл',
      soundOff: 'Звук Выкл',
      touchOn: 'Сенсор. упр. Вкл',
      touchOff: 'Сенсор. упр. Выкл',
      close: 'Закрыть',
    },
    hud: {
      radarLabel: 'РАДАР',
      wideLabel: 'ОБЗОР',
      openFullMap: 'Карта города [TAB]',
      zoomRadar: 'Масштаб радара',
      legendShop: 'Оружейная',
      legendClothing: 'Одежда',
      legendBarber: 'Барбер',
      legendTarget: 'Цель',
      legendMission: 'Миссия',
      legendSpray: 'Покраска',
      legendAirport: 'Аэропорт',
      freeRoamTitle: 'Свободный режим',
      freeRoamObjective: 'Начать миссию: идите к точке [G] на карте',
      getContract: (i, t) => `СЛЕДУЮЩАЯ МИССИЯ (${i}/${t})`,
      evadeLabel: (pct) => `УХОД ${pct}%`,
      heliLabel: 'ВЕРТОЛЁТ',
      roadblockLabel: 'БЛОКПОСТ',
      wantedLabel: 'РОЗЫСК',
      settingsOnline: 'Настройки / Онлайн',
      onlineBadge: (count) => `ОНЛАЙН (${count})`,
      connectingBadge: 'ВХОД...',
      pauseLabel: 'Пауза',
      stateDriving: 'ЗА РУЛЁМ',
      stateAim: 'ПРИЦЕЛ',
      stateOnFoot: 'ПЕШКОМ',
      meleeLabel: 'БЛИЖН.',
      reloadingLabel: (pct) => `ЗАРЯДКА ${pct}%`,
      hideChat: 'Скрыть чат',
      showChat: (count) => `Онлайн-чат (${count})`,
      chatEmpty: (room) => `Комната: ${room} — Сообщений пока нет.`,
      chatPlaceholder: 'Написать сообщение...',
      sendChat: 'Отправить',
      bustedWarning: 'РИСК АРЕСТА — БЕГИТЕ!',
      nitro: 'НИТРО',
      damage: 'ПРОЧН.',
      vehicleControls: '[F] Выйти · [Shift] Нитро · [Пробел] Дрифт · [H] Сигнал',
      planeControls: '[W/S] Тяга · [Пробел] Вверх · [Ctrl/Z] Вниз · [Shift] Форсаж · [F] Выйти',
      altitudeLabel: 'ВЫС.',
      reloadBtn: '[R] Перезарядка',
      holsterBtn: '[X] Убрать',
      dropBtn: '[G] Бросить',
      aimHint: '[ПКМ / V] Прицел',
      skipCutscene: 'Пропустить [Space]',
    },
    modals: {
      paused: 'ПАУЗА',
      wasted: 'ПОТРАЧЕНО',
      busted: 'АРЕСТОВАН',
      wastedSub: 'WASTED — ЗДОРОВЬЕ НА НУЛЕ',
      bustedSub: 'BUSTED — ЗАДЕРЖАН ПОЛИЦИЕЙ',
      cash: 'Наличные',
      completedContracts: 'Выполнено миссий',
      vehiclesHijacked: 'Угнано машин',
      rampBonus: 'Бонус за прыжки',
      ctrlMove: 'Движение / Вождение',
      ctrlMoveVal: 'WASD / Стрелки',
      ctrlAim: 'Прицел / Обзор',
      ctrlAimVal: 'ПКМ (или V) / Мышь / Q-E',
      ctrlFire: 'Огонь / Зарядка / Оружие',
      ctrlFireVal: 'ЛКМ (J) / R / 0-5',
      ctrlGear: 'Кобура / Бросить / Магазин',
      ctrlGearVal: 'X / G / B (Antalya Arms)',
      ctrlVehicle: 'Сесть-Выйти / Нитро / Полёт',
      ctrlVehicleVal: 'F / Shift / Пробел-Ctrl',
      ctrlMisc: 'Камера / Карта / Погода',
      ctrlMiscVal: 'C / Tab / T',
      resume: 'Продолжить',
      settingsOnline: 'Настройки / Онлайн',
      restart: 'Начать заново',
      playAgain: 'Продолжить',
      continueAfterWasted: 'Выйти из больницы (Продолжить)',
      continueAfterBusted: 'Внести залог (Продолжить)',
      resetAll: 'Сбросить прогресс',
      preservedHint: 'Оружие, одежда, деньги (-$150) и прогресс миссий сохраняются.',
    },
    map: {
      title: 'Анталья — Карта города',
      subtitle: 'Оружейная, Центр миссий, Покраска, Горы Бейдаглары и цели',
      close: 'Закрыть [TAB / ESC]',
      landmarksTitle: 'Важные точки и дистанции',
      shopTitle: 'Оружейная (Antalya Arms)',
      shopDesc: 'Оружие, патроны и бронежилет',
      clothingTitle: 'Одежда (Antalya Style)',
      clothingDesc: 'Куртки, костюмы и очки',
      barberTitle: 'Барбершоп (Antalya Cuts)',
      barberDesc: 'Стрижка, покраска и борода',
      hubTitle: 'Центр миссий',
      hubDesc: 'Точка контрактов на Пальмовой площади',
      activeTargetDesc: 'Текущая цель миссии',
      sprayTitle: 'Полицейская покраска',
      sprayDesc: 'Сброс розыска за $200',
      pierTitle: 'Пирс Коньяалты',
      pierDesc: 'Западный берег и точка доставки',
      airportTitle: 'Аэропорт Анталья',
      airportDesc: 'Южное шоссе, полоса 236м и управляемые самолёты',
      legendPlayer: 'Игрок (Позиция и курс)',
      legendPolice: 'Патруль полиции',
      legendGang: 'Цели банд',
    },
    shop: {
      subtitle: 'ОРУЖИЕ, ПАТРОНЫ И СНАРЯЖЕНИЕ',
      exitAria: 'Выйти из магазина',
      equipped: 'В РУКАХ',
      owned: 'КУПЛЕНО',
      statDamage: 'Урон',
      statMelee: 'Тип: Ближн.',
      statMag: 'Магазин',
      statRange: 'Дальн.',
      meleeNote: 'Патроны не нужны · Ближний бой',
      ammoNote: (mag, res, tot) => `Патроны: ${mag} / ${res} (Всего ${tot})`,
      selected: 'Выбрано',
      equip: 'Взять',
      buy: (price) => `Купить · $${price}`,
      armorTitle: 'Бронежилет (+50)',
      healthTitle: 'Аптечка (+50)',
      current: (val, max) => `Сейчас: ${val}/${max}`,
      exitBtn: 'Выйти из магазина [ESC]',
    },
    clothing: {
      title: 'ANTALYA STYLE',
      subtitle: 'БУТИК ОДЕЖДЫ, КОСТЮМОВ И АКСЕССУАРОВ',
      exitAria: 'Выйти из бутика',
      outfitsTitle: 'Комплекты одежды',
      equipped: 'НАДЕТО',
      owned: 'КУПЛЕНО',
      selected: 'Надето',
      equip: 'Надеть',
      buy: (price) => `Купить · $${price}`,
      sunglassesTitle: 'Солнцезащитные очки',
      sunglassesOn: 'Очки надеты (Снять)',
      sunglassesOff: 'Без очков (Надеть)',
      exitBtn: 'Выйти из бутика [ESC]',
      outfits: {
        biker: { name: 'Ночной гонщик', desc: 'Чёрная косуха, бирюзовая майка и джинсы' },
        miami: { name: 'Белая Анталья', desc: 'Белый пиджак, коралловая футболка и брюки' },
        tuxedo: { name: 'VIP Смокинг', desc: 'Строгий чёрный костюм, белая сорочка и туфли' },
        street: { name: 'Неоновый стиль', desc: 'Фиолетовый бомбер и золотая футболка' },
        tactical: { name: 'Тактик Спецназ', desc: 'Оливковая куртка и тактические штаны' },
        gold: { name: 'Бордовый Босс', desc: 'Бордовая кожанка и золотая подошва' },
      },
    },
    barber: {
      title: 'ANTALYA CUTS',
      subtitle: 'БАРБЕРШОП, СТРИЖКА И БРИТЬЁ БОРОДЫ',
      exitAria: 'Выйти из барбершопа',
      hairStyleTitle: 'Причёски',
      hairColorTitle: 'Цвет волос и бороды',
      beardStyleTitle: 'Борода и бритьё',
      equipped: 'АКТИВНО',
      owned: 'ДОСТУПНО',
      selected: 'Применено',
      equip: 'Выбрать',
      buy: (price) => `Подстричь · $${price}`,
      exitBtn: 'Выйти из барбершопа [ESC]',
      hairStyles: {
        pompadour: 'Классик Помпадур',
        buzz: 'Короткий ёжик',
        fade: 'Бокс Фейд',
        slick: 'Зачёс назад',
        afro: 'Объёмное афро',
        bald: 'Налысо',
      },
      hairColors: {
        black: 'Чёрный',
        brown: 'Каштановый',
        blonde: 'Солнечный блонд',
        red: 'Рыжий',
        silver: 'Серебро',
        neon: 'Средиземн. бирюза',
      },
      beardStyles: {
        stubble: 'Щетина',
        clean: 'Гладкое бритьё',
        goatee: 'Эспаньолка и усы',
        full: 'Густая борода',
      },
    },
    touch: {
      steerHint: 'Руль Влево / Вправо',
      moveHint: 'Движение',
      shop: 'Магазин',
      clothing: 'Одежда',
      barber: 'Барбер',
      map: 'Карта',
      holster: 'Убрать',
      drop: 'Бросить',
      exitCar: 'Выйти',
      enterCar: 'Сесть в авто',
      drift: 'Дрифт',
      nitro: 'Нитро',
      brake: 'Тормоз',
      reverse: 'Назад',
      gas: 'Газ',
      climb: 'Вверх',
      dive: 'Вниз',
      aim: 'Прицел',
      sprint: 'Бег',
      jump: 'Прыжок',
      hit: 'Удар',
      slash: 'Резать',
      fire: 'Огонь',
    },
    engine: {
      welcomeToast: (name) => `Добро пожаловать, ${name}! Садись в авто [F] или иди к точке [G]`,
      weatherToasts: {
        sunny: 'Погода: Ясно — Сухой асфальт и отличная видимость!',
        rainy: 'Погода: Дождь — Сцепление на мокрой дороге снижено!',
        foggy: 'Погода: Туман — Видимость снижена, дорога влажная!',
      },
      timeOfDayToasts: {
        morning: 'Время суток: Утро — Свежий средиземноморский рассвет над Антальей.',
        afternoon: 'Время суток: День — Яркое южное солнце и бирюзовое море.',
        evening: 'Время суток: Вечер — Багряно-золотой закат над заливом Коньяалты.',
        night: 'Время суток: Ночь — Зажглись фонари, звёзды и неоновые вывески.',
      },
      qualityToast: (label) => `Качество графики: ${label}`,
      offlineToast: 'Переключено в офлайн-режим (одиночная игра).',
      apkOnlineMissingUrlToast: 'Для онлайн-режима в APK нужен VITE_WS_URL. Продолжение в одиночном режиме.',
      onlineConnectedToast: (room) => `Подключено к онлайн-комнате (${room})!`,
      playerJoinedToast: (name) => `${name} прибыл в Анталью!`,
      playerLeftToast: (name) => `${name} покинул игру.`,
      shotByPlayerToast: (name) => `${name} стреляет в вас!`,
      cameraToast: (label) => `Камера: ${label}`,
      sprayToast: 'Покраска: Розыск снят и авто отремонтировано (-$200)',
      sprayPrompt: 'Автопокраска — Въехать ($200)',
      shopPrompt: '[B] Войти в оружейный магазин Antalya Arms',
      clothingPrompt: '[B] Войти в магазин одежды Antalya Style',
      barberPrompt: '[B] Войти в барбершоп Antalya Cuts',
      enterCarPrompt: (carLabel) => `[F] Сесть в ${carLabel}`,
      noWeaponToast: 'У вас нет этого оружия! Купите его в Antalya Arms [B].',
      holsterToast: 'Оружие убрано (Режим кулаков)',
      noEquipWeaponToast: 'Нет оружия для экипировки!',
      equippedToast: (shortName) => `Выбрано: ${shortName}`,
      noDropWeaponToast: 'Нечего выбрасывать.',
      droppedToast: (shortName) => `Выброшено: ${shortName}`,
      noAmmoToast: 'Нет запасных патронов! Купите в оружейной.',
      insufficientFundsToast: (price) => `Недостаточно денег! (Нужно $${price})`,
      boughtToast: (name) => `Куплено: ${name}!`,
      buyWeaponFirstToast: 'Сначала купите оружие!',
      ammoAddedToast: (shortName, pack) => `${shortName}: +${pack} патр. добавлено`,
      armorFullToast: 'Бронежилет уже полон!',
      armorBoughtToast: '+50 к бронежилету',
      healthFullToast: 'Здоровье уже полное!',
      healthBoughtToast: '+50 здоровья (Аптечка)',
      outOfAmmoToast: 'Кончились патроны! Зайдите в магазин [B].',
      stuntBonusToast: (bonus) => `Бонус за трюк! +$${bonus}`,
      evadedToast: (name) => `${name} ушёл от погони полиции!`,
      gamepadConnectedToast: (name) => `Контроллер ${name} подключён!`,
      gamepadDisconnectedToast: 'Контроллер отключён.',
      outfitEquippedToast: (name) => `Надето: ${name}`,
      outfitBoughtToast: (name) => `Куплено и надето: ${name}!`,
      sunglassesOnToast: 'Очки надеты',
      sunglassesOffToast: 'Очки сняты',
      hairEquippedToast: (name) => `Причёска: ${name}`,
      hairBoughtToast: (name) => `Новая стрижка: ${name}!`,
      hairColorToast: (name) => `Цвет волос/бороды: ${name}`,
      beardEquippedToast: (name) => `Стиль бороды: ${name}`,
      beardBoughtToast: (name) => `Новое бритьё: ${name}!`,
    },
    gamepad: {
      title: 'PS5 DualSense / Геймпад',
      connected: 'Подключён',
      waiting: 'Подключите по USB / Bluetooth и нажмите любую кнопку',
      hapticsOn: 'Вибрация Вкл',
      hapticsOff: 'Вибрация Выкл',
      controlsSummary:
        'LS: Движение · RS: Камера · L2/R2: Прицел/Огонь (Тормоз/Газ) · △: Авто · ×: Прыжок/Нитро · □: Зарядка/Дрифт · R1: Оружие · L1: Кобура/Сигнал · Touchpad: Карта',
    },
    pwa: {
      installApp: 'Установить игру',
      installIOS: 'Установить на iOS',
      iosTitle: 'Установка на iPhone / iPad',
      iosStep1: '1. Нажмите кнопку «Поделиться» в панели Safari.',
      iosStep2: '2. Выберите «На экран «Домой»».',
      offlineBanner: 'Офлайн-режим — Используются кэшированные данные игры.',
      close: 'Закрыть',
    },
  },

  ja: {
    weapons: {
      unarmed: { name: '素手（パンチ）', shortName: '素手' },
      knife: { name: 'コンバットナイフ', shortName: 'ナイフ' },
      pistol: { name: '9mm ピストル', shortName: 'ピストル' },
      smg: { name: 'MP-7 サブマシンガン', shortName: 'MP-7' },
      shotgun: { name: 'ポンプショットガン', shortName: 'ショットガン' },
      rifle: { name: 'M4 タクティカルライフル', shortName: 'M4' },
    },
    cameraModes: ['近距離', '広角', 'シネマ'],
    weather: { sunny: '晴れ', rainy: '雨', foggy: '霧' },
    timeOfDay: {
      morning: '朝',
      afternoon: '昼',
      evening: '夕方',
      night: '夜',
    },
    quality: {
      high: '高画質',
      balanced: 'バランス',
      performance: '軽量',
    },
    title: {
      tagline: 'ANTALYA // OPEN DISTRICT 3D',
      settingsBtn: '設定',
      settingsHeroBtn: '設定',
      soundOn: 'サウンド ON',
      soundOff: 'ミュート',
      description:
        'フランクと共に夕暮れのアンタルヤを駆け上がれ。車やジェット機を奪い、5つ星の警察ヘリを振り切り、ランプスタントを決めて全12のミッションを制覇しよう。',
      startBtn: 'ゲーム開始',
      enterHint: '[Enter] または [Space]',
      controlsLine:
        'PC: WASD 移動 · F 乗降 · 左クリック 射撃 · Shift ダッシュ/ニトロ · モバイル: 画面スティック & スワイプ視点',
    },
    settings: {
      title: '設定',
      subtitle: 'THEFT AT SOLARIS // 言語・カメラ・操作設定',
      languageTitle: 'ゲーム言語',
      onlineTitle: 'オンラインマルチプレイ',
      statusConnected: (count) => `オンライン • ${count}人`,
      statusConnecting: '接続中...',
      statusError: '接続エラー',
      statusOffline: 'オフライン',
      playerNameLabel: 'プレイヤー名',
      roomLabel: 'サーバールーム',
      playOnline: 'オンライン接続',
      disconnectOnline: '切断する',
      playersInRoom: (room) => `ルーム内のプレイヤー (${room}):`,
      youTag: '(あなた)',
      sensitivityLabel: 'マウス感度',
      cameraLabel: 'カメラ距離',
      weatherLabel: '天候',
      timeOfDayLabel: '時間帯',
      qualityLabel: 'グラフィック品質',
      soundOn: 'サウンド ON',
      soundOff: 'サウンド OFF',
      touchOn: 'タッチ操作 ON',
      touchOff: 'タッチ操作 OFF',
      close: '閉じる',
    },
    hud: {
      radarLabel: 'レーダー',
      wideLabel: '広域',
      openFullMap: '全体マップ [TAB]',
      zoomRadar: 'レーダー切替',
      legendShop: '武器屋',
      legendClothing: '服屋',
      legendBarber: '理髪店',
      legendTarget: '目標',
      legendMission: 'ミッション',
      legendSpray: '塗装屋',
      legendAirport: '空港',
      freeRoamTitle: 'フリーローム',
      freeRoamObjective: 'ミッション開始：マップの [G] マーカーへ向かう',
      getContract: (i, t) => `次のミッション (${i}/${t})`,
      evadeLabel: (pct) => `逃走中 ${pct}%`,
      heliLabel: 'ヘリ',
      roadblockLabel: '検問',
      wantedLabel: '手配度',
      settingsOnline: '設定 / オンライン',
      onlineBadge: (count) => `オンライン (${count})`,
      connectingBadge: '接続中',
      pauseLabel: '一時停止',
      stateDriving: '操縦中',
      stateAim: 'エイム',
      stateOnFoot: '徒歩',
      meleeLabel: '近接',
      reloadingLabel: (pct) => `リロード ${pct}%`,
      hideChat: 'チャットを隠す',
      showChat: (count) => `チャット (${count})`,
      chatEmpty: (room) => `ルーム: ${room} — メッセージはまだありません。`,
      chatPlaceholder: 'メッセージを入力...',
      sendChat: '送信',
      bustedWarning: '逮捕の危険 — 逃げろ！',
      nitro: 'ニトロ',
      damage: '耐久',
      vehicleControls: '[F] 降車 · [Shift] ニトロ · [Space] ドリフト · [H] クラクション',
      planeControls: '[W/S] 推力 · [Space] 上昇 · [Ctrl/Z] 降下 · [Shift] ブースト · [F] 降りる',
      altitudeLabel: '高度',
      reloadBtn: '[R] リロード',
      holsterBtn: '[X] しまう',
      dropBtn: '[G] 捨てる',
      aimHint: '[右クリック / V] エイム',
      skipCutscene: 'スキップ [Space]',
    },
    modals: {
      paused: '一時停止',
      wasted: 'WASTED（ダウン）',
      busted: 'BUSTED（逮捕）',
      wastedSub: 'WASTED — 体力が尽きた',
      bustedSub: 'BUSTED — 警察に拘束された',
      cash: '所持金',
      completedContracts: '完了した契約',
      vehiclesHijacked: '奪った乗り物',
      rampBonus: 'スタント報酬',
      ctrlMove: '移動 / 操縦',
      ctrlMoveVal: 'WASD / 矢印キー',
      ctrlAim: 'エイム / 周囲を見る',
      ctrlAimVal: '右クリック (または V) / マウス / Q-E',
      ctrlFire: '射撃 / リロード / 武器切替',
      ctrlFireVal: '左クリック (J) / R / 0-5',
      ctrlGear: '収納 / 投棄 / 武器ショップ',
      ctrlGearVal: 'X / G / B (Antalya Arms)',
      ctrlVehicle: '乗降 / ニトロ / 飛行制御',
      ctrlVehicleVal: 'F / Shift / Space-Ctrl',
      ctrlMisc: 'カメラ / マップ / 天気',
      ctrlMiscVal: 'C キー / Tab / T キー',
      resume: 'ゲームに戻る',
      settingsOnline: '設定 / オンライン',
      restart: '最初からやり直す',
      playAgain: '続ける',
      continueAfterWasted: '退院して続ける',
      continueAfterBusted: '保釈金を払って続ける',
      resetAll: 'データをリセット',
      preservedHint: '武器・衣装・所持金（費用$150のみ）・ミッション進行度は保持されます。',
    },
    map: {
      title: 'アンタルヤ — シティマップ',
      subtitle: '武器屋、ミッション拠点、塗装屋、ベイ山脈、現在目標',
      close: '閉じる [TAB / ESC]',
      landmarksTitle: '主要スポットと距離',
      shopTitle: '武器屋 (Antalya Arms)',
      shopDesc: '武器・弾薬・防弾ベスト',
      clothingTitle: 'ブティック (Antalya Style)',
      clothingDesc: 'ジャケット・スーツ・サングラス',
      barberTitle: '理髪店 (Antalya Cuts)',
      barberDesc: 'ヘアスタイル・カラー・ヒゲ',
      hubTitle: 'ミッション拠点',
      hubDesc: 'パーム広場の契約スポット',
      activeTargetDesc: '進行中のミッション目標',
      sprayTitle: '塗装屋 (Pay-n-Spray)',
      sprayDesc: '$200で手配度解除＆修理',
      pierTitle: 'コンヤアルトゥ桟橋',
      pierDesc: '西海岸＆配達ポイント',
      airportTitle: 'アンタルヤ国際空港',
      airportDesc: '南部高速の先、236m滑走路・操縦可能なジェット機',
      legendPlayer: 'プレイヤー（現在位置と向き）',
      legendPolice: '警察パトロール',
      legendGang: 'ギャング目標',
    },
    shop: {
      subtitle: '武器・弾薬・タクティカルギア',
      exitAria: '店を出る',
      equipped: '装備中',
      owned: '所持済み',
      statDamage: '威力',
      statMelee: '種別: 近接',
      statMag: '装弾数',
      statRange: '射程',
      meleeNote: '弾薬不要 · 無制限に使用可能',
      ammoNote: (mag, res, tot) => `弾薬: ${mag} / ${res} (合計 ${tot})`,
      selected: '装備中',
      equip: '装備する',
      buy: (price) => `購入 · $${price}`,
      armorTitle: 'ボディアーマー (+50)',
      healthTitle: '救急キット (+50)',
      current: (val, max) => `現在: ${val}/${max}`,
      exitBtn: '店を出る [ESC]',
    },
    clothing: {
      title: 'ANTALYA STYLE',
      subtitle: 'ファッション・スーツ・アクセサリー',
      exitAria: 'ブティックを出る',
      outfitsTitle: 'コーディネート',
      equipped: '着用中',
      owned: '所持済み',
      selected: '着用中',
      equip: '着替える',
      buy: (price) => `購入 · $${price}`,
      sunglassesTitle: 'サングラス',
      sunglassesOn: '着用中（外す）',
      sunglassesOff: '未着用（かける）',
      exitBtn: 'ブティックを出る [ESC]',
      outfits: {
        biker: { name: 'ナイトライダー', desc: '黒革ジャケット、ティールTシャツ、ダークデニム' },
        miami: { name: 'アンタルヤホワイト', desc: '白リネンジャケット、コーラルTシャツ、チノパン' },
        tuxedo: { name: 'VIP タキシード', desc: 'テーラード黒スーツ、白シャツ、革靴' },
        street: { name: 'ネオンストリート', desc: 'パープルジャケット、ゴールドT＆レッドスニーカー' },
        tactical: { name: 'タクティカル Ops', desc: 'オリーブ装甲ジャケット＆コンバットパンツ' },
        gold: { name: 'クリムゾンボス', desc: 'バーガンディ革ジャケット＆ゴールドソール' },
      },
    },
    barber: {
      title: 'ANTALYA CUTS',
      subtitle: 'バーバー・ヘアカット＆シェービング',
      exitAria: '理髪店を出る',
      hairStyleTitle: 'ヘアスタイル',
      hairColorTitle: '髪＆ヒゲの色',
      beardStyleTitle: 'ヒゲのスタイル',
      equipped: '適用中',
      owned: '解放済み',
      selected: '適用中',
      equip: '変更する',
      buy: (price) => `カット · $${price}`,
      exitBtn: '理髪店を出る [ESC]',
      hairStyles: {
        pompadour: 'クラシックリーゼント',
        buzz: 'バズカット',
        fade: 'ボックスフェード',
        slick: 'オールバック',
        afro: 'ボリュームアフロ',
        bald: 'スキンヘッド',
      },
      hairColors: {
        black: 'ジェットブラック',
        brown: 'チェスナットブラウン',
        blonde: 'ソーラーブロンド',
        red: 'クリムゾンレッド',
        silver: 'プラチナシルバー',
        neon: 'アンタルヤティール',
      },
      beardStyles: {
        stubble: '無精ヒゲ',
        clean: 'クリーンシェーブ',
        goatee: 'ゴート＆口ヒゲ',
        full: 'フルビアード',
      },
    },
    touch: {
      steerHint: '左右ステアリング',
      moveHint: '移動',
      shop: '武器屋',
      clothing: '服屋',
      barber: '理髪',
      map: '地図',
      holster: '収納',
      drop: '捨てる',
      exitCar: '降りる',
      enterCar: '乗る',
      drift: 'ドリフト',
      nitro: 'ニトロ',
      brake: 'ブレーキ',
      reverse: 'バック',
      gas: 'アクセル',
      climb: '上昇',
      dive: '降下',
      aim: 'エイム',
      sprint: 'ダッシュ',
      jump: 'ジャンプ',
      hit: '殴る',
      slash: '斬る',
      fire: '撃つ',
    },
    engine: {
      welcomeToast: (name) => `ようこそ、${name}！乗り物に乗る [F] か [G] マーカーへ向かおう`,
      weatherToasts: {
        sunny: '天候：晴れ — 路面はドライ、視界良好！',
        rainy: '天候：雨 — 濡れた路面でスリップに注意！',
        foggy: '天候：霧 — 視界低下、路面が湿っています！',
      },
      timeOfDayToasts: {
        morning: '時間帯：朝 — アンタルヤの地中海を照らす爽やかな朝焼け。',
        afternoon: '時間帯：昼 — 眩しい太陽とターコイズブルーの海岸線。',
        evening: '時間帯：夕方 — コンヤアルトゥ湾に沈む黄金色の夕暮れ。',
        night: '時間帯：夜 — 街灯、星空、ネオンライトが街を彩ります。',
      },
      qualityToast: (label) => `グラフィック品質: ${label}`,
      offlineToast: 'オフライン（シングルプレイ）モードに切り替えました。',
      apkOnlineMissingUrlToast: 'APKのオンラインモードには VITE_WS_URL の設定が必要です。シングルプレイで続行します。',
      onlineConnectedToast: (room) => `オンラインルーム (${room}) に接続しました！`,
      playerJoinedToast: (name) => `${name} が アンタルヤ に参加しました！`,
      playerLeftToast: (name) => `${name} がゲームから退出しました。`,
      shotByPlayerToast: (name) => `${name} に撃たれた！`,
      cameraToast: (label) => `カメラ: ${label}`,
      sprayToast: '塗装屋：手配解除＆車両修理 (-$200)',
      sprayPrompt: '警察塗装ガレージ — 進入 ($200)',
      shopPrompt: '[B] Antalya Arms 武器ショップに入る',
      clothingPrompt: '[B] Antalya Style ブティックに入る',
      barberPrompt: '[B] Antalya Cuts 理髪店に入る',
      enterCarPrompt: (carLabel) => `[F] ${carLabel} に乗る`,
      noWeaponToast: 'この武器を所持していません！Antalya Arms [B] で購入してください。',
      holsterToast: '武器をしまいました（素手モード）',
      noEquipWeaponToast: '装備できる武器がありません！',
      equippedToast: (shortName) => `${shortName} を装備`,
      noDropWeaponToast: '捨てられる武器がありません。',
      droppedToast: (shortName) => `${shortName} を捨てました`,
      noAmmoToast: '予備弾薬がありません！武器屋で購入してください。',
      insufficientFundsToast: (price) => `所持金が足りません！($${price} 必要)`,
      boughtToast: (name) => `${name} を購入しました！`,
      buyWeaponFirstToast: '先に武器本体を購入してください！',
      ammoAddedToast: (shortName, pack) => `${shortName}: +${pack} 発補充`,
      armorFullToast: 'アーマーはすでに最大です！',
      armorBoughtToast: 'アーマー +50 を装備',
      healthFullToast: '体力はすでに満タンです！',
      healthBoughtToast: '救急キットで体力 +50 回復',
      outOfAmmoToast: '弾切れです！武器屋 [B] で補充してください。',
      stuntBonusToast: (bonus) => `エアスタントボーナス！ +$${bonus}`,
      evadedToast: (name) => `${name} は警察の追跡を振り切った！`,
      gamepadConnectedToast: (name) => `${name} コントローラー接続完了！`,
      gamepadDisconnectedToast: 'コントローラーが切断されました。',
      outfitEquippedToast: (name) => `${name} を着用`,
      outfitBoughtToast: (name) => `${name} を購入して着用しました！`,
      sunglassesOnToast: 'サングラスを着用',
      sunglassesOffToast: 'サングラスを外した',
      hairEquippedToast: (name) => `髪型変更：${name}`,
      hairBoughtToast: (name) => `新しい髪型：${name}！`,
      hairColorToast: (name) => `髪・ヒゲの色：${name}`,
      beardEquippedToast: (name) => `ヒゲ変更：${name}`,
      beardBoughtToast: (name) => `新しいシェーブ：${name}！`,
    },
    gamepad: {
      title: 'PS5 DualSense / コントローラー',
      connected: '接続済み',
      waiting: 'USB / Bluetooth で接続してボタンを押してください',
      hapticsOn: '振動 ON',
      hapticsOff: '振動 OFF',
      controlsSummary:
        'LS: 移動 · RS: カメラ · L2/R2: エイム/射撃（ブレーキ/アクセル） · △: 乗降 · ×: ジャンプ/ニトロ · □: リロード/ドリフト · R1: 武器 · L1: 収納/クラクション · Touchpad: マップ',
    },
    pwa: {
      installApp: 'アプリをインストール',
      installIOS: 'iOS にインストール',
      iosTitle: 'iPhone / iPad への追加方法',
      iosStep1: '1. Safari 下部の「共有」ボタンをタップします。',
      iosStep2: '2. スクロールして「ホーム画面に追加」を選択します。',
      offlineBanner: 'オフラインモード — キャッシュ済みデータを使用中。',
      close: '閉じる',
    },
  },
};

export function getTranslations(lang: LanguageCode): TranslationSet {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.tr;
}
