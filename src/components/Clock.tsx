import * as React from "react"
import { addPropertyControls, ControlType } from "framer"

// Clock — live time in a chosen time zone, e.g. "01:02:00 GMT+7". Same type as the sidebar (mono 12 / 500).

/**
 * @framerSupportedLayoutWidth auto
 * @framerSupportedLayoutHeight auto
 */
export default function Clock(p: { timeZone: string; label: string; color: string; size: number; weight: number }) {
    const [t, setT] = React.useState("")
    React.useEffect(() => {
        const fmt = () => {
            try {
                const parts = new Intl.DateTimeFormat("en-GB", { timeZone: p.timeZone, hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date())
                setT(parts)
            } catch (_) { setT(new Date().toLocaleTimeString("en-GB", { hour12: false })) }
        }
        fmt(); const id = window.setInterval(fmt, 1000); return () => clearInterval(id)
    }, [p.timeZone])
    return <span style={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace', fontSize: p.size, fontWeight: p.weight, color: p.color, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{(t || "00:00:00") + " " + p.label}</span>
}
Clock.defaultProps = { timeZone: "Asia/Ho_Chi_Minh", label: "GMT+7", color: "#000000", size: 12, weight: 500 }
addPropertyControls(Clock, {
    timeZone: { type: ControlType.String, title: "Time zone" },
    label: { type: ControlType.String, title: "Suffix" },
    color: { type: ControlType.Color, title: "Color" },
    size: { type: ControlType.Number, title: "Size", min: 8, max: 40, step: 1 },
    weight: { type: ControlType.Number, title: "Weight", min: 300, max: 800, step: 100 },
})
