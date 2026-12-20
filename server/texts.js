// Тексты бота на четырёх языках. Русский: обращение на «ты», как в приложении;
// казахский и узбекский: вежливое «сіз»/«siz», так принято в приложениях; узбекский латиницей.
export const LANGS = ["ru", "en", "kk", "uz"];
// язык пользователя: выбранный в приложении (приходит с синхронизацией) или язык Telegram
export function langOf(code, saved) {
  if (LANGS.includes(saved)) return saved;
  const c = String(code || "").slice(0, 2).toLowerCase();
  if (c === "kk" || c === "uz" || c === "en") return c;
  if (["ru", "be", "uk", "ky", "tg", "tt", "ba", "hy", "az", "ka", "tk", "mn"].includes(c)) return "ru";
  return c ? "en" : "ru";
}
const MON = {
  ru: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  kk: ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым", "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"],
  uz: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentyabr", "oktyabr", "noyabr", "dekabr"],
};
export function date(l, ms) {
  const d = new Date(ms), n = d.getUTCDate(), m = d.getUTCMonth();
  return l === "en" ? `${MON.en[m]} ${n}` : l === "uz" ? `${n}-${MON.uz[m]}` : `${n} ${MON[l][m]}`;
}
const fmt = (n, l) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, l === "en" ? "," : " ");
const dec = (l, n) => { const s = String(Math.round(n * 10) / 10); return l === "en" ? s : s.replace(".", ","); };
const plural = (n, a, b, c) => { n = Math.abs(n) % 100; const n1 = n % 10; if (n > 10 && n < 20) return c; if (n1 > 1 && n1 < 5) return b; if (n1 === 1) return a; return c; };
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export const T = {
  supHello: {
    ru: (n) => `Здравствуйте! Это поддержка Nomi Fit 👋\n\nОбращение №${n} открыто.\n\nРасскажите, чем можем помочь. Если есть скриншоты, приложите их к сообщению.`,
    en: (n) => `Hello! This is Nomi Fit support.\nRequest #${n} is open. Please describe your question or issue and attach screenshots if needed.`,
    kk: (n) => `Сәлеметсіз бе! Бұл Nomi Fit қолдау қызметі.\n№${n} өтініш ашылды. Сұрағыңызды немесе мәселені сипаттаңыз, қажет болса скриншот тіркеңіз.`,
    uz: (n) => `Assalomu alaykum! Bu Nomi Fit yordam xizmati.\n№${n} murojaat ochildi. Savol yoki muammoni tasvirlab bering, kerak bo‘lsa skrinshot biriktiring.`,
  },
  supAgain: {
    ru: (n) => `Обращение №${n} уже открыто. Можно продолжить переписку в этом чате.`,
    en: (n) => `Request #${n} is already open. You can continue the conversation in this chat.`,
    kk: (n) => `№${n} өтініш ашық тұр. Хат алмасуды осы чатта жалғастыруға болады.`,
    uz: (n) => `№${n} murojaat allaqachon ochiq. Yozishmani shu chatda davom ettirish mumkin.`,
  },
  supThanks: {
    ru: "Спасибо, сообщение получено. Ответ придёт в этот чат.",
    en: "Thank you, your message has been received. The reply will come to this chat.",
    kk: "Рақмет, хабарламаңыз алынды. Жауап осы чатқа келеді.",
    uz: "Rahmat, xabaringiz qabul qilindi. Javob shu chatga keladi.",
  },
  supClosed: {
    ru: (n) => `Обращение №${n} закрыто. Если появятся вопросы, откройте новое: Профиль → Поддержка.`,
    en: (n) => `Request #${n} is closed. If you have more questions, open a new one: Profile → Support.`,
    kk: (n) => `№${n} өтініш жабылды. Сұрақ туындаса, жаңасын ашыңыз: Профиль → Қолдау.`,
    uz: (n) => `№${n} murojaat yopildi. Savollar paydo bo‘lsa, yangisini oching: Profil → Yordam.`,
  },
  supCloseBtn: { ru: "Закрыть обращение", en: "Close request", kk: "Өтінішті жабу", uz: "Murojaatni yopish" },
  supAlready: { ru: "Обращение уже закрыто", en: "The request is already closed", kk: "Өтініш жабылған", uz: "Murojaat allaqachon yopilgan" },
  supMany: {
    ru: "Сообщения получены. Ответ придёт в этот чат.",
    en: "Your messages have been received. The reply will come to this chat.",
    kk: "Хабарламалар алынды. Жауап осы чатқа келеді.",
    uz: "Xabarlar qabul qilindi. Javob shu chatga keladi.",
  },
  useApp: {
    ru: "Дневник ведётся в приложении Nomi Fit. Связаться с поддержкой: Профиль → Поддержка.",
    en: "Your diary is kept in the Nomi Fit app. To contact support: Profile → Support.",
    kk: "Күнделік Nomi Fit қосымшасында жүргізіледі. Қолдау қызметімен байланысу: Профиль → Қолдау.",
    uz: "Kundalik Nomi Fit ilovasida yuritiladi. Yordam xizmati bilan bog‘lanish: Profil → Yordam.",
  },
  weighOpen: { ru: "⚖️ Записать вес", en: "⚖️ Log weight", kk: "⚖️ Салмақты жазу", uz: "⚖️ Vaznni yozish" },
  wrapOpen: { ru: "Открыть итоги", en: "Open recap", kk: "Қорытындыны ашу", uz: "Yakunlarni ochish" },
  open: { ru: "Открыть Nomi Fit", en: "Open Nomi Fit", kk: "Nomi Fit ашу", uz: "Nomi Fit’ni ochish" },
  welcome: {
    ru: (n) => `Добро пожаловать в Nomi Fit${n ? ", " + n : ""}!\n\nNomi помогает набрать массу или похудеть без сложных подсчётов. Фотографируй, что ешь, и Nomi посчитает калории и БЖУ. Укажи желаемый вес, чтобы получить норму на каждый день и дойти до цели шаг за шагом.\n\nОткрой приложение кнопкой ниже, настройка займёт минуту.`,
    en: (n) => `Welcome to Nomi Fit${n ? ", " + n : ""}!\n\nNomi helps you gain weight or lose it without complicated counting. Take a photo of what you eat, and Nomi will count the calories, protein, fat and carbs. Set your target weight to get a daily norm and reach your goal step by step.\n\nOpen the app with the button below, setup takes a minute.`,
    kk: (n) => `Nomi Fit-ке қош келдіңіз${n ? ", " + n : ""}!\n\nNomi күрделі есептеусіз салмақ қосуға немесе арықтауға көмектеседі. Жеген тамағыңызды суретке түсіріңіз, Nomi калорияны, ақуызды, майды және көмірсуды есептейді. Мақсатты салмақты көрсетсеңіз, күнделікті норма шығады және мақсатқа біртіндеп жетесіз.\n\nҚосымшаны төмендегі батырмамен ашыңыз, баптау бір минут алады.`,
    uz: (n) => `Nomi Fit’ga xush kelibsiz${n ? ", " + n : ""}!\n\nNomi murakkab hisob-kitoblarsiz vazn to‘plash yoki ozishga yordam beradi. Yeydigan taomingizni suratga oling, Nomi kaloriya, oqsil, yog‘ va uglevodlarni hisoblaydi. Maqsad vazningizni kiriting: har kunlik me’yor chiqadi va maqsadga bosqichma-bosqich yetasiz.\n\nIlovani quyidagi tugma orqali oching, sozlash bir daqiqa oladi.`,
  },
  paysupport: {
    ru: "Поддержка по оплате Nomi Plus. Опишите ситуацию в этом чате, ответ придёт сюда же.\n\nОтменить подписку можно в Telegram: Настройки → Мои звёзды → Подписки.",
    en: "Nomi Plus payment support. Please describe the situation in this chat, the reply will come here.\n\nYou can cancel the subscription in Telegram: Settings → My Stars → Subscriptions.",
    kk: "Nomi Plus төлемі бойынша қолдау. Жағдайды осы чатта сипаттаңыз, жауап осында келеді.\n\nЖазылымды Telegram-да тоқтатуға болады: Параметрлер → Менің жұлдыздарым → Жазылымдар.",
    uz: "Nomi Plus to‘lovi bo‘yicha yordam. Vaziyatni shu chatda tasvirlab bering, javob shu yerga keladi.\n\nObunani Telegram’da bekor qilish mumkin: Sozlamalar → Mening yulduzlarim → Obunalar.",
  },
  stop: {
    ru: "Напоминания отключены. Включить снова: /start.",
    en: "Reminders are off. To turn them on again: /start.",
    kk: "Еске салғыштар өшірілді. Қайта қосу: /start.",
    uz: "Eslatmalar o‘chirildi. Qayta yoqish: /start.",
  },
  invoice: {
    ru: (max) => `Распознавание фото Nomi AI без общей очереди бесплатного тарифа, до ${max} фото в день. Подписка на 30 дней, продлевается сама, отменить можно в любой момент.`,
    en: (max) => `Nomi AI photo recognition without the shared free-tier queue, up to ${max} photos a day. 30-day subscription, renews automatically, cancel any time.`,
    kk: (max) => `Nomi AI фотоларды тегін тарифтің ортақ кезегінсіз таниды, күніне ${max} фотоға дейін. 30 күндік жазылым, өздігінен ұзартылады, кез келген уақытта тоқтатуға болады.`,
    uz: (max) => `Nomi AI suratlarni bepul tarifning umumiy navbatisiz aniqlaydi, kuniga ${max} tagacha surat. 30 kunlik obuna, avtomatik uzaytiriladi, istalgan vaqtda bekor qilish mumkin.`,
  },
  invoiceLabel: { ru: "Nomi Plus на 30 дней", en: "Nomi Plus for 30 days", kk: "Nomi Plus, 30 күн", uz: "Nomi Plus, 30 kun" },
  payOld: {
    ru: "Этот счёт устарел. Открой Nomi и нажми оплату ещё раз.",
    en: "This invoice is outdated. Open Nomi and tap pay again.",
    kk: "Бұл шот ескірген. Nomi ашып, төлемді қайта басыңыз.",
    uz: "Bu hisob eskirgan. Nomi’ni oching va to‘lovni qayta bosing.",
  },
  refunded: {
    ru: "Звёзды возвращены, Nomi Plus отключён.",
    en: "Stars refunded, Nomi Plus is turned off.",
    kk: "Жұлдыздар қайтарылды, Nomi Plus өшірілді.",
    uz: "Yulduzlar qaytarildi, Nomi Plus o‘chirildi.",
  },
  renewed: {
    ru: (d) => `✨ Nomi Plus продлён до ${d}.\n\nСпасибо, что остаёшься с нами!`,
    en: (d) => `✨ Nomi Plus renewed until ${d}.\n\nThank you for staying with us!`,
    kk: (d) => `✨ Nomi Plus ұзартылды, мерзімі: ${d}.\n\nБізбен бірге болғаныңызға рақмет!`,
    uz: (d) => `✨ Nomi Plus uzaytirildi, amal qilish muddati: ${d}.\n\nBiz bilan qolganingiz uchun rahmat!`,
  },
  activated: {
    ru: (d, max) => `🎉 Добро пожаловать в Nomi Plus!\n\nТеперь твои фото распознаются сразу, без общей очереди, до ${max} в день. Plus действует до ${d}.\n\nПодписка продлевается сама. Отменить можно в настройках Telegram, раздел «Звёзды».`,
    en: (d, max) => `🎉 Welcome to Nomi Plus!\n\nYour photos are now recognized right away, with no shared queue, up to ${max} a day. Plus is active until ${d}.\n\nThe subscription renews automatically. You can cancel it in Telegram settings under “Stars”.`,
    kk: (d, max) => `🎉 Nomi Plus-қа қош келдіңіз!\n\nЕнді фотоларыңыз ортақ кезексіз бірден танылады, күніне ${max} дейін. Plus мерзімі: ${d}.\n\nЖазылым өздігінен ұзартылады. Оны Telegram параметрлеріндегі «Жұлдыздар» бөлімінде тоқтатуға болады.`,
    uz: (d, max) => `🎉 Nomi Plus’ga xush kelibsiz!\n\nEndi suratlaringiz umumiy navbatsiz darhol aniqlanadi, kuniga ${max} tagacha. Plus amal qilish muddati: ${d}.\n\nObuna avtomatik uzaytiriladi. Uni Telegram sozlamalaridagi «Yulduzlar» bo‘limida bekor qilish mumkin.`,
  },
  // приглашения друзей
  refWelcome: {
    ru: (d) => `🎁 Тебя пригласил друг. Пройди настройку и запиши первое блюдо, и ты получишь ${d} дня Nomi Plus в подарок.`,
    en: (d) => `🎁 A friend invited you. Complete setup and log your first meal to get ${d} days of Nomi Plus as a gift.`,
    kk: (d) => `🎁 Сізді досыңыз шақырды. Баптаудан өтіп, алғашқы тағамды жазыңыз, сонда сыйлыққа ${d} күн Nomi Plus аласыз.`,
    uz: (d) => `🎁 Sizni do‘stingiz taklif qildi. Sozlashdan o‘ting va birinchi taomni yozing, shunda sovg‘a sifatida ${d} kun Nomi Plus olasiz.`,
  },
  refFriend: {
    ru: (n, d, max) => `🎁 Добро пожаловать в Nomi Fit!\n\nДруг дарит тебе ${n} дня Nomi Plus, до ${d}. Фото распознаются без очереди, до ${max} в день.`,
    en: (n, d, max) => `🎁 Welcome to Nomi Fit!\n\nYour friend is giving you ${n} days of Nomi Plus, until ${d}. Photos are recognized without the queue, up to ${max} a day.`,
    kk: (n, d, max) => `🎁 Nomi Fit-ке қош келдіңіз!\n\nДосыңыз сізге ${n} күн Nomi Plus сыйлайды, мерзімі: ${d}. Фотолар кезексіз танылады, күніне ${max} дейін.`,
    uz: (n, d, max) => `🎁 Nomi Fit’ga xush kelibsiz!\n\nDo‘stingiz sizga ${n} kun Nomi Plus sovg‘a qiladi, amal qilish muddati: ${d}. Suratlar navbatsiz aniqlanadi, kuniga ${max} tagacha.`,
  },
  refInviter: {
    ru: (n, d) => `🎉 Друг принял твоё приглашение!\n\nТебе в подарок ${n} дня Nomi Plus, до ${d}.`,
    en: (n, d) => `🎉 Your friend accepted your invitation!\n\nYou get ${n} days of Nomi Plus as a gift, until ${d}.`,
    kk: (n, d) => `🎉 Досыңыз шақыруыңызды қабылдады!\n\nСізге сыйлыққа ${n} күн Nomi Plus, мерзімі: ${d}.`,
    uz: (n, d) => `🎉 Do‘stingiz taklifingizni qabul qildi!\n\nSizga sovg‘a sifatida ${n} kun Nomi Plus, amal qilish muddati: ${d}.`,
  },
  refInviterMore: {
    ru: (n, d) => `🎉 Друг принял твоё приглашение!\n\nNomi Plus продлён на ${n} дня, до ${d}.`,
    en: (n, d) => `🎉 Your friend accepted your invitation!\n\nNomi Plus is extended by ${n} days, until ${d}.`,
    kk: (n, d) => `🎉 Досыңыз шақыруыңызды қабылдады!\n\nNomi Plus ${n} күнге ұзартылды, мерзімі: ${d}.`,
    uz: (n, d) => `🎉 Do‘stingiz taklifingizni qabul qildi!\n\nNomi Plus ${n} kunga uzaytirildi, amal qilish muddati: ${d}.`,
  },
  refInviterOwner: {
    ru: "🎉 Друг принял твоё приглашение!",
    en: "🎉 Your friend accepted your invitation!",
    kk: "🎉 Досыңыз шақыруыңызды қабылдады!",
    uz: "🎉 Do‘stingiz taklifingizni qabul qildi!",
  },
  // приглашение, которое человек отправляет другу из приложения (tg.shareMessage)
  refShare: {
    ru: (n) => `Рекомендую Nomi Fit: умный трекер калорий и БЖУ по фото еды, прямо в Telegram. По этой ссылке ты получишь ${n} дня Nomi Plus в подарок.`,
    en: (n) => `I recommend Nomi Fit: a smart calorie and macro tracker that works from food photos, right in Telegram. With this link you get ${n} days of Nomi Plus as a gift.`,
    kk: (n) => `Nomi Fit-ті ұсынамын: тағам суреті бойынша калория мен БЖУ санайтын ақылды трекер, тікелей Telegram-да. Осы сілтеме арқылы сыйлыққа ${n} күн Nomi Plus аласыз.`,
    uz: (n) => `Nomi Fit’ni tavsiya qilaman: ovqat surati bo‘yicha kaloriya va BJU hisoblaydigan aqlli treker, to‘g‘ridan-to‘g‘ri Telegram’da. Shu havola orqali sovg‘a sifatida ${n} kun Nomi Plus olasiz.`,
  },
  refShareBtn: { ru: "Открыть Nomi Fit", en: "Open Nomi Fit", kk: "Nomi Fit ашу", uz: "Nomi Fit’ni ochish" },
  giftEnd: {
    ru: "⏳ Подарочные дни Nomi Plus закончились.\n\nПродлить можно в приложении.",
    en: "⏳ Your gift days of Nomi Plus are over.\n\nYou can extend Nomi Plus in the app.",
    kk: "⏳ Nomi Plus сыйлық күндері аяқталды.\n\nҚосымшада ұзартуға болады.",
    uz: "⏳ Nomi Plus sovg‘a kunlari tugadi.\n\nIlovada uzaytirish mumkin.",
  },
  giftBtn: { ru: "Продлить", en: "Extend", kk: "Ұзарту", uz: "Uzaytirish" },
  commands: {
    ru: ["Открыть Nomi", "Отключить напоминания", "Помощь с оплатой"],
    en: ["Open Nomi", "Turn off reminders", "Payment help"],
    kk: ["Nomi ашу", "Еске салғыштарды өшіру", "Төлем бойынша көмек"],
    uz: ["Nomi’ni ochish", "Eslatmalarni o‘chirish", "To‘lov bo‘yicha yordam"],
  },
  // описание бота в Telegram (видно до нажатия «Старт»): до 512 и 120 символов
  desc: {
    ru: "Nomi Fit помогает подстроить питание под свою цель.\n\n• Калории и БЖУ по фото тарелки\n• Норма под набор массы, похудение или поддержание\n• Цель по весу с этапами и прогрессом\n• Короткие советы и напоминания\n\nНажми «Старт», чтобы начать.",
    en: "Nomi Fit helps you adjust your nutrition to your goal.\n\n• Calories, protein, fat and carbs from a photo of your plate\n• A daily norm for gaining weight, losing weight or maintaining\n• A weight goal with stages and progress\n• Short tips and reminders\n\nTap “Start” to begin.",
    kk: "Nomi Fit тамақтануды мақсатыңызға бейімдеуге көмектеседі.\n\n• Тәрелке суреті бойынша калория, ақуыз, май және көмірсу\n• Салмақ қосуға, арықтауға немесе салмақты сақтауға арналған норма\n• Кезеңдері мен прогресі бар салмақ мақсаты\n• Қысқа кеңестер мен еске салғыштар\n\nБастау үшін төмендегі батырманы басыңыз.",
    uz: "Nomi Fit ovqatlanishni maqsadingizga moslashtirishga yordam beradi.\n\n• Likopcha surati bo‘yicha kaloriya, oqsil, yog‘ va uglevodlar\n• Vazn to‘plash, ozish yoki vaznni saqlash uchun me’yor\n• Bosqichlari va natijalari bilan vazn maqsadi\n• Qisqa maslahatlar va eslatmalar\n\nBoshlash uchun pastdagi tugmani bosing.",
  },
  short: {
    ru: "Подсчёт калорий и БЖУ по фото. Персональный план питания для снижения или набора веса.",
    en: "Calorie and macro tracking from photos. A personal nutrition plan to lose or gain weight.",
    kk: "Фото бойынша калория мен ақуыз, май, көмірсуды есептеу. Арықтауға не салмақ қосуға жеке жоспар.",
    uz: "Surat bo‘yicha kaloriya va oqsil, yog‘, uglevodni hisoblash. Ozish yoki vazn to‘plash uchun shaxsiy reja.",
  },
  // язык названий блюд в ответе нейросети
  prompt: { ru: "по-русски", en: "на английском языке", kk: "на казахском языке", uz: "на узбекском языке латиницей" },
};

// ---------- напоминания ----------
export const R = {
  // 1-го числа: итоги прошлого месяца готовы (m — номер месяца 0…11)
  wrap: {
    ru: (m) => m === 11 ? "🤩🎄 Итоги декабря готовы.\nПосмотри, как прошёл твой месяц." : `✨ Итоги ${MON.ru[m]} готовы!\n\nНоми собрал главное из твоего дневника за этот месяц: привычки, любимые блюда и маленькие победы.`,
    en: (m) => `🤩 Your ${MON.en[m]} recap is ready.\nSee how your month went.`,
    kk: (m) => `🤩 ${cap(MON.kk[m])} айының қорытындысы дайын.\nАйыңыз қалай өткенін қараңыз.`,
    uz: (m) => `🤩 ${cap(MON.uz[m])} yakunlari tayyor.\nOyingiz qanday o‘tganini ko‘ring.`,
  },
  // 7 дней подряд с записями
  week7: {
    ru: (sx) => `🏆 Неделя без пропусков.\nТы ${sx === "f" ? "записывала" : "записывал"} еду 7 дней подряд, так держать!`,
    en: () => "🏆 A week without gaps.\nYou logged food 7 days in a row, keep it up!",
    kk: () => "🏆 Бір апта үзіліссіз.\nТамақты 7 күн қатарынан жаздыңыз, осылай жалғастырыңыз!",
    uz: () => "🏆 Bir hafta uzilishsiz.\nOvqatni 7 kun ketma-ket yozdingiz, shunday davom eting!",
  },
  // похудение, сегодня сильно больше нормы: спокойно, без упрёков
  // часто выше / ниже нормы за последние 2 недели (g: lose, gain, keep, man = ручная норма)
  patOver: {
    ru: (g, n) => (g === "lose" ? `📊 Калории выше цели ${n} ${plural(n, "день", "дня", "дней")} за 2 недели.\n` : `📊 За 2 недели ${n} ${plural(n, "день", "дня", "дней")} выше нормы.\n`) + { lose: "Не урезай еду резко. Вернись к своей обычной цели по калориям.", gain: "Лишнее сверх нормы чаще уходит в жир. Старайся держаться нормы.", keep: "Так вес начнёт понемногу расти. Старайся держаться нормы.", man: "Старайся держаться своей нормы." }[g],
    en: (g, n) => `📊 ${n} ${n === 1 ? "day" : "days"} above your calorie target in the last 2 weeks.\n` + { lose: "No need to cut back sharply. Return to your usual calorie target.", gain: "Extra calories above the norm tend to turn into fat. Try to stick to your norm.", keep: "This way your weight will slowly go up. Try to stick to your norm.", man: "Try to stick to your norm." }[g],
    kk: (g, n) => `📊 Соңғы 2 аптада ${n} күн нормадан жоғары болды.\n` + { lose: "Тамақты күрт азайтпаңыз. Әдеттегі калория мақсатына оралыңыз.", gain: "Нормадан артығы көбіне майға айналады. Нормада болуға тырысыңыз.", keep: "Осылай салмақ біртіндеп өседі. Нормада болуға тырысыңыз.", man: "Өз нормаңызда болуға тырысыңыз." }[g],
    uz: (g, n) => `📊 So‘nggi 2 haftada ${n} kun me’yordan yuqori bo‘ldi.\n` + { lose: "Ovqatni keskin kamaytirmang. Odatdagi kaloriya maqsadingizga qayting.", gain: "Me’yordan ortig‘i ko‘pincha yog‘ga aylanadi. Me’yorda qolishga harakat qiling.", keep: "Shunday davom etsa, vazn asta oshadi. Me’yorda qolishga harakat qiling.", man: "O‘z me’yoringizda qolishga harakat qiling." }[g],
  },
  patUnder: {
    ru: (g, n) => (g === "lose" ? `📊 По дневнику калории заметно ниже цели ${n} ${plural(n, "день", "дня", "дней")} за 2 недели.\n` : `📊 За 2 недели ${n} ${plural(n, "день", "дня", "дней")} ниже нормы.\n`) + { lose: "Проверь записи. Если всё внесено, старайся есть ближе к своей цели.", gain: "Без запаса калорий набор не идёт. Старайся добирать норму.", keep: "Так вес начнёт снижаться. Если что-то не записано, добавь.", man: "Старайся держаться своей нормы. Если что-то не записано, добавь." }[g],
    en: (g, n) => (g === "lose" ? `📊 Logged calories were well below target on ${n} ${n === 1 ? "day" : "days"} in the last 2 weeks.\n` : `📊 ${n} ${n === 1 ? "day" : "days"} below your norm in the last 2 weeks.\n`) + { lose: "Check your diary. If it’s complete, aim closer to your calorie target.", gain: "Without a calorie surplus you won't gain. Try to reach your norm.", keep: "This way your weight will start to drop. If something isn't logged, add it.", man: "Try to stick to your norm. If something isn't logged, add it." }[g],
    kk: (g, n) => `📊 Соңғы 2 аптада ${n} күн ${g === "lose" ? "күнделіктегі калория мөлшері мақсаттан едәуір" : "нормадан"} төмен болды.\n` + { lose: "Күнделікті тексеріңіз. Бәрі жазылса, калория мақсатына жақындауға тырысыңыз.", gain: "Калория қорынсыз салмақ қосылмайды. Нормаңызды толтыруға тырысыңыз.", keep: "Осылай салмақ төмендей бастайды. Бірдеңе жазылмаса, қосыңыз.", man: "Өз нормаңызда болуға тырысыңыз. Бірдеңе жазылмаса, қосыңыз." }[g],
    uz: (g, n) => `📊 So‘nggi 2 haftada ${n} kun ${g === "lose" ? "kundalikdagi kaloriyalar maqsaddan ancha" : "me’yordan"} past bo‘ldi.\n` + { lose: "Kundalikni tekshiring. Hammasi yozilgan bo‘lsa, kaloriya maqsadiga yaqinlashishga harakat qiling.", gain: "Kaloriya zaxirasisiz vazn olinmaydi. Me’yorni to‘ldirishga harakat qiling.", keep: "Shunday davom etsa, vazn kamaya boshlaydi. Biror narsa yozilmagan bo‘lsa, qo‘shing.", man: "O‘z me’yoringizda qolishga harakat qiling. Biror narsa yozilmagan bo‘lsa, qo‘shing." }[g],
  },
  // 2.1.292: короткий итог дня вечером тем, кто сегодня записывал еду (если других вечерних сообщений нет). t: ok — калории в норме ±10%, lo — ниже, hi — выше, hig — выше на наборе (до 125%)
  dayRes: {
    ru: (t, k, nk, p, np) => t === "ok" ? (np && p < np * 0.9 ? `✅ Калории сегодня в норме: ${fmt(k)} из ${fmt(nk)} ккал.\nБелка ${fmt(p)} из ${fmt(np)} г, завтра постарайся добрать.` : `✅ Сегодня в норме: ${fmt(k)} из ${fmt(nk)} ккал, белок ${fmt(p)} г.\nТак держать!`)
      : t === "lo" ? `📊 За сегодня ${fmt(k)} из ${fmt(nk)} ккал, белок ${fmt(p)} г.\nЕсли было что-то ещё, добавь в дневник.`
      : t === "hig" ? `📊 За сегодня ${fmt(k)} из ${fmt(nk)} ккал, белок ${fmt(p)} г.\nНемного выше нормы, для набора это не страшно.`
      : `📊 За сегодня ${fmt(k)} из ${fmt(nk)} ккал, это выше нормы.\nЗавтра постарайся держаться нормы.`,
    en: (t, k, nk, p, np) => t === "ok" ? (np && p < np * 0.9 ? `✅ Calories on track today: ${fmt(k, "en")} of ${fmt(nk, "en")} kcal.\nProtein ${fmt(p, "en")} of ${fmt(np, "en")} g, try to reach it tomorrow.` : `✅ On track today: ${fmt(k, "en")} of ${fmt(nk, "en")} kcal, protein ${fmt(p, "en")} g.\nKeep it up!`)
      : t === "lo" ? `📊 Today so far: ${fmt(k, "en")} of ${fmt(nk, "en")} kcal, protein ${fmt(p, "en")} g.\nIf you ate anything else, add it to your diary.`
      : t === "hig" ? `📊 Today so far: ${fmt(k, "en")} of ${fmt(nk, "en")} kcal, protein ${fmt(p, "en")} g.\nA little above your norm, that’s fine for gaining.`
      : `📊 Today so far: ${fmt(k, "en")} of ${fmt(nk, "en")} kcal, above your norm.\nTry to stay within your norm tomorrow.`,
    kk: (t, k, nk, p, np) => t === "ok" ? (np && p < np * 0.9 ? `✅ Бүгін калория нормада: ${fmt(nk)} ккал-дың ${fmt(k)} ккал.\nАқуыз ${fmt(np)} г-ның ${fmt(p)} г, ертең толтыруға тырысыңыз.` : `✅ Бүгін нормада: ${fmt(nk)} ккал-дың ${fmt(k)} ккал, ақуыз ${fmt(p)} г.\nОсылай жалғастырыңыз!`)
      : t === "lo" ? `📊 Бүгін ${fmt(nk)} ккал-дың ${fmt(k)} ккал, ақуыз ${fmt(p)} г.\nТағы бірдеңе жесеңіз, күнделікке қосыңыз.`
      : t === "hig" ? `📊 Бүгін ${fmt(nk)} ккал-дың ${fmt(k)} ккал, ақуыз ${fmt(p)} г.\nНормадан сәл жоғары, салмақ қосу үшін бұл қорқынышты емес.`
      : `📊 Бүгін ${fmt(nk)} ккал-дың ${fmt(k)} ккал, бұл нормадан жоғары.\nЕртең нормада болуға тырысыңыз.`,
    uz: (t, k, nk, p, np) => t === "ok" ? (np && p < np * 0.9 ? `✅ Bugun kaloriya me’yorda: ${fmt(nk)} kkal dan ${fmt(k)} kkal.\nOqsil ${fmt(np)} g dan ${fmt(p)} g, ertaga to‘ldirishga harakat qiling.` : `✅ Bugun me’yorda: ${fmt(nk)} kkal dan ${fmt(k)} kkal, oqsil ${fmt(p)} g.\nShunday davom eting!`)
      : t === "lo" ? `📊 Bugun ${fmt(nk)} kkal dan ${fmt(k)} kkal, oqsil ${fmt(p)} g.\nYana nimadir yegan bo‘lsangiz, kundalikka qo‘shing.`
      : t === "hig" ? `📊 Bugun ${fmt(nk)} kkal dan ${fmt(k)} kkal, oqsil ${fmt(p)} g.\nMe’yordan biroz yuqori, vazn to‘plash uchun bu qo‘rqinchli emas.`
      : `📊 Bugun ${fmt(nk)} kkal dan ${fmt(k)} kkal, bu me’yordan yuqori.\nErtaga me’yorda bo‘lishga harakat qiling.`,
  },
  overLose: {
    ru: "🤍 Сегодня вышло больше нормы, и это нормально.\nОдин день не сбивает прогресс, завтра просто продолжай как обычно.",
    en: "🤍 Today you went over your norm, and that’s okay.\nOne day doesn’t undo your progress, just carry on as usual tomorrow.",
    kk: "🤍 Бүгін нормадан асып кетті, бұл қалыпты.\nБір күн нәтижені бұзбайды, ертең әдеттегідей жалғастырыңыз.",
    uz: "🤍 Bugun me’yordan oshdi, bu normal.\nBir kun natijani buzmaydi, ertaga odatdagidek davom eting.",
  },
  // вес стоит на месте около трёх недель (в приложении есть подсказка, что поменять)
  plat: {
    ru: "📉 За три недели вес почти не приблизился к цели.\nПосмотри в приложении, что может мешать прогрессу.",
    en: "📉 Your weight barely moved toward your goal over three weeks.\nCheck the app for a tip on what may be slowing progress.",
    kk: "📉 Үш аптада салмақ мақсатқа айтарлықтай жақындамады.\nІлгерілеуге не кедергі болуы мүмкін екенін қосымшадан қараңыз.",
    uz: "📉 Uch hafta ichida vazn maqsadga deyarli yaqinlashmadi.\nNatijaga nima xalaqit berishi mumkinligini ilovada ko‘ring.",
  },
  // короткие тексты: две строки, первая главное, вторая что сделать
  streak: {
    ru: (n, sx) => n === 1 ? `🔥 Вчера ты ${sx === "f" ? "начала" : "начал"} серию.\nНе забудь добавить еду сегодня, чтобы серия продолжилась.` : `🔥 Серия из ${n} ${plural(n, "дня", "дней", "дней")} сгорит в полночь.\nДобавь хотя бы один приём пищи.`,
    en: (n) => n === 1 ? "🔥 You started a streak yesterday.\nDon’t forget to log a meal today to keep it going." : `🔥 Your ${n}-day streak ends at midnight.\nAdd at least one meal.`,
    kk: (n) => n === 1 ? "🔥 Кеше серия бастадыңыз.\nСерия жалғасуы үшін бүгін тамақ қосуды ұмытпаңыз." : `🔥 ${n} күндік серия түн ортасында үзіледі.\nКемінде бір тамақты қосыңыз.`,
    uz: (n) => n === 1 ? "🔥 Kecha seriya boshladingiz.\nSeriya davom etishi uchun bugun ovqat qo‘shishni unutmang." : `🔥 ${n} kunlik seriya yarim tunda uziladi.\nKamida bitta ovqatni qo‘shing.`,
  },
  miss: {
    ru: "🌱 Вчера без записей, это не страшно.\nОтметь еду сегодня и начни новую серию.",
    en: "🌱 No entries yesterday, that's fine.\nLog a meal today to start a new streak.",
    kk: "🌱 Кеше жазба болмады, ештеңе етпейді.\nБүгін тамақты белгілеп, жаңа серия бастаңыз.",
    uz: "🌱 Kecha yozuv bo‘lmadi, hech qisi yo‘q.\nBugun ovqatni belgilab, yangi seriya boshlang.",
  },
  first: {
    ru: "🍳 Начни дневник с завтрака.\nСфотографируй его, Nomi посчитает калории за пару секунд.",
    en: "🍳 Start your diary with breakfast.\nTake a photo of it, Nomi will count the calories in a couple of seconds.",
    kk: "🍳 Күнделікті таңғы астан бастаңыз.\nОны суретке түсіріңіз, Nomi калорияны бірнеше секундта есептейді.",
    uz: "🍳 Kundalikni nonushtadan boshlang.\nUni suratga oling, Nomi kaloriyani bir necha soniyada hisoblaydi.",
  },
  first2: {
    ru: "🍽 Твоя норма готова.\nСфотографируй, что ешь, и Nomi посчитает калории за пару секунд.",
    en: "🍽 Your daily norm is ready.\nTake a photo of what you eat, and Nomi will count the calories in a couple of seconds.",
    kk: "🍽 Нормаңыз дайын.\nНе жеп отырғаныңызды суретке түсіріңіз, Nomi калорияны бірнеше секундта есептейді.",
    uz: "🍽 Me’yoringiz tayyor.\nNima yeyotganingizni suratga oling, Nomi kaloriyani bir necha soniyada hisoblaydi.",
  },
  setup: {
    ru: "⚙️ Осталась настройка, это минута.\nУкажи цель, и Nomi рассчитает твою норму.",
    en: "⚙️ Just the setup left, it takes a minute.\nSet your goal and Nomi will calculate your norm.",
    kk: "⚙️ Тек баптау қалды, бір минут.\nМақсатыңызды көрсетіңіз, Nomi нормаңызды есептейді.",
    uz: "⚙️ Faqat sozlash qoldi, bir daqiqa.\nMaqsadingizni kiriting, Nomi me’yoringizni hisoblaydi.",
  },
  halfK: {
    ru: (pct) => `⏰ Половина дня позади, а съедено ${pct}% нормы.\nСтарайся не пропускать следующий приём пищи.`,
    en: (pct) => `⏰ Half the day is gone and you've eaten ${pct}% of your norm.\nTry not to skip your next meal.`,
    kk: (pct) => `⏰ Күннің жартысы өтті, норманың ${pct}% ғана желінді.\nКелесі тамақты өткізіп алмауға тырысыңыз.`,
    uz: (pct) => `⏰ Kunning yarmi o‘tdi, me’yorning ${pct}% i yeyildi.\nKeyingi ovqatni o‘tkazib yubormaslikka harakat qiling.`,
  },
  halfP: {
    ru: (p, np) => `🥩 Белка пока ${p} г из ${np}.\nНе забудь добавить белок в следующий приём пищи.`,
    en: (p, np) => `🥩 Protein so far: ${p} g of ${np}.\nDon’t forget to add protein to your next meal.`,
    kk: (p, np) => `🥩 Әзірге ақуыз ${np} г-ның ${p} г.\nКелесі тамаққа ақуыз қосуды ұмытпаңыз.`,
    uz: (p, np) => `🥩 Hozircha oqsil ${np} g dan ${p} g.\nKeyingi ovqatga oqsil qo‘shishni unutmang.`,
  },
  forgot: {
    ru: (k, nk) => `📝 Сегодня записано ${fmt(k)} из ${fmt(nk)} ккал.\nЕсли было что-то ещё, добавь, чтобы день посчитался верно.`,
    en: (k, nk) => `📝 Logged today: ${fmt(k, "en")} of ${fmt(nk, "en")} kcal.\nIf you ate more, add it so the day counts correctly.`,
    kk: (k, nk) => `📝 Бүгін ${fmt(nk)} ккал-дың ${fmt(k)} ккал жазылды.\nТағы жесеңіз, күн дұрыс есептелуі үшін қосыңыз.`,
    uz: (k, nk) => `📝 Bugun ${fmt(nk)} kkal dan ${fmt(k)} kkal yozildi.\nYana yegan bo‘lsangiz, kun to‘g‘ri hisoblanishi uchun qo‘shing.`,
  },
  prot: {
    ru: (left, lose) => `🥩 До нормы белка ещё ${left} г.\n` + (lose ? "Если всё записано, завтра обрати внимание на белок в основных приёмах пищи." : "Успей добрать его до конца дня."),
    en: (left, lose) => `🥩 ${left} g of protein left to your norm.\n` + (lose ? "If your diary is complete, make protein part of your main meals tomorrow." : "Try to reach it before the day ends."),
    kk: (left, lose) => `🥩 Ақуыз нормасына дейін тағы ${left} г.\n` + (lose ? "Бәрі жазылса, ертең негізгі ас мәзіріндегі ақуызға көңіл бөліңіз." : "Оны күн соңына дейін толтырып үлгеріңіз."),
    uz: (left, lose) => `🥩 Oqsil me’yorigacha yana ${left} g.\n` + (lose ? "Hammasi yozilgan bo‘lsa, ertaga asosiy ovqatlardagi oqsilga e’tibor bering." : "Uni kun oxirigacha to‘ldirishga ulguring."),
  },
  gain: {
    ru: (k) => `💪 До нормы ещё ${fmt(k)} ккал.\nДля набора массы важно добирать калории каждый день.`,
    en: (k) => `💪 ${fmt(k, "en")} kcal left to your norm.\nTo gain weight, reach your calories every day.`,
    kk: (k) => `💪 Нормаға дейін тағы ${fmt(k)} ккал.\nСалмақ қосу үшін калорияны күн сайын толтырыңыз.`,
    uz: (k) => `💪 Me’yorgacha yana ${fmt(k)} kkal.\nVazn to‘plash uchun kaloriyani har kuni to‘ldiring.`,
  },
  weigh: {
    ru: (n) => (n ? `⚖️ Пора взвеситься, последний вес записан ${n} ${n % 10 === 1 && n % 100 !== 11 ? "день" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "дня" : "дней"} назад.` : "⚖️ Пора взвеситься.") + "\nЖелательно утром натощак, так норма будет точнее.",
    en: (n) => (n ? `⚖️ Time to weigh in, your last weight was logged ${n} days ago.` : "⚖️ Time to weigh in.") + "\nIdeally in the morning on an empty stomach, so your norm is more accurate.",
    kk: (n) => (n ? `⚖️ Салмақ өлшейтін уақыт, соңғы салмақ ${n} күн бұрын жазылған.` : "⚖️ Салмақ өлшейтін уақыт.") + "\nТаңертең аш қарынға өлшеген жөн, сонда норма дәлірек болады.",
    uz: (n) => (n ? `⚖️ Vazn o‘lchash vaqti, oxirgi vazn ${n} kun oldin yozilgan.` : "⚖️ Vazn o‘lchash vaqti.") + "\nErtalab och qoringa o‘lchagan ma’qul, shunda me’yor aniqroq bo‘ladi.",
  },
  back: {
    ru: "👋 Три дня без записей.\nПора возвращаться в режим, хватит одного приёма пищи.",
    en: "👋 Three days without entries.\nTime to get back on track, one meal is enough.",
    kk: "👋 Үш күн бойы жазба жоқ.\nРежимге оралатын уақыт, бір тамақ жеткілікті.",
    uz: "👋 Uch kundan beri yozuv yo‘q.\nRejimga qaytish vaqti, bitta ovqat kifoya.",
  },
  back7: {
    ru: "😢 Уже неделя без записей.\nНачни заново с одного блюда, пора возвращаться.",
    en: "😢 A week without entries already.\nStart again with one meal, it’s time to come back.",
    kk: "😢 Бір апта бойы жазба жоқ.\nБір тағамнан қайта бастаңыз, оралатын уақыт келді.",
    uz: "😢 Bir haftadan beri yozuv yo‘q.\nBitta taomdan qayta boshlang, qaytish vaqti keldi.",
  },
  week(l, w, pc, st, wk) {
    // 2.1.427: «Итоги прошлой недели», в понедельник 10:00 за пн–вс; 2.1.307 (владелец): «Итоги твоей недели», «Записи: 5 из 7 дней», «В норме калорий: 3 дня»; последняя фраза учитывает, куда уходили дни мимо нормы (o/u из приложения; у старых приложений их нет)
    const dd = { ru: (n) => `${n} ${plural(n, "день", "дня", "дней")}`, en: (n) => `${n} ${n === 1 ? "day" : "days"}`, kk: (n) => `${n} күн`, uz: (n) => `${n} kun` }[l];
    const W = {
      ru: [`🎉 Итоги прошлой недели\n\nЗаписи: ${w.days} из 7 дней\nВ норме калорий: ${dd(w.inNorm)}\nСреднее по дням с записями: ${fmt(w.avgK)} ккал и ${fmt(w.avgP)} г белка`, "Темп", "по плану", (x) => `впереди плана на ${x} кг`, (x) => `отставание от плана ${x} кг`, (x) => `вес за неделю ${x} кг`, (x, d) => `Текущий этап цели: ${x} кг к ${d}.`, ["Сильная неделя, так держать!", "Неплохо! На этой неделе постарайся добавить ещё пару дней в норме калорий.", "Результат даёт регулярность: постарайся держать норму калорий хотя бы 4 дня из 7.", "В дневнике часто больше калорий, чем в плане. На этой неделе постарайся держаться нормы хотя бы 4 дня.", "В дневнике часто меньше калорий, чем в плане. Проверь, всё ли внесено."]],
      en: [`🎉 Last week’s summary\n\nEntries: ${w.days} of 7 days\nWithin the calorie norm: ${dd(w.inNorm)}\nAverage on logged days: ${fmt(w.avgK, "en")} kcal and ${fmt(w.avgP, "en")} g of protein`, "Pace", "on plan", (x) => `ahead of plan by ${x} kg`, (x) => `behind plan by ${x} kg`, (x) => `weight this week ${x} kg`, (x, d) => `Current goal stage: ${x} kg by ${d}.`, ["Strong week, keep it up!", "Not bad! This week try to add a couple more days within the calorie norm.", "Consistency brings results: try to stay within the calorie norm at least 4 days out of 7.", "Logged calories were often above your target. This week try to stay within it at least 4 days.", "Logged calories were often below your target. Check whether anything’s missing."]],
      kk: [`🎉 Өткен аптаның қорытындысы\n\nЖазбалар: 7 күннің ${w.days} күні\nКалория нормасында: ${dd(w.inNorm)}\nЖазбасы бар күндердің орташа мәні: ${fmt(w.avgK)} ккал және ${fmt(w.avgP)} г ақуыз`, "Қарқын", "жоспар бойынша", (x) => `жоспардан ${x} кг алда`, (x) => `жоспардан ${x} кг артта`, (x) => `аптадағы салмақ ${x} кг`, (x, d) => `Мақсаттың ағымдағы кезеңі: ${x} кг, мерзімі: ${d}.`, ["Күшті апта, осылай жалғастырыңыз!", "Жаман емес! Осы аптада калория нормасында тағы бірнеше күн қосуға тырысыңыз.", "Нәтижені тұрақтылық береді: 7 күннің кемінде 4 күнінде калория нормасында болуға тырысыңыз.", "Күнделікте калория мөлшері жиі мақсаттан асты. Осы аптада кемінде 4 күн нормада болуға тырысыңыз.", "Күнделікте калория мөлшері жиі мақсаттан төмен болды. Бәрі жазылғанын тексеріңіз."]],
      uz: [`🎉 O‘tgan hafta yakuni\n\nYozuvlar: 7 kundan ${w.days} kun\nKaloriya me’yorida: ${dd(w.inNorm)}\nYozuv bor kunlar bo‘yicha o‘rtacha: ${fmt(w.avgK)} kkal va ${fmt(w.avgP)} g oqsil`, "Sur’at", "reja bo‘yicha", (x) => `rejadan ${x} kg oldinda`, (x) => `rejadan ${x} kg orqada`, (x) => `haftalik vazn ${x} kg`, (x, d) => `Maqsadning joriy bosqichi: ${x} kg, muddati: ${d}.`, ["Kuchli hafta, shunday davom eting!", "Yomon emas! Bu haftada kaloriya me’yorida yana bir necha kun qo‘shishga harakat qiling.", "Natijani muntazamlik beradi: 7 kundan kamida 4 kunida kaloriya me’yorida bo‘lishga harakat qiling.", "Kundalikda kaloriyalar ko‘pincha maqsaddan oshgan. Bu haftada kamida 4 kun me’yorda bo‘lishga harakat qiling.", "Kundalikda kaloriyalar ko‘pincha maqsaddan kam bo‘lgan. Hammasi yozilganini tekshiring."]],
    }[l];
    let t = W[0];
    // 2.1.307 (владелец): строка «Темп» убрана, «Текущий этап цели» осталась (если есть цель)
    if (st) t += `\n\n${W[6](dec(l, st.to), date(l, st.d))}`;
    const tl = wkLine(l, wk);
    if (tl) t += `\n\n${tl}`;
    const o = Number.isInteger(w.o) ? w.o : 0, u = Number.isInteger(w.u) ? w.u : 0;
    return t + `\n\n${w.inNorm >= 5 ? W[7][0] : w.inNorm >= 3 ? W[7][1] : o >= 3 && o > u ? W[7][3] : u >= 3 && u > o ? W[7][4] : W[7][2]}`;
  },
};
// строка о задании недели в воскресных итогах; wk = { it: [{ m, n, g, ok, bx }] } только за текущую неделю (проверяет worker)
function wkLine(l, wk) {
  if (!wk || !Array.isArray(wk.it) || !wk.it.length) return "";
  const it = wk.it.filter((x) => x && Number.isInteger(x.n) && x.n >= 1 && x.n <= 7), main = it.filter((x) => !x.bx), bx = it.find((x) => x.bx);
  if (!main.length) return "";
  const D = { ru: (n) => `${n} ${plural(n, "дня", "дней", "дней")}`, en: (n) => `${n} ${n === 1 ? "day" : "days"}`, kk: (n) => `${n} күн`, uz: (n) => `${n} kun` }[l];
  const allOk = main.every((x) => x.ok) && (!bx || bx.ok);
  if (allOk && (bx || main.length > 1)) return { ru: "✅ Все задания недели выполнены.", en: "✅ All weekly tasks completed.", kk: "✅ Апта тапсырмаларының бәрі орындалды.", uz: "✅ Hafta vazifalarining barchasi bajarildi." }[l];
  // При нескольких основных заданиях не выдаём счётчик одного пункта за общий итог недели.
  if (main.length > 1) {
    const g = main.filter((x) => x.ok).length, n = main.length; // незакрытый бонус не делает неделю хуже
    return { ru: `Задания недели: выполнено ${g} из ${n}.`, en: `Weekly tasks: ${g} of ${n} completed.`, kk: `Апта тапсырмалары: ${n} тапсырмадан ${g} орындалды.`, uz: `Hafta vazifalari: ${n} tadan ${g} tasi bajarildi.` }[l];
  }
  if (main.every((x) => x.ok)) return { ru: "✅ Задание недели выполнено.", en: "✅ Weekly task completed.", kk: "✅ Апта тапсырмасы орындалды.", uz: "✅ Hafta vazifasi bajarildi." }[l];
  const x = main.find((y) => !y.ok), g = Math.max(0, Math.min(x.g | 0, x.n | 0)), n = x.n | 0;
  const a = { ru: `Задание недели: выполнено ${g} из ${D(n)}.`, en: `Weekly task: ${g} of ${D(n)} done.`, kk: `Апта тапсырмасы: ${g} / ${D(n)} орындалды.`, uz: `Hafta vazifasi: ${g} / ${D(n)} bajarildi.` }[l];
  const last = n - g === 1 && wk.today ? { ru: " Сегодня ещё можно успеть.", en: " You can still make it today.", kk: " Бүгін әлі үлгеруге болады.", uz: " Bugun hali ulgurish mumkin." }[l] : "";
  return a + last;
}
export { cap };
