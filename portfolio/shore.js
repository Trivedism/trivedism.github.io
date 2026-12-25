import {createShore} from './coast.js'

const find = selector => document.querySelector(selector)
const image = find('#original'), canvas = find('#shore'), frame = find('.print')
const piece = find('.piece'), enlarge = find('#expand'), viewer = find('.viewer')
const close = find('#close'), compare = find('#compare')
const portrait = window.matchMedia('(max-width: 36rem)')
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')

function makeCanvas(width,height) {
  const surface = document.createElement('canvas')
  surface.width = width
  surface.height = height
  return surface
}
function init() {
  let scene, elapsed = 0, trail = [], lastPointer = 0, freshStroke = true
  let playing = !reduce.matches, visible = true, request = 0, lastFrame = null
  let previousControl = null
  const dark = () => document.documentElement.dataset.theme === 'dark'
  const art = makeCanvas(1,1)
  const stage = find('.scene')
  const screen = canvas.getContext('2d')
  let buffers = []

  function render() {
    while (trail.length && elapsed - trail[0].at >= .95) trail.shift()
    scene.draw(elapsed,dark(),trail)
    let source = art
    for (const layer of buffers) {
      const g = layer.getContext('2d')
      g.globalCompositeOperation = 'copy'
      g.drawImage(source,0,0,layer.width,layer.height)
      source = layer
    }
    screen.globalCompositeOperation = 'copy'
    screen.imageSmoothingQuality = 'high'
    screen.drawImage(source,0,0,canvas.width,canvas.height)
  }

  // Halve the bitmap in steps on low-resolution displays. A single large
  // downsample aliases the stems of each letter into horizontal stripes.
  function fit() {
    if (canvas.hidden || !canvas.clientWidth) return
    const width = Math.min(art.width, Math.round(canvas.clientWidth*window.devicePixelRatio))
    const height = Math.round(width*art.height/art.width)
    if (canvas.width!==width || canvas.height!==height || !buffers.length) {
      canvas.width = width
      canvas.height = height
      let w = art.width, h = art.height
      buffers = []
      while (w > 1.9*width) {
        w = Math.round(w/2)
        h = Math.round(h/2)
        buffers.push(makeCanvas(w,h))
      }
    }
    const pan = viewer.open && stage.scrollWidth-stage.clientWidth>18
    if (pan) stage.scrollLeft = (stage.scrollWidth-stage.clientWidth)/2
    stage.classList.toggle('pan',pan)
    if (pan) stage.setAttribute('tabindex','0')
    else stage.removeAttribute('tabindex')
    render()
  }
  const active = () => playing && !document.hidden && !canvas.hidden && (visible || viewer.open)

  function animate(t) {
    if (!active()) {
      lastFrame = null
      request = 0
      return
    }
    if (lastFrame === null) lastFrame = t
    // Run smoothly while a cursor trail is fading, otherwise 12fps for clouds and surf.
    const step = trail.length ? 33 : 82
    if (t-lastFrame >= step) {
      elapsed += Math.min(.18,(t-lastFrame)/1000)
      lastFrame = t
      render()
    }
    request = requestAnimationFrame(animate)
  }

  function sync() {
    if (active() && !request) request = requestAnimationFrame(animate)
    if (!active() && request) {
      cancelAnimationFrame(request)
      lastFrame = null
      request = 0
    }
  }

  function resize() {
    scene = createShore(image, art, makeCanvas, portrait.matches)
    buffers = []
    fit()
  }

  function selectView(photo) {
    viewer.classList.toggle('photo',photo)
    canvas.hidden = photo
    image.hidden = !photo
    compare.querySelector('span').textContent = photo ? 'View animation' : 'View photo'
    compare.querySelector('.camera').toggleAttribute('hidden',photo)
    viewer.setAttribute('aria-label',photo?'Original beach photograph':'Beach animation')
    if (!photo) fit()
    else {
      stage.removeAttribute('tabindex')
      stage.classList.remove('pan')
    }
    sync()
  }

  function openViewer(photo) {
    previousControl = document.activeElement
    enlarge.hidden = true
    close.hidden = false
    compare.removeAttribute('aria-haspopup')
    viewer.append(piece)
    selectView(photo)
    viewer.showModal()
    if (!photo) fit()
    close.focus({preventScroll:true})
    sync()
  }

  function trace(event) {
    if (!active() || (stage.classList.contains('pan') && event.pointerType==='touch' && event.type==='pointermove')) return
    const now = performance.now()
    const bounds = canvas.getBoundingClientRect()
    const u = (event.clientX-bounds.x)/bounds.width
    const v = (event.clientY-bounds.y)/bounds.height
    const prev = trail[trail.length-1]
    const moved = !prev || Math.hypot(u-prev.u, v-prev.v) > .012
    if (event.type === 'pointermove' && now-lastPointer < 24 && !moved) return
    lastPointer = now
    trail.push({u, v, at:elapsed, start: freshStroke || event.type === 'pointerdown'})
    freshStroke = false
    if (trail.length > 40) trail.shift()
  }
  image.hidden = true
  canvas.hidden = false
  resize()
  new ResizeObserver(fit).observe(canvas)
  find('.controls').hidden = false
  sync()
  portrait.addEventListener('change',resize)
  reduce.addEventListener('change', e => { playing = !e.matches; sync() })
  compare.addEventListener('click',() => viewer.open ? selectView(!canvas.hidden) : openViewer(true))
  enlarge.addEventListener('click',() => openViewer(false))
  close.addEventListener('click',() => viewer.close())
  viewer.addEventListener('click',e => { if (e.target === viewer) viewer.close() })
  viewer.addEventListener('close',() => {
    frame.append(piece)
    enlarge.hidden = false
    close.hidden = true
    compare.setAttribute('aria-haspopup','dialog')
    selectView(false)
    previousControl?.focus({preventScroll:true})
  })
  canvas.addEventListener('pointermove',trace,{passive:true})
  canvas.addEventListener('pointerdown',trace,{passive:true})
  canvas.addEventListener('pointerleave',() => { freshStroke = true },{passive:true})
  document.addEventListener('visibilitychange',sync)
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting
    sync()
  }).observe(frame)
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
}

Promise.all([image.decode(), document.fonts.load('600 15px Plex', '0xo@')])
  .then(init)
  .catch(() => {
    // Preserve the static print if the font or canvas fails.
    canvas.hidden = true
    image.hidden = false
    find('.controls').hidden = true
  })
