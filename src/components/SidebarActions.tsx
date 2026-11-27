import * as React from "react"
import { type ComponentType } from "react"

// Overrides for the sidebar toggles. Attach with the layer's "Code Override" (they keep the layer fully editable on the canvas).
//  withAudioToggle  — AUDIO ON/OFF: really mutes every PF sound (window.__pfMuted), <audio>/<video> elements, and remembers the choice.
//  withModeToggle   — MODE LIGHT/DARK: really switches the page (inverts the page, keeps photos/video/logos natural), and remembers the choice.

const store = (k: string, v?: string): string | null => { try { if (v === undefined) return window.localStorage.getItem(k); window.localStorage.setItem(k, v); return v } catch (_) { return null } }

function useFlag(key: string, initial: boolean, apply: (on: boolean) => void): [boolean, () => void] {
    const [on, setOn] = React.useState(initial)
    React.useEffect(() => {
        const saved = store(key); const v = saved === null ? initial : saved === "1"
        setOn(v); apply(v)
        const h = (e: any) => { if (e.detail && e.detail.key === key) { setOn(e.detail.on) } }
        window.addEventListener("pf-flag", h)
        return () => window.removeEventListener("pf-flag", h)
    }, [])
    const toggle = React.useCallback(() => {
        setOn(prev => {
            const n = !prev; store(key, n ? "1" : "0"); apply(n)
            window.dispatchEvent(new CustomEvent("pf-flag", { detail: { key, on: n } }))
            return n
        })
    }, [])
    return [on, toggle]
}

const applyAudio = (on: boolean) => {
    const w: any = window; w.__pfMuted = !on
    document.querySelectorAll<HTMLMediaElement>("audio,video").forEach(m => { m.muted = !on })
    window.dispatchEvent(new CustomEvent("pf-mute", { detail: { muted: !on } }))
}
const applyMode = (light: boolean) => {
    let st = document.getElementById("pf-mode-css") as HTMLStyleElement | null
    if (!st) {
        st = document.createElement("style"); st.id = "pf-mode-css"
        st.textContent = `html.pf-dark{background:#fff;filter:invert(1) hue-rotate(180deg)}html.pf-dark img,html.pf-dark video,html.pf-dark canvas,html.pf-dark svg image,html.pf-dark [data-framer-background-image-wrapper]{filter:invert(1) hue-rotate(180deg)}html{transition:filter .4s ease}`
        document.head.appendChild(st)
    }
    document.documentElement.classList.toggle("pf-dark", !light)
}

function wrap(key: string, initialOn: boolean, apply: (on: boolean) => void, onName: string, offName: string) {
    return function (Component: any): ComponentType {
        return function Toggled(props: any) {
            const [on, toggle] = useFlag(key, initialOn, apply)
            return (
                <div style={{ display: "contents" }} onClickCapture={() => toggle()}>
                    <Component {...props} variant={on ? onName : offName} />
                </div>
            )
        }
    }
}

export const withAudioToggle = wrap("pf-audio", true, applyAudio, "On", "Off")
export const withModeToggle = wrap("pf-mode-light", true, applyMode, "On", "Off")
