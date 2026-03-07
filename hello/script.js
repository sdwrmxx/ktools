
const translations = {
    ru: { title: "Привет, мир!",       button: "Изменить цвет",  eyebrow: "Страница приветствия", lang: "Язык" },
    en: { title: "Hello, world!",       button: "Change color",   eyebrow: "Hello page",           lang: "Language" },
    uk: { title: "Привіт, світ!",       button: "Змінити колір",  eyebrow: "Сторінка привітання",  lang: "Мова" },
    pl: { title: "Witaj, świecie!",     button: "Zmień kolor",    eyebrow: "Strona powitania",     lang: "Język" },
    zh: { title: "你好，世界！",          button: "改变颜色",        eyebrow: "问候页面",              lang: "语言" },
    ko: { title: "안녕하세요, 세계!",     button: "색 변경",         eyebrow: "인사 페이지",           lang: "언어" },
    ja: { title: "こんにちは、世界！",     button: "色を変える",      eyebrow: "挨拶ページ",            lang: "言語" },
    ar: { title: "مرحبا، العالم!",       button: "تغيير اللون",    eyebrow: "صفحة الترحيب",         lang: "اللغة" },
    es: { title: "¡Hola, mundo!",       button: "Cambiar color",  eyebrow: "Página de saludo",     lang: "Idioma" },
    de: { title: "Hallo, Welt!",         button: "Farbe ändern",   eyebrow: "Begrüßungsseite",      lang: "Sprache" },
    fr: { title: "Bonjour, le monde!",  button: "Changer couleur",eyebrow: "Page d'accueil",       lang: "Langue" },
};

const langFlags = { ru:'🇷🇺', en:'🇬🇧', uk:'🇺🇦', pl:'🇵🇱', zh:'🇨🇳', ko:'🇰🇷', ja:'🇯🇵', ar:'🇸🇦', es:'🇪🇸', de:'🇩🇪', fr:'🇫🇷' };
const langNames = { ru:'Русский', en:'English', uk:'Українська', pl:'Polski', zh:'中文', ko:'한국어', ja:'日本語', ar:'العربية', es:'Español', de:'Deutsch', fr:'Français' };

const STORAGE_THEME_KEY = 'md3-theme';
const STORAGE_LANG_KEY  = 'md3-hello-lang';

// M3 color palette for the color change feature
const colors = [
    '#D0BCFF', // primary (purple)
    '#EFB8C8', // tertiary (pink)
    '#80CBC4', // teal
    '#FFD54F', // amber
    '#80DEEA', // cyan
    '#CE93D8', // purple light
    '#A5D6A7', // green
    '#FF8A65', // deep orange
];
let colorIdx = 0;

// ── THEME ──
const themeToggle = document.getElementById('themeToggle');
const themeIcon   = document.getElementById('themeIcon');

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    themeIcon.textContent = theme === 'dark' ? 'light_mode' : 'dark_mode';
    localStorage.setItem(STORAGE_THEME_KEY, theme);
}
applyTheme(localStorage.getItem(STORAGE_THEME_KEY) || 'dark');
themeToggle.addEventListener('click', () => {
    applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
});

// ── LANGUAGE ──
let currentLang = 'en';

function applyLang(lang, animate = false) {
    currentLang = lang;
    document.documentElement.lang = lang;
    const t = translations[lang] || translations.en;

    const titleEl = document.getElementById('title');
    if (animate) {
        titleEl.style.opacity = '0';
        titleEl.style.transform = 'translateY(6px)';
        setTimeout(() => {
            titleEl.textContent = t.title;
            titleEl.style.transition = 'opacity 0.3s ease, transform 0.3s ease, color 0.5s';
            titleEl.style.opacity = '1';
            titleEl.style.transform = 'translateY(0)';
        }, 150);
    } else {
        titleEl.textContent = t.title;
    }

    document.getElementById('btnLabel').textContent = t.button;
    document.getElementById('eyebrow').textContent = t.eyebrow;
    document.getElementById('langFlag').textContent = langFlags[lang] || '🌍';
    document.getElementById('langName').textContent = langNames[lang] || t.lang;

    // Update selected state
    document.querySelectorAll('.lang-item').forEach(item => {
        item.classList.toggle('selected', item.dataset.lang === lang);
    });

    // RTL support
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

    try { localStorage.setItem(STORAGE_LANG_KEY, lang); } catch(e) {}
}

// ── LANG MENU ──
const langMenuWrapper = document.getElementById('langMenuWrapper');
const langTrigger     = document.getElementById('langTrigger');
const langMenu        = document.getElementById('langMenu');

langTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = langMenuWrapper.classList.toggle('open');
    langTrigger.setAttribute('aria-expanded', isOpen);
});
document.addEventListener('click', () => {
    langMenuWrapper.classList.remove('open');
    langTrigger.setAttribute('aria-expanded', 'false');
});
langMenu.addEventListener('click', e => e.stopPropagation());

document.querySelectorAll('.lang-item').forEach(item => {
    item.addEventListener('click', () => {
        applyLang(item.dataset.lang, true);
        langMenuWrapper.classList.remove('open');
        langTrigger.setAttribute('aria-expanded', 'false');
    });
});

// ── COLOR CHANGE ──
document.getElementById('changeColorButton').addEventListener('click', (e) => {
    colorIdx = (colorIdx + 1) % colors.length;
    const color = colors[colorIdx];

    // Animate title color
    const titleEl = document.getElementById('title');
    titleEl.style.color = color;

    // Ripple effect
    const ripple = document.createElement('div');
    ripple.className = 'color-ripple';
    ripple.style.background = color;
    ripple.style.left = e.clientX + 'px';
    ripple.style.top  = e.clientY + 'px';
    document.body.appendChild(ripple);
    setTimeout(() => ripple.remove(), 600);
});

// ── INIT ──
const savedLang = localStorage.getItem(STORAGE_LANG_KEY) || 'ru';
applyLang(savedLang);