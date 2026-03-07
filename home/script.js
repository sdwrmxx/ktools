
const translations = {
    en: {
        appTitle: 'Tools',
        eyebrow: 'Dashboard',
        heroTitle: 'Welcome!',
        heroSubtitle: 'A collection of useful browser-based utilities. All tools run locally — nothing is sent to a server.',
        sectionLabel: 'Utilities',
        helloTitle: 'Hello page',
        helloDesc: 'A simple greeting page',
        pgenTitle: 'Password generator',
        pgenDesc: 'Secure, customizable passwords generated in your browser',
        uuidTitle: 'UUID v4 generator',
        uuidDesc: 'Generate universally unique identifiers',
        binclockTitle: 'Binary clock',
        binclockDesc: 'Tell time in binary — a nerdy classic',
        base64Title: 'Base64 Tool',
        base64Desc: 'Encode and decode Base64 text and files',
        footerText: 'Built with Material Design 3',
    },
    ru: {
        appTitle: 'Инструменты',
        eyebrow: 'Главная',
        heroTitle: 'Добро пожаловать!',
        heroSubtitle: 'Набор полезных утилит, работающих прямо в браузере. Все операции выполняются локально — данные не отправляются на сервер.',
        sectionLabel: 'Утилиты',
        helloTitle: 'Страница приветствия',
        helloDesc: 'Простая страница с приветствием',
        pgenTitle: 'Генератор паролей',
        pgenDesc: 'Надёжные, настраиваемые пароли, создаваемые в браузере',
        uuidTitle: 'Генератор UUID v4',
        uuidDesc: 'Создание универсальных уникальных идентификаторов',
        binclockTitle: 'Двоичные часы',
        binclockDesc: 'Время в двоичном формате — привет, гики',
        base64Title: 'Инструмент Base64',
        base64Desc: 'Кодирование и декодирование Base64 для текста и файлов',
        footerText: 'Создано с использованием Material Design 3',
    }
};

const STORAGE_THEME_KEY = 'md3-theme';
const STORAGE_LANG_KEY = 'md3-lang';

const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');
const langSelect = document.getElementById('langSelect');

// ── THEME ──────────────────────────────────────────────
function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    themeIcon.textContent = theme === 'dark' ? 'light_mode' : 'dark_mode';
    localStorage.setItem(STORAGE_THEME_KEY, theme);
}

const savedTheme = localStorage.getItem(STORAGE_THEME_KEY) || 'dark';
applyTheme(savedTheme);

themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
});

// ── LANGUAGE ──────────────────────────────────────────
function applyLang(lang) {
    document.documentElement.lang = lang;
    langSelect.value = lang;
    localStorage.setItem(STORAGE_LANG_KEY, lang);
    const t = translations[lang] || translations.en;
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (t[key]) el.textContent = t[key];
    });
}

const savedLang = localStorage.getItem(STORAGE_LANG_KEY) || 'en';
applyLang(savedLang);

langSelect.addEventListener('change', () => applyLang(langSelect.value));