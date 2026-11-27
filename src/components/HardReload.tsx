import * as React from "react"
import { addPropertyControls, ControlType } from "framer"

// Transparent hit area: click = real full page reload of the home page (not Framer's soft navigation).
const hot = (el: HTMLElement, on: boolean) => {
    // find the logo SVG next to this hit area and tint it (CSS fill beats the SVG's own fill attributes)
    let n: HTMLElement | null = el
    for (let i = 0; n && i < 4; i++, n = n.parentElement) { if (n.querySelector("svg")) { n.classList.toggle("pf-logo-hot", on); return } }
}
const CSS = ".pf-logo-hot svg,.pf-logo-hot svg *{fill:var(--pf-hot,#FE5000)!important}.pf-logo-hot svg *{transition:fill .2s ease}"
export default function HardReload(p: { href: string; label: string; hotColor?: string; style?: React.CSSProperties }) {
    React.useEffect(() => {
        if (document.getElementById("pf-logo-hot-css")) return
        const st = document.createElement("style"); st.id = "pf-logo-hot-css"; st.textContent = CSS; document.head.appendChild(st)
    }, [])
    const go = (e: React.MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
        e.preventDefault()
        const t = new URL(p.href || "/", window.location.origin)
        if (t.pathname === window.location.pathname && !t.hash) window.location.reload()
        else window.location.assign(t.toString())
    }
    return <a href={p.href || "/"} aria-label={p.label} onClick={go} onPointerEnter={e => { if (e.pointerType !== "touch") (window as any).__pfBlip?.(); hot(e.currentTarget, true); e.currentTarget.style.setProperty("--x", "1") }} onPointerLeave={e => hot(e.currentTarget, false)} onFocus={e => { (window as any).__pfBlip?.(); hot(e.currentTarget, true) }} onBlur={e => hot(e.currentTarget, false)} style={{ ...p.style, ["--pf-hot" as any]: p.hotColor, display: "block", width: "100%", height: "100%", cursor: "pointer", background: "transparent" }} />
}
HardReload.defaultProps = { href: "/", label: "Home", hotColor: "#FE5000" }
addPropertyControls(HardReload, {
    href: { type: ControlType.String, title: "Link" },
    label: { type: ControlType.String, title: "Aria label" },
    hotColor: { type: ControlType.Color, title: "Hover color" },
})
