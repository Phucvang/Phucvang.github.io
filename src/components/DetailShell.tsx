import * as React from "react"
import { createPortal } from "react-dom"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

// DetailShell — the slide-in frame (behaviour only). The PAGE ITSELF is native Framer layers that you put in the "Content" slot:
//   Content = a component that holds a CMS Collection List (Projects) whose repeated item is the native "Project page" (text / images / rows, all yours to restyle).
//   Every repeated page contains a tiny "PagePin" (bound to the CMS Order). The shell shows only the page whose Order matches the clicked card.
// Behaviour here: slide from right, sidebar stays visible, CLOSE tab, Esc, click on sidebar closes, wheel scrolls the page, Prev / Next.
const MONO = '"JetBrains Mono", ui-monospace, monospace'

export default function DetailShell(p: { content: React.ReactNode; sidebar: number; ms: number; bg: string; ink: string; muted: string; accent: string; closeLabel: string; showNav: boolean; preview: boolean }) {
    const [open, setOpen] = React.useState(false)
    const [cur, setCur] = React.useState(1)
    const [list, setList] = React.useState<any[]>([])
    const [idx, setIdx] = React.useState(0)
    const [mounted, setMounted] = React.useState(false)
    const scroller = React.useRef<HTMLDivElement>(null)
    const prevFocus = React.useRef<HTMLElement | null>(null)
    React.useEffect(() => setMounted(true), [])
    const close = React.useCallback(() => { setOpen(false); (window as any).__pfDetailOpen = false; window.setTimeout(() => prevFocus.current?.focus?.(), p.ms) }, [p.ms])
    React.useEffect(() => {
        const on = (e: any) => {
            prevFocus.current = document.activeElement as HTMLElement
            const items = e.detail.items || [e.detail.item], i = e.detail.index || 0
            setList(items); setIdx(i); setCur(items[i]?.order ?? i + 1); (window as any).__pfDetailOpen = true
            requestAnimationFrame(() => { scroller.current && (scroller.current.scrollTop = 0); requestAnimationFrame(() => setOpen(true)) })
            ;(window as any).__pfBlip?.()
        }
        const key = (ev: KeyboardEvent) => { if (ev.key === "Escape") close() }
        window.addEventListener("pf-open-project", on); window.addEventListener("keydown", key)
        return () => { window.removeEventListener("pf-open-project", on); window.removeEventListener("keydown", key); (window as any).__pfDetailOpen = false }
    }, [close])
    // show only the page whose PagePin order == cur (re-run when the CMS list renders late)
    React.useEffect(() => {
        const root = scroller.current; if (!root) return
        const apply = () => {
            const pins = Array.from(root.querySelectorAll<HTMLElement>("[data-pf-page]"))
            pins.forEach(pin => {
                let w: HTMLElement = pin
                while (w.parentElement && w.parentElement !== root && w.parentElement.querySelectorAll("[data-pf-page]").length <= 1) w = w.parentElement
                w.style.display = String(pin.dataset.pfPage) === String(cur) ? "" : "none"
            })
        }
        apply(); const mo = new MutationObserver(apply); mo.observe(root, { childList: true, subtree: true })
        return () => mo.disconnect()
    }, [cur, mounted])
    if (!mounted || typeof document === "undefined") return null
    const many = list.length > 1
    const go = (d: number) => { if (!many) return; const n = (idx + d + list.length) % list.length; setIdx(n); setCur(list[n]?.order ?? n + 1); scroller.current?.scrollTo({ top: 0 }); (window as any).__pfBlip?.() }
    const nameOf = (d: number) => (many ? list[(idx + d + list.length) % list.length]?.title || "" : "")
    const side = `max(${p.sidebar}px, 22vw)`
    const css = `
.ds-wrap{position:fixed;inset:0;z-index:2147483000;pointer-events:none}
.ds-wrap *{box-sizing:border-box}
.ds-hit{position:absolute;left:0;top:0;bottom:0;width:${side};pointer-events:${open ? "auto" : "none"};cursor:${open ? "pointer" : "default"}}
.ds-panel{position:absolute;top:0;bottom:0;right:0;left:${side};background:${p.bg};color:${p.ink};transform:translateX(${open ? "0" : "104%"});transition:transform ${p.ms}ms cubic-bezier(.77,0,.18,1);pointer-events:auto;box-shadow:-24px 0 60px rgba(0,0,0,${open ? ".10" : "0"});will-change:transform}
.ds-scroll{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.ds-close{position:absolute;left:-28px;top:43%;width:28px;height:205px;background:${p.bg};border:0;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;color:${p.ink};font:500 15px/1 ${MONO};letter-spacing:.08em}
.ds-close span{writing-mode:vertical-rl;transform:rotate(180deg);transition:color .2s}
.ds-close:hover span,.ds-close:focus-visible span{color:${p.accent}}
.ds-nav{position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:space-between;gap:16px;padding:12px 28px;background:${p.bg};border-top:1px solid ${p.ink};font:500 12px/1.3 ${MONO};text-transform:uppercase}
.ds-nav button{all:unset;cursor:pointer;display:flex;flex-direction:column;gap:3px;max-width:46%}
.ds-nav button.n{text-align:right;margin-left:auto}
.ds-nav button:hover,.ds-nav button:focus-visible{color:${p.accent}}
.ds-nav small{color:${p.muted};font-size:11px;letter-spacing:.06em}
@media (max-width:809px){.ds-hit{display:none}.ds-panel{left:0}.ds-close{left:auto;right:12px;top:12px;width:auto;height:36px;padding:0 12px;background:${p.ink};color:${p.bg}}.ds-close span{writing-mode:horizontal-tb;transform:none}}
@media (prefers-reduced-motion:reduce){.ds-panel{transition:none}}`
    const node = (
        <div className="ds-wrap" aria-hidden={!open}>
            <style>{css}</style>
            <div className="ds-hit" onClick={close} />
            <aside className="ds-panel" role="dialog" aria-modal="false" inert={!open ? ("" as any) : undefined}>
                <button className="ds-close" onClick={close} aria-label="Close project" tabIndex={open ? 0 : -1}><span>{p.closeLabel}</span></button>
                <div className="ds-scroll" ref={scroller} style={{ paddingBottom: p.showNav && many ? 64 : 0 }}>{p.content}</div>
                {p.showNav && many ? (
                    <div className="ds-nav">
                        <button onClick={() => go(-1)} aria-label="Previous project"><small>← Prev</small><span>{nameOf(-1)}</span></button>
                        <button className="n" onClick={() => go(1)} aria-label="Next project"><small>Next →</small><span>{nameOf(1)}</span></button>
                    </div>
                ) : null}
            </aside>
        </div>
    )
    return <>{createPortal(node, document.body)}{p.preview && RenderTarget.current() === RenderTarget.canvas ? <div style={{ font: `500 11px ${MONO}`, padding: "6px 10px", background: p.accent, color: "#fff", borderRadius: 6, display: "inline-block" }}>♪ DETAIL SHELL</div> : null}</>
}
DetailShell.defaultProps = { sidebar: 316, ms: 650, bg: "#ffffff", ink: "#000000", muted: "#A1A1A1", accent: "#FE5000", closeLabel: "CLOSE", showNav: true, preview: true }
addPropertyControls(DetailShell, {
    content: { type: ControlType.ComponentInstance, title: "Content" },
    sidebar: { type: ControlType.Number, title: "Sidebar width", min: 160, max: 520, step: 2 },
    ms: { type: ControlType.Number, title: "Slide (ms)", min: 200, max: 1500, step: 50 },
    bg: { type: ControlType.Color, title: "Panel bg" },
    ink: { type: ControlType.Color, title: "Text" },
    muted: { type: ControlType.Color, title: "Muted" },
    accent: { type: ControlType.Color, title: "Accent" },
    closeLabel: { type: ControlType.String, title: "Close label" },
    showNav: { type: ControlType.Boolean, title: "Prev / Next bar" },
    preview: { type: ControlType.Boolean, title: "Show tag on canvas" },
})
