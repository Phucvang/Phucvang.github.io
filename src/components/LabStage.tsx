// @ts-nocheck
import * as React from "react"
import { createPortal } from "react-dom"
import { addPropertyControls, ControlType, RenderTarget } from "framer"
// @ts-ignore — the ORIGINAL PeelableStickers module (same peel / drag / shadow / sound as the Works page)
import Stickers from "/_fc/modules/iZHsRFVZDyntm3V80zLi/RB25OQXc1nUhbNlT1RE0/PeelableStickers.js"

// LabStage — small interactive UI pieces that live inside the Playground gallery. When the gallery selects one of the lab thumbnails
// (index >= startIndex) this layer covers the big picture and runs a live, original piece: a physical pull cord that flips light / dark,
// a morphing pill, liquid tabs, a combination lock and a rotary dial. Palette and type come from the site system; no libraries.
const C = { ink: "#000000", paper: "#FFFFFF", grey: "#808080", line: "#CDCDCD", detail: "#D9D9D9", cream: "#FFF4E6", orange: "#FE5000", orangeSoft: "#FF5A1F" }
const MONO = "'JetBrains Mono', ui-monospace, monospace"
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const lerp = (a, b, t) => a + (b - a) * t
const hexv = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const mixc = (a, b, t) => { const A = hexv(a), B = hexv(b); return "rgb(" + A.map((v, i) => Math.round(lerp(v, B[i], t))).join(",") + ")" }
const el = (tag, css, parent, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e }
const stopAll = (host) => { const st = (e) => e.stopPropagation(); ["pointerdown", "touchstart", "mousedown"].forEach((t) => host.addEventListener(t, st, { passive: true })); host.style.touchAction = "none"; host.style.userSelect = "none"; host.style.webkitUserSelect = "none" }

function pointer(host) {
    const s = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, inside: false, down: false, t: 0, w: 1, h: 1, seen: false }
    const set = (e) => { const r = host.getBoundingClientRect(); s.tx = e.clientX - r.left; s.ty = e.clientY - r.top; if (!s.seen) { s.x = s.tx; s.y = s.ty; s.seen = true } }
    const mv = (e) => { set(e); s.inside = true }
    const lv = () => { s.inside = false }
    const dn = (e) => { set(e); s.inside = true; s.down = true; e.stopPropagation() }
    const up = () => { s.down = false }
    host.style.touchAction = "none"; host.style.userSelect = "none"
    host.addEventListener("pointermove", mv); host.addEventListener("pointerleave", lv); host.addEventListener("pointerdown", dn)
    host.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true }); window.addEventListener("pointerup", up)
    const fit = () => { s.w = Math.max(1, host.clientWidth); s.h = Math.max(1, host.clientHeight) }
    fit(); const ro = new ResizeObserver(fit); ro.observe(host)
    return { s, off: () => { host.removeEventListener("pointermove", mv); host.removeEventListener("pointerleave", lv); host.removeEventListener("pointerdown", dn); window.removeEventListener("pointerup", up); ro.disconnect() } }
}
function loop(s, fn) {
    let raf = 0, last = performance.now(), dead = false
    const tick = (now) => { if (dead) return; const dt = Math.min(0.033, (now - last) / 1000); last = now; s.t += dt; const k = Math.min(1, dt * 12); s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k; fn(dt); raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => { dead = true; cancelAnimationFrame(raf) }
}
function canvasStage(host, draw) {
    const cv = document.createElement("canvas"); cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block"
    host.appendChild(cv); const ctx = cv.getContext("2d")
    const P = pointer(host), s = P.s
    let dpr = 1
    const fit = () => { dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(s.w * dpr); cv.height = Math.round(s.h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0) }
    const ro = new ResizeObserver(fit); ro.observe(host); fit()
    const stop = loop(s, (dt) => draw(ctx, s, dt))
    return () => { stop(); ro.disconnect(); P.off(); if (cv.parentNode) cv.parentNode.removeChild(cv) }
}
const rrect = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath() }

// 1 — pull cord: a verlet rope hangs from the top; drag the orange handle down and let go to flip the whole stage light / dark
function cord(host) {
    const N = 16, pts = []
    let dark = false, mix = 0, grab = false, ring = 0, rx = 0, ry = 0, kick = 0, key = "", L = 10
    return canvasStage(host, (ctx, s, dt) => {
        const w = s.w, h = s.h
        if (key !== w + "x" + h) { key = w + "x" + h; pts.length = 0; L = Math.min(h * 0.38, 330) / N; for (let i = 0; i <= N; i++) pts.push({ x: w / 2, y: -12 + i * L, px: w / 2, py: -12 + i * L }) }
        const rest = -12 + N * L, last = pts[N]
        if (s.down && !grab && Math.hypot(s.tx - last.x, s.ty - last.y) < 48) grab = true
        if (!s.down && grab) { grab = false; if (last.y - rest > h * 0.06) { dark = !dark; ring = 0.001; rx = last.x; ry = last.y; kick = 1 } }
        const g = 1600 * dt * dt
        for (let i = 1; i <= N; i++) { const p = pts[i], vx = (p.x - p.px) * 0.986, vy = (p.y - p.py) * 0.986; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + g }
        if (grab) { last.x = s.tx; last.y = s.ty; last.px = last.x; last.py = last.y }
        for (let it = 0; it < 14; it++) {
            pts[0].x = w / 2; pts[0].y = -12
            for (let i = 0; i < N; i++) {
                const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-4, f = (d - L) / d
                const wa = i === 0 ? 0 : (i === N - 1 && grab ? 1 : 0.5), wb = i === 0 ? 1 : (i === N - 1 && grab ? 0 : 0.5)
                a.x += dx * f * wa; a.y += dy * f * wa; b.x -= dx * f * wb; b.y -= dy * f * wb
            }
        }
        host.style.cursor = grab ? "grabbing" : Math.hypot(s.tx - last.x, s.ty - last.y) < 48 ? "grab" : "default"
        mix += ((dark ? 1 : 0) - mix) * Math.min(1, dt * 7); kick = Math.max(0, kick - dt * 3)
        const bg = mixc(C.paper, C.ink, mix), fg = mixc(C.ink, C.paper, mix)
        ctx.globalAlpha = 1; ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h)
        const gl = ctx.createRadialGradient(w / 2, 0, 0, w / 2, 0, h * 0.95); gl.addColorStop(0, C.cream); gl.addColorStop(1, C.cream + "00")
        ctx.globalAlpha = 1 - mix; ctx.fillStyle = gl; ctx.fillRect(0, 0, w, h)
        const go = ctx.createRadialGradient(w / 2, 0, 0, w / 2, 0, h * 0.7); go.addColorStop(0, C.orange + "66"); go.addColorStop(1, C.orange + "00")
        ctx.globalAlpha = mix; ctx.fillStyle = go; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1
        const fs = Math.min(w * 0.2, h * 0.19) * (1 + kick * 0.05)
        ctx.fillStyle = fg; ctx.font = "700 " + fs + "px " + MONO; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(dark ? "DARK" : "LIGHT", w / 2, h * 0.66)
        ctx.fillStyle = C.grey; ctx.font = "500 11px " + MONO; ctx.fillText(grab ? "RELEASE" : "PULL THE CORD", w / 2, h * 0.66 + fs * 0.72); ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"
        ctx.strokeStyle = fg; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y)
        for (let i = 1; i <= N; i++) ctx.lineTo(pts[i].x, pts[i].y)
        ctx.stroke()
        const ang = Math.atan2(last.y - pts[N - 1].y, last.x - pts[N - 1].x) - Math.PI / 2
        ctx.save(); ctx.translate(last.x, last.y); ctx.rotate(ang); ctx.fillStyle = C.orange; rrect(ctx, -9, -4, 18, 46, 9); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.45)"; rrect(ctx, -4, 2, 3, 30, 1.5); ctx.fill(); ctx.restore()
        if (ring > 0) { ring += dt * 1.3; if (ring > 1) ring = 0; else { ctx.strokeStyle = C.orange; ctx.globalAlpha = 1 - ring; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(rx, ry, ring * h * 0.8, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1 } }
    })
}

// 2 — morphing pill: a dynamic-island style capsule that springs between idle, timer, music and call states
function pill(host) {
    host.style.background = C.paper; stopAll(host)
    el("div", "position:absolute;inset:0;background-image:radial-gradient(" + C.line + " 1.2px,transparent 1.5px);background-size:22px 22px;opacity:.8", host)
    const st = el("style", "", host)
    st.textContent = ".pfp{position:absolute;left:50%;top:17%;transform:translateX(-50%);background:#000;color:#fff;overflow:hidden;font-family:" + MONO + ";cursor:pointer;transition:width .62s cubic-bezier(.34,1.5,.5,1),height .62s cubic-bezier(.34,1.5,.5,1),border-radius .62s cubic-bezier(.34,1.5,.5,1),box-shadow .3s;box-shadow:0 18px 40px rgba(0,0,0,.18)}.pfp:hover{box-shadow:0 24px 54px rgba(0,0,0,.3)}.pfp .in{position:absolute;inset:0;display:flex;align-items:center;gap:12px;padding:0 20px;white-space:nowrap;animation:pfpIn .35s .2s both}@keyframes pfpIn{from{opacity:0;transform:scale(.9)}to{opacity:1;transform:none}}.pfp b{font-weight:700;font-size:13px}.pfp small{display:block;font-size:9.5px;letter-spacing:.06em;color:#9a9a9a;font-weight:500}.pfp .col{display:flex;flex-direction:column;gap:2px}.pfp .dot{width:8px;height:8px;border-radius:50%;background:" + C.orange + ";animation:pfpD 1.2s infinite}@keyframes pfpD{50%{opacity:.35;transform:scale(.7)}}.pfp .art{width:40px;height:40px;border-radius:12px;background:linear-gradient(135deg," + C.orange + ",#ffb27a);flex:none}.pfp .eq{margin-left:auto;display:flex;gap:3px;align-items:flex-end;height:22px}.pfp .eq u{width:3px;background:" + C.orange + ";border-radius:2px;animation:pfpE .9s infinite ease-in-out}.pfp .eq u:nth-child(2){animation-delay:.15s}.pfp .eq u:nth-child(3){animation-delay:.3s}.pfp .eq u:nth-child(4){animation-delay:.45s}.pfp .eq u:nth-child(5){animation-delay:.6s}@keyframes pfpE{0%,100%{height:5px}50%{height:22px}}.pfp .bar{margin-left:auto;width:56px;height:4px;border-radius:2px;background:#333;overflow:hidden}.pfp .bar u{display:block;height:100%;background:" + C.orange + "}.pfp button{font:700 10px " + MONO + ";letter-spacing:.06em;border:0;border-radius:999px;padding:11px 14px;cursor:pointer}.pfp .no{background:#2a2a2a;color:#fff}.pfp .ok{background:" + C.orange + ";color:#fff}.pfc{position:absolute;left:50%;top:44%;transform:translateX(-50%);display:flex;gap:8px}.pfc button{font:500 10px " + MONO + ";letter-spacing:.06em;text-transform:uppercase;border:1px solid " + C.ink + ";background:" + C.paper + ";color:" + C.ink + ";border-radius:999px;padding:8px 12px;cursor:pointer;transition:background .2s,color .2s}.pfc button.on,.pfc button:hover{background:" + C.ink + ";color:" + C.paper + "}"
    const S = {
        idle: { w: 132, h: 40, r: 20, html: '<i class="dot"></i><b>PHUC</b>' },
        timer: { w: 250, h: 62, r: 31, html: '<div class="col"><small>FOCUS</small><b class="tm">05:00</b></div><div class="bar"><u style="width:3%"></u></div>' },
        music: { w: 318, h: 70, r: 30, html: '<i class="art"></i><div class="col"><b>Mono Loop</b><small>PHUC VANG</small></div><div class="eq"><u></u><u></u><u></u><u></u><u></u></div>' },
        call: { w: 360, h: 112, r: 36, html: '<div class="col" style="flex:1"><small>INCOMING</small><b>Your brand</b></div><button class="no">DECLINE</button><button class="ok">ACCEPT</button>' },
        live: { w: 280, h: 62, r: 31, html: '<i class="dot"></i><div class="col"><small>CONNECTED</small><b class="tm">00:00</b></div><button class="no" style="margin-left:auto">END</button>' },
    }
    const order = ["idle", "timer", "music", "call"]
    const p = el("div", "", host); p.className = "pfp"
    const chips = el("div", "", host); chips.className = "pfc"
    el("div", "position:absolute;left:0;right:0;bottom:22px;text-align:center;font:500 10px " + MONO + ";letter-spacing:.06em;color:" + C.grey + ";text-transform:uppercase", host, "Click the pill  ·  or pick a state")
    let cur = "idle", iv = 0, sec = 0
    const btns = order.map((k) => { const b = el("button", "", chips, k); b.onclick = (e) => { e.stopPropagation(); set(k) }; return b })
    const set = (k) => {
        cur = k; window.clearInterval(iv); sec = 0
        const s = S[k]; p.style.width = s.w + "px"; p.style.height = s.h + "px"; p.style.borderRadius = s.r + "px"
        p.innerHTML = '<div class="in">' + s.html + "</div>"
        btns.forEach((b, i) => b.classList.toggle("on", order[i] === k || (k === "live" && order[i] === "call")))
        const tm = p.querySelector(".tm"), bar = p.querySelector(".bar u")
        if (k === "timer" || k === "live") iv = window.setInterval(() => { sec++; if (!tm) return; if (k === "timer") { const left = 300 - sec; tm.textContent = "0" + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0"); if (bar) bar.style.width = Math.min(100, 3 + sec * 3) + "%" } else tm.textContent = "00:" + String(sec).padStart(2, "0") }, 1000)
        const ok = p.querySelector(".ok"), no = p.querySelector(".no")
        if (ok) ok.onclick = (e) => { e.stopPropagation(); set("live") }
        if (no) no.onclick = (e) => { e.stopPropagation(); set("idle") }
    }
    p.onclick = () => { if (cur === "live") set("idle"); else set(order[(order.indexOf(cur) + 1) % order.length]) }
    set("idle")
    return () => { window.clearInterval(iv); while (host.firstChild) host.removeChild(host.firstChild) }
}

// 3 — liquid tabs: two blobs share one gooey SVG filter, so the highlight stretches and snaps between tabs; drag across the bar to scrub
function tabs(host) {
    host.style.background = C.paper; stopAll(host)
    const id = "pfgoo" + Math.floor(Math.random() * 1e6)
    el("div", "position:absolute;width:0;height:0", host).innerHTML = '<svg width="0" height="0"><defs><filter id="' + id + '"><feGaussianBlur in="SourceGraphic" stdDeviation="9" result="b"/><feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10"/></filter></defs></svg>'
    const items = [["BRAND", "Identity, logo systems and guidelines that scale."], ["WEB", "Marketing sites and storefronts built to convert."], ["MOTION", "Micro-interactions and loops that give UI a pulse."], ["CODE", "Design to production with React and Framer."], ["SOCIAL", "Campaign kits and templates for daily posting."]]
    const st = el("style", "", host); st.textContent = "@keyframes pfTabIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}"
    const wrap = el("div", "position:absolute;left:50%;top:50%;transform:translate(-50%,-58%);width:min(640px,88%)", host)
    const bar = el("div", "position:relative;height:70px;background:" + C.cream + ";border-radius:35px;padding:7px;box-sizing:border-box;touch-action:none;cursor:pointer", wrap)
    const goo = el("div", "position:absolute;inset:7px;filter:url(#" + id + ")", bar)
    const mk = (ms) => el("div", "position:absolute;top:0;bottom:0;left:0;width:20%;border-radius:28px;background:" + C.orange + ";transition:left " + ms + "ms cubic-bezier(.5,0,.2,1)", goo)
    const A = mk(340), B = mk(760)
    const row = el("div", "position:relative;display:grid;grid-template-columns:repeat(5,1fr);height:100%;align-items:center;pointer-events:none", bar)
    const labs = items.map((it) => el("div", "text-align:center;font:700 12px " + MONO + ";letter-spacing:.06em;transition:color .25s .08s", row, it[0]))
    const num = el("div", "margin-top:34px;font:500 10px " + MONO + ";letter-spacing:.06em;color:" + C.grey, wrap)
    const ttl = el("div", "margin-top:6px;font:700 " + Math.round(Math.min(56, host.clientWidth / 11)) + "px/1 " + MONO + ";color:" + C.ink + ";text-transform:uppercase", wrap)
    const dsc = el("div", "margin-top:12px;font:400 13px/1.5 " + MONO + ";color:" + C.grey + ";max-width:440px", wrap)
    let idx = -1
    const set = (i) => {
        i = clamp(i, 0, 4); if (i === idx) return; idx = i
        A.style.left = i * 20 + "%"; B.style.left = i * 20 + "%"
        labs.forEach((l, k) => { l.style.color = k === i ? "#fff" : C.ink })
        num.textContent = String(i + 1).padStart(2, "0") + " / 05"; ttl.textContent = items[i][0]; dsc.textContent = items[i][1]
        ;[num, ttl, dsc].forEach((e, k) => { e.style.animation = "none"; void e.offsetWidth; e.style.animation = "pfTabIn .5s " + k * 0.05 + "s both" })
    }
    const at = (e) => { const r = bar.getBoundingClientRect(); return Math.floor(((e.clientX - r.left - 7) / (r.width - 14)) * 5) }
    let down = false
    bar.addEventListener("pointerdown", (e) => { down = true; set(at(e)) })
    window.addEventListener("pointermove", (e) => { if (down) set(at(e)) })
    const up = () => { down = false }; window.addEventListener("pointerup", up)
    A.style.transition = "left 340ms cubic-bezier(.5,0,.2,1)"; set(2)
    return () => { window.removeEventListener("pointerup", up); while (host.firstChild) host.removeChild(host.firstChild) }
}

// 4 — combination lock: four drum wheels (drag, scroll or tap above / below); dial in the year I started and the lock springs open
function lock(host) {
    host.style.background = C.paper; stopAll(host)
    const TARGET = [2, 0, 2, 6], RH = 56
    const root = el("div", "position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;user-select:none", host)
    const sh = el("div", "height:66px;transition:transform .55s cubic-bezier(.34,1.56,.5,1);transform-origin:20px 100%", root)
    sh.innerHTML = '<svg width="124" height="66" viewBox="0 0 124 66" style="display:block"><path d="M22 66 V34 a40 40 0 0 1 80 0 V66" fill="none" stroke="#000" stroke-width="11" stroke-linecap="round"/></svg>'
    const body = el("div", "display:flex;gap:10px;padding:22px;border-radius:26px;background:#000;transition:background .4s;box-shadow:0 26px 54px rgba(0,0,0,.2)", root)
    const msg = el("div", "margin-top:26px;font:500 10px " + MONO + ";letter-spacing:.06em;text-transform:uppercase;color:" + C.grey + ";transition:color .3s", root, "Hint · the year I started")
    const W = [7, 3, 5, 1].map((v) => {
        const d = el("div", "position:relative;width:66px;height:" + RH * 3 + "px;overflow:hidden;border-radius:12px;background:" + C.cream + ";perspective:460px;touch-action:none;cursor:ns-resize", body)
        const spans = [-2, -1, 0, 1, 2].map(() => el("span", "position:absolute;left:0;right:0;top:50%;text-align:center;font:700 36px/1 " + MONO + ";color:#000;will-change:transform", d))
        const w = { d, spans, pos: v, target: v, drag: false, y0: 0, p0: 0, moved: 0, vel: 0, prev: v }
        d.addEventListener("pointerdown", (e) => { w.drag = true; w.y0 = e.clientY; w.p0 = w.pos; w.moved = 0; d.setPointerCapture(e.pointerId) })
        d.addEventListener("pointermove", (e) => { if (!w.drag) return; w.moved = Math.max(w.moved, Math.abs(e.clientY - w.y0)); w.pos = w.p0 - (e.clientY - w.y0) / RH })
        const rel = (e) => { if (!w.drag) return; w.drag = false; if (w.moved < 5) { const r = d.getBoundingClientRect(), f = (e.clientY - r.top) / r.height; w.target = Math.round(w.pos) + (f < 0.34 ? -1 : f > 0.66 ? 1 : 0) } else w.target = Math.round(w.pos + w.vel * 0.12) }
        d.addEventListener("pointerup", rel); d.addEventListener("pointercancel", rel)
        d.addEventListener("wheel", (e) => { e.preventDefault(); e.stopPropagation(); w.target = Math.round(w.target) + (e.deltaY > 0 ? 1 : -1) }, { passive: false })
        return w
    })
    let raf = 0, last = performance.now(), open = false
    const tick = (now) => {
        const dt = Math.min(0.033, (now - last) / 1000); last = now
        let ok = true
        W.forEach((w, i) => {
            if (!w.drag) w.pos += (w.target - w.pos) * Math.min(1, dt * 13)
            w.vel = (w.pos - w.prev) / Math.max(dt, 0.001); w.prev = w.pos
            const c = Math.round(w.pos)
            w.spans.forEach((sp, k) => {
                const o = k - 2, off = c + o - w.pos, a = Math.abs(off), dgt = (((c + o) % 10) + 10) % 10
                sp.textContent = String(dgt)
                sp.style.transform = "translateY(calc(-50% + " + (off * RH).toFixed(1) + "px)) rotateX(" + (-off * 30).toFixed(1) + "deg) scale(" + (1 - a * 0.14).toFixed(3) + ")"
                sp.style.opacity = String(clamp(1 - a * 0.42, 0, 1))
                sp.style.color = (((c % 10) + 10) % 10 === TARGET[i] && a < 0.5 && o === 0 && open) ? C.orange : "#000"
            })
            if ((((Math.round(w.target) % 10) + 10) % 10) !== TARGET[i] || Math.abs(w.pos - w.target) > 0.06 || w.drag) ok = false
        })
        if (ok !== open) {
            open = ok
            sh.style.transform = open ? "translateY(-24px) rotate(-16deg)" : "none"
            body.style.background = open ? C.orange : "#000"
            msg.textContent = open ? "Unlocked  ·  thanks for playing" : "Hint · the year I started"
            msg.style.color = open ? C.orange : C.grey
        }
        raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); while (host.firstChild) host.removeChild(host.firstChild) }
}

// 5 — rotary dial: drag the ring, it keeps its momentum and clicks into detents; the centre follows the item under the pointer
function dial(host) {
    host.style.background = C.paper; stopAll(host)
    const items = [["BRAND", "Identity & systems"], ["WEB", "Sites that convert"], ["UI/UX", "Flows & interfaces"], ["MOTION", "A pulse for the UI"], ["CODE", "Design to production"], ["SOCIAL", "Daily content kits"]]
    const NS = "http://www.w3.org/2000/svg"
    const box = el("div", "position:absolute;inset:0;display:flex;align-items:center;justify-content:center", host)
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 400 400"); svg.style.cssText = "height:94%;aspect-ratio:1;max-width:96%;touch-action:none;cursor:grab;overflow:visible"; box.appendChild(svg)
    const mk = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach((k) => n.setAttribute(k, attrs[k])); (parent || svg).appendChild(n); return n }
    mk("circle", { cx: 200, cy: 200, r: 188, fill: "none", stroke: C.line, "stroke-width": 1 })
    const ringG = mk("g", {})
    for (let i = 0; i < 72; i++) { const a = i * 5, big = i % 6 === 0, r1 = big ? 166 : 174, r2 = 182, rad = (a - 90) * Math.PI / 180; mk("line", { x1: 200 + Math.cos(rad) * r1, y1: 200 + Math.sin(rad) * r1, x2: 200 + Math.cos(rad) * r2, y2: 200 + Math.sin(rad) * r2, stroke: big ? C.ink : C.grey, "stroke-width": big ? 2 : 1 }, ringG) }
    const gs = items.map((it) => { const g = mk("g", {}); const t = mk("text", { "text-anchor": "middle", "dominant-baseline": "middle", "font-family": MONO, "font-weight": 700, "font-size": 17 }, g); t.textContent = it[0]; return { g, t } })
    mk("circle", { cx: 200, cy: 200, r: 82, fill: C.cream })
    const num = mk("text", { x: 200, y: 168, "text-anchor": "middle", "font-family": MONO, "font-size": 9.5, "font-weight": 500, fill: C.grey }); const nm = mk("text", { x: 200, y: 206, "text-anchor": "middle", "font-family": MONO, "font-size": 28, "font-weight": 700, fill: C.ink }); const ds = mk("text", { x: 200, y: 232, "text-anchor": "middle", "font-family": MONO, "font-size": 9.5, fill: C.grey })
    const ptr = mk("path", { d: "M200 30 L187 5 L213 5 Z", fill: C.orange })
    el("div", "position:absolute;left:0;right:0;bottom:16px;text-align:center;font:500 10px " + MONO + ";letter-spacing:.06em;color:" + C.grey + ";text-transform:uppercase;pointer-events:none", host, "Drag the ring  ·  scroll to click through")
    let a = 0, target = 0, drag = false, lastAng = 0, vel = 0, sel = -1, pulse = 0, raf = 0, last = performance.now()
    const angOf = (e) => { const r = svg.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI }
    svg.addEventListener("pointerdown", (e) => { drag = true; lastAng = angOf(e); vel = 0; svg.setPointerCapture(e.pointerId); svg.style.cursor = "grabbing" })
    svg.addEventListener("pointermove", (e) => { if (!drag) return; const n = angOf(e); let d = n - lastAng; if (d > 180) d -= 360; if (d < -180) d += 360; lastAng = n; a += d; vel = vel * 0.6 + d * 0.4 * 60 * 0.4; target = a })
    const rel = () => { if (!drag) return; drag = false; svg.style.cursor = "grab"; target = Math.round((a + vel * 0.2) / 60) * 60 }
    svg.addEventListener("pointerup", rel); svg.addEventListener("pointercancel", rel)
    svg.addEventListener("wheel", (e) => { e.preventDefault(); e.stopPropagation(); target = Math.round(target / 60) * 60 + (e.deltaY > 0 ? 60 : -60) }, { passive: false })
    const show = (i) => { num.textContent = String(i + 1).padStart(2, "0") + " / 06"; nm.textContent = items[i][0]; ds.textContent = items[i][1] }
    show(0)
    const tick = (now) => {
        const dt = Math.min(0.033, (now - last) / 1000); last = now
        if (!drag) a += (target - a) * Math.min(1, dt * 9)
        ringG.setAttribute("transform", "rotate(" + a.toFixed(2) + " 200 200)")
        const cur = (((-Math.round(a / 60)) % 6) + 6) % 6
        gs.forEach((o, i) => { const th = a + i * 60; o.g.setAttribute("transform", "translate(200 200) rotate(" + th.toFixed(2) + ") translate(0 -128)"); o.t.setAttribute("transform", "rotate(" + (-th).toFixed(2) + ")"); o.t.setAttribute("fill", i === cur ? C.orange : C.ink); o.t.setAttribute("font-size", i === cur ? 19 : 15) })
        if (cur !== sel) { sel = cur; pulse = 1; show(cur) }
        pulse = Math.max(0, pulse - dt * 5)
        ptr.setAttribute("transform", "translate(200 18) scale(" + (1 + pulse * 0.45).toFixed(3) + ") translate(-200 -18)")
        raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); while (host.firstChild) host.removeChild(host.firstChild) }
}

// ---------------------------------------------------------------- ASCII landmarks (ported from the Profile project, PF_Hero)
// Vietnamese landmarks drawn as characters on a dot grid; hover lights them up and reveals the accents, the cursor wakes the glyphs.
const RAMP = " .:-=+x369#X0".split(""), NOISE = "+=x#90X3:6".split("")
let K = 1
const RED = "#f00"
let GY = 0, TOPY = 0, CX = 0.5
const frame = (w, h) => { const gy = GY || h * 0.86, top = TOPY || h * 0.1, s = Math.min(w >= 900 ? w * 0.5 : w * 0.9, gy - top)
    return { X: (u) => w * CX + u * K * s / 2, Y: (v) => gy - v * s, s } }
const shade = (g, x0, x1) => { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, "#fff"); gr.addColorStop(1, "#6a6a6a"); return gr }
const cut = (g) => { g.fillStyle = "#000"; g.strokeStyle = "#000" }
const MARKS = [
    { name: "Landmark 81", k: 2.0, place: "Sài Gòn", draw: (g, w, h) => { const { X, Y } = frame(w, h)
        const cols = [[-.2, -.12, .52], [-.12, -.05, .76], [-.05, .05, .92], [.05, .12, .8], [.12, .2, .6]]
        for (const [a, b, t] of cols) { g.fillStyle = shade(g, X(a), X(b)); g.fillRect(X(a), Y(t), X(b) - X(a), Y(0) - Y(t)) }
        cut(g); for (let v = .03; v < .92; v += .028) g.fillRect(X(-.21), Y(v), X(.21) - X(-.21), 1.2)
        for (const [a] of cols.slice(1)) g.fillRect(X(a) - .6, Y(.92), 1.2, Y(0) - Y(.92))
        g.fillStyle = "#fff"; g.fillRect(X(-.006), Y(1.0), X(.006) - X(-.006), Y(.92) - Y(1.0)); g.fillStyle = RED; g.fillRect(X(-.014), Y(1.0), X(.014) - X(-.014), Y(.97) - Y(1.0))
        g.fillRect(X(-.05), Y(.92), X(.05) - X(-.05), Y(.9) - Y(.92)) } },
    { name: "Bitexco Financial Tower", k: 1.5, place: "Sài Gòn", draw: (g, w, h) => { const { X, Y, s } = frame(w, h)
        const Z = 1.6, OFF = .4; g.save(); g.beginPath(); g.rect(0, 0, w, Y(0)); g.clip(); g.translate(X(0), Y(0)); g.scale(Z, Z); g.translate(-X(0), -Y(0) + OFF * s)
        g.fillStyle = shade(g, X(-.17), X(.17)); g.beginPath()
        g.moveTo(X(-.12), Y(0)); g.bezierCurveTo(X(-.17), Y(.3), X(-.17), Y(.62), X(-.1), Y(.86)); g.quadraticCurveTo(X(-.07), Y(.95), X(-.05), Y(1.0))
        g.lineTo(X(.02), Y(.93)); g.lineTo(X(.09), Y(.86))
        g.bezierCurveTo(X(.15), Y(.66), X(.17), Y(.32), X(.12), Y(0)); g.closePath(); g.fill()
        cut(g); for (let v = .02; v < .9; v += .022) g.fillRect(X(-.2), Y(v), X(.4) - X(0), Math.max(1, (Y(0) - Y(.006))))
        g.fillRect(X(.035), Y(.92), X(.012) - X(0), Y(.02) - Y(.92))
        g.fillStyle = "#cfcfcf"; g.beginPath(); g.moveTo(X(.11), Y(.735)); g.lineTo(X(.26), Y(.735)); g.lineTo(X(.13), Y(.67)); g.closePath(); g.fill()
        g.fillStyle = RED; g.beginPath(); g.ellipse(X(.235), Y(.75), X(.125) - X(0), Y(.728) - Y(.75), 0, 0, 7); g.fill()
        g.fillStyle = "#fff"; g.fillRect(X(.12), Y(.765), X(.35) - X(.12), Y(.757) - Y(.765))
        g.fillStyle = RED; g.beginPath(); g.moveTo(X(-.05), Y(1.0)); g.lineTo(X(-.02), Y(.955)); g.lineTo(X(-.075), Y(.95)); g.closePath(); g.fill()
        g.restore() } },
    { name: "Tháp Rùa", k: 1.5, place: "Hà Nội", draw: (g, w, h) => { const { X, Y } = frame(w, h)
        g.fillStyle = "#8a8a8a"; for (let v = .01; v < .1; v += .024) g.fillRect(X(-.72 + v * 2.2), Y(v), X(.72 - v * 2.2) - X(-.72 + v * 2.2), 2)
        g.fillStyle = shade(g, X(-.6), X(.6)); g.beginPath(); g.moveTo(X(-.6), Y(.1)); g.quadraticCurveTo(X(0), Y(.24), X(.6), Y(.1)); g.closePath(); g.fill()
        const tier = (a, b, half, arches) => { g.fillStyle = shade(g, X(-half), X(half)); g.fillRect(X(-half), Y(b), X(half) - X(-half), Y(a) - Y(b))
            g.fillStyle = "#fff"; g.fillRect(X(-half - .04), Y(b + .02), X(half + .04) - X(-half - .04), Y(b) - Y(b + .02))
            cut(g); const step = (2 * half) / arches; for (let n = 0; n < arches; n++) { const cu = -half + step * (n + .5), r = step * .28
                g.beginPath(); g.moveTo(X(cu - r), Y(a + .01)); g.lineTo(X(cu - r), Y(a + (b - a) * .55)); g.arc(X(cu), Y(a + (b - a) * .55), X(r) - X(0), Math.PI, 0); g.lineTo(X(cu + r), Y(a + .01)); g.fill() } }
        tier(.17, .44, .32, 4); tier(.46, .66, .22, 3); tier(.68, .82, .13, 2)
        g.fillStyle = "#fff"; g.beginPath(); g.moveTo(X(-.17), Y(.84)); g.quadraticCurveTo(X(0), Y(.9), X(.17), Y(.84)); g.lineTo(X(.1), Y(.82)); g.lineTo(X(-.1), Y(.82)); g.closePath(); g.fill()
        g.fillStyle = RED; g.beginPath(); g.ellipse(X(0), Y(.92), X(.035) - X(0), Y(.88) - Y(.92), 0, 0, 7); g.fill(); g.fillRect(X(-.006), Y(.97), X(.012) - X(0), Y(.9) - Y(.97)) } },
    { name: "Chùa Một Cột", k: 1.45, place: "Hà Nội", draw: (g, w, h) => { const { X, Y } = frame(w, h)
        g.fillStyle = shade(g, X(-.06), X(.06)); g.fillRect(X(-.05), Y(.36), X(.05) - X(-.05), Y(.06) - Y(.36))
        g.fillStyle = "#ddd"; g.fillRect(X(-.34), Y(.4), X(.34) - X(-.34), Y(.36) - Y(.4))
        g.fillStyle = shade(g, X(-.22), X(.22)); g.fillRect(X(-.22), Y(.56), X(.22) - X(-.22), Y(.4) - Y(.56))
        cut(g); for (let u = -.18; u < .2; u += .09) g.fillRect(X(u), Y(.54), X(u + .05) - X(u), Y(.43) - Y(.54))
        const roof = (b, t, half) => { g.fillStyle = "#fff"; g.beginPath(); g.moveTo(X(-half - .06), Y(b + .05))
            g.quadraticCurveTo(X(-half * .6), Y(b), X(-half * .25), Y(t)); g.lineTo(X(half * .25), Y(t)); g.quadraticCurveTo(X(half * .6), Y(b), X(half + .06), Y(b + .05))
            g.lineTo(X(half), Y(b - .01)); g.lineTo(X(-half), Y(b - .01)); g.closePath(); g.fill() }
        roof(.56, .7, .4); roof(.72, .84, .22); g.fillStyle = RED; g.fillRect(X(-.46), Y(.62), X(.06) - X(0), Y(.58) - Y(.62)); g.fillRect(X(.4), Y(.62), X(.06) - X(0), Y(.58) - Y(.62)); g.beginPath(); g.arc(X(0), Y(.88), (X(.03) - X(0)), 0, 7); g.fill()
        g.fillStyle = "#888"; for (let v = .01; v < .07; v += .022) g.fillRect(X(-.7 + v * 2), Y(v), X(.7 - v * 2) - X(-.7 + v * 2), 1.4) } },
    { name: "Nhà thờ Đức Bà", k: 1.55, place: "Sài Gòn", cross: { u: 0, v: .62 }, draw: (g, w, h) => { const { X, Y } = frame(w, h)
        const tower = (a, b) => { g.fillStyle = shade(g, X(a), X(b)); g.fillRect(X(a), Y(.66), X(b) - X(a), Y(0) - Y(.66))
            g.beginPath(); g.moveTo(X(a - .01), Y(.66)); g.lineTo(X((a + b) / 2), Y(.95)); g.lineTo(X(b + .01), Y(.66)); g.closePath(); g.fill()
            g.fillStyle = RED; g.fillRect(X((a + b) / 2) - 1.5, Y(1.0), 3, Y(.95) - Y(1.0)); g.fillRect(X((a + b) / 2 - .02), Y(.985), X(.04) - X(0), 3) }
        tower(-.44, -.24); tower(.24, .44)
        g.fillStyle = shade(g, X(-.24), X(.24)); g.fillRect(X(-.24), Y(.5), X(.24) - X(-.24), Y(0) - Y(.5))
        g.beginPath(); g.moveTo(X(-.24), Y(.5)); g.lineTo(X(0), Y(.62)); g.lineTo(X(.24), Y(.5)); g.closePath(); g.fill()
        g.fillStyle = RED; g.beginPath(); g.arc(X(0), Y(.38), X(.075) - X(0), 0, 7); g.fill()
        cut(g); g.beginPath(); g.arc(X(0), Y(.38), X(.03) - X(0), 0, 7); g.fill()
        for (const u of [-.12, 0, .12]) { g.beginPath(); g.moveTo(X(u - .04), Y(0)); g.lineTo(X(u - .04), Y(.16)); g.arc(X(u), Y(.16), X(.04) - X(0), Math.PI, 0); g.lineTo(X(u + .04), Y(0)); g.fill() }
        for (const u of [-.37, .31]) for (const v of [.2, .42]) g.fillRect(X(u), Y(v + .1), X(.06) - X(0), Y(v) - Y(v + .1)) } },
    { name: "Chợ Bến Thành", k: 1.22, place: "Sài Gòn", draw: (g, w, h) => { const { X, Y } = frame(w, h)
        g.fillStyle = shade(g, X(-.7), X(.7)); g.fillRect(X(-.7), Y(.34), X(.7) - X(-.7), Y(0) - Y(.34))
        g.fillStyle = "#cfcfcf"; g.fillRect(X(-.74), Y(.38), X(.74) - X(-.74), Y(.34) - Y(.38))
        g.fillStyle = shade(g, X(-.15), X(.15)); g.fillRect(X(-.15), Y(.72), X(.15) - X(-.15), Y(0) - Y(.72))
        g.beginPath(); g.moveTo(X(-.18), Y(.72)); g.lineTo(X(0), Y(.84)); g.lineTo(X(.18), Y(.72)); g.closePath(); g.fill()
        g.fillStyle = "#fff"; g.fillRect(X(-.012), Y(.92), X(.024) - X(0), Y(.84) - Y(.92))
        g.fillStyle = RED; g.beginPath(); g.arc(X(0), Y(.57), X(.075) - X(0), 0, 7); g.fill()
        cut(g); g.fillRect(X(-.004), Y(.62), 2, Y(.57) - Y(.62)); g.fillRect(X(0), Y(.572), X(.04) - X(0), 2)
        g.beginPath(); g.moveTo(X(-.08), Y(0)); g.lineTo(X(-.08), Y(.2)); g.arc(X(0), Y(.2), X(.08) - X(0), Math.PI, 0); g.lineTo(X(.08), Y(0)); g.fill()
        for (let u = -.64; u < .6; u += .12) { if (Math.abs(u + .03) < .2) continue; g.fillRect(X(u), Y(.27), X(.06) - X(0), Y(.1) - Y(.27)) } } },
]
function asciiCycle(host) {
    host.style.background = "#0A0A0A"; stopAll(host)
    const cv = document.createElement("canvas"); cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;cursor:pointer"; host.appendChild(cv)
    const ctx = cv.getContext("2d"), P = pointer(host), s = P.s
    let cols = 0, rows = 0, cw = 10, ch = 14, fields = [], rnd = new Float32Array(0), glow = 0, W = 0, H = 0
    let cur = 0, prev = -1, tStart = performance.now()
    const HOLD = 5000
    const build = () => {
        const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return
        W = w; H = h; cw = w < 420 ? 8 : 10; ch = Math.round(cw * 1.4); cols = Math.ceil(w / cw); rows = Math.ceil(h / ch)
        GY = h * 0.86; TOPY = Math.max(72, h * 0.09); CX = 0.5
        const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        const S = 3, o = document.createElement("canvas"); o.width = cols * S; o.height = rows * S; const g = o.getContext("2d", { willReadFrequently: true })
        fields = MARKS.map((m) => {
            g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#000"; g.fillRect(0, 0, o.width, o.height); g.setTransform(cols * S / w, 0, 0, rows * S / h, 0, 0); K = m.k; m.draw(g, w, h); K = 1
            const im = g.getImageData(0, 0, o.width, o.height).data, d = new Float32Array(cols * rows), r = new Uint8Array(cols * rows)
            for (let j = 0; j < rows; j++) for (let ii = 0; ii < cols; ii++) { let L = 0, R = 0
                for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = ((j * S + y) * o.width + ii * S + x) * 4; L += Math.max(im[k], im[k + 1]) / 255; if (im[k] > 150 && im[k + 1] < 90) R++ }
                d[j * cols + ii] = L / (S * S); r[j * cols + ii] = R * 2 > S * S ? 1 : 0 }
            if (m.cross) {
                const f = frame(w, h), b = Math.round(f.X(m.cross.u) / cw), jBot = Math.floor(f.Y(m.cross.v) / ch)
                const put = (ci, cj) => { if (ci < 0 || cj < 0 || ci >= cols || cj >= rows) return; const k = cj * cols + ci; d[k] = 1; r[k] = 1 }
                const Hh = 8, ARM = 2, HALF = 3
                for (let j = 0; j < Hh; j++) for (let ii = -1; ii < 1; ii++) put(b + ii, jBot - j)
                for (let j = 0; j < ARM; j++) for (let ii = -HALF; ii < HALF; ii++) put(b + ii, jBot - (Hh - 1) + 2 + j)
            }
            return { d, r }
        })
        rnd = new Float32Array(cols * rows).map(() => Math.random())
    }
    build(); const ro = new ResizeObserver(build); ro.observe(host)
    const next = () => { prev = cur; cur = (cur + 1) % MARKS.length; tStart = performance.now(); rnd = rnd.map(() => Math.random()) }
    const click = () => next(); host.addEventListener("click", click)
    const stop = loop(s, () => {
        if (!fields.length) return
        const now = performance.now(); glow += ((s.inside ? 1 : 0) - glow) * 0.08
        if (now - tStart > HOLD) next()
        ctx.fillStyle = "#0A0A0A"; ctx.fillRect(0, 0, W, H)
        ctx.font = "700 " + Math.round(cw * 1.32) + "px " + MONO; ctx.textBaseline = "top"
        const tr = Math.min(1, (now - tStart) / (prev < 0 ? 900 : 750)), R2 = Math.pow(Math.min(W, H) * 0.16, 2)
        const A = prev < 0 ? null : fields[prev], B = fields[cur]
        for (let j = 0; j < rows; j++) for (let ii = 0; ii < cols; ii++) {
            const k = j * cols + ii, x = ii * cw, y = j * ch, inB = rnd[k] < tr
            if (!inB && !A) { if (Math.abs(rnd[k] - tr) < 0.1) { ctx.fillStyle = "rgba(237,234,227,.3)"; ctx.fillText(NOISE[(Math.random() * NOISE.length) | 0], x, y) } continue }
            if (tr < 1 && Math.abs(rnd[k] - tr) < 0.1) { ctx.fillStyle = "rgba(237,234,227," + (0.3 + glow * 0.4) + ")"; ctx.fillText(NOISE[(Math.random() * NOISE.length) | 0], x, y); continue }
            const F = inB ? B : A, v = F.d[k], red = F.r[k] === 1
            const dx = x + cw / 2 - s.x, dy = y + ch / 2 - s.y, near = s.inside ? Math.exp(-(dx * dx + dy * dy) / R2) : 0
            if (v < 0.05 && (near < 0.15 || Math.random() > near * 0.22)) continue
            const vv = v < 0.05 ? 0.12 : Math.min(1, v + near * 0.2)
            let c = RAMP[Math.min(RAMP.length - 1, 3 + ((Math.pow(vv, 0.8) * (RAMP.length - 3)) | 0))]
            if (Math.random() < 0.02 + glow * 0.03 + near * 0.35) c = NOISE[(Math.random() * NOISE.length) | 0]
            ctx.fillStyle = red ? "rgba(254,80,0," + (0.72 + glow * 0.28 + near * 0.2) + ")" : "rgba(237,234,227," + (0.26 + vv * 0.42 + glow * 0.3 + near * 0.3) + ")"
            ctx.fillText(c, x, y)
        }
        ctx.fillStyle = "rgba(237,234,227,.5)"; ctx.font = "500 10px " + MONO; ctx.textAlign = "right"; ctx.fillText((MARKS[cur].name + " — " + MARKS[cur].place).toUpperCase(), W - 16, H - 26)
        ctx.textAlign = "left"; ctx.fillText(String(cur + 1).padStart(2, "0") + " / " + String(MARKS.length).padStart(2, "0"), 16, H - 26)
    })
    return () => { stop(); host.removeEventListener("click", click); ro.disconnect(); P.off(); if (cv.parentNode) cv.parentNode.removeChild(cv) }
}
// ---------------------------------------------------------------- sticker slap: click to stick up to 50 stickers on the stage (drag to move, right-click to peel one off)
const STICKER_URLS = ["/_fc/images/yfqXhDdjmkHvo84BGw6IOyuh8c.png", "/_fc/images/xxL3MCdRg3dPIMJEkkFqJnMUbg.png", "/_fc/images/Id2vapnQEe9cMfmsB7nDJgdw.png", "/_fc/images/QkDNeudp7hIRuS59BlyIANmH9xk.png", "/_fc/images/m3ZXRwczlkrNBSrjtXyZ7Vzmedc.png", "/_fc/images/AO07Gj2CLt9Ve0hi1lGwWGo9ZkE.png", "/_fc/images/mCv0MkCnTPVO0zn2i7azBcc38Ic.png", "/_fc/images/B6GhdvvFOphBImgAqKLiDZKxwkw.png"]
const STICKER_W = [0.26, 0.25, 0.25, 0.25, 0.24, 0.19, 0.15, 0.2]   // width as a share of the stage, so each sticker keeps its natural scale
const MAX_STICKERS = 50
let PLACED = []   // survives switching away from the piece and back
let BAG = []
let SAC = null
const sMuted = () => typeof window === "undefined" || window.__pfMuted !== false   // follows the site AUDIO switch (default off), like the Works stickers
const sAudio = () => { if (sMuted()) return null; if (!SAC) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; SAC = new A() } if (SAC.state === "suspended") SAC.resume().catch(() => {}); return SAC }
function noiseBuf(a, dur) { const n = Math.max(8, Math.floor(a.sampleRate * dur)), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2); return b }
function slapSound(power) {
    const a = sAudio(); if (!a) return
    const t = a.currentTime, v = 0.5 * (power || 1)
    const o = a.createOscillator(), og = a.createGain(); o.type = "sine"; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.11)
    og.gain.setValueAtTime(0.0001, t); og.gain.linearRampToValueAtTime(0.55 * v, t + 0.004); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.13); o.connect(og); og.connect(a.destination); o.start(t); o.stop(t + 0.15)
    const s = a.createBufferSource(), lp = a.createBiquadFilter(), sg = a.createGain(); s.buffer = noiseBuf(a, 0.09); lp.type = "lowpass"; lp.frequency.value = 2600; sg.gain.value = 0.7 * v; s.connect(lp); lp.connect(sg); sg.connect(a.destination); s.start(t)
    const c = a.createBufferSource(), hp = a.createBiquadFilter(), cg = a.createGain(); c.buffer = noiseBuf(a, 0.025); hp.type = "highpass"; hp.frequency.value = 4200; cg.gain.value = 0.25 * v; c.connect(hp); hp.connect(cg); cg.connect(a.destination); c.start(t)
}
function peelSound() {
    const a = sAudio(); if (!a) return
    const t = a.currentTime, s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain()
    s.buffer = noiseBuf(a, 0.16); bp.type = "bandpass"; bp.Q.value = 2.4; bp.frequency.setValueAtTime(1100, t); bp.frequency.exponentialRampToValueAtTime(3800, t + 0.15)
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.32, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); s.connect(bp); bp.connect(g); g.connect(a.destination); s.start(t)
}
function nextSticker() { if (!BAG.length) { BAG = STICKER_URLS.map((u, i) => i); for (let i = BAG.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = BAG[i]; BAG[i] = BAG[j]; BAG[j] = t } } return BAG.pop() }
function stickerSlap(host) {
    host.style.background = C.paper; stopAll(host); host.style.cursor = "crosshair"
    el("div", "position:absolute;inset:0;background-image:radial-gradient(" + C.line + " 1.2px,transparent 1.5px);background-size:22px 22px;opacity:.7;pointer-events:none", host)
    const st = el("style", "", host)
    st.textContent = "@keyframes pfSlap{0%{transform:scale(1.9) rotate(-10deg);opacity:0;filter:drop-shadow(0 30px 24px rgba(0,0,0,.4))}30%{opacity:1}62%{transform:scale(.93) rotate(1.5deg);filter:drop-shadow(0 1px 1px rgba(0,0,0,.35))}82%{transform:scale(1.03)}100%{transform:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.28))}}@keyframes pfPeelOff{to{transform:translateY(-26px) rotate(14deg) scale(.7);opacity:0}}@keyframes pfRing{0%{transform:translate(-50%,-50%) scale(.2);opacity:.55}100%{transform:translate(-50%,-50%) scale(1.5);opacity:0}}.pfs{position:absolute;touch-action:none;cursor:grab;-webkit-user-drag:none}.pfs img{display:block;width:100%;height:auto;pointer-events:none;user-select:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.28));transition:transform .18s cubic-bezier(.3,1.6,.5,1),filter .18s}.pfs:hover img{transform:scale(1.05) rotate(-2deg);filter:drop-shadow(0 9px 10px rgba(0,0,0,.3))}.pfs.lift{cursor:grabbing}.pfs.lift img{transform:scale(1.12) rotate(-4deg);filter:drop-shadow(0 22px 20px rgba(0,0,0,.34))}.pfs.slap img{animation:pfSlap .42s both}.pfs.off img{animation:pfPeelOff .28s both}"
    const layer = el("div", "position:absolute;inset:0;overflow:hidden", host)
    const hint = el("div", "position:absolute;left:0;right:0;top:50%;text-align:center;font:500 11px " + MONO + ";letter-spacing:.06em;color:" + C.grey + ";text-transform:uppercase;pointer-events:none;transform:translateY(-50%)", host, "Click to stick a sticker")
    const count = el("div", "position:absolute;right:16px;bottom:14px;font:500 10px " + MONO + ";letter-spacing:.06em;color:" + C.grey + ";pointer-events:none", host)
    const upd = () => { count.textContent = String(PLACED.length).padStart(2, "0") + " / " + MAX_STICKERS; hint.style.display = PLACED.length ? "none" : "block" }
    STICKER_URLS.forEach((u) => { const i = new Image(); i.src = u })
    let zTop = 1
    const make = (p, animate) => {
        const w = el("div", "", layer); w.className = "pfs" + (animate ? " slap" : "")
        w.style.left = p.x * 100 + "%"; w.style.top = p.y * 100 + "%"; w.style.width = STICKER_W[p.k] * 100 + "%"; w.style.transform = "translate(-50%,-50%) rotate(" + p.r + "deg)"; w.style.zIndex = String(++zTop)
        const im = document.createElement("img"); im.src = STICKER_URLS[p.k]; im.alt = ""; im.draggable = false; w.appendChild(im)
        if (animate) window.setTimeout(() => w.classList.remove("slap"), 460)
        p.el = w
        let drag = false, lifted = false, ox = 0, oy = 0, sx = 0, sy = 0
        w.addEventListener("pointerdown", (e) => {
            if (e.button !== 0) return
            e.stopPropagation(); e.preventDefault(); drag = true; lifted = false; sx = e.clientX; sy = e.clientY; w.setPointerCapture(e.pointerId)
        })
        w.addEventListener("pointermove", (e) => {
            if (!drag) return
            if (!lifted) {
                if (Math.hypot(e.clientX - sx, e.clientY - sy) < 6) return
                lifted = true; w.classList.add("lift"); w.style.zIndex = String(++zTop); peelSound()
                const r0 = layer.getBoundingClientRect(); ox = (sx - r0.left) / r0.width - p.x; oy = (sy - r0.top) / r0.height - p.y
                const i = PLACED.indexOf(p); if (i >= 0) { PLACED.splice(i, 1); PLACED.push(p) }
            }
            const r = layer.getBoundingClientRect(), nx = clamp((e.clientX - r.left) / r.width - ox, 0, 1), ny = clamp((e.clientY - r.top) / r.height - oy, 0, 1)
            p.x = nx; p.y = ny; w.style.left = nx * 100 + "%"; w.style.top = ny * 100 + "%"
        })
        const up = (e) => {
            if (!drag) return; drag = false
            if (lifted) { lifted = false; w.classList.remove("lift"); w.classList.add("slap"); slapSound(0.8); window.setTimeout(() => w.classList.remove("slap"), 460) }
            else if (e && e.type === "pointerup") place(e)
        }
        w.addEventListener("pointerup", up); w.addEventListener("pointercancel", up)
        w.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); peelSound(); w.classList.add("off"); const i = PLACED.indexOf(p); if (i >= 0) PLACED.splice(i, 1); upd(); window.setTimeout(() => { if (w.parentNode) w.parentNode.removeChild(w) }, 300) })
        return w
    }
    const remove = (p) => { if (p.el) { p.el.classList.add("off"); const w = p.el; window.setTimeout(() => { if (w.parentNode) w.parentNode.removeChild(w) }, 300) } }
    PLACED.forEach((p) => make(p, false)); upd()
    const place = (e) => {
        const r = layer.getBoundingClientRect(); if (!r.width) return
        const x = clamp((e.clientX - r.left) / r.width, 0.03, 0.97), y = clamp((e.clientY - r.top) / r.height, 0.03, 0.97)
        if (PLACED.length >= MAX_STICKERS) { const old = PLACED.shift(); remove(old) }
        const p = { k: nextSticker(), x, y, r: Math.round((Math.random() * 2 - 1) * 14) }
        PLACED.push(p); make(p, true); slapSound(1); upd()
        const ring = el("div", "position:absolute;left:" + x * 100 + "%;top:" + y * 100 + "%;width:90px;height:90px;border:2px solid " + C.ink + ";border-radius:50%;pointer-events:none;animation:pfRing .45s ease-out both", layer)
        window.setTimeout(() => { if (ring.parentNode) ring.parentNode.removeChild(ring) }, 500)
    }
    const down = (e) => { if (e.target !== layer && e.target !== host) return; e.preventDefault(); place(e) }
    host.addEventListener("pointerdown", down)
    return () => { host.removeEventListener("pointerdown", down); PLACED.forEach((p) => { p.el = null }); while (host.firstChild) host.removeChild(host.firstChild) }
}


// ---------------------------------------------------------------- sticker peel: click to stick, then peel / drag them like the Works page (the module holds 10 stickers per board, so five boards give 50)
const PEEL_W = [170, 180, 180, 180, 170, 140, 112, 155]
let PEEL_PLACED = []
let PEEL_GEN = 0
let PEEL_TOPZ = 10
let PEEL_Z = []
function PeelStage() {
    const [, bump] = React.useState(0)
    const [muted, setMuted] = React.useState(true)
    const [rings, setRings] = React.useState([])
    React.useEffect(() => { const sync = () => setMuted(window.__pfMuted !== false); sync(); const iv = window.setInterval(sync, 400); return () => window.clearInterval(iv) }, [])
    const more = () => { for (let i = 0; i < 5; i++) window.setTimeout(() => add(10 + Math.random() * 80, 14 + Math.random() * 72), i * 140) }
    const place = (e) => {
        if (e.target !== e.currentTarget) return
        e.stopPropagation()
        if (PEEL_PLACED.length >= MAX_STICKERS) return
        const r = e.currentTarget.getBoundingClientRect(); if (!r.width) return
        add(clamp(((e.clientX - r.left) / r.width) * 100, 9, 91), clamp(((e.clientY - r.top) / r.height) * 100, 12, 88))
    }
    const add = (x, y) => {
        if (PEEL_PLACED.length >= MAX_STICKERS) return
        const k = nextSticker()
        PEEL_PLACED.push({ design: "custom", image: { src: STICKER_URLS[k] }, x, y, mobileX: x, mobileY: y, width: PEEL_W[k], rotation: Math.round((Math.random() * 2 - 1) * 14), material: "vinyl", wear: 0.1, label: "", subtitle: "", color: "#FFFFFF", ink: "#000000" })
        PEEL_Z[Math.floor((PEEL_PLACED.length - 1) / 10)] = ++PEEL_TOPZ
        slapSound(1)
        const id = Date.now() + Math.random()
        setRings((rs) => rs.concat([{ id, x, y }])); window.setTimeout(() => setRings((rs) => rs.filter((q) => q.id !== id)), 520)
        bump((n) => n + 1)
    }
    const boards = []
    for (let b = 0; b * 10 < PEEL_PLACED.length; b++) boards.push(PEEL_PLACED.slice(b * 10, b * 10 + 10))
    const mono = { font: "500 10px " + MONO, letterSpacing: ".06em", textTransform: "uppercase", color: C.grey }
    return (
        <div onPointerDown={place} onTouchStart={(e) => e.stopPropagation()} style={{ position: "absolute", inset: 0, background: C.paper, touchAction: "none", cursor: "crosshair", userSelect: "none" }}>
            <style>{"@keyframes pfRing2{0%{transform:translate(-50%,-50%) scale(.2);opacity:.55}100%{transform:translate(-50%,-50%) scale(1.5);opacity:0}}"}</style>
            <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(" + C.line + " 1.2px,transparent 1.5px)", backgroundSize: "22px 22px", opacity: 0.7, pointerEvents: "none" }} />
            {boards.map((list, b) => (
                <div key={b + ":" + PEEL_GEN} onPointerDownCapture={(e) => { PEEL_Z[b] = ++PEEL_TOPZ; e.currentTarget.style.zIndex = String(PEEL_Z[b]) }} style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: PEEL_Z[b] || b + 1 }}>
                    <Stickers stickers={list} background="rgba(255,255,255,0)" showDots={false} dots="rgb(189, 184, 170)" radius="0px" peel={0.95} sound={!muted} volume={0.8} showControls={false} style={{ width: "100%", height: "100%", pointerEvents: "none", background: "transparent" }} />
                </div>
            ))}
            {rings.map((q) => <div key={q.id} style={{ position: "absolute", left: q.x + "%", top: q.y + "%", width: 90, height: 90, border: "2px solid " + C.ink, borderRadius: "50%", pointerEvents: "none", zIndex: 100000, animation: "pfRing2 .5s ease-out both" }} />)}
            {PEEL_PLACED.length === 0 ? <div style={{ ...mono, position: "absolute", left: 0, right: 0, top: "50%", textAlign: "center", transform: "translateY(-50%)", pointerEvents: "none", fontSize: 11 }}>Click to stick a sticker</div> : null}
            <div style={{ ...mono, position: "absolute", right: 16, bottom: 14, pointerEvents: "none", zIndex: 100001 }}>{String(PEEL_PLACED.length).padStart(2, "0") + " / " + MAX_STICKERS}</div>
            <div onPointerDown={(e) => { e.stopPropagation(); more() }} style={{ ...mono, position: "absolute", left: 0, right: 0, bottom: 14, textAlign: "center", cursor: "pointer", zIndex: 100001, padding: "4px 0", width: 80, margin: "0 auto" }}>+ 5</div>
            {PEEL_PLACED.length ? <div onPointerDown={(e) => { e.stopPropagation(); PEEL_PLACED = []; PEEL_GEN++; PEEL_Z = []; PEEL_TOPZ = 10; bump((n) => n + 1) }} style={{ ...mono, position: "absolute", left: 16, bottom: 14, cursor: "pointer", zIndex: 100001, padding: "4px 0" }}>Clear</div> : null}
        </div>
    )
}

// ---------------------------------------------------------------- FAQ accordion: dark cards, height glides open on a spring-like curve, the plus turns into a cross
function faqStage(host) {
    host.style.background = "#121212"; stopAll(host)
    const FAQ = [
        ["Who is Phúc?", "I am Phúc, a UI/UX and digital designer based in Saigon, Vietnam. I turn ideas into interfaces, brand identities and web experiences people enjoy using."],
        ["What do you do?", "UI/UX design, web design in Framer, graphic design, visual identity, vibe coding, and interaction and motion. I work across the whole path, from concept to a live site."],
        ["Who have you worked with?", "EuroCham Vietnam and Cambodia, Agis, CPAP Discount Warehouse, Pacelli, Sioen, De'Longhi, Osaka and Kenwood, among others."],
        ["What do you care about most?", "The details nobody asks for: the rhythm of a loading screen, the sound of a click, the way a page settles into focus."],
        ["Are you open to new projects?", "Yes. I am open to freelance projects, collaborations and the occasional experiment. Send a few lines on the contact page and I reply within two working days."],
        ["Which languages and tools do you use?", "Tiếng Việt and English. Figma for design, Framer and React for the live site."],
    ]
    const st = el("style", "", host)
    st.textContent = ".pfq{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;display:flex;scrollbar-width:none;font-family:Inter,'SF Pro Text',system-ui,-apple-system,'Segoe UI',sans-serif}.pfq::-webkit-scrollbar{display:none}.pfq-in{margin:auto;width:min(600px,88%);padding:34px 0;box-sizing:border-box}.pfq-box{background:#222;border-radius:36px;padding:5px;display:flex;flex-direction:column;gap:5px}.pfq-it{background:#131313;border-radius:30px;overflow:hidden;opacity:0;transform:translateY(14px);animation:pfqIn .6s cubic-bezier(.22,1,.36,1) forwards;transition:background .35s ease,border-radius .5s cubic-bezier(.22,1,.36,1),transform .35s cubic-bezier(.22,1,.36,1)}.pfq-it:hover{background:#171717}.pfq-it:active{transform:scale(.992)}@keyframes pfqIn{to{opacity:1;transform:none}}.pfq-q{all:unset;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:16px;width:100%;min-height:74px;padding:0 20px 0 26px;cursor:pointer;color:#fff;font-size:clamp(15px,2.6vw,20px);font-weight:500;letter-spacing:-.01em;-webkit-tap-highlight-color:transparent}.pfq-q:focus-visible{outline:2px solid #fff;outline-offset:-4px}.pfq-ic{position:relative;flex:none;width:36px;height:36px;border-radius:50%;background:#262626;transition:background .4s ease,transform .6s cubic-bezier(.34,1.5,.5,1)}.pfq-ic::before,.pfq-ic::after{content:'';position:absolute;left:50%;top:50%;width:14px;height:1.6px;margin:-.8px 0 0 -7px;background:#fff;border-radius:2px;transition:transform .55s cubic-bezier(.34,1.4,.5,1)}.pfq-ic::after{transform:rotate(90deg)}.pfq-it.open .pfq-ic{background:#333;transform:rotate(180deg)}.pfq-it.open .pfq-ic::before{transform:rotate(45deg)}.pfq-it.open .pfq-ic::after{transform:rotate(135deg)}.pfq-a{display:grid;grid-template-rows:0fr;transition:grid-template-rows .55s cubic-bezier(.22,1,.36,1)}.pfq-it.open .pfq-a{grid-template-rows:1fr}.pfq-a>div{overflow:hidden;min-height:0}.pfq-a p{margin:0;padding:0 26px 26px;color:#a8a8a8;font-size:15px;line-height:1.55;opacity:0;transform:translateY(-8px);transition:opacity .3s ease,transform .5s cubic-bezier(.22,1,.36,1)}.pfq-it.open .pfq-a p{opacity:1;transform:none;transition:opacity .5s ease .12s,transform .6s cubic-bezier(.22,1,.36,1) .08s}@media (prefers-reduced-motion:reduce){.pfq-it,.pfq-a,.pfq-ic,.pfq-a p{transition:none!important;animation:none!important;opacity:1;transform:none}}"
    const root = el("div", "", host); root.className = "pfq"
    const inner = el("div", "", root); inner.className = "pfq-in"
    const box = el("div", "", inner); box.className = "pfq-box"
    const items = FAQ.map((qa, i) => {
        const it = el("div", "animation-delay:" + (80 + i * 70) + "ms", box); it.className = "pfq-it"
        const q = el("button", "", it); q.className = "pfq-q"; q.type = "button"; q.setAttribute("aria-expanded", "false")
        el("span", "", q, qa[0]); el("span", "", q).className = "pfq-ic"
        const a = el("div", "", it); a.className = "pfq-a"; const w = el("div", "", a); el("p", "", w, qa[1])
        return { it, q }
    })
    const toggle = (k) => items.forEach((o, i) => { const open = i === k && !o.it.classList.contains("open"); o.it.classList.toggle("open", open); o.q.setAttribute("aria-expanded", open ? "true" : "false") })
    items.forEach((o, i) => { o.q.addEventListener("click", () => toggle(i)) })
    return () => { while (host.firstChild) host.removeChild(host.firstChild) }
}

// ---------------------------------------------------------------- video piece: the screen recording plays inline in the big frame (muted, looping, click to pause)
function VideoStage() {
    const ref = React.useRef(null)
    const [paused, setPaused] = React.useState(false)
    React.useEffect(() => { const v = ref.current; if (!v) return; const p = v.play(); if (p && p.catch) p.catch(() => {}) }, [])
    const toggle = () => { const v = ref.current; if (!v) return; if (v.paused) { v.play(); setPaused(false) } else { v.pause(); setPaused(true) } }
    return (
        <div onClick={toggle} style={{ position: "absolute", inset: 0, background: "#0f3b3d", cursor: "pointer", overflow: "hidden" }}>
            <video ref={ref} src="/_fc/assets/PVAEzur8vSDyiKOciaecHIIZQ8E.mp4" poster="/_fc/images/hwWL6QjzY5xPwioWntHs9DJ52UM.jpg" muted loop playsInline autoPlay preload="auto" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            <div style={{ position: "absolute", left: "50%", top: "50%", width: 64, height: 64, marginLeft: -32, marginTop: -32, borderRadius: "50%", background: "rgba(0,0,0,.45)", display: "flex", alignItems: "center", justifyContent: "center", opacity: paused ? 1 : 0, transform: paused ? "scale(1)" : "scale(.8)", transition: "opacity .25s ease, transform .35s cubic-bezier(.34,1.5,.5,1)", pointerEvents: "none" }}>
                <div style={{ width: 0, height: 0, borderTop: "11px solid transparent", borderBottom: "11px solid transparent", borderLeft: "18px solid #fff", marginLeft: 5 }} />
            </div>
        </div>
    )
}

// ---------------------------------------------------------------- music: three original tracks synthesised with the Web Audio API (no audio files, nothing copyrighted)
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12)
const MUSIC_TRACKS = [
    { title: "Saigon Rain", artist: "Phuc Vang x Code", cover: "radial-gradient(ellipse at 30% 25%,rgba(255,255,255,.85) 0,rgba(255,255,255,0) 34%),radial-gradient(ellipse at 72% 38%,rgba(255,255,255,.7) 0,rgba(255,255,255,0) 30%),linear-gradient(165deg,#5BB6FF 0%,#2F8DFF 55%,#B9DCFF 100%)", bpm: 76, bars: 16 },
    { title: "Neon Night", artist: "Phuc Vang x Code", cover: "radial-gradient(circle at 50% 74%,#FF5CE0 0,#8A3BFF 34%,#1A0838 74%),linear-gradient(180deg,#12062B,#2A0B55)", bpm: 100, bars: 16 },
    { title: "Slow Tea", artist: "Phuc Vang x Code", cover: "radial-gradient(circle at 70% 30%,#FFF4E6 0,rgba(255,244,230,0) 40%),linear-gradient(180deg,#F1E6CF 0%,#B5D3BE 58%,#5E8C7A 100%)", bpm: 60, bars: 12 },
]
function makeEngine(TR) {
    let ctx = null, master = null, an = null, noise = null, timer = 0, idx = 0, playing = false, step = 0, nextT = 0, started = 0
    const subs = new Set(), buf = new Uint8Array(512)
    const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
    const init = () => {
        if (ctx) return
        const A = window.AudioContext || window.webkitAudioContext; ctx = new A()
        master = ctx.createGain(); master.gain.value = 0.55
        const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3
        an = ctx.createAnalyser(); an.fftSize = 512; master.connect(comp); comp.connect(an); an.connect(ctx.destination)
        const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; noise = b
    }
    const env = (g, t, a, dur, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur) }
    const tone = (type, f, t, a, dur, v, lp, dest) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; env(g, t, a, dur, v); let out = g; if (lp) { const fl = ctx.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = lp; o.connect(fl); fl.connect(g) } else o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + a + dur + 0.05) }
    const nz = (t, dur, type, f, q, v) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q; env(g, t, 0.002, dur, v); s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05) }
    const kick = (t, v) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.2); env(g, t, 0.003, 0.26, v); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.32) }
    const snare = (t, v) => { nz(t, 0.16, "bandpass", 1900, 0.8, v); tone("triangle", 185, t, 0.002, 0.09, v * 0.5) }
    const hat = (t, v) => nz(t, 0.045, "highpass", 7600, 0.7, v)
    const epiano = (m, t, dur, v) => { const f = mtof(m); tone("sine", f, t, 0.006, dur, v, 3200); tone("triangle", f * 2, t, 0.004, dur * 0.5, v * 0.3, 4200) }
    const bass = (m, t, dur, v) => { tone("sine", mtof(m), t, 0.01, dur, v); tone("sawtooth", mtof(m), t, 0.01, dur * 0.7, v * 0.25, 420) }
    const pad = (m, t, dur, v) => { const f = mtof(m); tone("sawtooth", f * 0.997, t, dur * 0.4, dur * 0.7, v, 900); tone("sawtooth", f * 1.004, t, dur * 0.4, dur * 0.7, v, 900) }
    const bell = (m, t, v) => { const f = mtof(m); tone("sine", f, t, 0.004, 2.6, v); tone("sine", f * 2.76, t, 0.004, 1.4, v * 0.35) }
    const arp = (m, t, dur, v) => tone("sawtooth", mtof(m), t, 0.004, dur, v, 2400)
    // one sixteenth step of a track
    const play = (ti, st, t, sd) => {
        const bar = Math.floor(st / 16) % 4, s = st % 16
        if (ti === 0) {   // lo-fi: Dm9 G13 Cmaj9 Am9
            const ch = [[50, 53, 57, 60, 64], [43, 47, 53, 57, 64], [48, 52, 55, 59, 62], [45, 48, 52, 55, 59]][bar], root = [38, 31, 36, 33][bar]
            if (s === 0 || s === 6 || s === 11) ch.forEach((m, i) => epiano(m + 12, t + i * 0.012, sd * 6, 0.07))
            if (s === 0 || s === 7 || s === 10) bass(root, t, sd * 4, 0.34)
            if (s === 0 || s === 9) kick(t, 0.55); if (s === 4 || s === 12) snare(t, 0.2)
            if (s % 2 === 0) hat(t + (s % 4 === 2 ? sd * 0.18 : 0), s % 4 === 0 ? 0.1 : 0.06)
            const sc = [74, 77, 79, 81, 84]; if (s % 4 === 3 && rnd(st) > 0.45) epiano(sc[Math.floor(rnd(st + 9) * 5)] + (bar % 2 ? 0 : 0), t, sd * 3, 0.055)
        } else if (ti === 1) {   // synthwave: Am F C G
            const roots = [45, 41, 48, 43][bar], tri = [[57, 60, 64, 69], [53, 57, 60, 65], [60, 64, 67, 72], [55, 59, 62, 67]][bar]
            if (s % 4 === 0) kick(t, 0.6); if (s === 4 || s === 12) snare(t, 0.26); if (s % 4 === 2) hat(t, 0.08)
            if (s % 2 === 0) bass(roots - 12 + (s % 8 === 6 ? 12 : 0), t, sd * 1.7, 0.3)
            arp(tri[s % 4] + (s % 8 >= 4 ? 12 : 0), t, sd * 1.2, 0.06)
            if (s === 0) tri.forEach((m) => pad(m - 12, t, sd * 14, 0.025))
        } else {   // ambient
            const ch = [[48, 55, 59, 64], [41, 48, 52, 57], [45, 52, 55, 60], [43, 50, 55, 59]][bar % 4]
            if (s === 0 && st % 32 === 0) ch.forEach((m) => pad(m, t, sd * 30, 0.03))
            const pent = [72, 74, 76, 79, 81, 84]; if (s % 4 === 0 && rnd(st * 3 + 1) > 0.6) bell(pent[Math.floor(rnd(st + 5) * 6)], t, 0.045)
            if (s === 0 && st % 16 === 0) nz(t, 3.4, "bandpass", 900, 0.4, 0.015)
        }
    }
    const pump = () => {
        const tr = TR[idx], sd = 60 / tr.bpm / 4
        while (nextT < ctx.currentTime + 0.25) { play(idx, step, nextT, sd); step++; nextT += sd; if (step >= tr.bars * 16) { e.next(); return } }
    }
    const emit = () => subs.forEach((f) => { try { f(idx, playing) } catch (x) {} })
    const e = {
        get index() { return idx }, get playing() { return playing },
        play() { init(); ctx.resume(); if (playing) return; playing = true; if (!started) { started = 1; step = 0; nextT = ctx.currentTime + 0.08 } else nextT = Math.max(nextT, ctx.currentTime + 0.05); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0.55, ctx.currentTime, 0.04); timer = window.setInterval(pump, 30); emit() },
        pause() { if (!playing) return; playing = false; window.clearInterval(timer); if (ctx) master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05); emit() },
        toggle() { playing ? e.pause() : e.play() },
        go(i) { const was = playing; if (playing) { window.clearInterval(timer); playing = false } idx = ((i % TR.length) + TR.length) % TR.length; step = 0; started = 1; if (ctx) { master.gain.cancelScheduledValues(ctx.currentTime); nextT = ctx.currentTime + 0.12 } if (was) { playing = true; master.gain.setTargetAtTime(0.55, ctx.currentTime, 0.04); timer = window.setInterval(pump, 30) } emit() },
        next() { e.go(idx + 1) }, prev() { e.go(idx - 1) },
        level() { if (!an || !playing) return 0; an.getByteTimeDomainData(buf); let sum = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v } return Math.min(1, Math.sqrt(sum / buf.length) * 3.2) },
        progress() { const tr = TR[idx]; return Math.min(1, step / (tr.bars * 16)) },
        onChange(f) { subs.add(f); return () => subs.delete(f) },
        destroy() { window.clearInterval(timer); playing = false; subs.clear(); if (ctx) { try { ctx.close() } catch (x) {} ctx = null } },
    }
    return e
}

function musicPlayer(host, eng, TR) {
    host.style.background = "#F1F1F1"; stopAll(host)
    el("div", "position:absolute;inset:0;background-image:radial-gradient(#C9C9C9 .9px,transparent 1.3px);background-size:4px 4px;opacity:.75", host)
    const st = el("style", "", host)
    st.textContent = ".pfm{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#F6F6F6;border:calc(var(--u)*3px) solid #E4E4E4;border-radius:calc(var(--u)*30px);padding:calc(var(--u)*17px) calc(var(--u)*19px) calc(var(--u)*19px);display:flex;flex-direction:column;box-shadow:0 22px 50px rgba(0,0,0,.10),0 3px 8px rgba(0,0,0,.06);font-family:Inter,system-ui,sans-serif;box-sizing:border-box}.pfm-t{border-left:1px solid #222;padding:0 0 0 calc(var(--u)*10px);margin-bottom:calc(var(--u)*25px);height:calc(var(--u)*40px);display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}.pfm-t b{display:block;font-weight:400;font-size:calc(var(--u)*17px);line-height:1.1;text-transform:uppercase;color:#000;transition:opacity .35s ease,transform .45s cubic-bezier(.22,1,.36,1)}.pfm-t i{display:block;font-style:normal;font-size:calc(var(--u)*10px);line-height:1.1;text-transform:uppercase;color:#000;transition:opacity .35s ease .05s,transform .45s cubic-bezier(.22,1,.36,1) .05s}.pfm-t.sw b,.pfm-t.sw i{opacity:0;transform:translateY(6px)}.pfm-a{aspect-ratio:1;border:calc(var(--u)*2px) solid #BDBDBD;border-radius:calc(var(--u)*3px);box-sizing:border-box;margin-bottom:calc(var(--u)*25px)}.pfm-b{width:100%;height:100%;box-sizing:border-box;border:calc(var(--u)*7px) solid #000;overflow:hidden;position:relative;background:#000}.pfm-c{position:absolute;inset:0;background-size:cover;transition:opacity .45s cubic-bezier(.22,1,.36,1)}.pfm.on .pfm-c{animation:pfmB 4s ease-in-out infinite}@keyframes pfmB{50%{transform:scale(1.03)}}.pfm-g{position:relative;height:calc(var(--u)*55px);margin:0 calc(var(--u)*4px) calc(var(--u)*23px);background-image:radial-gradient(circle,#1b1b1b 38%,transparent 44%);background-size:calc(var(--u)*9px) calc(var(--u)*9px)}.pfm-o{position:absolute;inset:0;opacity:0;background-image:radial-gradient(circle,#FE5000 38%,transparent 44%);background-size:calc(var(--u)*9px) calc(var(--u)*9px);-webkit-mask-image:linear-gradient(90deg,transparent,#000 25%,#000 75%,transparent);mask-image:linear-gradient(90deg,transparent,#000 25%,#000 75%,transparent)}.pfm-r{display:flex;gap:calc(var(--u)*3px);height:calc(var(--u)*102px);background:#000;border:calc(var(--u)*3px) solid #000;border-radius:calc(var(--u)*22px);overflow:hidden}.pfm-r button{all:unset;flex:1;display:flex;align-items:center;justify-content:center;background:#E6E6E6;cursor:pointer;border-radius:calc(var(--u)*4px)}.pfm-r button:first-child{border-radius:calc(var(--u)*19px) calc(var(--u)*4px) calc(var(--u)*4px) calc(var(--u)*19px)}.pfm-r button:last-child{border-radius:calc(var(--u)*4px) calc(var(--u)*19px) calc(var(--u)*19px) calc(var(--u)*4px)}.pfm-r button:focus-visible{outline:2px solid #FE5000;outline-offset:-4px}.pfm-l{width:72%;height:56%;border-radius:999px;background:linear-gradient(#CFCFCF,#EFEFEF);box-shadow:inset 0 2px 3px rgba(0,0,0,.14);display:flex;align-items:center;justify-content:center;transition:transform .25s cubic-bezier(.34,1.56,.64,1),filter .2s}.pfm-r button:hover .pfm-l{filter:brightness(1.05)}.pfm-r button:active .pfm-l{transform:translateY(calc(var(--u)*3px)) scale(.97);background:linear-gradient(#C2C2C2,#E6E6E6);box-shadow:inset 0 4px 6px rgba(0,0,0,.22)}.pfm-l svg{width:calc(var(--u)*24px);height:calc(var(--u)*24px);transition:transform .3s cubic-bezier(.34,1.56,.64,1)}@media (prefers-reduced-motion:reduce){.pfm.on .pfm-c{animation:none}}"
    const dev = el("div", "", host); dev.className = "pfm"
    const top = el("div", "", dev); top.className = "pfm-t"; const tt = el("b", "", top), ar = el("i", "", top)
    const art = el("div", "", dev); art.className = "pfm-a"; const bz = el("div", "", art); bz.className = "pfm-b"
    const cv = [el("div", "", bz), el("div", "", bz)]; cv.forEach((c) => { c.className = "pfm-c" }); let front = 0
    const gr = el("div", "", dev); gr.className = "pfm-g"; const ov = el("div", "", gr); ov.className = "pfm-o"
    const row = el("div", "", dev); row.className = "pfm-r"
    const P = 'fill="#2E2E2E" stroke="#2E2E2E" stroke-width="1.6" stroke-linejoin="round"'
    const ico = { prev: '<svg viewBox="0 0 24 24"><path d="M11 6 L11 18 L3.5 12Z M21 6 L21 18 L13.5 12Z" ' + P + '/></svg>', next: '<svg viewBox="0 0 24 24"><path d="M13 6 L13 18 L20.5 12Z M3 6 L3 18 L10.5 12Z" ' + P + '/></svg>', play: '<svg viewBox="0 0 24 24"><path d="M7 4.5 L19 12 L7 19.5Z" ' + P + '/></svg>', pause: '<svg viewBox="0 0 24 24"><rect x="6" y="4.5" width="4.2" height="15" rx="1.2" ' + P + '/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2" ' + P + '/></svg>' }
    const mk = (kind, label, fn) => { const b = el("button", "", row); b.type = "button"; b.setAttribute("aria-label", label); const l = el("span", "", b); l.className = "pfm-l"; l.innerHTML = ico[kind]; b.addEventListener("click", fn); return { b, l } }
    mk("prev", "Previous track", () => eng.prev()); const pp = mk("play", "Play", () => eng.toggle()); mk("next", "Next track", () => eng.next())
    const size = () => { const w = Math.min(500, host.clientWidth * 0.72, host.clientHeight * 0.78 / 1.524); dev.style.width = w + "px"; dev.style.setProperty("--u", String(w / 500)) }
    size(); const ro = new ResizeObserver(size); ro.observe(host)
    let shown = -1
    const show = (i, animate) => {
        if (i === shown) return
        const t = TR[i]
        if (animate) { top.classList.add("sw"); window.setTimeout(() => { tt.textContent = t.title; ar.textContent = t.artist; top.classList.remove("sw") }, 220) } else { tt.textContent = t.title; ar.textContent = t.artist }
        const nf = 1 - front; cv[nf].style.background = t.cover; cv[nf].style.opacity = "1"; cv[nf].style.zIndex = "2"; cv[front].style.zIndex = "1"; cv[front].style.opacity = "0"; front = nf; if (!animate) { cv[1 - front].style.opacity = "0" }
        shown = i
    }
    const sync = (i, playing) => { show(i, shown >= 0); dev.classList.toggle("on", playing); pp.l.innerHTML = playing ? ico.pause : ico.play; pp.b.setAttribute("aria-label", playing ? "Pause" : "Play") }
    const off = eng.onChange(sync); sync(eng.index, eng.playing)
    let raf = 0; const tick = () => { raf = requestAnimationFrame(tick); ov.style.opacity = String(Math.min(1, eng.level() * 1.6)) }
    raf = requestAnimationFrame(tick)
    const key = (e) => { const t = e.target; if (t && /INPUT|TEXTAREA/.test(t.tagName)) return; if (e.code === "Space") { e.preventDefault(); eng.toggle() } else if (e.code === "ArrowLeft") eng.prev(); else if (e.code === "ArrowRight") eng.next() }
    window.addEventListener("keydown", key)
    return () => { off(); cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener("keydown", key); eng.destroy(); while (host.firstChild) host.removeChild(host.firstChild) }
}


const EXPS = [
    { name: "Pull cord", hint: "Pull the handle · let go", run: cord },
    { name: "Rotary dial", hint: "Drag the ring", run: dial },
    { name: "ASCII landmarks", hint: "Hover · click for the next", run: asciiCycle },
    { name: "Sticker peel", comp: PeelStage },
    { name: "FAQ", hint: "Click a question", run: faqStage },
    null,
    { name: "Radial launcher", comp: VideoStage },
    { name: "Music player", run: (host) => { const eng = makeEngine(MUSIC_TRACKS); return musicPlayer(host, eng, MUSIC_TRACKS) } },
]

// ---------------------------------------------------------------- Mobile Vertical Feed (<=809px, designed for small viewports like iPhone 13 mini)
const FALLBACK_META = [
    { created: "2026", client: "ASCII / Landmarks" },
    { created: "2026", client: "Lab / Sticker peel" },
    { created: "2026", client: "Lab / FAQ" },
    { created: "2026", client: "Radial launcher" },
    { created: "2026", client: "Music player" },
    { created: "2026", client: "HiCraft" },
    { created: "2026", client: "Lab / Pull cord" },
    { created: "2026", client: "Playground" },
    { created: "2026", client: "Study / Architecture" },
    { created: "2026", client: "Study / Light & Glass" },
    { created: "2026", client: "Study / Concrete Form" },
    { created: "2026", client: "Study / Still Horizon" },
    { created: "2026", client: "Study / Tactile Object" },
    { created: "2026", client: "Study / Chromatic Light" },
]

function MobAsciiCard() {
    const ref = React.useRef<HTMLDivElement>(null)
    React.useEffect(() => {
        const host = ref.current; if (!host) return
        const cv = document.createElement("canvas")
        cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block"
        host.appendChild(cv)
        const ctx = cv.getContext("2d")
        let cols = 0, rows = 0, cw = 8, ch = 11, fields = [], rnd = new Float32Array(0), glow = 0, W = 0, H = 0
        let cur = 0, prev = -1, tStart = performance.now(), px = -1e4, py = -1e4, touchGlow = 0
        let vis = true, raf = 0, dead = false
        const HOLD = 4600
        const build = () => {
            const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return
            W = w; H = h; cw = 8; ch = 11; cols = Math.ceil(w / cw); rows = Math.ceil(h / ch)
            GY = h * 0.85; TOPY = Math.max(28, h * 0.08); CX = 0.5
            const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            const S = 3, o = document.createElement("canvas"); o.width = cols * S; o.height = rows * S; const g = o.getContext("2d", { willReadFrequently: true })
            fields = MARKS.map((m) => {
                g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#000"; g.fillRect(0, 0, o.width, o.height); g.setTransform(cols * S / w, 0, 0, rows * S / h, 0, 0); K = m.k; m.draw(g, w, h); K = 1
                const im = g.getImageData(0, 0, o.width, o.height).data, d = new Float32Array(cols * rows), r = new Uint8Array(cols * rows)
                for (let j = 0; j < rows; j++) for (let ii = 0; ii < cols; ii++) {
                    let L = 0, R = 0
                    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = ((j * S + y) * o.width + ii * S + x) * 4; L += Math.max(im[k], im[k + 1]) / 255; if (im[k] > 150 && im[k + 1] < 90) R++ }
                    d[j * cols + ii] = L / (S * S); r[j * cols + ii] = R * 2 > S * S ? 1 : 0
                }
                if (m.cross) {
                    const f = frame(w, h), b = Math.round(f.X(m.cross.u) / cw), jBot = Math.floor(f.Y(m.cross.v) / ch)
                    const put = (ci, cj) => { if (ci < 0 || cj < 0 || ci >= cols || cj >= rows) return; const k = cj * cols + ci; d[k] = 1; r[k] = 1 }
                    for (let j = 0; j < 7; j++) for (let ii = -1; ii < 1; ii++) put(b + ii, jBot - j)
                    for (let j = 0; j < 2; j++) for (let ii = -3; ii < 3; ii++) put(b + ii, jBot - 4 + j)
                }
                return { d, r }
            })
            rnd = new Float32Array(cols * rows).map(() => Math.random())
        }
        build()
        const ro = new ResizeObserver(build); ro.observe(host)
        const next = (e?: MouseEvent) => {
            if (e) { const r = host.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; touchGlow = 1 }
            prev = cur; cur = (cur + 1) % MARKS.length; tStart = performance.now(); rnd = rnd.map(() => Math.random())
        }
        host.addEventListener("click", next)
        const draw = () => {
            if (dead || !vis) { raf = 0; return }
            if (fields.length) {
                const now = performance.now()
                touchGlow = Math.max(0, touchGlow - 0.025)
                glow += (touchGlow - glow) * 0.12
                if (now - tStart > HOLD) next()
                ctx.fillStyle = "#0A0A0A"; ctx.fillRect(0, 0, W, H)
                ctx.font = "700 " + Math.round(cw * 1.3) + "px " + MONO; ctx.textBaseline = "top"
                const tr = Math.min(1, (now - tStart) / (prev < 0 ? 750 : 650)), R2 = Math.pow(Math.min(W, H) * 0.24, 2)
                const A = prev < 0 ? null : fields[prev], B = fields[cur]
                for (let j = 0; j < rows; j++) for (let ii = 0; ii < cols; ii++) {
                    const k = j * cols + ii, x = ii * cw, y = j * ch, inB = rnd[k] < tr
                    if (!inB && !A) { if (Math.abs(rnd[k] - tr) < 0.1) { ctx.fillStyle = "rgba(237,234,227,.3)"; ctx.fillText(NOISE[(Math.random() * NOISE.length) | 0], x, y) } continue }
                    if (tr < 1 && Math.abs(rnd[k] - tr) < 0.1) { ctx.fillStyle = "rgba(237,234,227," + (0.3 + glow * 0.4) + ")"; ctx.fillText(NOISE[(Math.random() * NOISE.length) | 0], x, y); continue }
                    const F = inB ? B : A, v = F.d[k], red = F.r[k] === 1
                    const dx = x + cw / 2 - px, dy = y + ch / 2 - py, near = touchGlow > 0.02 ? Math.exp(-(dx * dx + dy * dy) / R2) * touchGlow : 0
                    if (v < 0.05 && (near < 0.15 || Math.random() > near * 0.22)) continue
                    const vv = v < 0.05 ? 0.12 : Math.min(1, v + near * 0.25)
                    let c = RAMP[Math.min(RAMP.length - 1, 3 + ((Math.pow(vv, 0.8) * (RAMP.length - 3)) | 0))]
                    if (Math.random() < 0.02 + glow * 0.04 + near * 0.35) c = NOISE[(Math.random() * NOISE.length) | 0]
                    ctx.fillStyle = red ? "rgba(254,80,0," + (0.76 + glow * 0.24) + ")" : "rgba(237,234,227," + (0.3 + vv * 0.45 + glow * 0.25) + ")"
                    ctx.fillText(c, x, y)
                }
                ctx.fillStyle = "rgba(237,234,227,.58)"; ctx.font = "500 10px " + MONO; ctx.textAlign = "right"
                ctx.fillText((MARKS[cur].name + " — " + MARKS[cur].place).toUpperCase(), W - 14, H - 22)
                ctx.textAlign = "left"
            }
            raf = requestAnimationFrame(draw)
        }
        const io = new IntersectionObserver((es) => {
            vis = es[es.length - 1].isIntersecting
            if (vis && !raf && !dead) raf = requestAnimationFrame(draw)
        }, { rootMargin: "120px" })
        io.observe(host)
        raf = requestAnimationFrame(draw)
        return () => { dead = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); host.removeEventListener("click", next); if (cv.parentNode) cv.parentNode.removeChild(cv) }
    }, [])
    return <div ref={ref} style={{ position: "relative", width: "100%", aspectRatio: "5 / 4", background: "#0A0A0A", touchAction: "pan-y", cursor: "pointer", userSelect: "none" }} />
}

function MobStickerCard() {
    const [items, setItems] = React.useState<{ id: number; k: number; x: number; y: number; r: number }[]>([])
    const [rings, setRings] = React.useState<{ id: number; x: number; y: number }[]>([])
    const downRef = React.useRef<{ x: number; y: number } | null>(null)
    const boardRef = React.useRef<HTMLDivElement>(null)
    const addAt = (x: number, y: number) => {
        const k = nextSticker(), id = Date.now() + Math.random()
        slapSound(1)
        setItems((prev) => prev.slice(-29).concat([{ id, k, x, y, r: Math.round((Math.random() * 2 - 1) * 14) }]))
        setRings((rs) => rs.concat([{ id, x, y }]))
        window.setTimeout(() => setRings((rs) => rs.filter((q) => q.id !== id)), 480)
    }
    const more = (e: React.MouseEvent) => {
        e.stopPropagation()
        for (let i = 0; i < 4; i++) window.setTimeout(() => addAt(14 + Math.random() * 72, 16 + Math.random() * 64), i * 110)
    }
    const mono: React.CSSProperties = { font: "500 10px " + MONO, letterSpacing: ".06em", textTransform: "uppercase", color: C.grey }
    return (
        <div
            ref={boardRef}
            onPointerDown={(e) => { if (e.target === e.currentTarget) downRef.current = { x: e.clientX, y: e.clientY } }}
            onPointerUp={(e) => {
                const d = downRef.current; downRef.current = null
                if (!d || e.target !== e.currentTarget) return
                if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) {
                    const r = e.currentTarget.getBoundingClientRect()
                    if (r.width) addAt(clamp(((e.clientX - r.left) / r.width) * 100, 10, 90), clamp(((e.clientY - r.top) / r.height) * 100, 14, 82))
                }
            }}
            style={{ position: "relative", width: "100%", aspectRatio: "5 / 4", background: C.paper, touchAction: "pan-y", overflow: "hidden", userSelect: "none" }}
        >
            <style>{"@keyframes pfMobSlap{0%{transform:translate(-50%,-50%) scale(1.75) rotate(-8deg);opacity:0}40%{opacity:1}70%{transform:translate(-50%,-50%) scale(.94)}100%{transform:translate(-50%,-50%) scale(1)}}@keyframes pfMobRing{0%{transform:translate(-50%,-50%) scale(.2);opacity:.55}100%{transform:translate(-50%,-50%) scale(1.45);opacity:0}}"}</style>
            <div style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(" + C.line + " 1.2px,transparent 1.5px)", backgroundSize: "20px 20px", opacity: 0.72, pointerEvents: "none" }} />
            {items.map((it, idx) => (
                <MobStickerItem key={it.id} item={it} z={idx + 2} boardRef={boardRef} onMove={(nx, ny) => setItems((prev) => prev.map((q) => q.id === it.id ? { ...q, x: nx, y: ny } : q))} />
            ))}
            {rings.map((q) => <div key={q.id} style={{ position: "absolute", left: q.x + "%", top: q.y + "%", width: 76, height: 76, border: "2px solid " + C.ink, borderRadius: "50%", pointerEvents: "none", zIndex: 90, animation: "pfMobRing .45s ease-out both" }} />)}
            {items.length === 0 && <div style={{ ...mono, position: "absolute", left: 0, right: 0, top: "50%", textAlign: "center", transform: "translateY(-50%)", pointerEvents: "none", fontSize: 11 }}>Tap anywhere to stick a sticker</div>}
            <button type="button" onClick={more} style={{ ...mono, all: "unset", font: "600 10px " + MONO, letterSpacing: ".06em", textTransform: "uppercase", color: C.ink, position: "absolute", left: "50%", bottom: 10, transform: "translateX(-50%)", padding: "4px 12px", borderRadius: 999, background: "rgba(0,0,0,0.06)", cursor: "pointer", zIndex: 95 }}>+ 4</button>
            {items.length > 0 && <button type="button" onClick={(e) => { e.stopPropagation(); peelSound(); setItems([]) }} style={{ ...mono, all: "unset", font: "500 10px " + MONO, letterSpacing: ".06em", textTransform: "uppercase", color: C.grey, position: "absolute", left: 14, bottom: 12, padding: "2px 4px", cursor: "pointer", zIndex: 95 }}>Clear</button>}
        </div>
    )
}

function MobStickerItem(p: { item: { id: number; k: number; x: number; y: number; r: number }; z: number; boardRef: React.RefObject<HTMLDivElement>; onMove: (x: number, y: number) => void }) {
    const dragRef = React.useRef<{ ox: number; oy: number } | null>(null)
    const [lifted, setLifted] = React.useState(false)
    return (
        <div
            onPointerDown={(e) => {
                e.stopPropagation()
                const b = p.boardRef.current; if (!b) return
                const r = b.getBoundingClientRect()
                dragRef.current = { ox: ((e.clientX - r.left) / r.width) * 100 - p.item.x, oy: ((e.clientY - r.top) / r.height) * 100 - p.item.y }
                setLifted(true); peelSound()
                try { e.currentTarget.setPointerCapture(e.pointerId) } catch (_) {}
            }}
            onPointerMove={(e) => {
                const d = dragRef.current, b = p.boardRef.current; if (!d || !b) return
                const r = b.getBoundingClientRect()
                p.onMove(clamp(((e.clientX - r.left) / r.width) * 100 - d.ox, 8, 92), clamp(((e.clientY - r.top) / r.height) * 100 - d.oy, 10, 86))
            }}
            onPointerUp={() => { if (dragRef.current) { dragRef.current = null; setLifted(false); slapSound(0.7) } }}
            onPointerCancel={() => { dragRef.current = null; setLifted(false) }}
            style={{
                position: "absolute",
                left: p.item.x + "%",
                top: p.item.y + "%",
                width: (STICKER_W[p.item.k] * 105) + "%",
                transform: `translate(-50%, -50%) rotate(${p.item.r}deg) scale(${lifted ? 1.12 : 1})`,
                zIndex: lifted ? 89 : p.z,
                touchAction: "none",
                cursor: "grab",
                transition: lifted ? "none" : "transform .18s ease",
                animation: "pfMobSlap .38s cubic-bezier(.22,1,.36,1) both",
            }}
        >
            <img src={STICKER_URLS[p.item.k]} alt="" draggable={false} style={{ width: "100%", height: "auto", display: "block", pointerEvents: "none", filter: lifted ? "drop-shadow(0 16px 14px rgba(0,0,0,.32))" : "drop-shadow(0 2px 3px rgba(0,0,0,.26))" }} />
        </div>
    )
}

function MobFaqCard() {
    const [openIdx, setOpenIdx] = React.useState<number>(0)
    const FAQ = [
        ["Who is Phúc?", "I am Phúc, a UI/UX and digital designer based in Saigon, Vietnam. I turn ideas into interfaces, brand identities and web experiences people enjoy using."],
        ["What do you do?", "UI/UX design, web design in Framer, graphic design, visual identity, vibe coding, and interaction and motion. I work across the whole path, from concept to a live site."],
        ["Who have you worked with?", "EuroCham Vietnam and Cambodia, Agis, CPAP Discount Warehouse, Pacelli, Sioen, De'Longhi, Osaka and Kenwood, among others."],
        ["What do you care about most?", "The details nobody asks for: the rhythm of a loading screen, the sound of a click, the way a page settles into focus."],
        ["Are you open to new projects?", "Yes. I am open to freelance projects, collaborations and the occasional experiment. Send a few lines on the contact page and I reply within two working days."],
        ["Which languages and tools do you use?", "Tiếng Việt and English. Figma for design, Framer and React for the live site."],
    ]
    return (
        <div style={{ background: "#121212", padding: "14px", touchAction: "pan-y", fontFamily: "Inter, 'SF Pro Text', system-ui, -apple-system, sans-serif" }}>
            <div style={{ background: "#222", borderRadius: 24, padding: 4, display: "flex", flexDirection: "column", gap: 4 }}>
                {FAQ.map(([q, a], i) => {
                    const open = openIdx === i
                    return (
                        <div key={i} style={{ background: "#131313", borderRadius: 20, overflow: "hidden" }}>
                            <button
                                type="button"
                                onClick={() => setOpenIdx(open ? -1 : i)}
                                aria-expanded={open}
                                style={{ all: "unset", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, width: "100%", minHeight: 54, padding: "12px 14px 12px 18px", cursor: "pointer", color: "#fff", fontSize: 14.5, fontWeight: 500, letterSpacing: "-0.01em", WebkitTapHighlightColor: "transparent" }}
                            >
                                <span>{q}</span>
                                <span style={{ position: "relative", flex: "none", width: 30, height: 30, borderRadius: "50%", background: open ? "#333" : "#262626", transform: open ? "rotate(45deg)" : "none", transition: "transform .35s cubic-bezier(.34,1.5,.5,1), background .25s" }}>
                                    <i style={{ position: "absolute", left: "50%", top: "50%", width: 12, height: 1.6, marginLeft: -6, marginTop: -0.8, background: "#fff", borderRadius: 2 }} />
                                    <i style={{ position: "absolute", left: "50%", top: "50%", width: 1.6, height: 12, marginLeft: -0.8, marginTop: -6, background: "#fff", borderRadius: 2 }} />
                                </span>
                            </button>
                            <div style={{ display: "grid", gridTemplateRows: open ? "1fr" : "0fr", transition: "grid-template-rows .4s cubic-bezier(.22,1,.36,1)" }}>
                                <div style={{ overflow: "hidden", minHeight: 0 }}>
                                    <p style={{ margin: 0, padding: "0 18px 16px", color: "#a8a8a8", fontSize: 13.5, lineHeight: 1.5 }}>{a}</p>
                                </div>
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

function MobVideoCard() {
    const ref = React.useRef<HTMLVideoElement>(null)
    const [userPaused, setUserPaused] = React.useState(false)
    React.useEffect(() => {
        const v = ref.current; if (!v) return
        const io = new IntersectionObserver((es) => {
            const on = es[es.length - 1].isIntersecting
            if (on && !userPaused) { const p = v.play(); if (p && p.catch) p.catch(() => {}) }
            else if (!on && !v.paused) v.pause()
        }, { threshold: 0.25 })
        io.observe(v)
        return () => io.disconnect()
    }, [userPaused])
    const toggle = () => {
        const v = ref.current; if (!v) return
        if (v.paused) { v.play().catch(() => {}); setUserPaused(false) }
        else { v.pause(); setUserPaused(true) }
    }
    return (
        <div onClick={toggle} style={{ position: "relative", width: "100%", aspectRatio: "4 / 3", background: "#0f3b3d", cursor: "pointer", overflow: "hidden", touchAction: "pan-y" }}>
            <video ref={ref} src="/_fc/assets/PVAEzur8vSDyiKOciaecHIIZQ8E.mp4" poster="/_fc/images/hwWL6QjzY5xPwioWntHs9DJ52UM.jpg" muted loop playsInline autoPlay preload="metadata" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            <div style={{ position: "absolute", left: "50%", top: "50%", width: 54, height: 54, marginLeft: -27, marginTop: -27, borderRadius: "50%", background: "rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", opacity: userPaused ? 1 : 0, transform: userPaused ? "scale(1)" : "scale(.82)", transition: "opacity .22s ease, transform .3s ease", pointerEvents: "none" }}>
                <div style={{ width: 0, height: 0, borderTop: "9px solid transparent", borderBottom: "9px solid transparent", borderLeft: "15px solid #fff", marginLeft: 4 }} />
            </div>
        </div>
    )
}

function MobMusicCard() {
    const ref = React.useRef<HTMLDivElement>(null)
    React.useEffect(() => {
        const host = ref.current; if (!host) return
        const eng = makeEngine(MUSIC_TRACKS)
        const off = musicPlayer(host, eng, MUSIC_TRACKS)
        host.style.touchAction = "pan-y"
        const dev = host.querySelector(".pfm") as HTMLElement | null
        if (dev) {
            dev.style.position = "relative"
            dev.style.left = "auto"
            dev.style.top = "auto"
            dev.style.transform = "none"
            dev.style.margin = "0 auto"
            dev.style.touchAction = "pan-y"
        }
        return () => { try { off && off() } catch (_) {} }
    }, [])
    return <div ref={ref} style={{ position: "relative", width: "100%", height: 420, display: "flex", alignItems: "center", justifyContent: "center", background: "#F1F1F1", touchAction: "pan-y", overflow: "hidden" }} />
}

function MobCordCard() {
    const hostRef = React.useRef<HTMLDivElement>(null)
    const knobRef = React.useRef<HTMLDivElement>(null)
    React.useEffect(() => {
        const host = hostRef.current, knob = knobRef.current
        if (!host || !knob) return
        const cv = document.createElement("canvas")
        cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none"
        host.insertBefore(cv, knob)
        const ctx = cv.getContext("2d")
        const N = 16, pts: any[] = []
        let dark = false, mix = 0, grab = false, ring = 0, rx = 0, ry = 0, kick = 0, key = "", L = 10
        let tx = 0, ty = 0, w = 1, h = 1, dpr = 1, vis = true, raf = 0, dead = false, lastT = performance.now()
        const fit = () => {
            w = Math.max(1, host.clientWidth); h = Math.max(1, host.clientHeight)
            dpr = Math.min(2, window.devicePixelRatio || 1)
            cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr)
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        }
        fit()
        const ro = new ResizeObserver(fit); ro.observe(host)
        const dn = (e: PointerEvent) => {
            e.stopPropagation()
            const r = host.getBoundingClientRect()
            tx = e.clientX - r.left; ty = e.clientY - r.top
            grab = true
            try { knob.setPointerCapture(e.pointerId) } catch (_) {}
        }
        const mv = (e: PointerEvent) => {
            if (!grab) return
            const r = host.getBoundingClientRect()
            tx = clamp(e.clientX - r.left, 16, w - 16); ty = clamp(e.clientY - r.top, 8, h - 16)
        }
        const up = () => {
            if (!grab) return
            grab = false
            const rest = -12 + N * L, last = pts[N]
            if (last && last.y - rest > h * 0.05) { dark = !dark; ring = 0.001; rx = last.x; ry = last.y; kick = 1 }
        }
        knob.addEventListener("pointerdown", dn); knob.addEventListener("pointermove", mv)
        knob.addEventListener("pointerup", up); knob.addEventListener("pointercancel", up)
        const tick = (now: number) => {
            if (dead || !vis) { raf = 0; return }
            const dt = Math.min(0.033, (now - lastT) / 1000); lastT = now
            if (key !== w + "x" + h) {
                key = w + "x" + h; pts.length = 0; L = Math.min(h * 0.38, 220) / N
                for (let i = 0; i <= N; i++) pts.push({ x: w / 2, y: -12 + i * L, px: w / 2, py: -12 + i * L })
            }
            const last = pts[N]
            const g = 1600 * dt * dt
            for (let i = 1; i <= N; i++) { const p = pts[i], vx = (p.x - p.px) * 0.986, vy = (p.y - p.py) * 0.986; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + g }
            if (grab) { last.x = tx; last.y = ty; last.px = tx; last.py = ty }
            for (let it = 0; it < 14; it++) {
                pts[0].x = w / 2; pts[0].y = -12
                for (let i = 0; i < N; i++) {
                    const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-4, f = (d - L) / d
                    const wa = i === 0 ? 0 : (i === N - 1 && grab ? 1 : 0.5), wb = i === 0 ? 1 : (i === N - 1 && grab ? 0 : 0.5)
                    a.x += dx * f * wa; a.y += dy * f * wa; b.x -= dx * f * wb; b.y -= dy * f * wb
                }
            }
            knob.style.transform = `translate3d(${(last.x - 44).toFixed(1)}px, ${(last.y - 22).toFixed(1)}px, 0)`
            mix += ((dark ? 1 : 0) - mix) * Math.min(1, dt * 7); kick = Math.max(0, kick - dt * 3)
            const bg = mixc(C.paper, C.ink, mix), fg = mixc(C.ink, C.paper, mix)
            ctx.globalAlpha = 1; ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h)
            const gl = ctx.createRadialGradient(w / 2, 0, 0, w / 2, 0, h * 0.95); gl.addColorStop(0, C.cream); gl.addColorStop(1, C.cream + "00")
            ctx.globalAlpha = 1 - mix; ctx.fillStyle = gl; ctx.fillRect(0, 0, w, h)
            const go = ctx.createRadialGradient(w / 2, 0, 0, w / 2, 0, h * 0.7); go.addColorStop(0, C.orange + "66"); go.addColorStop(1, C.orange + "00")
            ctx.globalAlpha = mix; ctx.fillStyle = go; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1
            const fs = Math.min(w * 0.19, h * 0.19) * (1 + kick * 0.05)
            ctx.fillStyle = fg; ctx.font = "700 " + fs + "px " + MONO; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(dark ? "DARK" : "LIGHT", w / 2, h * 0.68)
            ctx.fillStyle = C.grey; ctx.font = "500 10.5px " + MONO; ctx.fillText(grab ? "RELEASE TO SWITCH" : "DRAG THE ORANGE HANDLE ↓", w / 2, h * 0.68 + fs * 0.72); ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"
            ctx.strokeStyle = fg; ctx.lineWidth = 3; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y)
            for (let i = 1; i <= N; i++) ctx.lineTo(pts[i].x, pts[i].y)
            ctx.stroke()
            const ang = Math.atan2(last.y - pts[N - 1].y, last.x - pts[N - 1].x) - Math.PI / 2
            ctx.save(); ctx.translate(last.x, last.y); ctx.rotate(ang); ctx.fillStyle = C.orange; rrect(ctx, -9, -4, 18, 44, 9); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.45)"; rrect(ctx, -4, 2, 3, 28, 1.5); ctx.fill(); ctx.restore()
            if (ring > 0) { ring += dt * 1.3; if (ring > 1) ring = 0; else { ctx.strokeStyle = C.orange; ctx.globalAlpha = 1 - ring; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(rx, ry, ring * h * 0.8, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1 } }
            raf = requestAnimationFrame(tick)
        }
        const io = new IntersectionObserver((es) => {
            vis = es[es.length - 1].isIntersecting
            if (vis && !raf && !dead) { lastT = performance.now(); raf = requestAnimationFrame(tick) }
        }, { rootMargin: "120px" })
        io.observe(host)
        raf = requestAnimationFrame(tick)
        return () => {
            dead = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect()
            knob.removeEventListener("pointerdown", dn); knob.removeEventListener("pointermove", mv)
            knob.removeEventListener("pointerup", up); knob.removeEventListener("pointercancel", up)
            if (cv.parentNode) cv.parentNode.removeChild(cv)
        }
    }, [])
    return (
        <div ref={hostRef} style={{ position: "relative", width: "100%", aspectRatio: "5 / 4", background: C.paper, touchAction: "pan-y", overflow: "hidden", userSelect: "none" }}>
            <div ref={knobRef} aria-label="Pull cord handle" style={{ position: "absolute", left: 0, top: 0, width: 88, height: 88, touchAction: "none", cursor: "grab", zIndex: 3 }} />
        </div>
    )
}

function MobilePlaygroundFeed(p: { startIndex: number }) {
    const feedRef = React.useRef<HTMLDivElement>(null)
    const [cards, setCards] = React.useState<{ kind: string; src: string; created: string; client: string; badge: string }[]>([])

    React.useEffect(() => {
        const readCards = () => {
            const strip = document.querySelector('[data-framer-name="Strip"]')
            const rawThumbs = Array.from((strip || document).querySelectorAll('[data-framer-name^="Thumb"]')) as HTMLElement[]
            const seen = new Set<string>()
            const thumbs = rawThumbs.filter((t) => {
                const nm = t.getAttribute("data-framer-name") || ""
                if (nm === "pf-clone" || seen.has(nm)) return false
                seen.add(nm)
                return true
            })
            const metaList = ((window as any).__pfPlaygroundMeta && (window as any).__pfPlaygroundMeta.length ? (window as any).__pfPlaygroundMeta : FALLBACK_META)
            const list = thumbs.map((t, i) => {
                const im = t.querySelector("img") as HTMLImageElement | null
                let src = im ? (im.currentSrc || im.src || im.getAttribute("src") || "") : ""
                if (!src) {
                    const bg = getComputedStyle(t).backgroundImage || ""
                    const m = bg.match(/url\(["']?([^"')]+)["']?\)/)
                    if (m) src = m[1]
                }
                const nm = t.getAttribute("data-framer-name") || ""
                const m = nm.match(/(\d+)/)
                const expIdx = m ? parseInt(m[1], 10) - 1 - p.startIndex : -1
                let kind = "image", badge = ""
                if (expIdx === 0) { kind = "cord"; badge = "INTERACTIVE" }
                else if (expIdx === 2) { kind = "ascii"; badge = "INTERACTIVE" }
                else if (expIdx === 3) { kind = "stickers"; badge = "INTERACTIVE" }
                else if (expIdx === 4) { kind = "faq"; badge = "INTERACTIVE" }
                else if (expIdx === 6) { kind = "video"; badge = "VIDEO" }
                else if (expIdx === 7) { kind = "music"; badge = "AUDIO LAB" }
                const fb = FALLBACK_META[i] || { created: "2026", client: "Playground" }
                const mm = metaList[i] || fb
                // Prefer clean study titles if metaList had legacy shifted slots for Thumb 1..6
                const useFb = i >= 8 && fb && /Study/.test(fb.client) && mm && /Tidepool|Mono Records|Sticker set|Rotary dial|ASCII|Sticker peel/.test(mm.client)
                return {
                    kind,
                    src,
                    created: (useFb ? fb.created : mm.created) || "2026",
                    client: (useFb ? fb.client : mm.client) || fb.client,
                    badge,
                }
            })
            if (list.length) setCards(list)
        }
        readCards()
        const t1 = window.setTimeout(readCards, 180)
        window.addEventListener("pf-playground-meta", readCards)
        return () => { window.clearTimeout(t1); window.removeEventListener("pf-playground-meta", readCards) }
    }, [p.startIndex])

    const total = String(cards.length || 14).padStart(2, "0")

    return (
        <>
            <style>{`
@media (max-width: 809.98px) {
    [data-framer-name="Playground"] {
        height: 100vh !important;
        height: 100dvh !important;
    }
    [data-framer-name="Playground"] [data-framer-name="Hero area"],
    [data-framer-name="Playground"] [data-framer-name="Strip"],
    [data-framer-name="Playground"] [data-framer-name="Focus"] {
        display: none !important;
    }
    [data-framer-name="Playground"] [data-framer-name="Header"] {
        top: 0 !important;
        transform: none !important;
        height: 100vh !important;
        height: 100dvh !important;
    }
}
.pf-mfeed::-webkit-scrollbar { display: none; }
            `}</style>
            <div aria-hidden="true" style={{ position: "absolute", top: 0, left: 0, right: 0, height: 70, background: "rgba(217, 217, 217, 0.92)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", pointerEvents: "none", zIndex: 25 }} />
            <div
                ref={feedRef}
                className="pf-mfeed"
                style={{
                    position: "absolute",
                    inset: 0,
                    overflowY: "auto",
                    overflowX: "hidden",
                    WebkitOverflowScrolling: "touch",
                    overscrollBehaviorY: "contain",
                    scrollbarWidth: "none",
                    padding: "78px 16px calc(32px + env(safe-area-inset-bottom, 0px)) 16px",
                    boxSizing: "border-box",
                    zIndex: 20,
                    background: "#D9D9D9",
                    display: "flex",
                    flexDirection: "column",
                    gap: 16,
                }}
            >
                {cards.map((c, i) => (
                    <div key={i} style={{ borderRadius: 3, overflow: "hidden", background: "#EAEAEA", flex: "none" }}>
                        {c.kind === "ascii" ? <MobAsciiCard />
                            : c.kind === "stickers" ? <MobStickerCard />
                            : c.kind === "faq" ? <MobFaqCard />
                            : c.kind === "video" ? <MobVideoCard />
                            : c.kind === "music" ? <MobMusicCard />
                            : c.kind === "cord" ? <MobCordCard />
                            : <img src={c.src} alt="" loading={i < 3 ? "eager" : "lazy"} decoding="async" style={{ width: "100%", height: "auto", display: "block" }} />}
                    </div>
                ))}
            </div>
        </>
    )
}

function Layer(p: { n: number; exp: any }) {
    const ref = React.useRef<HTMLDivElement>(null)
    React.useEffect(() => {
        const el_ = ref.current; if (!el_) return
        let off: any = null
        try { off = p.exp.run ? p.exp.run(el_) : null } catch (e) {}
        (window as any).__pfLabActive = true; document.documentElement.setAttribute("data-pf-lab", "1")
        return () => { (window as any).__pfLabHold = false; (window as any).__pfLabActive = false; document.documentElement.removeAttribute("data-pf-lab"); try { off && off() } catch (e) {} if (!p.exp.comp) { while (el_.firstChild) el_.removeChild(el_.firstChild) } }
    }, [p.n])
    return (
        <div data-pf-lab-layer="1" onPointerEnter={() => { (window as any).__pfLabHold = true }} onPointerMove={() => { (window as any).__pfLabHold = true }} onPointerLeave={() => { (window as any).__pfLabHold = false }} style={{ position: "absolute", inset: 0, zIndex: 6, background: C.paper, overflow: "hidden", pointerEvents: "auto", animation: "pfLabIn .35s ease both" }}>
            <style>{"@keyframes pfLabIn{from{opacity:0}to{opacity:1}}[data-framer-name=\"Meta\"]{transition:opacity .25s ease}html[data-pf-lab] [data-framer-name=\"Meta\"]{opacity:0!important}"}</style>
            <div ref={ref} style={{ position: "absolute", inset: 0 }}>{p.exp.comp ? <p.exp.comp /> : null}</div>
        </div>
    )
}

export default function LabStage(p: { startIndex: number; heroName: string }) {
    const isCanvas = RenderTarget.current() === RenderTarget.canvas
    const [isMob, setIsMob] = React.useState(() => !isCanvas && typeof window !== "undefined" && window.matchMedia("(max-width: 809.98px)").matches)
    const [pgHost, setPgHost] = React.useState<HTMLElement | null>(null)
    const [host, setHost] = React.useState<HTMLElement | null>(null)
    const [idx, setIdx] = React.useState(-1)
    React.useEffect(() => {
        if (isCanvas || typeof window === "undefined") return
        const mq = window.matchMedia("(max-width: 809.98px)")
        const sync = () => setIsMob(mq.matches)
        sync()
        mq.addEventListener?.("change", sync)
        return () => mq.removeEventListener?.("change", sync)
    }, [isCanvas])
    React.useEffect(() => {
        if (isCanvas || !isMob) return
        let tries = 0
        const find = () => {
            const e = document.querySelector('[data-framer-name="Playground"]') as HTMLElement | null
            if (e) { setPgHost(e); window.clearInterval(iv) }
            else if (++tries > 80) window.clearInterval(iv)
        }
        const iv = window.setInterval(find, 120); find()
        return () => window.clearInterval(iv)
    }, [isCanvas, isMob])
    React.useEffect(() => {
        if (isCanvas || isMob) return
        let tries = 0
        const find = () => { const e = document.querySelector('[data-framer-name="' + p.heroName + '"]') as HTMLElement | null; if (e) { setHost(e); window.clearInterval(iv) } else if (++tries > 80) window.clearInterval(iv) }
        const iv = window.setInterval(find, 250); find()
        const cur = () => { const t = document.querySelector('[data-framer-name^="Thumb"][aria-current="true"]'); const m = t && (t.getAttribute("data-framer-name") || "").match(/(\d+)/); if (m) setIdx(parseInt(m[1], 10) - 1) }
        const on = (e: any) => { const d = e && e.detail; if (d && d.force && typeof d.index === "number") { setIdx(d.index); return } const t = document.querySelector('[data-framer-name^="Thumb"][aria-current="true"]'); if (t) cur(); else if (d && typeof d.index === "number") setIdx(d.index) }
        window.addEventListener("pf-hero", on); cur()
        return () => { window.clearInterval(iv); window.removeEventListener("pf-hero", on) }
    }, [isCanvas, isMob, p.heroName])
    if (isCanvas) return <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#eee", color: "#000", font: "12px monospace" }}>Lab stage · pieces from thumbnail {p.startIndex + 1}</div>
    if (isMob) return pgHost ? createPortal(<MobilePlaygroundFeed startIndex={p.startIndex} />, pgHost) : null
    const k = idx - p.startIndex
    if (!host || k < 0 || k >= EXPS.length || !EXPS[k]) return null
    return createPortal(<Layer key={idx} n={idx} exp={EXPS[k]} />, host)
}

LabStage.defaultProps = { startIndex: 11, heroName: "Hero", width: 1, height: 1 }
addPropertyControls(LabStage, {
    startIndex: { type: ControlType.Number, title: "First lab thumb", defaultValue: 11, min: 0, max: 60, step: 1 },
    heroName: { type: ControlType.String, title: "Big image layer", defaultValue: "Hero" },
})
