
const translations = {
    en: {
        pageTitle: 'Base64 Tool',
        pageDesc: 'Encode text or files to Base64, or decode Base64 back to plaintext. All operations run locally in your browser.',
        backLink: 'Home',
        tabEncode: 'Encode',
        tabDecode: 'Decode',
        inputLabelEncode: 'Plain text',
        inputLabelDecode: 'Base64',
        outputLabelEncode: 'Base64',
        outputLabelDecode: 'Plain text',
        inputPlaceholderEncode: 'Enter text to encode…',
        inputPlaceholderDecode: 'Enter Base64 to decode…',
        outputPlaceholder: 'Result will appear here…',
        convertBtnEncode: 'Encode',
        convertBtnDecode: 'Decode',
        statsLabel: 'Statistics',
        statInputLabel: 'Input bytes',
        statOutputLabel: 'Output chars',
        statRatioLabel: 'Ratio',
        fileLabel: 'Encode file to Base64',
        dropText: 'Drop a file here or click to browse',
        dropSubtext: 'Any file type · Output will appear above',
        copyBtn: 'Copy',
        footerText: 'Built with Material Design 3',
        copiedMsg: 'Copied to clipboard!',
        errorDecode: 'Invalid Base64 input',
        chars: 'chars',
        bytes: 'bytes',
    },
    ru: {
        pageTitle: 'Инструмент Base64',
        pageDesc: 'Кодируйте текст или файлы в Base64, или декодируйте Base64 обратно в текст. Все операции выполняются локально.',
        backLink: 'Главная',
        tabEncode: 'Кодировать',
        tabDecode: 'Декодировать',
        inputLabelEncode: 'Исходный текст',
        inputLabelDecode: 'Base64',
        outputLabelEncode: 'Base64',
        outputLabelDecode: 'Исходный текст',
        inputPlaceholderEncode: 'Введите текст для кодирования…',
        inputPlaceholderDecode: 'Введите Base64 для декодирования…',
        outputPlaceholder: 'Результат появится здесь…',
        convertBtnEncode: 'Кодировать',
        convertBtnDecode: 'Декодировать',
        statsLabel: 'Статистика',
        statInputLabel: 'Байт на входе',
        statOutputLabel: 'Символов на выходе',
        statRatioLabel: 'Соотношение',
        fileLabel: 'Кодировать файл в Base64',
        dropText: 'Перетащите файл сюда или нажмите для выбора',
        dropSubtext: 'Любой тип файла · Результат появится выше',
        copyBtn: 'Копировать',
        footerText: 'Создано с использованием Material Design 3',
        copiedMsg: 'Скопировано в буфер!',
        errorDecode: 'Неверный формат Base64',
        chars: 'симв.',
        bytes: 'байт',
    }
};

const STORAGE_THEME_KEY = 'md3-theme';
const STORAGE_LANG_KEY  = 'md3-lang';

// ── ELEMENTS ──
const themeToggle     = document.getElementById('themeToggle');
const themeIcon       = document.getElementById('themeIcon');
const langSelect      = document.getElementById('langSelect');
const tabEncode       = document.getElementById('tabEncode');
const tabDecode       = document.getElementById('tabDecode');
const inputField      = document.getElementById('inputField');
const outputField     = document.getElementById('outputField');
const inputCharCount  = document.getElementById('inputCharCount');
const outputCharCount = document.getElementById('outputCharCount');
const clearInputBtn   = document.getElementById('clearInputBtn');
const pasteBtn        = document.getElementById('pasteBtn');
const copyOutputBtn   = document.getElementById('copyOutputBtn');
const copyOutputIcon  = document.getElementById('copyOutputIcon');
const downloadOutputBtn= document.getElementById('downloadOutputBtn');
const swapBtn         = document.getElementById('swapBtn');
const convertBtn      = document.getElementById('convertBtn');
const convertIcon     = document.getElementById('convertIcon');
const convertBtnText  = document.getElementById('convertBtnText');
const modeBadgeText   = document.getElementById('modeBadgeText');
const modeBadge       = document.getElementById('modeBadge');
const statInput       = document.getElementById('statInput');
const statOutput      = document.getElementById('statOutput');
const statRatio       = document.getElementById('statRatio');
const dropZone        = document.getElementById('dropZone');
const fileInput       = document.getElementById('fileInput');
const fileResult      = document.getElementById('fileResult');
const fileResultName  = document.getElementById('fileResultName');
const fileResultSize  = document.getElementById('fileResultSize');
const fileCopyBtn     = document.getElementById('fileCopyBtn');
const snackbar        = document.getElementById('snackbar');
const snackbarText    = document.getElementById('snackbarText');

let currentLang = 'en';
let isEncode = true;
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
    updateModeUI();
    updateCharCounts();
}
applyLang(localStorage.getItem(STORAGE_LANG_KEY) || 'en');
langSelect.addEventListener('change', () => applyLang(langSelect.value));

// ── MODE UI ──
function updateModeUI() {
    const t = translations[currentLang];
    const inputLabelEl = document.querySelector('#inputLabel span:last-child');
    const outputLabelEl = document.querySelector('#outputLabel span:last-child');
    if (isEncode) {
        inputLabelEl.textContent = t.inputLabelEncode;
        outputLabelEl.textContent = t.outputLabelEncode;
        inputField.placeholder = t.inputPlaceholderEncode;
        convertBtnText.textContent = t.convertBtnEncode;
        modeBadgeText.textContent = t.tabEncode;
        convertIcon.textContent = 'lock';
        tabEncode.classList.add('active');
        tabDecode.classList.remove('active');
    } else {
        inputLabelEl.textContent = t.inputLabelDecode;
        outputLabelEl.textContent = t.outputLabelDecode;
        inputField.placeholder = t.inputPlaceholderDecode;
        convertBtnText.textContent = t.convertBtnDecode;
        modeBadgeText.textContent = t.tabDecode;
        convertIcon.textContent = 'lock_open';
        tabDecode.classList.add('active');
        tabEncode.classList.remove('active');
    }
}

tabEncode.addEventListener('click', () => { isEncode = true;  updateModeUI(); convert(); });
tabDecode.addEventListener('click', () => { isEncode = false; updateModeUI(); convert(); });

// ── CONVERT ──
function encodeB64(str) {
    try {
        return btoa(unescape(encodeURIComponent(str)));
    } catch {
        return btoa(str);
    }
}
function decodeB64(str) {
    try {
        return decodeURIComponent(escape(atob(str.replace(/\s/g, ''))));
    } catch {
        throw new Error('invalid');
    }
}

function convert() {
    const input = inputField.value;
    const t = translations[currentLang];
    outputField.classList.remove('error-field');

    if (!input.trim()) {
        outputField.value = '';
        updateStats(0, 0);
        return;
    }
    try {
        const result = isEncode ? encodeB64(input) : decodeB64(input);
        outputField.value = result;
        const inputBytes = new TextEncoder().encode(input).length;
        updateStats(inputBytes, result.length);
    } catch {
        outputField.value = t.errorDecode;
        outputField.classList.add('error-field');
        updateStats(0, 0);
    }
    updateCharCounts();
}

function updateStats(inputBytes, outputChars) {
    statInput.textContent = inputBytes;
    statOutput.textContent = outputChars;
    statRatio.textContent = inputBytes && outputChars
        ? (outputChars / inputBytes).toFixed(2) + 'x'
        : '—';
}

function updateCharCounts() {
    const t = translations[currentLang];
    inputCharCount.textContent = `${inputField.value.length} ${t.chars}`;
    outputCharCount.textContent = `${outputField.value.length} ${t.chars}`;
}

// Auto-convert as user types
inputField.addEventListener('input', () => { convert(); updateCharCounts(); });
convertBtn.addEventListener('click', convert);

// ── SWAP ──
swapBtn.addEventListener('click', () => {
    const inputVal = inputField.value;
    const outputVal = outputField.value;
    const t = translations[currentLang];
    if (outputField.classList.contains('error-field')) return;
    isEncode = !isEncode;
    inputField.value = outputVal;
    updateModeUI();
    convert();
});

// ── CLEAR ──
clearInputBtn.addEventListener('click', () => {
    inputField.value = '';
    outputField.value = '';
    outputField.classList.remove('error-field');
    updateStats(0, 0);
    updateCharCounts();
});

// ── PASTE ──
pasteBtn.addEventListener('click', () => {
    navigator.clipboard.readText().then(text => {
        inputField.value = text;
        convert();
    }).catch(() => inputField.focus());
});

// ── COPY OUTPUT ──
function showSnackbar(msg) {
    clearTimeout(snackTimer);
    snackbarText.textContent = msg;
    snackbar.classList.add('show');
    snackTimer = setTimeout(() => snackbar.classList.remove('show'), 2800);
}

copyOutputBtn.addEventListener('click', () => {
    const text = outputField.value;
    if (!text || outputField.classList.contains('error-field')) return;
    navigator.clipboard.writeText(text).then(() => {
        copyOutputIcon.textContent = 'check';
        showSnackbar(translations[currentLang].copiedMsg);
        setTimeout(() => copyOutputIcon.textContent = 'content_copy', 2000);
    });
});

// ── DOWNLOAD ──
downloadOutputBtn.addEventListener('click', () => {
    const text = outputField.value;
    if (!text || outputField.classList.contains('error-field')) return;
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = isEncode ? 'encoded.b64' : 'decoded.txt';
    a.click();
    URL.revokeObjectURL(url);
});

// ── FILE ENCODE ──
function handleFile(file) {
    const t = translations[currentLang];
    const reader = new FileReader();
    reader.onload = e => {
        const b64 = e.target.result.split(',')[1];
        outputField.value = b64;
        outputField.classList.remove('error-field');
        inputField.value = `[File: ${file.name}]`;
        updateStats(file.size, b64.length);
        updateCharCounts();
        fileResultName.textContent = file.name;
        fileResultSize.textContent = `${(file.size / 1024).toFixed(1)} KB · ${b64.length} ${t.chars}`;
        fileResult.classList.add('show');
    };
    reader.readAsDataURL(file);
}

fileInput.addEventListener('change', e => { if (e.target.files[0]) handleFile(e.target.files[0]); });

dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', e => {
    e.preventDefault(); dropZone.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
});

fileCopyBtn.addEventListener('click', () => {
    const text = outputField.value;
    if (!text) return;
    navigator.clipboard.writeText(text).then(() =>
        showSnackbar(translations[currentLang].copiedMsg));
});

updateCharCounts();