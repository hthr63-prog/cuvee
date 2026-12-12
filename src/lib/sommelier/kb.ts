/*
 * Alex's knowledge, kept in the app itself: grapes, regions, dishes and the
 * words of the trade. Nothing here goes to a server: the sommelier works on
 * the device, for anyone, with or without Claude.
 */
import type { Pairing, WineType } from '../types'

export interface Grape {
  id: string
  he: string
  /** words that name it (Hebrew spellings, English) */
  names: string[]
  color: 'red' | 'white'
  body: number; tannin: number; acidity: number; oak: number; sweetness?: number
  serve: number
  decant: number
  /** years after the vintage: peak from, peak to, drink by (a good bottle) */
  age: [number, number, number]
  aromas: string
  style: string
  regions: string
  pairs: Pairing[]
  food: string
}

const g = (x: Grape) => x

export const GRAPES: Grape[] = [
  /* ── red ── */
  g({ id: 'cabernet-sauvignon', he: 'קברנה סוביניון', names: ['קברנה סוביניון', 'קברנה סוויניון', 'קברנה', 'cabernet sauvignon', 'cabernet', 'cab'], color: 'red',
    body: 5, tannin: 5, acidity: 3, oak: 4, serve: 17, decant: 60, age: [4, 12, 18],
    aromas: 'דומדמניות שחורות, ארז, טבק, עלי דפנה ומוקה', style: 'מלך הזנים האדומים: צפוף, טאנינים חזקים ויכולת התיישנות ארוכה מאוד.',
    regions: 'בורדו (הגדה השמאלית: פויאק, מרגו), נאפה, קוונרה, רמת הגולן והגליל העליון', pairs: ['beef', 'lamb', 'cheese'],
    food: 'סטייק אנטריקוט, צלעות טלה, בשר צלוי וגבינות קשות מיושנות' }),
  g({ id: 'merlot', he: 'מרלו', names: ['מרלו', 'merlot'], color: 'red',
    body: 4, tannin: 3, acidity: 3, oak: 3, serve: 16, decant: 30, age: [3, 8, 12],
    aromas: 'שזיף בשל, דובדבן שחור, שוקולד ועשבי תיבול', style: 'עגול ורך יותר מהקברנה, טאנינים קטיפתיים ופרי נדיב.',
    regions: 'סנט אמיליון ופומרול (הגדה הימנית של בורדו), טוסקנה, וושינגטון, הגליל', pairs: ['beef', 'poultry', 'pasta', 'cheese'],
    food: 'פילה בקר, ברווז, פסטה ברוטב פטריות ותבשילי בשר ביתיים' }),
  g({ id: 'cabernet-franc', he: 'קברנה פרנק', names: ['קברנה פרנק', 'cabernet franc'], color: 'red',
    body: 3, tannin: 3, acidity: 4, oak: 2, serve: 16, decant: 30, age: [3, 8, 12],
    aromas: 'פטל, דובדבן אדום, פלפל ירוק, סיגליות וגרפיט', style: 'אלגנטי וארומטי, חמיצות חיה ונגיעה צמחית מאופיינת.',
    regions: 'עמק הלואר (שינון, בורגיי), סנט אמיליון, והגליל העליון', pairs: ['poultry', 'lamb', 'veg', 'cheese'],
    food: 'עוף צלוי, טלה בעשבי תיבול, ירקות קלויים ופטריות' }),
  g({ id: 'petit-verdot', he: 'פטי ורדו', names: ['פטי ורדו', 'petit verdot'], color: 'red',
    body: 5, tannin: 5, acidity: 3, oak: 4, serve: 17, decant: 60, age: [4, 12, 18],
    aromas: 'אוכמניות, סיגליות, מרווה ותבלינים', style: 'כהה וצפוף מאוד. בבורדו הוא תבלין בבלנד, בישראל מייצרים ממנו גם יין זני עוצמתי.',
    regions: 'בורדו, יער יתיר, הרי יהודה, אוסטרליה', pairs: ['beef', 'lamb'],
    food: 'נתחי בקר שמנים על הגריל, אסאדו וצלי ארוך' }),
  g({ id: 'malbec', he: 'מלבק', names: ['מלבק', 'malbec'], color: 'red',
    body: 5, tannin: 4, acidity: 3, oak: 3, serve: 17, decant: 30, age: [3, 8, 12],
    aromas: 'שזיף, אוכמניות, סיגליות ושוקולד מריר', style: 'כהה, פירותי ועשיר, טאנינים בשלים ועגולים.',
    regions: 'מנדוסה (ארגנטינה), קאהור (צרפת)', pairs: ['beef', 'lamb', 'spicy'],
    food: 'אסאדו, צ׳ימיצ׳ורי, המבורגר ובשר על האש' }),
  g({ id: 'syrah', he: 'סירה', names: ['סירה', 'שיראז', 'syrah', 'shiraz'], color: 'red',
    body: 5, tannin: 4, acidity: 3, oak: 3, serve: 17, decant: 45, age: [3, 10, 15],
    aromas: 'פלפל שחור, זיתים שחורים, פירות יער כהים, סיגליות ובשר מעושן', style: 'עמוק ותבליני. בצפון הרון ובהרי יהודה אלגנטי ופלפלי, באוסטרליה (שיראז) בשל ועשיר יותר.',
    regions: 'צפון הרון (הרמיטאז׳, קוט רוטי), בארוסה (אוסטרליה), הרי יהודה וגליל', pairs: ['lamb', 'beef', 'spicy'],
    food: 'טלה, קבב, צלעות בתיבול חזק, ובשרים מעושנים' }),
  g({ id: 'pinot-noir', he: 'פינו נואר', names: ['פינו נואר', 'פינו נוואר', 'pinot noir', 'pinot nero', 'שפטבורגונדר', 'spatburgunder'], color: 'red',
    body: 2, tannin: 2, acidity: 4, oak: 2, serve: 15, decant: 0, age: [2, 8, 12],
    aromas: 'דובדבן, תות, פטל, אדמה לחה, פטריות ועלים יבשים', style: 'הזן האדום העדין והמשי. גוף קל, חמיצות גבוהה ומורכבות שמתפתחת עם השנים.',
    regions: 'בורגונדי, אורגון, סנטרל אוטגו, גרמניה, והגליל העליון', pairs: ['poultry', 'fish', 'veg', 'pasta', 'cheese'],
    food: 'ברווז, סלמון, ריזוטו פטריות, עוף צלוי וגבינות רכות' }),
  g({ id: 'grenache', he: 'גרנאש', names: ['גרנאש', 'גרנש', 'גרנאצ׳ה', 'גרנאצה', 'garnacha', 'grenache', 'cannonau'], color: 'red',
    body: 4, tannin: 2, acidity: 2, oak: 2, serve: 16, decant: 20, age: [2, 6, 10],
    aromas: 'תות בשל, פטל, קינמון, עור ועשבי בר', style: 'נדיב, חמים ואלכוהולי יחסית, טאנינים רכים.',
    regions: 'דרום הרון (שאטונף דו פאפ), פריורט, ספרד, סרדיניה, אוסטרליה', pairs: ['lamb', 'poultry', 'spicy', 'veg'],
    food: 'תבשילים ים תיכוניים, קוסקוס, טאג׳ין וטלה בעשבים' }),
  g({ id: 'carignan', he: 'קריניאן', names: ['קריניאן', 'קריניאנה', 'carignan', 'carignano', 'carinena', 'mazuelo'], color: 'red',
    body: 4, tannin: 4, acidity: 4, oak: 2, serve: 16, decant: 20, age: [2, 6, 9],
    aromas: 'דובדבן חמוץ, פטל, תבלינים מתוקים ואדמה', style: 'זן ותיק שקם לתחייה בישראל: כרמים זקנים, חמיצות חיה ואופי כפרי וחם.',
    regions: 'ישראל (כרמים זקנים בשפלה ובזכרון), לנגדוק, פריורט, סרדיניה', pairs: ['pasta', 'poultry', 'spicy', 'lamb'],
    food: 'פסטה ברוטב עגבניות, שווארמה, קבב ותבשילים מזרחיים' }),
  g({ id: 'petite-sirah', he: 'פטיט סירה', names: ['פטיט סירה', 'פטי סירה', 'petite sirah', 'durif', 'דוריף'], color: 'red',
    body: 5, tannin: 5, acidity: 3, oak: 3, serve: 17, decant: 45, age: [3, 9, 14],
    aromas: 'אוכמניות, שזיף, פלפל שחור ושוקולד', style: 'כהה כמעט שחור, טאנינים חזקים וגוף מלא מאוד.',
    regions: 'קליפורניה, ישראל (עמק חפר, הרי יהודה)', pairs: ['beef', 'lamb'],
    food: 'צלעות בקר, בריסקט מעושן ותבשילים כבדים' }),
  g({ id: 'sangiovese', he: 'סנג׳ובזה', names: ['סנג׳ובזה', 'סנגיובזה', 'סנג׳יובזה', 'sangiovese', 'brunello', 'ברונלו', 'קיאנטי', 'chianti'], color: 'red',
    body: 3, tannin: 4, acidity: 5, oak: 2, serve: 16, decant: 30, age: [3, 10, 15],
    aromas: 'דובדבן חמוץ, עגבניה מיובשת, עור, תה שחור ועשבי תיבול', style: 'הלב של טוסקנה: חמיצות גבוהה וטאנינים מתוחים, נולד לשולחן האוכל.',
    regions: 'טוסקנה: קיאנטי קלאסיקו, ברונלו די מונטלצ׳ינו, וינו נובילה די מונטפולצ׳יאנו', pairs: ['pasta', 'beef', 'cheese'],
    food: 'פסטה ברוטב עגבניות, פיצה, ביסטקה פיורנטינה ופרמזן' }),
  g({ id: 'nebbiolo', he: 'נביולו', names: ['נביולו', 'nebbiolo', 'בארולו', 'barolo', 'ברברסקו', 'barbaresco'], color: 'red',
    body: 4, tannin: 5, acidity: 5, oak: 2, serve: 17, decant: 90, age: [8, 20, 30],
    aromas: 'ורדים, זפת, דובדבן, כמהין, ליקריץ', style: 'בהיר בצבע אבל עוצמתי מאוד: טאנינים וחמיצות גבוהים, צריך שנים ארוכות במרתף.',
    regions: 'פיימונטה: בארולו, ברברסקו, לאנגה', pairs: ['beef', 'pasta', 'cheese'],
    food: 'ריזוטו כמהין, פסטה ברוטב בשר, בקר מבושל ביין וגבינות מיושנות' }),
  g({ id: 'tempranillo', he: 'טמפרניו', names: ['טמפרניו', 'טמפרנייו', 'tempranillo', 'tinto fino', 'ריוחה', 'rioja'], color: 'red',
    body: 4, tannin: 4, acidity: 3, oak: 4, serve: 17, decant: 30, age: [4, 12, 20],
    aromas: 'דובדבן, תאנה, עור, טבק, וניל וקוקוס מהחבית האמריקאית', style: 'הזן של ספרד: בריוחה מיושן הרבה בחביות, רך וטעון ניחוחות של זמן.',
    regions: 'ריוחה, ריברה דל דואירו, טורו', pairs: ['lamb', 'beef', 'cheese'],
    food: 'טלה צלוי, חזיר צלוי, נקניקים ספרדיים ומנצ׳גו' }),
  g({ id: 'zinfandel', he: 'זינפנדל', names: ['זינפנדל', 'פרימיטיבו', 'zinfandel', 'primitivo'], color: 'red',
    body: 5, tannin: 3, acidity: 3, oak: 3, serve: 16, decant: 20, age: [2, 5, 8],
    aromas: 'ריבת פירות יער, תאנה, פלפל ותבלינים מתוקים', style: 'בשל, ג׳מי ונדיב, אלכוהול גבוה.',
    regions: 'קליפורניה, פוליה (דרום איטליה)', pairs: ['beef', 'spicy', 'pasta'],
    food: 'ברביקיו, צלעות ברוטב, פיצה ובורגר' }),
  g({ id: 'barbera', he: 'ברברה', names: ['ברברה', 'barbera'], color: 'red',
    body: 3, tannin: 2, acidity: 5, oak: 2, serve: 15, decant: 0, age: [1, 5, 8],
    aromas: 'דובדבן חמוץ, שזיף ותבלינים', style: 'חמיצות גבוהה וטאנינים נמוכים: יין אוכל יומיומי ומרענן.',
    regions: 'פיימונטה (אסטי, אלבה)', pairs: ['pasta', 'poultry', 'cheese'],
    food: 'פיצה, לזניה, פסטה בעגבניות ונקניקים' }),
  g({ id: 'mourvedre', he: 'מורבדר', names: ['מורבדר', 'מונסטרל', 'mourvedre', 'monastrell', 'mataro'], color: 'red',
    body: 5, tannin: 4, acidity: 3, oak: 3, serve: 17, decant: 45, age: [3, 10, 15],
    aromas: 'פירות שחורים, בשר, עור, עשבי גריג', style: 'פראי ובשרני, טאנינים מוצקים.',
    regions: 'בנדול (פרובאנס), דרום הרון, חומייה (ספרד)', pairs: ['lamb', 'beef'],
    food: 'טלה, ציד, תבשילי בשר ארוכים' }),
  g({ id: 'argaman', he: 'ארגמן', names: ['ארגמן', 'argaman'], color: 'red',
    body: 4, tannin: 3, acidity: 3, oak: 2, serve: 16, decant: 20, age: [2, 5, 8],
    aromas: 'פירות אדומים בשלים, שזיף ותבלינים', style: 'זן ישראלי (הכלאה של סוזאו וקריניאן) שפותח לצבע עמוק. כיום יש לו גרסאות איכותיות ומפתיעות.',
    regions: 'ישראל', pairs: ['pasta', 'poultry', 'spicy'],
    food: 'שווארמה, מעורב ירושלמי ותבשילים עם תבלינים' }),
  g({ id: 'marselan', he: 'מרסלאן', names: ['מרסלאן', 'marselan'], color: 'red',
    body: 4, tannin: 3, acidity: 3, oak: 3, serve: 16, decant: 30, age: [2, 7, 10],
    aromas: 'פטל, אוכמניות, מנטה ותבלינים', style: 'הכלאה של קברנה סוביניון וגרנאש: עשיר אבל עגול, עם ארומטיות פירותית.',
    regions: 'ישראל, לנגדוק, סין', pairs: ['beef', 'lamb', 'poultry'],
    food: 'שיפודים, טלה וקדרות בשר' }),
  g({ id: 'gamay', he: 'גאמה', names: ['גאמה', 'gamay', 'בוז׳ולה', 'beaujolais'], color: 'red',
    body: 2, tannin: 1, acidity: 4, oak: 1, serve: 14, decant: 0, age: [0, 3, 5],
    aromas: 'תות, דובדבן, בננה ופרחים', style: 'קליל, פירותי ושובב. מגישים צונן מעט.',
    regions: 'בוז׳ולה (מורגון, פלרי)', pairs: ['poultry', 'cheese', 'veg', 'aperitif'],
    food: 'פיקניק, נקניקים, עוף וסלטים' }),
  g({ id: 'carmenere', he: 'קרמנר', names: ['קרמנר', 'carmenere'], color: 'red',
    body: 4, tannin: 3, acidity: 3, oak: 3, serve: 16, decant: 20, age: [2, 6, 9],
    aromas: 'פלפל ירוק, פפריקה, פירות שחורים ושוקולד', style: 'זן בורדו עתיק שמצא בית בצ׳ילה. עגול, עם נגיעה צמחית.',
    regions: 'צ׳ילה', pairs: ['beef', 'spicy', 'veg'],
    food: 'בשר בגריל, פלפלים ממולאים ומטבח מקסיקני' }),
  g({ id: 'pinotage', he: 'פינוטאז׳', names: ['פינוטאז', 'פינוטאז׳', 'pinotage'], color: 'red',
    body: 4, tannin: 3, acidity: 3, oak: 3, serve: 16, decant: 20, age: [2, 6, 9],
    aromas: 'פירות כהים, עישון, קפה', style: 'הזן של דרום אפריקה, מעושן ונועז.',
    regions: 'דרום אפריקה', pairs: ['beef', 'spicy'],
    food: 'ברביקיו ונקניקיות על האש' }),
  g({ id: 'touriga', he: 'טוריגה נסיונל', names: ['טוריגה', 'touriga'], color: 'red',
    body: 5, tannin: 4, acidity: 3, oak: 3, serve: 17, decant: 45, age: [4, 12, 20],
    aromas: 'סיגליות, אוכמניות ותבלינים', style: 'הזן החשוב של פורטוגל, ליין יבש וגם לפורט.',
    regions: 'דאורו', pairs: ['beef', 'lamb', 'cheese'],
    food: 'בשרים צלויים, גבינות קשות, ופורט עם שוקולד' }),

  /* ── white ── */
  g({ id: 'chardonnay', he: 'שרדונה', names: ['שרדונה', 'chardonnay', 'שאבלי', 'chablis'], color: 'white',
    body: 4, tannin: 1, acidity: 3, oak: 3, serve: 11, decant: 0, age: [2, 6, 10],
    aromas: 'תפוח צהוב, אגס, לימון, ובחבית גם חמאה, וניל ואגוזים', style: 'זמיקה: בשאבלי חד ומינרלי, בבורגונדי עשיר ומעודן, ובעולם החדש עגול ועצי.',
    regions: 'בורגונדי (שאבלי, מרסו, פוליני מונרשה), קליפורניה, הגליל והרי יהודה', pairs: ['fish', 'poultry', 'seafood', 'pasta'],
    food: 'דג ברוטב חמאה, עוף בשמנת, לובסטר וריזוטו' }),
  g({ id: 'sauvignon-blanc', he: 'סוביניון בלאן', names: ['סוביניון בלאן', 'סוביניון', 'sauvignon blanc', 'sancerre', 'סנסר', 'פואי פומה'], color: 'white',
    body: 2, tannin: 1, acidity: 5, oak: 1, serve: 9, decant: 0, age: [0, 2, 4],
    aromas: 'ליים, אשכולית, פסיפלורה, עשב קצוץ ועלי עגבנייה', style: 'חד, רענן וארומטי מאוד. יין לשתות צעיר.',
    regions: 'עמק הלואר (סנסר, פואי פומה), מרלבורו (ניו זילנד), הגולן', pairs: ['fish', 'seafood', 'veg', 'cheese', 'aperitif'],
    food: 'סביצ׳ה, סלטים ירוקים, גבינת עיזים, דגים צלויים ועשבי תיבול' }),
  g({ id: 'riesling', he: 'ריסלינג', names: ['ריסלינג', 'riesling'], color: 'white',
    body: 2, tannin: 1, acidity: 5, oak: 1, serve: 9, decant: 0, age: [2, 10, 20],
    aromas: 'ליים, משמש, תפוח ירוק, פרחים, ועם השנים נפט', style: 'חמיצות חשמלית, מיבש לגמרי ועד מתוק. מתיישן נפלא.',
    regions: 'מוזל, ריינגאו, אלזס, אוסטריה, קלייר (אוסטרליה)', pairs: ['spicy', 'fish', 'seafood', 'poultry'],
    food: 'מטבח תאילנדי והודי, סושי, דגים ועוף בתבלינים' }),
  g({ id: 'gewurztraminer', he: 'גוורצטרמינר', names: ['גוורצטרמינר', 'גוורץ', 'gewurztraminer', 'gewurz', 'traminer'], color: 'white',
    body: 4, tannin: 1, acidity: 2, oak: 1, sweetness: 2, serve: 10, decant: 0, age: [1, 4, 8],
    aromas: 'ליצ׳י, ורדים, ג׳ינג׳ר ותבלינים מתוקים', style: 'ארומטי מאוד, עשיר וחמיצות נמוכה, לפעמים עם נגיעת מתיקות.',
    regions: 'אלזס, הגולן והגליל', pairs: ['spicy', 'cheese', 'dessert'],
    food: 'מטבח אסייתי חריף, כבד אווז וגבינות כחולות ומוסק' }),
  g({ id: 'viognier', he: 'ויונייה', names: ['ויונייה', 'ויוניה', 'viognier', 'קונדריה', 'condrieu'], color: 'white',
    body: 4, tannin: 1, acidity: 2, oak: 2, serve: 11, decant: 0, age: [1, 3, 5],
    aromas: 'משמש, אפרסק, פריחת הדרים ויסמין', style: 'עשיר, שמנוני ופרחוני, חמיצות עדינה.',
    regions: 'צפון הרון (קונדריה), ישראל, קליפורניה', pairs: ['poultry', 'spicy', 'seafood'],
    food: 'עוף בכורכום, קארי עדין, שרימפס ומטבח מרוקאי' }),
  g({ id: 'chenin-blanc', he: 'שנן בלאן', names: ['שנן בלאן', 'שנין בלאן', 'chenin blanc', 'chenin', 'וובריי', 'vouvray'], color: 'white',
    body: 3, tannin: 1, acidity: 5, oak: 1, serve: 10, decant: 0, age: [1, 8, 15],
    aromas: 'תפוח, חבוש, דבש ושעווה', style: 'רב־פנים: יבש, חצי יבש, מבעבע או מתוק, תמיד עם חמיצות גבוהה.',
    regions: 'עמק הלואר (וובריי, סבניר), דרום אפריקה, ישראל', pairs: ['poultry', 'fish', 'cheese', 'spicy'],
    food: 'עוף ותפוחים, דגים, חזיר ומטבח אסייתי עדין' }),
  g({ id: 'pinot-grigio', he: 'פינו גרי', names: ['פינו גרי', 'פינו גריג׳ו', 'פינו גריגיו', 'pinot gris', 'pinot grigio'], color: 'white',
    body: 2, tannin: 1, acidity: 4, oak: 1, serve: 9, decant: 0, age: [0, 2, 4],
    aromas: 'אגס, תפוח, לימון ושקדים', style: 'באיטליה קליל ונקי (גריג׳ו), באלזס עשיר ומתובל (גרי).',
    regions: 'צפון איטליה, אלזס, אורגון', pairs: ['fish', 'seafood', 'veg', 'aperitif'],
    food: 'פסטה בירקות, סלטים, דגים לבנים' }),
  g({ id: 'semillon', he: 'סמיון', names: ['סמיון', 'semillon'], color: 'white',
    body: 4, tannin: 1, acidity: 3, oak: 2, serve: 11, decant: 0, age: [2, 8, 15],
    aromas: 'לימון, דבש, שעווה וטוסט', style: 'עגול ושמנוני. בסוטרן הוא הבסיס ליין הקינוח, עם בוטריטיס.',
    regions: 'בורדו (גראב, סוטרן), האנטר ואלי', pairs: ['fish', 'poultry', 'dessert'],
    food: 'דגים ברוטב, עוף, וכבד אווז עם סוטרן' }),
  g({ id: 'roussanne', he: 'רוסאן', names: ['רוסאן', 'roussanne', 'מרסאן', 'marsanne'], color: 'white',
    body: 4, tannin: 1, acidity: 3, oak: 2, serve: 11, decant: 0, age: [2, 6, 10],
    aromas: 'אגס, תה צמחים, דבש ושקדים', style: 'עשירים, מלאים וטקסטורליים, מהרון ומישראל.',
    regions: 'הרון, ישראל (גליל), קליפורניה', pairs: ['poultry', 'fish', 'seafood'],
    food: 'עוף צלוי, דגים שמנים ולובסטר' }),
  g({ id: 'albarino', he: 'אלבריניו', names: ['אלבריניו', 'albarino', 'alvarinho'], color: 'white',
    body: 2, tannin: 1, acidity: 5, oak: 1, serve: 9, decant: 0, age: [0, 2, 4],
    aromas: 'אפרסק, הדרים ומלח ים', style: 'רענן ומלוח, יין של חוף ים.',
    regions: 'ריאס ביישס (גליסיה), וינו ורדה', pairs: ['seafood', 'fish'],
    food: 'פירות ים, קלמרי, סרדינים ודגים על הגריל' }),
  g({ id: 'gruner', he: 'גרונר וולטלינר', names: ['גרונר', 'gruner', 'grüner'], color: 'white',
    body: 3, tannin: 1, acidity: 4, oak: 1, serve: 9, decant: 0, age: [1, 4, 8],
    aromas: 'פלפל לבן, ליים, עדשים ירוקות', style: 'הזן של אוסטריה: רענן, פלפלי ומתאים כמעט לכל דבר.',
    regions: 'אוסטריה (וכאו, קמפטל)', pairs: ['veg', 'poultry', 'fish', 'spicy'],
    food: 'שניצל, ירקות ירוקים, אספרגוס ומטבח אסייתי' }),
  g({ id: 'muscat', he: 'מוסקט', names: ['מוסקט', 'מוסקטו', 'muscat', 'moscato', 'muscat'], color: 'white',
    body: 3, tannin: 1, acidity: 3, oak: 1, sweetness: 4, serve: 8, decant: 0, age: [0, 2, 4],
    aromas: 'ענבים טריים, פרחי הדרים ואפרסק', style: 'הזן שמריח הכי הרבה כמו ענב. לרוב מתוק או חצי מתוק, לפעמים מבעבע קלות.',
    regions: 'אסטי (פיימונטה), דרום צרפת, ישראל', pairs: ['dessert', 'spicy', 'aperitif'],
    food: 'קינוחי פירות, עוגות קלות ומטבח חריף' }),
  g({ id: 'colombard', he: 'קולומבר', names: ['קולומבר', 'french colombard', 'colombard'], color: 'white',
    body: 2, tannin: 1, acidity: 4, oak: 1, serve: 9, decant: 0, age: [0, 2, 3],
    aromas: 'הדרים, פירות טרופיים ועשבים', style: 'קליל ורענן, יין יומיומי נעים.',
    regions: 'גסקוניה, ישראל', pairs: ['fish', 'veg', 'aperitif'],
    food: 'סלטים, דגים ומזטים' }),
  g({ id: 'dabouki', he: 'דבוקי', names: ['דבוקי', 'dabouki', 'מרואה', 'marawi', 'חמדני', 'ג׳נדלי', 'בלאדי'], color: 'white',
    body: 2, tannin: 1, acidity: 4, oak: 1, serve: 10, decant: 0, age: [0, 2, 4],
    aromas: 'הדרים, עשבים ומלוחות', style: 'זני ארץ ישראל המקומיים שחזרו לבקבוקים: עדינים, מינרליים וסיפור מרתק.',
    regions: 'ישראל (הרי יהודה, בית לחם, הגליל)', pairs: ['fish', 'veg', 'aperitif'],
    food: 'מזטים, דגים ומטבח מקומי' }),
]

/** Blends, read as their parts. */
export const BLENDS: { names: string[]; grapes: string[]; he: string }[] = [
  { names: ['בלנד בורדו', 'בורדו בלנד', 'bordeaux blend', 'meritage'], grapes: ['cabernet-sauvignon', 'merlot', 'cabernet-franc'], he: 'בלנד בורדו' },
  { names: ['gsm', 'בלנד רון', 'רון בלנד'], grapes: ['grenache', 'syrah', 'mourvedre'], he: 'בלנד רון' },
]

/* ── regions ─────────────────────────────────────────────────────── */
export interface Region { he: string; names: string[]; country: string; about: string; grapes: string[] }
const r = (x: Region) => x
export const REGIONS: Region[] = [
  r({ he: 'רמת הגולן', names: ['רמת הגולן', 'הגולן', 'גולן', 'הרי הגולן', 'golan'], country: 'ישראל', about: 'כרמים בגובה 400 עד 1,200 מטר על אדמה וולקנית. לילות קרים שומרים על חמיצות. הבית של יקבי רמת הגולן (ירדן).', grapes: ['cabernet-sauvignon', 'merlot', 'chardonnay', 'sauvignon-blanc', 'gewurztraminer'] }),
  r({ he: 'הגליל העליון', names: ['גליל עליון', 'הגליל העליון', 'הגליל', 'גליל', 'galilee'], country: 'ישראל', about: 'האזור הקריר והגבוה של צפון ישראל, עם יקבים כמו דלתון, הרי גליל, מרגלית ורקנאטי. יינות מאוזנים וחיים.', grapes: ['cabernet-sauvignon', 'cabernet-franc', 'merlot', 'syrah', 'viognier'] }),
  r({ he: 'הרי יהודה', names: ['הרי יהודה', 'יהודה', 'הרי ירושלים', 'מורדות יהודה', 'חברון', 'judean'], country: 'ישראל', about: 'גבעות גיר סביב ירושלים, 300 עד 800 מטר. קסטל, צרעה, קלו דה גת ופלם עושים כאן חלק מהיינות האלגנטיים בארץ.', grapes: ['cabernet-sauvignon', 'merlot', 'syrah', 'chardonnay', 'petit-verdot'] }),
  r({ he: 'השומרון והשפלה', names: ['שומרון', 'שפלה', 'זכרון', 'זכרון יעקב', 'בנימינה', 'בנימין'], country: 'ישראל', about: 'האזורים ההיסטוריים של היין הישראלי, חמים יותר. כאן נמצאים כרמי הקריניאן הזקנים.', grapes: ['carignan', 'petite-sirah', 'argaman', 'cabernet-sauvignon'] }),
  r({ he: 'הנגב', names: ['נגב', 'הנגב', 'יתיר', 'יער יתיר', 'רמת הנגב'], country: 'ישראל', about: 'גידול במדבר בעזרת השקיה, ימים חמים ולילות קרים. יתיר, בקצה הצפוני־מזרחי, נחשב לאחד הכרמים הטובים בארץ.', grapes: ['cabernet-sauvignon', 'syrah', 'petit-verdot'] }),
  r({ he: 'בורדו', names: ['בורדו', 'bordeaux', 'מדוק', 'פויאק', 'מרגו', 'סנט אמיליון', 'פומרול', 'סנט ז׳וליאן', 'גראב'], country: 'צרפת', about: 'אזור היין המפורסם בעולם. בגדה השמאלית (מדוק, פויאק, מרגו) שולט הקברנה סוביניון, בימנית (סנט אמיליון, פומרול) המרלו. יינות להתיישנות ארוכה.', grapes: ['cabernet-sauvignon', 'merlot', 'cabernet-franc', 'petit-verdot', 'semillon', 'sauvignon-blanc'] }),
  r({ he: 'בורגונדי', names: ['בורגונדי', 'בורגון', 'burgundy', 'bourgogne', 'קוט דור', 'קוט דה נואי', 'מרסו', 'פוליני'], country: 'צרפת', about: 'מולדת הפינו נואר והשרדונה. חלקות קטנות, כל כרם עם אישיות משלו, והיינות מהנדירים והיקרים בעולם.', grapes: ['pinot-noir', 'chardonnay', 'gamay'] }),
  r({ he: 'שמפאן', names: ['שמפאן', 'שמפניה', 'champagne'], country: 'צרפת', about: 'האזור הקר שבצפון צרפת, היחיד שמותר לו לקרוא ליין המבעבע שלו שמפניה. תסיסה שנייה בבקבוק ושנים על המשקע.', grapes: ['chardonnay', 'pinot-noir'] }),
  r({ he: 'עמק הרון', names: ['רון', 'rhone', 'הרמיטאז', 'שאטונף', 'שאטונף דו פאפ', 'קוט רוטי', 'קוט דו רון'], country: 'צרפת', about: 'בצפון: סירה אלגנטי ופלפלי. בדרום: בלנדים חמים של גרנאש, סירה ומורבדר (שאטונף דו פאפ).', grapes: ['syrah', 'grenache', 'mourvedre', 'viognier', 'roussanne'] }),
  r({ he: 'עמק הלואר', names: ['לואר', 'loire', 'סנסר', 'וובריי', 'שינון'], country: 'צרפת', about: 'עמק ארוך של טירות ויינות רעננים: סוביניון בלאן בסנסר, שנן בלאן בוובריי וקברנה פרנק בשינון.', grapes: ['sauvignon-blanc', 'chenin-blanc', 'cabernet-franc'] }),
  r({ he: 'פרובאנס', names: ['פרובאנס', 'provence', 'בנדול'], country: 'צרפת', about: 'בירת הרוזה היבש והחיוור. בבנדול גם אדומים רציניים ממורבדר.', grapes: ['grenache', 'mourvedre', 'syrah'] }),
  r({ he: 'אלזס', names: ['אלזס', 'alsace'], country: 'צרפת', about: 'על גבול גרמניה: לבנים ארומטיים מריסלינג, גוורצטרמינר ופינו גרי, בבקבוקים גבוהים ודקים.', grapes: ['riesling', 'gewurztraminer', 'pinot-grigio'] }),
  r({ he: 'טוסקנה', names: ['טוסקנה', 'tuscany', 'toscana', 'קיאנטי', 'מונטלצ׳ינו', 'מונטלצינו', 'בולגרי', 'bolgheri'], country: 'איטליה', about: 'הבית של הסנג׳ובזה: קיאנטי קלאסיקו, ברונלו. בבולגרי, ליד הים, נולדו ה״סופר טוסקנים״ מזני בורדו.', grapes: ['sangiovese', 'cabernet-sauvignon', 'merlot'] }),
  r({ he: 'פיימונטה', names: ['פיימונטה', 'piedmont', 'piemonte', 'לאנגה', 'אלבה'], country: 'איטליה', about: 'גבעות ערפל למרגלות האלפים: בארולו וברברסקו מנביולו, וברברה ודולצ׳טו ליום־יום. גם עיר הכמהין הלבנות.', grapes: ['nebbiolo', 'barbera', 'muscat'] }),
  r({ he: 'ריוחה', names: ['ריוחה', 'rioja'], country: 'ספרד', about: 'האזור הקלאסי של ספרד: טמפרניו מיושן בחבית, בדרגות קריאנסה, רסרבה וגראן רסרבה.', grapes: ['tempranillo', 'grenache'] }),
  r({ he: 'ריברה דל דואירו', names: ['ריברה', 'ribera'], country: 'ספרד', about: 'רמה גבוהה וחמה: טמפרניו עוצמתי וכהה יותר מזה של ריוחה.', grapes: ['tempranillo'] }),
  r({ he: 'פריורט', names: ['פריורט', 'priorat', 'priorato'], country: 'ספרד', about: 'מדרונות צפחה תלולים בקטלוניה. גרנאש וקריניאן מכרמים זקנים, מרוכזים ומינרליים.', grapes: ['grenache', 'carignan'] }),
  r({ he: 'מוזל', names: ['מוזל', 'mosel'], country: 'גרמניה', about: 'מדרונות צפחה תלולים לאורך הנהר. ריסלינג קליל, אלכוהול נמוך וחמיצות מרהיבה.', grapes: ['riesling'] }),
  r({ he: 'נאפה', names: ['נאפה', 'napa', 'סונומה', 'sonoma', 'קליפורניה', 'california'], country: 'ארה״ב', about: 'הלב של קליפורניה: קברנה סוביניון בשל, עשיר ומלוטש, ושרדונה עגול.', grapes: ['cabernet-sauvignon', 'chardonnay', 'zinfandel', 'pinot-noir'] }),
  r({ he: 'מנדוסה', names: ['מנדוסה', 'mendoza', 'ארגנטינה'], country: 'ארגנטינה', about: 'כרמים גבוהים למרגלות האנדים. הבית של המלבק.', grapes: ['malbec', 'cabernet-sauvignon'] }),
  r({ he: 'מרלבורו', names: ['מרלבורו', 'marlborough', 'ניו זילנד', 'אוטגו', 'otago'], country: 'ניו זילנד', about: 'סוביניון בלאן חד וטרופי שכבש את העולם. בסנטרל אוטגו, פינו נואר מצוין.', grapes: ['sauvignon-blanc', 'pinot-noir'] }),
  r({ he: 'דאורו', names: ['דאורו', 'douro', 'פורטו', 'פורט', 'port'], country: 'פורטוגל', about: 'טרסות לאורך הנהר: יין הפורט המחוזק ויינות אדומים יבשים מטוריגה נסיונל.', grapes: ['touriga'] }),
  r({ he: 'סוטרן', names: ['סוטרן', 'sauternes'], country: 'צרפת', about: 'ערפילי הסתיו מביאים את ״העובש האציל״ (בוטריטיס), שמרכז את הסוכר. יין קינוח מהגדולים בעולם.', grapes: ['semillon', 'sauvignon-blanc'] }),
]

/* ── dishes ──────────────────────────────────────────────────────── */
export interface Dish {
  id: string
  label: string
  words: string[]
  p: Pairing
  /** weight of the dish, 1 (delicate) to 5 (heavy) */
  weight: number
  fat?: number; spice?: number; acid?: boolean; sweet?: boolean; umami?: boolean
  /** an easy-going table: no need for the grand bottles */
  casual?: boolean
  types: WineType[]
  grapes: string[]
  tip: string
}
const d = (x: Dish) => x
export const DISHES: Dish[] = [
  d({ id: 'steak', label: 'סטייק', words: ['סטייק', 'אנטריקוט', 'אנטרקוט', 'סינטה', 'ריב איי', 'טומהוק', 'פיקניה', 'פלאנק', 'שייטל', 'פילה בקר', 'ניו יורק', 'steak', 'ribeye'], p: 'beef', weight: 5, fat: 2,
    types: ['red'], grapes: ['cabernet-sauvignon', 'malbec', 'syrah', 'petit-verdot', 'tempranillo'], tip: 'השומן של הסטייק מרכך טאנינים, אז זה הזמן לאדום מלא ומובנה' }),
  d({ id: 'bbq', label: 'מנגל', words: ['מנגל', 'על האש', 'ברביקיו', 'גריל', 'אסאדו', 'שיפודים', 'קבב', 'צלעות', 'כנפיים', 'המבורגר', 'בורגר', 'bbq', 'barbecue'], casual: true, p: 'beef', weight: 4, fat: 2, spice: 1,
    types: ['red', 'rose'], grapes: ['malbec', 'zinfandel', 'syrah', 'carignan', 'grenache'], tip: 'על האש מבקש יין פירותי ונדיב, לא מורכב מדי ולא יקר מדי, ושמגישים מעט צונן' }),
  d({ id: 'roast', label: 'צלי בקר', words: ['צלי', 'צלי בקר', 'אוסובוקו', 'לחי', 'לחיים', 'שפונדרה', 'בריסקט', 'צלעות בקר', 'תבשיל בשר', 'גולש', 'קדרה', 'בקר', 'בשר בקר', 'ראגו', 'בורגיניון'], p: 'beef', weight: 5, fat: 2, umami: true,
    types: ['red'], grapes: ['cabernet-sauvignon', 'merlot', 'syrah', 'nebbiolo', 'tempranillo'], tip: 'בישול ארוך ורוטב עמוק מתאימים ליין שיש לו כבר קצת שנים, עם ניחוחות של עור וכמהין' }),
  d({ id: 'lamb', label: 'טלה', words: ['טלה', 'כבש', 'צלעות טלה', 'כתף טלה', 'שוק טלה', 'lamb'], p: 'lamb', weight: 5, fat: 2,
    types: ['red'], grapes: ['syrah', 'cabernet-sauvignon', 'tempranillo', 'mourvedre', 'grenache'], tip: 'לטלה יש טעם עשבי ומעט פראי, והוא אוהב יין תבליני כמו סירה' }),
  d({ id: 'poultry', label: 'עוף', words: ['עוף', 'עופות', 'פרגית', 'פרגיות', 'חזה עוף', 'שוקיים', 'עוף בתנור', 'עוף צלוי', 'הודו', 'שניצל', 'chicken', 'turkey'], p: 'poultry', weight: 3, fat: 1,
    types: ['white', 'red', 'rose'], grapes: ['chardonnay', 'pinot-noir', 'cabernet-franc', 'roussanne', 'chenin-blanc'], tip: 'עוף הוא בד חלק: אם הוא בעשבי תיבול, לבן עשיר או פינו נואר; אם הוא בתנור עם תפוחי אדמה, אפשר גם אדום בינוני' }),
  d({ id: 'duck', label: 'ברווז', words: ['ברווז', 'אווז', 'duck'], p: 'poultry', weight: 4, fat: 2,
    types: ['red'], grapes: ['pinot-noir', 'merlot', 'grenache'], tip: 'ברווז שמן ועשיר אוהב פינו נואר עם חמיצות שחותכת את השומן' }),
  d({ id: 'foie', label: 'כבד אווז', words: ['כבד אווז', 'פואה גרא', 'foie'], p: 'dessert', weight: 5, fat: 2, sweet: true,
    types: ['dessert', 'white'], grapes: ['semillon', 'gewurztraminer', 'riesling'], tip: 'הזיווג הקלאסי הוא סוטרן: מתיקות וחמיצות מול העושר' }),
  d({ id: 'salmon', label: 'סלמון', words: ['סלמון', 'סלומון', 'אמנון', 'טונה', 'salmon', 'tuna'], p: 'fish', weight: 3, fat: 2,
    types: ['white', 'rose', 'red'], grapes: ['pinot-noir', 'chardonnay', 'gamay'], tip: 'סלמון הוא אחד הדגים היחידים שעובדים גם עם אדום קליל כמו פינו נואר' }),
  d({ id: 'fish', label: 'דג', words: ['דג', 'דגים', 'לברק', 'דניס', 'מוסר', 'מוסר ים', 'בורי', 'פילה דג', 'פלמידה', 'לוקוס', 'דג לבן', 'קרפיון', 'פיש', 'fish', 'דג בתנור', 'דג על הגריל'], p: 'fish', weight: 2, fat: 0, acid: true,
    types: ['white', 'sparkling', 'rose'], grapes: ['sauvignon-blanc', 'chardonnay', 'albarino', 'pinot-grigio', 'riesling'], tip: 'דג לבן עדין אוהב לבן רענן עם חמיצות, בלי עץ כבד. אדום טאני נותן כאן טעם מתכתי' }),
  d({ id: 'seafood', label: 'פירות ים', words: ['פירות ים', 'שרימפס', 'שרימפ', 'קלמרי', 'קלמארי', 'צדפות', 'צדפה', 'מולים', 'לובסטר', 'סרטן', 'סרטנים', 'אויסטר', 'תמנון', 'סקאלופ', 'seafood', 'oysters'], p: 'seafood', weight: 2, fat: 1, acid: true,
    types: ['white', 'sparkling'], grapes: ['albarino', 'sauvignon-blanc', 'chardonnay'], tip: 'פירות ים מבקשים יין מלוח ורענן, ובועות עושות כאן קסמים' }),
  d({ id: 'sushi', label: 'סושי', words: ['סושי', 'סשימי', 'sushi', 'sashimi', 'פוקה'], p: 'seafood', weight: 2, fat: 1, umami: true,
    types: ['sparkling', 'white'], grapes: ['riesling', 'sauvignon-blanc', 'gruner'], tip: 'סושי עם רוטב סויה אוהב חמיצות גבוהה ומעט פרי, בלי עץ: ריסלינג או מבעבע' }),
  d({ id: 'ceviche', label: 'סביצ׳ה', words: ['סביצה', 'סביצ׳ה', 'קרפצ׳יו דג', 'טרטר דג', 'ceviche'], p: 'fish', weight: 1, acid: true,
    types: ['white', 'sparkling'], grapes: ['sauvignon-blanc', 'albarino', 'riesling'], tip: 'לימון וחומץ במנה דורשים יין חמוץ לפחות כמוה' }),
  d({ id: 'pasta-red', label: 'פסטה ברוטב עגבניות', words: ['פסטה', 'ספגטי', 'פנה', 'לזניה', 'רביולי', 'ניוקי', 'בולונז', 'פומודורו', 'ארביאטה', 'pasta'], p: 'pasta', weight: 3, acid: true,
    types: ['red'], grapes: ['sangiovese', 'barbera', 'carignan', 'nebbiolo'], tip: 'עגבניות חמוצות: צריך אדום עם חמיצות גבוהה, ואיטליה עשתה את זה מושלם' }),
  d({ id: 'pasta-cream', label: 'פסטה ברוטב שמנת', words: ['שמנת', 'אלפרדו', 'קרבונרה', 'רוטב רוזה', 'פסטה רוזה', 'רוטב לבן', 'פטוצ׳יני'], p: 'pasta', weight: 3, fat: 2,
    types: ['white'], grapes: ['chardonnay', 'roussanne', 'chenin-blanc'], tip: 'רוטב שמנת עשיר מבקש לבן עגול עם מעט עץ' }),
  d({ id: 'pizza', label: 'פיצה', words: ['פיצה', 'pizza'], casual: true, p: 'pasta', weight: 3, acid: true, fat: 1,
    types: ['red', 'rose', 'sparkling'], grapes: ['sangiovese', 'barbera', 'zinfandel'], tip: 'פיצה אוהבת אדום איטלקי פשוט ועליז, לא בקבוק כבד' }),
  d({ id: 'risotto', label: 'ריזוטו פטריות', words: ['ריזוטו', 'פטריות', 'כמהין', 'טראפל', 'risotto', 'mushroom', 'truffle'], p: 'veg', weight: 3, umami: true,
    types: ['red', 'white'], grapes: ['pinot-noir', 'nebbiolo', 'chardonnay'], tip: 'פטריות ואדמה מתחברות לניחוחות האדמה של פינו נואר ונביולו' }),
  d({ id: 'salad', label: 'סלט וירקות', words: ['סלט', 'סלטים', 'ירקות', 'צמחוני', 'טבעוני', 'טופו', 'קישואים', 'חצילים', 'veg', 'vegan', 'vegetarian'], p: 'veg', weight: 1, acid: true,
    types: ['white', 'rose'], grapes: ['sauvignon-blanc', 'gruner', 'pinot-grigio'], tip: 'ירקות ירוקים וויניגרט אוהבים לבן חד ועשבי, או רוזה יבש' }),
  d({ id: 'mezze', label: 'מזטים', words: ['מזטים', 'מזה', 'חומוס', 'טחינה', 'פלאפל', 'סביח', 'אנטיפסטי', 'טאפאס', 'מקבלים', 'פיקניק', 'tapas'], casual: true, p: 'aperitif', weight: 2, spice: 1,
    types: ['rose', 'white', 'red'], grapes: ['grenache', 'carignan', 'dabouki', 'sauvignon-blanc'], tip: 'שולחן של הרבה טעמים קטנים צריך יין גמיש: רוזה יבש הוא הבחירה הבטוחה' }),
  d({ id: 'shawarma', label: 'שווארמה', words: ['שווארמה', 'שוארמה', 'מעורב', 'מעורב ירושלמי', 'כבדים', 'פרגיות בפיתה'], casual: true, p: 'spicy', weight: 3, fat: 2, spice: 1,
    types: ['red', 'rose'], grapes: ['carignan', 'argaman', 'grenache', 'syrah'], tip: 'בשר מתובל ושמן בפיתה מבקש אדום פירותי עם חמיצות, לא טאני מדי, מעט צונן' }),
  d({ id: 'shakshuka', label: 'שקשוקה', words: ['שקשוקה', 'ביצים', 'בראנץ׳', 'בראנץ', 'brunch', 'eggs'], casual: true, p: 'veg', weight: 2, acid: true, spice: 1,
    types: ['rose', 'sparkling', 'red'], grapes: ['grenache', 'gamay', 'barbera'], tip: 'עגבניות וביצים הן אתגר: רוזה יבש או מבעבע הכי בטוחים' }),
  d({ id: 'moroccan', label: 'מטבח מרוקאי', words: ['מרוקאי', 'מרוקאית', 'חריימה', 'טאג׳ין', 'טאגין', 'קוסקוס', 'פיש מרוקאי', 'מפרום', 'צ׳רמולה'], p: 'spicy', weight: 3, spice: 2,
    types: ['white', 'rose', 'red'], grapes: ['grenache', 'viognier', 'carignan'], tip: 'פפריקה, כמון וחריף אוהבים יין פירותי ולא טאני, ואלכוהול לא גבוה מדי' }),
  d({ id: 'asian', label: 'מטבח אסייתי חריף', words: ['תאילנדי', 'הודי', 'קארי', 'קרי', 'סיני', 'אסייתי', 'פאד תאי', 'וייטנאמי', 'חריף', 'צ׳ילי', 'מסאלה', 'thai', 'curry', 'spicy', 'indian'], p: 'spicy', weight: 3, spice: 2,
    types: ['white', 'rose'], grapes: ['riesling', 'gewurztraminer', 'chenin-blanc', 'gruner'], tip: 'חריף מתנגש בטאנינים ובאלכוהול. נגיעת מתיקות וחמיצות גבוהה מכבות את האש' }),
  d({ id: 'mexican', label: 'מטבח מקסיקני', words: ['מקסיקני', 'טאקו', 'בוריטו', 'פחיטס', 'אנצ׳ילדה', 'taco'], casual: true, p: 'spicy', weight: 3, spice: 2,
    types: ['red', 'rose'], grapes: ['zinfandel', 'grenache', 'malbec'], tip: 'בשר מתובל ופלפלים אוהבים אדום פירותי ובשל, עם טאנינים רכים' }),
  d({ id: 'cholent', label: 'חמין', words: ['חמין', 'צ׳ולנט', 'צולנט', 'דפינה', 'סכינה'], p: 'beef', weight: 5, fat: 2, umami: true,
    types: ['red'], grapes: ['syrah', 'carignan', 'petite-sirah', 'malbec'], tip: 'מנה כבדה ושמנה צריכה אדום עמוק אבל עם חמיצות שתרענן' }),
  d({ id: 'friday', label: 'ארוחת שישי', words: ['ארוחת שישי', 'שישי', 'שבת', 'קידוש', 'ארוחה משפחתית', 'משפחה'], p: 'poultry', weight: 3, fat: 1,
    types: ['red', 'white'], grapes: ['merlot', 'cabernet-franc', 'pinot-noir', 'chardonnay'], tip: 'שולחן שישי מגוון, אז הכי טוב אדום בינוני ונעים שמסתדר עם עוף, בשר ודגים, ועוד בקבוק לבן לפתיחה' }),
  d({ id: 'charcuterie', label: 'נקניקים', words: ['נקניקים', 'נקניק', 'סלמי', 'פרושוטו', 'קרפצ׳יו', 'בשר מעושן', 'פסטרמה', 'charcuterie'], p: 'cheese', weight: 3, fat: 2,
    types: ['red', 'sparkling'], grapes: ['gamay', 'barbera', 'sangiovese', 'pinot-noir'], tip: 'מלח ושומן אוהבים יין רענן וקליל, או בועות' }),
  d({ id: 'cheese-hard', label: 'גבינות קשות', words: ['גבינות', 'גבינה', 'פרמזן', 'פקורינו', 'מנצ׳גו', 'גאודה', 'קומטה', 'צ׳דר', 'גרוייר', 'cheese'], p: 'cheese', weight: 4, fat: 2,
    types: ['red', 'white', 'dessert'], grapes: ['cabernet-sauvignon', 'tempranillo', 'nebbiolo', 'chardonnay'], tip: 'גבינה מיושנת וקשה מחזיקה מול אדום מובנה' }),
  d({ id: 'cheese-soft', label: 'גבינות רכות', words: ['ברי', 'קממבר', 'בוראטה', 'מוצרלה', 'גבינת עיזים', 'עיזים', 'brie', 'camembert'], p: 'cheese', weight: 2, fat: 2,
    types: ['white', 'sparkling'], grapes: ['chardonnay', 'sauvignon-blanc', 'chenin-blanc'], tip: 'גבינות רכות וקרמיות אוהבות לבן או בועות. גבינת עיזים עם סוביניון בלאן היא זיווג קלאסי' }),
  d({ id: 'cheese-blue', label: 'גבינות כחולות', words: ['כחולה', 'כחולות', 'רוקפור', 'גורגונזולה', 'סטילטון', 'roquefort', 'blue cheese'], p: 'cheese', weight: 4, fat: 2, sweet: true,
    types: ['dessert'], grapes: ['semillon', 'gewurztraminer', 'touriga'], tip: 'מלוח ומתוק: גבינה כחולה עם סוטרן או פורט היא מהזיווגים הגדולים' }),
  d({ id: 'chocolate', label: 'שוקולד', words: ['שוקולד', 'בראוניז', 'עוגת שוקולד', 'פונדנט', 'chocolate'], p: 'dessert', weight: 4, sweet: true,
    types: ['dessert', 'red'], grapes: ['touriga', 'grenache', 'zinfandel'], tip: 'היין צריך להיות מתוק לפחות כמו הקינוח, אחרת הוא ייטעם חמוץ ומר. פורט ושוקולד מריר הם זוג' }),
  d({ id: 'dessert', label: 'קינוח', words: ['קינוח', 'קינוחים', 'עוגה', 'עוגות', 'טארט', 'פאי', 'טירמיסו', 'קרם ברולה', 'גלידה', 'פירות', 'מלבי', 'בקלאווה', 'dessert'], p: 'dessert', weight: 3, sweet: true,
    types: ['dessert', 'sparkling'], grapes: ['semillon', 'muscat', 'riesling'], tip: 'הכלל הכי חשוב בקינוח: היין מתוק לפחות כמו המנה' }),
  d({ id: 'aperitif', label: 'אפריטיף', words: ['אפריטיף', 'לפני האוכל', 'קבלת פנים', 'מנה ראשונה', 'פתיחה', 'נשנושים', 'קוקטייל'], p: 'aperitif', weight: 1,
    types: ['sparkling', 'white', 'rose'], grapes: ['chardonnay', 'sauvignon-blanc', 'riesling'], tip: 'פותחים ערב בבועות או בלבן רענן: הם מעוררים את התיאבון' }),
]

/* ── words of the trade ─────────────────────────────────────────── */
export interface Topic { id: string; words: string[]; title: string; text: string }
const t = (x: Topic) => x
export const TOPICS: Topic[] = [
  t({ id: 'serve-temp', words: ['טמפרטורת הגשה', 'באיזו טמפרטורה', 'טמפרטורה להגיש', 'כמה קר', 'לקרר', 'לצנן', 'קר מדי', 'חם מדי', 'serving temperature'], title: 'טמפרטורות הגשה',
    text: 'הכלל הפשוט: מבעבע 6–8°, לבן ורוזה קלילים 8–10°, לבן עשיר 11–13°, אדום קליל (פינו נואר, גאמה) 13–15°, אדום מלא 16–18°, וקינוח 8–11°.\nרוב האדומים מוגשים חמים מדי: ״טמפרטורת החדר״ הומצאה לחדרים אירופאיים של 17°, לא לסלון ישראלי ב־26°. אם בקבוק אדום עמד בחוץ, רבע שעה במקרר עושה לו טוב.' }),
  t({ id: 'decant', words: ['דקנטר', 'דקנטציה', 'לאוורר', 'אוורור', 'לנשום', 'שיפתח', 'לפתוח מראש', 'decant', 'breathe'], title: 'דקנטר ואוורור',
    text: 'לדקנטר שתי מטרות: לאוורר יין צעיר וסגור, כדי שהטאנינים יתרככו והארומות ייפתחו, ולהפריד משקע מיין ותיק.\nאדום צעיר ומובנה (קברנה, נביולו, סירה): שעה עד שעתיים. אדום בשל: חצי שעה. יין ותיק מאוד (15 שנה ומעלה): רק מוזגים בעדינות מהמשקע וממהרים לשתות, כי הוא עלול להתפרק באוויר.\nלבנים ומבעבעים לרוב לא צריכים, חוץ מלבנים עשירים וצעירים, שמרוויחים 20 דקות.' }),
  t({ id: 'storage', words: ['לאחסן', 'אחסון', 'איך לשמור', 'לשמור יין', 'שומרים יין', 'שומרים', 'שמירה', 'לשמור', 'לחות', 'שוכב', 'בשכיבה', 'מאוזן', 'אור', 'מרתף ביתי', 'storage', 'store wine'], title: 'איך שומרים יין',
    text: 'ארבעה דברים שומרים על יין: טמפרטורה יציבה סביב 12–14°, לחות של 60–70% כדי שהפקק לא יתייבש, חושך (אור UV מזיק במיוחד ללבנים ולמבעבעים), ושקט בלי רעידות.\nבקבוקים עם פקק שעם שוכבים על הצד, כדי שהפקק יישאר לח. בקבוקים עם פקק הברגה אפשר להעמיד.\nהאויב הכי גדול הוא קפיצות טמפרטורה, יותר מטמפרטורה קצת גבוהה אבל יציבה. בגלל זה מקרר יין שווה את זה.' }),
  t({ id: 'opened', words: ['בקבוק פתוח', 'אחרי שפתחתי', 'אחרי פתיחה', 'נשאר יין', 'נשאר לי', 'כמה זמן מחזיק', 'כמה ימים', 'שארית'], title: 'בקבוק שנפתח',
    text: 'סוגרים את הבקבוק ושמים במקרר, גם אדום (מוציאים חצי שעה לפני ההגשה).\nמבעבע: יום עד שלושה, עם פקק מיוחד. לבן ורוזה: 3–5 ימים. אדום: 3–5 ימים, ואדומים צעירים ומובנים לפעמים אפילו משתפרים ביום השני. יין מחוזק (פורט): כמה שבועות. יין קינוח מתוק: שבוע עד שבועיים.' }),
  t({ id: 'glasses', words: ['כוס', 'כוסות', 'גביע', 'גביעים', 'glass', 'glasses'], title: 'כוסות',
    text: 'כוס טובה דקה, שקופה, ונסגרת מעט למעלה כדי לרכז את הניחוח.\nלאדום מלא: כוס גדולה (בורדו). לפינו נואר ונביולו: כוס רחבה ובטנית (בורגונדי). ללבן: כוס קטנה יותר ששומרת על הקור. למבעבע: כוס צרה, או כוס לבן, שבה השמפניה מריחה טוב יותר.\nמוזגים עד שליש הכוס, אוחזים ברגל.' }),
  t({ id: 'order', words: ['סדר הגשה', 'באיזה סדר', 'סדר היינות', 'איזה קודם', 'כמה יינות'], title: 'סדר הגשה',
    text: 'מקל לכבד: מבעבע לפני דומם, לבן לפני אדום, קל לפני מלא, צעיר לפני ותיק, יבש לפני מתוק.\nבארוחה עם כמה יינות, היין המרשים ביותר מגיע עם המנה העיקרית, ולא בסוף כשכבר מאוחר.' }),
  t({ id: 'tannin', words: ['טאנין', 'טאנינים', 'עפיצות', 'יובש בפה', 'tannin'], title: 'טאנינים',
    text: 'טאנינים מגיעים מהקליפות, מהגרעינים ומחבית העץ. הם התחושה המייבשת על החניכיים, כמו תה חזק.\nביין צעיר הם עלולים להיות נוקשים, ועם השנים הם מתרככים. חלבון ושומן (סטייק, גבינה) מרככים אותם, ולכן יין טאני ובשר הם זוג. מול דג או אוכל חריף הם יוצאים מרים ומתכתיים.' }),
  t({ id: 'body', words: ['גוף', 'גוף מלא', 'גוף קל', 'body'], title: 'גוף',
    text: 'גוף הוא המשקל של היין בפה: קל כמו חלב רזה, מלא כמו שמנת. אלכוהול, סוכר וחילוץ מוסיפים גוף.\nהכלל בזיווג: גוף היין כמשקל המנה. דג עדין ויין קליל, צלי כבד ויין מלא.' }),
  t({ id: 'acidity', words: ['חמיצות', 'חומציות', 'חמוץ', 'acidity'], title: 'חמיצות',
    text: 'חמיצות היא מה שגורם לפה לרייר ולרצות עוד ביס. היא נותנת ליין רעננות ויכולת להתיישן.\nבאוכל: מנה חמוצה (לימון, עגבניות) צריכה יין חמוץ לפחות כמוה, ומנה שמנה מרוויחה חמיצות שחותכת את השומן.' }),
  t({ id: 'oak', words: ['חבית', 'חביות', 'עץ', 'עצי', 'אלון', 'וניל', 'oak', 'barrel'], title: 'חבית עץ',
    text: 'יישון בחבית עץ אלון מוסיף ארומות של וניל, טוסט, קפה וקוקוס, ומעט חמצן שמרכך את היין.\nאלון צרפתי עדין ותבליני, אמריקאי מתקתק יותר (וניל, קוקוס). חבית חדשה מוסיפה יותר טעם, ישנה בעיקר מרככת.' }),
  t({ id: 'vintage', words: ['בציר', 'שנת בציר', 'שנה טובה', 'וינטג׳', 'וינטג', 'vintage'], title: 'שנת בציר',
    text: 'שנת הבציר היא השנה שבה נקטפו הענבים. באזורים קרירים (בורדו, בורגונדי, פיימונטה) מזג האוויר משתנה מאוד, והבדלי השנים גדולים. באזורים חמים ויציבים, כמו רוב ישראל, ההבדלים קטנים יותר.\nהשנה גם קובעת את חלון השתייה: אני מחשב אותו לכל בקבוק במרתף.' }),
  t({ id: 'aging', words: ['ליישן', 'יישון', 'להתיישן', 'כמה זמן לשמור', 'מתי לפתוח', 'חלון שתייה', 'שיא', 'aging', 'cellar'], title: 'יישון וחלון שתייה',
    text: 'רוב היינות בעולם נועדו לשתייה בשנתיים־שלוש הראשונות. רק יינות עם מבנה, כלומר טאנינים, חמיצות ופרי מרוכז, משתפרים לאורך שנים.\nיין צעיר מראה פרי טרי. עם הזמן מופיעים ניחוחות משניים: עור, טבק, פטריות, דבש. אחרי השיא הפרי דוהה.\nלכל בקבוק במרתף אני מסמן חלון: ״להמתין״, ״בשיאו״, ״לפתוח בקרוב״ ו״עבר את שיאו״.' }),
  t({ id: 'tasting', words: ['איך טועמים', 'לטעום', 'טעימה', 'שלבי טעימה', 'איך מריחים', 'לסובב', 'taste'], title: 'איך טועמים',
    text: 'חמישה צעדים: מסתכלים (צבע ובהירות), מסובבים בכוס כדי לשחרר ארומות, מריחים פעמיים (בפעם השנייה מגלים יותר), לוגמים ומעבירים בכל הפה, ושמים לב לסיומת: כמה שניות הטעם נשאר.\nאחר כך רושמים ביומן הטעימות כאן, ואני לומד מה החך שלך אוהב.' }),
  t({ id: 'sediment', words: ['משקע', 'גבישים', 'אבקה', 'שקע', 'sediment', 'tartrate'], title: 'משקע וגבישים',
    text: 'משקע כהה בבקבוק אדום ותיק הוא טבעי: צבען וטאנינים שהתגבשו. מעמידים את הבקבוק יום לפני, ומוזגים בעדינות לדקנטר.\nגבישים שקופים בלבן הם ״יהלומי יין״ (חומצה טרטרית). הם לא מזיקים ולא פוגמים.' }),
  t({ id: 'corked', words: ['פגם פקק', 'קורקד', 'ריח של קרטון', 'עבש', 'מקולקל', 'התקלקל', 'corked', 'spoiled'], title: 'יין פגום',
    text: 'פגם פקק (TCA) מריח כמו קרטון רטוב או מרתף עבש, והפרי כמעט נעלם. זה קורה לכ־1–3% מהבקבוקים עם פקק שעם, ובחנות טובה מחליפים.\nיין שהתחמצן נראה חום יותר ומריח כמו שרי או תפוח רקוב. יין ש״התבשל״ בחום מריח כמו ריבה, ולפעמים הפקק דוחף החוצה.' }),
  t({ id: 'sparkling', words: ['שמפניה', 'שמפאן', 'קאווה', 'פרוסקו', 'פרוסקקו', 'קרמן', 'מבעבע', 'בועות', 'ברוט', 'אקסטרה ברוט', 'בלאן דה בלאן', 'champagne', 'prosecco', 'cava', 'brut'], title: 'יין מבעבע',
    text: 'שמפניה, קאווה וקרמן עושים תסיסה שנייה בבקבוק (״השיטה המסורתית״), ומשם הבועה העדינה וניחוחות הבריוש. פרוסקו עובר תסיסה שנייה במיכל: פירותי וקליל יותר.\nמתיקות: ברוט נאצ׳ר ואקסטרה ברוט הכי יבשים, אחר כך ברוט. ״אקסטרה דריי״, באופן מבלבל, מתוק יותר מברוט. בלאן דה בלאן הוא שמפניה מענבים לבנים בלבד (שרדונה).\nמגישים ב־6–8°, ופותחים בסיבוב של הבקבוק ולא של הפקק, בלי פיצוץ.' }),
  t({ id: 'champagne', words: ['שמפניה אמיתית', 'בתי שמפניה', 'בית שמפניה', 'שמפניה טובה', 'מה זה שמפניה', 'גראן קרו בשמפניה', 'וינטג׳ שמפניה', 'שמפניית בציר', 'nv', 'non vintage', 'בלי בציר', 'גרואר', 'grower', 'בלאן דה נואר', 'blanc de noirs', 'blanc de blancs', 'מואט', 'קליקו', 'קרוג', 'רוינאר', 'בולינז׳ה', 'דום פריניון', 'לורן פרייה', 'פומרי', 'דרפייה'], title: 'שמפניה',
    text: 'שמפניה אמיתית מגיעה רק מחבל שמפאן שבצפון צרפת: אקלים קר, קרקע גיר, ושלושה זנים עיקריים: שרדונה, פינו נואר ופינו מונייה. כל השאר הוא ״יין מבעבע״, גם אם הוא מצוין.\n**NV** (בלי שנת בציר) הוא הסגנון הקבוע של הבית, מעורבב מכמה שנים, מוכן לשתייה ולא צריך יישון. **בציר** (Vintage) נעשה רק בשנים טובות, מתיישן 10–20 שנה ומפתח ניחוחות של אגוזים, בריוש ודבש. **פרסטיז׳** הוא הקו העליון של הבית (דום פריניון, קריסטל, קרוג).\n**בלאן דה בלאן**: רק שרדונה, מתוח ואלגנטי. **בלאן דה נואר**: מענבים אדומים, עשיר ועגול. **רוזה**: לרוב מעט יין אדום בתערובת, פירותי ומתאים גם לארוחה.\nבתים גדולים שקל למצוא בארץ: מואט, וב קליקו, פומרי, לורן פרייה, דרפייה, דוץ, רוינאר ובולינז׳ה; בקצה העליון קרוג וסלון. ״גרואר״ הוא יצרן קטן שמגדל את הענבים בעצמו: הרבה אופי במחיר הוגן.' }),
  t({ id: 'dosage', words: ['ברוט נאצ׳ר', 'ברוט נאטור', 'אקסטרה ברוט', 'אקסטרה דריי', 'דמי סק', 'דוסאז׳', 'מתיקות בשמפניה', 'מתיקות במבעבע', 'כמה מתוק', 'dosage', 'extra brut', 'extra dry', 'demi sec'], title: 'מתיקות ביין מבעבע',
    text: 'אחרי התסיסה השנייה מוסיפים ״דוסאז׳״, קצת סוכר, וזה קובע את הסגנון, מהיבש למתוק:\nברוט נאטור / זירו (כמעט בלי סוכר) ← אקסטרה ברוט ← **ברוט** (היבש הנפוץ, מתאים כמעט לכל דבר) ← אקסטרה דריי ← דריי ← **דמי סק** (חצי מתוק, לקינוח) ← דו (מתוק).\nהבלבול הקלאסי: ״אקסטרה דריי״ מתוק יותר מברוט. לקינוח פירות או עוגה, דמי סק או מוסקטו ד׳אסטי. לארוחה ולאפריטיף: ברוט או אקסטרה ברוט.' }),
  t({ id: 'sparkling-serve', words: ['לפתוח שמפניה', 'איך פותחים', 'פקק של שמפניה', 'כוס שמפניה', 'כוס פלוט', 'פלוט', 'שמפניה פתוחה', 'לשמור שמפניה', 'כפית בבקבוק', 'סברז׳', 'מבעבע פתוח'], title: 'איך מגישים מבעבע',
    text: 'מקררים ל־6–8° (שעתיים במקרר, או 20 דקות בדלי עם קרח ומים). פותחים בזווית, מחזיקים את הפקק ומסובבים את הבקבוק, כך שהפקק יוצא בלחישה ולא בפיצוץ.\nכוס צרה (פלוט) שומרת על הבועות, אבל כוס יין לבן רחבה מעט נותנת לשמפניה טובה להיפתח, וזה מה שהרבה סומליירים מעדיפים.\nבקבוק פתוח נשמר יום־יומיים עם פקק מיוחד למבעבע. הכפית בצוואר היא מיתוס.' }),
  t({ id: 'israeli-sparkling', words: ['מבעבע ישראלי', 'שמפניה ישראלית', 'מבעבעים ישראליים', 'ירדן בלאן דה בלאן', 'גמלא ברוט', 'יקב יתיר מבעבע'], title: 'מבעבע ישראלי',
    text: 'בישראל עושים מבעבעים מצוינים בשיטה המסורתית, בעיקר ברמת הגולן ובגליל העליון, שם קריר מספיק: ירדן בלאן דה בלאן ו־ירדן רוזה ברוט של רמת הגולן הם המוכרים, ולצידם גמלא ברוט, מבעבעים של טפרברג, כרמל ויקבים קטנים.\nבמחיר של כשליש משמפניה מקבלים בועה עדינה ויישון על השמרים, ורובם כשרים.' }),
  t({ id: 'kosher', words: ['כשר', 'כשרות', 'מבושל', 'מבושלים', 'פסטור', 'kosher', 'mevushal'], title: 'יין כשר ומבושל',
    text: 'יין כשר נעשה בפיקוח, וכל העבודה ביקב מתבצעת בידי שומרי שבת. רוב היקבים הגדולים בישראל כשרים, וגם יינות מצוינים מבורדו ומאיטליה.\n״מבושל״ הוא יין שעבר פסטור מהיר, כדי שיישאר כשר גם כשמי שמוזג אותו אינו שומר שבת. בשיטות של היום הפגיעה בטעם קטנה, אבל יינות היישון הגדולים לרוב אינם מבושלים.' }),
  t({ id: 'sulfites', words: ['סולפיטים', 'גופרית', 'כאב ראש', 'sulfites'], title: 'סולפיטים',
    text: 'סולפיטים שומרים על היין מחמצון ומחיידקים, ונמצאים כמעט בכל יין, גם ״טבעי״, בכמות קטנה. בפירות יבשים יש הרבה יותר.\nכאב ראש מיין קשור בדרך כלל לאלכוהול, להתייבשות ולהיסטמינים (יותר באדום), ולא לסולפיטים. כוס מים לכל כוס יין עוזרת.' }),
  t({ id: 'natural', words: ['יין טבעי', 'טבעי', 'אורנג׳', 'אורנג', 'כתום', 'אורגני', 'ביודינמי', 'natural', 'orange wine', 'organic'], title: 'טבעי, אורגני וכתום',
    text: 'אורגני: בלי חומרי ריסוס סינתטיים בכרם. ביודינמי: אורגני פלוס עבודה לפי לוח שנה חקלאי. טבעי: התערבות מינימלית ביקב, שמרים טבעיים ומעט או בלי סולפיטים. התוצאה יכולה להיות מרתקת או פרועה.\nיין כתום הוא יין לבן שהותסס עם הקליפות, כמו אדום: טאני, תבליני ועמוק בצבע.' }),
  t({ id: 'party', words: ['כמה בקבוקים', 'כמה יין לאירוע', 'לאירוע', 'למסיבה', 'לכמה אנשים', 'כמה לקנות', 'אורחים'], title: 'כמה יין לאירוע',
    text: 'בבקבוק יש 5–6 כוסות. לארוחת ערב: חצי בקבוק לאדם בממוצע. למסיבה ארוכה: בקבוק לאדם.\nחלוקה טובה: שליש לבן ורוזה, חצי אדום, ומבעבע להרמת כוסית (בקבוק לכל 6–8 אנשים). בקיץ מגדילים את חלק הלבן והרוזה.\nלאירוע גדול שווה לחשוב על מגנומים: מגנום אחד במקום שני בקבוקים, והוא גם נראה חגיגי.' }),
  t({ id: 'size', words: ['מגנום', 'מגנומים', 'דאבל מגנום', 'ג׳רובואם', 'גרובואם', 'גודל בקבוק', 'גודל הבקבוק', 'בקבוק גדול', 'בקבוקים גדולים', 'בקבוק קטן', 'בקבוקים קטנים', 'חצי בקבוק', '375', '500 מל', 'magnum', 'jeroboam', 'half bottle'], title: 'מגנום ובקבוקים קטנים',
    text: 'מגנום הוא 1.5 ליטר, שני בקבוקים רגילים, כ־10–12 כוסות. דאבל מגנום (ג׳רובואם בבורדו) הוא 3 ליטר, ארבעה בקבוקים.\nהיתרונות של מגנום: היין מתיישן לאט יותר ובאופן אחיד יותר, כי יש פחות אוויר מתחת לפקק ביחס לכמות היין, והמסה הגדולה מגינה עליו משינויי טמפרטורה. לכן יינות ליישון ארוך מתפתחים בו יפה במיוחד, וחלון השתייה שלו מאוחר וארוך יותר. וגם: הוא מרשים על השולחן, ומושלם לאירוע או לארוחה של 8–12 אנשים.\nהחסרונות: צריך לסיים אותו באותו ערב, הוא לא נכנס לכל מקרר, ולוקח לו יותר זמן להתקרר.\nבקבוקים קטנים (375 או 500 מ״ל) מתאימים לערב לבד או לזוג, ולטעימה של יין יקר בלי לפתוח בקבוק שלם. הם מתיישנים מהר יותר, אז לא שומרים אותם שנים. יין קינוח נמכר הרבה פעמים בחצי בקבוק, כי שותים ממנו מעט.' }),
  t({ id: 'fridge', words: ['מקרר יין', 'אזורים', 'שני אזורים', 'אזור טמפרטורה', 'מקרר רגיל', 'wine fridge'], title: 'מקרר יין',
    text: 'מקרר רגיל קר מדי (4°) ויבש מדי לאחסון ארוך, וגם רועד. מקרר יין שומר על 12–14° ולחות מתאימה.\nבמקרר עם שני אזורים: אזור עליון קר יותר (7–10°) ללבנים ולמבעבעים שמגישים בקרוב, ואזור תחתון (14–17°) לאדומים ולאחסון. אני ממקם כל בקבוק אוטומטית באזור הנכון.' }),
  t({ id: 'botrytis', words: ['בוטריטיס', 'עובש אציל', 'קציר מאוחר', 'יין קרח', 'אייסוויין', 'botrytis', 'ice wine', 'late harvest'], title: 'יינות קינוח',
    text: 'יש שלוש דרכים להגיע למתיקות: קטיף מאוחר, כשהענבים הבשילו יתר; בוטריטיס, ״העובש האציל״ שמייבש ומרכז את הענבים (סוטרן, טוקאי); ויין קרח, מענבים שקפאו על הגפן. יש גם עצירת תסיסה בעזרת ברנדי, כמו בפורט.\nחמיצות טובה היא מה שמבדיל בין יין קינוח גדול לסירופ.' }),
  t({ id: 'malo', words: ['מאלולקטית', 'מאלו', 'חמאתי', 'malolactic', 'buttery'], title: 'תסיסה מאלולקטית',
    text: 'תסיסה שנייה שבה חיידקים הופכים חומצה מאלית (של תפוח ירוק) לחומצה לקטית, רכה כמו בחלב. כמעט כל האדומים עוברים אותה. בשרדונה היא אחראית לטעם החמאתי.' }),
  t({ id: 'terroir', words: ['טרואר', 'טרואאר', 'terroir', 'מינרליות', 'מינרלי'], title: 'טרואר',
    text: 'טרואר הוא כל מה שהמקום מכניס ליין: הקרקע, הגובה, השיפוע, האקלים והמסורת. בגללו שני כרמים שכנים מאותו זן נותנים יינות שונים.\n״מינרליות״ היא מילה לתחושה של אבן רטובה, גיר או מלח ביין, בעיקר בלבנים מאזורים קרירים.' }),
  t({ id: 'price', words: ['שווה את המחיר', 'יין יקר', 'למה יקר', 'כמה להוציא', 'יחס איכות מחיר', 'מחיר'], title: 'מחיר ואיכות',
    text: 'עד בערך 150–200 ₪ המחיר עדיין משקף איכות. מעבר לזה משלמים על נדירות, יוקרה ופוטנציאל יישון.\nכדי למצוא ערך טוב: לחפש אזורים פחות מפורסמים, זנים לא אופנתיים (קריניאן, קברנה פרנק, ברברה), והיינות ״השניים״ של יקבים גדולים.' }),
]

/* ── Hebrew words for structure ─────────────────────────────────── */
export const BODY = ['', 'קל מאוד', 'קל', 'בינוני', 'מלא', 'מלא מאוד']
export const TANNIN = ['', 'בלי טאנינים מורגשים', 'טאנינים עדינים', 'טאנינים בינוניים', 'טאנינים מורגשים', 'טאנינים חזקים']
export const ACID = ['', 'חמיצות נמוכה', 'חמיצות עדינה', 'חמיצות מאוזנת', 'חמיצות רעננה', 'חמיצות גבוהה וחיה']

export const TYPE_WORDS: { type: WineType; words: string[] }[] = [
  { type: 'red', words: ['אדום', 'אדומים', 'אדומה', 'red', 'רד'] },
  { type: 'white', words: ['לבן', 'לבנים', 'לבנה', 'white'] },
  { type: 'rose', words: ['רוזה', 'רוזה׳', 'ורוד', 'rose', 'rosé'] },
  { type: 'sparkling', words: ['מבעבע', 'מבעבעים', 'בועות', 'שמפניה', 'שמפאן', 'קאווה', 'פרוסקו', 'קרמן', 'פט נט', 'מוסקטו ד אסטי', 'אסטי', 'sparkling', 'champagne', 'bubbles', 'prosecco', 'cava', 'cremant', 'brut'] },
  { type: 'dessert', words: ['יין קינוח', 'יינות קינוח', 'קינוח', 'פורט', 'dessert wine', 'dessert'] },
]

export const COUNTRIES: { he: string; words: string[] }[] = [
  { he: 'ישראל', words: ['ישראלי', 'ישראליים', 'ישראלית', 'מישראל', 'כחול לבן', 'israeli'] },
  { he: 'צרפת', words: ['צרפתי', 'צרפתיים', 'צרפתית', 'מצרפת', 'french'] },
  { he: 'איטליה', words: ['איטלקי', 'איטלקיים', 'איטלקית', 'מאיטליה', 'italian'] },
  { he: 'ספרד', words: ['ספרדי', 'ספרדיים', 'מספרד', 'spanish'] },
  { he: 'גרמניה', words: ['גרמני', 'גרמניים', 'מגרמניה', 'german'] },
  { he: 'ארה״ב', words: ['אמריקאי', 'אמריקאים', 'אמריקאיים', 'קליפורני', 'american'] },
  { he: 'אוסטרליה', words: ['אוסטרלי', 'אוסטרליים', 'australian'] },
  { he: 'ארגנטינה', words: ['ארגנטינאי', 'ארגנטינאים', 'argentinian'] },
  { he: 'ניו זילנד', words: ['ניו זילנדי'] },
]

/** How sweet they want it: "something sweet", "semi-dry", "dry". */
export const SWEET_WORDS = ['מתוק', 'מתוקה', 'מתוקים', 'מתיקות', 'חצי מתוק', 'חצי יבש', 'לא יבש', 'פירותי ומתוק', 'sweet', 'off dry', 'semi sweet']
export const DRY_WORDS = ['יבש', 'יבשה', 'יבשים', 'לא מתוק', 'בלי מתיקות', 'dry']
export const KOSHER_WORDS = ['כשר', 'כשרה', 'כשרים', 'כשרות', 'דתי', 'דתיים', 'דתייה', 'דתיה', 'kosher']

/** Where an Israeli winery's vineyards are, for "something from the Golan". */
export const WINERY_AREA: Record<string, string> = {
  'רמת הגולן': 'רמת הגולן', 'בזלת הגולן': 'רמת הגולן', 'בזלת': 'רמת הגולן', 'פלטר': 'רמת הגולן', 'הר אודם': 'רמת הגולן', 'אסף': 'רמת הגולן', 'שאטו גולן': 'רמת הגולן',
  'דלתון': 'גליל עליון', 'הרי גליל': 'גליל עליון', 'רמות נפתלי': 'גליל עליון', 'אדיר': 'גליל עליון', 'אור הגנוז': 'גליל עליון', 'לוריא': 'גליל עליון', 'סגל': 'גליל עליון',
  'רקנאטי': 'גליל עליון', 'מרגלית': 'גליל עליון', 'כישור': 'גליל מערבי',
  'תבור': 'גליל תחתון', 'טוליפ': 'גליל תחתון', 'נטופה': 'גליל תחתון', 'דומיין נטופה': 'גליל תחתון', 'שטרן': 'גליל תחתון', 'עמק יזרעאל': 'עמק יזרעאל',
  'קסטל': 'הרי יהודה', 'דומיין דו קסטל': 'הרי יהודה', 'צרעה': 'הרי יהודה', 'כרמי צרעה': 'הרי יהודה', 'פלם': 'הרי יהודה', 'קלו דה גת': 'הרי יהודה', 'טפרברג': 'הרי יהודה',
  'ירושלים': 'הרי ירושלים', 'עמק האלה': 'הרי יהודה', 'צובה': 'הרי ירושלים', 'מוני': 'הרי יהודה', '1848': 'הרי יהודה', 'רמת חברון': 'הרי חברון',
  'פסגות': 'בנימין', 'שילה': 'שומרון', 'גבעות': 'שומרון', 'טורא': 'שומרון', 'הר ברכה': 'שומרון', 'תניא': 'שומרון', 'בנימינה': 'שומרון', 'ברקן': 'שפלה',
  'יתיר': 'נגב', 'רמת נגב': 'נגב', 'מדבר': 'נגב',
}
