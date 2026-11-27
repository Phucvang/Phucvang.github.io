import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

// NavSlide — lives inside the Navbar component. On every page the header column and the social links wait for the page's own load sequence
// (load screen / card or gallery intro / hover-focus intro), then slide in from the sides: same easing and timing as the ruler on the Works page.
/**
 * @framerSupportedLayoutWidth fixed
 * @framerSupportedLayoutHeight fixed
 */
export default function NavSlide(p: { enabled: boolean; distance: number; ms: number; delay: number; stagger: number }) {
    const ref = React.useRef<HTMLDivElement>(null)
    const hideCss = p.enabled ? 'html:not([data-pf-nav]) [data-framer-name="Header"] [data-framer-name="Logo link"],html:not([data-pf-nav]) [data-framer-name="Header"] [data-framer-name="Menu"],html:not([data-pf-nav]) [data-framer-name="Header"] [data-framer-name="Tools"],html:not([data-pf-nav]) [data-framer-name="Header"] [data-framer-name="Site edit"],html:not([data-pf-nav]) [data-framer-name="Header"] [data-framer-name="Main role"],html:not([data-pf-nav]) [data-framer-name="SOCIAL"]>*{opacity:0!important;visibility:hidden!important}' : ""
    // leaving the page: forget that the nav already slid in, so the next page's navbar hides and slides in again
    React.useLayoutEffect(() => () => { try { document.documentElement.removeAttribute("data-pf-nav") } catch (_) {} }, [])
    React.useEffect(() => {
        const mark = () => document.documentElement.setAttribute("data-pf-nav", "1")
        if (RenderTarget.current() === RenderTarget.canvas || !p.enabled) { mark(); return }
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { mark(); return }
        const w: any = window
        const root = ref.current
        const head = (root?.closest('[data-framer-name="Header"]') as HTMLElement | null) || document.querySelector<HTMLElement>('[data-framer-name="Header"]')
        const soc = document.querySelector<HTMLElement>('[data-framer-name="SOCIAL"]')
        // order of appearance: logo → menu → tools → audio / clock → role list, then the social links one after another from the right
        const outer = [head, soc].filter(Boolean) as HTMLElement[]
        const items: { el: HTMLElement; x: number }[] = []
        if (head) {
            const sel = ["Logo link", "Menu", "Tools", "Site edit", "Main role"]
            const found: HTMLElement[] = []
            sel.forEach(n => { const e = Array.from(head.querySelectorAll<HTMLElement>('[data-framer-name="' + n + '"]')).find(x => !found.some(f => f.contains(x) || x.contains(f))); if (e) found.push(e) })
            ;(found.length ? found : [head]).forEach(el => items.push({ el, x: -p.distance }))
        }
        if (soc) {
            let kids = Array.from(soc.children) as HTMLElement[]
            while (kids.length === 1 && kids[0].children.length) kids = Array.from(kids[0].children) as HTMLElement[]
            ;(kids.length ? kids : [soc]).forEach(el => items.push({ el, x: p.distance }))
        }
        if (!items.length) { mark(); return }
        outer.forEach(el => el.classList.add("pf-slide-pending"))
        items.forEach(({ el, x }) => { el.style.translate = x + "px 0"; el.style.opacity = "0"; el.style.visibility = "hidden" })
        mark()   // inline styles hold the hidden state from here; the page-level style above can step aside
        let t0 = performance.now(), iv = 0, quiet = 0, revealT = 0, done = false
        const stT: number[] = []
        const busy = () => w.__pfTitle ? (!!w.__pfLoaderBusy || document.readyState !== "complete") : !!(w.__pfLoaderBusy || w.__pfIntroBusy || w.__pfHeroIntro || (w.__pfFocus && typeof w.__pfFocus.intro === "number" && w.__pfFocus.intro < 1)) || document.readyState !== "complete"
        const finish = () => { outer.forEach(el => el.classList.remove("pf-slide-pending")) }
        const reveal = () => {
            if (done) return; done = true
            revealT = window.setTimeout(() => {
                items.forEach(({ el }, i) => {
                    const d = Math.round(i * p.stagger)
                    // each item stays fully invisible (visibility, not just opacity — nothing else can bring it back) until its turn, then slides in
                    stT.push(window.setTimeout(() => {
                        el.style.visibility = ""
                        el.style.transition = "translate " + p.ms + "ms cubic-bezier(.2,.8,.2,1), opacity " + Math.round(p.ms * 0.66) + "ms ease"
                        void el.offsetWidth
                        el.style.translate = ""; el.style.opacity = ""
                        stT.push(window.setTimeout(() => { el.style.transition = "" }, p.ms + 100))
                    }, d))
                })
                stT.push(window.setTimeout(finish, Math.round((items.length - 1) * p.stagger) + 160))
            }, p.delay)
        }
        iv = window.setInterval(() => {
            const age = performance.now() - t0
            if (!busy()) quiet++; else quiet = 0
            if ((quiet >= (w.__pfTitle ? 1 : 3) && age > 700) || age > 13000) { window.clearInterval(iv); reveal() }
        }, 100)
        return () => {
            window.clearInterval(iv); window.clearTimeout(revealT); stT.forEach(clearTimeout)
            items.forEach(({ el }) => { el.style.transition = ""; el.style.translate = ""; el.style.opacity = ""; el.style.visibility = "" })
            finish(); mark()
        }
    }, [p.enabled, p.distance, p.ms, p.delay, p.stagger])
    return <div ref={ref} aria-hidden="true" style={{ width: "100%", height: "100%", pointerEvents: "none" }}>{hideCss ? <style>{hideCss}</style> : null}</div>
}
NavSlide.defaultProps = { enabled: true, distance: 24, ms: 800, delay: 200, stagger: 90 }
addPropertyControls(NavSlide, {
    enabled: { type: ControlType.Boolean, title: "Slide in on load" },
    distance: { type: ControlType.Number, title: "Distance (px)", min: 0, max: 300, step: 4 },
    ms: { type: ControlType.Number, title: "Duration (ms)", min: 200, max: 2500, step: 50 },
    delay: { type: ControlType.Number, title: "Delay after load (ms)", min: 0, max: 2000, step: 50 },
    stagger: { type: ControlType.Number, title: "Stagger (ms)", min: 0, max: 400, step: 10 },
})
