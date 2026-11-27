import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

/**
 * Slides the page content in, one block after another, as soon as the title loader is gone.
 * Name the blocks "In 1", "In 2" … (any layer whose name starts with "In ") — they come in top to bottom.
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 * @framerDisableUnlink
 */
export default function ContentIn(p: { enabled: boolean; distance: number; ms: number; stagger: number; delay: number }) {
    const hideCss = p.enabled ? 'html:not([data-pf-in]) [data-framer-name^="In "]{opacity:0!important;visibility:hidden!important}' : ""
    React.useLayoutEffect(() => () => { try { document.documentElement.removeAttribute("data-pf-in") } catch (_) {} }, [])
    React.useEffect(() => {
        const root = document.documentElement
        if (RenderTarget.current() === RenderTarget.canvas || !p.enabled) { root.setAttribute("data-pf-in", "1"); return }
        const w: any = window
        const els = Array.from(document.querySelectorAll<HTMLElement>('[data-framer-name^="In "]'))
            .filter(e => !els_contains(e))
            .sort((a, b) => { const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return ra.top - rb.top || ra.left - rb.left })
        function els_contains(e: HTMLElement) { const par = e.parentElement?.closest('[data-framer-name^="In "]'); return !!par }
        if (!els.length) { root.setAttribute("data-pf-in", "1"); return }
        els.forEach(e => { e.style.translate = "0 " + p.distance + "px"; e.style.opacity = "0"; e.style.visibility = "hidden" })
        let dead = false, quiet = 0, iv = 0
        const tids: number[] = []
        const t0 = performance.now()
        const busy = () => !!w.__pfLoaderBusy || document.readyState !== "complete"
        const reveal = () => {
            root.setAttribute("data-pf-in", "1")
            els.forEach((e, i) => {
                tids.push(window.setTimeout(() => {
                    e.style.visibility = ""
                    e.style.transition = "translate " + p.ms + "ms cubic-bezier(.2,.8,.2,1), opacity " + Math.round(p.ms * 0.66) + "ms ease"
                    void e.offsetWidth
                    e.style.translate = ""; e.style.opacity = ""
                    tids.push(window.setTimeout(() => { e.style.transition = "" }, p.ms + 100))
                }, p.delay + i * p.stagger))
            })
        }
        iv = window.setInterval(() => {
            if (dead) return
            if (!busy()) quiet++; else quiet = 0
            if ((quiet >= 1 && performance.now() - t0 > 500) || performance.now() - t0 > 13000) { window.clearInterval(iv); reveal() }
        }, 100)
        return () => { dead = true; window.clearInterval(iv); tids.forEach(clearTimeout); els.forEach(e => { e.style.transition = ""; e.style.translate = ""; e.style.opacity = ""; e.style.visibility = "" }) }
    }, [p.enabled, p.distance, p.ms, p.stagger, p.delay])
    return <div aria-hidden="true" style={{ width: "100%", height: "100%", pointerEvents: "none" }}>{hideCss ? <style>{hideCss}</style> : null}</div>
}
ContentIn.defaultProps = { enabled: true, distance: 28, ms: 800, stagger: 110, delay: 150 }
addPropertyControls(ContentIn, {
    enabled: { type: ControlType.Boolean, title: "Slide in on load" },
    distance: { type: ControlType.Number, title: "Distance", min: 0, max: 120 },
    ms: { type: ControlType.Number, title: "Duration ms", min: 200, max: 2000, step: 50 },
    stagger: { type: ControlType.Number, title: "Stagger ms", min: 0, max: 400, step: 10 },
    delay: { type: ControlType.Number, title: "Delay ms", min: 0, max: 1500, step: 50 },
})
