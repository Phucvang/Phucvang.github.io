import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

// HoverFocus — hovering any link / menu item / button draws the camera focus frame around it, like the focus frame on the cards:
// four corner brackets start wide and grey ("hunting"), then snap tight and turn orange with a small bounce ("locked").
// Invisible helper: place one instance anywhere on the page. Skips the project cards and stickers. Respects touch (off) and reduced motion.
const clickable = (el: Element | null): HTMLElement | null => {
    for (let i = 0; el && i < 8; i++, el = el.parentElement) {
        if (el.closest(".fc-stage,.fc-card,.pd-wrap,[data-pf-lab-layer]")) return null
        if (el.closest('[aria-current="true"]')) return null   // the selected gallery thumbnail already has its own focus frame — no hover frame on it (checked on ancestors too, the target is usually the <img>)
        const t = el.tagName
        if (t === "A" || t === "BUTTON" || el.getAttribute("role") === "link" || el.getAttribute("role") === "switch") return el as HTMLElement
        if (el instanceof HTMLElement && getComputedStyle(el).cursor === "pointer") return el
    }
    return null
}

// largest padding a frame may have around `el` without touching its nearest neighbour (so neighbouring frames never overlap)
const roomAround = (el: HTMLElement, others: HTMLElement[]): number => {
    const a = el.getBoundingClientRect(); let gap = 1e9
    for (const o of others) {
        if (o === el || o.contains(el) || el.contains(o)) continue
        const b = o.getBoundingClientRect()
        const dx = Math.max(0, a.left - b.right, b.left - a.right), dy = Math.max(0, a.top - b.bottom, b.top - a.bottom)
        gap = Math.min(gap, Math.hypot(dx, dy))
    }
    return Math.max(0, Math.floor(gap / 2) - 1)
}
const okRect = (el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    if (r.width < 8 || r.height < 8 || r.width > innerWidth * 0.5 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false
    const cs = getComputedStyle(el); return !(cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0)
}
const targets = (): HTMLElement[] => {
    const out: HTMLElement[] = []
    const skip = (el: Element) => !!el.closest(".fc-stage,.fc-card,.pd-wrap,.pf-hi,.pf-hf,.pf-slide-pending,script,style,noscript,[data-framer-name='Strip'], [data-framer-name='Meta'], [data-framer-name='Meta'] *,[data-framer-name='Project detail'],[data-framer-name='Project data (CMS)']")
    // 1) every piece of TEXT (leaf text containers)
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.nodeValue || "").trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT })
    const seen = new Set<HTMLElement>()
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        let el = n.parentElement as HTMLElement | null; if (!el || skip(el)) continue
        for (let i = 0; i < 3 && el.parentElement && (el.parentElement.textContent || "").trim() === (el.textContent || "").trim() && el.parentElement !== document.body; i++) el = el.parentElement
        if (!seen.has(el) && okRect(el)) { seen.add(el); out.push(el) }
    }
    // 2) clickable things without text (logo, icons)
    document.querySelectorAll<HTMLElement>("a,button,[role=link],[role=switch],[data-framer-name]").forEach(el => {
        if (skip(el) || !okRect(el)) return
        const cs = getComputedStyle(el)
        if (!(el.tagName === "A" || el.tagName === "BUTTON" || el.getAttribute("role") === "link" || cs.cursor === "pointer")) return
        if (out.some(o => o.contains(el) || el.contains(o))) return
        out.push(el)
    })
    return out.sort((x, y) => { const ra = x.getBoundingClientRect(), rb = y.getBoundingClientRect(); return Math.abs(ra.top - rb.top) > 6 ? ra.top - rb.top : ra.left - rb.left }).slice(0, 48)
}

export default function HoverFocus(p: { textLag: number; textFade: number; introMaxMs: number; jitter: number; screenBlur: number; elementBlur: number; intro: boolean; introScreen: boolean; introElements: boolean; introDelay: number; stagger: number; screenInset: number; enabled: boolean; color: string; huntColor: string; pad: number; huntPad: number; arm: number; thick: number; ms: number; bounce: boolean }) {
    React.useEffect(() => {
        if (!p.enabled || RenderTarget.current() === RenderTarget.canvas) return
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        const box = document.createElement("div")
        box.setAttribute("aria-hidden", "true")
        box.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:2147483600;opacity:0"
        const corners = ["tl", "tr", "bl", "br"].map(k => { const c = document.createElement("i"); c.dataset.k = k; box.appendChild(c); return c })
        const st = document.createElement("style")
        st.textContent = `.pf-hf i{position:absolute;width:${p.arm}px;height:${p.arm}px;border:0 solid var(--c);transition:border-color .12s linear}
.pf-hf i[data-k=tl]{left:0;top:0;border-left-width:${p.thick}px;border-top-width:${p.thick}px}
.pf-hf i[data-k=tr]{right:0;top:0;border-right-width:${p.thick}px;border-top-width:${p.thick}px}
.pf-hf i[data-k=bl]{left:0;bottom:0;border-left-width:${p.thick}px;border-bottom-width:${p.thick}px}
.pf-hf i[data-k=br]{right:0;bottom:0;border-right-width:${p.thick}px;border-bottom-width:${p.thick}px}`
        box.className = "pf-hf"; document.head.appendChild(st); document.body.appendChild(box)
        let cur: HTMLElement | null = null, raf = 0, snapT = 0, list: HTMLElement[] = [], listAt = 0, curPad = p.pad, curHunt = p.huntPad
        const place = (padv: number, anim: string) => {
            if (!cur) return
            const r = cur.getBoundingClientRect()
            box.style.transition = anim
            box.style.transform = `translate(${r.left - padv}px,${r.top - padv}px)`
            box.style.width = r.width + padv * 2 + "px"; box.style.height = r.height + padv * 2 + "px"
        }
        const follow = () => { if (cur && cur.closest('[aria-current="true"]')) { hide(); return } if (cur) { const r = cur.getBoundingClientRect(); if (box.dataset.l !== "0") { box.style.transform = `translate(${r.left - curPad}px,${r.top - curPad}px)`; box.style.width = r.width + curPad * 2 + "px"; box.style.height = r.height + curPad * 2 + "px" } raf = requestAnimationFrame(follow) } }
        const show = (el: HTMLElement) => {
            cur = el; window.clearTimeout(snapT); cancelAnimationFrame(raf)
            box.style.setProperty("--c", p.huntColor); box.dataset.l = "0"
            if (reduce) { box.style.opacity = "1"; box.style.setProperty("--c", p.color); place(curPad, "none"); box.dataset.l = "1"; raf = requestAnimationFrame(follow); return }
            // 1) hunting: wide + grey, appears instantly
            box.style.opacity = "0"; place(curHunt, "none"); void box.offsetWidth
            box.style.opacity = "1"
            // 2) lock: tighten with overshoot, turn orange
            snapT = window.setTimeout(() => {
                box.style.setProperty("--c", p.color)
                place(curPad, `transform ${p.ms}ms ${p.bounce ? "cubic-bezier(.34,1.7,.5,1)" : "cubic-bezier(.2,.8,.2,1)"}, width ${p.ms}ms ${p.bounce ? "cubic-bezier(.34,1.7,.5,1)" : "cubic-bezier(.2,.8,.2,1)"}, height ${p.ms}ms ${p.bounce ? "cubic-bezier(.34,1.7,.5,1)" : "cubic-bezier(.2,.8,.2,1)"}, opacity .1s`)
                window.setTimeout(() => { box.dataset.l = "1"; raf = requestAnimationFrame(follow) }, p.ms)
            }, 90)
        }
        const hide = () => { cur = null; window.clearTimeout(snapT); cancelAnimationFrame(raf); box.style.transition = "opacity .14s"; box.style.opacity = "0" }
        const over = (e: PointerEvent) => {
            if (e.pointerType === "touch") return
            if ((window as any).__pfIntroBusy) { if (cur) hide(); return }   // the load sequence owns the frame
            const el = clickable(e.target as Element)
            if (el === cur) return
            if (el) { const now = performance.now(); if (now - listAt > 1500) { list = targets(); listAt = now } const cap = roomAround(el, list); curPad = Math.max(1, Math.min(p.pad, cap)); curHunt = Math.max(curPad + 1, Math.min(p.huntPad, cap + 2)); show(el) } else hide()
        }
        const out = (e: PointerEvent) => { if (!e.relatedTarget) hide() }
        const recheck = () => { if (cur && cur.closest('[aria-current="true"]')) hide() }
        window.addEventListener("pointerover", over, true); window.addEventListener("pointerout", out, true); window.addEventListener("blur", hide)
        window.addEventListener("click", recheck, true); window.addEventListener("pointerup", recheck, true)
        return () => { window.removeEventListener("pointerover", over, true); window.removeEventListener("pointerout", out, true); window.removeEventListener("blur", hide); window.removeEventListener("click", recheck, true); window.removeEventListener("pointerup", recheck, true); cancelAnimationFrame(raf); window.clearTimeout(snapT); box.remove(); st.remove() }
    }, [p.enabled, p.color, p.huntColor, p.pad, p.huntPad, p.arm, p.thick, p.ms, p.bounce])
    // ---- page-load intro: 1) full-screen focus frame hunts then locks, 2) every clickable element gets its own frame in sequence
    React.useEffect(() => {
        if (!p.intro || RenderTarget.current() === RenderTarget.canvas) return
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
        const timers: number[] = [], made: HTMLElement[] = []
        ;(window as any).__pfIntroBusy = true                                   // Project cards ignore wheel / touch / keys while this is true
        timers.push(window.setTimeout(() => { (window as any).__pfIntroBusy = false }, 12000))   // safety: never lock longer than 12 s
        const st = document.createElement("style")
        st.textContent = `.pf-hi{position:fixed;left:0;top:0;pointer-events:none;z-index:2147483600;opacity:0}.pf-hi i{position:absolute;width:${p.arm * 2}px;height:${p.arm * 2}px;border:0 solid var(--c);transition:border-color .12s linear}
.pf-hi.t i{width:${p.arm}px;height:${p.arm}px}.pf-hi i:nth-child(1){left:0;top:0;border-left-width:${p.thick}px;border-top-width:${p.thick}px}.pf-hi i:nth-child(2){right:0;top:0;border-right-width:${p.thick}px;border-top-width:${p.thick}px}
.pf-hi i:nth-child(3){left:0;bottom:0;border-left-width:${p.thick}px;border-bottom-width:${p.thick}px}.pf-hi i:nth-child(4){right:0;bottom:0;border-right-width:${p.thick}px;border-bottom-width:${p.thick}px}
.pf-hi s{position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;opacity:.9}.pf-hi s:before,.pf-hi s:after{content:"";position:absolute;background:var(--c)}.pf-hi s:before{left:8px;top:0;width:2px;height:18px}.pf-hi s:after{left:0;top:8px;width:18px;height:2px}`
        document.head.appendChild(st)
        const frame = (plus: boolean) => { const b = document.createElement("div"); b.className = plus ? "pf-hi" : "pf-hi t"; b.innerHTML = "<i></i><i></i><i></i><i></i>" + (plus ? "<s></s>" : ""); document.body.appendChild(b); made.push(b); return b }
        const set = (b: HTMLElement, l: number, t: number, w: number, h: number, anim: string) => { b.style.transition = anim; b.style.transform = `translate(${l}px,${t}px)`; b.style.width = w + "px"; b.style.height = h + "px" }
        const ease = p.bounce ? "cubic-bezier(.34,1.7,.5,1)" : "cubic-bezier(.2,.8,.2,1)"
        const run = (b: HTMLElement, r: { l: number; t: number; w: number; h: number }, hunt: number, pad: number, hold: number, done?: () => void) => {
            b.style.setProperty("--c", p.huntColor); b.style.opacity = "0"
            set(b, r.l - hunt, r.t - hunt, r.w + hunt * 2, r.h + hunt * 2, "none"); void b.offsetWidth; b.style.opacity = "1"
            timers.push(window.setTimeout(() => {
                b.style.setProperty("--c", p.color)
                set(b, r.l - pad, r.t - pad, r.w + pad * 2, r.h + pad * 2, `transform ${p.ms}ms ${ease}, width ${p.ms}ms ${ease}, height ${p.ms}ms ${ease}`)
                timers.push(window.setTimeout(() => { b.style.transition = "opacity .35s"; b.style.opacity = "0"; timers.push(window.setTimeout(() => { b.remove(); done && done() }, 380)) }, p.ms + hold))
            }, 110))
        }
        // blur: a full-screen backdrop-blur veil that clears as the screen frame locks, then each element starts blurred and sharpens when its own frame locks
        let veil: HTMLElement | null = null
        const makeVeil = () => {
            if (!(p.screenBlur > 0 && p.introScreen) || veil) return
            veil = document.createElement("div"); veil.setAttribute("aria-hidden", "true")
            veil.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:2147483590;backdrop-filter:blur(${p.screenBlur}px);-webkit-backdrop-filter:blur(${p.screenBlur}px)`
            document.body.appendChild(veil); made.push(veil)
        }
        if (!(window as any).__pfLoaderBusy) makeVeil()
        const clearVeil = () => { if (!veil) return; const v = veil; veil = null; const t = `${p.ms + 260}ms ease`; v.style.transition = `backdrop-filter ${t}, -webkit-backdrop-filter ${t}, opacity ${t}`; v.style.backdropFilter = "blur(0px)"; (v.style as any).webkitBackdropFilter = "blur(0px)"; v.style.opacity = "0"; timers.push(window.setTimeout(() => v.remove(), p.ms + 320)) }
        // text is hidden (opacity 0) until the focus frame reaches it; it then fades in 0 -> 100 one small beat AFTER the frame locks (and sharpens if element blur is on)
        const prev = new Map<HTMLElement, { o: string; f: string; t: string }>()
        const hideText = (el: HTMLElement) => { if (!prev.has(el)) prev.set(el, { o: el.style.opacity, f: el.style.filter, t: el.style.transition }); el.style.transition = "none"; el.style.opacity = "0"; if (p.elementBlur > 0) el.style.filter = `blur(${p.elementBlur}px)` }
        const sharpen = (el: HTMLElement) => {
            const o = prev.get(el); const t = `opacity ${p.textFade}ms ease, filter ${p.textFade}ms ease`
            el.style.transition = t; el.style.opacity = o && o.o ? o.o : "1"; el.style.filter = "blur(0px)"
            timers.push(window.setTimeout(() => { el.style.opacity = o ? o.o : ""; el.style.filter = o ? o.f : ""; el.style.transition = o ? o.t : ""; prev.delete(el) }, p.textFade + 60))
        }
        const start = () => {
            let t0 = 0
            const els = p.introElements ? targets() : []
            els.forEach(hideText)
            if (p.introScreen) {
                const b = frame(true), W = innerWidth, H = innerHeight, ins = p.screenInset
                run(b, { l: ins, t: ins, w: W - ins * 2, h: H - ins * 2 }, Math.max(W, H) * 0.12, 0, 90)
                timers.push(window.setTimeout(clearVeil, 110))
                t0 = 110 + p.ms + 90 + 380 - 330
            } else clearVeil()
            // every element loads at the same time with its own frame (grey -> orange, one frame per element); each starts a little earlier or later (random within the spread)
            const finish = () => { (window as any).__pfIntroBusy = false }
            if (!p.introElements || !els.length) { timers.push(window.setTimeout(finish, t0 + 600)); return }
            const room = new Map<HTMLElement, number>(); els.forEach(el => room.set(el, roomAround(el, els)))
            els.forEach(el => timers.push(window.setTimeout(() => {
                const r = el.getBoundingClientRect(); if (r.width < 4) return
                timers.push(window.setTimeout(() => sharpen(el), 110 + p.textLag))
                const cap = room.get(el) ?? 99, pad = Math.max(1, Math.min(p.pad, cap)), hunt = Math.max(pad + 1, Math.min(p.huntPad, cap + 2))
                run(frame(false), { l: r.left, t: r.top, w: r.width, h: r.height }, hunt, pad, 120)
            }, t0 + (Math.max(0, Math.min(1, el.getBoundingClientRect().top / Math.max(1, innerHeight))) * p.introMaxMs) + Math.random() * 40)))   // top of the screen first, bottom last
            timers.push(window.setTimeout(finish, t0 + p.introMaxMs + 110 + p.ms + 120 + 400))
        }
        const go = () => timers.push(window.setTimeout(() => { makeVeil(); start() }, p.introDelay))
        const afterLoader = () => { if ((window as any).__pfLoaderBusy) window.addEventListener("pf-loader-done", go, { once: true }); else go() }
        if (document.readyState === "complete") afterLoader(); else window.addEventListener("load", afterLoader, { once: true })
        return () => { (window as any).__pfIntroBusy = false; timers.forEach(clearTimeout); prev.forEach((o, el) => { el.style.opacity = o.o; el.style.filter = o.f; el.style.transition = o.t }); made.forEach(m => m.remove()); st.remove(); window.removeEventListener("load", afterLoader); window.removeEventListener("pf-loader-done", go); document.querySelectorAll<HTMLElement>('[style*="blur("]').forEach(e => { if (!e.closest(".fc-stage")) { e.style.filter = ""; e.style.transition = "" } }) }
    }, [p.textLag, p.textFade, p.introMaxMs, p.jitter, p.screenBlur, p.elementBlur, p.intro, p.introScreen, p.introElements, p.introDelay, p.stagger, p.screenInset, p.color, p.huntColor, p.pad, p.huntPad, p.arm, p.thick, p.ms, p.bounce])
    if (RenderTarget.current() === RenderTarget.canvas) return <div style={{ font: '500 11px "JetBrains Mono", monospace', padding: "6px 10px", background: "#FE5000", color: "#fff", borderRadius: 6, whiteSpace: "nowrap" }}>⌜⌟ HOVER FOCUS · {p.enabled ? "on" : "off"}</div>
    return null
}
HoverFocus.defaultProps = { textLag: 160, textFade: 450, introMaxMs: 1000, jitter: 500, screenBlur: 0, elementBlur: 6, intro: true, introScreen: false, introElements: true, introDelay: 120, stagger: 30, screenInset: 24, enabled: true, color: "#FE5000", huntColor: "#A1A1A1", pad: 4, huntPad: 10, arm: 7, thick: 2, ms: 260, bounce: true }
addPropertyControls(HoverFocus, {
    intro: { type: ControlType.Boolean, title: "Load intro" },
    textLag: { type: ControlType.Number, title: "Text appears after frame (ms)", min: 0, max: 800, step: 20, hidden: (q: any) => !q.intro },
    textFade: { type: ControlType.Number, title: "Text fade 0→100 (ms)", min: 100, max: 1500, step: 50, hidden: (q: any) => !q.intro },
    introMaxMs: { type: ControlType.Number, title: "Sweep top → bottom (ms)", min: 0, max: 3000, step: 50, hidden: (q: any) => !q.intro },
    jitter: { type: ControlType.Number, title: "Random pause per element (ms)", min: 0, max: 2000, step: 50, hidden: (q: any) => !q.intro },
    screenBlur: { type: ControlType.Number, title: "Screen blur (px)", min: 0, max: 40, step: 1, hidden: (q: any) => !q.intro },
    elementBlur: { type: ControlType.Number, title: "Element blur (px)", min: 0, max: 20, step: 1, hidden: (q: any) => !q.intro },
    introScreen: { type: ControlType.Boolean, title: "Full-screen frame", hidden: (q: any) => !q.intro },
    introElements: { type: ControlType.Boolean, title: "Per-element frames", hidden: (q: any) => !q.intro },
    introDelay: { type: ControlType.Number, title: "Start delay (ms)", min: 0, max: 3000, step: 50, hidden: (q: any) => !q.intro },
    stagger: { type: ControlType.Number, title: "Between elements (ms)", min: 20, max: 300, step: 10, hidden: (q: any) => !q.intro },
    screenInset: { type: ControlType.Number, title: "Screen frame inset", min: 0, max: 80, step: 2, hidden: (q: any) => !q.intro },
    enabled: { type: ControlType.Boolean, title: "Hover focus" },
    color: { type: ControlType.Color, title: "Locked color" },
    huntColor: { type: ControlType.Color, title: "Hunting color" },
    pad: { type: ControlType.Number, title: "Gap (locked)", min: 0, max: 20, step: 1 },
    huntPad: { type: ControlType.Number, title: "Gap (hunting)", min: 4, max: 40, step: 1 },
    arm: { type: ControlType.Number, title: "Corner size (text frames)", min: 3, max: 20, step: 1 },
    thick: { type: ControlType.Number, title: "Line thickness", min: 1, max: 4, step: 1 },
    ms: { type: ControlType.Number, title: "Snap (ms)", min: 120, max: 800, step: 20 },
    bounce: { type: ControlType.Boolean, title: "Bounce" },
})
