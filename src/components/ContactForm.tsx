import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

/**
 * Simple contact form in the site's style. On send it opens the visitor's mail app with the message filled in (no server needed).
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight auto
 */
const MONO = '"JetBrains Mono", ui-monospace, monospace'
export default function ContactForm(p: { to: string; subject: string; button: string; accent: string; ink: string; muted: string; line: string }) {
    const [v, setV] = React.useState({ name: "", email: "", company: "", project: "" })
    const [state, setState] = React.useState<"idle" | "sent" | "err">("idle")
    const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setV(o => ({ ...o, [k]: e.target.value })); if (state !== "idle") setState("idle") }
    const submit = (e: React.FormEvent) => {
        e.preventDefault()
        if (!v.name.trim() || !/^\S+@\S+\.\S+$/.test(v.email.trim()) || !v.project.trim()) { setState("err"); return }
        const body = "Name: " + v.name + "\nEmail: " + v.email + (v.company ? "\nCompany: " + v.company : "") + "\n\n" + v.project
        window.location.href = "mailto:" + p.to + "?subject=" + encodeURIComponent(p.subject + " — " + v.name) + "&body=" + encodeURIComponent(body)
        setState("sent")
    }
    const field = (label: string, key: keyof typeof v, ph: string, multi = false) => (
        <label style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%" }}>
            <span style={{ font: "400 10px/1.2 " + MONO, color: p.muted }}>{label}</span>
            {multi
                ? <textarea value={v[key]} onChange={set(key)} placeholder={ph} rows={4} style={{ font: "400 12px/1.5 " + MONO, color: p.ink, background: "transparent", border: 0, borderBottom: "1px solid " + p.line, outline: "none", padding: "6px 0 10px", resize: "none", borderRadius: 0 }} />
                : <input value={v[key]} onChange={set(key)} placeholder={ph} type={key === "email" ? "email" : "text"} style={{ font: "400 12px/1.5 " + MONO, color: p.ink, background: "transparent", border: 0, borderBottom: "1px solid " + p.line, outline: "none", padding: "6px 0 10px", borderRadius: 0 }} />}
        </label>
    )
    return (
        <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 22, width: "100%" }}>
            <style>{"[data-pf-cf] input::placeholder,[data-pf-cf] textarea::placeholder{color:" + p.muted + ";opacity:.7} [data-pf-cf] input:focus,[data-pf-cf] textarea:focus{border-bottom-color:" + p.accent + "!important}"}</style>
            <div data-pf-cf style={{ display: "contents" }}>
                {field("Name", "name", "Your name")}
                {field("Email", "email", "you@company.com")}
                {field("Company", "company", "Brand or studio")}
                {field("Project", "project", "A few lines about the project, timing and budget", true)}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <button type="submit" style={{ font: "500 12px/1 " + MONO, color: "#fff", background: p.ink, border: 0, padding: "14px 22px", cursor: "pointer", borderRadius: 0 }}>{p.button}</button>
                <span style={{ font: "400 10px/1.3 " + MONO, color: state === "err" ? p.accent : p.muted }}>{state === "sent" ? "Opening your mail app…" : state === "err" ? "Please fill in name, a valid email and the project." : ""}</span>
            </div>
        </form>
    )
}
ContactForm.defaultProps = { to: "your@email.com", subject: "Project enquiry", button: "Send message", accent: "#FE5000", ink: "#000000", muted: "#808080", line: "#d6d6d6" }
addPropertyControls(ContactForm, {
    to: { type: ControlType.String, title: "Send to" },
    subject: { type: ControlType.String, title: "Subject" },
    button: { type: ControlType.String, title: "Button" },
    accent: { type: ControlType.Color, title: "Accent" },
    ink: { type: ControlType.Color, title: "Ink" },
    muted: { type: ControlType.Color, title: "Muted" },
    line: { type: ControlType.Color, title: "Line" },
})
