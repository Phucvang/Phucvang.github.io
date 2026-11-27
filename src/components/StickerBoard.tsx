import * as React from "react"
import { addPropertyControls, ControlType } from "framer"
// @ts-ignore — the ORIGINAL PeelableStickers module (same peel / drag / shadow / sound), used as-is
import Stickers from "/_fc/modules/iZHsRFVZDyntm3V80zLi/RB25OQXc1nUhbNlT1RE0/PeelableStickers.js"

// StickerBoard — the original peelable stickers as their own layer. Drop one on a project card and it sticks to that card and travels with it
// (the cards come from ProjectCards; they are found in the page by class .fc-card). Pick it up again to move it elsewhere.

type PS = { design: string; label: string; subtitle: string; color: string; ink: string; material: string; width: number; x: number; y: number; mobileX: number; mobileY: number; rotation: number; wear: number; card: number; ax: number; ay: number }
const mkP = (design: string, label: string, subtitle: string, color: string, ink: string, material: string, width: number, x: number, y: number, mobileX: number, mobileY: number, rotation: number, wear: number): PS =>
    ({ design, label, subtitle, color, ink, material, width, x, y, mobileX, mobileY, rotation, wear, card: 0, ax: 50, ay: 50 })
const PS0: PS[] = [
    mkP("framer", "Framer", "", "rgb(17, 17, 17)", "rgb(255, 255, 255)", "vinyl", 74, 11, 22, 20, 14, -18, 0.06),
    mkP("figma", "Figma", "", "rgb(255, 255, 255)", "rgb(17, 17, 17)", "vinyl", 54, 22, 76, 70, 16, 17, 0.03),
    mkP("notion", "Notion", "", "rgb(255, 255, 255)", "rgb(17, 17, 17)", "paper", 55, 88, 18, 22, 84, 9, 0.13),
    mkP("react", "React", "", "rgb(97, 218, 251)", "rgb(23, 59, 75)", "vinyl", 69, 91, 66, 78, 80, -22, 0.04),
    mkP("claude", "Claude", "", "rgb(217, 119, 87)", "rgb(255, 253, 247)", "paper", 68, 7, 52, 18, 52, -10, 0.08),
    mkP("cursor", "Cursor", "", "rgb(33, 77, 231)", "rgb(255, 255, 255)", "vinyl", 58, 14, 91, 40, 91, -27, 0.1),
    mkP("asterisk", "Asterisk", "", "rgb(206, 211, 213)", "rgb(41, 50, 66)", "foil", 69, 56, 92, 52, 70, 12, 0.08),
    mkP("save", "Save", "v.03", "rgb(243, 107, 56)", "rgb(56, 37, 24)", "vinyl", 61, 82, 88, 80, 60, -12, 0.17),
    mkP("chatgpt", "ChatGPT", "", "rgb(17, 17, 17)", "rgb(255, 253, 247)", "vinyl", 55, 95, 40, 62, 20, 15, 0.035),
]

function StickerLayer(p: { list: PS[]; peel: number; sound: boolean; volume: number; radius: string }) {
    const layer = React.useRef<HTMLDivElement>(null)
    const [items, setItems] = React.useState<PS[]>(() => p.list.map(q => ({ ...q })))
    const down = React.useRef(-1)
    const clones = React.useRef<(null | HTMLElement)[]>([]) // a sticker that is stuck on a card is a real DOM child of that card
    const pending = React.useRef<(null | { card: number; u: number; v: number })[]>([])
    const trs = React.useRef<{ x: number; y: number }[]>([])
    const key = JSON.stringify(p.list)
    React.useEffect(() => {
        setItems(p.list.map(q => ({ ...q })))
        clones.current.forEach(c => c?.remove()); clones.current = []
        stickersEls().forEach(e => { e.style.visibility = ""; e.style.translate = "" })
        pending.current = p.list.map(q => (q.card > 0 ? { card: q.card - 1, u: q.ax / 100, v: q.ay / 100 } : null))
    }, [key])
    function stickersEls() { return Array.from(layer.current?.querySelectorAll<HTMLElement>('[role="button"]') || []).filter(e => /sticker/i.test(e.getAttribute("aria-label") || "")) }
    const cardsEls = () => Array.from(document.querySelectorAll<HTMLElement>(".fc-card"))

    // Stuck = the sticker is *copied into the card's own DOM* (a pixel copy of the board's canvas, same material / wear / shadow).
    // It is then part of the card: whatever the card does (slide, rotate, scale, lean toward the pointer, blur, fade) the sticker does in the very same
    // browser transform — nothing is computed or synchronised, so it cannot lag or drift. The board's own copy is hidden while it is stuck.
    const stick = (i: number, c: HTMLElement, pt: { u: number; v: number } | { x: number; y: number }) => {
        const el = stickersEls()[i]; if (!el) return false
        const cv = el.querySelector("canvas") as HTMLCanvasElement | null
        const hitSrc = el.querySelector('div[aria-hidden="true"]') as HTMLElement | null
        if (!cv || !hitSrc || !cv.width) return false
        const sheet = cv.parentElement as HTMLElement, W = el.offsetWidth
        const host = (c.querySelector(".fc-tilt") as HTMLElement) || c
        const m = document.createElement("i"); m.setAttribute("aria-hidden", "true"); m.className = "pf-stuck"
        m.style.cssText = "position:absolute;width:0;height:0;pointer-events:none;z-index:6"
        let u: number, v: number
        host.appendChild(m)
        if ("u" in pt) { u = pt.u; v = pt.v; m.style.left = u * 100 + "%"; m.style.top = v * 100 + "%" } else {
            // put the sticker's centre exactly on the drop point: first guess from the card box, then refine with the marker itself (works while the card is rotated / leaning)
            const q = c.getBoundingClientRect(), t = getComputedStyle(c).transform
            const mm = t && t !== "none" ? t.slice(t.indexOf("(") + 1, t.lastIndexOf(")")).split(",").map(Number) : [1, 0]
            const th = Math.atan2(mm[1] ?? 0, mm[0] ?? 1), sc = Math.hypot(mm[0] ?? 1, mm[1] ?? 0) || 1, co = Math.cos(-th), si = Math.sin(-th)
            const loc = (dx: number, dy: number) => ({ x: (dx * co - dy * si) / sc, y: (dx * si + dy * co) / sc })
            const l0 = loc(pt.x - (q.left + q.width / 2), pt.y - (q.top + q.height / 2))
            u = 0.5 + l0.x / c.offsetWidth; v = 0.5 + l0.y / c.offsetHeight
            for (let k = 0; k < 4; k++) {
                m.style.left = u * 100 + "%"; m.style.top = v * 100 + "%"
                const r = m.getBoundingClientRect(), e = loc(pt.x - r.left, pt.y - r.top)
                u += e.x / c.offsetWidth; v += e.y / c.offsetHeight
            }
        }
        const sq = document.createElement("div")
        sq.style.cssText = `position:absolute;left:${-W / 2}px;top:${-W / 2}px;width:${W}px;height:${W}px;pointer-events:none;transform:${sheet.style.transform || "none"}`
        const k = document.createElement("canvas"); k.width = cv.width; k.height = cv.height
        k.getContext("2d")?.drawImage(cv, 0, 0)
        k.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none"
        const hit = hitSrc.cloneNode(false) as HTMLElement; hit.style.cursor = "grab"
        sq.append(k, hit); m.appendChild(sq)
        hit.addEventListener("pointerdown", e => pickup(i, e as PointerEvent))
        el.style.visibility = "hidden"
        clones.current[i] = m
        return true
    }
    // pick up a stuck sticker: bring the board's sticker back exactly where the copy is, then hand the very same press to the board so the peel / drag is native
    const pickup = (i: number, e: PointerEvent) => {
        e.preventDefault(); e.stopPropagation()
        const m = clones.current[i], el = stickersEls()[i]; if (!m || !el) return
        const sq = m.firstElementChild as HTMLElement, r = sq.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2
        const tr = trs.current[i] || (trs.current[i] = { x: 0, y: 0 })
        const rr = el.getBoundingClientRect(), nx = rr.left + rr.width / 2 - tr.x, ny = rr.top + rr.height / 2 - tr.y
        tr.x = cx - nx; tr.y = cy - ny
        el.style.translate = `${tr.x.toFixed(2)}px ${tr.y.toFixed(2)}px`; el.style.visibility = ""
        m.remove(); clones.current[i] = null
        const hit = el.querySelector('div[aria-hidden="true"]') as HTMLElement | null
        hit?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: e.isPrimary, button: e.button, buttons: e.buttons || 1, pressure: e.pressure || 0.5 }))
        window.setTimeout(() => { // safety net: if the board did not take the press, drag the sticker ourselves so it can still be moved and re-stuck
            if (el.getAttribute("aria-pressed") === "true") return
            const sx = e.clientX, sy = e.clientY, bx = tr.x, by = tr.y
            down.current = i
            const mv = (ev: PointerEvent) => { tr.x = bx + ev.clientX - sx; tr.y = by + ev.clientY - sy; el.style.translate = `${tr.x.toFixed(2)}px ${tr.y.toFixed(2)}px` }
            const fin = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", fin); window.removeEventListener("pointercancel", fin); down.current = -1; window.setTimeout(() => evalDrop(i), 60) }
            window.addEventListener("pointermove", mv); window.addEventListener("pointerup", fin); window.addEventListener("pointercancel", fin)
        }, 70)
    }
    const evalDrop = (i: number) => {
        const b = stickersEls()[i], cs = cardsEls(); if (!b || !cs.length) return
        const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2
        // real hit test (respects rotation + stacking) — the old bounding-box test could pick a rotated side card whose box only overlapped the point
        const top = document.elementsFromPoint(cx, cy).map(e => (e as HTMLElement).closest?.(".fc-card") as HTMLElement | null).find(Boolean) || null
        let hit = top ? cs.indexOf(top) : -1
        // only the card in focus accepts stickers; blurred side cards don't (z = 100 - 10·|offset|, focused ≥ 95)
        if (hit >= 0 && (+cs[hit].style.zIndex || 0) < 95) hit = -1
        if (hit >= 0) stick(i, cs[hit], { x: cx, y: cy })
    }
    React.useEffect(() => {
        const el = layer.current; if (!el) return
        const pd = (e: PointerEvent) => {
            const b = (e.target as HTMLElement).closest?.('[role="button"]') as HTMLElement | null; if (!b) return
            const i = stickersEls().indexOf(b); if (i >= 0) down.current = i
        }
        const up = () => {
            const i = down.current; if (i < 0) return
            down.current = -1
            window.setTimeout(() => evalDrop(i), 220) // after the board has finished its own drop / settle
        }
        el.addEventListener("pointerdown", pd, true); window.addEventListener("pointerup", up, true); window.addEventListener("pointercancel", up, true)
        // stickers that the panel says are stuck on a card: stick them as soon as the board has drawn them and the cards exist
        let iv = 0
        if (pending.current.some(Boolean)) {
            iv = window.setInterval(() => {
                if (!pending.current.some(Boolean)) { clearInterval(iv); iv = 0; return }
                const cs = cardsEls(), els = stickersEls()
                pending.current.forEach((q, i) => {
                    if (!q || !cs[q.card] || !els[i]) return
                    const cv = els[i].querySelector("canvas") as HTMLCanvasElement | null
                    if (cv && cv.style.opacity === "1" && stick(i, cs[q.card], { u: q.u, v: q.v })) pending.current[i] = null
                })
            }, 250)
        }
        return () => { clearInterval(iv); el.removeEventListener("pointerdown", pd, true); window.removeEventListener("pointerup", up, true); window.removeEventListener("pointercancel", up, true); clones.current.forEach(c => c?.remove()) }
    }, [])
    return (
        <div ref={layer} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
            <Stickers stickers={items} background="rgba(255,255,255,0)" showDots={false} dots="rgb(189, 184, 170)" radius={p.radius} peel={p.peel} sound={p.sound} volume={p.volume} showControls={false} style={{ width: "100%", height: "100%", pointerEvents: "none", background: "transparent" }} />
        </div>
    )
}

/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 */
export default function StickerBoard(p: { stickers: PS[]; peel: number; sound: boolean; volume: number }) {
    const root = React.useRef<HTMLDivElement>(null)
    React.useEffect(() => {
        // sits on top of the cards: only the stickers' own hit areas take the pointer
        let host: HTMLElement | null = root.current
        while (host && host.parentElement && !host.hasAttribute("data-framer-name")) host = host.parentElement
        const prev = host ? host.style.pointerEvents : ""
        if (host) host.style.pointerEvents = "none"
        return () => { if (host) host.style.pointerEvents = prev }
    }, [])
    // pf-decor: the sticker images are decorative, so screen readers and SEO tools should skip them (alt="")
    React.useEffect(() => {
        const el = root.current; if (!el) return
        const mark = () => el.querySelectorAll<HTMLImageElement>("img:not([alt])").forEach(i => { i.setAttribute("alt", ""); i.setAttribute("aria-hidden", "true") })
        mark()
        const mo = new MutationObserver(mark)
        mo.observe(el, { childList: true, subtree: true })
        return () => mo.disconnect()
    }, [])
    // sound follows the site's AUDIO toggle (the original sticker module has its own audio and does not look at it); default is OFF
    const [muted, setMuted] = React.useState(true)
    React.useEffect(() => {
        const w: any = window
        const sync = () => setMuted(w.__pfMuted !== false)
        sync(); window.addEventListener("pf-mute", sync)
        return () => { window.removeEventListener("pf-mute", sync) }
    }, [])
    // load: every sticker (on the board and the ones stuck on cards) stays hidden until the cards and the focus frame are in, then they pop on one after another
    React.useLayoutEffect(() => () => { try { document.documentElement.removeAttribute("data-pf-stk-go") } catch (_) {} }, [])
    React.useEffect(() => {
        const w: any = window
        if (typeof window === "undefined") return
        const root_ = document.documentElement
        let timer = 0, dead = false, tids: number[] = []
        const t0 = performance.now()
        const targets = () => Array.from(document.querySelectorAll<HTMLElement>('.pf-stuck, [role="button"][aria-label*="ticker" i]'))
        const poll = () => {
            if (dead) return
            const B = w.__pfFocus
            if ((!w.__pfLoaderBusy && (!B || B.intro >= 0.45)) || performance.now() - t0 > 12000) {
                const list = targets()
                list.forEach(k => { k.style.opacity = "0"; k.style.scale = "0.6" })
                root_.setAttribute("data-pf-stk-go", "1")
                list.forEach((k, i) => {
                    tids.push(window.setTimeout(() => {
                        k.style.transition = "opacity .25s ease, scale .4s cubic-bezier(.2,1.6,.4,1)"
                        k.style.opacity = ""; k.style.scale = ""
                        tids.push(window.setTimeout(() => { k.style.transition = "" }, 700))
                    }, 40 + i * 70))
                })
                return
            }
            timer = window.setTimeout(poll, 60)
        }
        timer = window.setTimeout(poll, 120)
        return () => { dead = true; window.clearTimeout(timer); tids.forEach(clearTimeout) }
    }, [])
    return (
        <div ref={root} style={{ width: "100%", height: "100%", minHeight: "100vh", position: "relative", pointerEvents: "none" }}>
            <style>{'html:not([data-pf-stk-go]) .pf-stuck, html:not([data-pf-stk-go]) [role="button"][aria-label*="ticker" i]{opacity:0!important}'}</style>
            <StickerLayer list={p.stickers && p.stickers.length ? p.stickers : PS0} peel={p.peel} sound={p.sound && !muted} volume={p.volume} radius="24px" />
        </div>
    )
}

StickerBoard.defaultProps = { stickers: PS0, peel: 0.2, sound: true, volume: 0.8 }

addPropertyControls(StickerBoard, {
    stickers: {
        type: ControlType.Array, title: "Stickers", maxCount: 10,
        control: {
            type: ControlType.Object,
            controls: {
                design: { type: ControlType.Enum, title: "Artwork", options: ["framer", "figma", "notion", "react", "claude", "cursor", "asterisk", "save", "chatgpt"], optionTitles: ["Framer", "Figma", "Notion", "React", "Claude", "Cursor", "Asterisk", "Save", "ChatGPT"] },
                label: { type: ControlType.String, title: "Label" },
                subtitle: { type: ControlType.String, title: "Subtitle" },
                color: { type: ControlType.Color, title: "Color" },
                ink: { type: ControlType.Color, title: "Ink" },
                material: { type: ControlType.Enum, title: "Material", options: ["vinyl", "paper", "foil"], optionTitles: ["Vinyl", "Paper", "Foil"] },
                width: { type: ControlType.Number, title: "Size", min: 24, max: 400, step: 1, unit: "px" },
                x: { type: ControlType.Number, title: "X", min: 0, max: 100, step: 1, unit: "%" },
                y: { type: ControlType.Number, title: "Y", min: 0, max: 100, step: 1, unit: "%" },
                mobileX: { type: ControlType.Number, title: "X mobile", min: 0, max: 100, step: 1, unit: "%" },
                mobileY: { type: ControlType.Number, title: "Y mobile", min: 0, max: 100, step: 1, unit: "%" },
                rotation: { type: ControlType.Number, title: "Rotation", min: -180, max: 180, step: 1, unit: "°" },
                wear: { type: ControlType.Number, title: "Wear", min: 0, max: 1, step: 0.01 },
                card: { type: ControlType.Number, title: "Stuck on card #", min: 0, max: 20, step: 1, displayStepper: true },
                ax: { type: ControlType.Number, title: "On-card X", min: 0, max: 100, step: 1, unit: "%", hidden: (q: any) => !q.card },
                ay: { type: ControlType.Number, title: "On-card Y", min: 0, max: 100, step: 1, unit: "%", hidden: (q: any) => !q.card },
            },
        },
    },
    peel: { type: ControlType.Number, title: "Peel", min: 0, max: 1, step: 0.05 },
    sound: { type: ControlType.Boolean, title: "Sound" },
    volume: { type: ControlType.Number, title: "Volume", min: 0, max: 1, step: 0.05, hidden: (q: any) => !q.sound },
})
