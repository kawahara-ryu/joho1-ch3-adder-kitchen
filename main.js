/**
 * 論理回路と真理値表・ベン図の電脳キッチン (main.js)
 * 高校「情報I」第3章 体験シミュレーター＆共通テスト演習
 * - Stage 1: 基本3ゲート（AND・OR・NOT）＆ベン図4領域対応
 * - Stage 2: 奥義① 真理値表トレース法（添付問題1・2型 リアルタイム通電＆途中列埋め）
 * - Stage 3: 奥義② ベン図塗り分け法（3連ベン図パイプライン＆4領域クリック塗り）
 * - Stage 4: 実戦道場（テスト本番形式4問 × 真理値表メモ／ベン図メモ切替 × W解説）
 * - LegoSuite 全マシマシ（見開き2類題＋赤ペン3問＋60秒検定＋カルテ＋スマホカンペ＋投影5問＋ポータル同期）
 */

/* ============================================================================
   1. サウンドエンジン（Web Audio API ＋ BGM 独立制御 / 初期BGM:OFF・SE:ON）
   ============================================================================ */
class SoundController {
    constructor() {
        this.ctx = null;
        this.bgmEnabled = false;
        this.seEnabled = true;
        this.bgmTitle = document.getElementById('bgm-title');
        this.bgmMain = document.getElementById('bgm-main');
    }
    initCtx() {
        try {
            if (!this.ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (AC) this.ctx = new AC();
            }
            if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        } catch (e) {}
    }
    syncButtons() {
        const b = document.getElementById('btn-toggle-bgm');
        const s = document.getElementById('btn-toggle-se');
        if (b) {
            b.textContent = this.bgmEnabled ? '🎵 BGM:ON' : '🎵 BGM:OFF';
            b.classList.toggle('is-on', this.bgmEnabled);
        }
        if (s) {
            s.textContent = this.seEnabled ? '🔊 SE:ON' : '🔇 SE:OFF';
            s.classList.toggle('is-on', this.seEnabled);
        }
    }
    toggleBgm() {
        this.bgmEnabled = !this.bgmEnabled;
        if (this.bgmEnabled) {
            this.initCtx();
            this.playBGM(appState.screen === 'title' ? 'title' : 'main');
            this.playTone(523.25, 0.08, 'square', 0.12);
        } else {
            this.stopAllBGM();
        }
        this.syncButtons();
    }
    toggleSe() {
        this.seEnabled = !this.seEnabled;
        if (this.seEnabled) {
            this.initCtx();
            this.playTone(660, 0.07, 'square', 0.12);
        }
        this.syncButtons();
    }
    playBGM(type) {
        if (!this.bgmEnabled) return;
        this.stopAllBGM();
        try {
            const el = type === 'title' ? this.bgmTitle : this.bgmMain;
            if (el) {
                el.volume = type === 'title' ? 0.28 : 0.22;
                el.currentTime = 0;
                el.play().catch(() => {});
            }
        } catch (e) {}
    }
    stopAllBGM() {
        if (this.bgmTitle) this.bgmTitle.pause();
        if (this.bgmMain) this.bgmMain.pause();
    }
    playTone(freq, dur = 0.11, type = 'square', vol = 0.13) {
        if (!this.seEnabled) return;
        this.initCtx();
        if (!this.ctx) return;
        try {
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = type;
            o.frequency.setValueAtTime(freq, this.ctx.currentTime);
            g.gain.setValueAtTime(vol, this.ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
            o.connect(g);
            g.connect(this.ctx.destination);
            o.start();
            o.stop(this.ctx.currentTime + dur);
        } catch (e) {}
    }
    playClick() { this.playTone(620, 0.05, 'square', 0.10); }
    playSwitch() { this.playTone(720, 0.06, 'triangle', 0.12); }
    playSuccess() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
            setTimeout(() => this.playTone(f, 0.12, 'square', 0.13), i * 65);
        });
    }
    playHarisen() {
        this.playTone(210, 0.1, 'sawtooth', 0.17);
        setTimeout(() => this.playTone(140, 0.15, 'sawtooth', 0.15), 80);
    }
    playFanfare() {
        const notes = [[523.25, 0.11], [659.25, 0.11], [783.99, 0.14], [1046.5, 0.34]];
        let t = 0;
        notes.forEach(([f, d]) => {
            setTimeout(() => this.playTone(f, d, 'square', 0.14), t);
            t += d * 900;
        });
    }
}

const sound = new SoundController();

/* ============================================================================
   2. 共通SVGジェネレータ（ベン図4領域＆JIS/MIL準拠論理回路）
   ============================================================================ */
const REGION_KEYS = ['00', '01', '10', '11'];
const REGION_META = {
    '00': { num: '①', name: '① 外側', a: 0, b: 0 },
    '01': { num: '②', name: '② Bのみ', a: 0, b: 1 },
    '10': { num: '③', name: '③ Aのみ', a: 1, b: 0 },
    '11': { num: '④', name: '④ 重なり', a: 1, b: 1 }
};

// 厳密幾何パス: viewBox="0 0 260 170", 円A(96,88,r=54), 円B(164,88,r=54), 交点(130, 46.05) & (130, 129.95)
const VENN_PATHS = {
    '00': 'M 6 6 H 254 V 164 H 6 Z M 130 46.05 A 54 54 0 1 1 130 129.95 A 54 54 0 1 1 130 46.05 Z',
    '01': 'M 130 46.05 A 54 54 0 1 1 130 129.95 A 54 54 0 0 0 130 46.05 Z',
    '10': 'M 130 46.05 A 54 54 0 1 0 130 129.95 A 54 54 0 0 1 130 46.05 Z',
    '11': 'M 130 46.05 A 54 54 0 0 1 130 129.95 A 54 54 0 0 1 130 46.05 Z'
};

function buildVennSvgString(mask, opts = {}) {
    const fillClass = opts.fillClass || 'filled';
    const clickable = Boolean(opts.clickable);
    const activePos = opts.activePos || null;
    const compact = Boolean(opts.compact);
    const setA = opts.setA || 'A';
    const setB = opts.setB || 'B';

    const clsOf = (k) => {
        let c = 'venn-region';
        if (mask && mask[k]) c += ' ' + fillClass;
        if (clickable) c += ' clickable';
        if (activePos === k) c += ' active-pos';
        return c;
    };

    return `
        <svg viewBox="0 0 260 170" role="img" aria-label="ベン図（4領域）">
            <path data-region="00" d="${VENN_PATHS['00']}" fill-rule="evenodd" class="${clsOf('00')}" />
            <path data-region="10" d="${VENN_PATHS['10']}" class="${clsOf('10')}" />
            <path data-region="01" d="${VENN_PATHS['01']}" class="${clsOf('01')}" />
            <path data-region="11" d="${VENN_PATHS['11']}" class="${clsOf('11')}" />
            <rect x="6" y="6" width="248" height="158" rx="10" class="venn-frame" />
            <circle cx="96" cy="88" r="54" class="venn-outline" />
            <circle cx="164" cy="88" r="54" class="venn-outline" />
            <text x="60" y="28" class="venn-lbl-set">${setA}</text>
            <text x="190" y="28" class="venn-lbl-set">${setB}</text>
            <text x="27" y="26" class="venn-lbl-num">①</text>
            ${compact ? '' : '<text x="27" y="39" class="venn-lbl-bit">(0,0)</text>'}
            <text x="72" y="${compact ? 92 : 85}" class="venn-lbl-num">③</text>
            ${compact ? '' : '<text x="72" y="99" class="venn-lbl-bit">(1,0)</text>'}
            <text x="130" y="${compact ? 92 : 85}" class="venn-lbl-num">④</text>
            ${compact ? '' : '<text x="130" y="99" class="venn-lbl-bit">(1,1)</text>'}
            <text x="188" y="${compact ? 92 : 85}" class="venn-lbl-num">②</text>
            ${compact ? '' : '<text x="188" y="99" class="venn-lbl-bit">(0,1)</text>'}
        </svg>
    `;
}

function renderVennSvg(container, mask, opts = {}) {
    if (!container) return;
    container.innerHTML = buildVennSvgString(mask, opts);

    if (opts.clickable && typeof opts.onToggle === 'function') {
        container.querySelectorAll('.venn-region').forEach((el) => {
            el.addEventListener('click', () => {
                opts.onToggle(el.getAttribute('data-region'));
            });
        });
    }
}

// 共通テスト表1用：基本3ゲートのミニ図記号SVG
function buildRefGateSvg(gate) {
    if (gate === 'NOT') {
        return `
            <svg viewBox="0 0 210 74" role="img" aria-label="NOT図記号">
                <line x1="30" y1="37" x2="78" y2="37" stroke="#0F172A" stroke-width="2.5"/>
                <line x1="134" y1="37" x2="178" y2="37" stroke="#0F172A" stroke-width="2.5"/>
                <text x="14" y="42" font-family="JetBrains Mono" font-size="14" font-weight="900" fill="#0F172A">A</text>
                <text x="186" y="42" font-family="JetBrains Mono" font-size="14" font-weight="900" fill="#DC2626">Y</text>
                ${gateSvgNot(78, 37)}
            </svg>
        `;
    }
    const gDraw = gate === 'AND' ? gateSvgAnd(74, 37) : gateSvgOr(70, 37);
    const inX = gate === 'AND' ? 74 : 77;
    const outX = gate === 'AND' ? 134 : 135;
    return `
        <svg viewBox="0 0 210 74" role="img" aria-label="${gate}図記号">
            <line x1="30" y1="24" x2="${inX}" y2="24" stroke="#0F172A" stroke-width="2.5"/>
            <line x1="30" y1="50" x2="${inX}" y2="50" stroke="#0F172A" stroke-width="2.5"/>
            <line x1="${outX}" y1="37" x2="178" y2="37" stroke="#0F172A" stroke-width="2.5"/>
            <text x="14" y="29" font-family="JetBrains Mono" font-size="14" font-weight="900" fill="#0F172A">A</text>
            <text x="14" y="55" font-family="JetBrains Mono" font-size="14" font-weight="900" fill="#0F172A">B</text>
            <text x="186" y="42" font-family="JetBrains Mono" font-size="14" font-weight="900" fill="#DC2626">Y</text>
            ${gDraw}
        </svg>
    `;
}

// 共通テスト類題2【図2】：空欄ブロック［ア］［ウ］付きシステム制御回路SVG
function buildShopBlockCircuitSvg() {
    return `
        <svg viewBox="0 0 560 156" role="img" aria-label="営業中ランプCと案内OKランプEの制御回路ブロック図">
            <!-- 入力A,B -> 空欄［ア］ -> 出力C -->
            <line x1="68" y1="40" x2="148" y2="40" stroke="#0F172A" stroke-width="2.5"/>
            <line x1="68" y1="74" x2="148" y2="74" stroke="#0F172A" stroke-width="2.5"/>
            <rect x="148" y="22" width="104" height="70" rx="10" fill="#FEF3C7" stroke="#D97706" stroke-width="2.6" stroke-dasharray="6 4"/>
            <text x="200" y="53" font-family="M PLUS Rounded 1c, sans-serif" font-size="13" font-weight="900" fill="#B45309" text-anchor="middle">回路［ア］</text>
            <text x="200" y="73" font-family="JetBrains Mono" font-size="11" font-weight="800" fill="#78350F" text-anchor="middle">A・B両方=1</text>
            <!-- C分岐: 上は営業中ランプCへ、下は回路［ウ］へ -->
            <path d="M 252 57 L 312 57 L 312 88 L 354 88" stroke="#059669" stroke-width="2.8" fill="none"/>
            <line x1="312" y1="57" x2="312" y2="28" stroke="#059669" stroke-width="2.8"/>
            <line x1="312" y1="28" x2="496" y2="28" stroke="#059669" stroke-width="2.8"/>
            <circle cx="312" cy="57" r="4.5" fill="#059669"/>
            <text x="282" y="48" font-family="JetBrains Mono" font-size="13" font-weight="900" fill="#059669" text-anchor="middle">C</text>
            <!-- 入力D -> 回路［ウ］ -->
            <line x1="68" y1="120" x2="354" y2="120" stroke="#0F172A" stroke-width="2.5"/>
            <!-- 空欄［ウ］ -> 案内OKランプE -->
            <rect x="354" y="70" width="108" height="68" rx="10" fill="#FCE7F3" stroke="#DB2777" stroke-width="2.6" stroke-dasharray="6 4"/>
            <text x="408" y="100" font-family="M PLUS Rounded 1c, sans-serif" font-size="13" font-weight="900" fill="#BE185D" text-anchor="middle">回路［ウ］</text>
            <text x="408" y="120" font-family="JetBrains Mono" font-size="11" font-weight="800" fill="#831843" text-anchor="middle">C=1 かつ D=0</text>
            <line x1="462" y1="104" x2="496" y2="104" stroke="#DC2626" stroke-width="2.8"/>
            <!-- 左ラベル -->
            <text x="10" y="44" font-family="M PLUS Rounded 1c, sans-serif" font-size="12" font-weight="900" fill="#0F172A">A(厨房)</text>
            <text x="10" y="78" font-family="M PLUS Rounded 1c, sans-serif" font-size="12" font-weight="900" fill="#0F172A">B(レジ)</text>
            <text x="10" y="124" font-family="M PLUS Rounded 1c, sans-serif" font-size="12" font-weight="900" fill="#0F172A">D(満席)</text>
            <!-- 右ランプ出力 -->
            <rect x="496" y="13" width="58" height="30" rx="7" fill="#ECFDF5" stroke="#059669" stroke-width="2"/>
            <text x="525" y="33" font-family="M PLUS Rounded 1c, sans-serif" font-size="11.5" font-weight="900" fill="#047857" text-anchor="middle">営業C</text>
            <rect x="496" y="89" width="58" height="30" rx="7" fill="#FEF2F2" stroke="#DC2626" stroke-width="2"/>
            <text x="525" y="109" font-family="M PLUS Rounded 1c, sans-serif" font-size="11.5" font-weight="900" fill="#B91C1C" text-anchor="middle">案内E</text>
        </svg>
    `;
}

// 共通テスト類題2【図4】：回路候補②〜④ SVG（候補①は buildCompoundCircuitSvg('c4')）
function buildCandCircuitSvg(kind) {
    if (kind === 'cand1') return buildCompoundCircuitSvg('c4', null, false);
    if (kind === 'cand2') {
        // (A AND B) OR (NOT(A) AND NOT(B))
        return `
            <svg viewBox="0 0 560 176" role="img" aria-label="候補2 (A AND B) OR (NOT(A) AND NOT(B))">
                <path d="M 42 42 L 236 42" stroke="#0F172A" stroke-width="2.6" fill="none"/>
                <path d="M 88 42 L 88 114 L 136 114" stroke="#0F172A" stroke-width="2.6" fill="none"/>
                <circle cx="88" cy="42" r="4.5" fill="#0F172A"/>
                <path d="M 42 68 L 236 68" stroke="#0F172A" stroke-width="2.6" fill="none"/>
                <path d="M 110 68 L 110 140 L 136 140" stroke="#0F172A" stroke-width="2.6" fill="none"/>
                <circle cx="110" cy="68" r="4.5" fill="#0F172A"/>
                <line x1="192" y1="114" x2="236" y2="114" stroke="#0F172A" stroke-width="2.6"/>
                <line x1="192" y1="140" x2="236" y2="140" stroke="#0F172A" stroke-width="2.6"/>
                <path d="M 296 55 L 346 55 L 346 78 L 392 78" stroke="#0F172A" stroke-width="2.6" fill="none"/>
                <path d="M 296 127 L 346 127 L 346 104 L 392 104" stroke="#0F172A" stroke-width="2.6" fill="none"/>
                <line x1="450" y1="91" x2="516" y2="91" stroke="#0F172A" stroke-width="2.6"/>
                <text x="20" y="48" font-family="JetBrains Mono" font-size="19" font-weight="900" fill="#0F172A">A</text>
                <text x="20" y="74" font-family="JetBrains Mono" font-size="19" font-weight="900" fill="#0F172A">B</text>
                <text x="530" y="97" font-family="JetBrains Mono" font-size="19" font-weight="900" fill="#DC2626">X</text>
                ${gateSvgNot(136, 114)}
                ${gateSvgNot(136, 140)}
                ${gateSvgAnd(236, 55)}
                ${gateSvgAnd(236, 127)}
                ${gateSvgOr(385, 91)}
            </svg>
        `;
    }
    if (kind === 'cand3') {
        // NOT(A) AND NOT(B)
        return `
            <svg viewBox="0 0 560 176" role="img" aria-label="候補3 NOT(A) AND NOT(B)">
                <line x1="56" y1="62" x2="148" y2="62" stroke="#0F172A" stroke-width="2.6"/>
                <line x1="56" y1="114" x2="148" y2="114" stroke="#0F172A" stroke-width="2.6"/>
                <path d="M 204 62 L 266 62 L 266 75 L 306 75" stroke="#0F172A" stroke-width="2.6" fill="none"/>
                <path d="M 204 114 L 266 114 L 266 101 L 306 101" stroke="#0F172A" stroke-width="2.6" fill="none"/>
                <line x1="366" y1="88" x2="496" y2="88" stroke="#0F172A" stroke-width="2.6"/>
                <text x="32" y="68" font-family="JetBrains Mono" font-size="19" font-weight="900" fill="#0F172A">A</text>
                <text x="32" y="120" font-family="JetBrains Mono" font-size="19" font-weight="900" fill="#0F172A">B</text>
                <text x="512" y="94" font-family="JetBrains Mono" font-size="19" font-weight="900" fill="#DC2626">X</text>
                ${gateSvgNot(148, 62)}
                ${gateSvgNot(148, 114)}
                ${gateSvgAnd(306, 88)}
            </svg>
        `;
    }
    // cand4: A OR B
    return `
        <svg viewBox="0 0 560 176" role="img" aria-label="候補4 A OR B">
            <line x1="68" y1="75" x2="238" y2="75" stroke="#0F172A" stroke-width="2.6"/>
            <line x1="68" y1="101" x2="238" y2="101" stroke="#0F172A" stroke-width="2.6"/>
            <line x1="296" y1="88" x2="486" y2="88" stroke="#0F172A" stroke-width="2.6"/>
            <text x="42" y="81" font-family="JetBrains Mono" font-size="19" font-weight="900" fill="#0F172A">A</text>
            <text x="42" y="107" font-family="JetBrains Mono" font-size="19" font-weight="900" fill="#0F172A">B</text>
            <text x="502" y="94" font-family="JetBrains Mono" font-size="19" font-weight="900" fill="#DC2626">X</text>
            ${gateSvgOr(231, 88)}
        </svg>
    `;
}

// 論理ゲートSVGパーツ
function gateSvgNot(x, y) {
    return `
        <polygon points="${x},${y - 22} ${x + 44},${y} ${x},${y + 22}" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.6" stroke-linejoin="round"/>
        <circle cx="${x + 50}" cy="${y}" r="5.5" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.6"/>
        <text x="${x + 17}" y="${y + 4.5}" font-family="JetBrains Mono, sans-serif" font-size="11.5" font-weight="800" fill="#0F172A" text-anchor="middle">NOT</text>
    `;
}
function gateSvgAnd(x, y) {
    return `
        <path d="M ${x} ${y - 26} L ${x + 34} ${y - 26} A 26 26 0 0 1 ${x + 34} ${y + 26} L ${x} ${y + 26} Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.6" stroke-linejoin="round"/>
        <text x="${x + 28}" y="${y + 5}" font-family="JetBrains Mono, sans-serif" font-size="13.5" font-weight="800" fill="#0F172A" text-anchor="middle">AND</text>
    `;
}
function gateSvgOr(x, y) {
    return `
        <path d="M ${x} ${y - 26} Q ${x + 14} ${y} ${x} ${y + 26} L ${x + 24} ${y + 26} Q ${x + 52} ${y + 24} ${x + 65} ${y} Q ${x + 52} ${y - 24} ${x + 24} ${y - 26} Z" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.6" stroke-linejoin="round"/>
        <text x="${x + 32}" y="${y + 5}" font-family="JetBrains Mono, sans-serif" font-size="13.5" font-weight="800" fill="#0F172A" text-anchor="middle">OR</text>
    `;
}
function wireStyle(val) {
    if (val === undefined || val === null) return 'stroke="#0F172A" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"';
    return val === 1
        ? 'stroke="#059669" stroke-width="3.8" fill="none" stroke-linecap="round" stroke-linejoin="round"'
        : 'stroke="#94A3B8" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"';
}
function sigBadge(x, y, label, val, labelBelow = false) {
    if (val === undefined || val === null) {
        const ty = labelBelow ? y + 16 : y - 7;
        return label ? `<text x="${x}" y="${ty}" font-family="JetBrains Mono, sans-serif" font-size="11" font-weight="800" fill="#2563EB" text-anchor="middle">${label}</text>` : '';
    }
    const bg = val === 1 ? '#059669' : '#475569';
    const ty = labelBelow ? y + 23 : y - 14;
    return `
        ${label ? `<text x="${x}" y="${ty}" font-family="JetBrains Mono, sans-serif" font-size="10.5" font-weight="800" fill="#1E293B" text-anchor="middle">${label}</text>` : ''}
        <circle cx="${x}" cy="${y}" r="11" fill="${bg}" stroke="#FFFFFF" stroke-width="2"/>
        <text x="${x}" y="${y + 4}" font-family="JetBrains Mono, sans-serif" font-size="12" font-weight="900" fill="#FFFFFF" text-anchor="middle">${val}</text>
    `;
}

// Stage 1 基本単体ゲートSVG
function buildBasicGateSvg(gate, a, b, out) {
    const wA = a === 1 ? '#34D399' : '#475569';
    const wB = b === 1 ? '#34D399' : '#475569';
    const wO = out === 1 ? '#FACC15' : '#475569';
    const swA = a === 1 ? 4 : 2.5;
    const swB = b === 1 ? 4 : 2.5;
    const swO = out === 1 ? 4.2 : 2.5;

    if (gate === 'NOT') {
        return `
            <svg viewBox="0 0 320 140" role="img" aria-label="NOT回路">
                <line x1="36" y1="70" x2="122" y2="70" stroke="${wA}" stroke-width="${swA}" stroke-linecap="round"/>
                <line x1="178" y1="70" x2="276" y2="70" stroke="${wO}" stroke-width="${swO}" stroke-linecap="round"/>
                <text x="18" y="75" font-family="JetBrains Mono" font-size="17" font-weight="900" fill="#E2E8F0">A</text>
                <text x="292" y="75" font-family="JetBrains Mono" font-size="17" font-weight="900" fill="#FACC15">X</text>
                ${gateSvgNot(122, 70)}
                ${sigBadge(78, 70, '', a)}
                ${sigBadge(234, 70, '', out)}
            </svg>
        `;
    }
    const gateDraw = gate === 'AND' ? gateSvgAnd(124, 70) : gateSvgOr(120, 70);
    const inX = gate === 'AND' ? 124 : 127;
    const outX = gate === 'AND' ? 184 : 185;
    return `
        <svg viewBox="0 0 320 140" role="img" aria-label="${gate}回路">
            <path d="M 36 48 L 86 48 L 86 57 L ${inX} 57" stroke="${wA}" stroke-width="${swA}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M 36 92 L 86 92 L 86 83 L ${inX} 83" stroke="${wB}" stroke-width="${swB}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
            <line x1="${outX}" y1="70" x2="276" y2="70" stroke="${wO}" stroke-width="${swO}" stroke-linecap="round"/>
            <text x="18" y="54" font-family="JetBrains Mono" font-size="17" font-weight="900" fill="#E2E8F0">A</text>
            <text x="18" y="98" font-family="JetBrains Mono" font-size="17" font-weight="900" fill="#E2E8F0">B</text>
            <text x="292" y="75" font-family="JetBrains Mono" font-size="17" font-weight="900" fill="#FACC15">X</text>
            ${gateDraw}
            ${sigBadge(62, 48, '', a)}
            ${sigBadge(62, 92, '', b)}
            ${sigBadge(236, 70, '', out)}
        </svg>
    `;
}

// 複合論理回路SVG（c1: 添付1型, c2: 添付2型, c3: NOR型, c4: XOR複合型）
function buildCompoundCircuitSvg(circuitId, signals = null, showLabels = false) {
    const s = signals || {};
    if (circuitId === 'c1') {
        // X = NOT(A) OR (A AND NOT(B)) — 添付画像1と同構造！
        return `
            <svg viewBox="0 0 560 176" role="img" aria-label="複合論理回路 NOT(A) OR (A AND NOT(B))">
                <!-- 配線 -->
                <path d="M 46 94 L 208 94" ${wireStyle(s.A)} />
                <path d="M 156 94 L 156 38 L 194 38" ${wireStyle(s.A)} />
                <circle cx="156" cy="94" r="4.5" fill="#0F172A" />
                <path d="M 250 38 L 352 38 L 352 76 L 392 76" ${wireStyle(s.P)} />
                <path d="M 46 120 L 92 120" ${wireStyle(s.B)} />
                <path d="M 148 120 L 208 120" ${wireStyle(s.Q)} />
                <path d="M 268 107 L 352 107 L 352 102 L 392 102" ${wireStyle(s.R)} />
                <path d="M 450 89 L 516 89" ${wireStyle(s.X)} />
                <!-- 端子文字 -->
                <text x="24" y="100" font-family="JetBrains Mono, sans-serif" font-size="19" font-weight="900" fill="#0F172A">A</text>
                <text x="24" y="126" font-family="JetBrains Mono, sans-serif" font-size="19" font-weight="900" fill="#0F172A">B</text>
                <text x="530" y="95" font-family="JetBrains Mono, sans-serif" font-size="19" font-weight="900" fill="#DC2626">X</text>
                <!-- ゲート -->
                ${gateSvgNot(194, 38)}
                ${gateSvgNot(92, 120)}
                ${gateSvgAnd(208, 107)}
                ${gateSvgOr(385, 89)}
                <!-- 信号バッジ -->
                ${signals || showLabels ? sigBadge(72, 94, '', s.A) : ''}
                ${signals || showLabels ? sigBadge(68, 120, '', s.B) : ''}
                ${signals || showLabels ? sigBadge(302, 38, showLabels ? 'P=NOT(A)' : '', s.P) : ''}
                ${signals || showLabels ? sigBadge(178, 120, showLabels ? 'Q=NOT(B)' : '', s.Q, true) : ''}
                ${signals || showLabels ? sigBadge(314, 107, showLabels ? 'R=A・Q' : '', s.R) : ''}
                ${signals ? sigBadge(486, 89, 'X', s.X) : ''}
            </svg>
        `;
    }
    if (circuitId === 'c2') {
        // X = NOT(A) AND (A OR B) — 添付画像2と同構造！
        return `
            <svg viewBox="0 0 560 176" role="img" aria-label="複合論理回路 NOT(A) AND (A OR B)">
                <path d="M 46 96 L 180 96" ${wireStyle(s.A)} />
                <path d="M 122 96 L 122 42 L 172 42" ${wireStyle(s.A)} />
                <circle cx="122" cy="96" r="4.5" fill="#0F172A" />
                <path d="M 228 42 L 342 42 L 342 76 L 386 76" ${wireStyle(s.P)} />
                <path d="M 46 122 L 180 122" ${wireStyle(s.B)} />
                <path d="M 237 109 L 342 109 L 342 102 L 386 102" ${wireStyle(s.Q)} />
                <path d="M 446 89 L 516 89" ${wireStyle(s.X)} />
                <text x="24" y="102" font-family="JetBrains Mono, sans-serif" font-size="19" font-weight="900" fill="#0F172A">A</text>
                <text x="24" y="128" font-family="JetBrains Mono, sans-serif" font-size="19" font-weight="900" fill="#0F172A">B</text>
                <text x="530" y="95" font-family="JetBrains Mono, sans-serif" font-size="19" font-weight="900" fill="#DC2626">X</text>
                ${gateSvgNot(172, 42)}
                ${gateSvgOr(172, 109)}
                ${gateSvgAnd(386, 89)}
                ${signals || showLabels ? sigBadge(78, 96, '', s.A) : ''}
                ${signals || showLabels ? sigBadge(78, 122, '', s.B) : ''}
                ${signals || showLabels ? sigBadge(288, 42, showLabels ? 'P=NOT(A)' : '', s.P) : ''}
                ${signals || showLabels ? sigBadge(292, 109, showLabels ? 'Q=A OR B' : '', s.Q) : ''}
                ${signals ? sigBadge(484, 89, 'X', s.X) : ''}
            </svg>
        `;
    }
    if (circuitId === 'c3') {
        // X = NOT(A OR B) — NOR / ド・モルガン定番型
        return `
            <svg viewBox="0 0 560 176" role="img" aria-label="複合論理回路 NOT(A OR B)">
                <path d="M 60 76 L 190 76" ${wireStyle(s.A)} />
                <path d="M 60 102 L 190 102" ${wireStyle(s.B)} />
                <path d="M 248 89 L 336 89" ${wireStyle(s.P)} />
                <path d="M 392 89 L 502 89" ${wireStyle(s.X)} />
                <text x="34" y="82" font-family="JetBrains Mono, sans-serif" font-size="19" font-weight="900" fill="#0F172A">A</text>
                <text x="34" y="108" font-family="JetBrains Mono, sans-serif" font-size="19" font-weight="900" fill="#0F172A">B</text>
                <text x="518" y="95" font-family="JetBrains Mono, sans-serif" font-size="19" font-weight="900" fill="#DC2626">X</text>
                ${gateSvgOr(183, 89)}
                ${gateSvgNot(336, 89)}
                ${signals || showLabels ? sigBadge(118, 76, '', s.A) : ''}
                ${signals || showLabels ? sigBadge(118, 102, '', s.B) : ''}
                ${signals || showLabels ? sigBadge(292, 89, showLabels ? 'P=A OR B' : '', s.P) : ''}
                ${signals ? sigBadge(448, 89, 'X', s.X) : ''}
            </svg>
        `;
    }
    // c4: X = (A AND NOT(B)) OR (NOT(A) AND B) — 三日月合体型
    return `
        <svg viewBox="0 0 560 176" role="img" aria-label="複合論理回路 (A AND NOT(B)) OR (NOT(A) AND B)">
            <!-- A線と分岐 -->
            <path d="M 42 42 L 236 42" ${wireStyle(s.A)} />
            <path d="M 92 42 L 92 114 L 140 114" ${wireStyle(s.A)} />
            <circle cx="92" cy="42" r="4.5" fill="#0F172A" />
            <!-- B線と分岐 -->
            <path d="M 42 140 L 236 140" ${wireStyle(s.B)} />
            <path d="M 114 140 L 114 68 L 140 68" ${wireStyle(s.B)} />
            <circle cx="114" cy="140" r="4.5" fill="#0F172A" />
            <!-- NOT出力 -->
            <path d="M 196 68 L 236 68" ${wireStyle(s.nB)} />
            <path d="M 196 114 L 236 114" ${wireStyle(s.nA)} />
            <!-- AND出力 -> OR -->
            <path d="M 296 55 L 346 55 L 346 78 L 392 78" ${wireStyle(s.P)} />
            <path d="M 296 127 L 346 127 L 346 104 L 392 104" ${wireStyle(s.Q)} />
            <path d="M 450 91 L 516 91" ${wireStyle(s.X)} />
            <!-- 端子 -->
            <text x="20" y="48" font-family="JetBrains Mono, sans-serif" font-size="19" font-weight="900" fill="#0F172A">A</text>
            <text x="20" y="146" font-family="JetBrains Mono, sans-serif" font-size="19" font-weight="900" fill="#0F172A">B</text>
            <text x="530" y="97" font-family="JetBrains Mono, sans-serif" font-size="19" font-weight="900" fill="#DC2626">X</text>
            <!-- ゲート -->
            ${gateSvgNot(140, 68)}
            ${gateSvgNot(140, 114)}
            ${gateSvgAnd(236, 55)}
            ${gateSvgAnd(236, 127)}
            ${gateSvgOr(385, 91)}
            ${signals || showLabels ? sigBadge(324, 55, showLabels ? 'P=A・NOT(B)' : '', s.P) : ''}
            ${signals || showLabels ? sigBadge(324, 127, showLabels ? 'Q=NOT(A)・B' : '', s.Q) : ''}
            ${signals ? sigBadge(486, 91, 'X', s.X) : ''}
        </svg>
    `;
}

/* ============================================================================
   3. 複合回路マスターデータ（全4問・真理値表＆ベン図 厳密定義）
   ============================================================================ */
const CIRCUITS = {
    c1: {
        id: 'c1',
        name: 'NOT(A) OR (A AND NOT(B))',
        midCols: ['P = NOT(A)', 'Q = NOT(B)', 'R = A・Q'],
        evalRow: (a, b) => {
            const P = a ? 0 : 1;
            const Q = b ? 0 : 1;
            const R = a & Q;
            const X = P | R;
            return { A: a, B: b, P, Q, R, X, mids: [P, Q, R] };
        },
        answer: [1, 1, 1, 0],
        traceText: (a, b, r) => `A=${a}, B=${b} のとき：上段 NOT(A) → <b>P=${r.P}</b> ／ 下段 NOT(B) → <b>Q=${r.Q}</b>、A AND Q = ${a}・${r.Q} → <b>R=${r.R}</b> ／ 最後 P OR R = ${r.P} OR ${r.R} → <b>出力 X=${r.X}</b>！`,
        vennStep1: { label: 'STEP 1：上段 NOT(A)', sub: '円Aの外側（①②）を塗る', mask: { '00': 1, '01': 1, '10': 0, '11': 0 } },
        vennStep2: { label: 'STEP 2：下段 A AND NOT(B)', sub: 'AのうちBでない所（③のみ）', mask: { '00': 0, '01': 0, '10': 1, '11': 0 } },
        vennOp: { name: 'OR', desc: '両方を合体!' },
        vennAnswerMask: { '00': 1, '01': 1, '10': 1, '11': 0 },
        ttExplain: '①(0,0): NOT(0)=1 なので ORは即1 ／ ②(0,1): NOT(0)=1 で1 ／ ③(1,0): 下段 A=1 かつ NOT(0)=1 より AND=1 → OR=1 ／ ④(1,1): P=0, R=0 → X=0。よって <b>①1 ②1 ③1 ④0</b>！',
        vennExplain: '上段 NOT(A)＝「①外側＋②Bのみ」、下段 A AND NOT(B)＝「③Aのみ」。最後のゲートが <b>OR（合体！）</b> なので ④重なり以外ぜんぶ塗られて <b>①1 ②1 ③1 ④0</b>！'
    },
    c2: {
        id: 'c2',
        name: 'NOT(A) AND (A OR B)',
        midCols: ['P = NOT(A)', 'Q = A OR B'],
        evalRow: (a, b) => {
            const P = a ? 0 : 1;
            const Q = a | b;
            const X = P & Q;
            return { A: a, B: b, P, Q, X, mids: [P, Q] };
        },
        answer: [0, 1, 0, 0],
        traceText: (a, b, r) => `A=${a}, B=${b} のとき：上段 NOT(A) → <b>P=${r.P}</b> ／ 下段 A OR B = ${a} OR ${b} → <b>Q=${r.Q}</b> ／ 最後 P AND Q = ${r.P} AND ${r.Q} → <b>出力 X=${r.X}</b>！`,
        vennStep1: { label: 'STEP 1：上段 NOT(A)', sub: '円Aの外側（①②）を塗る', mask: { '00': 1, '01': 1, '10': 0, '11': 0 } },
        vennStep2: { label: 'STEP 2：下段 A OR B', sub: '円Aと円Bの中（②③④）を全部塗る', mask: { '00': 0, '01': 1, '10': 1, '11': 1 } },
        vennOp: { name: 'AND', desc: '重なりだけ!' },
        vennAnswerMask: { '00': 0, '01': 1, '10': 0, '11': 0 },
        ttExplain: '①(0,0): P=1, Q=0 → ANDは0 ／ ②(0,1): P=1, Q=1 → ANDは1 ／ ③(1,0): P=0, Q=1 → 0 ／ ④(1,1): P=0, Q=1 → 0。よって <b>①0 ②1 ③0 ④0</b>！',
        vennExplain: '上段 NOT(A)＝「①外側＋②Bのみ」、下段 A OR B＝「②③④の円全部」。最後のゲートが <b>AND（重なりだけ！）</b> なので、両方に共通する <b>②Bのみ</b> が残って <b>①0 ②1 ③0 ④0</b>！'
    },
    c3: {
        id: 'c3',
        name: 'NOT(A OR B)',
        midCols: ['P = A OR B'],
        evalRow: (a, b) => {
            const P = a | b;
            const X = P ? 0 : 1;
            return { A: a, B: b, P, X, mids: [P] };
        },
        answer: [1, 0, 0, 0],
        ttExplain: 'A OR B は (0,0) のときだけ 0、残り3行はすべて 1。それを NOT で反転するので <b>①1 ②0 ③0 ④0</b>！（ド・モルガンの法則より NOT(A) AND NOT(B) と完全一致）',
        vennExplain: 'まず A OR B＝「円Aと円Bの中（②③④）全部」。それを <b>NOT（全反転！）</b> するので、円の外側 <b>①(0,0)だけ</b> が塗られて <b>①1 ②0 ③0 ④0</b>！'
    },
    c4: {
        id: 'c4',
        name: '(A AND NOT(B)) OR (NOT(A) AND B)',
        midCols: ['P = A・NOT(B)', 'Q = NOT(A)・B'],
        evalRow: (a, b) => {
            const nA = a ? 0 : 1;
            const nB = b ? 0 : 1;
            const P = a & nB;
            const Q = nA & b;
            const X = P | Q;
            return { A: a, B: b, nA, nB, P, Q, X, mids: [P, Q] };
        },
        answer: [0, 1, 1, 0],
        ttExplain: '上段 P=A・NOT(B) は ③(1,0) のみ1。下段 Q=NOT(A)・B は ②(0,1) のみ1。ORで合わせると「AとBが違うとき1」の <b>①0 ②1 ③1 ④0</b>！',
        vennExplain: '上段 A AND NOT(B)＝「③Aのみ」、下段 NOT(A) AND B＝「②Bのみ」。最後の <b>OR（合体！）</b> で左右の三日月 ②③ が塗られて <b>①0 ②1 ③1 ④0</b>！'
    }
};

/* ============================================================================
   4. アプリ状態管理 ＆ HUD更新
   ============================================================================ */
const appState = {
    screen: 'title',
    stage: 1,
    score: 0,
    clearedStages: new Set(),

    // Stage 1
    s1Gate: 'AND',
    s1A: 0,
    s1B: 0,
    s1Visited: new Set(['AND']),

    // Stage 2 (真理値表トレース法: 例題0=c1, 例題1=c2)
    s2Case: 0,
    s2Row: 0,
    s2ShowMid: true,
    s2Inputs: { 0: [null, null, null, null], 1: [null, null, null, null] },
    s2Solved: new Set(),

    // Stage 3 (ベン図塗り分け法: 例題0=c2, 例題1=c1)
    s3Case: 0,
    s3Masks: {
        0: { '00': 0, '01': 0, '10': 0, '11': 0 },
        1: { '00': 0, '01': 0, '10': 0, '11': 0 }
    },
    s3Solved: new Set(),

    // Stage 4 (実戦道場 4問: c1, c2, c3, c4)
    s4Q: 0,
    s4Tool: 'tt',
    s4Solved: new Set(),
    s4Answered: {},
    s4TtMemo: {},
    s4VennMemo: {}
};

let calloutTimer = null;
function triggerFlash(ok) {
    const f = document.getElementById('crt-flash');
    if (!f) return;
    f.className = 'crt-flash ' + (ok ? 'ok' : 'ng');
    setTimeout(() => { f.className = 'crt-flash'; }, 240);
}
function triggerCallout(main, sub = '', tone = 'cyan') {
    const box = document.getElementById('arcade-callout');
    const m = document.getElementById('arcade-callout-main');
    const s = document.getElementById('arcade-callout-sub');
    if (!box || !m || !s) return;
    m.textContent = main;
    s.textContent = sub;
    box.className = `arcade-callout show tone-${tone}`;
    if (calloutTimer) clearTimeout(calloutTimer);
    calloutTimer = setTimeout(() => box.classList.remove('show'), 1400);
}
function addScore(pts, title, sub, tone = 'green') {
    appState.score += pts;
    updateHud();
    if (window.adderSuite) adderSuite.syncVisuals();
    if (title) triggerCallout(title, sub, tone);
}
function updateHud() {
    const sc = document.getElementById('hud-score');
    const pr = document.getElementById('hud-progress');
    if (sc) sc.textContent = String(appState.score);
    if (pr) pr.textContent = `${appState.clearedStages.size} / 4`;

    [1, 2, 3, 4].forEach((n) => {
        const done = appState.clearedStages.has(n);
        const tab = document.getElementById(`tab-stage-${n}`);
        const mk = document.getElementById(`mark-s${n}`);
        if (tab) tab.classList.toggle('cleared', done);
        if (mk) {
            mk.textContent = done ? '済' : '未';
            mk.classList.toggle('done', done);
        }
    });
}
function showScreen(name) {
    appState.screen = name;
    ['title', 'lab', 'clear'].forEach((id) => {
        const el = document.getElementById(`screen-${id}`);
        if (el) el.classList.toggle('active', id === name);
    });
    if (sound.bgmEnabled) sound.playBGM(name === 'title' ? 'title' : 'main');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}
function switchStage(n) {
    appState.stage = n;
    [1, 2, 3, 4].forEach((i) => {
        const t = document.getElementById(`tab-stage-${i}`);
        const p = document.getElementById(`panel-stage-${i}`);
        if (t) t.classList.toggle('active', i === n);
        if (p) p.classList.toggle('active', i === n);
    });
    if (n === 1) renderStage1();
    if (n === 2) renderStage2();
    if (n === 3) renderStage3();
    if (n === 4) renderStage4();
}

/* ============================================================================
   5. STAGE 1：基本3ゲート＆ベン図4領域対応
   ============================================================================ */
const S1_GATE_INFO = {
    AND: {
        rule: '<b>AND（論理積）</b>：AとBの<strong>両方</strong>が 1 のときだけ 1（ベン図＝<b>④重なり A∩B</b>）',
        eval: (a, b) => a & b,
        mask: { '00': 0, '01': 0, '10': 0, '11': 1 },
        msg: 'ANDは「AもBも両方1」のときだけ光るニャ！ベン図だとど真ん中の【④ 重なり】だけ塗られるニャ！'
    },
    OR: {
        rule: '<b>OR（論理和）</b>：AとBの<strong>少なくとも一方</strong>が 1 なら 1（ベン図＝<b>②③④の円全部 A∪B</b>）',
        eval: (a, b) => a | b,
        mask: { '00': 0, '01': 1, '10': 1, '11': 1 },
        msg: 'ORは「どっちか片方でも1」なら光るニャ！ベン図だと【①外側】以外の円の中ぜんぶ（②③④）が塗られるニャ！'
    },
    NOT: {
        rule: '<b>NOT（否定）</b>：入力Aの 0 と 1 を<strong>逆転</strong>（ベン図＝<b>円Aの外側ぜんぶ＝①②</b>）',
        eval: (a) => (a ? 0 : 1),
        mask: { '00': 1, '01': 1, '10': 0, '11': 0 },
        msg: 'NOT(A)は「Aじゃない所ぜんぶ」ニャ！A=0の【①外側】と【②Bのみ】の2領域が丸ごと塗られるのが超重要ポイントニャ！'
    }
};

function renderStage1() {
    const g = appState.s1Gate;
    const info = S1_GATE_INFO[g];
    const a = appState.s1A;
    const b = appState.s1B;
    const out = info.eval(a, b);
    const curKey = `${a}${b}`;

    document.querySelectorAll('#s1-gate-tabs .sub-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.gate === g);
    });

    const ruleEl = document.getElementById('s1-rule-bar');
    if (ruleEl) ruleEl.innerHTML = info.rule;

    const swA = document.getElementById('s1-sw-a');
    const swB = document.getElementById('s1-sw-b');
    if (swA) {
        swA.className = `sw-btn ${a ? 'on' : 'off'}`;
        swA.querySelector('.sw-val').textContent = String(a);
    }
    if (swB) {
        swB.className = `sw-btn ${b ? 'on' : 'off'} ${g === 'NOT' ? 'is-disabled' : ''}`;
        swB.querySelector('.sw-val').textContent = g === 'NOT' ? '—' : String(b);
    }

    const outPill = document.getElementById('s1-out-pill');
    const outVal = document.getElementById('s1-out-val');
    if (outPill) outPill.className = `s1-out-pill ${out ? 'on' : 'off'}`;
    if (outVal) outVal.textContent = String(out);

    const svgBox = document.getElementById('s1-circuit-svg');
    if (svgBox) svgBox.innerHTML = buildBasicGateSvg(g, a, b, out);

    renderVennSvg(document.getElementById('s1-venn-svg'), info.mask, {
        fillClass: 'filled',
        activePos: curKey
    });

    const leg = document.getElementById('s1-venn-legend');
    if (leg) {
        const rm = REGION_META[curKey];
        leg.innerHTML = `現在：<code>A=${a}, B=${b}</code> ＝ <b>${rm.name}</b>（出力 X = <strong class="${out ? 'tt-val-1' : 'tt-val-0'}">${out}</strong>）`;
    }

    const msg = document.getElementById('s1-cat-msg');
    if (msg) msg.textContent = info.msg;

    // 真理値表
    const thB = document.getElementById('s1-th-b');
    if (thB) thB.textContent = g === 'NOT' ? 'B（参考）' : 'B';
    const tbody = document.getElementById('s1-tt-body');
    if (tbody) {
        tbody.innerHTML = REGION_KEYS.map((k) => {
            const rm = REGION_META[k];
            const res = info.eval(rm.a, rm.b);
            return `
                <tr class="clickable-row ${k === curKey ? 'is-current' : ''}" data-a="${rm.a}" data-b="${rm.b}">
                    <td>${rm.name}</td>
                    <td class="mono">${rm.a}</td>
                    <td class="mono">${rm.b}</td>
                    <td class="${res ? 'tt-val-1' : 'tt-val-0'}">${res}</td>
                </tr>
            `;
        }).join('');
        tbody.querySelectorAll('tr').forEach((tr) => {
            tr.addEventListener('click', () => {
                sound.playSwitch();
                appState.s1A = Number(tr.dataset.a);
                appState.s1B = Number(tr.dataset.b);
                renderStage1();
            });
        });
    }

    // 確認済みチェック
    ['AND', 'OR', 'NOT'].forEach((key) => {
        const el = document.getElementById(`s1-chk-${key}`);
        const ok = appState.s1Visited.has(key);
        if (el) {
            el.textContent = ok ? `✅ ${key} 確認済` : `${key} 未確認`;
            el.classList.toggle('ok', ok);
        }
    });
    if (appState.s1Visited.size === 3 && !appState.clearedStages.has(1)) {
        appState.clearedStages.add(1);
        sound.playSuccess();
        triggerFlash(true);
        addScore(300, 'STAGE 1 CLEAR!!', '3大ゲート＆ベン図4領域マスター +300', 'green');
    }
    updateHud();
}

/* ============================================================================
   6. STAGE 2：奥義① 真理値表トレース法（例題A=c1, 例題B=c2）
   ============================================================================ */
const S2_IDS = ['c1', 'c2'];

function renderStage2() {
    const idx = appState.s2Case;
    const c = CIRCUITS[S2_IDS[idx]];
    const rowIdx = appState.s2Row;
    const rm = REGION_META[REGION_KEYS[rowIdx]];
    const sig = c.evalRow(rm.a, rm.b);

    document.querySelectorAll('#s2-case-tabs .sub-btn').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.case) === idx);
    });
    [0, 1].forEach((i) => {
        const d = document.getElementById(`s2-done-${i}`);
        if (d) d.textContent = appState.s2Solved.has(i) ? ' ✅' : '';
    });

    const svgWrap = document.getElementById('s2-circuit-svg');
    if (svgWrap) svgWrap.innerHTML = buildCompoundCircuitSvg(c.id, sig, true);

    document.querySelectorAll('#s2-row-btns .row-btn').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.row) === rowIdx);
    });

    const expEl = document.getElementById('s2-trace-explain');
    if (expEl) expEl.innerHTML = `🔎 <b>${rm.num}</b> ${c.traceText(rm.a, rm.b, sig)}`;

    const midBtn = document.getElementById('btn-s2-mid-toggle');
    if (midBtn) midBtn.textContent = appState.s2ShowMid ? '🙈 途中列を隠す' : '💡 途中列を表示';

    // 真理値表ヘッド＆ボディ
    const thead = document.getElementById('s2-tt-head');
    if (thead) {
        thead.innerHTML = `
            <tr>
                <th>行</th><th>A</th><th>B</th>
                ${appState.s2ShowMid ? c.midCols.map((m) => `<th class="col-mid">${m}</th>`).join('') : ''}
                <th class="col-out">出力 X</th>
            </tr>
        `;
    }
    const tbody = document.getElementById('s2-tt-body');
    const vals = appState.s2Inputs[idx];
    if (tbody) {
        tbody.innerHTML = REGION_KEYS.map((k, r) => {
            const m = REGION_META[k];
            const ev = c.evalRow(m.a, m.b);
            const v = vals[r];
            const vCls = v === 1 ? 'v-1' : (v === 0 ? 'v-0' : '');
            const vTxt = v === null ? `${m.num} ?` : `${m.num} ${v}`;
            return `
                <tr class="${r === rowIdx ? 'is-current' : ''}">
                    <td class="clickable-row" data-trace-row="${r}">${m.num}</td>
                    <td class="mono">${m.a}</td>
                    <td class="mono">${m.b}</td>
                    ${appState.s2ShowMid ? ev.mids.map((mv) => `<td class="${mv ? 'tt-val-1' : 'tt-val-0'}">${mv}</td>`).join('') : ''}
                    <td><button type="button" class="tt-cell-btn ${vCls}" data-s2-cell="${r}">${vTxt}</button></td>
                </tr>
            `;
        }).join('');

        tbody.querySelectorAll('[data-trace-row]').forEach((td) => {
            td.addEventListener('click', () => {
                sound.playClick();
                appState.s2Row = Number(td.dataset.traceRow);
                renderStage2();
            });
        });
        tbody.querySelectorAll('[data-s2-cell]').forEach((btn) => {
            btn.addEventListener('click', () => {
                sound.playSwitch();
                const r = Number(btn.dataset.s2Cell);
                const cur = appState.s2Inputs[idx][r];
                appState.s2Inputs[idx][r] = cur === null ? 0 : (cur === 0 ? 1 : 0);
                appState.s2Row = r;
                const fb = document.getElementById('s2-feedback');
                if (fb) { fb.className = 'judge-feedback'; fb.textContent = ''; }
                renderStage2();
            });
        });
    }
}

function judgeStage2() {
    const idx = appState.s2Case;
    const c = CIRCUITS[S2_IDS[idx]];
    const vals = appState.s2Inputs[idx];
    const fb = document.getElementById('s2-feedback');

    if (vals.some((v) => v === null)) {
        sound.playHarisen();
        if (fb) {
            fb.className = 'judge-feedback ng';
            fb.textContent = 'まだ「?」のままの行があるニャ！①〜④すべて 0 か 1 を入れて判定してニャ！';
        }
        return;
    }
    const allOk = vals.every((v, i) => v === c.answer[i]);
    if (allOk) {
        sound.playSuccess();
        triggerFlash(true);
        const firstTime = !appState.s2Solved.has(idx);
        appState.s2Solved.add(idx);
        if (firstTime) addScore(250, '真理値表 PERFECT!!', `${c.name} 完全トレース +250`, 'green');
        if (appState.s2Solved.size === 2 && !appState.clearedStages.has(2)) {
            appState.clearedStages.add(2);
            addScore(200, 'STAGE 2 CLEAR!!', '奥義① 真理値表トレース法 習得！', 'green');
        }
        if (fb) {
            fb.className = 'judge-feedback ok';
            fb.innerHTML = appState.s2Solved.size < 2
                ? `🎉 正解ニャ！（①${c.answer[0]} ②${c.answer[1]} ③${c.answer[2]} ④${c.answer[3]}）上のタブで<b>もう1問</b>もやってみよう！`
                : `🎉 例題A・Bとも完全制覇ニャ！次は「奥義②：ベン図法」へ進もう！`;
        }
        updateHud();
        renderStage2();
    } else {
        sound.playHarisen();
        triggerFlash(false);
        const wrongNums = vals.map((v, i) => (v !== c.answer[i] ? REGION_META[REGION_KEYS[i]].num : null)).filter(Boolean);
        if (fb) {
            fb.className = 'judge-feedback ng';
            fb.textContent = `惜しいニャ！ ${wrongNums.join('・')} の行を左の通電ボタンでもう一度トレースしてみよう！`;
        }
    }
}

/* ============================================================================
   7. STAGE 3：奥義② ベン図塗り分け法（例題A=c2, 例題B=c1）
   ============================================================================ */
const S3_IDS = ['c2', 'c1'];

function renderStage3() {
    const idx = appState.s3Case;
    const c = CIRCUITS[S3_IDS[idx]];
    const mask = appState.s3Masks[idx];

    document.querySelectorAll('#s3-case-tabs .sub-btn').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.case) === idx);
    });
    [0, 1].forEach((i) => {
        const d = document.getElementById(`s3-done-${i}`);
        if (d) d.textContent = appState.s3Solved.has(i) ? ' ✅' : '';
    });

    const svgWrap = document.getElementById('s3-circuit-svg');
    if (svgWrap) svgWrap.innerHTML = buildCompoundCircuitSvg(c.id, null, true);

    const p1Lbl = document.getElementById('s3-p1-lbl');
    const p1Sub = document.getElementById('s3-p1-sub');
    const p2Lbl = document.getElementById('s3-p2-lbl');
    const p2Sub = document.getElementById('s3-p2-sub');
    const opBadge = document.getElementById('s3-op-badge');
    if (p1Lbl) p1Lbl.textContent = c.vennStep1.label;
    if (p1Sub) p1Sub.textContent = c.vennStep1.sub;
    if (p2Lbl) p2Lbl.textContent = c.vennStep2.label;
    if (p2Sub) p2Sub.textContent = c.vennStep2.sub;
    if (opBadge) opBadge.innerHTML = `<strong>${c.vennOp.name}</strong><small>${c.vennOp.desc}</small>`;

    renderVennSvg(document.getElementById('s3-venn-p1'), c.vennStep1.mask, { fillClass: 'filled-p1', compact: true });
    renderVennSvg(document.getElementById('s3-venn-p2'), c.vennStep2.mask, { fillClass: 'filled-p2', compact: true });
    renderVennSvg(document.getElementById('s3-venn-ans'), mask, {
        fillClass: 'filled-ans',
        clickable: true,
        compact: true,
        onToggle: (reg) => {
            sound.playSwitch();
            mask[reg] = mask[reg] ? 0 : 1;
            const fb = document.getElementById('s3-feedback');
            if (fb) { fb.className = 'judge-feedback'; fb.textContent = ''; }
            renderStage3();
        }
    });

    // 右側・リアルタイム連動真理値表
    const tbody = document.getElementById('s3-tt-body');
    if (tbody) {
        tbody.innerHTML = REGION_KEYS.map((k) => {
            const rm = REGION_META[k];
            const v = mask[k];
            return `
                <tr class="clickable-row" data-s3-reg="${k}">
                    <td>${rm.name}</td>
                    <td class="mono">${rm.a}</td>
                    <td class="mono">${rm.b}</td>
                    <td class="${v ? 'tt-val-1' : 'tt-val-0'}">${v}（${v ? '塗り' : '白'}）</td>
                </tr>
            `;
        }).join('');
        tbody.querySelectorAll('[data-s3-reg]').forEach((tr) => {
            tr.addEventListener('click', () => {
                sound.playSwitch();
                const reg = tr.dataset.s3Reg;
                mask[reg] = mask[reg] ? 0 : 1;
                renderStage3();
            });
        });
    }
}

function judgeStage3() {
    const idx = appState.s3Case;
    const c = CIRCUITS[S3_IDS[idx]];
    const mask = appState.s3Masks[idx];
    const ansMask = c.vennAnswerMask;
    const fb = document.getElementById('s3-feedback');

    const ok = REGION_KEYS.every((k) => mask[k] === ansMask[k]);
    if (ok) {
        sound.playSuccess();
        triggerFlash(true);
        const firstTime = !appState.s3Solved.has(idx);
        appState.s3Solved.add(idx);
        if (firstTime) addScore(250, 'VENN PERFECT!!', `${c.vennOp.name} 塗り分け一発クリア +250`, 'green');
        if (appState.s3Solved.size === 2 && !appState.clearedStages.has(3)) {
            appState.clearedStages.add(3);
            addScore(200, 'STAGE 3 CLEAR!!', '奥義② ベン図塗り分け法 習得！', 'green');
        }
        if (fb) {
            fb.className = 'judge-feedback ok';
            fb.innerHTML = appState.s3Solved.size < 2
                ? `🎉 一発正解ニャ！${c.vennExplain} 上のタブで<b>例題B（OR＝合体）</b>もやろう！`
                : `🎉 例題A・Bともベン図攻略完了ニャ！いよいよ「実戦道場(4問)」へ！`;
        }
        updateHud();
        renderStage3();
    } else {
        sound.playHarisen();
        triggerFlash(false);
        if (fb) {
            fb.className = 'judge-feedback ng';
            fb.innerHTML = c.vennOp.name === 'AND'
                ? '惜しいニャ！最後は <b>AND（重なりだけ）</b>！STEP 1 と STEP 2 の<b>両方で塗られている場所</b>だけ塗るニャ！'
                : '惜しいニャ！最後は <b>OR（合体！）</b>！STEP 1 と STEP 2 の<b>どちらか片方でも塗られている場所</b>を全部塗るニャ！';
        }
    }
}

/* ============================================================================
   8. STAGE 4：W攻略 実戦道場（添付画像テスト本番形式 4問）
   ============================================================================ */
const S4_QUESTIONS = [
    {
        cid: 'c1',
        opts: ['①1 ②0 ③1 ④0', '①1 ②1 ③0 ④0', '①0 ②1 ③1 ④0', '①0 ②0 ③1 ④1', '①1 ②1 ③1 ④0'],
        ans: 4
    },
    {
        cid: 'c2',
        opts: ['①1 ②1 ③0 ④0', '①0 ②0 ③1 ④1', '①0 ②1 ③0 ④0', '①0 ②0 ③1 ④0', '①1 ②0 ③1 ④0'],
        ans: 2
    },
    {
        cid: 'c3',
        opts: ['①1 ②0 ③0 ④0', '①0 ②1 ③1 ④1', '①1 ②1 ③1 ④0', '①0 ②0 ③0 ④1'],
        ans: 0
    },
    {
        cid: 'c4',
        opts: ['①0 ②1 ③1 ④1', '①1 ②0 ③0 ④1', '①0 ②1 ③1 ④0', '①1 ②1 ③0 ④0'],
        ans: 2
    }
];

function ensureS4Memo(qIdx) {
    if (!appState.s4TtMemo[qIdx]) appState.s4TtMemo[qIdx] = [null, null, null, null];
    if (!appState.s4VennMemo[qIdx]) appState.s4VennMemo[qIdx] = { '00': 0, '01': 0, '10': 0, '11': 0 };
}

function renderStage4() {
    const qIdx = appState.s4Q;
    const q = S4_QUESTIONS[qIdx];
    const c = CIRCUITS[q.cid];
    ensureS4Memo(qIdx);

    document.querySelectorAll('#s4-q-tabs .sub-btn').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.q) === qIdx);
    });
    S4_QUESTIONS.forEach((_, i) => {
        const d = document.getElementById(`s4-done-${i}`);
        if (d) d.textContent = appState.s4Solved.has(i) ? ' ✅' : '';
    });

    const svgWrap = document.getElementById('s4-circuit-svg');
    if (svgWrap) svgWrap.innerHTML = buildCompoundCircuitSvg(c.id, null, false);

    // 選択肢ボタン
    const optsWrap = document.getElementById('s4-opts-grid');
    const chosen = appState.s4Answered[qIdx];
    if (optsWrap) {
        optsWrap.innerHTML = q.opts.map((txt, oIdx) => {
            let cls = 's4-opt-btn';
            if (chosen !== undefined) {
                if (oIdx === q.ans) cls += ' is-correct';
                else if (oIdx === chosen) cls += ' is-wrong';
            }
            return `<button type="button" class="${cls}" data-s4-opt="${oIdx}">${oIdx + 1}. ${txt}</button>`;
        }).join('');

        optsWrap.querySelectorAll('[data-s4-opt]').forEach((btn) => {
            btn.addEventListener('click', () => answerStage4(qIdx, Number(btn.dataset.s4Opt)));
        });
    }

    // W解説表示
    const expBox = document.getElementById('s4-w-explain');
    if (expBox) {
        if (appState.s4Solved.has(qIdx)) {
            expBox.style.display = 'grid';
            expBox.innerHTML = `
                <div class="w-exp-col"><h4>📊 解法①：真理値表トレース解説</h4><p>${c.ttExplain}</p></div>
                <div class="w-exp-col"><h4>⭕ 解法②：ベン図塗り分け解説</h4><p>${c.vennExplain}</p></div>
            `;
        } else {
            expBox.style.display = 'none';
        }
    }

    // 思考メモタブ
    const isTt = appState.s4Tool === 'tt';
    document.getElementById('s4-tool-tt')?.classList.toggle('active', isTt);
    document.getElementById('s4-tool-venn')?.classList.toggle('active', !isTt);
    document.getElementById('s4-pane-tt')?.classList.toggle('active', isTt);
    document.getElementById('s4-pane-venn')?.classList.toggle('active', !isTt);

    // 真理値表メモ
    const mHead = document.getElementById('s4-memo-head');
    const mBody = document.getElementById('s4-memo-body');
    const memoVals = appState.s4TtMemo[qIdx];
    if (mHead) mHead.innerHTML = '<tr><th>行</th><th>A</th><th>B</th><th class="col-out">X（下書き）</th></tr>';
    if (mBody) {
        mBody.innerHTML = REGION_KEYS.map((k, r) => {
            const rm = REGION_META[k];
            const v = memoVals[r];
            const vCls = v === 1 ? 'v-1' : (v === 0 ? 'v-0' : '');
            const vTxt = v === null ? `${rm.num} ?` : `${rm.num} ${v}`;
            return `
                <tr>
                    <td>${rm.name}</td>
                    <td class="mono">${rm.a}</td>
                    <td class="mono">${rm.b}</td>
                    <td><button type="button" class="tt-cell-btn ${vCls}" data-s4-memo="${r}">${vTxt}</button></td>
                </tr>
            `;
        }).join('');
        mBody.querySelectorAll('[data-s4-memo]').forEach((btn) => {
            btn.addEventListener('click', () => {
                sound.playClick();
                const r = Number(btn.dataset.s4Memo);
                const cur = memoVals[r];
                memoVals[r] = cur === null ? 0 : (cur === 0 ? 1 : 0);
                renderStage4();
            });
        });
    }
    const ttPrev = document.getElementById('s4-tt-preview');
    if (ttPrev) {
        const s = memoVals.map((v, i) => `${REGION_META[REGION_KEYS[i]].num}${v === null ? '?' : v}`).join(' ');
        ttPrev.textContent = `メモ結果：${s}`;
    }

    // ベン図メモ
    const vMask = appState.s4VennMemo[qIdx];
    renderVennSvg(document.getElementById('s4-memo-venn'), vMask, {
        fillClass: 'filled-ans',
        clickable: true,
        onToggle: (reg) => {
            sound.playSwitch();
            vMask[reg] = vMask[reg] ? 0 : 1;
            renderStage4();
        }
    });
    const vPrev = document.getElementById('s4-venn-preview');
    if (vPrev) {
        const s = REGION_KEYS.map((k) => `${REGION_META[k].num}${vMask[k]}`).join(' ');
        vPrev.textContent = `ベン図結果：${s}`;
    }

    const finBtn = document.getElementById('btn-s4-finish');
    if (finBtn) {
        finBtn.textContent = appState.clearedStages.size >= 4 ? '🏆 全課程クリア＆認定証へ！' : '🏆 クリア画面を見る';
    }
}

function answerStage4(qIdx, oIdx) {
    const q = S4_QUESTIONS[qIdx];
    appState.s4Answered[qIdx] = oIdx;
    if (oIdx === q.ans) {
        sound.playSuccess();
        triggerFlash(true);
        const firstTime = !appState.s4Solved.has(qIdx);
        appState.s4Solved.add(qIdx);
        if (firstTime) addScore(300, `Q${qIdx + 1} 正解!!`, '真理値表×ベン図 W解説をチェック +300', 'green');
        if (appState.s4Solved.size === S4_QUESTIONS.length && !appState.clearedStages.has(4)) {
            appState.clearedStages.add(4);
            addScore(350, 'ALL 4 STAGES CLEAR!!', '論理回路W攻略マスター達成 +350', 'green');
        }
        updateHud();
    } else {
        sound.playHarisen();
        triggerFlash(false);
        triggerCallout('MISS!!', '右の真理値表メモかベン図メモでもう一度検算してみよう！', 'rose');
    }
    renderStage4();
}

function openClearScreen() {
    showScreen('clear');
    sound.playFanfare();
    if (window.adderSuite) {
        adderSuite.mountClearExtras({
            licenseSlotId: 'adder-license-slot',
            karteSlotId: 'adder-karte-slot',
            stampChipId: 'adder-stamp-chip',
            passcodeSlotId: 'adder-passcode-slot',
            maxCombo: Math.max(12, appState.clearedStages.size * 8)
        });
    }
}

/* ============================================================================
   9. 電脳虎の巻（4タブ公式集）
   ============================================================================ */
const TORA_CONTENT = {
    1: `
        <div class="tora-box">
            <h4>🔌 基本3大ゲート（これだけで全ての複合回路ができている！）</h4>
            <p>・<b>AND（論理積）</b>：AとBの<strong>両方</strong>が 1 のときだけ 1（ベン図＝重なり A∩B）<br>
               ・<b>OR（論理和）</b>：AとBの<strong>少なくとも一方</strong>が 1 なら 1（ベン図＝円Aと円Bの合体 A∪B）<br>
               ・<b>NOT（否定）</b>：0 と 1 を<strong>反転</strong>（ベン図＝円の外側ぜんぶ）</p>
        </div>
        <div class="tora-box">
            <h4>⭕ 真理値表の4行 ⇔ ベン図の4領域 対応表</h4>
            <p>・<b>① (A=0, B=0)</b> ＝ 円Aにも円Bにも入らない<strong>外側</strong><br>
               ・<b>② (A=0, B=1)</b> ＝ 円Bだけに入る<strong>右の三日月（Bのみ）</strong><br>
               ・<b>③ (A=1, B=0)</b> ＝ 円Aだけに入る<strong>左の三日月（Aのみ）</strong><br>
               ・<b>④ (A=1, B=1)</b> ＝ 円Aと円Bの両方に入る<strong>中央の重なり（A∩B）</strong></p>
        </div>
    `,
    2: `
        <div class="tora-box">
            <h4>📊 解法①：真理値表トレース法の3ステップ</h4>
            <p>1. 回路の途中にあるゲートの出力に、<strong>P・Q・R</strong> と仮の名前をふる。<br>
               2. 入力 <code>(A,B)</code> の4行それぞれについて、左から右へ 1段ずつ <code>0 / 1</code> を書いていく。<br>
               3. 最後のゲートに届いた2つの値から出力 <strong>X（①②③④）</strong> を決定する！</p>
        </div>
        <div class="tora-box">
            <h4>⚡ 時短ワザ（ORは1が見えたら即1・ANDは0が見えたら即0！）</h4>
            <p>最終ゲートが <b>OR</b> のとき、片方の入力が <code>1</code> ならもう片方を計算するまでもなく出力 <code>1</code>！<br>
               最終ゲートが <b>AND</b> のとき、片方の入力が <code>0</code> なら即座に出力 <code>0</code> 確定！</p>
        </div>
    `,
    3: `
        <div class="tora-box">
            <h4>⭕ 解法②：ベン図塗り分け法の3ステップ</h4>
            <p>1. 回路を「上段のパーツ」と「下段のパーツ」に分け、それぞれ2円のベン図で塗ってみる。<br>
               2. 最後のゲートが <b>AND</b> なら「両方で塗られた<strong>重なりだけ</strong>」を残す。<br>
               　 最後のゲートが <b>OR</b> なら「どちらか片方でも塗られた所を<strong>そのまま合体</strong>」する。<br>
               3. 完成したベン図で <strong>塗られている領域＝1、白い領域＝0</strong> として①〜④を読み取る！</p>
        </div>
    `,
    4: `
        <div class="tora-box">
            <h4>💎 テスト頻出の4大パターン＆ド・モルガンの法則</h4>
            <p>・<code>NOT(A) OR (A AND NOT(B))</code> ＝ ④重なり以外ぜんぶ塗り → <b>①1 ②1 ③1 ④0</b>（NANDと同じ！）<br>
               ・<code>NOT(A) AND (A OR B)</code> ＝ ②Bのみだけ残る → <b>①0 ②1 ③0 ④0</b><br>
               ・<code>NOT(A OR B)</code> ＝ ①外側のみ → <b>①1 ②0 ③0 ④0</b>（＝ <code>NOT(A) AND NOT(B)</code>：ド・モルガンの法則！）<br>
               ・<code>(A AND NOT(B)) OR (NOT(A) AND B)</code> ＝ ②③の両三日月 → <b>①0 ②1 ③1 ④0</b>（不一致＝XORと同じ！）</p>
        </div>
    `
};

function openTora(tab = 1) {
    sound.playClick();
    const m = document.getElementById('modal-tora');
    if (m) m.classList.add('active');
    switchToraTab(tab);
}
function switchToraTab(tab) {
    document.querySelectorAll('#tora-tabs .tora-tab').forEach((b) => {
        b.classList.toggle('active', Number(b.dataset.tab) === tab);
    });
    const body = document.getElementById('tora-body');
    if (body) body.innerHTML = TORA_CONTENT[tab] || TORA_CONTENT[1];
}

/* ============================================================================
   10. LegoSuite 全マシマシ完全体（見開き2類題・赤ペン3問・60秒検定・カルテ・カンペ・投影）
   ============================================================================ */
const adderSuite = LegoSuite.create({
    appId: 'ch3-adder',
    appTitle: '論理回路と真理値表・ベン図の電脳キッチン',
    unitTitle: '論理回路・真理値表＆ベン図',
    shortUnit: '論理回路・ベン図',
    chapter: 3,
    charName: '論理シェフ猫',
    mascotSrc: './kitchen_avatar.jpg',
    mascotQuote: '複合回路は「真理値表トレース」と「ベン図4領域」の二刀流で解けば絶対ノーミスニャ！',
    passcode: '論理回路は真理値表とベン図の二刀流で解くニャ',
    sound,
    getScore: () => appState.score,
    addScore: (pts, title, sub) => addScore(pts, title, sub, 'cyan'),
    onMiss: (title, sub) => triggerCallout(title, sub, 'rose'),
    onSyncVisuals: (emoji, job) => {
        document.querySelectorAll('.js-char-acc').forEach((el) => { el.textContent = emoji; });
        document.querySelectorAll('.js-char-job').forEach((el) => { el.textContent = job; });
        const hj = document.getElementById('hud-job');
        if (hj) hj.textContent = job;
    },
    jobLadder: [
        { minScore: 0, title: '時給1,100円 深夜見習い' },
        { minScore: 900, title: '真理値表バイトリーダー' },
        { minScore: 2200, title: 'ベン図塗り分け副店長' },
        { minScore: 4000, title: '三ツ星論理回路総料理長' }
    ],
    epithets: [
        '深夜の真理値表トレース職人',
        'ベン図4領域を秒で見抜くシェフ',
        'NOTの逆張りを操る論理マイスター',
        '真理値表×ベン図の二刀流王者'
    ],
    cramFormulas: [
        { head: '① 基本3大ゲート', body: 'AND＝両方1で1 ／ OR＝どちらか1で1 ／ NOT＝0と1を反転！' },
        { head: '② ベン図4領域 ⇔ (A,B)', body: '①外側=(0,0) ／ ②Bのみ=(0,1) ／ ③Aのみ=(1,0) ／ ④重なり=(1,1)！' },
        { head: '③ ベン図3大操作', body: 'AND＝重なりだけ残す ／ OR＝2つを合体 ／ NOT＝塗りと白を全反転！' },
        { head: '④ ド・モルガンの法則', body: 'NOT(A OR B) ＝ NOT(A) AND NOT(B)（①外側だけ1：1,0,0,0）！' }
    ],
    problemSets: [
        {
            shortName: '類題1（基本）：図表で解く複合論理回路（真理値表＆ベン図）',
            badge: '表1記号・回路図3種・ベン図3連（全7空欄）',
            rescueSteps: [
                { head: '① 表1＋表2でトレース', body: '表1の記号ルールを使い、表2の途中列 <b>P・Q</b> を埋めてから最終出力 X を決めよう！' },
                { head: '② 図2のベン図で即検算', body: '①外側(0,0)・②Bのみ(0,1)・③Aのみ(1,0)・④重なり(1,1)で <b>AND=重なり／OR=合体</b>！' },
                { head: '③ 図3の2回路を比較', body: '図3(a)は上段NOT(A)と下段A・NOT(B)のOR合体、図3(b)はA OR Bの全体をNOTで反転！' }
            ],
            passageHtml: `
                <p class="ls-passage-text">
                    基本的な論理回路（AND・OR・NOT）の図記号と真理値表は、共通テストの標準形式にならい <strong>表1</strong> のように定義される。これらを組み合わせた <strong>図1〜図3</strong> の複合論理回路の出力を、真理値表とベン図の2つの方法で求めよう。
                </p>

                <div class="ls-figure-box">
                    <div class="ls-figure-title">📘 表1：基本論理回路の図記号と真理値表（共通テスト標準リファレンス）</div>
                    <div class="ls-ref-grid">
                        <div class="ls-ref-card">
                            <div class="ref-name">論理積（AND）</div>
                            <div class="ref-svg">${buildRefGateSvg('AND')}</div>
                            <table class="ls-mini-tt">
                                <thead><tr><th>A</th><th>B</th><th>Y</th></tr></thead>
                                <tbody>
                                    <tr><td>0</td><td>0</td><td class="v0">0</td></tr>
                                    <tr><td>0</td><td>1</td><td class="v0">0</td></tr>
                                    <tr><td>1</td><td>0</td><td class="v0">0</td></tr>
                                    <tr><td>1</td><td>1</td><td class="v1">1</td></tr>
                                </tbody>
                            </table>
                        </div>
                        <div class="ls-ref-card">
                            <div class="ref-name">論理和（OR）</div>
                            <div class="ref-svg">${buildRefGateSvg('OR')}</div>
                            <table class="ls-mini-tt">
                                <thead><tr><th>A</th><th>B</th><th>Y</th></tr></thead>
                                <tbody>
                                    <tr><td>0</td><td>0</td><td class="v0">0</td></tr>
                                    <tr><td>0</td><td>1</td><td class="v1">1</td></tr>
                                    <tr><td>1</td><td>0</td><td class="v1">1</td></tr>
                                    <tr><td>1</td><td>1</td><td class="v1">1</td></tr>
                                </tbody>
                            </table>
                        </div>
                        <div class="ls-ref-card">
                            <div class="ref-name">否定（NOT）</div>
                            <div class="ref-svg">${buildRefGateSvg('NOT')}</div>
                            <table class="ls-mini-tt">
                                <thead><tr><th>A</th><th>Y</th></tr></thead>
                                <tbody>
                                    <tr><td>0</td><td class="v1">1</td></tr>
                                    <tr><td>1</td><td class="v0">0</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <div class="ls-figure-box">
                    <div class="ls-figure-title">🔌 図1：複合論理回路1 ＆ 表2：途中経過つき真理値表</div>
                    <div class="ls-circuit-wrap">${buildCompoundCircuitSvg('c2', null, true)}</div>
                    <table class="ls-table" style="margin-top:6px;">
                        <thead><tr><th>行</th><th>入力 A</th><th>入力 B</th><th>途中 P=NOT(A)</th><th>途中 Q=A OR B</th><th>最終出力 X</th></tr></thead>
                        <tbody>
                            <tr><td>①</td><td>0</td><td>0</td><td class="hl-blank">［ア］</td><td>0</td><td rowspan="4" class="hl-blank">①〜④＝<br>［イ］</td></tr>
                            <tr><td>②</td><td>0</td><td>1</td><td>1</td><td>1</td></tr>
                            <tr><td>③</td><td>1</td><td>0</td><td>0</td><td>1</td></tr>
                            <tr><td>④</td><td>1</td><td>1</td><td>0</td><td>1</td></tr>
                        </tbody>
                    </table>
                </div>

                <p class="ls-passage-text">
                    まず<strong>真理値表トレース法</strong>で図1を調べる。表2の行① <code>(A=0, B=0)</code> では途中出力 <code>P</code> は <span class="ls-blank-chip" id="ls-chip-0">ア</span> となり、全4行について最終ゲート <code>AND(P, Q)</code> を計算すると、出力 <code>X</code> の①②③④は <span class="ls-blank-chip" id="ls-chip-1">イ</span> となる。
                </p>

                <div class="ls-figure-box">
                    <div class="ls-figure-title">⭕ 図2：ベン図の4領域マップ ＆ 図1の2ステップ塗り分け比較</div>
                    <div class="ls-venn-trio">
                        <div class="ls-venn-mini">
                            <div class="vm-cap">4領域の番号対応</div>
                            ${buildVennSvgString({ '00': 0, '01': 0, '10': 0, '11': 0 }, { compact: false })}
                        </div>
                        <div class="ls-venn-mini">
                            <div class="vm-cap">上段 P = NOT(A)</div>
                            ${buildVennSvgString({ '00': 1, '01': 1, '10': 0, '11': 0 }, { fillClass: 'filled-p1', compact: true })}
                        </div>
                        <div class="ls-venn-mini">
                            <div class="vm-cap">下段 Q = A OR B</div>
                            ${buildVennSvgString({ '00': 0, '01': 1, '10': 1, '11': 1 }, { fillClass: 'filled-p2', compact: true })}
                        </div>
                    </div>
                </div>

                <p class="ls-passage-text">
                    次に<strong>図2のベン図</strong>で検算する。4領域のうち行① <code>(A=0, B=0)</code> に対応するのは <span class="ls-blank-chip" id="ls-chip-2">ウ</span> である。図1の最終ゲートは <code>AND</code> なので、図2の上段と下段の <span class="ls-blank-chip" id="ls-chip-3">エ</span> を取り出すと <span class="ls-blank-chip" id="ls-chip-4">オ</span> だけが残り、表2と完全一致する。
                </p>

                <div class="ls-figure-box">
                    <div class="ls-figure-title">🔌 図3：比較用の複合論理回路（a）・（b）</div>
                    <div class="ls-dual-fig">
                        <div class="ls-sub-fig">
                            <div class="sf-cap">図3(a)：OR合流型の複合回路</div>
                            <div class="ls-circuit-wrap">${buildCompoundCircuitSvg('c1', null, false)}</div>
                        </div>
                        <div class="ls-sub-fig">
                            <div class="sf-cap">図3(b)：出力反転型の複合回路</div>
                            <div class="ls-circuit-wrap">${buildCompoundCircuitSvg('c3', null, false)}</div>
                        </div>
                    </div>
                </div>

                <p class="ls-passage-text">
                    同様に<strong>図3(a)</strong>の回路を真理値表またはベン図で求めると出力 ①②③④ は <span class="ls-blank-chip" id="ls-chip-5">カ</span> となる。また、<strong>図3(b)</strong>の回路は ①外側のみ出力 <code>1</code> となり、これは <span class="ls-blank-chip" id="ls-chip-6">キ</span> と完全に同じ真理値表をもつ。
                </p>
            `,
            blanks: [
                {
                    label: 'ア', title: '空欄［ア］：表2の行① (A=0, B=0) における途中出力 P = NOT(A)',
                    opts: ['1', '0', '2', '不定'], ans: 0,
                    hint: '表1の NOT（否定）を見よう！A=0 を反転すると出力はいくつ？',
                    exp: '<code>A = 0</code> を NOT で反転すると <strong>1</strong> になります。'
                },
                {
                    label: 'イ', title: '空欄［イ］：図1・表2における最終出力 X の ①②③④',
                    opts: ['①0 ②1 ③0 ④0', '①1 ②1 ③0 ④0', '①0 ②0 ③1 ④0', '①1 ②0 ③1 ④0'], ans: 0,
                    hint: '表2の P 列と Q 列を横に見て、両方 1 になっている行を探そう！',
                    exp: '②<code>(0,1)</code> だけ <code>P=1, Q=1</code> で AND出力が1になるため <strong>①0 ②1 ③0 ④0</strong> です。'
                },
                {
                    label: 'ウ', title: '空欄［ウ］：図2のベン図で (A=0, B=0) に対応する領域①',
                    opts: ['円Aと円Bの外側', '円Aと円Bの重なり', '円Aだけの三日月', '円Bだけの三日月'], ans: 0,
                    hint: '図2左の「4領域の番号対応」で ①(0,0) が描かれている場所を見よう！',
                    exp: '<code>A=0, B=0</code> はどちらの円にも属さない <strong>円Aと円Bの外側</strong>（①）に対応します。'
                },
                {
                    label: 'エ', title: '空欄［エ］：図2で最終ゲート AND が表すベン図の合成ルール',
                    opts: ['両方塗られた共通部分', 'どちらか塗られた和集合', '塗りを逆にした補集合', '重なりを除いた対称差'], ans: 0,
                    hint: 'AND は「P かつ Q」！図2の中央と右のベン図で両方に塗られた部分だけ残す操作は？',
                    exp: 'AND（論理積）はベン図で <strong>両方塗られた共通部分（重なり）</strong> を取り出します。'
                },
                {
                    label: 'オ', title: '空欄［オ］：図2の上段と下段を AND したときに残る領域',
                    opts: ['② Bのみ (A=0, B=1)', '① 外側 (A=0, B=0)', '③ Aのみ (A=1, B=0)', '④ 重なり (A=1, B=1)'], ans: 0,
                    hint: '図2の黄色（①②）とピンク（②③④）の両方で塗られているのは何番？',
                    exp: '黄色とピンクの共通部分は <strong>② Bのみ (A=0, B=1)</strong> だけです。'
                },
                {
                    label: 'カ', title: '空欄［カ］：図3(a)の複合回路の出力 ①②③④',
                    opts: ['①1 ②1 ③1 ④0', '①1 ②0 ③1 ④0', '①0 ②1 ③1 ④0', '①0 ②0 ③1 ④1'], ans: 0,
                    hint: '図3(a)は上段 NOT(A)＝①② と下段 A AND NOT(B)＝③ を OR で合体！④重なり以外全部1になるよ！',
                    exp: '①②③が1、④だけが0になるので <strong>①1 ②1 ③1 ④0</strong> です。'
                },
                {
                    label: 'キ', title: '空欄［キ］：図3(b) NOT(A OR B) と同じ真理値表をもつ式',
                    opts: ['NOT(A) AND NOT(B)', 'NOT(A) OR NOT(B)', 'A AND NOT(B)', 'A OR NOT(B)'], ans: 0,
                    hint: '図3(b)は「AまたはB」の否定＝①外側のみ！「Aでない かつ Bでない」を式にすると？',
                    exp: 'ド・モルガンの法則により図3(b)は <strong>NOT(A) AND NOT(B)</strong> と完全等価です。'
                }
            ]
        },
        {
            shortName: '類題2（応用）：共通テスト本試験型・店舗ランプ＆回路図選択',
            badge: 'ブロック図・真理値表・回路候補①〜④（全6空欄）',
            rescueSteps: [
                { head: '① 図1・表1で0と1確認', body: '<code>D</code> は「<b>満席=1・空席あり=0</b>」！空席ありは <code>NOT(D)</code> で反転するのがコツ！' },
                { head: '② 図2の空欄枠と図3ベン図', body: '図2のブロック［ア］［ウ］を条件通りに埋め、図3の円C・円Dベン図で領域を確認しよう！' },
                { head: '③ 図4の回路候補①〜④検証', body: '候補①〜④に <code>(0,0),(0,1),(1,0),(1,1)</code> を流すかベン図で絞ると一発で特定できる！' }
            ],
            passageHtml: `
                <p class="ls-passage-text">
                    ネコビッツ・キッチンでは、センサー入力（<code>A, B, D</code>）で店舗の自動ランプを制御する仕組みを設計した（共通テスト実践モデル）。各入力とランプの条件は <strong>図1・表1</strong> のとおりであり、全体の回路構成を <strong>図2</strong> に示す。
                </p>

                <div class="ls-figure-box">
                    <div class="ls-figure-title">🏪 図1：店舗ランプパネル ＆ 表1：センサー入力の定義</div>
                    <div class="ls-dual-fig">
                        <div class="ls-lamp-panel">
                            <div class="ls-lamp-row"><span>🍳 営業中ランプ C</span><span class="ls-lamp-dot lit-g">A=1 かつ B=1 で点灯</span></div>
                            <div class="ls-lamp-row"><span>💺 案内OKランプ E</span><span class="ls-lamp-dot lit-y">C=1 かつ D=0 で点灯</span></div>
                        </div>
                        <table class="ls-table">
                            <thead><tr><th>入力</th><th>意味</th><th>値=0</th><th>値=1</th></tr></thead>
                            <tbody>
                                <tr><td><b>A</b></td><td>厨房担当</td><td>不在</td><td>出勤</td></tr>
                                <tr><td><b>B</b></td><td>レジ担当</td><td>不在</td><td>出勤</td></tr>
                                <tr><td><b>D</b></td><td>満席センサ</td><td>空席あり</td><td>満席</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <div class="ls-figure-box">
                    <div class="ls-figure-title">🔌 図2：店舗ランプ制御回路ブロック図（空欄［ア］・［ウ］）</div>
                    <div class="ls-circuit-wrap">${buildShopBlockCircuitSvg()}</div>
                </div>

                <p class="ls-passage-text">
                    まず厨房担当とレジ担当が<strong>共に出勤しているとき</strong>に営業中ランプ <code>C</code> を点灯させるため、図2の回路 <span class="ls-blank-chip" id="ls-chip-0">ア</span> を選ぶ。次に、営業中 <code>C</code> と満席センサー <code>D</code> から案内OKランプ <code>E</code> を決める真理値表とベン図を <strong>表2・図3</strong> にまとめた。
                </p>

                <div class="ls-figure-box">
                    <div class="ls-figure-title">📊 表2：案内OKランプ E の真理値表 ＆ 図3：円C・円Dのベン図</div>
                    <div class="ls-dual-fig">
                        <table class="ls-table">
                            <thead><tr><th>行</th><th>営業 C</th><th>満席 D</th><th>案内OK E</th></tr></thead>
                            <tbody>
                                <tr><td>①</td><td>0</td><td>0</td><td>0（消灯）</td></tr>
                                <tr><td>②</td><td>0</td><td>1</td><td>0（消灯）</td></tr>
                                <tr><td>③</td><td>1</td><td>0</td><td class="hl-blank">［イ］</td></tr>
                                <tr><td>④</td><td>1</td><td>1</td><td>0（消灯）</td></tr>
                            </tbody>
                        </table>
                        <div class="ls-venn-mini">
                            <div class="vm-cap">図3：円C・円Dの4領域</div>
                            ${buildVennSvgString({ '00': 0, '01': 0, '10': 0, '11': 0 }, { setA: 'C', setB: 'D', compact: false })}
                        </div>
                    </div>
                </div>

                <p class="ls-passage-text">
                    表2の空欄 <span class="ls-blank-chip" id="ls-chip-1">イ</span> を満たすように図2の回路 <span class="ls-blank-chip" id="ls-chip-2">ウ</span> を組むと、図3のベン図で塗られる領域は <span class="ls-blank-chip" id="ls-chip-3">エ</span> になる。
                </p>

                <div class="ls-figure-box">
                    <div class="ls-figure-title">🚨 表3：片方故障アラーム真理値表 ＆ 図4：回路候補①〜④</div>
                    <table class="ls-table" style="margin-bottom:6px;">
                        <thead><tr><th>条件</th><th>① (A=0,B=0)</th><th>② (A=0,B=1)</th><th>③ (A=1,B=0)</th><th>④ (A=1,B=1)</th></tr></thead>
                        <tbody>
                            <tr><td><b>片方だけ故障で1</b></td><td colspan="4" class="hl-blank">出力 X（①〜④）＝ ［オ］</td></tr>
                        </tbody>
                    </table>
                    <div class="ls-cand-grid">
                        <div class="ls-cand-card"><div class="cc-head">候補①</div><div class="ls-circuit-wrap">${buildCandCircuitSvg('cand1')}</div></div>
                        <div class="ls-cand-card"><div class="cc-head">候補②</div><div class="ls-circuit-wrap">${buildCandCircuitSvg('cand2')}</div></div>
                        <div class="ls-cand-card"><div class="cc-head">候補③</div><div class="ls-circuit-wrap">${buildCandCircuitSvg('cand3')}</div></div>
                        <div class="ls-cand-card"><div class="cc-head">候補④</div><div class="ls-circuit-wrap">${buildCandCircuitSvg('cand4')}</div></div>
                    </div>
                </div>

                <p class="ls-passage-text">
                    最後に2台のフライヤー（故障=<code>1</code>）の<strong>どちらか片方だけ</strong>が故障したときに点灯するアラームを考える。表3の真理値表 ①②③④ は <span class="ls-blank-chip" id="ls-chip-4">オ</span> となり、これを実現する回路図は図4の <span class="ls-blank-chip" id="ls-chip-5">カ</span> である。
                </p>
            `,
            blanks: [
                {
                    label: 'ア', title: '空欄［ア］：図2の回路［ア］（A=1 かつ B=1 で点灯）',
                    opts: ['A AND B', 'A OR B', 'NOT(A) OR B', 'NOT(A AND B)'], ans: 0,
                    hint: '図1の条件「A=1 かつ B=1 で点灯」を実現する基本ゲートは？',
                    exp: '両方とも1のときだけ出力1なので <strong>A AND B</strong> です。'
                },
                {
                    label: 'イ', title: '空欄［イ］：表2の行③（営業中 C=1 かつ 空席あり D=0）の出力 E',
                    opts: ['1（点灯）', '0（消灯）', 'Cと同じ0', 'Dと同じ0'], ans: 0,
                    hint: '図1の「案内OKランプ E：C=1 かつ D=0 で点灯」を確認しよう！',
                    exp: '営業中(C=1)かつ空席あり(D=0)は案内可能なので <strong>1（点灯）</strong> です。'
                },
                {
                    label: 'ウ', title: '空欄［ウ］：図2の回路［ウ］（C=1 かつ D=0 のとき 1）',
                    opts: ['C AND NOT(D)', 'C OR NOT(D)', 'NOT(C) AND D', 'NOT(C AND D)'], ans: 0,
                    hint: '「D=0」を「1」に変えるために D へ NOT を入れ、C と AND でつなごう！',
                    exp: '空席あり(D=0)を <code>NOT(D)</code> で反転し、営業中 C と AND する <strong>C AND NOT(D)</strong> です。'
                },
                {
                    label: 'エ', title: '空欄［エ］：図3のベン図（円C・円D）で E=1 となる領域',
                    opts: ['③ Cのみ（円CからDを除く）', '④ 重なり（円Cと円Dの共通）', '② Dのみ（円DからCを除く）', '① 外側（どちらにも入らない）'], ans: 0,
                    hint: '図3のベン図で (C=1, D=0) と書かれている番号を見よう！',
                    exp: '<code>C=1, D=0</code> は図3の <strong>③ Cのみ</strong> の三日月領域です。'
                },
                {
                    label: 'オ', title: '空欄［オ］：表3「片方だけ故障で1」の真理値表 ①②③④',
                    opts: ['①0 ②1 ③1 ④0', '①0 ②1 ③1 ④1', '①1 ②0 ③0 ④1', '①0 ②0 ③0 ④1'], ans: 0,
                    hint: '(0,0)と(1,1)は片方だけではないので0、(0,1)と(1,0)だけ1になるよ！',
                    exp: '②<code>(0,1)</code>と③<code>(1,0)</code>だけ1になるので <strong>①0 ②1 ③1 ④0</strong> です。'
                },
                {
                    label: 'カ', title: '空欄［カ］：表3（①0 ②1 ③1 ④0）を実現する図4の回路図',
                    opts: ['図4の候補①', '図4の候補②', '図4の候補③', '図4の候補④'], ans: 0,
                    hint: '上段「A AND NOT(B)（③Aのみ）」と下段「NOT(A) AND B（②Bのみ）」を OR で合体している回路を図4から見つけよう！',
                    exp: '<strong>図4の候補①</strong> が <code>(A AND NOT(B)) OR (NOT(A) AND B)</code>（②③の三日月合体）であり、表3と完全一致します！（候補②は同じとき1、候補③は両方0のみ、候補④は両方1でも点灯）'
                }
            ]
        }
    ],
    diagnoseMistake: (q, txt) => {
        if (txt.includes('和集合') || txt.includes('OR')) {
            return { id: 'and_or_mix', name: 'AND(重なり)⇔OR(合体)あべこべ症候群', tip: 'ベン図で AND＝両方で塗られた重なりだけ、OR＝どちらか塗られた合体全部！' };
        }
        if (txt.includes('重なり') || txt.includes('三日月') || txt.includes('外側')) {
            return { id: 'venn_pos', name: 'ベン図4領域⇔(A,B)ズレ症候群', tip: '①外側=(0,0) ／ ②Bのみ=(0,1) ／ ③Aのみ=(1,0) ／ ④重なり=(1,1) を図で確認しよう！' };
        }
        return { id: 'not_slip', name: 'NOT反転うっかり見落とし症候群', tip: 'NOTゲート（三角＋丸○）を通ったら必ず 0↔1 をひっくり返す指差し確認をしよう！' };
    },
    redPenCases: [
        {
            id: 'rp1', tab: '答案1：猫店長', student: '🐱 猫店長（時給1,100円）のベン図答案',
            intro: '複合回路 <code>NOT(A) AND (A OR B)</code> をベン図で解いた答案だニャ。<strong>勘違い箇所をタップして赤ペン添削</strong>せよ！',
            segments: [
                { text: '上段の NOT(A) は、円Aの外側である①外側と②Bのみを塗るニャ。', isWrong: false },
                { text: '下段の A OR B は、円Aと円Bの内部（②③④）を全部塗るニャ。', isWrong: false },
                { text: '最後は AND だから2つの塗りを全部合体させて①②③④すべて1になるニャ！', isWrong: true }
            ],
            tsukkomiPrompt: '🎯 そこが大ミス！正しいツッコミで論破せよ！',
            tsukkomiOpts: ['ANDは重なりだけ残すから②Bのみだよ！', 'ANDは白と塗りを全反転するんだよ！', 'ANDは①外側だけを残すんだよ！'],
            tsukkomiAns: 0,
            diag: { id: 'and_or_mix', name: 'AND(重なり)⇔OR(合体)あべこべ症候群', tip: '合体するのはOR！ANDは両方で塗られた共通部分（重なり）だけを残す！' },
            exp: '全部合体させるのは OR！最終ゲートが <b>AND</b> のときは共通の重なりだけを残すので <strong>②Bのみ（①0 ②1 ③0 ④0）</strong> です。'
        },
        {
            id: 'rp2', tab: '答案2：ボクバナナ', student: '🍌 ボクバナナ（脱力）の領域対応答案',
            intro: 'ベン図の4領域と真理値表 (A, B) の対応についての答案だニャ。<strong>ヤバい勘違い箇所をタップ</strong>！',
            segments: [
                { text: 'ベン図の4つの領域は、真理値表の4行と1対1で対応しているバナナ。', isWrong: false },
                { text: '円Aと円Bの両方に入らない「外側」は (A=1, B=1) の行に対応するバナナ！', isWrong: true },
                { text: '塗られた領域を 1、塗られていない領域を 0 として読み取るバナナ。', isWrong: false }
            ],
            tsukkomiPrompt: '🎯 ナイス発見！正しくツッコもう！',
            tsukkomiOpts: ['外側(①)は (A=0, B=0) の行だよ！', '外側(①)は (A=1, B=0) の行だよ！', '外側(①)は常に無視して捨てるんだよ！'],
            tsukkomiAns: 0,
            diag: { id: 'venn_pos', name: 'ベン図4領域⇔(A,B)ズレ症候群', tip: '①外側＝(0,0)、④中央の重なり＝(1,1)！AとBのどちらにも入らないから(0,0)！' },
            exp: '円Aにも円Bにも入らない外側領域は <strong>(A=0, B=0)</strong>！(1,1)は両方に入る中央の重なり④です。'
        },
        {
            id: 'rp3', tab: '答案3：チルペンギン', student: '🐧 チルペンギン（無気力）のNOR答案',
            intro: '回路 <code>NOT(A OR B)</code> の真理値表を埋めた答案だニャ。<strong>ミス箇所をタップ</strong>！',
            segments: [
                { text: 'まず (A=0, B=0) では 0 OR 0 = 0、NOTで反転して出力1になるペン。', isWrong: false },
                { text: '次に (A=0, B=1) では A=0 だから NOT を通すと出力も 1 になるペン！', isWrong: true },
                { text: 'ベン図で見ると、円Aと円Bの和集合を反転した「①外側のみ」になるペン。', isWrong: false }
            ],
            tsukkomiPrompt: '🎯 致命的ミス発見！正しいツッコミで救おう！',
            tsukkomiOpts: ['0 OR 1 = 1 を反転するから 0 だよ！', '0 OR 1 = 0 を反転するから 1 だよ！', 'B=1 のときはNOTが壊れるんだよ！'],
            tsukkomiAns: 0,
            diag: { id: 'not_slip', name: 'NOT反転うっかり見落とし症候群', tip: 'NOTが「ORの後ろ」にあるときは、先に A OR B を計算してから最後に反転する！' },
            exp: 'まず <code>0 OR 1 = 1</code> を計算し、それを後ろの NOT で反転するので出力は <strong>0</strong> になります。'
        }
    ],
    generateSpeedQ: () => {
        const pick = (opts, ansVal) => {
            const arr = [...opts].sort(() => Math.random() - 0.5);
            return { opts: arr, ans: arr.indexOf(ansVal) };
        };
        const t = Math.floor(Math.random() * 4);
        if (t === 0) {
            const a = Math.round(Math.random()), b = Math.round(Math.random());
            const ops = [
                { name: 'A AND B', fn: (x, y) => x & y },
                { name: 'A OR B', fn: (x, y) => x | y },
                { name: 'NOT(A) AND B', fn: (x, y) => (x ? 0 : 1) & y },
                { name: 'A AND NOT(B)', fn: (x, y) => x & (y ? 0 : 1) }
            ];
            const op = ops[Math.floor(Math.random() * ops.length)];
            return { tag: '真理値計算', text: `A=${a}, B=${b} のとき、${op.name} の出力は？`, ...pick(['0', '1'], String(op.fn(a, b))) };
        }
        if (t === 1) {
            const items = [
                { q: 'ベン図の「① 外側」に対応する入力 (A, B) は？', a: '(0, 0)' },
                { q: 'ベン図の「② Bのみ」に対応する入力 (A, B) は？', a: '(0, 1)' },
                { q: 'ベン図の「③ Aのみ」に対応する入力 (A, B) は？', a: '(1, 0)' },
                { q: 'ベン図の「④ 重なり」に対応する入力 (A, B) は？', a: '(1, 1)' }
            ];
            const it = items[Math.floor(Math.random() * items.length)];
            return { tag: 'ベン図4領域', text: it.q, ...pick(['(0, 0)', '(0, 1)', '(1, 0)', '(1, 1)'], it.a) };
        }
        if (t === 2) {
            const items = [
                { q: 'ベン図で「両方で塗られた重なりだけ残す」ゲートは？', a: 'AND' },
                { q: 'ベン図で「2つの塗りをそのまま合体させる」ゲートは？', a: 'OR' },
                { q: 'ベン図で「塗りと白をすべて反転させる」ゲートは？', a: 'NOT' }
            ];
            const it = items[Math.floor(Math.random() * items.length)];
            return { tag: 'ベン図操作', text: it.q, ...pick(['AND', 'OR', 'NOT'], it.a) };
        }
        const qs = [
            { text: 'NOT(A) AND (A OR B) の真理値表 ①②③④ は？', a: '①0 ②1 ③0 ④0', opts: ['①0 ②1 ③0 ④0', '①1 ②1 ③1 ④0', '①1 ②0 ③0 ④0', '①0 ②1 ③1 ④0'] },
            { text: 'NOT(A) OR (A AND NOT(B)) の真理値表 ①②③④ は？', a: '①1 ②1 ③1 ④0', opts: ['①1 ②1 ③1 ④0', '①0 ②1 ③0 ④0', '①1 ②0 ③0 ④0', '①0 ②1 ③1 ④0'] },
            { text: 'NOT(A OR B) の真理値表 ①②③④ は？', a: '①1 ②0 ③0 ④0', opts: ['①1 ②0 ③0 ④0', '①0 ②1 ③1 ④1', '①1 ②1 ③1 ④0', '①0 ②1 ③0 ④0'] }
        ];
        const q = qs[Math.floor(Math.random() * qs.length)];
        return { tag: '複合回路', text: q.text, ...pick(q.opts, q.a) };
    },
    projectorQuestions: [
        { badge: 'LIVE Q1 // ベン図4領域', q: 'ベン図の「① 外側（どちらの円にも入らない）」は、真理値表のどの行？', choices: ['① A=0, B=0', '② A=0, B=1', '③ A=1, B=0', '④ A=1, B=1'], ans: 0, exp: 'AにもBにも入らない外側は (A=0, B=0) の行！中央の重なりが (1, 1) です！' },
        { badge: 'LIVE Q2 // ベン図のANDとOR', q: 'ベン図で最後のゲートが「AND」のとき、上段と下段の塗りをどう合成する？', choices: ['① どちらか塗られた所を合体', '② 両方で塗られた重なりだけ残す', '③ 塗りを全部白に反転する', '④ 外側だけを自動で塗る'], ans: 1, exp: 'AND＝「かつ」なので、両方で塗られた共通部分（重なり）だけを残します！' },
        { badge: 'LIVE Q3 // 複合回路①', q: 'NOT(A) AND (A OR B) の出力 ①②③④ はどれ？（ベン図で即答！）', choices: ['① 1, 1, 0, 0', '② 0, 1, 0, 0', '③ 0, 0, 1, 0', '④ 1, 1, 1, 0'], ans: 1, exp: 'NOT(A)＝「Aの外側」と A OR B＝「円A・Bの中」の重なり＝「② Bのみ」だけなので 0, 1, 0, 0！' },
        { badge: 'LIVE Q4 // 複合回路②', q: 'NOT(A) OR (A AND NOT(B)) の出力 ①②③④ はどれ？', choices: ['① 1, 0, 1, 0', '② 0, 1, 1, 0', '③ 1, 1, 1, 0', '④ 0, 0, 1, 1'], ans: 2, exp: 'NOT(A)＝①② と A AND NOT(B)＝③ を OR で合体 → ④重なり以外ぜんぶ塗られて 1, 1, 1, 0！' },
        { badge: 'LIVE Q5 // ド・モルガン', q: 'NOT(A OR B) と完全に同じ真理値表（①1 ②0 ③0 ④0）になる式は？', choices: ['① NOT(A) OR NOT(B)', '② NOT(A) AND NOT(B)', '③ A AND NOT(B)', '④ A OR NOT(B)'], ans: 1, exp: '円A・Bの外側＝「Aでない かつ Bでない」＝ NOT(A) AND NOT(B)！' }
    ]
});

window.adderSuite = adderSuite;

/* ============================================================================
   11. イベント配線 ＆ 初期化
   ============================================================================ */
function bindEvents() {
    // HUD
    document.getElementById('btn-to-title')?.addEventListener('click', () => { sound.playClick(); showScreen('title'); });
    document.getElementById('btn-open-mock')?.addEventListener('click', () => adderSuite.openMock());
    document.getElementById('btn-open-hub')?.addEventListener('click', () => adderSuite.openHub());
    document.getElementById('btn-open-memo')?.addEventListener('click', () => adderSuite.toggleScratchpad());
    document.getElementById('btn-open-proj')?.addEventListener('click', () => adderSuite.openProjector());
    document.getElementById('btn-open-tora')?.addEventListener('click', () => openTora(1));
    document.getElementById('btn-toggle-bgm')?.addEventListener('click', () => sound.toggleBgm());
    document.getElementById('btn-toggle-se')?.addEventListener('click', () => sound.toggleSe());

    // タイトル画面
    document.getElementById('btn-start-lab')?.addEventListener('click', () => {
        sound.playSuccess();
        showScreen('lab');
        switchStage(1);
    });
    document.getElementById('btn-title-mock')?.addEventListener('click', () => adderSuite.openMock());
    document.getElementById('btn-title-redpen')?.addEventListener('click', () => adderSuite.openRedPen());
    document.getElementById('btn-title-speed')?.addEventListener('click', () => adderSuite.openSpeed());
    document.getElementById('btn-title-wardrobe')?.addEventListener('click', () => adderSuite.openWardrobe());

    // ステージタブ＆戻るボタン
    document.querySelectorAll('.stage-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
            sound.playClick();
            switchStage(Number(btn.dataset.stage));
        });
    });
    document.querySelectorAll('[data-goto]').forEach((btn) => {
        btn.addEventListener('click', () => {
            sound.playClick();
            switchStage(Number(btn.dataset.goto));
        });
    });

    // Stage 1
    document.querySelectorAll('#s1-gate-tabs .sub-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            sound.playClick();
            appState.s1Gate = btn.dataset.gate;
            appState.s1Visited.add(appState.s1Gate);
            renderStage1();
        });
    });
    document.getElementById('s1-sw-a')?.addEventListener('click', () => {
        sound.playSwitch();
        appState.s1A = appState.s1A ? 0 : 1;
        renderStage1();
    });
    document.getElementById('s1-sw-b')?.addEventListener('click', () => {
        if (appState.s1Gate === 'NOT') return;
        sound.playSwitch();
        appState.s1B = appState.s1B ? 0 : 1;
        renderStage1();
    });
    document.getElementById('btn-s1-next')?.addEventListener('click', () => { sound.playClick(); switchStage(2); });

    // Stage 2
    document.querySelectorAll('#s2-case-tabs .sub-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            sound.playClick();
            appState.s2Case = Number(btn.dataset.case);
            appState.s2Row = 0;
            const fb = document.getElementById('s2-feedback');
            if (fb) { fb.className = 'judge-feedback'; fb.textContent = ''; }
            renderStage2();
        });
    });
    document.querySelectorAll('#s2-row-btns .row-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            sound.playSwitch();
            appState.s2Row = Number(btn.dataset.row);
            renderStage2();
        });
    });
    document.getElementById('btn-s2-mid-toggle')?.addEventListener('click', () => {
        sound.playClick();
        appState.s2ShowMid = !appState.s2ShowMid;
        renderStage2();
    });
    document.getElementById('btn-s2-check')?.addEventListener('click', judgeStage2);
    document.getElementById('btn-s2-reset')?.addEventListener('click', () => {
        sound.playClick();
        appState.s2Inputs[appState.s2Case] = [null, null, null, null];
        const fb = document.getElementById('s2-feedback');
        if (fb) { fb.className = 'judge-feedback'; fb.textContent = ''; }
        renderStage2();
    });
    document.getElementById('btn-s2-next')?.addEventListener('click', () => { sound.playClick(); switchStage(3); });

    // Stage 3
    document.querySelectorAll('#s3-case-tabs .sub-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            sound.playClick();
            appState.s3Case = Number(btn.dataset.case);
            const fb = document.getElementById('s3-feedback');
            if (fb) { fb.className = 'judge-feedback'; fb.textContent = ''; }
            renderStage3();
        });
    });
    document.getElementById('btn-s3-check')?.addEventListener('click', judgeStage3);
    document.getElementById('btn-s3-reset')?.addEventListener('click', () => {
        sound.playClick();
        appState.s3Masks[appState.s3Case] = { '00': 0, '01': 0, '10': 0, '11': 0 };
        const fb = document.getElementById('s3-feedback');
        if (fb) { fb.className = 'judge-feedback'; fb.textContent = ''; }
        renderStage3();
    });
    document.getElementById('btn-s3-next')?.addEventListener('click', () => { sound.playClick(); switchStage(4); });

    // Stage 4
    document.querySelectorAll('#s4-q-tabs .sub-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            sound.playClick();
            appState.s4Q = Number(btn.dataset.q);
            renderStage4();
        });
    });
    document.getElementById('s4-tool-tt')?.addEventListener('click', () => {
        sound.playClick();
        appState.s4Tool = 'tt';
        renderStage4();
    });
    document.getElementById('s4-tool-venn')?.addEventListener('click', () => {
        sound.playClick();
        appState.s4Tool = 'venn';
        renderStage4();
    });
    document.getElementById('btn-s4-clear-memo')?.addEventListener('click', () => {
        sound.playClick();
        appState.s4TtMemo[appState.s4Q] = [null, null, null, null];
        appState.s4VennMemo[appState.s4Q] = { '00': 0, '01': 0, '10': 0, '11': 0 };
        renderStage4();
    });
    document.getElementById('btn-s4-finish')?.addEventListener('click', openClearScreen);

    // クリア画面
    document.getElementById('btn-clear-mock')?.addEventListener('click', () => adderSuite.openMock());
    document.getElementById('btn-clear-redpen')?.addEventListener('click', () => adderSuite.openRedPen());
    document.getElementById('btn-clear-speed')?.addEventListener('click', () => adderSuite.openSpeed());
    document.getElementById('btn-clear-back')?.addEventListener('click', () => { sound.playClick(); showScreen('lab'); switchStage(1); });

    // 虎の巻モーダル
    const modal = document.getElementById('modal-tora');
    document.getElementById('btn-close-tora')?.addEventListener('click', () => { sound.playClick(); modal?.classList.remove('active'); });
    modal?.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('active'); });
    document.querySelectorAll('#tora-tabs .tora-tab').forEach((b) => {
        b.addEventListener('click', () => { sound.playClick(); switchToraTab(Number(b.dataset.tab)); });
    });
}

window.addEventListener('DOMContentLoaded', () => {
    sound.syncButtons();
    bindEvents();
    updateHud();
    if (window.adderSuite) adderSuite.syncVisuals();
});
