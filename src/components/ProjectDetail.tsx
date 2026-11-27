import * as React from "react"
import { createPortal } from "react-dom"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

// ProjectDetail — project page that slides in from the right when a focused card on Home is clicked (the sidebar stays visible).
// Listens to "pf-open-project" (sent by Project cards). Close: CLOSE tab, Esc, or click on the sidebar area. Prev / Next project inside the panel.
type Item = { image?: string; kind?: string; title?: string; desc?: string; launch?: string; role?: string; link?: string; sections?: { label: string; text: string }[]; gallery?: string[] }
const MONO = '"JetBrains Mono", ui-monospace, monospace'

export default function ProjectDetail(p: { sidebar: number; ms: number; bg: string; ink: string; muted: string; line: string; accent: string; imgWidth: number; titleSize: number; bodySize: number; preview: boolean }) {
    const [item, setItem] = React.useState<Item | null>(null)
    const [list, setList] = React.useState<Item[]>([])
    const [idx, setIdx] = React.useState(0)
    const [open, setOpen] = React.useState(false)
    const [mounted, setMounted] = React.useState(false)
    const scroller = React.useRef<HTMLDivElement>(null)
    const prevFocus = React.useRef<HTMLElement | null>(null)
    React.useEffect(() => setMounted(true), [])
    const close = React.useCallback(() => { setOpen(false); (window as any).__pfDetailOpen = false; window.setTimeout(() => prevFocus.current?.focus?.(), p.ms) }, [p.ms])
    React.useEffect(() => {
        const on = (e: any) => {
            prevFocus.current = document.activeElement as HTMLElement
            setItem(e.detail.item); setList(e.detail.items || [e.detail.item]); setIdx(e.detail.index || 0); (window as any).__pfDetailOpen = true
            requestAnimationFrame(() => { scroller.current && (scroller.current.scrollTop = 0); requestAnimationFrame(() => setOpen(true)) })
            ;(window as any).__pfBlip?.()
        }
        const key = (e: KeyboardEvent) => { if (e.key === "Escape") close() }
        window.addEventListener("pf-open-project", on); window.addEventListener("keydown", key)
        return () => { window.removeEventListener("pf-open-project", on); window.removeEventListener("keydown", key); (window as any).__pfDetailOpen = false }
    }, [close])
    if (!mounted || typeof document === "undefined") return null
    const it: Item = item || {}
    const sections = (it.sections || []).filter(x => x && x.text)
    const gallery = it.gallery && it.gallery.length ? it.gallery : it.image ? [it.image] : []
    const many = list.length > 1
    const go = (d: number) => { if (!many) return; const n = (idx + d + list.length) % list.length; setIdx(n); setItem(list[n]); scroller.current?.scrollTo({ top: 0 }); (window as any).__pfBlip?.() }
    const nameOf = (d: number) => (many ? list[(idx + d + list.length) % list.length]?.title || "" : "")
    const side = `max(${p.sidebar}px, 22vw)`
    const css = `
.pd-wrap{position:fixed;inset:0;z-index:2147483000;pointer-events:none}
.pd-wrap *{box-sizing:border-box}
.pd-hit{position:absolute;left:0;top:0;bottom:0;width:${side};pointer-events:${open ? "auto" : "none"};cursor:${open ? "pointer" : "default"}}
.pd-panel{position:absolute;top:0;bottom:0;right:0;left:${side};background:${p.bg};color:${p.ink};font-family:${MONO};transform:translateX(${open ? "0" : "104%"});transition:transform ${p.ms}ms cubic-bezier(.77,0,.18,1);pointer-events:auto;box-shadow:-24px 0 60px rgba(0,0,0,${open ? ".10" : "0"});will-change:transform}
.pd-scroll{position:absolute;inset:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.pd-grid{display:flex;gap:64px;align-items:flex-start;padding:64px 5% 80px 56px;min-height:100%}
.pd-text{flex:1 1 0;min-width:0;position:sticky;top:64px;max-width:620px;display:flex;flex-direction:column}
.pd-kind{margin:0 0 10px;color:${p.muted};font-size:${p.bodySize}px}
.pd-title{font-size:${p.titleSize}px;line-height:1.08;font-weight:700;letter-spacing:.01em;text-transform:uppercase;margin:0 0 24px}
.pd-desc{font-size:${Math.round(p.bodySize * 1.15)}px;line-height:1.55;margin:0 0 32px;max-width:52ch}
.pd-meta{border-top:1px solid ${p.line}}
.pd-row{display:grid;grid-template-columns:128px 1fr;gap:16px;font-size:${p.bodySize}px;line-height:1.6;padding:12px 0;border-bottom:1px solid ${p.line}}
.pd-row b{font-weight:400;color:${p.muted};text-transform:uppercase;letter-spacing:.06em;font-size:${p.bodySize - 1}px;padding-top:1px}
.pd-row a{color:inherit;text-decoration:none;border-bottom:1px solid currentColor}.pd-row a:hover{color:${p.accent}}
.pd-row p{margin:0;white-space:pre-line}
.pd-nav{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-top:36px;padding-top:14px;border-top:1px solid ${p.ink};font-size:${p.bodySize}px;text-transform:uppercase}
.pd-nav button{all:unset;cursor:pointer;display:flex;flex-direction:column;gap:4px;max-width:48%}
.pd-nav button.n{text-align:right;margin-left:auto}
.pd-nav button:hover,.pd-nav button:focus-visible{color:${p.accent}}
.pd-nav small{color:${p.muted};font-size:${p.bodySize - 1}px;letter-spacing:.06em}
.pd-imgs{flex:0 0 ${p.imgWidth}%;display:flex;flex-direction:column;gap:24px}
.pd-imgs img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;background:#f0f0f0}
.pd-close{position:absolute;left:-28px;top:43%;width:28px;height:205px;background:${p.bg};border:0;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;color:${p.ink};font:500 15px/1 ${MONO};letter-spacing:.08em}
.pd-close span{writing-mode:vertical-rl;transform:rotate(180deg);transition:color .2s}
.pd-close:hover span,.pd-close:focus-visible span{color:${p.accent}}
.pd-close:focus-visible{outline:2px solid ${p.accent};outline-offset:-2px}
@media (max-width:1100px){.pd-grid{flex-direction:column;gap:40px;padding:64px 28px 56px}.pd-text{position:static;max-width:none}.pd-imgs{flex:none;width:100%}}
@media (max-width:809px){
 .pd-hit{display:none}.pd-panel{left:0}
 .pd-grid{padding:72px 20px 48px}.pd-row{grid-template-columns:104px 1fr;gap:12px}.pd-imgs{gap:16px}
 .pd-close{left:auto;right:12px;top:12px;width:auto;height:36px;padding:0 12px;background:${p.ink};color:${p.bg}}.pd-close span{writing-mode:horizontal-tb;transform:none}
}
@media (prefers-reduced-motion:reduce){.pd-panel{transition:none}}`
    const node = (
        <div className="pd-wrap" aria-hidden={!open}>
            <style>{css}</style>
            <div className="pd-hit" onClick={close} />
            <aside className="pd-panel" role="dialog" aria-modal="false" aria-label={it.title || "Project"} inert={!open ? ("" as any) : undefined}>
                <button className="pd-close" onClick={close} aria-label="Close project" tabIndex={open ? 0 : -1}><span>CLOSE</span></button>
                <div className="pd-scroll" ref={scroller}>
                    <div className="pd-grid">
                        <div className="pd-text">
                            {it.kind ? <p className="pd-kind">{it.kind}</p> : null}
                            <h2 className="pd-title">{it.title}</h2>
                            {it.desc ? <p className="pd-desc">{it.desc}</p> : null}
                            <div className="pd-meta">
                                {it.launch ? <div className="pd-row"><b>Launch</b><span>{it.launch}</span></div> : null}
                                {it.role ? <div className="pd-row"><b>Role</b><span>{it.role}</span></div> : null}
                                {it.link ? <div className="pd-row"><b>Live site</b><span><a href={it.link} target="_blank" rel="noopener noreferrer">{it.link.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")} ↗</a></span></div> : null}
                                {sections.map(x => <div className="pd-row" key={x.label}><b>{x.label}</b><p>{x.text}</p></div>)}
                            </div>
                            {many ? (
                                <div className="pd-nav">
                                    <button onClick={() => go(-1)} aria-label="Previous project"><small>← Prev</small><span>{nameOf(-1)}</span></button>
                                    <button className="n" onClick={() => go(1)} aria-label="Next project"><small>Next →</small><span>{nameOf(1)}</span></button>
                                </div>
                            ) : null}
                        </div>
                        <div className="pd-imgs">{gallery.map((g, i) => <img key={i} src={g} alt={`${it.title || "Project"} ${i + 1}`} loading="lazy" />)}</div>
                    </div>
                </div>
            </aside>
        </div>
    )
    return <>{createPortal(node, document.body)}{p.preview && RenderTarget.current() === RenderTarget.canvas ? <div style={{ font: `500 11px ${MONO}`, padding: "6px 10px", background: p.accent, color: "#fff", borderRadius: 6, display: "inline-block" }}>♪ PROJECT DETAIL</div> : null}</>
}
ProjectDetail.defaultProps = { sidebar: 316, ms: 650, bg: "#ffffff", ink: "#000000", muted: "#A1A1A1", line: "#E6E6E6", accent: "#FE5000", imgWidth: 39, titleSize: 40, bodySize: 13, preview: true }
addPropertyControls(ProjectDetail, {
    sidebar: { type: ControlType.Number, title: "Sidebar width", min: 160, max: 520, step: 2 },
    ms: { type: ControlType.Number, title: "Slide (ms)", min: 200, max: 1500, step: 50 },
    bg: { type: ControlType.Color, title: "Panel bg" },
    ink: { type: ControlType.Color, title: "Text" },
    muted: { type: ControlType.Color, title: "Muted" },
    line: { type: ControlType.Color, title: "Lines" },
    accent: { type: ControlType.Color, title: "Accent" },
    imgWidth: { type: ControlType.Number, title: "Images width %", min: 25, max: 60, step: 1 },
    titleSize: { type: ControlType.Number, title: "Title size", min: 24, max: 80, step: 1 },
    bodySize: { type: ControlType.Number, title: "Body text size", min: 10, max: 22, step: 1 },
    preview: { type: ControlType.Boolean, title: "Show tag on canvas" },
})
