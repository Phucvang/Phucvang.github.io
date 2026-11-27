import * as React from "react"
import { createPortal } from "react-dom"
import { addPropertyControls, ControlType } from "framer"

// ---- sound: the same Pro-camera kit as the Works page (AF motor follows the focus ring, lock chirp when sharp)
let AC: AudioContext | null = null
const audio = (): AudioContext | null => { if (typeof window === "undefined" || (window as any).__pfMuted) return null; if (!AC) { const C = (window as any).AudioContext || (window as any).webkitAudioContext; if (!C) return null; AC = new C() } return AC }
type ProBus = { a: AudioContext; in: GainNode }
let proBus: ProBus | null = null
function proGet(): ProBus | null {
    const a = audio(); if (!a) return null
    if (proBus && proBus.a === a) return proBus
    const inp = a.createGain(), lp = a.createBiquadFilter(), comp = a.createDynamicsCompressor(), dry = a.createGain(), wet = a.createGain(), conv = a.createConvolver(), out = a.createGain()
    lp.type = "lowpass"; lp.frequency.value = 11000; lp.Q.value = 0.5
    comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = 0.003; comp.release.value = 0.12
    const len = Math.floor(a.sampleRate * 0.16), ir = a.createBuffer(2, len, a.sampleRate)
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) }
    conv.buffer = ir; dry.gain.value = 1; wet.gain.value = 0.08; out.gain.value = 0.9
    inp.connect(lp); lp.connect(comp); comp.connect(dry); comp.connect(conv); conv.connect(wet); dry.connect(out); wet.connect(out); out.connect(a.destination)
    proBus = { a, in: inp }; return proBus
}
const rnd = (c: number, s: number) => c * (1 + (Math.random() * 2 - 1) * s)
function pEnv(g: GainNode, t: number, peak: number, atk: number, dec: number) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + atk + dec) }
function pSine(b: ProBus, f: number, t: number, atk: number, dec: number, peak: number, f2?: number) {
    const o = b.a.createOscillator(), g = b.a.createGain(); o.type = "sine"; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + atk + dec)
    pEnv(g, t, peak, atk, dec); o.connect(g); g.connect(b.in); o.start(t); o.stop(t + atk + dec + 0.05)
}
function pNoise(b: ProBus, t: number, dur: number, f: number, q: number, peak: number, type: BiquadFilterType = "bandpass") {
    const a = b.a, n = Math.max(1, Math.floor(a.sampleRate * dur)), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0)
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2)
    const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = peak
    s.connect(fl); fl.connect(g); g.connect(b.in); s.start(t)
}
// AF motor: sawtooth + square through a resonant band-pass whose pitch rides the focus speed; gear-tooth flutter via a 34 Hz tremolo; soft stop "clunk"
let proMotor: null | { o1: OscillatorNode; o2: OscillatorNode; bp: BiquadFilterNode; g: GainNode; trem: OscillatorNode; hiss: AudioBufferSourceNode } = null
function proMotorStart(v: number) {
    const b = proGet(); if (!b || b.a.state !== "running" || proMotor) return
    const a = b.a, t = a.currentTime
    const o1 = a.createOscillator(), o2 = a.createOscillator(), bp = a.createBiquadFilter(), g = a.createGain(), trem = a.createOscillator(), tg = a.createGain(), mix = a.createGain()
    o1.type = "triangle"; o1.frequency.value = 125; o2.type = "square"; o2.frequency.value = 190
    bp.type = "bandpass"; bp.frequency.value = 900; bp.Q.value = 5.5
    trem.frequency.value = 34; tg.gain.value = 0.35; mix.gain.value = 0.65
    trem.connect(tg); tg.connect(mix.gain)
    const hb = a.createBuffer(1, a.sampleRate, a.sampleRate), d = hb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const hiss = a.createBufferSource(); hiss.buffer = hb; hiss.loop = true
    const hf = a.createBiquadFilter(); hf.type = "highpass"; hf.frequency.value = 5200; const hg = a.createGain(); hg.gain.value = 0.05
    o1.connect(mix); o2.connect(mix); mix.connect(bp); bp.connect(g); hiss.connect(hf); hf.connect(hg); hg.connect(g); g.connect(b.in)
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.136 * v, t + 0.05)
    o1.start(t); o2.start(t); trem.start(t); hiss.start(t)
    proMotor = { o1, o2, bp, g, trem, hiss }
}
function proMotorSet(speed: number, v: number) { // speed 0..1
    if (!proMotor) return; const a = proGet()?.a; if (!a) return; const t = a.currentTime, s = Math.max(0, Math.min(1, speed))
    proMotor.o1.frequency.setTargetAtTime(125 + s * 80, t, 0.06); proMotor.o2.frequency.setTargetAtTime(190 + s * 120, t, 0.06)
    proMotor.bp.frequency.setTargetAtTime(1100 + s * 2000, t, 0.06); proMotor.trem.frequency.setTargetAtTime(28 + s * 26, t, 0.08)
    proMotor.g.gain.setTargetAtTime((0.0765 + 0.102 * s) * v, t, 0.06)
}
function proMotorStop(v: number) {
    const m = proMotor, b = proGet(); proMotor = null; if (!m || !b) return
    const t = b.a.currentTime; m.g.gain.cancelScheduledValues(t); m.g.gain.setTargetAtTime(0.0001, t, 0.035)
    ;[m.o1, m.o2, m.trem, m.hiss].forEach(n => { try { n.stop(t + 0.22) } catch (_) {} })
    pNoise(b, t + 0.02, 0.025, 2200, 1.2, 0.28 * v); pSine(b, 180, t + 0.02, 0.002, 0.04, 0.08 * v, 130) // gear lock "tk"
}


function proLock(v: number) {
    const b = proGet(); if (!b || b.a.state !== "running" || v <= 0) return
    const t = b.a.currentTime
    pSine(b, 2093, t, 0.004, 0.07, 0.3 * v); pSine(b, 2637, t + 0.075, 0.004, 0.11, 0.3 * v); pSine(b, 4186, t + 0.075, 0.003, 0.05, 0.05 * v)
    pNoise(b, t, 0.04, 1400, 0.8, 0.2 * v, "lowpass"); pSine(b, 150, t, 0.002, 0.06, 0.2 * v, 100)
}

const LOGO = "\n<path d=\"M13.168 32.2733C13.168 32.4988 13.0497 32.7077 12.8563 32.8237L0.972125 39.9539C0.54429 40.2106 0 39.9024 0 39.4034V22.466C0 22.2405 0.118305 22.0316 0.311652 21.9156L13.168 14.2021H25.6931C26.0476 14.2021 26.335 14.4895 26.335 14.844V19.1053C26.335 19.3308 26.2167 19.5397 26.0233 19.6557L13.4796 27.1822C13.2863 27.2982 13.168 27.5071 13.168 27.7326V32.2733ZM26.335 5.93833C26.335 6.1638 26.2167 6.37274 26.0233 6.48874L13.168 14.2021H0.641889C0.287383 14.2021 0 13.9148 0 13.5603V9.29801C0 9.07253 0.118305 8.86359 0.311652 8.74759L13.0155 1.12565C13.1153 1.0658 13.2294 1.03418 13.3458 1.03418H25.6931C26.0476 1.03418 26.335 1.32156 26.335 1.67607V5.93833Z\" fill=\"currentColor\"/>\n<path d=\"M33.4128 19.4559V0.262917H39.9594C41.3091 0.262917 42.4835 0.517071 43.4825 1.02538C44.4992 1.53369 45.2791 2.24356 45.8225 3.15501C46.3834 4.06646 46.6638 5.13566 46.6638 6.36261C46.6638 7.57203 46.3834 8.64123 45.8225 9.5702C45.2616 10.4817 44.4816 11.1915 43.4825 11.6998C42.4835 12.2081 41.3091 12.4623 39.9594 12.4623H37.3566V19.4559H33.4128ZM37.3566 8.91291H39.9594C40.8008 8.91291 41.4668 8.68505 41.9576 8.22932C42.4659 7.75607 42.7201 7.13383 42.7201 6.36261C42.7201 5.59138 42.4659 4.97791 41.9576 4.52218C41.4668 4.04893 40.8008 3.81231 39.9594 3.81231H37.3566V8.91291Z\" fill=\"currentColor\"/>\n<path d=\"M49.1776 19.4559V0.262917H53.1214V7.62461H57.5384V0.262917H61.4821V19.4559H57.5384V11.3055H53.1214V19.4559H49.1776Z\" fill=\"currentColor\"/>\n<path d=\"M71.0947 19.7188C69.1491 19.7188 67.6066 19.193 66.4673 18.1413C65.3455 17.0897 64.7846 15.6524 64.7846 13.8295V0.262917H68.7284V13.8032C68.7284 14.6095 68.93 15.2317 69.3331 15.6699C69.7538 16.0906 70.341 16.3009 71.0947 16.3009C71.8308 16.3009 72.4092 16.0906 72.8299 15.6699C73.2506 15.2317 73.4609 14.6095 73.4609 13.8032V0.262917H77.4047V13.8295C77.4047 15.6348 76.835 17.0721 75.6957 18.1413C74.5739 19.193 73.0402 19.7188 71.0947 19.7188Z\" fill=\"currentColor\"/>\n<path d=\"M86.9646 19.7188C85.6851 19.7188 84.5633 19.4822 83.5993 19.0089C82.6352 18.5182 81.8815 17.8433 81.3382 16.9845C80.8123 16.1081 80.5494 15.0915 80.5494 13.9346V5.78419C80.5494 4.60982 80.8123 3.59321 81.3382 2.73434C81.8815 1.87548 82.6352 1.20942 83.5993 0.73617C84.5633 0.24539 85.6851 0 86.9646 0C88.2617 0 89.3835 0.24539 90.33 0.73617C91.294 1.20942 92.0389 1.87548 92.5648 2.73434C93.1081 3.59321 93.3798 4.60982 93.3798 5.78419H89.436C89.436 5.01296 89.2169 4.42578 88.7787 4.02264C88.3581 3.6195 87.7534 3.41793 86.9646 3.41793C86.1759 3.41793 85.5624 3.6195 85.1242 4.02264C84.7035 4.42578 84.4932 5.01296 84.4932 5.78419V13.9346C84.4932 14.6883 84.7035 15.2755 85.1242 15.6962C85.5624 16.0993 86.1759 16.3009 86.9646 16.3009C87.7534 16.3009 88.3581 16.0993 88.7787 15.6962C89.2169 15.2755 89.436 14.6883 89.436 13.9346H93.3798C93.3798 15.0915 93.1081 16.1081 92.5648 16.9845C92.0389 17.8433 91.294 18.5182 90.33 19.0089C89.3835 19.4822 88.2617 19.7188 86.9646 19.7188Z\" fill=\"currentColor\"/>\n<path d=\"M37.0936 40.818L32.3348 21.625H36.4101L39.0655 33.7455C39.1532 34.1662 39.2583 34.7008 39.381 35.3493C39.5212 35.9978 39.6264 36.5499 39.6965 37.0057C39.7666 36.5499 39.8543 35.9978 39.9594 35.3493C40.0646 34.7008 40.161 34.1574 40.2487 33.7192L42.8252 21.625H46.7953L42.0891 40.818H37.0936Z\" fill=\"currentColor\"/>\n<path d=\"M48.0996 40.818L52.8059 21.625H57.8013L62.5601 40.818H58.5375L57.6172 36.4798H53.0425L52.1223 40.818H48.0996ZM53.6998 33.3248H56.9337L56.0134 28.6975C55.8908 28.0314 55.7593 27.3741 55.6191 26.7256C55.4964 26.0595 55.4 25.5425 55.3299 25.1744C55.2598 25.5425 55.1633 26.0508 55.0407 26.6993C54.9355 27.3478 54.8128 28.0051 54.6726 28.6712L53.6998 33.3248Z\" fill=\"currentColor\"/>\n<path d=\"M64.7846 40.818V21.625H69.3857L74.3548 36.4798C74.3022 35.8313 74.2409 35.0864 74.1708 34.245C74.1007 33.3862 74.0393 32.5361 73.9867 31.6947C73.9517 30.8359 73.9342 30.1085 73.9342 29.5125V21.625H77.4047V40.818H72.8036L67.8871 25.9631C67.9396 26.524 67.9922 27.1901 68.0448 27.9613C68.0974 28.7325 68.1412 29.5125 68.1763 30.3013C68.2289 31.09 68.2551 31.7911 68.2551 32.4046V40.818H64.7846Z\" fill=\"currentColor\"/>\n<path d=\"M86.9646 41.0809C85.6851 41.0809 84.5633 40.8443 83.5993 40.371C82.6352 39.8802 81.8815 39.2054 81.3382 38.3465C80.8123 37.4702 80.5494 36.4535 80.5494 35.2967V27.1463C80.5494 25.9719 80.8123 24.9553 81.3382 24.0964C81.8815 23.2375 82.6352 22.5715 83.5993 22.0982C84.5633 21.6075 85.6851 21.3621 86.9646 21.3621C88.2617 21.3621 89.3835 21.6075 90.33 22.0982C91.294 22.5715 92.0389 23.2375 92.5648 24.0964C93.1081 24.9553 93.3798 25.9719 93.3798 27.1463H89.436C89.436 26.375 89.2169 25.7878 88.7787 25.3847C88.3581 24.9816 87.7534 24.78 86.9646 24.78C86.1759 24.78 85.5624 24.9816 85.1242 25.3847C84.7035 25.7878 84.4932 26.375 84.4932 27.1463V35.2967C84.4932 36.0504 84.7035 36.6376 85.1242 37.0583C85.5624 37.4614 86.1759 37.663 86.9646 37.663C87.7534 37.663 88.3581 37.4614 88.7787 37.0583C89.2169 36.6376 89.436 36.0504 89.436 35.2967V33.6403H86.5965V30.3013H93.3798V35.2967C93.3798 36.4535 93.1081 37.4702 92.5648 38.3465C92.0389 39.2054 91.294 39.8802 90.33 40.371C89.3835 40.8443 88.2617 41.0809 86.9646 41.0809Z\" fill=\"currentColor\"/>\n"
const ORANGE = "#FE5000", GREY = "#8a8a8a"

/**
 * Page title loader: reusable for every page except Works.
 * Leave "Text" empty to use the page name taken from the URL.
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 * @framerDisableUnlink
 */
export default function TitleLoader(props: any) {
    const { text, bg, ink, size, minMs, outMs, enabled, sound, volume, frame, arm, thick, logoMode, logoWidth } = props
    const isCanvas = typeof window !== "undefined" && (window as any).__framer_RenderTarget === "canvas"
    const [mounted, setMounted] = React.useState(false)
    const [label, setLabel] = React.useState<string>(text || "")
    const [logo, setLogo] = React.useState(false)
    const curtain = React.useRef<HTMLDivElement>(null)
    const word = React.useRef<HTMLDivElement>(null)
    const box = React.useRef<HTMLDivElement>(null)
    const [gone, setGone] = React.useState(false)

    React.useEffect(() => {
        // logo instead of the page word: the first time the visitor enters the site, and whenever the logo was clicked
        try {
            const ss = window.sessionStorage
            const viaLogo = ss.getItem("pf-logo-nav") === "1"; ss.removeItem("pf-logo-nav")
            const first = ss.getItem("pf-seen") !== "1"; ss.setItem("pf-seen", "1")
            setLogo(!!logoMode && (viaLogo || first))
        } catch (e) { setLogo(false) }
        if (text) { setLabel(text); return }
        try { const seg = location.pathname.split("/").filter(Boolean).pop() || "works"; setLabel(decodeURIComponent(seg).replace(/[-_]+/g, " ").toUpperCase()) } catch (e) { setLabel("LOADING") }
    }, [text])

    React.useEffect(() => {
        setMounted(true)
        if (!enabled || isCanvas) return
        const w: any = window
        const root = document.documentElement
        w.__pfLoaderBusy = true; w.__pfTitle = true
        const unlock = () => { const a = audio(); if (a && a.state === "suspended") a.resume().catch(() => {}) }
        const evs = ["pointerdown", "keydown", "touchstart", "wheel"]
        evs.forEach(e => window.addEventListener(e, unlock, { passive: true }))
        unlock()
        let raf = 0, dead = false, t0 = performance.now(), phase = 0, tPhase = 0, doneSent = false, motorOn = false, prevE = 1
        const snd = !!sound && volume > 0
        const mStart = () => { if (!snd) return; if (!motorOn) { proMotorStart(volume * 0.4); motorOn = !!proMotor } }
        const mStop = () => { if (motorOn) { proMotorStop(volume * 0.4); motorOn = false } }
        const imgsOk = () => document.readyState === "complete" && Array.from(document.images).filter((i) => { if (i.loading !== "lazy") return true; const r = i.getBoundingClientRect(); return r.bottom > -200 && r.top < innerHeight + 200 && r.right > -200 && r.left < innerWidth + 200 }).every((i) => i.complete) && w.__pfImgsReady !== false
        const finish = () => {
            if (doneSent) return
            doneSent = true
            w.__pfLoaderBusy = false
            try { window.dispatchEvent(new Event("pf-loader-done")) } catch (e) {}
        }
        const setFrame = (o: number, color: string, op = 1, trans = "") => {
            const f = box.current; if (!f) return
            f.style.setProperty("--o", o.toFixed(1) + "px"); f.style.setProperty("--c", color); f.style.opacity = String(op); f.dataset.t = trans
        }
        const tick = (now: number) => {
            if (dead) return
            const el = word.current, cu = curtain.current
            if (!el || !cu) { raf = requestAnimationFrame(tick); return }
            const mob = window.innerWidth <= 809
            if (phase === 0) {
                const k = Math.sin((now - t0) / 380)
                el.style.filter = "blur(" + (14 + k * 3) + "px)"
                el.style.opacity = "0.85"
                setFrame((mob ? 10 : 14) + k * (mob ? 2 : 3), GREY, 0.45 + 0.4 * (0.5 + 0.5 * k))
                if ((imgsOk() && now - t0 > 300) || now - t0 > 3500) { phase = 1; tPhase = now; prevE = 1; mStart() }
            } else if (phase === 1) {
                const c = Math.min(1, (now - tPhase) / minMs)
                const iE = Math.pow(1 - c, 1.2) * Math.cos(c * 9.5)
                el.style.filter = "blur(" + (14 * Math.abs(iE)).toFixed(2) + "px)"
                el.style.opacity = String(0.85 + 0.15 * c)
                setFrame(2 + (mob ? 14 : 24) * Math.abs(iE), GREY, 0.9)
                const dE = Math.abs(iE - prevE); prevE = iE
                if (motorOn) proMotorSet(Math.min(0.9, 0.06 + dE * 16), volume * 0.4)
                if (c >= 1) { phase = 2; tPhase = now; mStop(); if (snd) proLock(volume); setFrame(0, ORANGE, 1, "lock") }
            } else if (phase === 2) {
                el.style.filter = "blur(0px)"
                el.style.opacity = "1"
                if (now - tPhase > 450) { phase = 3; tPhase = now }
            } else if (phase === 3) {
                const c = Math.min(1, (now - tPhase) / outMs)
                const e = c * c * (3 - 2 * c)
                el.style.filter = "blur(" + (18 * e).toFixed(2) + "px)"
                el.style.opacity = String(1 - e)
                el.style.transform = "scale(" + (1 + 0.04 * e) + ")"
                if (box.current) box.current.style.opacity = String(1 - e)
                cu.style.opacity = String(1 - Math.min(1, c * 1.15))
                if (c >= 0.45) finish()
                if (c >= 1) { setGone(true); return }
            }
            raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
        return () => { dead = true; cancelAnimationFrame(raf); mStop(); evs.forEach(e => window.removeEventListener(e, unlock)); finish(); w.__pfTitle = false; try { root.removeAttribute("data-pf-title-ready") } catch (e) {} }
    }, [enabled, sound, volume])

    // the white cover (html:not([data-pf-title-ready]) body::after) must stay until the overlay is really painted, otherwise the page flashes between the cover and the loader
    React.useLayoutEffect(() => {
        if (!mounted || !enabled || isCanvas) return
        document.documentElement.setAttribute("data-pf-title-ready", "1")
    }, [mounted, enabled])
    const css = enabled ? "html:not([data-pf-title-ready]) body::after{content:'';position:fixed;inset:0;background:" + bg + ";z-index:2147483639}" : ""
    const charDiv = (Math.max(6, (label || "LOADING").length) * 0.65).toFixed(2)
    const fluidSize = "min(" + size + "px, 9.6vw, calc((100vw - 108px) / " + charDiv + "))"
    const fcss = ".pf-tl-f{--o:14px;--c:" + GREY + ";position:absolute;inset:-18px -26px}.pf-tl-f i{position:absolute;width:" + arm + "px;height:" + arm + "px;border:0 solid var(--c);transition:border-color .2s}.pf-tl-f[data-t=lock] i{transition:transform .5s cubic-bezier(.2,1.5,.4,1),border-color .2s}.pf-tl-f i.tl{left:0;top:0;border-width:" + thick + "px 0 0 " + thick + "px;transform:translate(calc(var(--o)*-1),calc(var(--o)*-1))}.pf-tl-f i.tr{right:0;top:0;border-width:" + thick + "px " + thick + "px 0 0;transform:translate(var(--o),calc(var(--o)*-1))}.pf-tl-f i.bl{left:0;bottom:0;border-width:0 0 " + thick + "px " + thick + "px;transform:translate(calc(var(--o)*-1),var(--o))}.pf-tl-f i.br{right:0;bottom:0;border-width:0 " + thick + "px " + thick + "px 0;transform:translate(var(--o),var(--o))}@media (max-width:809.98px){.pf-tl-f{inset:-12px -16px}.pf-tl-f i{width:" + Math.min(arm, 16) + "px;height:" + Math.min(arm, 16) + "px}}"
    const overlay = (
        <div ref={curtain} style={{ position: "fixed", inset: 0, background: bg, zIndex: 2147483640, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", padding: "0 20px", boxSizing: "border-box", pointerEvents: "none" }}>
            <style>{fcss}</style>
            <div style={{ position: "relative", maxWidth: "100%" }}>
                <div ref={word} style={{ color: ink, fontFamily: "'JetBrains Mono','IBM Plex Mono',ui-monospace,monospace", fontWeight: 700, fontSize: logo ? undefined : fluidSize, lineHeight: 1.05, whiteSpace: "nowrap", letterSpacing: "0.04em", textTransform: "uppercase", filter: "blur(14px)", willChange: "filter,opacity,transform" }}>{logo ? <svg width={logoWidth} height={Math.round(logoWidth * 42 / 94)} viewBox="0 0 94 42" fill="none" style={{ display: "block", width: "min(" + logoWidth + "px, 62vw)", height: "auto", aspectRatio: "94 / 42", overflow: "visible", color: ink }} dangerouslySetInnerHTML={{ __html: LOGO }} /> : label}</div>
                {frame && <div ref={box} className="pf-tl-f" style={{ opacity: 0 }}><i className="tl" /><i className="tr" /><i className="bl" /><i className="br" /></div>}
            </div>
        </div>
    )
    if (isCanvas) return <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#eee", color: "#000", font: "12px monospace" }}>Title loader · {text || "(page name)"}</div>
    return (
        <>
            {css && <style>{css}</style>}
            {/* phones: 100vh is taller than the visible area in mobile Safari/Chrome, so full-screen frames use the dynamic viewport height to keep their bottom (strip, Prev/Next) above the browser toolbar */}
            <style>{"@media (max-width:809.98px){[data-framer-name=\"Hero area\"]{height:100dvh!important}[data-framer-name=\"Project detail\"]{top:0!important;bottom:auto!important;height:100dvh!important}[data-framer-name=\"Project detail\"] [data-framer-name=\"Scroll\"]{height:100dvh!important}}"}</style>
            {mounted && enabled && !gone && createPortal(overlay, document.documentElement)}
        </>
    )
}

TitleLoader.defaultProps = { text: "", bg: "#FFFFFF", ink: "#000000", size: 64, minMs: 2600, outMs: 900, enabled: true, sound: true, volume: 0.25, frame: true, logoMode: true, logoWidth: 300, arm: 22, thick: 2, width: 1, height: 1 }
addPropertyControls(TitleLoader, {
    enabled: { type: ControlType.Boolean, title: "Enabled", defaultValue: true },
    text: { type: ControlType.String, title: "Text", defaultValue: "", placeholder: "Page name" },
    bg: { type: ControlType.Color, title: "Background", defaultValue: "#FFFFFF" },
    ink: { type: ControlType.Color, title: "Ink", defaultValue: "#000000" },
    size: { type: ControlType.Number, title: "Size", defaultValue: 64, min: 12, max: 240 },
    minMs: { type: ControlType.Number, title: "Rack ms", defaultValue: 2600, min: 500, max: 8000 },
    outMs: { type: ControlType.Number, title: "Fade ms", defaultValue: 900, min: 200, max: 3000 },
    frame: { type: ControlType.Boolean, title: "Focus frame", defaultValue: true },
    logoMode: { type: ControlType.Boolean, title: "Logo on entry", defaultValue: true },
    logoWidth: { type: ControlType.Number, title: "Logo width", defaultValue: 300, min: 60, max: 800 },
    arm: { type: ControlType.Number, title: "Frame arm", defaultValue: 22, min: 6, max: 60 },
    thick: { type: ControlType.Number, title: "Frame thick", defaultValue: 2, min: 1, max: 6 },
    sound: { type: ControlType.Boolean, title: "Sound", defaultValue: true },
    volume: { type: ControlType.Number, title: "Volume", defaultValue: 0.25, min: 0, max: 1, step: 0.05 },
})
