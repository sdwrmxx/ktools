
const translations = {
    en: {
        pageTitle: 'Password generator',
        generatedLabel: 'Generated password',
        refreshBtn: 'Refresh',
        copyBtn: 'Copy',
        lengthLabel: 'Length',
        charactersLabel: 'Characters',
        charsetsLabel: 'Character sets',
        lowercaseLabel: 'Lowercase',
        uppercaseLabel: 'Uppercase',
        numbersLabel: 'Numbers',
        specialLabel: 'Special',
        customLabel: 'Custom characters',
        footerText: 'Built with Material Design 3',
        copiedMsg: 'Password copied to clipboard!',
        noCharset: 'Select at least one character set.',
        strengthWeak: 'Weak',
        strengthMedium: 'Medium',
        strengthStrong: 'Strong',
        strengthVeryStrong: 'Very strong',
    },
    ru: {
        pageTitle: 'Генератор паролей',
        generatedLabel: 'Сгенерированный пароль',
        refreshBtn: 'Обновить',
        copyBtn: 'Копировать',
        lengthLabel: 'Длина',
        charactersLabel: 'Символов',
        charsetsLabel: 'Наборы символов',
        lowercaseLabel: 'Строчные',
        uppercaseLabel: 'Прописные',
        numbersLabel: 'Цифры',
        specialLabel: 'Спецсимволы',
        customLabel: 'Свои символы',
        footerText: 'Создано с использованием Material Design 3',
        copiedMsg: 'Пароль скопирован в буфер обмена!',
        noCharset: 'Выберите хотя бы один набор символов.',
        strengthWeak: 'Слабый',
        strengthMedium: 'Средний',
        strengthStrong: 'Сильный',
        strengthVeryStrong: 'Очень сильный',
    }
};

const STORAGE_THEME_KEY = 'md3-theme';
const STORAGE_LANG_KEY  = 'md3-lang';

// ── ELEMENTS ──────────────────────────────────────────
const lengthRange     = document.getElementById('lengthRange');
const lengthNumber    = document.getElementById('lengthNumber');
const sliderDisplay   = document.getElementById('sliderDisplay');
const lowercaseCb     = document.getElementById('lowercase');
const uppercaseCb     = document.getElementById('uppercase');
const numbersCb       = document.getElementById('numbers');
const specialCb       = document.getElementById('special');
const customCheck     = document.getElementById('customCheck');
const customCharsInput= document.getElementById('customCharsInput');
const passwordOutput  = document.getElementById('passwordOutput');
const refreshBtn      = document.getElementById('refreshBtn');
const copyBtn         = document.getElementById('copyBtn');
const copyBtnText     = document.getElementById('copyBtnText');
const copyIcon        = document.getElementById('copyIcon');
const snackbar        = document.getElementById('snackbar');
const snackbarText    = document.getElementById('snackbarText');
const themeToggle     = document.getElementById('themeToggle');
const themeIcon       = document.getElementById('themeIcon');
const langSelect      = document.getElementById('langSelect');
const strengthBars    = [1,2,3,4].map(i => document.getElementById('sb' + i));
const strengthLabel   = document.getElementById('strengthLabel');

const lowercaseChars  = 'abcdefghijklmnopqrstuvwxyz';
const uppercaseChars  = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const numberChars     = '0123456789';
const specialChars    = '!@#$%^&*()_+[]{}|;:,.<>?/`~';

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
let currentLang = 'en';
function applyLang(lang) {
    currentLang = lang;
    document.documentElement.lang = lang;
    langSelect.value = lang;
    localStorage.setItem(STORAGE_LANG_KEY, lang);
    const t = translations[lang] || translations.en;
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (t[key] !== undefined) {
            if (el.tagName === 'INPUT') el.placeholder = t[key];
            else el.textContent = t[key];
        }
    });
}
const savedLang = localStorage.getItem(STORAGE_LANG_KEY) || 'en';
applyLang(savedLang);
langSelect.addEventListener('change', () => applyLang(langSelect.value));

// ── SLIDER PROGRESS ───────────────────────────────────
function updateSliderTrack() {
    const min = +lengthRange.min, max = +lengthRange.max, val = +lengthRange.value;
    const pct = ((val - min) / (max - min)) * 100;
    lengthRange.style.setProperty('--range-progress', pct + '%');
    sliderDisplay.textContent = val;
}

// ── CRYPTO RNG ────────────────────────────────────────
function getRandomInt(max) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] % max;
}

// ── STRENGTH ──────────────────────────────────────────
function calcStrength(password, charsetSize) {
    const len = password.length;
    const entropy = len * Math.log2(charsetSize || 1);
    if (entropy < 36)  return 1;
    if (entropy < 60)  return 2;
    if (entropy < 80)  return 3;
    return 4;
}
function updateStrength(password, charsetSize) {
    const t = translations[currentLang];
    const level = calcStrength(password, charsetSize);
    const classes = ['active-weak','active-medium','active-strong','active-strong'];
    const labels = [t.strengthWeak, t.strengthMedium, t.strengthStrong, t.strengthVeryStrong];
    const colorClass = level <= 1 ? 'active-weak' : level === 2 ? 'active-medium' : 'active-strong';
    strengthBars.forEach((bar, i) => {
        bar.className = 'strength-bar' + (i < level ? ' ' + colorClass : '');
    });
    strengthLabel.textContent = password ? labels[level - 1] : '';
    strengthLabel.style.color = level <= 1
        ? 'var(--md-sys-color-error)'
        : level === 2 ? '#F4B400' : '#34A853';
}

// ── GENERATE ──────────────────────────────────────────
function generatePassword() {
    let charSet = '';
    if (lowercaseCb.checked)  charSet += lowercaseChars;
    if (uppercaseCb.checked)  charSet += uppercaseChars;
    if (numbersCb.checked)    charSet += numberChars;
    if (specialCb.checked)    charSet += specialChars;
    if (customCheck.checked && customCharsInput.value) charSet += customCharsInput.value;

    const length = Math.min(Math.max(+lengthNumber.value || 16, 3), 1000);
    const t = translations[currentLang];

    if (!charSet) {
        passwordOutput.textContent = t.noCharset;
        passwordOutput.classList.add('error-text');
        updateStrength('', 0);
        return;
    }
    passwordOutput.classList.remove('error-text');

    let password = '';
    for (let i = 0; i < length; i++) {
        password += charSet[getRandomInt(charSet.length)];
    }
    passwordOutput.textContent = password;
    updateStrength(password, charSet.length);
}

// ── SYNC CONTROLS ────────────────────────────────────
lengthRange.addEventListener('input', () => {
    lengthNumber.value = lengthRange.value;
    updateSliderTrack();
    generatePassword();
});
lengthNumber.addEventListener('input', () => {
    lengthRange.value = lengthNumber.value;
    updateSliderTrack();
    generatePassword();
});

[lowercaseCb, uppercaseCb, numbersCb, specialCb].forEach(cb =>
    cb.addEventListener('change', generatePassword));
refreshBtn.addEventListener('click', generatePassword);

customCheck.addEventListener('change', () => {
    customCharsInput.disabled = !customCheck.checked;
    generatePassword();
});
customCharsInput.addEventListener('input', generatePassword);

// ── COPY ──────────────────────────────────────────────
let snackTimer;
function showSnackbar() {
    clearTimeout(snackTimer);
    snackbarText.textContent = (translations[currentLang] || translations.en).copiedMsg;
    snackbar.classList.add('show');
    snackTimer = setTimeout(() => snackbar.classList.remove('show'), 2800);
}

copyBtn.addEventListener('click', () => {
    const pwd = passwordOutput.textContent;
    const t = translations[currentLang];
    if (!pwd || pwd === t.noCharset) return;
    navigator.clipboard.writeText(pwd).then(() => {
        copyIcon.textContent = 'check';
        copyBtnText.textContent = translations[currentLang].copyBtn;
        showSnackbar();
        setTimeout(() => { copyIcon.textContent = 'content_copy'; }, 2000);
    }).catch(err => console.error('Clipboard error:', err));
});

// ── INIT ──────────────────────────────────────────────
updateSliderTrack();
generatePassword();