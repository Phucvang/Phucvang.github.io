import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

// PagePin — put one inside the native "Project page" and bind Order to the CMS Order field. DetailShell uses it to show the right page.
export default function PagePin(p: { order: number }) {
    if (RenderTarget.current() === RenderTarget.canvas) return <div style={{ font: '500 10px "JetBrains Mono", monospace', color: "#FE5000", padding: "2px 6px", border: "1px dashed #FE5000", borderRadius: 4, whiteSpace: "nowrap" }}>page #{p.order}</div>
    return <span data-pf-page={p.order} style={{ display: "block", width: 0, height: 0 }} aria-hidden />
}
PagePin.defaultProps = { order: 1 }
addPropertyControls(PagePin, { order: { type: ControlType.Number, title: "Order (bind to CMS)", step: 1 } })
