import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

// ProjectData — one invisible instance per CMS item. Put it inside a CMS Collection List ("Projects") and bind each control to a CMS field.
// It registers its data in window.__pfProjects; Project cards (the diagonal cards) and Project detail (the slide-in page) read from there.
const img = (v: any): string => (typeof v === "string" ? v : v && v.src ? v.src : "")
export default function ProjectData(p: any) {
    const id = React.useId()
    React.useEffect(() => {
        const w: any = window
        const store: Map<string, any> = (w.__pfProjects = w.__pfProjects || new Map())
        const sections = [["Context", p.context], ["Challenge", p.challenge], ["Approach", p.approach], ["Outcome", p.outcome]].filter(x => x[1]).map(x => ({ label: x[0], text: String(x[1]) }))
        const gallery = [p.g1, p.g2, p.g3, p.g4, p.g5, p.g6].map(img).filter(Boolean)
        store.set(id, { slug: typeof p.page === "string" ? p.page : "", order: p.order || 0, image: img(p.image), kind: p.kind || "", title: p.title || "", desc: p.desc || "", launch: p.launch || "", role: p.role || "", link: p.link || "", sections, gallery: gallery.length ? gallery : img(p.image) ? [img(p.image)] : [] })
        window.dispatchEvent(new Event("pf-projects"))
        return () => { store.delete(id); window.dispatchEvent(new Event("pf-projects")) }
    })
    if (RenderTarget.current() === RenderTarget.canvas) return <div style={{ font: '500 10px "JetBrains Mono", monospace', padding: "4px 6px", color: "#FE5000", whiteSpace: "nowrap" }}>● {p.title || "project"}</div>
    return null
}
ProjectData.defaultProps = { order: 0 }
const S = (t: string, area = false): any => ({ type: ControlType.String, title: t, displayTextArea: area })
addPropertyControls(ProjectData, {
    order: { type: ControlType.Number, title: "Order" }, page: { type: ControlType.Link, title: "Detail page" },
    title: S("Title"), kind: S("Type"), desc: S("Description", true), launch: S("Launch"), role: S("Role"), link: S("Live link"),
    image: { type: ControlType.ResponsiveImage, title: "Cover" },
    context: S("Context", true), challenge: S("Challenge", true), approach: S("Approach", true), outcome: S("Outcome", true),
    g1: { type: ControlType.ResponsiveImage, title: "Image 1" }, g2: { type: ControlType.ResponsiveImage, title: "Image 2" }, g3: { type: ControlType.ResponsiveImage, title: "Image 3" },
    g4: { type: ControlType.ResponsiveImage, title: "Image 4" }, g5: { type: ControlType.ResponsiveImage, title: "Image 5" }, g6: { type: ControlType.ResponsiveImage, title: "Image 6" },
})
