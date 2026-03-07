
const translations = {
    en: {
        pageTitle: 'UUID v4 Generator',
        pageDesc: 'Generate RFC 4122-compliant version 4 UUIDs using cryptographically secure random values.',
        backLink: 'Home',
        currentLabel: 'Current UUID',
        metaVersion: 'Version 4',
        metaRandom: 'Cryptographically random',
        refreshBtn: 'Refresh',
        copyBtn: 'Copy',
        upperBtn: 'UPPER',
        lowerBtn: 'lower',
        formatLabel: 'Output format',
        fmtStandard: 'Standard',
        fmtBraces: 'Braces',
        fmtNoHyphens: 'No hyphens',
        batchLabel: 'Batch generate',
        countLabel: 'Count',
        batchGenBtn: 'Generate batch',
        batchCopyAll: 'Copy all',
        validateLabel: 'Validate UUID',
        validatePlaceholder: 'Paste a UUID to validate…',
        validateBtn: 'Check',
        footerText: 'Built with Material Design 3',
        copiedMsg: 'Copied to clipboard!',
        copiedAllMsg: 'All UUIDs copied!',
        validMsg: 'Valid UUID',
        invalidMsg: 'Invalid UUID',
        validV4: 'RFC 4122 version 4, variant 1',
        validOther: 'Valid UUID format, version',
    },
    ru: {
        pageTitle: 'Генератор UUID v4',
        pageDesc: 'Генерация UUID версии 4 по стандарту RFC 4122 с использованием криптографически случайных значений.',
        backLink: 'Главная',
        currentLabel: 'Текущий UUID',
        metaVersion: 'Версия 4',
        metaRandom: 'Криптографически случайный',
        refreshBtn: 'Обновить',
        copyBtn: 'Копировать',
        upperBtn: 'ВЕРХНИЙ',
        lowerBtn: 'нижний',
        formatLabel: 'Формат вывода',
        fmtStandard: 'Стандартный',
        fmtBraces: 'Скобки',
        fmtNoHyphens: 'Без дефисов',
        batchLabel: 'Пакетная генерация',
        countLabel: 'Количество',
        batchGenBtn: 'Сгенерировать',
        batchCopyAll: 'Копировать всё',
        validateLabel: 'Проверить UUID',
        validatePlaceholder: 'Вставьте UUID для проверки…',
        validateBtn: 'Проверить',
        footerText: 'Создано с использованием Material Design 3',
        copiedMsg: 'Скопировано в буфер!',
        copiedAllMsg: 'Все UUID скопированы!',
        validMsg: 'Действительный UUID',
        invalidMsg: 'Недействительный UUID',
        validV4: 'RFC 4122, версия 4, вариант 1',
        validOther: 'Формат UUID верен, версия',
    }
};

const STORAGE_THEME_KEY = 'md3-theme';
const STORAGE_LANG_KEY  = 'md3-lang';

// ── ELEMENTS ──
const themeToggle   = document.getElementById('themeToggle');
const themeIcon     = document.getElementById('themeIcon');
const langSelect    = document.getElementById('langSelect');
const uuidDisplay   = document.getElementById('uuidDisplay');
const genTime       = document.getElementById('genTime');
const refreshBtn    = document.getElementById('refreshBtn');
const copyBtn       = document.getElementById('copyBtn');
const copyIcon      = document.getElementById('copyIcon');
const upperBtn      = document.getElementById('upperBtn');
const upperBtnText  = document.getElementById('upperBtnText');
const formatChips   = document.getElementById('formatChips');
const countDown     = document.getElementById('countDown');
const countUp       = document.getElementById('countUp');
const countValue    = document.getElementById('countValue');
const batchList     = document.getElementById('batchList');
const batchGenBtn   = document.getElementById('batchGenBtn');
const batchCopyAllBtn = document.getElementById('batchCopyAllBtn');
const validateInput = document.getElementById('validateInput');
const validateBtn   = document.getElementById('validateBtn');
const validateResult= document.getElementById('validateResult');
const validateIcon  = document.getElementById('validateIcon');
const validateMsg   = document.getElementById('validateMsg');
const validateDetail= document.getElementById('validateDetail');
const snackbar      = document.getElementById('snackbar');
const snackbarText  = document.getElementById('snackbarText');

let currentLang = 'en';
let currentUUID = '';
let isUpper = false;
let currentFormat = 'standard';
let batchCount = 5;
let snackTimer;

// ── THEME ──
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
function applyLang(lang) {
    currentLang = lang;
    document.documentElement.lang = lang;
    langSelect.value = lang;
    localStorage.setItem(STORAGE_LANG_KEY, lang);
    const t = translations[lang] || translations.en;
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (t[key] !== undefined) el.textContent = t[key];
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        if (t[key] !== undefined) el.placeholder = t[key];
    });
    upperBtnText.textContent = isUpper ? t.lowerBtn : t.upperBtn;
}
applyLang(localStorage.getItem(STORAGE_LANG_KEY) || 'en');
langSelect.addEventListener('change', () => applyLang(langSelect.value));

// ── UUID CORE ──
function generateUUIDv4Raw() {
    return ([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g, c =>
        (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)
    );
}

function formatUUID(raw, fmt) {
    const u = raw.toLowerCase();
    switch(fmt) {
        case 'braces':     return '{' + u + '}';
        case 'no-hyphens': return u.replace(/-/g, '');
        case 'urn':        return 'urn:uuid:' + u;
        default:           return u;
    }
}

function colorizeUUID(raw) {
    // xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
    const parts = raw.toLowerCase().split('-');
    if (parts.length !== 5) return raw;
    return `<span class="seg-time">${parts[0]}</span>`
         + `<span class="seg-sep">-</span>`
         + `<span class="seg-random">${parts[1]}</span>`
         + `<span class="seg-sep">-</span>`
         + `<span class="seg-time">${parts[2]}</span>`
         + `<span class="seg-sep">-</span>`
         + `<span class="seg-variant">${parts[3]}</span>`
         + `<span class="seg-sep">-</span>`
         + `<span class="seg-node">${parts[4]}</span>`;
}

function generateAndDisplay() {
    currentUUID = generateUUIDv4Raw();
    const formatted = formatUUID(currentUUID, currentFormat);
    const display = isUpper ? formatted.toUpperCase() : formatted;

    if (currentFormat === 'standard' && !isUpper) {
        uuidDisplay.innerHTML = colorizeUUID(currentUUID);
    } else {
        uuidDisplay.textContent = display;
    }

    const now = new Date();
    genTime.textContent = now.toLocaleTimeString();
}

// ── FORMAT CHIPS ──
formatChips.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
        formatChips.querySelectorAll('.chip').forEach(c => c.classList.remove('selected'));
        chip.classList.add('selected');
        currentFormat = chip.dataset.format;
        generateAndDisplay();
    });
});

// ── UPPER / LOWER ──
upperBtn.addEventListener('click', () => {
    isUpper = !isUpper;
    const t = translations[currentLang];
    upperBtnText.textContent = isUpper ? t.lowerBtn : t.upperBtn;
    generateAndDisplay();
});

refreshBtn.addEventListener('click', generateAndDisplay);

// ── COPY ──
function showSnackbar(msg) {
    clearTimeout(snackTimer);
    snackbarText.textContent = msg;
    snackbar.classList.add('show');
    snackTimer = setTimeout(() => snackbar.classList.remove('show'), 2800);
}

copyBtn.addEventListener('click', () => {
    const formatted = formatUUID(currentUUID, currentFormat);
    const text = isUpper ? formatted.toUpperCase() : formatted;
    if (!text || text === '—') return;
    navigator.clipboard.writeText(text).then(() => {
        copyIcon.textContent = 'check';
        showSnackbar(translations[currentLang].copiedMsg);
        setTimeout(() => copyIcon.textContent = 'content_copy', 2000);
    });
});

// ── BATCH ──
function updateCount(delta) {
    batchCount = Math.min(Math.max(batchCount + delta, 1), 100);
    countValue.textContent = batchCount;
}
countDown.addEventListener('click', () => updateCount(-1));
countUp.addEventListener('click', ()   => updateCount(+1));

function renderBatch(uuids) {
    batchList.innerHTML = '';
    uuids.forEach((u, i) => {
        const formatted = formatUUID(u, currentFormat);
        const display = isUpper ? formatted.toUpperCase() : formatted;
        const item = document.createElement('div');
        item.className = 'batch-item';
        item.innerHTML = `
            <span class="batch-item-num">${i + 1}</span>
            <span class="batch-item-uuid">${display}</span>
            <button class="batch-item-copy" title="Copy">
                <span class="material-icons-round">content_copy</span>
            </button>`;
        item.querySelector('.batch-item-copy').addEventListener('click', () => {
            navigator.clipboard.writeText(display).then(() =>
                showSnackbar(translations[currentLang].copiedMsg));
        });
        batchList.appendChild(item);
    });
}

let batchUUIDs = [];
batchGenBtn.addEventListener('click', () => {
    batchUUIDs = Array.from({ length: batchCount }, generateUUIDv4Raw);
    renderBatch(batchUUIDs);
});
batchCopyAllBtn.addEventListener('click', () => {
    if (!batchUUIDs.length) return;
    const text = batchUUIDs.map(u => {
        const f = formatUUID(u, currentFormat);
        return isUpper ? f.toUpperCase() : f;
    }).join('\n');
    navigator.clipboard.writeText(text).then(() =>
        showSnackbar(translations[currentLang].copiedAllMsg));
});

// ── VALIDATE ──
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const UUID_GENERAL = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_NO_HYPHENS = /^[0-9a-f]{32}$/i;
const UUID_BRACES = /^\{[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\}$/i;
const UUID_URN = /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateUUID() {
    let raw = validateInput.value.trim();
    const t = translations[currentLang];

    // Normalize
    if (UUID_BRACES.test(raw)) raw = raw.slice(1, -1);
    if (UUID_URN.test(raw)) raw = raw.replace('urn:uuid:', '');
    if (UUID_NO_HYPHENS.test(raw)) {
        raw = raw.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
    }

    validateResult.className = 'validate-result';
    if (!raw) { validateResult.style.display = 'none'; return; }

    if (UUID_REGEX.test(raw)) {
        const version = parseInt(raw[14]);
        const variant = raw[19];
        validateResult.classList.add('valid');
        validateIcon.textContent = 'check_circle';
        validateMsg.textContent = t.validMsg;
        validateDetail.textContent = version === 4
            ? t.validV4
            : `${t.validOther} ${version}`;
    } else if (UUID_GENERAL.test(raw)) {
        validateResult.classList.add('valid');
        validateIcon.textContent = 'info';
        validateMsg.textContent = t.validMsg;
        validateDetail.textContent = `${t.validOther} 0`;
    } else {
        validateResult.classList.add('invalid');
        validateIcon.textContent = 'cancel';
        validateMsg.textContent = t.invalidMsg;
        validateDetail.textContent = raw;
    }
    validateResult.style.display = 'flex';
}

validateBtn.addEventListener('click', validateUUID);
validateInput.addEventListener('keydown', e => { if (e.key === 'Enter') validateUUID(); });
validateInput.addEventListener('input', () => {
    if (!validateInput.value.trim()) { validateResult.style.display = 'none'; }
});

// ── INIT ──
generateAndDisplay();
batchUUIDs = Array.from({ length: batchCount }, generateUUIDv4Raw);
renderBatch(batchUUIDs);