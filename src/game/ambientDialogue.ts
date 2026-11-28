import type { LanguageCode } from './types';

export type DialogueCategory =
  | 'casual'
  | 'panic'
  | 'traffic'
  | 'policePatrol'
  | 'policeCombat'
  | 'gang';

const DIALOGUE_BANK: Record<LanguageCode, Record<DialogueCategory, string[]>> = {
  tr: {
    casual: [
      'Kaleiçi tarafında bugün esinti harika.',
      'Akşam Konyaaltı sahilinde buluşalım mı?',
      'Bu sıcakta soğuk bir içecek şart.',
      'Şu arabaya baksana, resmen parlıyor!',
      'Nostalji tramvayı yine zamanında geçti.',
      'Mesai bitse de sahile insek.',
      'Gün batımında falezler bambaşka görünüyor.',
      'Yine trafiğe kalmadan yetişmem lazım.',
    ],
    panic: [
      'İmdat! Silahı var!',
      'Polisi arayın, çabuk!',
      'Çekilin yoldan, koşun!',
      'Delirmiş bu adam!',
      'Başımı belaya sokmak istemiyorum!',
      'Siper alın! Ateş ediyorlar!',
    ],
    traffic: [
      'Önüne baksana kardeşim!',
      'Az kalsın çarpıyordun!',
      'Yavaş ol, yaya geçidi burası!',
      'Korna çalıp durma, geçiyorum işte!',
      'Frenin tutmuyor mu senin?!',
    ],
    policePatrol: [
      'Merkez, Kaleiçi sektörü sakin.',
      'Devriye normal seyrinde devam ediyor.',
      'Anlaşıldı merkez, sahil bulvarındayız.',
      'Bölgede şüpheli bir durum yok.',
    ],
    policeCombat: [
      'Merkez! Şüpheli görüş alanında, takviye gönderin!',
      'Silahını bırak! Hemen teslim ol!',
      'Ateş altındayız, çemberi daraltın!',
      'Kaçmasına izin vermeyin!',
    ],
    gang: [
      'Yanlış sokağa girdin dostum.',
      'Burası bizim bölgemiz, kaybol!',
      'İndirin şunu! Çabuk!',
      'Bu mahalleden canlı çıkamayacaksın!',
    ],
  },
  en: {
    casual: [
      'Love this Mediterranean breeze by Kaleici.',
      'Traffic is picking up near the marina today.',
      'Man, look at that ride shining in the sun!',
      'Need an iced coffee in this Antalya heat.',
      'Sunset over the cliffs never gets old.',
      'Gotta hurry before the shops close.',
      'The heritage tram just rolled right past.',
      'Pretty peaceful afternoon out here.',
    ],
    panic: [
      'Help! He has a weapon!',
      'Somebody call the cops!',
      'Get out of here, run!',
      'Are you crazy?! Stay back!',
      'Take cover! Shots fired!',
      'I am not dying on this street!',
    ],
    traffic: [
      'Hey! Watch where you are driving!',
      'You almost hit me!',
      'Slow down, this is a crosswalk!',
      'Easy on the horn, I am moving!',
      'Do your brakes even work?!',
    ],
    policePatrol: [
      'Dispatch, downtown sector is clear.',
      '10-4, continuing patrol along the coast.',
      'All quiet near Cumhuriyet Square.',
      'Unit standing by, no incidents reported.',
    ],
    policeCombat: [
      'Dispatch! Suspect spotted, requesting backup!',
      'Drop the weapon and get on the ground!',
      'Shots fired! Box him in!',
      'Do not let the suspect escape!',
    ],
    gang: [
      'You walked onto the wrong block, pal.',
      'This turf belongs to us. Beat it!',
      'Light him up! Move!',
      'You are not leaving this street!',
    ],
  },
  de: {
    casual: [
      'Die Meeresbrise an der Promenade tut gut.',
      'Schau dir diesen glänzenden Wagen an!',
      'Bei dieser Hitze brauche ich einen kalten Kaffee.',
      'Der Sonnenuntergang über den Klippen ist herrlich.',
      'Ich muss los, bevor die Läden schließen.',
      'Heute ist viel los in der Altstadt.',
    ],
    panic: [
      'Hilfe! Er hat eine Waffe!',
      'Ruft die Polizei, schnell!',
      'Lauft weg! Schüsse!',
      'Bist du verrückt?! Bleib weg!',
      'In Deckung gehen!',
    ],
    traffic: [
      'Pass doch auf, wo du hinfährst!',
      'Du hättest mich fast überfahren!',
      'Langsamer am Zebrastreifen!',
      'Hör auf zu hupen, ich gehe ja schon!',
    ],
    policePatrol: [
      'Zentrale, Sektor Innenstadt ist ruhig.',
      'Verstanden, setzen Küstenstreife fort.',
      'Keine besonderen Vorkommnisse am Hafen.',
    ],
    policeCombat: [
      'Zentrale! Verdächtiger gesichtet, Verstärkung!',
      'Waffe fallen lassen! Sofort stehen bleiben!',
      'Unter Beschuss! Einkreisen!',
    ],
    gang: [
      'Falsche Straße gewählt, Kumpel.',
      'Das ist unser Viertel, verschwinde!',
      'Macht ihn fertig!',
    ],
  },
  ru: {
    casual: [
      'Отличный морской бриз сегодня у набережной.',
      'Глянь, какая тачка блестит на солнце!',
      'В такую жару нужен холодный кофе.',
      'Закат над скалами просто невероятный.',
      'Надо успеть до закрытия магазинов.',
      'Спокойный вечер в Анталье.',
    ],
    panic: [
      'Помогите! У него оружие!',
      'Вызовите полицию, быстрее!',
      'Бегите! Там стреляют!',
      'Ты с ума сошёл?! Отойди!',
      'В укрытие!',
    ],
    traffic: [
      'Эй! Смотри, куда едешь!',
      'Ты меня чуть не сбил!',
      'Притормози, тут пешеходный переход!',
      'Хватит сигналить, я уже ухожу!',
    ],
    policePatrol: [
      'База, в центральном секторе всё спокойно.',
      'Принято, продолжаем патруль у побережья.',
      'Никаких происшествий не зафиксировано.',
    ],
    policeCombat: [
      'База! Подозреваемый обнаружен, нужно подкрепление!',
      'Брось оружие! На землю!',
      'По нам стреляют! Окружайте его!',
    ],
    gang: [
      'Ты зашёл не на ту улицу, приятель.',
      'Это наш район, проваливай!',
      'Не дайте ему уйти!',
    ],
  },
  ja: {
    casual: [
      '海辺の風がとても気持ちいいですね。',
      '見てよ、あの車ピカピカだ！',
      'この暑さには冷たいコーヒーが一番。',
      '崖の上の夕日が本当にきれいだ。',
      '店が閉まる前に急がないと。',
      '今日の旧市街は穏やかだな。',
    ],
    panic: [
      '助けて！武器を持っているぞ！',
      '誰か警察を呼んでくれ！',
      '逃げろ！発砲だ！',
      '正気か！？近づくな！',
      '伏せろ！危ない！',
    ],
    traffic: [
      'おい！前を見て運転しろ！',
      'もう少しで轢かれるところだった！',
      '横断歩道だぞ、スピードを落とせ！',
      'クラクションを鳴らすな、今どくよ！',
    ],
    policePatrol: [
      '本部へ、中心街セクターは異常なし。',
      '了解、海岸通りのパトロールを継続する。',
      '港周辺に不審な動きはなし。',
    ],
    policeCombat: [
      '本部！容疑者を発見、応援を要請する！',
      '武器を捨てろ！今すぐ止まれ！',
      '逃がすな！包囲しろ！',
    ],
    gang: [
      '入る通りを間違えたな、相棒。',
      'ここは俺たちのシマだ、消えな！',
      '逃がすんじゃないぞ！',
    ],
  },
};

export function pickAmbientDialogueLine(lang: LanguageCode, category: DialogueCategory): string {
  const bank = DIALOGUE_BANK[lang] ?? DIALOGUE_BANK.en;
  const lines = bank[category] ?? bank.casual;
  return lines[Math.floor(Math.random() * lines.length)];
}
