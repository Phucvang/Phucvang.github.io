import * as React from "react"
import { addPropertyControls, ControlType } from "framer"

// FocusFrame — the camera-viewfinder layer: orange AF brackets that hunt/lock around the focused card, the lens-ring ruler on the right edge
// (drag / click to move focus) and the sounds. "Real camera" = AF motor whirr + lens click + focus-confirm beep, cut from real recordings:
// Mixkit "Camera auto focus" and "Camera lens autofocus" (Mixkit Free Sound Effects licence) and Freesound 365615 "Camera beep & flash" by Caitlin_100 (CC0).
// (drag / click to move focus) and the sounds. Reads the scroll position of ProjectCards from window.__pfFocus.

// ---- synthesized sound (WebAudio, no files). Browsers only allow audio after a click/key/touch; wheel alone cannot unlock it.
let AC: AudioContext | null = null
function audio(): AudioContext | null {
    if (typeof window === "undefined" || (window as any).__pfMuted !== false) return null
    if (!AC) { const C = (window as any).AudioContext || (window as any).webkitAudioContext; if (!C) return null; AC = new C() }
    return AC
}
type Kit = { hover: (v: number) => void; tick: (v: number) => void; card: (v: number) => void; lock: (v: number) => void }
// ---- "Pro camera" kit: designed in WebAudio (no samples). Layered like a lens: focus-ring detents, speed-following AF motor, confirm chirp + body thunk.
// Everything goes through one bus: gentle high-shelf roll-off -> glue compressor -> tiny room (so it sits "inside" a body, not on top of the page).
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
const PRO = {
    // focus-ring detent: a tiny dry click + a soft body "tock"; pitch/level jitter so it never machine-guns
    tick(v: number) { const b = proGet(); if (!b || b.a.state !== "running") return; const t = b.a.currentTime; pNoise(b, t, 0.014, rnd(3400, 0.12), 3.5, 0.5 * v); pSine(b, rnd(260, 0.06), t, 0.001, 0.03, 0.10 * v, 190) },
    // card passes the slot: a firmer click-clack (two contacts 18 ms apart) + wooden low thunk
    card(v: number) { const b = proGet(); if (!b || b.a.state !== "running") return; const t = b.a.currentTime; pNoise(b, t, 0.02, rnd(2600, 0.1), 2.2, 0.8 * v); pNoise(b, t + 0.018, 0.016, rnd(3800, 0.1), 3, 0.5 * v); pSine(b, rnd(200, 0.05), t, 0.002, 0.05, 0.2 * v, 140) },
    // focus confirmed: two-note chirp (C7 → E7, soft attack, no click) + shutter-box thunk underneath
    lock(v: number) { const b = proGet(); if (!b || b.a.state !== "running") return; const t = b.a.currentTime; pSine(b, 2093, t, 0.004, 0.07, 0.30 * v); pSine(b, 2637, t + 0.075, 0.004, 0.11, 0.30 * v); pSine(b, 4186, t + 0.075, 0.003, 0.05, 0.05 * v); pNoise(b, t, 0.04, 1400, 0.8, 0.2 * v, "lowpass"); pSine(b, 150, t, 0.002, 0.06, 0.2 * v, 100) },
    hover(_v: number) {},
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
function proMotorStop(_v: number) {
    const m = proMotor, b = proGet(); proMotor = null; if (!m || !b) return
    const t = b.a.currentTime; m.g.gain.cancelScheduledValues(t); m.g.gain.setValueAtTime(Math.max(0.0001, m.g.gain.value), t); m.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)   // crisp smooth fade-out right before focus lock
    ;[m.o1, m.o2, m.trem, m.hiss].forEach(n => { try { n.stop(t + 0.14) } catch (_) {} })
}

const KITS: Record<string, Kit> = { pro: { hover: v => PRO.hover(v), tick: v => PRO.tick(v), card: v => PRO.card(v), lock: v => PRO.lock(v) } }

// shared focus state between the three layers (project cards / sticker board / focus frame) — lives on window
const bus = (): any => { const w: any = typeof window !== "undefined" ? window : {}; return (w.__pfFocus = w.__pfFocus || { target: 0, cur: 0, N: 1, intro: 1, subs: new Set() }) }
/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 */
export default function FocusFrame(p: { showFrame: boolean; showRuler: boolean; rulerSlide: number; accent: string; framePad: number; sound: boolean; preset: string; volume: number; cardWidth: number }) {
    const root = React.useRef<HTMLDivElement>(null)
    let ruled = false
    React.useEffect(() => {
        const el = root.current
        if (!el) return
        // this layer sits on top of the cards: let the pointer fall through it (the ruler re-enables pointer events for itself)
        let host: HTMLElement | null = el
        while (host && host.parentElement && !host.hasAttribute("data-framer-name")) host = host.parentElement
        const prevPE = host ? host.style.pointerEvents : ""
        if (host) host.style.pointerEvents = "none"
        const B0 = bus()
        let alive = true, loadLocked = false, wasLock = false, lastSub = Math.round(B0.cur * 5), lastCard = Math.round(B0.cur)
        let dx0 = 0, t0 = 0, moved = false, down = false, pid = -1
        const wh: { on: boolean; i: number; since: number; t: number; v: number; fes?: number } = { on: false, i: 0, since: 0, t: B0.cur, v: 0 }
        const publish = () => { const B: any = bus(); B.hoverFn = null }
        publish()
        const fm = el.querySelector<HTMLElement>(".fc-frame")
        const rb = el.querySelector<HTMLElement>(".fc-nums")
        const ticks: (HTMLElement | null)[] = Array.from({ length: 61 }, (_, j) => el.querySelector<HTMLElement>(".fc-t" + j))
        const labels: (HTMLElement | null)[] = Array.from({ length: 13 }, (_, j) => el.querySelector<HTMLElement>(".fc-l" + j))
        let cachedCW = 0, cachedCH = 0, cachedW = 0, cachedVH = 0
        const measureCard = () => {
            const c = document.querySelector<HTMLElement>(".fc-card")
            if (c && c.offsetWidth > 0) { cachedCW = c.offsetWidth; cachedCH = c.offsetHeight }
            cachedW = el.clientWidth; cachedVH = window.innerHeight
        }
        measureCard()
        window.addEventListener("resize", measureCard, { passive: true })
        const apply = () => {
            const B = bus(), N = Math.max(1, B.N || 1)
            if (!cachedCW) measureCard()
            const vh = cachedVH || window.innerHeight, w = cachedW || el.clientWidth
            const prog = B.cur
            const kit = () => KITS.pro
            const nowM = performance.now(), dtM = Math.max(0.004, Math.min(0.1, (nowM - (wh.since || nowM - 16)) / 1000)); wh.since = nowM
            const dist = Math.abs(B.target - B.cur), instVel = Math.abs(B.cur - wh.t) / dtM; wh.t = B.cur
            wh.v += (instVel - wh.v) * Math.min(1, dtM * 18)
            const activelyInteracting = (down && moved) || !!B.gesturing
            if (p.sound && p.preset === "pro" && (window as any).__pfMuted === false) {
                const moving = B.intro >= 1 && (wh.v > 0.022 || dist > 0.012)
                if (moving && !proMotor) { proMotorStart(p.volume); wh.on = true }
                if (moving && proMotor) { proMotorSet(Math.min(1, wh.v * 0.85 + dist * 0.3), p.volume) }
                if (!moving && proMotor) { proMotorStop(p.volume); wh.on = false }
            } else if (proMotor) { proMotorStop(p.volume); wh.on = false }
            if (p.sound) {
                const sub = Math.floor(B.cur * 5), card = Math.round(B.cur)
                if (card !== lastCard) { lastCard = card; lastSub = sub }
                else if (sub !== lastSub) { lastSub = sub }
            }
            if (B.intro >= 1 && !loadLocked) { loadLocked = true; if (!fm && p.sound) kit().lock(p.volume) }   // confirm chirp once initial load settles
            if (B.intro >= 0.35 && !ruled) { ruled = true; if (rb) rb.classList.add("in") } // ruler slides in once the page has loaded and focus has locked
            if (fm) {
                const snappedTarget = Math.abs(B.target - Math.round(B.target)) < 0.001
                const atDeadStop = B.intro >= 1 && !activelyInteracting && snappedTarget && (dist < 0.0006 || (dist < 0.0015 && wh.v < 0.022))
                const shouldUnlock = B.intro < 0.6 || activelyInteracting || dist > 0.008
                const hunting = wasLock ? shouldUnlock : !atDeadStop
                if (cachedCW > 0) { // frame hugs the focused card using cached dims (zero forced reflow)
                    const m = Math.max(14, cachedCW * p.framePad / 100)
                    const nw = Math.min(cachedCW + 2 * m, w - 8) + "px", nh = Math.min(cachedCH + 2 * m, vh - 8) + "px"
                    if (fm.style.width !== nw) fm.style.width = nw
                    if (fm.style.height !== nh) fm.style.height = nh
                }
                fm.style.setProperty("--o", hunting ? (B.intro < 0.6 ? (4 + 30 * (1 - Math.max(0, Math.min(1, (B.intro - 0.2) / 0.4)))).toFixed(1) : Math.min(30, 8 + dist * 22).toFixed(1)) + "px" : "0px") // brackets stay open while scrolling/dragging, close only at dead stop
                fm.style.opacity = B.intro >= 1 ? "" : String(Math.max(0, Math.min(1, (B.intro - 0.12) / 0.1)).toFixed(3))   // the frame fades in once the cards are nearly in, opens wide, closes in and locks
                if (hunting) { fm.classList.add("hunt"); fm.classList.remove("lock"); wasLock = false }
                else if (!wasLock) {
                    wasLock = true
                    if (proMotor) { proMotorStop(p.volume); wh.on = false }
                    if (p.sound && B.intro >= 1) kit().lock(p.volume)
                    fm.classList.remove("hunt", "pulse"); fm.classList.add("lock")
                    void fm.offsetWidth; fm.classList.add("pulse")
                }
            }
            // lens focus ring: fine ticks, a major tick per card, gaussian falloff from the centre, centre tick lights up when locked
            const fr = prog - Math.round(prog), TK = 61, MID = 30, mob = window.innerWidth < 810 // phones: bigger, darker ruler so it reads at a glance
            for (let j = 0; j < TK; j++) {
                const b = ticks[j]
                if (!b) continue
                const sub = j - MID, pos = sub - fr * 5, d = Math.abs(pos) / 5
                const g = Math.exp(-(d * d) / (2 * 1.45 * 1.45)), major = sub % 5 === 0
                const h = (major ? 6 + 11 * g : 3 + 5 * g) * (d > 5.8 ? 0 : 1) * (mob ? 1.7 : 1)
                const lock = Math.max(0, 1 - Math.abs(pos) / 0.9) * Math.max(0, 1 - Math.abs(fr) * 4)
                const c = mob ? Math.round(150 - 150 * g * (major ? 1 : 0.7)) : Math.round(205 - 205 * g * (major ? 1 : 0.7))
                b.style.height = h.toFixed(1) + "px"
                b.style.opacity = String(Math.max(0, 1 - d / 5.8).toFixed(2))
                b.style.background = lock > 0.35 ? p.accent : `rgb(${c},${c},${c})`
                b.style.transform = `scaleY(${(1 + lock * 0.12).toFixed(3)})`
            }
            const pitch = 8 * 5, bi = Math.round(prog)
            for (let o = -6; o <= 6; o++) {
                const l = labels[o + 6]
                if (!l) continue
                const pos = o - fr, d = Math.abs(pos), g = Math.exp(-(d * d) / (2 * 1.45 * 1.45))
                const idx = ((((bi + o) % N) + N) % N) + 1
                l.textContent = String(idx).padStart(2, "0")
                l.style.transform = `translateX(calc(-50% + ${(pos * pitch).toFixed(1)}px)) rotate(${window.innerWidth < 810 ? 0 : 90}deg)`
                l.style.bottom = (mob ? (6 + 11 * g) * 1.7 + 4 : 7 + 20 * g + 5).toFixed(1) + "px" // phones: numbers sit just above the tallest tick
                l.style.opacity = String(Math.max(0, 1 - d / 5.5).toFixed(2))
                const lk = d < 0.3 && Math.abs(fr) < 0.12
                l.style.color = lk ? p.accent : mob ? "#555" : "#8a8a8a"
                l.style.fontSize = (mob ? 11 + 5 * g : 8 + 3 * g).toFixed(1) + "px"
            }
        }
        const subFn = () => { if (alive) apply() }
        B0.subs.add(subFn)
        apply()
        const unlock = () => { const a = audio(); if (a && a.state !== "running") a.resume() }
        const evs = ["pointerdown", "keydown", "touchend", "click"]
        const onMute = () => { if ((window as any).__pfMuted !== false && proMotor) { proMotorStop(0); wh.on = false } }
        window.addEventListener("pf-mute", onMute)
        evs.forEach(e => window.addEventListener(e, unlock))
        // drag the ruler / click a number to move focus
        const bar = root.current?.querySelector<HTMLElement>(".fc-nums")
        const horiz = () => window.innerWidth < 810 // phones: the ruler lies flat along the bottom, so it is dragged sideways
        const pd = (e: PointerEvent) => { down = true; moved = false; dx0 = horiz() ? e.clientX : e.clientY; t0 = B0.target; pid = e.pointerId; try { bar!.setPointerCapture(pid) } catch (_) {} }
        const pm = (e: PointerEvent) => { if (!down) return; const dx = horiz() ? e.clientX - dx0 : -(e.clientY - dx0); if (Math.abs(dx) > 3) moved = true; if (moved) { B0.target = t0 - dx / 40; B0.wake?.(); apply() } }
        const pu = (e: PointerEvent) => {
            if (!down) return
            down = false
            const wasMoved = moved; moved = false
            if (wasMoved) { B0.target = Math.round(B0.target); B0.wake?.(); apply(); return }
            const l = (e.target as HTMLElement).closest?.("em") as HTMLElement | null
            if (l) { const o = parseInt(l.className.replace("fc-l", ""), 10) - 6; B0.target = Math.round(B0.target) + o; B0.wake?.(); apply(); return }
            const r = bar!.getBoundingClientRect() // click on a tick: jump by its distance from the centre
            B0.target = Math.round(B0.target + (horiz() ? e.clientX - (r.left + r.width / 2) : -(e.clientY - (r.top + r.height / 2))) / 40); B0.wake?.(); apply()
        }
        bar?.addEventListener("pointerdown", pd); bar?.addEventListener("pointermove", pm); bar?.addEventListener("pointerup", pu); bar?.addEventListener("pointercancel", pu)
        return () => { bar?.removeEventListener("pointerdown", pd); bar?.removeEventListener("pointermove", pm); bar?.removeEventListener("pointerup", pu); bar?.removeEventListener("pointercancel", pu); alive = false; (bus() as any).hoverFn = null; proMotorStop(0); wh.on = false; B0.subs.delete(subFn); window.removeEventListener("resize", measureCard); window.removeEventListener("pf-mute", onMute); evs.forEach(e => window.removeEventListener(e, unlock)); if (host) host.style.pointerEvents = prevPE }
    }, [p.accent, p.framePad, p.sound, p.preset, p.volume, p.showFrame, p.showRuler])

    return (
        <div ref={root} style={{ width: "100%", height: "100%", minHeight: "100vh", position: "relative", boxSizing: "border-box", overflow: "hidden", pointerEvents: "none" }}>
            <style>{`
.fc-frame{position:absolute;left:50%;top:50%;width:min(${p.cardWidth + 80}px,86%);height:min(627px,86vh);transform:translate(-50%,-50%);pointer-events:none;z-index:200;--o:0px;--c:${p.accent}}
.fc-frame i{position:absolute;width:32px;height:39px;border:2px solid var(--c);transition:transform .38s cubic-bezier(.2,1.5,.4,1),opacity .2s,border-color .2s}
.fc-frame i:nth-child(1){left:0;top:0;border-right:0;border-bottom:0;transform:translate(calc(var(--o)*-1),calc(var(--o)*-1))}
.fc-frame i:nth-child(2){right:0;top:0;border-left:0;border-bottom:0;transform:translate(var(--o),calc(var(--o)*-1))}
.fc-frame i:nth-child(3){left:0;bottom:0;border-right:0;border-top:0;transform:translate(calc(var(--o)*-1),var(--o))}
.fc-frame i:nth-child(4){right:0;bottom:0;border-left:0;border-top:0;transform:translate(var(--o),var(--o))}
.fc-frame.hunt{--o:16px;--c:#8a8a8a}.fc-frame.hunt i{opacity:.75;animation:fcb .5s ease-in-out infinite alternate}
@keyframes fcb{from{opacity:.35}to{opacity:.9}}
.fc-frame em{position:absolute;top:50%;width:2px;height:26px;margin-top:-13px;background:var(--c);transition:transform .38s cubic-bezier(.2,1.5,.4,1),opacity .2s}
.fc-frame em.l{left:0}.fc-frame em.r{right:0}
.fc-frame.hunt em.l{transform:translateX(calc(var(--o)*-1));opacity:.6}.fc-frame.hunt em.r{transform:translateX(var(--o));opacity:.6}
.fc-frame b{position:absolute;left:50%;top:50%;width:22px;height:22px;transform:translate(-50%,-50%);opacity:0;transition:opacity .25s}
.fc-frame b:before,.fc-frame b:after{content:"";position:absolute;background:var(--c)}
.fc-frame b:before{left:10px;top:0;width:2px;height:22px}.fc-frame b:after{top:10px;left:0;height:2px;width:22px}
.fc-frame.hunt b{opacity:.55}
.fc-frame u{position:absolute;inset:0;border:2px solid var(--c);opacity:0;text-decoration:none}
.fc-frame.pulse u{animation:fcp .55s ease-out}
@keyframes fcp{0%{opacity:.9;transform:scale(1)}100%{opacity:0;transform:scale(1.06)}}
.fc-frame s{position:absolute;left:0;top:-22px;font:500 9px "JetBrains Mono",monospace;letter-spacing:.14em;color:#8a8a8a;text-decoration:none;transition:color .2s}
.fc-frame.lock s{color:var(--c)}
.fc-nums{translate:${p.rulerSlide}px 0;opacity:0;transition:translate .5s cubic-bezier(.2,.8,.2,1),opacity .35s ease;--w:min(560px,80vh);position:absolute;right:0;top:calc(50% - var(--w)/2 - 64px);transform-origin:100% 100%;transform:rotate(-90deg);display:flex;align-items:flex-end;gap:6px;height:64px;width:var(--w);justify-content:center;z-index:201;pointer-events:auto;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}.fc-nums.in{translate:0 0;opacity:1}.fc-nums:active{cursor:grabbing}@media (prefers-reduced-motion:reduce){.fc-nums{translate:0 0;opacity:1;transition:none}}.fc-nums em{position:absolute;left:50%;font:500 9px "JetBrains Mono",monospace;font-style:normal;letter-spacing:.04em;white-space:nowrap;transition:color .15s}.fc-nums span{display:block;width:2px;height:0;background:#bbb;transform-origin:bottom}@media (max-width:809.98px){.fc-nums{--w:92vw;right:auto;left:50%;top:auto;height:84px;bottom:60px;bottom:calc(100vh - 100dvh + 60px);transform:translateX(-50%);transform-origin:50% 100%;translate:0 ${p.rulerSlide}px;overflow:hidden}.fc-nums span{flex:none;width:2px}.fc-frame{top:calc(50vh - 34px);top:calc(50dvh - 34px);height:min(476px,calc(100vh - 228px));height:min(476px,calc(100dvh - 228px))}}
`}</style>
            {p.showFrame ? <div className="fc-frame hunt"><i /><i /><i /><i /><em className="l" /><em className="r" /><b /></div> : null}
            {p.showRuler ? <div className="fc-nums">{Array.from({ length: 61 }, (_, j) => <span key={j} className={"fc-t" + j}></span>)}{Array.from({ length: 13 }, (_, j) => <em key={"l" + j} className={"fc-l" + j}></em>)}</div> : null}
        </div>
    )
}

FocusFrame.defaultProps = { showFrame: true, showRuler: true, rulerSlide: 120, accent: "#FF5A1F", framePad: 8, sound: true, preset: "pro", volume: 0.6, cardWidth: 496 }

addPropertyControls(FocusFrame, {
    showFrame: { type: ControlType.Boolean, title: "AF frame" },
    showRuler: { type: ControlType.Boolean, title: "Ruler" },
    rulerSlide: { type: ControlType.Number, title: "Ruler slide-in distance", min: 0, max: 400, step: 10, hidden: (q: any) => !q.showRuler },
    accent: { type: ControlType.Color, title: "Focus colour" },
    framePad: { type: ControlType.Number, title: "Frame margin %", min: 0, max: 30, step: 1, hidden: (q: any) => !q.showFrame },
    sound: { type: ControlType.Boolean, title: "Sound" },
    preset: { type: ControlType.Enum, title: "Sound style", options: ["pro"], optionTitles: ["★ Pro camera (designed)"], hidden: (q: any) => !q.sound },
    volume: { type: ControlType.Number, title: "Volume", min: 0, max: 1, step: 0.05, hidden: (q: any) => !q.sound },
})
