import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

// HeroFocus — the orange AF brackets around the big Playground picture, behaving like the focus frame on Home (FocusFrame):
// when the picture changes the brackets "hunt" (open up, grey, blinking, side bars + crosshair), then "lock"
// (snap back with a little bounce, turn orange, a pulse ring, and the Pro-camera confirm chirp).
// Listens to the `pf-hero` event sent by GalleryDriver. Place it over the Hero frame (it ignores the pointer).

// ---- Pro-camera lock sound (same kit as FocusFrame "pro")
let AC: AudioContext | null = null
function audio(): AudioContext | null {
    if (typeof window === "undefined" || (window as any).__pfMuted) return null
    if (!AC) { const C = (window as any).AudioContext || (window as any).webkitAudioContext; if (!C) return null; AC = new C() }
    return AC
}
type Bus = { a: AudioContext; in: GainNode }
let bus: Bus | null = null
function getBus(): Bus | null {
    const a = audio(); if (!a) return null
    if (bus && bus.a === a) return bus
    const inp = a.createGain(), lp = a.createBiquadFilter(), comp = a.createDynamicsCompressor(), dry = a.createGain(), wet = a.createGain(), conv = a.createConvolver(), out = a.createGain()
    lp.type = "lowpass"; lp.frequency.value = 11000; lp.Q.value = 0.5
    comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = 0.003; comp.release.value = 0.12
    const len = Math.floor(a.sampleRate * 0.16), ir = a.createBuffer(2, len, a.sampleRate)
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) }
    conv.buffer = ir; dry.gain.value = 1; wet.gain.value = 0.08; out.gain.value = 0.9
    inp.connect(lp); lp.connect(comp); comp.connect(dry); comp.connect(conv); conv.connect(wet); dry.connect(out); wet.connect(out); out.connect(a.destination)
    bus = { a, in: inp }; return bus
}
function env(g: GainNode, t: number, peak: number, atk: number, dec: number) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + atk + dec) }
function sine(b: Bus, f: number, t: number, atk: number, dec: number, peak: number, f2?: number) {
    const o = b.a.createOscillator(), g = b.a.createGain(); o.type = "sine"; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + atk + dec)
    env(g, t, peak, atk, dec); o.connect(g); g.connect(b.in); o.start(t); o.stop(t + atk + dec + 0.05)
}
function nz(b: Bus, t: number, dur: number, f: number, q: number, peak: number, type: BiquadFilterType = "bandpass") {
    const a = b.a, n = Math.max(1, Math.floor(a.sampleRate * dur)), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0)
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2)
    const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = peak
    s.connect(fl); fl.connect(g); g.connect(b.in); s.start(t)
}
function lockSound(v: number) {
    const b = getBus(); if (!b || b.a.state !== "running" || v <= 0) return
    const t = b.a.currentTime
    sine(b, 2093, t, 0.004, 0.07, 0.3 * v); sine(b, 2637, t + 0.075, 0.004, 0.11, 0.3 * v); sine(b, 4186, t + 0.075, 0.003, 0.05, 0.05 * v)
    nz(b, t, 0.04, 1400, 0.8, 0.2 * v, "lowpass"); sine(b, 150, t, 0.002, 0.06, 0.2 * v, 100)
}

export default function HeroFocus(p: { color: string; huntColor: string; arm: number; thick: number; open: number; huntMs: number; lockAt: number; crosshair: boolean; sideBars: boolean; pulse: boolean; sound: boolean; autoSound: boolean; volume: number; panel: string; pad: number; grain: number; glare: number; tilt: number; style?: React.CSSProperties }) {
    const ref = React.useRef<HTMLDivElement>(null)
    const canvas = RenderTarget.current() === RenderTarget.canvas
    React.useEffect(() => {
        if (canvas) return
        const fm = ref.current; if (!fm) return
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        let lockT = 0, wantSound = false
        const lock = (sound: boolean) => {
            fm.classList.remove("hunt", "pulse"); fm.classList.add("lock")
            if (sound && p.sound) lockSound(p.volume)
        }
        const hunt = (ms: number, sound: boolean) => {
            if (reduce) { lock(sound); return }
            fm.classList.remove("lock", "pulse"); fm.classList.add("hunt")
            wantSound = wantSound || sound
            window.clearTimeout(lockT)
            lockT = window.setTimeout(() => { const s = wantSound; wantSound = false; lock(s) }, ms)   // locks once the picture stops changing
        }
        // the frame follows the picture morph exactly: hunting from the moment the morph starts, locking the moment it lands.
        // (if no morph ever reports back, a fallback timer locks it anyway)
        let morphing = false
        const onHero = (e: Event) => { const d = (e as CustomEvent).detail || {}; hunt(Math.max(p.huntMs, 2200), !!d.user || p.autoSound) }
        const onMorph = (e: Event) => {
            const d = (e as CustomEvent).detail || {}
            // lock a little BEFORE the morph's last frame: the bracket snap itself takes ~0.4s, so it lands together with the picture
            if (d.phase === "start") { morphing = true; hunt(Math.max(p.huntMs, (d.dur || 1100) + 1200), false); window.clearTimeout(lockT); lockT = window.setTimeout(() => { const s = wantSound; wantSound = false; lock(s) }, Math.max(120, (d.dur || 1100) * p.lockAt)) }
            else if (d.phase === "end") { morphing = false; if (fm.classList.contains("hunt")) { window.clearTimeout(lockT); const s = wantSound; wantSound = false; lock(s) } }
        }
        // first load: hunt a little longer, then lock silently (the browser has not unlocked audio yet anyway)
        hunt(Math.max(p.huntMs, 1600), false)
        window.addEventListener("pf-hero", onHero); window.addEventListener("pf-morph", onMorph)
        const unlock = () => { const a = audio(); if (a && a.state !== "running") a.resume() }
        const evs = ["pointerdown", "keydown", "touchstart"]; evs.forEach(ev => window.addEventListener(ev, unlock))
        return () => { window.clearTimeout(lockT); window.removeEventListener("pf-hero", onHero); window.removeEventListener("pf-morph", onMorph); evs.forEach(ev => window.removeEventListener(ev, unlock)) }
    }, [canvas, p.huntMs, p.sound, p.autoSound, p.volume, p.pulse])
    // paper frame around the picture, like the project cards: grain + glare, leans toward the pointer on hover
    const panelRef = React.useRef<HTMLDivElement>(null)
    React.useEffect(() => {
        if (canvas) return
        const root = panelRef.current; if (!root) return
        // listen on the window and hit-test against the picture's rectangle, so it works whatever sits on top of it
        let layers: HTMLElement[] = [], imgEl: HTMLElement | null = null
        const find = () => {
            const hero = root.closest('[data-framer-name="Hero"]') as HTMLElement | null
            imgEl = (hero || document).querySelector<HTMLElement>('[data-framer-name="Hero Image"]') || document.querySelector<HTMLElement>('[data-framer-name="Hero Image"]')
            const morph = (hero || document).querySelector<HTMLElement>('[data-framer-name="Morph"]') || document.querySelector<HTMLElement>('[data-framer-name="Morph"]')
            layers = [imgEl, morph, root].filter(Boolean) as HTMLElement[]
        }
        const setT = (v: string, tr: string) => layers.forEach(l => { l.style.transition = tr; l.style.transform = v })
        let raf = 0, on = false, lx = 0, ly = 0
        const leave = () => {
            if (!on) return; on = false; (window as any).__pfHeroHover = false
            cancelAnimationFrame(raf); setT("", "transform .5s cubic-bezier(.2,.8,.2,1)"); root.style.setProperty("--ga", "0"); root.classList.remove("hv")
        }
        const frame = () => {
            raf = 0
            if (!imgEl) return
            const r = imgEl.getBoundingClientRect()
            // un-tilted size of the picture: the tilt changes the rect a little, so use the centre + layout size
            const w = imgEl.offsetWidth || r.width, hh = imgEl.offsetHeight || r.height
            const cx = r.left + r.width / 2, cy = r.top + r.height / 2
            const nx = (lx - cx) / w, ny = (ly - cy) / hh
            if (Math.abs(nx) > 0.5 || Math.abs(ny) > 0.5) { leave(); return }
            if (!on) { on = true; (window as any).__pfHeroHover = true; if (p.tilt > 0) root.classList.add("hv") }
            if (p.tilt > 0) {
                root.style.setProperty("--gx", ((nx + 0.5) * 100).toFixed(1) + "%"); root.style.setProperty("--gy", ((ny + 0.5) * 100).toFixed(1) + "%")
                root.style.setProperty("--gp", ((nx + ny + 1) * 50).toFixed(1) + "%"); root.style.setProperty("--ga", "1")
                setT(`perspective(900px) rotateX(${(-ny * p.tilt).toFixed(2)}deg) rotateY(${(nx * p.tilt).toFixed(2)}deg) scale(1.02)`, "transform .12s ease-out")
            }
        }
        const move = (e: PointerEvent) => {
            if (e.pointerType !== "mouse") return
            lx = e.clientX; ly = e.clientY
            if (!imgEl || !imgEl.isConnected) find()
            if (!raf) raf = requestAnimationFrame(frame)
        }
        const out = (e: PointerEvent) => { if (!e.relatedTarget) leave() }
        window.addEventListener("pointermove", move, { passive: true }); window.addEventListener("pointerout", out); window.addEventListener("blur", leave)
        return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerout", out); window.removeEventListener("blur", leave); cancelAnimationFrame(raf); (window as any).__pfHeroHover = false; setT("", "") }
    }, [canvas, p.tilt])
    const css = `
.hf-panel{--ga:0;box-sizing:border-box;position:absolute;inset:0;pointer-events:none;border:${p.pad}px solid transparent;transition:box-shadow .4s}
.hf-panel.hv{box-shadow:0 24px 60px rgba(0,0,0,.16)}
.hf-panel:after{content:"";position:absolute;inset:-${p.pad}px;pointer-events:none;opacity:${p.grain};mix-blend-mode:multiply;background-size:180px 180px;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .1  0 0 0 0 .1  0 0 0 0 .1  0 0 0 1.4 -.45'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>")}
.hf-panel:before{content:"";position:absolute;inset:-${p.pad}px;pointer-events:none;z-index:2;opacity:${Math.min(1, p.grain * 0.6)};background:linear-gradient(135deg,rgba(255,255,255,.55) 0%,rgba(255,255,255,0) 38%,rgba(0,0,0,.06) 100%);mix-blend-mode:soft-light}
.hf-gl{position:absolute;inset:-${p.pad}px;pointer-events:none;z-index:3;opacity:var(--ga,0);transition:opacity .35s;mix-blend-mode:soft-light;background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),rgba(255,255,255,${Math.min(1, p.glare)}) 0%,rgba(255,255,255,${(p.glare * 0.35).toFixed(2)}) 28%,rgba(255,255,255,0) 62%)}
.hf-gl:after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,rgba(255,255,255,0) calc(var(--gp,50%) - 14%),rgba(255,255,255,${(p.glare * 0.55).toFixed(2)}) var(--gp,50%),rgba(255,255,255,0) calc(var(--gp,50%) + 14%));mix-blend-mode:overlay}`
    return (
        <div style={{ position: "relative", width: "100%", height: "100%", pointerEvents: "none", ...p.style }} aria-hidden="true">
            <style>{css}</style>
            <div ref={ref} style={{ display: "none" }} className={"hf-frame hunt"} />   {/* focus state machine kept for the lock sound; the brackets themselves are gone */}
            <div ref={panelRef} className="hf-panel"><i className="hf-gl" /></div>
        </div>
    )
}
HeroFocus.defaultProps = { color: "#FE5000", huntColor: "#8a8a8a", arm: 42, thick: 2, open: 16, huntMs: 1000, lockAt: 0.62, crosshair: true, sideBars: true, pulse: true, sound: true, autoSound: false, volume: 0.25, panel: "#f0f0f0", pad: 18, grain: 0.35, glare: 0, tilt: 0 }
addPropertyControls(HeroFocus, {
    panel: { type: ControlType.Color, title: "Frame color" },
    pad: { type: ControlType.Number, title: "Frame width (px)", min: 0, max: 60, step: 1 },
    grain: { type: ControlType.Number, title: "Grain", min: 0, max: 1, step: 0.05 },
    glare: { type: ControlType.Number, title: "Glare", min: 0, max: 1, step: 0.05 },
    tilt: { type: ControlType.Number, title: "Hover tilt (deg)", min: 0, max: 20, step: 1 },
    color: { type: ControlType.Color, title: "Lock color" },
    huntColor: { type: ControlType.Color, title: "Hunt color" },
    arm: { type: ControlType.Number, title: "Corner size", min: 8, max: 120, step: 1 },
    thick: { type: ControlType.Number, title: "Line width", min: 1, max: 6, step: 1 },
    open: { type: ControlType.Number, title: "Hunt opening (px)", min: 0, max: 60, step: 1 },
    huntMs: { type: ControlType.Number, title: "Lock after (ms)", min: 150, max: 2000, step: 10 },
    lockAt: { type: ControlType.Number, title: "Lock at (% of morph)", min: 0.3, max: 1, step: 0.02 },
    crosshair: { type: ControlType.Boolean, title: "Crosshair while hunting" },
    sideBars: { type: ControlType.Boolean, title: "Side bars while hunting" },
    pulse: { type: ControlType.Boolean, title: "Pulse on lock" },
    sound: { type: ControlType.Boolean, title: "Lock sound" },
    autoSound: { type: ControlType.Boolean, title: "Sound on auto slide", hidden: (q: any) => !q.sound },
    volume: { type: ControlType.Number, title: "Volume", min: 0, max: 1, step: 0.05, hidden: (q: any) => !q.sound },
})
