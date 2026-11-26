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
    ru: (n) => `Здравствуйте! Это поддержка Nomi Fit.\nОбращение №${n} открыто. Опишите вопрос или проблему, при необходимости приложите скриншоты.`,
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
  open: { ru: "Открыть Nomi", en: "Open Nomi", kk: "Nomi ашу", uz: "Nomi’ni ochish" },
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
    ru: (d) => `Nomi Plus продлён до ${d}.`,
    en: (d) => `Nomi Plus renewed until ${d}.`,
    kk: (d) => `Nomi Plus ұзартылды, мерзімі: ${d}.`,
    uz: (d) => `Nomi Plus uzaytirildi, amal qilish muddati: ${d}.`,
  },
  activated: {
    ru: (d, max) => `Nomi Plus подключён до ${d}.\n\nФото распознаются без общей очереди, до ${max} в день. Подписка продлевается сама, отменить можно в настройках Telegram, раздел «Звёзды».`,
    en: (d, max) => `Nomi Plus is active until ${d}.\n\nPhotos are recognized without the shared queue, up to ${max} a day. The subscription renews automatically, you can cancel it in Telegram settings under “Stars”.`,
    kk: (d, max) => `Nomi Plus қосылды, мерзімі: ${d}.\n\nФотолар ортақ кезексіз танылады, күніне ${max} дейін. Жазылым өздігінен ұзартылады, оны Telegram параметрлеріндегі «Жұлдыздар» бөлімінде тоқтатуға болады.`,
    uz: (d, max) => `Nomi Plus ulandi, amal qilish muddati: ${d}.\n\nSuratlar umumiy navbatsiz aniqlanadi, kuniga ${max} tagacha. Obuna avtomatik uzaytiriladi, uni Telegram sozlamalaridagi «Yulduzlar» bo‘limida bekor qilish mumkin.`,
  },
  // приглашения друзей
  refWelcome: {
    ru: (d) => `Тебя пригласил друг. Пройди настройку и запиши первое блюдо, и ты получишь ${d} дня Nomi Plus в подарок.`,
    en: (d) => `A friend invited you. Complete setup and log your first meal to get ${d} days of Nomi Plus as a gift.`,
    kk: (d) => `Сізді досыңыз шақырды. Баптаудан өтіп, алғашқы тағамды жазыңыз, сонда сыйлыққа ${d} күн Nomi Plus аласыз.`,
    uz: (d) => `Sizni do‘stingiz taklif qildi. Sozlashdan o‘ting va birinchi taomni yozing, shunda sovg‘a sifatida ${d} kun Nomi Plus olasiz.`,
  },
  refFriend: {
    ru: (n, d, max) => `Добро пожаловать в Nomi! Друг дарит тебе ${n} дня Nomi Plus, до ${d}.\nФото распознаются без очереди, до ${max} в день.`,
    en: (n, d, max) => `Welcome to Nomi! Your friend is giving you ${n} days of Nomi Plus, until ${d}.\nPhotos are recognized without the queue, up to ${max} a day.`,
    kk: (n, d, max) => `Nomi-ге қош келдіңіз! Досыңыз сізге ${n} күн Nomi Plus сыйлайды, мерзімі: ${d}.\nФотолар кезексіз танылады, күніне ${max} дейін.`,
    uz: (n, d, max) => `Nomi’ga xush kelibsiz! Do‘stingiz sizga ${n} kun Nomi Plus sovg‘a qiladi, amal qilish muddati: ${d}.\nSuratlar navbatsiz aniqlanadi, kuniga ${max} tagacha.`,
  },
  refInviter: {
    ru: (n, d) => `Друг принял твоё приглашение, спасибо!\nТебе в подарок ${n} дня Nomi Plus, до ${d}.`,
    en: (n, d) => `Your friend accepted your invitation, thank you!\nYou get ${n} days of Nomi Plus as a gift, until ${d}.`,
    kk: (n, d) => `Досыңыз шақыруыңызды қабылдады, рақмет!\nСізге сыйлыққа ${n} күн Nomi Plus, мерзімі: ${d}.`,
    uz: (n, d) => `Do‘stingiz taklifingizni qabul qildi, rahmat!\nSizga sovg‘a sifatida ${n} kun Nomi Plus, amal qilish muddati: ${d}.`,
  },
  refInviterMore: {
    ru: (n, d) => `Друг принял твоё приглашение, спасибо!\nNomi Plus продлён на ${n} дня, до ${d}.`,
    en: (n, d) => `Your friend accepted your invitation, thank you!\nNomi Plus is extended by ${n} days, until ${d}.`,
    kk: (n, d) => `Досыңыз шақыруыңызды қабылдады, рақмет!\nNomi Plus ${n} күнге ұзартылды, мерзімі: ${d}.`,
    uz: (n, d) => `Do‘stingiz taklifingizni qabul qildi, rahmat!\nNomi Plus ${n} kunga uzaytirildi, amal qilish muddati: ${d}.`,
  },
  refInviterOwner: {
    ru: "Друг принял твоё приглашение, спасибо!",
    en: "Your friend accepted your invitation, thank you!",
    kk: "Досыңыз шақыруыңызды қабылдады, рақмет!",
    uz: "Do‘stingiz taklifingizni qabul qildi, rahmat!",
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
    ru: "Подарочные дни Nomi Plus закончились.\nПродлить можно в приложении.",
    en: "Your gift days of Nomi Plus are over.\nYou can extend it in the app.",
    kk: "Nomi Plus сыйлық күндері аяқталды.\nҚосымшада ұзартуға болады.",
    uz: "Nomi Plus sovg‘a kunlari tugadi.\nIlovada uzaytirish mumkin.",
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
    ru: (m) => `Итоги ${MON.ru[m]} готовы.\nПосмотри, как прошёл твой месяц.`,
    en: (m) => `Your ${MON.en[m]} recap is ready.\nSee how your month went.`,
    kk: (m) => `${cap(MON.kk[m])} айының қорытындысы дайын.\nАйыңыз қалай өткенін қараңыз.`,
    uz: (m) => `${cap(MON.uz[m])} yakunlari tayyor.\nOyingiz qanday o‘tganini ko‘ring.`,
  },
  // 7 дней подряд с записями
  week7: {
    ru: (sx) => `Неделя без пропусков.\nТы ${sx === "f" ? "записывала" : "записывал"} еду 7 дней подряд, так и складывается привычка.`,
    en: () => "A week without gaps.\nYou logged food 7 days in a row, that’s how a habit forms.",
    kk: () => "Бір апта үзіліссіз.\nТамақты 7 күн қатарынан жаздыңыз, әдет осылай қалыптасады.",
    uz: () => "Bir hafta uzilishsiz.\nOvqatni 7 kun ketma-ket yozdingiz, odat shunday shakllanadi.",
  },
  // похудение, сегодня сильно больше нормы: спокойно, без упрёков
  overLose: {
    ru: "Сегодня вышло больше нормы, и это нормально.\nОдин день не сбивает прогресс, завтра просто продолжай как обычно.",
    en: "Today went over your norm, and that’s okay.\nOne day doesn’t undo your progress, just carry on as usual tomorrow.",
    kk: "Бүгін нормадан асып кетті, бұл қалыпты.\nБір күн нәтижені бұзбайды, ертең әдеттегідей жалғастырыңыз.",
    uz: "Bugun me’yordan oshdi, bu normal.\nBir kun natijani buzmaydi, ertaga odatdagidek davom eting.",
  },
  // вес стоит на месте около трёх недель (в приложении есть подсказка, что поменять)
  plat: {
    ru: "Вес стоит на месте уже около трёх недель.\nТак бывает. В приложении есть подсказка, что можно поменять.",
    en: "Your weight has held steady for about three weeks.\nIt happens. The app has a tip on what to change.",
    kk: "Салмақ үш аптадай бір орнында тұр.\nБұл болады. Қосымшада не өзгертуге болатыны туралы кеңес бар.",
    uz: "Vazn qariyb uch haftadan beri joyida turibdi.\nBu bo‘ladi. Ilovada nimani o‘zgartirish mumkinligi haqida maslahat bor.",
  },
  // короткие тексты: две строки, первая главное, вторая что сделать
  streak: {
    ru: (n, sx) => n === 1 ? `Вчера ты ${sx === "f" ? "начала" : "начал"} серию.\nДобавь еду сегодня, чтобы её не потерять.` : `Серия ${n} ${plural(n, "день", "дня", "дней")} сгорит в полночь.\nДобавь хотя бы один приём пищи.`,
    en: (n) => n === 1 ? "You started a streak yesterday.\nLog a meal today to keep it." : `Your ${n}-day streak ends at midnight.\nAdd at least one meal.`,
    kk: (n) => n === 1 ? "Кеше серия бастадыңыз.\nОны жоғалтпау үшін бүгін тамақ қосыңыз." : `${n} күндік серия түн ортасында үзіледі.\nКемінде бір тамақты қосыңыз.`,
    uz: (n) => n === 1 ? "Kecha seriya boshladingiz.\nUni yo‘qotmaslik uchun bugun ovqat qo‘shing." : `${n} kunlik seriya yarim tunda uziladi.\nKamida bitta ovqatni qo‘shing.`,
  },
  miss: {
    ru: "Вчера без записей, это не страшно.\nОтметь еду сегодня и начни новую серию.",
    en: "No entries yesterday, that's fine.\nLog a meal today to start a new streak.",
    kk: "Кеше жазба болмады, ештеңе етпейді.\nБүгін тамақты белгілеп, жаңа серия бастаңыз.",
    uz: "Kecha yozuv bo‘lmadi, hech qisi yo‘q.\nBugun ovqatni belgilab, yangi seriya boshlang.",
  },
  first: {
    ru: "Начни с одного блюда.\nСфотографируй еду, и Nomi посчитает калории.",
    en: "Start with one meal.\nTake a photo of your food and Nomi will count the calories.",
    kk: "Бір тағамнан бастаңыз.\nТамақты суретке түсіріңіз, Nomi калорияны есептейді.",
    uz: "Bitta taomdan boshlang.\nOvqatni suratga oling, Nomi kaloriyani hisoblaydi.",
  },
  setup: {
    ru: "Осталась настройка, это минута.\nУкажи цель, и Nomi рассчитает твою норму.",
    en: "Just the setup left, it takes a minute.\nSet your goal and Nomi will calculate your norm.",
    kk: "Тек баптау қалды, бір минут.\nМақсатыңызды көрсетіңіз, Nomi нормаңызды есептейді.",
    uz: "Faqat sozlash qoldi, bir daqiqa.\nMaqsadingizni kiriting, Nomi me’yoringizni hisoblaydi.",
  },
  halfK: {
    ru: (pct) => `Половина дня позади, а съедено ${pct}% нормы.\nНе пропускай следующий приём пищи.`,
    en: (pct) => `Half the day is gone and you've eaten ${pct}% of your norm.\nDon't skip your next meal.`,
    kk: (pct) => `Күннің жартысы өтті, норманың ${pct}% ғана желінді.\nКелесі тамақты өткізіп алмаңыз.`,
    uz: (pct) => `Kunning yarmi o‘tdi, me’yorning ${pct}% i yeyildi.\nKeyingi ovqatni o‘tkazib yubormang.`,
  },
  halfP: {
    ru: (p, np) => `Белка пока ${p} г из ${np}.\nДобавь белок в следующий приём пищи.`,
    en: (p, np) => `Protein so far: ${p} g of ${np}.\nAdd protein to your next meal.`,
    kk: (p, np) => `Әзірге ақуыз ${np} г-ның ${p} г.\nКелесі тамаққа ақуыз қосыңыз.`,
    uz: (p, np) => `Hozircha oqsil ${np} g dan ${p} g.\nKeyingi ovqatga oqsil qo‘shing.`,
  },
  forgot: {
    ru: (k, nk) => `Сегодня записано ${fmt(k)} из ${fmt(nk)} ккал.\nЕсли было что-то ещё, добавь, чтобы день посчитался верно.`,
    en: (k, nk) => `Logged today: ${fmt(k, "en")} of ${fmt(nk, "en")} kcal.\nIf you ate more, add it so the day counts correctly.`,
    kk: (k, nk) => `Бүгін ${fmt(nk)} ккал-дың ${fmt(k)} ккал жазылды.\nТағы жесеңіз, күн дұрыс есептелуі үшін қосыңыз.`,
    uz: (k, nk) => `Bugun ${fmt(nk)} kkal dan ${fmt(k)} kkal yozildi.\nYana yegan bo‘lsangiz, kun to‘g‘ri hisoblanishi uchun qo‘shing.`,
  },
  prot: {
    ru: (left) => `До нормы белка ещё ${left} г.\nДобери его до конца дня.`,
    en: (left) => `${left} g of protein left to your norm.\nTry to reach it by the end of the day.`,
    kk: (left) => `Ақуыз нормасына дейін тағы ${left} г.\nОны күн соңына дейін толтырыңыз.`,
    uz: (left) => `Oqsil me’yorigacha yana ${left} g.\nUni kun oxirigacha to‘ldiring.`,
  },
  gain: {
    ru: (k) => `До нормы ещё ${fmt(k)} ккал.\nДля набора массы важно добирать калории каждый день.`,
    en: (k) => `${fmt(k, "en")} kcal left to your norm.\nTo gain weight, reach your calories every day.`,
    kk: (k) => `Нормаға дейін тағы ${fmt(k)} ккал.\nСалмақ қосу үшін калорияны күн сайын толтырыңыз.`,
    uz: (k) => `Me’yorgacha yana ${fmt(k)} kkal.\nVazn to‘plash uchun kaloriyani har kuni to‘ldiring.`,
  },
  weigh: {
    ru: (n) => (n ? `Пора взвеситься, последний вес записан ${n} ${n % 10 === 1 && n % 100 !== 11 ? "день" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "дня" : "дней"} назад.` : "Пора взвеситься.") + "\nЖелательно утром натощак, так норма будет точнее.",
    en: (n) => (n ? `Time to weigh in, your last weight was logged ${n} days ago.` : "Time to weigh in.") + "\nIdeally in the morning on an empty stomach, so your norm is more accurate.",
    kk: (n) => (n ? `Салмақ өлшейтін уақыт, соңғы салмақ ${n} күн бұрын жазылған.` : "Салмақ өлшейтін уақыт.") + "\nТаңертең аш қарынға өлшеген жөн, сонда норма дәлірек болады.",
    uz: (n) => (n ? `Vazn o‘lchash vaqti, oxirgi vazn ${n} kun oldin yozilgan.` : "Vazn o‘lchash vaqti.") + "\nErtalab och qoringa o‘lchagan ma’qul, shunda me’yor aniqroq bo‘ladi.",
  },
  back: {
    ru: "Три дня без записей.\nПора возвращаться в режим, хватит одного приёма пищи.",
    en: "Three days without entries.\nTime to get back on track, one meal is enough.",
    kk: "Үш күн бойы жазба жоқ.\nРежимге оралатын уақыт, бір тамақ жеткілікті.",
    uz: "Uch kundan beri yozuv yo‘q.\nRejimga qaytish vaqti, bitta ovqat kifoya.",
  },
  back7: {
    ru: "Неделя без записей.\nНачни заново с одного блюда, это полминуты.",
    en: "A week without entries.\nStart again with one meal, it takes half a minute.",
    kk: "Бір апта бойы жазба жоқ.\nБір тағамнан қайта бастаңыз, бұл жарты минут.",
    uz: "Bir haftadan beri yozuv yo‘q.\nBitta taomdan qayta boshlang, bu yarim daqiqa.",
  },
  week(l, w, pc, st) {
    const W = {
      ru: [`Итоги недели\n\nДней с записями: ${w.days} из 7\nВ норме калорий: ${w.inNorm}\nВ среднем ${fmt(w.avgK)} ккал и ${fmt(w.avgP)} г белка в день`, "Темп", "по плану", (x) => `впереди плана на ${x} кг`, (x) => `отставание от плана ${x} кг`, (x) => `вес за неделю ${x} кг`, (x, d) => `Текущий этап цели: ${x} кг к ${d}.`, ["Сильная неделя. Так и держать.", "Неплохо. На следующей неделе добавь ещё пару дней в норме.", "Результат даёт регулярность: попробуй держать норму хотя бы 4 дня из 7."]],
      en: [`Week summary\n\nDays with entries: ${w.days} of 7\nWithin the calorie norm: ${w.inNorm}\nOn average ${fmt(w.avgK, "en")} kcal and ${fmt(w.avgP, "en")} g of protein a day`, "Pace", "on plan", (x) => `ahead of plan by ${x} kg`, (x) => `behind plan by ${x} kg`, (x) => `weight this week ${x} kg`, (x, d) => `Current goal stage: ${x} kg by ${d}.`, ["Strong week. Keep it up.", "Not bad. Next week add a couple more days within the norm.", "Consistency brings results: try to stay within the norm at least 4 days out of 7."]],
      kk: [`Апта қорытындысы\n\nЖазбасы бар күндер: ${w.days} / 7\nКалория нормасында: ${w.inNorm}\nОрта есеппен күніне ${fmt(w.avgK)} ккал және ${fmt(w.avgP)} г ақуыз`, "Қарқын", "жоспар бойынша", (x) => `жоспардан ${x} кг алда`, (x) => `жоспардан ${x} кг артта`, (x) => `аптадағы салмақ ${x} кг`, (x, d) => `Мақсаттың ағымдағы кезеңі: ${x} кг, мерзімі: ${d}.`, ["Күшті апта. Осылай жалғастырыңыз.", "Жаман емес. Келесі аптада нормада тағы бірнеше күн қосыңыз.", "Нәтижені тұрақтылық береді: 7 күннің кемінде 4 күнінде нормада болуға тырысыңыз."]],
      uz: [`Hafta yakuni\n\nYozuvli kunlar: ${w.days} / 7\nKaloriya me’yorida: ${w.inNorm}\nO‘rtacha kuniga ${fmt(w.avgK)} kkal va ${fmt(w.avgP)} g oqsil`, "Sur’at", "reja bo‘yicha", (x) => `rejadan ${x} kg oldinda`, (x) => `rejadan ${x} kg orqada`, (x) => `haftalik vazn ${x} kg`, (x, d) => `Maqsadning joriy bosqichi: ${x} kg, muddati: ${d}.`, ["Kuchli hafta. Shunday davom eting.", "Yomon emas. Keyingi haftada me’yorda yana bir necha kun qo‘shing.", "Natijani muntazamlik beradi: 7 kundan kamida 4 kunida me’yorda bo‘lishga harakat qiling."]],
    }[l];
    let t = W[0];
    if (pc && !pc.brk) t += `\n\n${W[1]}: ${Math.abs(pc.diff) <= 0.5 ? W[2] : pc.diff > 0 ? W[3](dec(l, pc.diff)) : W[4](dec(l, -pc.diff))}${pc.pw != null ? `, ${W[5]((pc.pw > 0 ? "+" : pc.pw < 0 ? "−" : "") + dec(l, Math.abs(pc.pw)))}` : ""}.`;
    if (st) t += `\n\n${W[6](dec(l, st.to), date(l, st.d))}`;
    return t + `\n\n${w.inNorm >= 5 ? W[7][0] : w.inNorm >= 3 ? W[7][1] : W[7][2]}`;
  },
};
export { cap };
