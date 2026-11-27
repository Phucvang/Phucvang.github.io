import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

// GalleryDriver — behaviour only. The gallery is made of ordinary Framer layers:
//   "Strip"   clipped frame (its padding = the 32px cut) that holds the thumbnails
//   "Thumb 01"…"Thumb NN"  image frames, all at the same spot (the driver lays them out and loops them)
//   "Hero"    big picture frame            "Hero Image"  image fill inside it (the driver swaps its source)
//   "Focus"   the four orange corner brackets that follow the selected thumbnail
// Scroll / wheel / swipe / click move a float `cur`; everything is placed from `cur` exactly like the code version.
const wrap = (i: number, n: number) => ((i % n) + n) % n
const MONO = '"JetBrains Mono", ui-monospace, monospace'

// ---- sound (same Pro-camera family as the rest of the site)
let AC: AudioContext | null = null
const ac = (): AudioContext | null => { if (typeof window === "undefined" || (window as any).__pfMuted) return null; if (!AC) { const C = (window as any).AudioContext || (window as any).webkitAudioContext; if (!C) return null; AC = new C() } return AC }
const nz = (a: AudioContext, o: AudioNode, t: number, d: number, f: number, q: number, v: number, type: BiquadFilterType = "bandpass") => { const n = Math.max(8, Math.floor(a.sampleRate * d)), b = a.createBuffer(1, n, a.sampleRate), c = b.getChannelData(0); for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2); const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = v; s.connect(fl); fl.connect(g); g.connect(o); s.start(t) }
const sn = (a: AudioContext, o: AudioNode, f: number, t: number, atk: number, dec: number, v: number, f2?: number) => { const os = a.createOscillator(), g = a.createGain(); os.type = "sine"; os.frequency.setValueAtTime(f, t); if (f2) os.frequency.exponentialRampToValueAtTime(f2, t + atk + dec); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + atk + dec); os.connect(g); g.connect(o); os.start(t); os.stop(t + atk + dec + 0.05) }
const play = (kind: "user" | "auto", vol: number) => {
    // same sounds as the Works page (focus-ring tick / card click-clack + thunk), through the same Pro bus (soft roll-off, compressor, tiny room)
    const b = proGet(); if (!b || b.a.state !== "running" || vol <= 0) return
    const t = b.a.currentTime, v = vol
    if (kind === "user") return   // clicking a thumbnail is silent
    if (kind === "auto") { pNoise(b, t, 0.014, rnd(3400, 0.12), 3.5, 0.5 * v); pSine(b, rnd(260, 0.06), t, 0.001, 0.03, 0.10 * v, 190); return }
    pNoise(b, t, 0.02, rnd(2600, 0.1), 2.2, 0.8 * v); pNoise(b, t + 0.018, 0.016, rnd(3800, 0.1), 3, 0.5 * v); pSine(b, rnd(200, 0.05), t, 0.002, 0.05, 0.2 * v, 140)
}
let motor: null | { g: GainNode; o1: OscillatorNode; o2: OscillatorNode; bp: BiquadFilterNode } = null
const motorStart = (v: number) => { const a = ac(); if (!a || a.state !== "running" || motor) return; const o1 = a.createOscillator(), o2 = a.createOscillator(), bp = a.createBiquadFilter(), g = a.createGain(); o1.type = "triangle"; o1.frequency.value = 125; o2.type = "square"; o2.frequency.value = 190; bp.type = "bandpass"; bp.frequency.value = 1100; bp.Q.value = 5; g.gain.value = 0.0001; o1.connect(bp); o2.connect(bp); bp.connect(g); g.connect(a.destination); o1.start(); o2.start(); g.gain.linearRampToValueAtTime(0.12 * v, a.currentTime + 0.12); motor = { g, o1, o2, bp } }
const motorStop = (v: number) => { const a = AC, m = motor; motor = null; if (!m || !a) return; const t = a.currentTime; m.g.gain.cancelScheduledValues(t); m.g.gain.setTargetAtTime(0.0001, t, 0.035); try { m.o1.stop(t + 0.22); m.o2.stop(t + 0.22) } catch (_) {} const o = a.createGain(); o.gain.value = v; o.connect(a.destination); nz(a, o, t + 0.02, 0.025, 2200, 1.2, 0.28); sn(a, o, 180, t + 0.02, 0.002, 0.04, 0.08, 130) }

const audio = ac   // Pro camera kit, copied from the Works page (Focus frame / Load screen) so the load sound is identical there and here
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

export default function GalleryDriver(p: { strip: string; thumbPrefix: string; heroImage: string; focus: string; inset: number; anchor: number; auto: boolean; speed: number; wheelSpeed: number; damping: number; stepVh: number; startIndex: number; sound: boolean; volume: number; loadSound: boolean; loadVolume: number; rackMs: number; gap: number; focusPad: number; hoverZoom: number; zoomMs: number; arm: number; thick: number; autoplay: boolean; autoMs: number; meta: { created: string; client: string }[] }) {
    const isCanvas = RenderTarget.current() === RenderTarget.canvas
    const [isMob, setIsMob] = React.useState(() => !isCanvas && typeof window !== "undefined" && window.matchMedia("(max-width: 809.98px)").matches)
    React.useEffect(() => {
        if (isCanvas || typeof window === "undefined") return
        ;(window as any).__pfPlaygroundMeta = p.meta || []
        try { window.dispatchEvent(new CustomEvent("pf-playground-meta", { detail: p.meta || [] })) } catch (_) {}
    }, [isCanvas, p.meta])
    React.useEffect(() => {
        if (isCanvas || typeof window === "undefined") return
        const mq = window.matchMedia("(max-width: 809.98px)")
        const sync = () => setIsMob(mq.matches)
        sync()
        mq.addEventListener?.("change", sync)
        return () => mq.removeEventListener?.("change", sync)
    }, [isCanvas])
    // the Created / Client meta beside the hero follows the picture: old values slide up and fade, the new ones come in from below
    React.useEffect(() => {
        if (isCanvas || isMob) return
        const meta = document.querySelector<HTMLElement>('[data-framer-name="Meta"]'); if (!meta) return
        const vals = Array.from(meta.querySelectorAll<HTMLElement>('[data-framer-name="Value"]'))
        const leaf = (v: HTMLElement) => Array.from(v.querySelectorAll<HTMLElement>("*")).filter(e => !e.children.length && (e.textContent || "").trim()).pop() || Array.from(v.querySelectorAll<HTMLElement>("*")).filter(e => !e.children.length).pop() || null
        const keys: ("created" | "client")[] = ["created", "client"]
        let timers: number[] = []
        const apply = (i: number, instant: boolean) => {
            const m = (p.meta || [])[i]; if (!m) return
            vals.forEach((v, k) => {
                const l = leaf(v), txt = m[keys[k]]; if (!l || txt == null || l.textContent === txt) return
                if (instant) { l.textContent = txt; return }
                const wrap = v
                wrap.style.transition = "opacity .18s ease, transform .18s ease"; wrap.style.opacity = "0"; wrap.style.transform = "translateY(-6px)"
                timers.push(window.setTimeout(() => {
                    l.textContent = txt
                    wrap.style.transition = "none"; wrap.style.transform = "translateY(6px)"; void wrap.offsetWidth
                    wrap.style.transition = "opacity .28s ease, transform .28s cubic-bezier(.22,1,.36,1)"; wrap.style.opacity = "1"; wrap.style.transform = "translateY(0)"
                    timers.push(window.setTimeout(() => { wrap.style.transition = ""; wrap.style.transform = ""; wrap.style.opacity = "" }, 320))
                }, 190 + k * 40))
            })
        }
        apply(0, true)
        const on = (e: any) => { const i = e?.detail?.index; if (typeof i === "number") apply(i, false) }
        window.addEventListener("pf-hero", on)
        return () => { window.removeEventListener("pf-hero", on); timers.forEach(clearTimeout) }
    }, [isCanvas, isMob, p.meta])
    // browsers keep an AudioContext that was created before any click "suspended" — on the published site nothing played. Resume it on the first user gesture.
    React.useEffect(() => {
        if (isCanvas) return
        const unlock = () => { const a = ac(); if (a && a.state !== "running") a.resume().catch(() => {}) }
        const evs = ["pointerdown", "pointerup", "keydown", "touchstart", "touchend", "click"]
        evs.forEach(ev => window.addEventListener(ev, unlock, true))
        return () => evs.forEach(ev => window.removeEventListener(ev, unlock, true))
    }, [isCanvas])
    // pointer over the thumbnail strip also holds the slide and the auto change
    React.useEffect(() => {
        if (isCanvas || isMob) return
        const strip = document.querySelector<HTMLElement>(`[data-framer-name="${p.strip}"]`); if (!strip) return
        const w: any = window
        const on = (e: PointerEvent) => { if (e.pointerType !== "touch") w.__pfStripHover = true }
        const off = () => { w.__pfStripHover = false }
        strip.addEventListener("pointerenter", on); strip.addEventListener("pointermove", on); strip.addEventListener("pointerleave", off)
        window.addEventListener("blur", off)
        return () => { strip.removeEventListener("pointerenter", on); strip.removeEventListener("pointermove", on); strip.removeEventListener("pointerleave", off); window.removeEventListener("blur", off); w.__pfStripHover = false }
    }, [isCanvas, isMob, p.strip])
    // ---- page-load intro, same as the Works page cards: the lens racks from a blurred, zoomed-in, faded view to sharp focus (blur 18px, zoom 1.32, cubic ease-out with a small focus-breathing wobble)
    React.useEffect(() => {
        if (isCanvas) return
        const w: any = window
        if (isMob) { w.__pfImgsReady = true; w.__pfHeroIntro = false; return }
        const q = (n: string) => document.querySelector<HTMLElement>(`[data-framer-name="${n}"]`)
        const els = [p.heroImage, "Morph", "Hero focus"].map(q).filter(Boolean) as HTMLElement[]
        const sEl = q(p.strip), fEl = q(p.focus)
        let motorOn = false
        const motorTick = (speed: number) => { if (!p.loadSound) return; if (!motorOn) { const a = ac(); if (a && a.state === "running") { proMotorStart(p.loadVolume); motorOn = proMotor !== null } } if (motorOn) proMotorSet(speed, p.loadVolume) }
        const motorEnd = () => { if (motorOn) { proMotorStop(p.loadVolume); motorOn = false } }
        const showSel = () => { if (p.loadSound) proLock(p.volume); try { window.dispatchEvent(new Event("pf-snap-focus")) } catch (_) {} if (!fEl) return; fEl.style.transition = "opacity .3s ease"; fEl.style.opacity = ""; fEl.classList.add("hunt"); window.setTimeout(() => { fEl.classList.remove("hunt"); fEl.style.transition = "" }, 420) }
        if (!els.length && !sEl) return
        let raf = 0, dead = false, timer = 0
        const mEl = q("Meta"), hEl = q("Hero")
        let ths: HTMLElement[] = []
        const setS = (fade: number) => { if (sEl) sEl.style.opacity = fade >= 1 ? "" : String(fade) }
        const set = (blur: number, zoom: number, fade: number) => els.forEach(e => { e.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : ""; e.style.scale = Math.abs(zoom - 1) > 0.0005 ? zoom.toFixed(4) : ""; e.style.opacity = fade >= 1 ? "" : String(fade) })
        const setM = (x: number, fade: number) => { if (!mEl) return; mEl.style.translate = Math.abs(x) > 0.05 ? `${x.toFixed(1)}px 0` : ""; mEl.style.opacity = fade >= 1 ? "" : String(fade) }
        const setH = (e: number) => { if (!hEl) return; hEl.style.translate = e >= 1 ? "" : `0 ${((1 - e) * 40).toFixed(1)}px`; hEl.style.opacity = e >= 1 ? "" : String(Math.min(1, e * 2.2).toFixed(3)) }
        const clearTh = () => ths.forEach(t => { t.style.translate = ""; t.style.opacity = "" })
        set(0, 1, 1); setS(0); setM(-28, 0); setH(0); if (fEl) fEl.style.opacity = "0"
        w.__pfHeroIntro = true
        // preload: force every thumbnail + the hero to load and decode before anything is shown, so they all appear together
        w.__pfImgsReady = false
        const tPrep = performance.now()
        let prepT = 0
        const prep = () => {
            if (dead) return
            const ims = Array.from(document.querySelectorAll<HTMLImageElement>(`[data-framer-name^="${p.thumbPrefix}"] img, [data-framer-name="${p.heroImage}"] img`))
            ims.forEach(im => { try { if (im.loading === "lazy") im.loading = "eager"; (im as any).fetchPriority = "high" } catch (_) {} })
            const pend = ims.some(im => !im.complete || !im.naturalWidth)
            if (pend && performance.now() - tPrep < 7000) { prepT = window.setTimeout(prep, 80); return }
            Promise.all(ims.map(im => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()))).then(() => { w.__pfImgsReady = true })
        }
        prep()
        const run = () => {
            if (dead) return
            // load sequence (same rhythm as the cards on the Works page), in order:
            //  1. the big picture: the lens ring turns, focus error swings through the sharp point and settles; only blur breathes. The motor sound follows how fast the ring turns.
            //  2. the Created / Client meta slides in from the left, once the picture is nearly sharp
            //  3. the thumbnails rise one after another, left to right
            //  4. the orange select frame appears with the lock chirp  5. navbar items, then social links (NavSlide)
            // the clock starts once the pictures are in.
            const tBoot = performance.now(), D = 1800, T0 = 150, TS = 70, TD = 800
            let t0 = tBoot, ok = w.__pfImgsReady !== false, prevE = 1, ready = false
            const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 4)
            const tick = () => {
                if (dead) return
                const now = performance.now()
                if (!ok) {
                    const pend = Array.from(document.querySelectorAll<HTMLImageElement>(`[data-framer-name^="${p.thumbPrefix}"] img, [data-framer-name="${p.heroImage}"] img`)).some(im => !im.complete || !im.naturalWidth)
                    if (pend && now - tBoot < 6000) t0 = now + 250; else ok = true
                }
                if (ok && !ready) {
                    ready = true
                    const sr = sEl ? sEl.getBoundingClientRect() : null
                    ths = sEl && sr ? Array.from(sEl.querySelectorAll<HTMLElement>("[data-pf-thumb]")).filter(t => { const r = t.getBoundingClientRect(); return r.right > sr.left && r.left < sr.right }).sort((x, y) => x.getBoundingClientRect().left - y.getBoundingClientRect().left) : []
                    ths.forEach(t => { t.style.transition = "none"; t.style.opacity = "0"; t.style.translate = "0 36px"; t.style.willChange = "translate, opacity" })
                    setS(1)
                    void (sEl && sEl.offsetWidth)
                    ths.forEach((t, i) => { t.style.transition = "translate " + TD + "ms cubic-bezier(.2,.8,.2,1) " + (T0 + i * TS) + "ms, opacity " + Math.round(TD * 0.6) + "ms ease " + (T0 + i * TS) + "ms"; t.style.opacity = ""; t.style.translate = "" })
                    t0 = now
                }
                const ip = Math.min(1, (now - t0) / D), c = Math.max(0, ip)
                const iE = 0
                const allIn = ready && (now - t0) >= T0 + Math.max(0, ths.length - 1) * TS + TD + 60
                if (allIn && ths.length) { ths.forEach(t => { t.style.transition = ""; t.style.willChange = "" }); ths = [] }
                const hp = (now - t0) / 1000; setH(hp >= 1 ? 1 : ease(hp))
                const sm = (now - t0) / 800
                setM(-(1 - ease(sm)) * 28, Math.min(1, Math.max(0, sm) * 2.2))
                const dE = Math.abs(iE - prevE); prevE = iE
                
                if (ip >= 1 && allIn && sm >= 1) { set(0, 1, 1); setS(1); setM(0, 1); setH(1); clearTh(); motorEnd(); showSel(); w.__pfHeroIntro = false; return }
                if (ip >= 1) { set(0, 1, 1); raf = requestAnimationFrame(tick); return }
                set(0, 1, 1)
                raf = requestAnimationFrame(tick)
            }
            raf = requestAnimationFrame(tick)
        }
        const go = () => { const wait = () => { if (dead) return; if (w.__pfLoaderBusy) { window.addEventListener("pf-loader-done", () => { timer = window.setTimeout(run, 0) }, { once: true }) } else run() }; wait() }
        if (document.readyState === "complete") go(); else window.addEventListener("load", go, { once: true })
        const safety = window.setTimeout(() => { if (!dead && w.__pfHeroIntro && !raf) run() }, 5000)
        return () => { dead = true; w.__pfImgsReady = true; window.clearTimeout(prepT); cancelAnimationFrame(raf); window.clearTimeout(timer); window.clearTimeout(safety); w.__pfHeroIntro = false; motorEnd(); set(0, 1, 1); setS(1); setM(0, 1); setH(1); clearTh(); if (fEl) { fEl.style.opacity = ""; fEl.style.transition = "" } }
    }, [isCanvas, isMob])
    React.useEffect(() => {
        if (isCanvas || isMob) return               // on the canvas or mobile vertical feed, skip desktop strip loop
        const q = (n: string, r: ParentNode = document) => r.querySelector<HTMLElement>(`[data-framer-name="${n}"]`)
        const strip = q(p.strip); if (!strip) return
        const heroImg = q(p.heroImage), focus = q(p.focus)
        if (heroImg) { heroImg.style.transformOrigin = "50% 50%"; heroImg.style.willChange = "filter, transform" }
        // selected-thumbnail frame: slim brackets with a soft glow. On every change they open (grey, blinking) while the frame glides over, then snap tight and turn orange with a small bounce.
        const sf = document.createElement("style")
        sf.textContent = `.pf-sel{--o:0px;--c:#FE5000}
.pf-sel>*:not(.pf-c){display:none!important}
.pf-sel .pf-c{position:absolute;width:${p.arm}px;height:${p.arm}px;border:0 solid var(--c);pointer-events:none;transition:transform .5s cubic-bezier(.2,1.5,.4,1),border-color .25s,opacity .25s;will-change:transform}
.pf-sel .pf-c.tl{left:0;top:0;border-width:${p.thick}px 0 0 ${p.thick}px;border-top-left-radius:2px;transform:translate(calc(var(--o)*-1),calc(var(--o)*-1))}
.pf-sel .pf-c.tr{right:0;top:0;border-width:${p.thick}px ${p.thick}px 0 0;border-top-right-radius:2px;transform:translate(var(--o),calc(var(--o)*-1))}
.pf-sel .pf-c.bl{left:0;bottom:0;border-width:0 0 ${p.thick}px ${p.thick}px;border-bottom-left-radius:2px;transform:translate(calc(var(--o)*-1),var(--o))}
.pf-sel .pf-c.br{right:0;bottom:0;border-width:0 ${p.thick}px ${p.thick}px 0;border-bottom-right-radius:2px;transform:translate(var(--o),var(--o))}
.pf-sel.hunt{--o:7px;--c:#9a9a9a}.pf-sel.hunt .pf-c{animation:pfsb .28s ease-in-out infinite alternate}
@keyframes pfsb{from{opacity:.35}to{opacity:.95}}`
        document.head.appendChild(sf)
        let selT = 0
        if (focus) { focus.classList.add("pf-sel"); for (const k of ["tl", "tr", "bl", "br"]) { const c = document.createElement("i"); c.className = "pf-c " + k; focus.appendChild(c) } }
        const huntSel = (snd = false) => { if (!focus) return; focus.classList.add("hunt"); window.clearTimeout(selT); selT = window.setTimeout(() => { focus.classList.remove("hunt"); if (snd && p.sound) proLock(p.volume) }, 360) }   // when the select frame has locked after a click: the confirm chirp
        const thumbs = Array.from(strip.querySelectorAll<HTMLElement>(`[data-framer-name^="${p.thumbPrefix}"]`))
        if (!thumbs.length) return
        const N = thumbs.length
        // if the thumbnails got wrapped in an extra frame/stack, stretch that wrapper over the strip so positions stay relative to the strip
        for (const t of thumbs) { const par = t.parentElement; if (par && par !== strip) { par.style.position = "absolute"; par.style.left = "0px"; par.style.top = "0px"; par.style.right = "0px"; par.style.bottom = "0px"; par.style.width = "auto"; par.style.height = "auto"; par.style.display = "block"; par.style.transform = "none" } }
        // lay the thumbnails out from the design: everything is placed by the driver, so they may all sit on top of each other on the canvas
        const widths = () => thumbs.map(t => Math.round(t.offsetWidth || t.getBoundingClientRect().width / 2 || 100))
        let W = widths()
        let SW = Math.max(1, strip.clientWidth), SH = strip.clientHeight || 100, TH = thumbs.map(t => t.offsetHeight || 100), offX = 0, offY = 0
        const DX: number[] = thumbs.map(() => 0), tc: string[] = thumbs.map(() => ""), oc: string[] = thumbs.map(() => "")
        const measureOffsets = () => { if (focus && focus.parentElement) { const hr = focus.parentElement.getBoundingClientRect(), sr = strip.getBoundingClientRect(); offX = sr.left - hr.left; offY = sr.top - hr.top } }
        const measure = () => {
            W = widths(); SW = Math.max(1, strip.clientWidth); SH = strip.clientHeight || 100; TH = thumbs.map(t => t.offsetHeight || 100)
            if (focus && focus.parentElement) { const hr = focus.parentElement.getBoundingClientRect(), sr = strip.getBoundingClientRect(); offX = sr.left - hr.left; offY = sr.top - hr.top }
        }
        // decode every picture once up front, so swapping the hero never stalls a frame
        const warm = new Set<string>(); thumbs.forEach(t => { const u = srcOfEarly(t); if (u && !warm.has(u)) { warm.add(u); const im = new Image(); im.decoding = "async"; im.src = u; im.decode?.().catch(() => {}) } })
        function srcOfEarly(t: HTMLElement) { const im = t.querySelector("img"); return im && im.src ? im.src : "" }
        const srcOf = (t: HTMLElement) => {
            const im = t.querySelector("img"); if (im && im.src) return im.src
            const bg = getComputedStyle(t).backgroundImage || ""; const m = bg.match(/url\("?([^")]+)"?\)/); if (m) return m[1]
            return ""
        }
        const hs = document.createElement("style")
        hs.textContent = `[data-pf-thumb]{cursor:pointer}[data-pf-thumb] *{pointer-events:none}
[data-pf-thumb] [data-framer-background-image-wrapper],[data-pf-thumb] img{transition:transform ${p.zoomMs}ms cubic-bezier(.2,.8,.2,1)}
[data-pf-thumb]:hover [data-framer-background-image-wrapper]{transform:scale(${p.hoverZoom})}`
        document.head.appendChild(hs)
        thumbs.forEach(t => t.setAttribute("data-pf-thumb", ""))
        for (const t of thumbs) { t.style.willChange = "transform, opacity"; t.style.backfaceVisibility = "hidden"; t.style.visibility = "visible" }
        for (const t of thumbs) { t.style.position = "absolute"; t.style.left = "0px"; t.style.top = "50%"; t.style.marginTop = `-${Math.round((t.offsetHeight || 100) / 2)}px`; t.style.transition = "none" }
        // endless loop: when one round of thumbnails is shorter than the strip, extra copies are cloned so the strip is always full
        const all: HTMLElement[][] = thumbs.map(t => [t]), DXc: number[][] = thumbs.map(() => []), cache = new WeakMap<HTMLElement, string>()
        thumbs.forEach((t, j) => { t.dataset.pfJ = String(j); t.dataset.pfC = "0" })
        const ensure = (K: number) => {
            for (let j = 0; j < N; j++) while (all[j].length < K) {
                const c = thumbs[j].cloneNode(true) as HTMLElement
                c.setAttribute("data-framer-name", "pf-clone"); c.removeAttribute("aria-current"); c.removeAttribute("id")
                c.dataset.pfJ = String(j); c.dataset.pfC = String(all[j].length)
                ;(thumbs[j].parentElement || strip).appendChild(c); all[j].push(c)
            }
        }
        let st = { target: Math.max(0, Math.min(N - 1, p.startIndex || 0)), cur: 0, hero: -1, user: false, hover: false, pin: -1, k: 1, pinX: 0, fx: 0, lastAuto: 0, ready: false, touched: 0, dir: 1, dr: -1 }
        st.cur = st.target
        const W_ = () => SW
        const gap = () => (p.gap == null ? 16 : p.gap)
        const inset = p.inset
        const stepOf = () => W.reduce((a, b) => a + b, 0) + gap() * N   // full loop length: every thumb + every gap
        const ax = () => { const w = W_() - inset * 2; return Math.max(0, Math.min(w * p.anchor, w - W[wrap(Math.round(st.cur), N)])) }
        let raf = 0, last = performance.now(), fc = 0
        // one loop of thumbnails: signed distance from the selected slot, so pictures enter at the left and leave at the right
        // lay thumbnails out by their REAL widths (cumulative), so mixed portrait/landscape thumbs never overlap
        const sel = () => (st.pin >= 0 ? st.pin : wrap(Math.round(st.cur), N))   // clicked thumbnail stays selected without moving the strip
        const place = () => {
            const M = stepOf(), g = gap(), x0 = ax()
            const maxW = Math.max(...W), lo = -(maxW + g)
            const K = Math.max(1, Math.ceil((SW - lo) / M) + 1)
            ensure(K)
            const cum: number[] = []; let acc = 0
            for (let j = 0; j < N; j++) { cum.push(acc); acc += W[j] + g }
            const i0 = Math.floor(st.cur), f = st.cur - i0
            const pos = Math.floor(i0 / N) * M + cum[wrap(i0, N)] + f * (W[wrap(i0, N)] + g)
            for (let j = 0; j < N; j++) {
                const base = (((x0 + cum[j] - pos) - lo) % M + M) % M + lo
                const arr = all[j]
                for (let c = 0; c < arr.length; c++) {
                    const el = arr[c], x = base + c * M
                    DXc[j][c] = x
                    const vis = c < K && x > -maxW - 4 && x < SW + 4
                    if (!vis) { if (cache.get(el) !== "hidden") { cache.set(el, "hidden"); el.style.visibility = "hidden" } continue }
                    const tr = `translate3d(${x.toFixed(1)}px,0,0)`
                    if (cache.get(el) !== tr) { if (cache.get(el) === "hidden") el.style.visibility = "visible"; cache.set(el, tr); el.style.transform = tr }
                }
            }
        }
        let vis = true
        const io = new IntersectionObserver(es => { vis = es[es.length - 1].isIntersecting }, { rootMargin: "200px" }); io.observe(strip)
        const tick = (t: number) => {
            if (!vis || document.hidden) { last = t; raf = requestAnimationFrame(tick); return }
            const dt = Math.min(0.05, (t - last) / 1000); last = t
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
            if (p.auto && !reduce && N > 1 && st.ready && t - st.touched > 700 && !(window as any).__pfDetailOpen && !(window as any).__pfHeroIntro) st.target += st.dr * (p.autoplay ? 1000 / Math.max(300, p.autoMs) : p.speed) * dt * st.k * ((window as any).__pfLabActive ? 0.25 : 1)
            if ((window as any).__pfHeroIntro) st.lastAuto = t   // the slide waits for the load intro to finish
            if (((window as any).__pfHeroHover || (window as any).__pfLabHold || (window as any).__pfStripHover)) { st.lastAuto = t; if (st.pin < 0 && st.hero >= 0) { st.pin = st.hero; st.pinX = st.fx } }   // pointer over the big picture: hold the slideshow AND the current selection (the drift would otherwise still step on to the next picture)
            if (p.autoplay && st.ready && N > 1 && !reduce && t - st.touched > p.autoMs * ((window as any).__pfLabActive ? 4 : 1) && t - st.lastAuto > p.autoMs * ((window as any).__pfLabActive ? 4 : 1) && !(window as any).__pfDetailOpen) {
                st.lastAuto = t
                const cj = sel(), fw_ = st.dr < 0,   // the selection hops AGAINST the way the strip drifts
                 nj = fw_ ? (cj - 1 + N) % N : (cj + 1) % N, arrN = DXc[nj], want = fw_ ? st.fx - W[nj] - gap() : st.fx + W[cj] + gap()
                let best = NaN, bd = 1e9
                for (const x of arrN) { if (x < -2 || x > SW - W[nj] + 2) continue; const dd = Math.abs(x - want); if (dd < bd) { bd = dd; best = x } }   // next thumbnail to the right; past the right edge it wraps to the left
                if (Number.isNaN(best)) { if (fw_) { const vs = arrN.filter(x => x <= SW).sort((a, b) => b - a); best = vs.length ? vs[0] : arrN[0] } else { const vs = arrN.filter(x => x >= -W[nj]).sort((a, b) => a - b); best = vs.length ? vs[0] : arrN[0] } }
                st.pin = nj; st.pinX = best
            }
            st.k += ((((window as any).__pfHeroHover || (window as any).__pfLabHold || (window as any).__pfStripHover) ? 0 : 1) - st.k) * Math.min(1, dt * 6)   // the strip eases to a stop while the pointer is on the big picture, and eases back
            const d = st.target - st.cur
            st.cur = Math.abs(d) < 0.0005 ? st.target : st.cur + d * Math.min(1, p.damping * 1.6 * dt * 60)
            place()
            const h = sel()
            if (h !== st.hero) { changeHero(h) }
            placeFocus(dt)
            if ((++fc & 255) === 0) measureOffsets()
            raf = requestAnimationFrame(tick)
        }
        const changeHero = (h: number) => {
            st.lastAuto = performance.now()
            { // which way did we travel? (shortest way round the loop)
                let d = h - (st.hero < 0 ? h : st.hero)
                d = ((d % N) + N) % N
                if (d > N / 2) d -= N
                if (d !== 0) st.dir = d > 0 ? 1 : -1
            }
            const first = st.hero === -1
            st.hero = h
            all.forEach((arr, i) => arr.forEach(t => { if (i === h) t.setAttribute("aria-current", "true"); else t.removeAttribute("aria-current") }))   // HoverFocus skips the selected one (it has the orange Focus frame)
            const src = srcOf(thumbs[h])
            if (heroImg && src) {
                const im = heroImg.querySelector("img")
                if (im) { im.removeAttribute("srcset"); im.removeAttribute("sizes"); im.src = src; im.style.objectFit = "cover" }
                try { window.dispatchEvent(new CustomEvent("pf-hero", { detail: { src, dir: st.dir || 1, index: h, user: st.user } })) } catch (_) {}
                heroImg.style.backgroundImage = `url("${src}")`; heroImg.style.backgroundSize = "cover"; heroImg.style.backgroundPosition = "center"
                // 3D orbit transition (same idea as the demo's CMSOrbitCarousel): the new picture swings in along the ring —
                // from the side, turned in perspective, small and soft — then settles square to the viewer. Direction follows the way you moved.
                const ms = p.rackMs || 700
                const target = (im || heroImg) as HTMLElement
                const parent = target.parentElement as HTMLElement | null
                if (parent) { parent.style.perspective = "1500px" }
                target.style.transformOrigin = "50% 50%"
                target.style.willChange = "filter, transform, opacity"
                const dir = st.dir || 1
                const keyframes = [
                    { filter: "blur(6px)", opacity: 0.25, transform: `translateX(${dir * 34}%) rotateY(${-dir * 40}deg) scale(.72)` },
                    { filter: "blur(1.6px)", opacity: 1, transform: `translateX(${dir * 7}%) rotateY(${-dir * 9}deg) scale(.95)`, offset: 0.55 },
                    { filter: "blur(0px)", opacity: 1, transform: `translateX(${-dir * 2}%) rotateY(${dir * 2}deg) scale(1.012)`, offset: 0.82 },
                    { filter: "blur(0px)", opacity: 1, transform: "translateX(0%) rotateY(0deg) scale(1)", offset: 1 },
                ]
                try { target.getAnimations?.().forEach((a: any) => a.cancel()) } catch (_) {}
                if (!(window as any).__pfMorph) target.animate?.(keyframes as any, { duration: ms, easing: "cubic-bezier(.22,1,.36,1)", fill: "both" })
            }
            if (first) { st.ready = true; return }
            huntSel(st.user)
            if (p.sound && st.ready) play(st.user ? "user" : "auto", p.volume)
            st.user = false
        }
        let fs = { x: 0, y: 0, w: 0, h: 0, init: false }, fw = -1, fh = -1, fsKey = ""
        const snapFocus = () => { measure(); fs.init = false; fw = -1; fh = -1 }   // after the load slide-up: re-measure with the strip at rest and put the select frame straight on its thumbnail (no glide)
        window.addEventListener("pf-snap-focus", snapFocus)
        const placeFocus = (dt: number) => {
            if (!focus) return
            const h = sel(), pd = p.focusPad
            if (!TH[h] || !W[h]) return
            const arr = DXc[h]; let ci = 0
            if (st.pin >= 0) { let bd = 1e9; for (let c = 0; c < arr.length; c++) { const dd = Math.abs(arr[c] - st.pinX); if (dd < bd) { bd = dd; ci = c } } }   // follow the same occurrence of the pinned thumbnail
            else { let bd = 1e9; const x0 = ax(); for (let c = 0; c < arr.length; c++) { const dd = Math.abs(arr[c] - x0); if (dd < bd) { bd = dd; ci = c } } }
            st.fx = arr[ci] ?? 0; if (st.pin >= 0) st.pinX = st.fx
            const tx = offX + (arr[ci] ?? 0) - pd, ty = offY + (SH - TH[h]) / 2 - pd, tw = W[h] + pd * 2, th = TH[h] + pd * 2
            if (!fs.init) {
                fs = { x: tx, y: ty, w: tw, h: th, init: true }
                focus.style.left = "0px"; focus.style.top = "0px"; focus.style.right = "auto"; focus.style.bottom = "auto"; focus.style.transformOrigin = "0 0"; focus.style.willChange = "transform"
            } else {
                const key = h + ":" + ci, same = key === fsKey; fsKey = key
                const k = Math.abs(tx - fs.x) > stepOf() * 0.4 ? 1 : 1 - Math.exp(-dt * 11)
                const kx = same ? 1 : k   // while it stays on the same thumbnail it is glued to it (a glide would trail behind a moving strip); it only glides when the selection hops to another one
                fs.x += (tx - fs.x) * kx; fs.y += (ty - fs.y) * k; fs.w += (tw - fs.w) * k; fs.h += (th - fs.h) * k
                if (Math.abs(tx - fs.x) < 0.05) fs.x = tx; if (Math.abs(ty - fs.y) < 0.05) fs.y = ty; if (Math.abs(tw - fs.w) < 0.05) fs.w = tw; if (Math.abs(th - fs.h) < 0.05) fs.h = th
            }
            focus.style.transform = `translate3d(${fs.x.toFixed(2)}px,${fs.y.toFixed(2)}px,0)`
            const w = Math.round(fs.w * 10) / 10, hh = Math.round(fs.h * 10) / 10
            if (w !== fw) { fw = w; focus.style.width = w + "px" }
            if (hh !== fh) { fh = hh; focus.style.height = hh + "px" }
        }
        const go = (k: number) => { if (k) st.dr = k > 0 ? 1 : -1; st.pin = -1; st.user = true; st.target = Math.round(st.target) + k }
        // wheel / touch / keys — same feel as the Works page
        const px = () => Math.max(1, window.innerHeight * p.stepVh / 100)
        let g = false, start = 0, timer = 0, ty = 0
        const settle = () => { g = false; const d = st.target - start, n = Math.abs(d) > 0.08 ? Math.max(1, Math.round(Math.abs(d))) * Math.sign(d) : 0; st.target = start + n }
        const wheel = (e: WheelEvent) => { if (e.ctrlKey || (window as any).__pfDetailOpen) return; const dy = (e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY) + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : 0); if (!g) { g = true; st.pin = -1; start = Math.round(st.target); st.user = true } if (Math.abs(dy) > 0.5) st.dr = dy > 0 ? 1 : -1; st.target += (dy * p.wheelSpeed) / px(); st.touched = performance.now(); e.preventDefault(); clearTimeout(timer); timer = window.setTimeout(settle, 110) }
        const key = (e: KeyboardEvent) => { if ((window as any).__pfDetailOpen) return; if (e.key === "ArrowRight" || e.key === "ArrowDown") go(1); if (e.key === "ArrowLeft" || e.key === "ArrowUp") go(-1) }
        const ts = (e: TouchEvent) => { ty = e.touches[0].clientY; start = Math.round(st.target); g = true; st.pin = -1; st.user = true }
        const tm = (e: TouchEvent) => { st.touched = performance.now(); const y = e.touches[0].clientY; if (Math.abs(ty - y) > 0.5) st.dr = ty - y > 0 ? 1 : -1; st.target += (ty - y) / px(); ty = y; e.preventDefault() }
        const te = () => { if (g) settle() }
        const enter = (e: PointerEvent) => { if (e.pointerType !== "touch") st.hover = true }
        const leave = () => { st.hover = false }
        const click = (e: MouseEvent) => {
            const b = (e.target as HTMLElement).closest?.("[data-pf-thumb]") as HTMLElement | null
            if (!b) return
            const i = Number(b.dataset.pfJ); if (!(i >= 0)) return; st.pinX = DXc[i][Number(b.dataset.pfC) || 0] ?? 0
            st.user = true; st.pin = i; st.touched = performance.now()   // only the selected frame (and the big picture) change; the strip does not slide
        }
        strip.addEventListener("pointerenter", enter); strip.addEventListener("pointerleave", leave)
        strip.addEventListener("click", click, true)
        window.addEventListener("wheel", wheel, { passive: false }); window.addEventListener("keydown", key)
        window.addEventListener("touchstart", ts, { passive: true }); window.addEventListener("touchmove", tm, { passive: false }); window.addEventListener("touchend", te)
        const ro = new ResizeObserver(() => { measure(); place() }); ro.observe(strip)
        window.addEventListener("resize", measure); measure()
        // ready after load + images, then the drift starts
        const ready = () => { st.ready = true }
        Promise.all([document.readyState === "complete" ? Promise.resolve() : new Promise<void>(r => window.addEventListener("load", () => r(), { once: true })), (document as any).fonts?.ready ?? Promise.resolve()]).then(ready)
        const safe = window.setTimeout(ready, 8000)
        raf = requestAnimationFrame(tick)
        return () => {
            cancelAnimationFrame(raf); io.disconnect(); window.clearTimeout(timer); window.clearTimeout(safe); ro.disconnect()
            strip.removeEventListener("pointerenter", enter); strip.removeEventListener("pointerleave", leave); strip.removeEventListener("click", click, true)
            window.removeEventListener("resize", measure); window.removeEventListener("pf-snap-focus", snapFocus); window.removeEventListener("wheel", wheel); window.removeEventListener("keydown", key)
            window.removeEventListener("touchstart", ts); window.removeEventListener("touchmove", tm); window.removeEventListener("touchend", te)
            motorStop(p.loadVolume)
            all.forEach(arr => arr.slice(1).forEach(e => e.remove()))
            sf.remove(); window.clearTimeout(selT); if (focus) { focus.classList.remove("pf-sel", "hunt"); focus.querySelectorAll(".pf-c").forEach(e => e.remove()) }
            hs.remove(); thumbs.forEach(t => { t.removeAttribute("data-pf-thumb"); t.removeAttribute("aria-current") })
            for (const t of thumbs) { t.style.transform = ""; t.style.position = ""; t.style.left = ""; t.style.top = ""; t.style.marginTop = ""; t.style.visibility = "" }
        }
    }, [isCanvas, isMob, p.strip, p.thumbPrefix, p.heroImage, p.focus, p.inset, p.anchor, p.auto, p.speed, p.wheelSpeed, p.damping, p.stepVh, p.rackMs, p.sound, p.gap, p.focusPad, p.hoverZoom, p.zoomMs, p.arm, p.thick, p.autoplay, p.autoMs])
    if (RenderTarget.current() === RenderTarget.canvas) return <div style={{ font: `500 11px ${MONO}`, padding: "6px 10px", background: "#FE5000", color: "#fff", borderRadius: 6, whiteSpace: "nowrap" }}>▣ GALLERY DRIVER · {p.strip} / {p.thumbPrefix}*</div>
    return null
}
GalleryDriver.defaultProps = { strip: "Strip", thumbPrefix: "Thumb", heroImage: "Hero Image", focus: "Focus", inset: 32, anchor: 0.38, auto: true, speed: 0.12, wheelSpeed: 0.55, damping: 0.11, stepVh: 80, startIndex: 0, sound: true, volume: 0.25, loadSound: true, loadVolume: 0.1, rackMs: 700, gap: 16, focusPad: 10, hoverZoom: 1.08, zoomMs: 450, arm: 15, thick: 2, autoplay: true, autoMs: 2000, meta: [{ created: "2026", client: "SIOEN" }, { created: "2025", client: "Halden Studio" }, { created: "2024", client: "Northwind" }, { created: "2025", client: "Kōbo Labs" }, { created: "2026", client: "Atlas & Co" }, { created: "2024", client: "Lumen Goods" }, { created: "2023", client: "Orbit Cafe" }, { created: "2025", client: "Fable Press" }, { created: "2024", client: "Tidepool" }, { created: "2026", client: "Mono Records" }, { created: "2023", client: "Vesper" }, { created: "2025", client: "Paper Plane" }] }
addPropertyControls(GalleryDriver, {
    strip: { type: ControlType.String, title: "Strip layer name" },
    meta: { type: ControlType.Array, title: "Meta per picture (in thumbnail order)", control: { type: ControlType.Object, controls: { created: { type: ControlType.String, title: "Created" }, client: { type: ControlType.String, title: "Client" } } } },
    thumbPrefix: { type: ControlType.String, title: "Thumbnail name prefix" },
    heroImage: { type: ControlType.String, title: "Big image layer name" },
    focus: { type: ControlType.String, title: "Focus frame layer name" },
    inset: { type: ControlType.Number, title: "Side inset (px)", min: 0, max: 80, step: 1 },
    anchor: { type: ControlType.Number, title: "Selected slot (x)", min: 0.2, max: 0.8, step: 0.01 },
    auto: { type: ControlType.Boolean, title: "Auto slide" },
    speed: { type: ControlType.Number, title: "Auto speed (images/s)", min: 0.02, max: 1, step: 0.02, hidden: (q: any) => !q.auto },
    wheelSpeed: { type: ControlType.Number, title: "Wheel speed", min: 0.2, max: 1, step: 0.05 },
    damping: { type: ControlType.Number, title: "Smoothing", min: 0.04, max: 0.3, step: 0.01 },
    stepVh: { type: ControlType.Number, title: "Scroll per picture (vh)", min: 40, max: 200, step: 10 },
    sound: { type: ControlType.Boolean, title: "Change sound" },
    volume: { type: ControlType.Number, title: "Sound volume", min: 0, max: 1, step: 0.05, hidden: (q: any) => !q.sound },
    loadSound: { type: ControlType.Boolean, title: "Load sound" },
    loadVolume: { type: ControlType.Number, title: "Load volume", min: 0, max: 1, step: 0.05, hidden: (q: any) => !q.loadSound },
    rackMs: { type: ControlType.Number, title: "Orbit transition (ms)", min: 200, max: 2000, step: 50 },
    gap: { type: ControlType.Number, title: "Gap between thumbnails", min: 0, max: 60, step: 1 },
    focusPad: { type: ControlType.Number, title: "Focus frame gap", min: 0, max: 30, step: 1 },
    hoverZoom: { type: ControlType.Number, title: "Thumb hover zoom", min: 1, max: 1.3, step: 0.01 },
    autoplay: { type: ControlType.Boolean, title: "Auto change picture" },
    autoMs: { type: ControlType.Number, title: "Change every (ms)", min: 800, max: 8000, step: 100, hidden: (q: any) => !q.autoplay },
    arm: { type: ControlType.Number, title: "Select bracket size", min: 8, max: 40, step: 1 },
    thick: { type: ControlType.Number, title: "Select bracket width", min: 1, max: 5, step: 1 },
    zoomMs: { type: ControlType.Number, title: "Hover zoom (ms)", min: 100, max: 1200, step: 10 },
})
