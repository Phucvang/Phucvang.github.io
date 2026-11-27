import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

// DetailTrigger — invisible helper. It does NOT draw anything: the project page is ordinary Framer layers.
// It only opens / closes the native frame named "Project detail" (slide from the right) when a focused project card is clicked.
// Layer names it looks for (rename them here if you rename the layers):
//   "Project detail" = the panel frame      "Close tab" = click closes      "Prev" / "Next" = change project      "Project pages" = the CMS list (one page per project, same order as the cards)
// On the canvas it does nothing, so you can design the panel in its open position.
const q = (name: string, root: ParentNode = document) => root.querySelector<HTMLElement>(`[data-framer-name="${name}"]`)

export default function DetailTrigger(p: { panel: string; close: string; prev: string; next: string; pages: string; ms: number; sidebar: number }) {
    React.useEffect(() => {
        if (RenderTarget.current() === RenderTarget.canvas) return
        let list: any[] = [], idx = 0, open = false
        const panel = () => q(p.panel)
        const setPages = () => {
            const pn = panel(); const host = pn && q(p.pages, pn); if (!host || !list.length) return
            // the repeated items = the shallowest descendant that has exactly N children
            let level: HTMLElement[] = [host], items: HTMLElement[] = []
            for (let d = 0; d < 6 && !items.length; d++) { const nxt: HTMLElement[] = []; for (const e of level) { if (e.children.length === list.length) { items = Array.from(e.children) as HTMLElement[]; break } nxt.push(...(Array.from(e.children) as HTMLElement[])) } level = nxt }
            items.forEach((el, i) => { el.style.display = i === idx ? "" : "none" })
        }
        // The panel sits OFF-SCREEN by design (Right = a large negative px value); opening slides it left until its right edge meets the screen edge.
        let tx = 0
        const style = (on: boolean, instant = false) => {
            const pn = panel(); if (!pn) return
            const tr = `transform ${p.ms}ms cubic-bezier(.77,0,.18,1)`
            pn.style.transition = instant ? "none" : on ? `${tr}, visibility 0s` : `${tr}, visibility 0s linear ${p.ms}ms`
            const r = pn.getBoundingClientRect(), baseLeft = r.left - tx   // natural (off-screen) left edge
            tx = on ? window.innerWidth - r.width - baseLeft : 0
            pn.style.transform = `translateX(${tx}px)`
            pn.style.visibility = on ? "visible" : "hidden"
            if (on) pn.setAttribute("data-pf-open", ""); else pn.removeAttribute("data-pf-open")
            pn.style.willChange = "transform"; pn.style.pointerEvents = on ? "auto" : "none"; pn.style.zIndex = "2147483000"
            ;(pn as any).inert = !on
        }
        const closeIt = () => { if (!open) return; open = false; (window as any).__pfDetailOpen = false; style(false) }
        const openIt = (e: any) => {
            list = e.detail.items || [e.detail.item]; idx = e.detail.index || 0; open = true; (window as any).__pfDetailOpen = true
            const pn = panel(); if (!pn) return
            resetScroll(pn)
            setPages(); requestAnimationFrame(() => requestAnimationFrame(() => style(true))); (window as any).__pfBlip?.()
        }
        const resetScroll = (pn: HTMLElement) => { pn.scrollTop = 0; pn.querySelectorAll<HTMLElement>("*").forEach(e => { if (e.scrollTop > 0) e.scrollTop = 0 }) }
        const step = (d: number) => { if (list.length < 2) return; idx = (idx + d + list.length) % list.length; setPages(); const pn = panel(); if (pn) resetScroll(pn); (window as any).__pfBlip?.() }
        const click = (ev: MouseEvent) => {
            if (!open) return
            const t = ev.target as HTMLElement
            const under = (document.elementsFromPoint?.(ev.clientX, ev.clientY) || []) as HTMLElement[]
            const hit = (n: string) => t.closest?.(`[data-framer-name="${n}"]`) || under.find(e => e.closest?.(`[data-framer-name="${n}"]`))
            if (hit(p.close)) return closeIt()
            if (hit(p.prev)) return step(-1)
            if (hit(p.next)) return step(1)
            if (!hit(p.panel) && window.innerWidth >= 810 && ev.clientX < Math.max(p.sidebar, window.innerWidth * 0.22)) closeIt() // click on the sidebar area
        }
        const key = (ev: KeyboardEvent) => { if (ev.key === "Escape") closeIt() }
        // hide the panel at load (it is shown open on the canvas for editing). Layout/scroll of the panel is whatever you drew; make it scrollable (Overflow: scroll) if the page is taller.
        const hide = () => { const pn = panel(); if (pn) { style(false, true); return true } return false }
        let tries = 0; const iv = window.setInterval(() => { if (hide() || ++tries > 40) window.clearInterval(iv) }, 150)
        window.addEventListener("pf-open-project", openIt); window.addEventListener("click", click, true); window.addEventListener("keydown", key)
        return () => { window.clearInterval(iv); window.removeEventListener("pf-open-project", openIt); window.removeEventListener("click", click, true); window.removeEventListener("keydown", key); (window as any).__pfDetailOpen = false }
    }, [p.panel, p.close, p.prev, p.next, p.pages, p.ms, p.sidebar])
    if (RenderTarget.current() === RenderTarget.canvas) return <div style={{ font: '500 11px "JetBrains Mono", monospace', padding: "6px 10px", background: "#FE5000", color: "#fff", borderRadius: 6, whiteSpace: "nowrap" }}>♪ DETAIL TRIGGER · opens "{p.panel}"</div>
    // phone + tablet: only the outer "Scroll" frame scrolls. The inner "Images" frame keeps desktop's own scroller, which made touch scrolling stutter.
    const css = `@media (max-width:1439.98px){[data-framer-name="${p.panel}"] [data-framer-name="Images"]{overflow:visible!important;height:auto!important;max-height:none!important}[data-framer-name="${p.panel}"] [data-framer-name="Scroll"]{-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y}}`
    return <style dangerouslySetInnerHTML={{ __html: css }} />
}
DetailTrigger.defaultProps = { panel: "Project detail", close: "Close tab", prev: "Prev", next: "Next", pages: "Project pages", ms: 650, sidebar: 316 }
addPropertyControls(DetailTrigger, {
    panel: { type: ControlType.String, title: "Panel layer name" },
    close: { type: ControlType.String, title: "Close layer name" },
    prev: { type: ControlType.String, title: "Prev layer name" },
    next: { type: ControlType.String, title: "Next layer name" },
    pages: { type: ControlType.String, title: "Pages list name" },
    ms: { type: ControlType.Number, title: "Slide (ms)", min: 200, max: 1500, step: 50 },
    sidebar: { type: ControlType.Number, title: "Sidebar width", min: 160, max: 520, step: 2 },
})
