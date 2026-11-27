import * as React from "react"
import { forwardRef } from "react"
import type { ComponentType } from "react"
import { RenderTarget } from "framer"

// Gentle zoom of the picture inside its frame while the pointer is over it. The frame itself never changes size.
// Paused while the page scrolls, so pictures sliding under a resting pointer do not pulse in and out.
const ZOOM = 1.05
const DURATION_MS = 700
const SETTLE_MS = 180
const MOVE_MS = 120

function enabled() {
    if (typeof window === "undefined" || RenderTarget.current() === RenderTarget.canvas) return false
    if (window.matchMedia && (window.matchMedia("(hover: none)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return false
    return true
}

function attach(el: HTMLElement): () => void {
    el.style.overflow = "hidden"
    // Hover is decided from the real pointer position (not :hover / mouseenter, which browsers update late or not at all while the page glides).
    // Pictures sliding under a RESTING pointer stay calm until the scroll settles; the moment the pointer itself moves, the zoom follows it.
    let x = -1, y = -1, lastMove = 0, scrolling = false, resting = false, timer = 0, on = false
    const set = (v: boolean) => {
        const img = el.querySelector("img")
        if (!img) return
        img.style.transition = "transform " + DURATION_MS + "ms cubic-bezier(0.22, 1, 0.36, 1)"
        img.style.willChange = "transform"
        img.style.transform = v ? "scale(" + ZOOM + ")" : ""
    }
    const inside = () => {
        if (x < 0) return false
        const t = document.elementFromPoint(x, y)
        return !!t && el.contains(t)
    }
    const apply = () => {
        const want = inside() && !(scrolling && resting)
        if (want !== on) { on = want; set(want) }
    }
    const onMove = (e: PointerEvent) => {
        if (e.pointerType === "touch") return
        x = e.clientX; y = e.clientY
        lastMove = performance.now()
        if (scrolling) resting = false // the user moved the pointer on purpose: follow it even while the page is still gliding
        apply()
    }
    const onOut = (e: PointerEvent) => { if (!e.relatedTarget) { x = -1; y = -1; apply() } }
    const onScroll = () => {
        if (!scrolling) { scrolling = true; resting = performance.now() - lastMove > MOVE_MS }
        apply()
        window.clearTimeout(timer)
        timer = window.setTimeout(() => { scrolling = false; resting = false; apply() }, SETTLE_MS)
    }
    window.addEventListener("pointermove", onMove, { capture: true, passive: true })
    window.addEventListener("pointerout", onOut, true)
    document.addEventListener("scroll", onScroll, { capture: true, passive: true })
    return () => {
        window.clearTimeout(timer)
        window.removeEventListener("pointermove", onMove, { capture: true } as any)
        window.removeEventListener("pointerout", onOut, true)
        document.removeEventListener("scroll", onScroll, { capture: true } as any)
        set(false)
    }
}

export function withHoverZoom(Component: ComponentType<any>): ComponentType<any> {
    return forwardRef<HTMLElement, any>((props, ref) => {
        const cleanup = React.useRef<(() => void) | null>(null)
        const active = React.useRef<HTMLElement | null>(null)
        const forward = React.useRef(ref)
        forward.current = ref
        const setRef = React.useCallback((el: HTMLElement | null) => {
            if (el !== active.current) {
                if (cleanup.current) cleanup.current()
                cleanup.current = null
                active.current = el
                if (el && enabled()) cleanup.current = attach(el)
            }
            const r = forward.current
            if (typeof r === "function") r(el)
            else if (r) (r as React.MutableRefObject<HTMLElement | null>).current = el
        }, [])
        React.useEffect(() => () => { if (cleanup.current) cleanup.current(); cleanup.current = null; active.current = null }, [])
        return <Component ref={setRef} {...props} />
    })
}
