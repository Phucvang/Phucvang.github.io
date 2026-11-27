import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

// UiSounds — soft camera-body hover sound for every link / menu item / social / logo / toggle (anything clickable).
// Drop one instance anywhere on the page (it is invisible). Respects the AUDIO toggle (window.__pfMuted). Skips the project cards and the sticker board.
let ctx: AudioContext | null = null
let last = 0
function ac(): AudioContext | null {
    if (typeof window === "undefined" || (window as any).__pfMuted) return null
    if (!ctx) { const C = (window as any).AudioContext || (window as any).webkitAudioContext; if (!C) return null; ctx = new C() }
    return ctx
}
type Opt = { vol: number; style: string; pitch: number; bright: number; length: number; click: number; gap: number }
// style = [click-noise Hz, click Q, body Hz, body end ratio, body level, body wave, body length s]
const ST: Record<string, [number, number, number, number, number, OscillatorType, number]> = {
    soft: [3600, 4, 330, 0.7, 0.18, "sine", 0.05],
    glass: [5200, 4, 2600, 0.96, 0.12, "sine", 0.05],
    wood: [1500, 2, 190, 0.6, 0.3, "sine", 0.07],
    metal: [5600, 9, 1750, 0.99, 0.09, "sine", 0.03],
    pop: [2400, 1.5, 520, 0.45, 0.3, "sine", 0.045],
    digital: [4200, 3, 1800, 1, 0.12, "square", 0.025],
    camera: [2600, 2.2, 150, 0.63, 0.25, "sine", 0.06],
}
let stickCtx: AudioContext | null = null
let stickBank: AudioBuffer[] = []
function stickTakes(a: AudioContext): AudioBuffer[] {
    if (stickCtx === a && stickBank.length) return stickBank
    stickCtx = a; stickBank = []
    const cs = 250, ce = 167, cd = 0.017, air = 0.018, len = 0.095, sr = a.sampleRate
    const lo = 1 - Math.exp((-2 * Math.PI * 1100) / sr), hi = 1 - Math.exp((-2 * Math.PI * 5500) / sr)
    for (let k = 0; k < 3; k++) {
        const n = Math.ceil(sr * len), buf = a.createBuffer(1, n, sr), d = buf.getChannelData(0)
        let low = 0, high = 0, ph = 0, peak = 0
        const vr = 0.975 + Math.random() * 0.05
        for (let i = 0; i < n; i++) {
            const t = i / sr, uu = t / len, w = Math.random() * 2 - 1
            low += lo * (w - low); high += hi * (w - high)
            const fade = Math.pow(Math.max(0, 1 - uu), 1.5)
            const f = (ce + (cs - ce) * Math.exp(-t / 0.014)) * vr
            ph += (2 * Math.PI * f) / sr
            const att = 1 - Math.exp(-t / 0.0009)
            const body = Math.sin(ph) + 0.055 * Math.sin(ph * 2.07) * Math.exp(-t / 0.007)
            d[i] = body * att * Math.exp(-t / cd) * fade + (high - low) * air * att * Math.exp(-t / 0.019) * fade
            peak = Math.max(peak, Math.abs(d[i]))
        }
        const sc = peak > 0 ? 0.8 / peak : 1
        for (let i = 0; i < n; i++) d[i] *= sc
        d[0] = 0; d[n - 1] = 0
        stickBank.push(buf)
    }
    return stickBank
}
function blip(o: Opt) {
    const a = ac(); if (!a || a.state !== "running" || o.vol <= 0) return
    const now = performance.now(); if (now - last < o.gap) return; last = now
    const t = a.currentTime, out = a.createGain(); out.gain.value = o.vol; out.connect(a.destination)
    if (o.style === "prolock" || o.style === "proconfirm") {
        // Pro camera "focus locked": two-note chirp (C7 -> E7) + soft body thunk. "proconfirm" = single short chirp.
        const P = o.pitch, B = o.bright, L2 = o.length
        const note = (f: number, at: number, dur: number, lvl: number) => {
            const os = a.createOscillator(), gg = a.createGain(), lpf = a.createBiquadFilter(); os.type = "sine"; os.frequency.value = f * P
            lpf.type = "lowpass"; lpf.frequency.value = 9000 * B
            gg.gain.setValueAtTime(0.0001, t + at); gg.gain.linearRampToValueAtTime(lvl, t + at + 0.004); gg.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.004 + dur * L2)
            os.connect(lpf); lpf.connect(gg); gg.connect(out); os.start(t + at); os.stop(t + at + dur * L2 + 0.05)
        }
        if (o.style === "prolock") { note(2093, 0, 0.07, 0.3); note(2637, 0.075, 0.11, 0.3); note(4186, 0.075, 0.05, 0.05) } else note(2637, 0, 0.09, 0.3)
        if (o.click > 0) {
            const n = Math.floor(a.sampleRate * 0.04), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0)
            for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2)
            const s2 = a.createBufferSource(), f2 = a.createBiquadFilter(), g2 = a.createGain(); s2.buffer = buf; f2.type = "lowpass"; f2.frequency.value = 1400 * B; g2.gain.value = 0.2 * o.click
            s2.connect(f2); f2.connect(g2); g2.connect(out); s2.start(t)
            const th = a.createOscillator(), tg = a.createGain(); th.frequency.setValueAtTime(150 * P, t); th.frequency.exponentialRampToValueAtTime(100 * P, t + 0.06)
            tg.gain.setValueAtTime(0.0001, t); tg.gain.linearRampToValueAtTime(0.2 * o.click, t + 0.002); tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.06)
            th.connect(tg); tg.connect(out); th.start(t); th.stop(t + 0.09)
        }
        return
    }
    if (o.style === "stick") {
        // the sticker "stuck on" contact sound, rebuilt from the PeelableStickers engine (vinyl material): a damped tone sweeping 250 → 167 Hz (14 ms sweep, 17 ms decay, faint 2.07× partial)
        // plus a 1.1–5.5 kHz noise tick (19 ms decay), 95 ms, normalised to 0.8; 3 takes, playback rate 0.98–1.02, gain 0.52, through a 65 Hz high-pass and the output gain 0.58.
        const bufs = stickTakes(a), buf = bufs[Math.floor(Math.random() * bufs.length)]
        const src = a.createBufferSource(), g = a.createGain(), hp = a.createBiquadFilter()
        src.buffer = buf; src.playbackRate.value = (0.98 + Math.random() * 0.04) * o.pitch
        g.gain.value = 0.52 * (0.96 + Math.random() * 0.04) * 0.58 * 1.6 * Math.max(0.3, o.click)
        hp.type = "highpass"; hp.frequency.value = 65; hp.Q.value = 0.5
        src.connect(g); g.connect(hp); hp.connect(out); src.start()
        return
    }
    const [nf, nq, bf, br, bl, bw, bd] = ST[o.style] || ST.soft
    const j = (1 + (Math.random() * 2 - 1) * 0.05) * o.pitch, L = o.length
    if (o.click > 0) {
        const n = Math.floor(a.sampleRate * 0.012 * L), buf = a.createBuffer(1, Math.max(8, n), a.sampleRate), d = buf.getChannelData(0)
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2)
        const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain()
        s.buffer = buf; f.type = "bandpass"; f.frequency.value = nf * j * o.bright; f.Q.value = nq; g.gain.value = 0.5 * o.click
        s.connect(f); f.connect(g); g.connect(out); s.start(t)
    }
    const osc = a.createOscillator(), og = a.createGain(), lp = a.createBiquadFilter(); osc.type = bw
    const fr = bf * j, dur = bd * L
    osc.frequency.setValueAtTime(fr, t); osc.frequency.exponentialRampToValueAtTime(Math.max(40, fr * br), t + dur)
    lp.type = "lowpass"; lp.frequency.value = 2500 * o.bright + (bw === "sine" ? 6000 : 0)
    og.gain.setValueAtTime(0.0001, t); og.gain.linearRampToValueAtTime(bl, t + 0.002); og.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(lp); lp.connect(og); og.connect(out); osc.start(t); osc.stop(t + dur + 0.03)
}
const clickable = (el: Element | null): Element | null => {
    for (let i = 0; el && i < 8; i++, el = el.parentElement) {
        if (el.closest(".fc-stage,.fc-card,[data-framer-name=\"Strip\"],[data-framer-name=\"Hero\"]")) return null
        const tag = el.tagName
        if (tag === "A" || tag === "BUTTON" || el.getAttribute("role") === "link" || el.getAttribute("role") === "switch") return el
        if (el instanceof HTMLElement && getComputedStyle(el).cursor === "pointer") return el
    }
    return null
}

export default function UiSounds(p: { enabled: boolean; volume: number; style: string; pitch: number; bright: number; length: number; click: number; gap: number; touch: boolean }) {
    React.useEffect(() => {
        if (!p.enabled) return
        const unlock = () => { const a = ac(); if (a && a.state !== "running") a.resume() }
        let cur: Element | null = null
        const over = (e: PointerEvent) => {
            if (e.pointerType === "touch" && !p.touch) return
            const el = clickable(e.target as Element)
            if (el === cur) return
            cur = el
            if (el) blip({ vol: p.volume, style: p.style, pitch: p.pitch, bright: p.bright, length: p.length, click: p.click, gap: p.gap })
        }
        const out = (e: PointerEvent) => { if (!e.relatedTarget) cur = null }
        ;(window as any).__pfBlip = () => blip({ vol: p.volume, style: p.style, pitch: p.pitch, bright: p.bright, length: p.length, click: p.click, gap: p.gap })
        window.addEventListener("pointerover", over, true); window.addEventListener("pointerout", out, true)
        window.addEventListener("pointerdown", unlock, true); window.addEventListener("keydown", unlock, true)
        return () => { (window as any).__pfBlip = null; window.removeEventListener("pointerover", over, true); window.removeEventListener("pointerout", out, true); window.removeEventListener("pointerdown", unlock, true); window.removeEventListener("keydown", unlock, true) }
    }, [p.enabled, p.volume, p.style, p.pitch, p.bright, p.length, p.click, p.gap, p.touch])
    // On the canvas show a small selectable chip (so the layer is easy to click and its panel opens). In Preview / live it is invisible.
    if (RenderTarget.current() === RenderTarget.canvas) return <div style={{ width: "100%", height: "100%", minWidth: 150, minHeight: 28, display: "flex", alignItems: "center", gap: 8, padding: "0 10px", boxSizing: "border-box", borderRadius: 6, background: "#FE5000", color: "#fff", font: "500 11px/1 'JetBrains Mono', monospace", whiteSpace: "nowrap" }}>♪ UI SOUNDS · {p.enabled ? p.style : "off"}</div>
    return <div style={{ width: 1, height: 1, pointerEvents: "none", opacity: 0 }} aria-hidden />
}
UiSounds.defaultProps = { enabled: true, volume: 0.5, style: "soft", pitch: 1, bright: 1, length: 1, click: 1, gap: 70, touch: false }
addPropertyControls(UiSounds, {
    enabled: { type: ControlType.Boolean, title: "Hover sound" },
    style: { type: ControlType.Enum, title: "Sound", options: ["stick", "prolock", "proconfirm", "soft", "glass", "wood", "metal", "pop", "digital", "camera"], optionTitles: ["Sticker stuck on (original contact sound)", "★ Pro camera: focus locked (beep-beep)", "Pro camera: single confirm", "Soft tick", "Glass tick", "Wood tap", "Metal tink (Leica)", "Pop", "Digital blip", "Camera detent"] },
    volume: { type: ControlType.Number, title: "Volume", min: 0, max: 1, step: 0.05 },
    pitch: { type: ControlType.Number, title: "Pitch", min: 0.5, max: 2, step: 0.05 },
    bright: { type: ControlType.Number, title: "Brightness", min: 0.4, max: 2, step: 0.05 },
    length: { type: ControlType.Number, title: "Length", min: 0.4, max: 3, step: 0.1 },
    click: { type: ControlType.Number, title: "Click layer", min: 0, max: 2, step: 0.1 },
    gap: { type: ControlType.Number, title: "Min gap (ms)", min: 0, max: 400, step: 10 },
    touch: { type: ControlType.Boolean, title: "On touch" },
})
