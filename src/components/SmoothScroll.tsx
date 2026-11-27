import * as React from "react"
import { forwardRef } from "react"
import type { ComponentType } from "react"
import { RenderTarget } from "framer"

// Eased ("delayed") mouse-wheel scrolling for a scroll panel: the wheel moves a target and the panel glides after it.
// Smaller EASE = more lag / smoother. Touch devices and reduced-motion users keep native scrolling.
const EASE = 0.09

function enabled() {
    if (typeof window === "undefined" || RenderTarget.current() === RenderTarget.canvas) return false
    if (window.matchMedia && (window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return false
    return true
}

function attach(el: HTMLElement): () => void {
    let target = el.scrollTop, current = el.scrollTop, lastSet = el.scrollTop, raf = 0, last = 0
    const max = () => Math.max(0, el.scrollHeight - el.clientHeight)
    const tick = (t: number) => {
        const dt = Math.min(64, last ? t - last : 16.67)
        last = t
        const k = 1 - Math.pow(1 - EASE, dt / 16.67)
        current += (target - current) * k
        if (Math.abs(target - current) < 0.4) current = target
        el.scrollTop = current
        lastSet = el.scrollTop // what the browser actually kept (it may round)
        if (current === target) { raf = 0; last = 0; return }
        raf = requestAnimationFrame(tick)
    }
    const onWheel = (e: WheelEvent) => {
        if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
        if (el.scrollHeight <= el.clientHeight + 1) return
        const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * el.clientHeight : e.deltaY
        if (!raf) { target = current = lastSet = el.scrollTop }
        if ((dy < 0 && target <= 0) || (dy > 0 && target >= max())) return
        e.preventDefault()
        target = Math.max(0, Math.min(max(), target + dy))
        if (!raf) raf = requestAnimationFrame(tick)
    }
    // Something else moved the panel (keyboard, anchor, reset to top): follow it. Our own writes are recognised
    // by position, never by a flag, so late or merged scroll events cannot pull the target backwards.
    const onScroll = () => {
        const delta = el.scrollTop - lastSet
        if (Math.abs(delta) <= 1.5) return
        if (raf && Math.abs(delta) < 160) {
            // a stray native step (about one wheel notch) mid-glide: keep gliding, just add it to the target
            current = lastSet = el.scrollTop
            target = Math.max(0, Math.min(max(), target + delta))
            return
        }
        // a real jump (keyboard, anchor, reset to top): follow it and stop gliding
        if (raf) { cancelAnimationFrame(raf); raf = 0; last = 0 }
        target = current = lastSet = el.scrollTop
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    el.addEventListener("scroll", onScroll, { passive: true })
    return () => {
        if (raf) cancelAnimationFrame(raf)
        el.removeEventListener("wheel", onWheel)
        el.removeEventListener("scroll", onScroll)
    }
}

export function withSmoothScroll(Component: ComponentType<any>): ComponentType<any> {
    return forwardRef<HTMLElement, any>((props, ref) => {
        const cleanup = React.useRef<(() => void) | null>(null)
        const active = React.useRef<HTMLElement | null>(null)
        const forward = React.useRef(ref)
        forward.current = ref
        // A ref callback (not a one-off effect): if React swaps the DOM element after hydration, we re-attach to the new one.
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
