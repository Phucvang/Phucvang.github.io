import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

// MorphHero — WebGL overlay for the Playground hero, same look as the demo page's CMSOrbitCarousel "morph":
// noise-displacement dissolve between the old and the new picture, soft edge glow, slight zoom, RGB split and film grain.
// Drop it inside the "Hero" frame (100% x 100%). It watches the layer named `target` ("Hero Image") —
// whenever the GalleryDriver swaps that picture, the canvas morphs to it. Falls back to the plain image if WebGL/CORS fails.

const VS = "attribute vec2 p;varying vec2 vUv;void main(){vUv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}"
const FS = `precision highp float;
varying vec2 vUv;
uniform sampler2D uA;uniform sampler2D uB;uniform sampler2D uBA;uniform sampler2D uBB;
uniform vec2 uRes;uniform vec2 uSizeA;uniform vec2 uSizeB;
uniform float uP;uniform float uT;uniform float uStrength;uniform float uSoft;uniform float uGrain;uniform float uFlow;uniform float uGlow;uniform float uZoom;uniform float uSplit;uniform float uDir;uniform float uFlipA;uniform vec2 uPad;
vec2 cover(vec2 uv,vec2 img){float rs=uRes.x/uRes.y;float ri=img.x/img.y;vec2 s=rs>ri?vec2(1.,ri/rs):vec2(rs/ri,1.);return (uv-.5)*s+.5;}
float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 q){vec2 i=floor(q);vec2 f=fract(q);vec2 u=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);}
float fbm(vec2 q){float v=0.;float a=.5;for(int i=0;i<3;i++){v+=a*noise(q);q*=2.;a*=.5;}return v;}
// fit the whole picture inside the frame (no cropping); the empty bands are filled with a blurred, enlarged copy of the same picture
vec3 samp(sampler2D t,sampler2D bt,vec2 uv,vec2 size,float sp,float fl){
 if(fl>0.){vec2 c=vec2(uv.x,1.-uv.y);if(sp<=0.)return texture2D(t,c).rgb;return vec3(texture2D(t,c+vec2(sp,0.)).r,texture2D(t,c).g,texture2D(t,c-vec2(sp,0.)).b);}
 vec2 fr=1.-2.*uPad;vec2 f=(uv-uPad)/fr;
 float rs=(uRes.x*fr.x)/(uRes.y*fr.y);float ri=size.x/size.y;
 vec2 s=rs>ri?vec2(rs/ri,1.):vec2(1.,ri/rs);
 vec2 c=(f-.5)*s+.5;
 vec2 e=min(c,1.-c);
 if(min(e.x,e.y)>=0.){
  if(sp<=0.)return texture2D(t,c).rgb;
  return vec3(texture2D(t,c+vec2(sp,0.)).r,texture2D(t,c).g,texture2D(t,c-vec2(sp,0.)).b);
 }
 vec2 b=cover(uv,size);if(fl>0.)b.y=1.-b.y;
 return texture2D(bt,b).rgb*.86;
}
void main(){
 vec2 uv=vUv;float p=uP;float b=sin(3.14159265*p);
 float n=fbm(uv*3.+vec2(uT*uFlow*.15,0.));
 vec2 d=vec2(fbm(uv*2.+3.1+uT*uFlow*.1),fbm(uv*2.+7.7-uT*uFlow*.1))-.5;
 float sweep=(uDir>0.?uv.x:1.-uv.x)*.45+n*.55;
 float x=p*(1.+2.*uSoft)-uSoft;
 float m=smoothstep(sweep-uSoft,sweep+uSoft,x);
 vec2 uvA=uv+d*uStrength*m*1.4;
 vec2 uvB=uv-d*uStrength*(1.-m)*1.4;
 uvA=(uvA-.5)*(1.-uZoom*p*.6)+.5;
 uvB=(uvB-.5)*(1.-uZoom*(1.-p))+.5;
 float sp=uSplit*b*.08*uStrength;
 vec3 col=mix(samp(uA,uBA,uvA,uSizeA,sp,uFlipA),samp(uB,uBB,uvB,uSizeB,sp,0.),m);
 float edge=1.-abs(m*2.-1.);
 col+=uGlow*edge*b*2.5;
 float g=hash(uv*uRes+fract(uT*7.)*91.)-.5;
 col+=g*uGrain*.018*(.2+.8*b);
 gl_FragColor=vec4(col,1.);
}`

/**
 * @framerSupportedLayoutWidth fixed
 * @framerSupportedLayoutHeight fixed
 */
export default function MorphHero(p: { target: string; duration: number; strength: number; softness: number; grain: number; flow: number; glow: number; zoom: number; split: boolean; pad: number }) {
    const ref = React.useRef<HTMLCanvasElement>(null)
    const [on, setOn] = React.useState(false)
    const isCanvas = RenderTarget.current() === RenderTarget.canvas
    const [isMob, setIsMob] = React.useState(() => !isCanvas && typeof window !== "undefined" && window.matchMedia("(max-width: 809.98px)").matches)
    React.useEffect(() => {
        if (isCanvas || typeof window === "undefined") return
        const mq = window.matchMedia("(max-width: 809.98px)")
        const sync = () => setIsMob(mq.matches)
        sync()
        mq.addEventListener?.("change", sync)
        return () => mq.removeEventListener?.("change", sync)
    }, [isCanvas])
    React.useEffect(() => {
        if (isCanvas || isMob) { (window as any).__pfMorph = false; setOn(false); return }
        const cv = ref.current; if (!cv) return
        const gl = cv.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: false }) as WebGLRenderingContext | null
        if (!gl) return
        const sh = (type: number, s: string) => { const o = gl.createShader(type)!; gl.shaderSource(o, s); gl.compileShader(o); return o }
        const pr = gl.createProgram()!
        gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr)
        if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return
        gl.useProgram(pr)
        const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf)
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
        const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
        const U = (n: string) => gl.getUniformLocation(pr, n)
        gl.uniform1i(U("uA"), 0); gl.uniform1i(U("uB"), 1); gl.uniform1i(U("uBA"), 2); gl.uniform1i(U("uBB"), 3)
        type Tex = { t: WebGLTexture; w: number; h: number; fbo?: number; bl?: WebGLTexture }
        const mk = (img: any, w0?: number, h0?: number): Tex => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); let bl: WebGLTexture | undefined
            try {
                const iw = img.naturalWidth || img.width || 1, ih = img.naturalHeight || img.height || 1
                let src: any = img, cw = iw, ch = ih
                while (cw > 40) {
                    const nw = Math.max(32, Math.round(cw / 3)), nh = Math.max(8, Math.round(ch * nw / cw))
                    const c = document.createElement("canvas"); c.width = nw; c.height = nh
                    const x = c.getContext("2d")!; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"
                    try { (x as any).filter = "blur(1.5px)" } catch (_) {}
                    x.drawImage(src, 0, 0, nw, nh); src = c; cw = nw; ch = nh
                }
                bl = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, bl)
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src)
            } catch (_) { bl = undefined }
            return { t, bl, w: w0 || img.naturalWidth || 1, h: h0 || img.naturalHeight || 1 } }
        let curDur = p.duration, A: Tex | null = null, B: Tex | null = null, prog = 1, t0 = 0, raf = 0, dead = false, dir = 1
        const cache = new Map<string, Tex>()
        const draw = (now: number) => {
            if (!A || !B) return
            gl.viewport(0, 0, cv.width, cv.height)
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.t)
            gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.t)
            gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, A.bl || A.t)
            gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, B.bl || B.t)
            gl.uniform2f(U("uRes"), cv.width, cv.height); gl.uniform2f(U("uPad"), p.pad / Math.max(1, cv.clientWidth), p.pad / Math.max(1, cv.clientHeight)); gl.uniform2f(U("uSizeA"), A.w, A.h); gl.uniform2f(U("uSizeB"), B.w, B.h)
            const e = prog < 0.5 ? 4 * prog * prog * prog : 1 - Math.pow(-2 * prog + 2, 3) / 2
            gl.uniform1f(U("uP"), e); gl.uniform1f(U("uT"), now / 1000)
            gl.uniform1f(U("uStrength"), p.strength); gl.uniform1f(U("uSoft"), Math.max(0.01, p.softness)); gl.uniform1f(U("uGrain"), p.grain)
            gl.uniform1f(U("uFlow"), p.flow); gl.uniform1f(U("uGlow"), p.glow); gl.uniform1f(U("uZoom"), p.zoom); gl.uniform1f(U("uSplit"), p.split ? 1 : 0); gl.uniform1f(U("uDir"), dir); gl.uniform1f(U("uFlipA"), A.fbo !== undefined ? 1 : 0)
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        }
        const fbos: { t: WebGLTexture; f: WebGLFramebuffer }[] = []; let fsz = ""
        const snapshot = () => {
            if (!A || !B) return
            const key = cv.width + "x" + cv.height
            if (fsz !== key) {
                if (A.fbo !== undefined) A = B
                fbos.forEach(o => { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f) }); fbos.length = 0
                for (let k = 0; k < 2; k++) {
                    const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t)
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
                    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cv.width, cv.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
                    const f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
                    fbos.push({ t, f })
                }
                fsz = key
            }
            const k = A.fbo === 0 ? 1 : 0
            gl.bindFramebuffer(gl.FRAMEBUFFER, fbos[k].f); draw(performance.now()); gl.bindFramebuffer(gl.FRAMEBUFFER, null)
            A = { t: fbos[k].t, w: cv.width, h: cv.height, fbo: k }
        }
        const loop = (now: number) => {
            if (dead) return
            prog = Math.min(1, (now - t0) / Math.max(50, curDur))
            draw(now)
            if (prog < 1) raf = requestAnimationFrame(loop)
            else { A = B; raf = 0; draw(now); try { window.dispatchEvent(new CustomEvent("pf-morph", { detail: { phase: "end" } })) } catch (_) {} }
        }
        const fit = () => { const area = Math.max(1, cv.clientWidth * cv.clientHeight); const r = Math.min(window.devicePixelRatio > 1 ? 1.5 : 1, Math.sqrt(1.1e6 / area)); const w = Math.max(2, Math.round(cv.clientWidth * r)), h = Math.max(2, Math.round(cv.clientHeight * r)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; if (!raf) draw(performance.now()) } }
        const ro = new ResizeObserver(fit); ro.observe(cv); fit()
        const load = (url: string) => new Promise<Tex>((res, rej) => { const c = cache.get(url); if (c) return res(c); const im = new Image(); im.crossOrigin = "anonymous"; im.decoding = "async"; im.onload = async () => { try { let src: any = im; if ((window as any).createImageBitmap) { try { src = await createImageBitmap(im) } catch (_) { src = im } } const t = mk(src, im.naturalWidth, im.naturalHeight); cache.set(url, t); res(t) } catch (e) { rej(e) } }; im.onerror = rej; im.src = url })
        let want = "", lastIdx = -1
        const show = (url: string, d?: number) => {
            if (!url || url === want) return
            if (d) dir = d
            want = url
            load(url).then(tex => {
                if (dead || want !== url) return
                if (!A) { A = tex; B = tex; prog = 1; draw(performance.now()); setOn(true); (window as any).__pfMorph = true; return }
                const now = performance.now(), running = !!raf, since = now - t0
                if (raf) { cancelAnimationFrame(raf); raf = 0; snapshot() }
                curDur = running ? Math.max(380, Math.min(p.duration, since * 0.9 + 250)) : p.duration   // quick scrolling -> quicker, never-snapping transitions
                B = tex; t0 = now; prog = 0; raf = requestAnimationFrame(loop); try { window.dispatchEvent(new CustomEvent("pf-morph", { detail: { phase: "start", dur: curDur } })) } catch (_) {} setOn(true); (window as any).__pfMorph = true
            }).catch(() => { if (want === url) { setOn(false); (window as any).__pfMorph = false } })
        }
        const q = () => document.querySelector<HTMLElement>('[data-framer-name="' + p.target + '"]')
        const srcOf = (el: HTMLElement | null) => { if (!el) return ""; const im = el.querySelector("img"); const at = im && im.getAttribute("src"); if (at) return new URL(at, location.href).href; const m = (el.style.backgroundImage || getComputedStyle(el).backgroundImage || "").match(/url\(["']?([^"')]+)["']?\)/); return m ? m[1] : "" }
        const order = (url: string) => { const base = url.split("?")[0]; const ths = Array.from(document.querySelectorAll<HTMLElement>('[data-framer-name^="Thumb"]')); return ths.findIndex(t => srcOf(t).split("?")[0] === base) }
        let el = q(), mo: MutationObserver | null = null
        const watch = () => { el = q(); if (!el) return; show(srcOf(el)); mo?.disconnect(); mo = new MutationObserver(() => show(srcOf(el))); mo.observe(el, { attributes: true, subtree: true, attributeFilter: ["src", "srcset", "style"] }) }
        watch()
        const onHero = (e: any) => { const s = e?.detail?.src; if (s) show(new URL(s, location.href).href, e.detail.dir) }
        window.addEventListener("pf-hero", onHero)
        const warmT = window.setTimeout(() => { Array.from(document.querySelectorAll<HTMLElement>('[data-framer-name^="Thumb"]')).forEach((t, i) => { const u = srcOf(t); if (u) window.setTimeout(() => { if (!dead) load(u).catch(() => {}) }, i * 140) }) }, 900)
        const iv = window.setInterval(() => { if (!el || !el.isConnected) watch(); else show(srcOf(el)) }, 1200)
        return () => { dead = true; window.clearTimeout(warmT); (window as any).__pfMorph = false; cancelAnimationFrame(raf); ro.disconnect(); mo?.disconnect(); clearInterval(iv); window.removeEventListener("pf-hero", onHero) }
    }, [isCanvas, isMob])
    if (isMob && !isCanvas) return null
    return <canvas ref={ref} aria-hidden="true" style={{ width: "100%", height: "100%", display: "block", pointerEvents: "none", opacity: isCanvas ? 0 : on ? 1 : 0, transition: "opacity .35s ease" }} />
}
MorphHero.defaultProps = { target: "Hero Image", duration: 1100, strength: 0.14, softness: 0.12, grain: 3.2, flow: 0.6, glow: 0.07, zoom: 0.08, split: true, pad: 18 }
addPropertyControls(MorphHero, {
    target: { type: ControlType.String, title: "Image layer" },
    duration: { type: ControlType.Number, title: "Duration", min: 200, max: 3000, step: 50, unit: "ms" },
    strength: { type: ControlType.Number, title: "Strength", min: 0, max: 0.6, step: 0.01 },
    softness: { type: ControlType.Number, title: "Softness", min: 0.01, max: 0.5, step: 0.01 },
    grain: { type: ControlType.Number, title: "Grain", min: 0, max: 8, step: 0.1 },
    flow: { type: ControlType.Number, title: "Flow", min: 0, max: 3, step: 0.05 },
    glow: { type: ControlType.Number, title: "Glow", min: 0, max: 0.5, step: 0.01 },
    zoom: { type: ControlType.Number, title: "Zoom", min: 0, max: 0.4, step: 0.01 },
    split: { type: ControlType.Boolean, title: "RGB split" },
    pad: { type: ControlType.Number, title: "Frame width (px)", min: 0, max: 60, step: 1 },
})
