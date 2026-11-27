import * as React from "react"
import { addPropertyControls, ControlType } from "framer"

// ProjectCards — the project cards only: diagonal track, wheel/touch/keys with damping + snap, hover tilt/glare/grain, paper flutter, load-focus intro.
// Shares its scroll position with the other two layers through window.__pfFocus:  Sticker board (stick to cards) · Focus frame (brackets, ruler, sounds).

// ---- synthesized sound (WebAudio, no files). Browsers only allow audio after a click/key/touch; wheel alone cannot unlock it.
let AC: AudioContext | null = null
function audio(): AudioContext | null {
    if (typeof window === "undefined" || (window as any).__pfMuted) return null
    if (!AC) { const C = (window as any).AudioContext || (window as any).webkitAudioContext; if (!C) return null; AC = new C() }
    return AC
}
function tone(freq: number, dur: number, vol: number, type: OscillatorType = "sine", at = 0) {
    const a = audio(); if (!a || a.state !== "running") return
    const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain()
    o.type = type; o.frequency.value = freq
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02)
}
function noise(dur: number, vol: number, freq: number, q = 1, at = 0) {
    const a = audio(); if (!a || a.state !== "running") return
    const n = Math.max(1, Math.floor(a.sampleRate * dur)), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0)
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3)
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + at
    src.buffer = buf; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol
    src.connect(f); f.connect(g); g.connect(a.destination); src.start(t)
}
// soft rustle: band-passed noise with a gentle attack/decay, like fingertips brushing paper
function rustle(dur: number, vol: number, lo: number, hi: number, at = 0) {
    const a = audio(); if (!a || a.state !== "running") return
    const n = Math.max(1, Math.floor(a.sampleRate * dur)), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < n; i++) {
        const x = i / n, env = Math.pow(Math.sin(Math.PI * Math.min(1, x * 1.15)), 1.6) * (0.6 + 0.4 * Math.random())
        const w = Math.random() * 2 - 1; last = last * 0.35 + w * 0.65 // slight low-pass => fibre-like
        d[i] = last * env
    }
    const src = a.createBufferSource(), hp = a.createBiquadFilter(), lp = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + at
    src.buffer = buf; hp.type = "highpass"; hp.frequency.value = lo; lp.type = "lowpass"; lp.frequency.value = hi; g.gain.value = vol
    src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(a.destination); src.start(t)
}
// sheet being lifted: noise through a band-pass that sweeps up, with crackly amplitude flutter
function lift(dur: number, vol: number, f0: number, f1: number, flutter = 22, at = 0) {
    const a = audio(); if (!a || a.state !== "running") return
    const n = Math.max(1, Math.floor(a.sampleRate * dur)), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < n; i++) {
        const x = i / n, env = Math.pow(Math.sin(Math.PI * Math.pow(x, 0.7)), 1.3)
        const crack = Math.random() < 0.012 ? (Math.random() * 2 - 1) * 2.2 : 0 // fibre crackle
        const flut = 0.55 + 0.45 * Math.abs(Math.sin(x * flutter * Math.PI + Math.random() * 0.6))
        const w = Math.random() * 2 - 1; last = last * 0.3 + w * 0.7
        d[i] = (last * flut + crack) * env
    }
    const src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + at
    src.buffer = buf; bp.type = "bandpass"; bp.Q.value = 0.8
    bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur)
    g.gain.value = vol; src.connect(bp); bp.connect(g); g.connect(a.destination); src.start(t)
}
type Kit = { hover: (v: number) => void; tick: (v: number) => void; card: (v: number) => void; lock: (v: number) => void }
const KITS: Record<string, Kit> = {
    lift: { // picking a sheet of paper up
        hover: v => { lift(0.32, 0.9 * v, 700, 4200, 18); tone(140, 0.07, 0.03 * v, "sine") },
        tick: v => rustle(0.025, 0.18 * v, 2200, 7000),
        card: v => { lift(0.4, 1.0 * v, 600, 3800, 14); lift(0.16, 0.5 * v, 1800, 5200, 30, 0.22) },
        lock: v => { lift(0.12, 0.6 * v, 3000, 500, 10); tone(90, 0.1, 0.08 * v, "sine", 0.05) }, // settles back down
    },
    paper: { // fingertips on paper
        hover: v => { rustle(0.16, 0.5 * v, 900, 5200); tone(110, 0.05, 0.03 * v, "sine") },
        tick: v => rustle(0.03, 0.22 * v, 1800, 6500),
        card: v => { rustle(0.22, 0.6 * v, 700, 4800); rustle(0.1, 0.3 * v, 2500, 7000, 0.12) },
        lock: v => { rustle(0.07, 0.5 * v, 400, 2600); tone(95, 0.09, 0.09 * v, "sine") },
    },
    camera: { // AF confirm beep
        hover: v => { tone(1800, 0.025, 0.06 * v, "sine"); tone(2400, 0.03, 0.04 * v, "sine", 0.03) },
        tick: v => tone(2400, 0.018, 0.05 * v, "square"),
        card: v => { tone(1500, 0.03, 0.09 * v, "square"); tone(700, 0.05, 0.07 * v, "triangle") },
        lock: v => { tone(2637, 0.06, 0.16 * v, "sine"); tone(3520, 0.09, 0.14 * v, "sine", 0.07) },
    },
    mechanical: { // keyboard-switch clicks
        hover: v => { noise(0.02, 0.45 * v, 2600, 2); tone(260, 0.03, 0.06 * v, "triangle") },
        tick: v => noise(0.012, 0.5 * v, 3800, 2),
        card: v => { noise(0.03, 0.9 * v, 1800, 1.5); tone(180, 0.05, 0.12 * v, "triangle") },
        lock: v => { noise(0.04, 1.0 * v, 1200, 1); tone(120, 0.11, 0.2 * v, "sine") },
    },
    soft: { // wood / bubble pops
        hover: v => tone(660, 0.07, 0.08 * v, "sine"),
        tick: v => tone(900, 0.02, 0.05 * v, "sine"),
        card: v => tone(520, 0.08, 0.14 * v, "sine"),
        lock: v => { tone(392, 0.16, 0.16 * v, "sine"); tone(587, 0.22, 0.12 * v, "sine", 0.06) },
    },
    digital: { // UI blips
        hover: v => tone(1200, 0.04, 0.05 * v, "square"),
        tick: v => tone(1800, 0.012, 0.04 * v, "sawtooth"),
        card: v => { tone(880, 0.05, 0.08 * v, "square"); tone(1320, 0.05, 0.06 * v, "square", 0.05) },
        lock: v => { [880, 1320, 1760].forEach((f, i) => tone(f, 0.07, 0.1 * v, "square", i * 0.06)) },
    },
    shutter: { // film shutter
        hover: v => noise(0.03, 0.4 * v, 4200, 2),
        tick: v => noise(0.01, 0.35 * v, 5000, 3),
        card: v => noise(0.05, 0.7 * v, 2200, 1),
        lock: v => { noise(0.025, 1.0 * v, 3000, 1); noise(0.05, 0.8 * v, 1400, 1, 0.07); tone(90, 0.08, 0.14 * v, "sine", 0.07) },
    },
}

// shared focus state between the three layers (project cards / sticker board / focus frame) — lives on window
const bus = (): any => { const w: any = typeof window !== "undefined" ? window : {}; return (w.__pfFocus = w.__pfFocus || { target: 0, cur: 0, N: 1, intro: 1, subs: new Set() }) }
type Item = { image: string; kind: string; title: string; desc: string; launch: string; role: string; link?: string; sections?: { label: string; text: string }[]; gallery?: string[] }

const E9: Item = {
    image: "/_fc/images/yNYHnHT3nOnk7Eh7IZWobd7m7I.png",
    kind: "Agency website",
    title: "EIGHT9 DIGITAL",
    desc: "Eight9 Digital (E9) is the Saigon digital agency where I work. Its own website had to show the standard it delivers to clients.",
    launch: "June 2026",
    role: "UI/UX DESIGN",
    link: "",
    sections: [
        { label: "Context", text: "Eight9 Digital (E9) is the Saigon digital agency where I work. Its own website had to show the standard it delivers to clients." },
        { label: "What I did", text: "Positioning-led structure — services, selected work, process, team — with motion kept purposeful and case studies that lead with the client's problem." },
        { label: "Outcome", text: "[verify — launch date, my exact share of the work]" },
    ],
    gallery: ["/_fc/images/yNYHnHT3nOnk7Eh7IZWobd7m7I.png", "/_fc/images/yNYHnHT3nOnk7Eh7IZWobd7m7I.png", "/_fc/images/yNYHnHT3nOnk7Eh7IZWobd7m7I.png"],
}

/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight auto
 */
/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight auto
 */
export default function ProjectCards(p: {
    items: Item[]; blur: number; dim: number; scale: number; stepVh: number; panel: string; snap: boolean; flutter: number; intro: boolean; introMs: number; lockUntilLoaded: boolean
    glare: number; grain: number; tiltHover: number; sound: boolean; soundHover: boolean; preset: string; volume: number; tilt: number; cardWidth: number; cardHeight: number
    smooth: boolean; wheelSpeed: number; damping: number
}) {
    const root = React.useRef<HTMLDivElement>(null)
    // CMS: Project data instances (inside a Collection List) register into window.__pfProjects; if any exist they replace the manual list.
    const [reg, setReg] = React.useState<Item[]>([])
    React.useEffect(() => {
        const read = () => { const m: Map<string, any> | undefined = (window as any).__pfProjects; setReg(m && m.size ? Array.from(m.values()).sort((a, b) => (a.order || 0) - (b.order || 0)) : []) }
        read(); window.addEventListener("pf-projects", read); return () => window.removeEventListener("pf-projects", read)
    }, [])
    const items = reg.length ? reg : p.items && p.items.length ? p.items : [E9]
    const N = items.length
    const fl = React.useRef({ a: 0, b: 0, v: 0, last: 0, t: 0 }).current
    const vs = { current: bus() as any }
    vs.current.N = N
    React.useEffect(() => {
        const el = root.current
        if (!el) return
        const cards = Array.from(el.querySelectorAll<HTMLElement>(".fc-card"))
        const B = bus(); B.N = N
        let t0 = performance.now(); fl.t = t0; fl.last = B.cur
        let alive = true, rafId = 0, loaderPoll = 0
        const apply = () => {
            const vh = window.innerHeight, w = el.clientWidth
            const prog = B.cur
            const narrow = w < 810
            const dx = narrow ? w * 0.55 : Math.min(w * 0.46, 660), dy = narrow ? vh * 0.5 : vh * 0.62
            if ((window as any).__pfLoaderBusy) t0 = performance.now()
            const ip = p.intro ? Math.min(1, (performance.now() - t0 - 250) / Math.max(300, p.introMs)) : 1
            const ipc = Math.max(0, ip)
            B.fe = 0; B.fes = 0
            B.intro = ip
            const nowT = performance.now(), dtS = Math.min(0.05, Math.max(0.001, (nowT - fl.t) / 1000)); fl.t = nowT
            const vel = (B.cur - fl.last) / dtS; fl.last = B.cur
            fl.v += (vel - fl.v) * Math.min(1, dtS * 14)
            const drive = Math.max(-6, Math.min(6, fl.v)) * p.flutter
            fl.b += (-95 * fl.a - 9 * fl.b + drive * 95) * dtS
            fl.a += fl.b * dtS
            if (Math.abs(fl.a) < 0.0005 && Math.abs(fl.b) < 0.0005 && Math.abs(drive) < 0.0005) { fl.a = 0; fl.b = 0; fl.v = 0 }
            cards.forEach((c, i) => {
                const k = ((((i - prog + N / 2) % N) + N) % N) - N / 2, absK = Math.abs(k)
                // Cull off-screen cards: zero GPU layers & zero blur passes outside viewport
                if (absK > 2.25) {
                    if (c.style.visibility !== "hidden") {
                        c.style.visibility = "hidden"
                        c.style.filter = "none"
                        c.style.willChange = "auto"
                    }
                    return
                }
                if (c.style.visibility !== "visible") c.style.visibility = "visible"
                const ak = Math.min(1, absK)
                const e = ak * ak * (3 - 2 * ak)
                const sp = ip >= 1 ? 1 : Math.max(0, Math.min(1, (ipc - 0.03 - 0.1 * Math.min(5, absK)) / 0.35)), se = 1 - Math.pow(1 - sp, 4)
                const iFadeC = ip >= 1 ? 1 : Math.min(1, sp * 2.2), slideY = ip >= 1 ? 0 : (1 - se) * Math.max(60, vh * 0.12)
                const rot = k * p.tilt + (fl.a ? fl.a * 5 * Math.sin(i * 1.7 + 0.6) : 0)
                const sc = 1 - (1 - p.scale) * e
                c.style.transform = fl.a
                    ? `translate3d(calc(-50% + ${(k * dx).toFixed(1)}px), calc(-50% + ${(k * dy + slideY).toFixed(1)}px), 0) rotate(${rot.toFixed(2)}deg) perspective(1100px) rotateX(${(fl.a * 16 * Math.cos(i * 2.3)).toFixed(2)}deg) rotateY(${(fl.a * -22 * Math.sin(i * 1.3 + 1)).toFixed(2)}deg) skewX(${(fl.a * 3.5 * Math.sin(i * 0.9)).toFixed(2)}deg) scale(${sc.toFixed(4)})`
                    : `translate3d(calc(-50% + ${(k * dx).toFixed(1)}px), calc(-50% + ${(k * dy + slideY).toFixed(1)}px), 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`
                const blurPx = p.blur * e
                c.style.filter = blurPx > 0.15 ? `blur(${blurPx.toFixed(1)}px)` : "none"
                c.style.opacity = String((Math.max(0, 1 - (1 - p.dim) * e - Math.max(0, ak - 1) * 0.6) * iFadeC).toFixed(3))
                c.style.zIndex = String(100 - Math.round(absK * 10))
                c.style.willChange = absK < 1.3 ? "transform" : "auto"
            })
        }
        let lastTick = performance.now()
        const tick = (now: number) => {
            rafId = 0
            if (!alive) return
            const dtMs = Math.min(50, Math.max(1, (now || performance.now()) - lastTick))
            lastTick = now || performance.now()
            const kBase = p.smooth ? Math.min(0.35, p.damping * 0.9) : 1
            const alpha = p.smooth ? 1 - Math.pow(1 - kBase, dtMs / 16.667) : 1
            if (Math.abs(B.target - B.cur) >= 0.0005) {
                B.cur += (B.target - B.cur) * alpha
                if (Math.abs(B.target - B.cur) < 0.0005) B.cur = B.target
            }
            apply()
            const sb = bus().subs; if (sb) sb.forEach((fn: any) => { try { fn() } catch (_) {} })
            const active = !!(window as any).__pfLoaderBusy || B.intro < 1 || Math.abs(B.target - B.cur) >= 0.0005 || Math.abs(fl.a) >= 0.0005 || Math.abs(fl.b) >= 0.0005
            if (active) rafId = requestAnimationFrame(tick)
        }
        const wake = () => { if (alive && !rafId) { const n = performance.now(); fl.t = n; lastTick = n; rafId = requestAnimationFrame(tick) } }
        B.wake = wake
        const onResize = () => wake()
        window.addEventListener("resize", onResize, { passive: true })
        // Lightweight watcher only until loader & intro settle
        loaderPoll = window.setInterval(() => {
            if (!alive) return
            if ((window as any).__pfLoaderBusy || B.intro < 1) wake()
            else { clearInterval(loaderPoll); loaderPoll = 0 }
        }, 120)
        wake()
        return () => { alive = false; if (rafId) cancelAnimationFrame(rafId); if (loaderPoll) clearInterval(loaderPoll); window.removeEventListener("resize", onResize); if (B.wake === wake) B.wake = null }
    }, [p.blur, p.dim, p.scale, p.tilt, p.flutter, p.intro, p.introMs, N])

    // hover tilt: the card leans toward the pointer (inner wrapper, so the focus transform is untouched)
    const lastRubRef = React.useRef(0)
    const tilt = (e: React.PointerEvent<HTMLElement>) => {
        if (e.pointerType !== "mouse" || p.tiltHover <= 0) return
        const t = e.currentTarget.querySelector<HTMLElement>(".fc-tilt"); if (!t) return
        const r = e.currentTarget.getBoundingClientRect()
        const nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5
        t.style.setProperty("--gx", ((nx + 0.5) * 100).toFixed(1) + "%"); t.style.setProperty("--gy", ((ny + 0.5) * 100).toFixed(1) + "%")
        t.style.setProperty("--gp", ((nx + ny + 1) * 50).toFixed(1) + "%"); t.style.setProperty("--ga", "1")
        t.style.transition = "transform .08s linear"
        t.style.transform = `perspective(900px) rotateX(${(-ny * p.tiltHover).toFixed(2)}deg) rotateY(${(nx * p.tiltHover).toFixed(2)}deg) scale(1.02)`
    }
    const untilt = (e: React.PointerEvent<HTMLElement>) => {
        const t = e.currentTarget.querySelector<HTMLElement>(".fc-tilt"); if (!t) return
        t.style.transition = "transform .5s cubic-bezier(.2,.8,.2,1)"; t.style.transform = ""; t.style.setProperty("--ga", "0")
    }

    // virtual scroll: wheel/touch drive the focus directly, so it also works in the Framer canvas "Viewport" mode, where window never scrolls.
    // Smaller step + inertia = smoother, less sensitive.
    React.useEffect(() => {
        const st = bus()
        const px = () => Math.max(1, window.innerHeight * p.stepVh / 100)
        let alive = true, ty = 0
        const wake = () => { if (st.wake) st.wake() }
        const clamp = (v: number) => v
        let start = 0, timer = 0, gesture = false
        const notify = () => { const sb = st.subs; if (sb) sb.forEach((fn: any) => { try { fn() } catch (_) {} }) }
        const settle = () => {
            gesture = false; st.gesturing = false
            if (p.snap) {
                const d = st.target - start, n = Math.abs(d) > 0.08 ? Math.max(1, Math.round(Math.abs(d))) * Math.sign(d) : 0
                st.target = clamp(start + n)
            }
            wake(); notify()
        }
        // cards can't be scrolled until the page has finished loading (card focus intro + the Hover focus load sequence)
        const locked = () => !!p.lockUntilLoaded && ((window as any).__pfLoaderBusy || bus().intro < 1 || !!(window as any).__pfIntroBusy)
        const onWheel = (e: WheelEvent) => {
            if (e.ctrlKey || (window as any).__pfDetailOpen) return
            if (locked()) { e.preventDefault(); return }
            const rawDy = e.deltaMode === 1 ? e.deltaY * 28 : e.deltaY
            const dy = Math.max(-120, Math.min(120, rawDy))
            if (!gesture) { gesture = true; start = Math.round(st.target) }
            st.gesturing = true
            const next = clamp(st.target + (dy * (p.smooth ? p.wheelSpeed : 1)) / px())
            e.preventDefault()
            st.target = next; wake()
            clearTimeout(timer); timer = window.setTimeout(settle, 160)
        }
        // touch: one card per swipe. The card follows the finger only a little; it changes only when the swipe is long enough (or a quick flick), otherwise it springs back.
        let t0y = 0, tStart = 0, tTime = 0, tOn = false
        const onTS = (e: TouchEvent) => { window.removeEventListener("touchmove", onTM); const tg = e.target as HTMLElement | null; if ((window as any).__pfDetailOpen || tg?.closest?.('.pf-stuck, [role="button"][aria-label*="ticker" i], .fc-nums')) { tOn = false; return } window.addEventListener("touchmove", onTM, { passive: false }); ty = e.touches[0].clientY; t0y = ty; tStart = Math.round(st.target); tTime = performance.now(); tOn = true }
        const onTM = (e: TouchEvent) => { if ((window as any).__pfDetailOpen) return; if (locked()) { e.preventDefault(); return }; if (!tOn) return; st.gesturing = true; const y = e.touches[0].clientY; const d = (t0y - y) / (window.innerHeight * 1.2); st.target = tStart + Math.max(-0.35, Math.min(0.35, d)); wake(); ty = y; e.preventDefault() }
        const onTE = () => { window.removeEventListener("touchmove", onTM); if (!tOn) return; tOn = false; st.gesturing = false; if ((window as any).__pfDetailOpen || locked()) { st.target = tStart; notify(); return } const dist = t0y - ty, dt = Math.max(1, performance.now() - tTime), need = Math.max(90, window.innerHeight * 0.14); const flick = Math.abs(dist) > 40 && Math.abs(dist) / dt > 0.6; st.target = (Math.abs(dist) >= need || flick) ? tStart + Math.sign(dist) : tStart; wake(); notify() }
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        if (reduce) st.cur = st.target
        window.addEventListener("wheel", onWheel, { passive: false, capture: true })
        window.addEventListener("touchstart", onTS, { passive: true })
        window.addEventListener("touchend", onTE); window.addEventListener("touchcancel", onTE)
        const onKey = (ev: KeyboardEvent) => { if ((window as any).__pfDetailOpen || locked()) return; if (ev.key === "ArrowDown" || ev.key === "PageDown") { st.target = clamp(Math.round(st.target) + 1); wake() } if (ev.key === "ArrowUp" || ev.key === "PageUp") { st.target = clamp(Math.round(st.target) - 1); wake() } }
        window.addEventListener("keydown", onKey)
        return () => { alive = false; window.removeEventListener("wheel", onWheel, { capture: true } as any); window.removeEventListener("touchstart", onTS); window.removeEventListener("touchmove", onTM); window.removeEventListener("touchend", onTE); window.removeEventListener("touchcancel", onTE); window.removeEventListener("keydown", onKey) }
    }, [p.smooth, p.wheelSpeed, p.damping, p.stepVh, p.snap, N])

    return (
        <div ref={root} style={{ width: "100%", height: "100%", minHeight: "100vh", position: "relative", boxSizing: "border-box", overflow: "hidden", isolation: "isolate", zIndex: 0 }}>
            <style>{`
.fc-stage{position:absolute;inset:0;overflow:hidden}
.fc-card{position:absolute;left:50%;top:50%;width:min(${p.cardWidth}px,86%);height:min(${p.cardHeight}px,82vh);display:block;font-family:"JetBrains Mono",ui-monospace,monospace;color:#000;contain:layout style}
.fc-card *{box-sizing:border-box;margin:0}
.fc-k{font-size:12px;color:var(--token-j0WNCmA3l,#a1a1a1);margin-bottom:8px}.fc-t{font-size:24px;font-weight:700;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.fc-d{font-size:12px;line-height:1.6;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.fc-r{display:flex;gap:50px;font-size:12px;line-height:1.3}.fc-r b{font-weight:400;color:var(--token-j0WNCmA3l,#a1a1a1);width:80px;flex:none}
.fc-img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .6s cubic-bezier(.2,.7,.2,1)}
.fc-tilt{display:flex;flex-direction:column;gap:32px;height:100%;box-sizing:border-box;background:${p.panel};padding:40px;transform-style:preserve-3d}
.fc-tilt{position:relative}
.fc-tilt:after{content:"";position:absolute;inset:0;pointer-events:none;opacity:${p.grain};mix-blend-mode:multiply;background-size:180px 180px;
background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .1  0 0 0 0 .1  0 0 0 0 .1  0 0 0 1.4 -.45'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>")}
.fc-glare{position:absolute;inset:0;pointer-events:none;z-index:3;opacity:var(--ga,0);transition:opacity .35s;mix-blend-mode:soft-light;
background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),rgba(255,255,255,${Math.min(1, p.glare)}) 0%,rgba(255,255,255,${(p.glare * 0.35).toFixed(2)}) 28%,rgba(255,255,255,0) 62%)}
.fc-glare:after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,rgba(255,255,255,0) calc(var(--gp,50%) - 14%),rgba(255,255,255,${(p.glare * 0.55).toFixed(2)}) var(--gp,50%),rgba(255,255,255,0) calc(var(--gp,50%) + 14%));mix-blend-mode:overlay}
.fc-tilt:before{content:"";position:absolute;inset:0;pointer-events:none;z-index:2;opacity:${Math.min(1, p.grain * 0.6)};background:linear-gradient(135deg,rgba(255,255,255,.55) 0%,rgba(255,255,255,0) 38%,rgba(0,0,0,.06) 100%);mix-blend-mode:soft-light}
.fc-imgw{overflow:hidden;display:block;flex:1 1 0;min-height:0}
@media (hover:hover){
.fc-card{cursor:pointer;background:transparent}
.fc-tilt{box-shadow:0 0 0 rgba(0,0,0,0);transition:box-shadow .4s}
.fc-card:hover .fc-tilt{box-shadow:0 24px 60px rgba(0,0,0,.16)}
.fc-card.side:hover{filter:blur(3px)!important;opacity:.85!important}
}
@media (max-width:1439px){.fc-tilt{padding:28px;gap:24px}}@media (max-width:809.98px){.fc-card{top:calc(50vh - 34px);top:calc(50dvh - 34px);height:min(${p.cardHeight}px,calc(100vh - 264px));height:min(${p.cardHeight}px,calc(100dvh - 264px))}}@media (max-width:809.98px) and (max-height:760px){.fc-d{-webkit-line-clamp:2}.fc-t{font-size:20px}.fc-tilt{gap:10px}}@media (max-width:809px){.fc-card{gap:20px}.fc-tilt{padding:18px 16px 16px;gap:14px}}
`}</style>
            <div className="fc-stage">
                {items.map((it, i) => (
                    <article className="fc-card" key={i} onPointerEnter={(e) => { if (e.pointerType === "mouse" && p.soundHover) { const hf = bus().hoverFn; if (hf) hf(); else if (p.sound) (KITS[p.preset] || KITS.camera).hover(p.volume) } }} onPointerMove={tilt} onPointerLeave={untilt} onClick={() => { if (p.lockUntilLoaded && ((window as any).__pfLoaderBusy || bus().intro < 1 || (window as any).__pfIntroBusy)) return; const st = vs.current, k = ((((i - Math.round(st.target) + N / 2) % N) + N) % N) - N / 2; if (Math.abs(k) > 0.4) { st.target = Math.round(st.target) + k; st.wake?.() } else { const sl = (it as any)?.slug; if (sl) window.location.assign(sl); else window.dispatchEvent(new CustomEvent("pf-open-project", { detail: { index: i, item: it, items } })) } }} style={i === 0 ? { transform: "translate3d(-50%,-50%,0)", zIndex: 100 } : i <= 2 ? { transform: `translate3d(calc(-50% + ${i * 55}%), calc(-50% + ${i * 60}%), 0)`, opacity: 0.35 } : { visibility: "hidden" }}>
<div className="fc-tilt"><i className="fc-glare" />
                        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                            <div><div className="fc-k">{it.kind}</div><div className="fc-t">{it.title}</div></div>
                            <p className="fc-d">{it.desc}</p>
                        </div>
                        {it.image ? <span className="fc-imgw"><img className="fc-img" src={it.image} alt={it.title} loading={i < 3 || i >= N - 2 ? "eager" : "lazy"} decoding="async" /></span> : null}
                    </div>
</article>
                ))}
            </div>
        </div>
    )
}

ProjectCards.defaultProps = {
    items: [E9, E9, E9, E9, E9], blur: 9, dim: 0.35, scale: 0.92, stepVh: 80, panel: "#f0f0f0", snap: true, flutter: 0, intro: true, introMs: 2400, lockUntilLoaded: true, glare: 0, grain: 0.35, tiltHover: 0,
    sound: true, soundHover: false, preset: "lift", volume: 0.3, tilt: 17, cardWidth: 496, cardHeight: 607, smooth: true, wheelSpeed: 0.55, damping: 0.11,
}

addPropertyControls(ProjectCards, {
    items: {
        type: ControlType.Array, title: "Cards",
        control: {
            type: ControlType.Object, controls: {
                image: { type: ControlType.String, title: "Image URL" },
                kind: { type: ControlType.String, title: "Type" },
                title: { type: ControlType.String, title: "Title" },
                desc: { type: ControlType.String, title: "Description", displayTextArea: true },
                launch: { type: ControlType.String, title: "Launch" },
                role: { type: ControlType.String, title: "Role" },
                link: { type: ControlType.String, title: "Detail · Live link" },
                sections: { type: ControlType.Array, title: "Detail · Sections", control: { type: ControlType.Object, controls: { label: { type: ControlType.String, title: "Label" }, text: { type: ControlType.String, title: "Text", displayTextArea: true } } } },
                gallery: { type: ControlType.Array, title: "Detail · Images", control: { type: ControlType.String, title: "Image URL" } },
            },
        },
    },
    cardWidth: { type: ControlType.Number, title: "Card width", min: 280, max: 700, step: 10 },
    cardHeight: { type: ControlType.Number, title: "Card height (all cards)", min: 360, max: 900, step: 10 },
    panel: { type: ControlType.Color, title: "Card bg" },
    blur: { type: ControlType.Number, title: "Blur", min: 0, max: 30, step: 1 },
    dim: { type: ControlType.Number, title: "Dim opacity", min: 0, max: 1, step: 0.05 },
    scale: { type: ControlType.Number, title: "Side scale", min: 0.6, max: 1, step: 0.01 },
    tilt: { type: ControlType.Number, title: "Tilt (deg)", min: 0, max: 30, step: 1 },
    stepVh: { type: ControlType.Number, title: "Scroll per card (vh)", min: 40, max: 200, step: 10 },
    smooth: { type: ControlType.Boolean, title: "Smooth wheel" },
    wheelSpeed: { type: ControlType.Number, title: "Wheel speed", min: 0.2, max: 1, step: 0.05 },
    damping: { type: ControlType.Number, title: "Smoothing", min: 0.04, max: 0.3, step: 0.01 },
    snap: { type: ControlType.Boolean, title: "Snap to card" },
    flutter: { type: ControlType.Number, title: "Paper flutter", min: 0, max: 2.5, step: 0.1 },
    tiltHover: { type: ControlType.Number, title: "Hover tilt (deg)", min: 0, max: 25, step: 1 },
    grain: { type: ControlType.Number, title: "Grain", min: 0, max: 1, step: 0.05 },
    glare: { type: ControlType.Number, title: "Glare", min: 0, max: 1, step: 0.05 },
    intro: { type: ControlType.Boolean, title: "Load focus intro" },
    lockUntilLoaded: { type: ControlType.Boolean, title: "Lock scroll until loaded" },
    introMs: { type: ControlType.Number, title: "Intro (ms)", min: 600, max: 4000, step: 100, hidden: (q: any) => !q.intro },
    sound: { type: ControlType.Boolean, title: "Hover sound (used if no Focus frame)" },
    soundHover: { type: ControlType.Boolean, title: "Sound on hover", hidden: (q: any) => !q.sound },
    preset: { type: ControlType.Enum, title: "Fallback sound style (Focus frame's style wins)", options: ["lift", "paper", "camera", "mechanical", "soft", "digital", "shutter"], optionTitles: ["Paper lift", "Paper touch", "Camera AF", "Mechanical keys", "Soft wood", "Digital blip", "Film shutter"], hidden: (q: any) => !q.sound },
    volume: { type: ControlType.Number, title: "Volume", min: 0, max: 1, step: 0.05, hidden: (q: any) => !q.sound },
})
