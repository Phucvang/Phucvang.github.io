import * as React from "react"
import { addPropertyControls, ControlType } from "framer"

// Sidebar toggle: "AUDIO_ON" / "MODE_LIGHT". Click really does it.
//  audio: sets window.__pfMuted (all Focus/Project sounds read it) + mutes <audio>/<video>
//  mode : light/dark page switch (inverts page, keeps photos/video natural)
const ls = (k: string, v?: string) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); return v } catch (_) { return null } }
function applyAudio(on: boolean) {
    const w: any = window; w.__pfMuted = !on
    document.querySelectorAll<HTMLMediaElement>("audio,video").forEach(m => { m.muted = !on })
}
function applyMode(light: boolean) {
    let st = document.getElementById("pf-mode-css")
    if (!st) { st = document.createElement("style"); st.id = "pf-mode-css"; st.textContent = "html.pf-dark{background:#fff;filter:invert(1) hue-rotate(180deg)}html.pf-dark img,html.pf-dark video,html.pf-dark canvas,html.pf-dark [data-framer-background-image-wrapper]{filter:invert(1) hue-rotate(180deg)}html{transition:filter .4s ease}"; document.head.appendChild(st) }
    document.documentElement.classList.toggle("pf-dark", !light)
}

/**
 * @framerSupportedLayoutWidth auto
 * @framerSupportedLayoutHeight auto
 */
export default function SidebarToggle(p: { kind: "audio" | "mode"; label: string; onText: string; offText: string; startOn: boolean; size: number; accent: string; labelColor: string; valueColor: string }) {
    const key = "pf-" + p.kind
    const [on, setOn] = React.useState(p.startOn)
    const apply = p.kind === "audio" ? applyAudio : applyMode
    React.useEffect(() => {
        const s = ls(key); const v = s === null ? p.startOn : s === "1"
        setOn(v); apply(v)
        const h = (e: any) => { if (e.detail.key === key) setOn(e.detail.on) }
        window.addEventListener("pf-flag", h); return () => window.removeEventListener("pf-flag", h)
    }, [])
    const toggle = () => { const n = !on; setOn(n); ls(key, n ? "1" : "0"); apply(n); window.dispatchEvent(new CustomEvent("pf-flag", { detail: { key, on: n } })) }
    const f: React.CSSProperties = { fontFamily: '"JetBrains Mono", ui-monospace, monospace', fontSize: p.size, fontWeight: 500, lineHeight: 1.2, whiteSpace: "nowrap" }
    return (
        <button type="button" role="switch" aria-checked={on} aria-label={p.label + " " + (on ? p.onText : p.offText)} onClick={toggle}
            style={{ all: "unset", cursor: "pointer", display: "inline-flex", alignItems: "baseline", userSelect: "none", WebkitTapHighlightColor: "transparent", transition: "transform .12s ease" }}
            onPointerDown={e => (e.currentTarget.style.transform = "scale(.94)")} onPointerUp={e => (e.currentTarget.style.transform = "")} onPointerLeave={e => (e.currentTarget.style.transform = "")}>
            <span style={{ ...f, color: p.labelColor }}>{p.label}</span>
            <span style={{ ...f, color: p.valueColor, marginLeft: Math.round(p.size * 0.6) }}>{on ? p.onText : p.offText}</span>
        </button>
    )
}
SidebarToggle.defaultProps = { kind: "audio", label: "AUDIO", onText: "ON", offText: "OFF", startOn: true, size: 12, accent: "#FE5000", labelColor: "#A1A1A1", valueColor: "#000000" }
addPropertyControls(SidebarToggle, {
    kind: { type: ControlType.Enum, title: "Action", options: ["audio", "mode"], optionTitles: ["Audio on/off", "Light/Dark mode"] },
    label: { type: ControlType.String, title: "Label" },
    onText: { type: ControlType.String, title: "On text" },
    offText: { type: ControlType.String, title: "Off text" },
    startOn: { type: ControlType.Boolean, title: "Start on" },
    size: { type: ControlType.Number, title: "Size", min: 8, max: 32, step: 1 },
    accent: { type: ControlType.Color, title: "Underscore" },
    labelColor: { type: ControlType.Color, title: "Label color" },
    valueColor: { type: ControlType.Color, title: "Value color" },
})
