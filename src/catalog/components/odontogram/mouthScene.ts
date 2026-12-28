// ===== La boca en 3D: dibuja el modelo, lo abre en odontograma y dice qué diente se tocó =====
// Viene del «Selector de dientes VANTIA». No sabe de React ni del pedido: recibe los elegidos y avisa los toques.
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export type MouthView = 'front' | 'side' | 'open' | 'odontogram'

interface MouthOptions {
  canvas: HTMLCanvasElement
  /** Los números que van por fuera de la arcada, por diente. */
  outerNumbers: Map<number, HTMLElement>
  onToggle: (tooth: number) => void
  onHover: (tooth: number) => void
  onProgress: (fraction: number) => void
  /** Cambió la vista; nulo cuando la persona la giró a mano. */
  onView: (view: MouthView | null) => void
}

export interface MouthScene {
  select: (teeth: number[]) => void
  hover: (tooth: number) => void
  show: (view: MouthView) => void
  dispose: () => void
}

type Anchor = [point: T.Vector3, normal: T.Vector3, bias: number]
interface ToothPart {
  mesh: T.Mesh<T.BufferGeometry, T.MeshPhysicalMaterial>
  jaw: T.Object3D
  label: { sprite: T.Sprite; draw: (on: boolean) => void; on: boolean }
  /** Donde va su número por fuera de la arcada. */
  outside: T.Vector3
  biting: T.Vector3
  anchors: Anchor[]
  ranked: [number, Anchor][]
  anchor?: Anchor
  /** El número de afuera está a la vista. */
  outer: boolean
  /** De 0 a 1: cuánto va de dorado. */
  gold: number
  width: number
}

const MODEL_URL = '/modelos/boca-3d.glb'
const MODEL_BYTES = 1_538_960
const GOLD = new T.Color(0xd49e2e)
const WHITE = new T.Color(1, 1, 1)
const HOVER_BLUE = 0x009eff
/** Cerrada, abierta y desplegada: giro sobre la bisagra de la mandíbula y posición. */
const POSES = [
  { turn: 0, y: 6, z: -48 },
  { turn: 19, y: -3, z: -48 },
  { turn: 90, y: -33.5, z: 0 },
]
interface ViewShape {
  pose: number
  from: [number, number, number]
  target: [number, number, number]
  /** Alto y ancho que deben caber. */
  height: number
  width: number
  margin: number
}
const VIEWS: Record<MouthView, ViewShape> = {
  front: { pose: 0, from: [0, 0.05, 1], target: [0, 0, 12], height: 74, width: 84, margin: 26 },
  side: { pose: 1, from: [-1, 0.12, 0.52], target: [0, 0, 16], height: 106, width: 92, margin: 26 },
  open: { pose: 1, from: [0, 0.03, 1], target: [0, 0, 14], height: 106, width: 84, margin: 26 },
  odontogram: { pose: 2, from: [0, 0, 1], target: [0, 0, 0], height: 170, width: 100, margin: 6 },
}
const { lerp, smoothstep, smootherstep, degToRad, clamp } = T.MathUtils

/** El modelo viene de Blender (z hacia arriba). */
const fromBlender = (v: number[]) => new T.Vector3(v[0], v[2], -v[1]!)

/** Relieve fino del tejido: ruido en el sombreador, sin imágenes. */
function withRelief(material: T.MeshPhysicalMaterial, scale: number, strength: number) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz-(modelMatrix*vec4(0.,0.,0.,1.)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vP;
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float rl(vec3 p){return n3(p)+.5*n3(p*2.1+7.);}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{vec3 q=vP*${scale.toFixed(2)};float e=.12,b=rl(q);vec3 g=vec3(rl(q+vec3(e,0,0))-b,rl(q+vec3(0,e,0))-b,rl(q+vec3(0,0,e))-b)/e;g=(viewMatrix*vec4(g,0.)).xyz;normal=normalize(normal-${strength.toFixed(3)}*(g-normal*dot(g,normal)));}`,
      )
  }
  material.customProgramCacheKey = () => `${scale}_${strength}`
  return material
}

/** Número pegado al diente, que siempre mira a la cámara. */
function numberSprite(tooth: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  const draw = (on: boolean) => {
    const g = canvas.getContext('2d')!
    g.clearRect(0, 0, 128, 128)
    g.font = '700 66px Montserrat,system-ui,sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.lineWidth = 12
    g.strokeStyle = on ? '#ffe9b8' : '#ffffff'
    g.strokeText(String(tooth), 64, 68)
    g.fillStyle = '#08080A'
    g.fillText(String(tooth), 64, 68)
    texture.needsUpdate = true
  }
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }))
  sprite.renderOrder = 5
  draw(false)
  return { sprite, draw, on: false }
}

async function download(onProgress: (fraction: number) => void, signal: AbortSignal) {
  const response = await fetch(MODEL_URL, { signal })
  if (!response.ok || !response.body) throw new Error(`modelo ${response.status}`)
  const reader = response.body.getReader()
  const chunks: BlobPart[] = []
  let read = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value as BlobPart)
    read += value.length
    onProgress(Math.min(1, read / MODEL_BYTES))
  }
  return new Blob(chunks).arrayBuffer()
}

/** Falla si el navegador no puede con 3D o no baja el modelo: quien la usa ofrece los números. */
export async function createMouthScene(
  { canvas, outerNumbers, onToggle, onHover, onProgress, onView }: MouthOptions,
  signal: AbortSignal,
): Promise<MouthScene> {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6))
  renderer.toneMapping = T.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = T.PCFSoftShadowMap

  // ---------- escena y luces ----------
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(27, 1, 20, 900)
  const pmrem = new T.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture
  scene.environmentIntensity = 0.62
  const sun = new T.DirectionalLight(0xffffff, 1.75)
  sun.position.set(-75, 75, 190)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.35
  sun.shadow.radius = 6
  sun.shadow.intensity = 0.6
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 40, far: 400 })
  const fill = new T.DirectionalLight(0xe6e4ff, 0.7)
  fill.position.set(120, -30, 120)
  const rims = (
    [
      [0x009eff, 150, 1.1],
      [0xe8b94e, -150, 1.3],
    ] as const
  ).map(([color, x, power]) => {
    const light = new T.DirectionalLight(color, power)
    light.position.set(x, 40, -90)
    return light
  })
  // Los dos maxilares giran sobre el mismo eje, el de la mandíbula.
  const upper = new T.Group()
  const lower = new T.Group()
  scene.add(sun, fill, ...rims, upper, lower)

  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = !calm
  controls.dampingFactor = 0.09
  controls.enablePan = false
  // La rueda y los dos dedos mueven la página, no el modelo.
  controls.enableZoom = false
  controls.minDistance = 80
  controls.rotateSpeed = 0.8

  const teeth = new Map<number, ToothPart>()
  const solids: T.Mesh[] = []
  const soft: { mesh: T.Object3D; size: T.Vector3 }[] = []
  let selected = new Set<number>()
  let hovered = 0
  let dirty = true
  let pose = 0
  let view: MouthView = 'front'

  function setPose(value: number) {
    pose = value
    const i = Math.min(1, Math.floor(value))
    const f = value - i
    const [a, b] = [POSES[i]!, POSES[i + 1]!]
    const turn = degToRad(lerp(a.turn, b.turn, f))
    const [y, z] = [lerp(a.y, b.y, f), lerp(a.z, b.z, f)]
    upper.rotation.x = -turn
    lower.rotation.x = turn * (value < 1 ? 1.1 : lerp(1.1, 1, f))
    upper.position.set(0, y, z)
    lower.position.set(0, -y, z)
    // En el odontograma se recogen la lengua y el paladar blando para dejar la arcada limpia.
    const size = 1 - smoothstep(value, 1.15, 1.7)
    for (const part of soft) {
      part.mesh.visible = size > 0.02
      part.mesh.scale.copy(part.size).multiplyScalar(Math.max(size, 0.02))
    }
    sun.shadow.intensity = lerp(0.6, 0.12, smoothstep(value, 1, 2))
    scene.environmentIntensity = lerp(0.62, 0.78, smoothstep(value, 1, 2))
    scene.updateMatrixWorld(true)
    renderer.shadowMap.needsUpdate = true
  }

  // ---------- vistas ----------
  let flight: { t: number; seconds: number; pose: [number, number]; from: T.Spherical; to: T.Spherical; target: [T.Vector3, T.Vector3] } | null = null
  let numbersAt = 0
  const distanceFor = ({ height, width, margin }: ViewShape) => {
    const half = Math.tan((camera.fov * Math.PI) / 360)
    return Math.max(height / 2 / half, width / 2 / (half * camera.aspect)) + margin
  }
  function show(next: MouthView, atOnce = calm) {
    const shape = VIEWS[next]
    const distance = distanceFor(shape)
    const offset = new T.Vector3(...shape.from).normalize().multiplyScalar(distance)
    const target = new T.Vector3(...shape.target)
    view = next
    onView(next)
    // Desplegado se mira de frente: ahí el dedo baja la página en vez de girar el modelo.
    controls.enableRotate = next !== 'odontogram'
    canvas.style.touchAction = next === 'odontogram' ? 'pan-y' : 'none'
    controls.maxDistance = distance * 1.5
    numbersAt = 0
    if (atOnce) {
      flight = null
      setPose(shape.pose)
      controls.target.copy(target)
      camera.position.copy(target).add(offset)
      controls.update()
      dirty = true
      return
    }
    const from = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    const to = new T.Spherical().setFromVector3(offset)
    const turn = to.theta - from.theta
    to.theta = from.theta + Math.atan2(Math.sin(turn), Math.cos(turn))
    flight = { t: 0, seconds: 0.6 + 0.35 * Math.abs(shape.pose - pose), pose: [pose, shape.pose], from, to, target: [controls.target.clone(), target] }
  }
  /** La persona tomó el control en medio de un movimiento. */
  const land = () => {
    if (!flight) return
    setPose(flight.pose[1])
    flight = null
  }
  controls.addEventListener('start', () => {
    if (!controls.enableRotate) return
    land()
    onView(null)
  })
  controls.addEventListener('change', () => {
    dirty = true
  })

  // ---------- tocar un diente ----------
  const ray = new T.Raycaster()
  const pointer = new T.Vector2()
  function toothAt(e: PointerEvent): number {
    const box = canvas.getBoundingClientRect()
    pointer.set(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2)
    ray.setFromCamera(pointer, camera)
    const [hit] = ray.intersectObjects(
      solids.filter((o) => o.visible),
      false,
    )
    return (hit?.object.userData.fdi as number | undefined) ?? 0
  }
  const TAP_PIXELS = 7
  const fingers = new Set<number>()
  let pressed: [number, number] | null = null
  let moved: PointerEvent | null = null
  const listeners = new AbortController()
  const listen = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void) =>
    canvas.addEventListener(type, fn, { signal: listeners.signal })
  listen('pointerdown', (e) => {
    fingers.add(e.pointerId)
    pressed = fingers.size === 1 ? [e.clientX, e.clientY] : null
  })
  listen('pointerup', (e) => {
    fingers.delete(e.pointerId)
    if (pressed && e.button === 0 && Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) < TAP_PIXELS) {
      const tooth = toothAt(e)
      if (tooth) {
        onToggle(tooth)
        if (e.pointerType !== 'mouse') onHover(tooth)
      }
    }
    pressed = null
  })
  listen('pointercancel', (e) => {
    fingers.delete(e.pointerId)
    pressed = null
  })
  listen('pointermove', (e) => {
    if (e.pointerType === 'mouse' && !e.buttons) moved = e
  })
  listen('pointerleave', () => {
    moved = null
    onHover(0)
  })
  listen('keydown', (e) => {
    const s = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    if (e.key === 'ArrowLeft') s.theta -= 0.15
    else if (e.key === 'ArrowRight') s.theta += 0.15
    else if (e.key === 'ArrowUp') s.phi -= 0.12
    else if (e.key === 'ArrowDown') s.phi += 0.12
    else if (e.key === '+') s.radius *= 0.9
    else if (e.key === '-') s.radius *= 1.1
    else return
    e.preventDefault()
    land()
    s.makeSafe()
    s.radius = clamp(s.radius, controls.minDistance, controls.maxDistance)
    camera.position.setFromSpherical(s).add(controls.target)
    dirty = true
  })

  // ---------- números ----------
  // Se pinta aparte qué diente se ve en cada punto: así un número sale completo o no sale, nunca cortado.
  const idTarget = new T.WebGLRenderTarget(2, 2)
  let idPixels = new Uint8Array(16)
  const idMaterials = new Map<T.Mesh, T.MeshBasicMaterial>()
  const v1 = new T.Vector3()
  const v2 = new T.Vector3()
  const spin = new T.Quaternion()
  /** Qué tanto mira hacia la cámara una cara del diente: 1 = de frente. */
  const facing = (part: ToothPart, point: T.Vector3, normal: T.Vector3) => {
    part.jaw.getWorldQuaternion(spin)
    v1.copy(point).applyMatrix4(part.jaw.matrixWorld)
    v2.copy(camera.position).sub(v1).normalize()
    return v2.dot(v1.copy(normal).applyQuaternion(spin))
  }

  function paintIds() {
    for (const part of teeth.values()) part.label.sprite.visible = false
    const originals = solids.map((mesh) => mesh.material)
    for (const mesh of solids) {
      let id = idMaterials.get(mesh)
      if (!id) {
        id = new T.MeshBasicMaterial({
          color: new T.Color().setRGB(((mesh.userData.fdi as number | undefined) ?? 0) / 255, 0, 0, T.LinearSRGBColorSpace),
          toneMapped: false,
        })
        idMaterials.set(mesh, id)
      }
      mesh.material = id
    }
    const environment = scene.environment
    scene.environment = null
    renderer.setRenderTarget(idTarget)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(idTarget, 0, 0, idTarget.width, idTarget.height, idPixels)
    renderer.setRenderTarget(null)
    scene.environment = environment
    solids.forEach((mesh, i) => {
      mesh.material = originals[i]!
    })
  }

  function placeNumbers() {
    paintIds()
    const { width, height } = idTarget
    const toothSeen = (x: number, y: number) => {
      const [px, py] = [Math.round(x), Math.round(y)]
      return px < 0 || py < 0 || px >= width || py >= height ? -1 : idPixels[(py * width + px) * 4]
    }
    // Arcada vista por la cara de mordida: los números van por fuera, como en un odontograma.
    for (const [tooth, part] of teeth) {
      part.outer = !flight && facing(part, part.outside, part.biting) > 0.72
      outerNumbers.get(tooth)?.toggleAttribute('data-shown', part.outer)
    }
    if (flight) return
    // Si dos números se enciman, queda el del diente que mira más de frente.
    const half = canvas.clientHeight / 2
    const placed: [number, number][] = []
    const byFront = [...teeth].sort(([a, p], [b, q]) => q.ranked[0]![0] - p.ranked[0]![0] + 0.09 * ((a % 10) - (b % 10)))
    for (const [tooth, part] of byFront) {
      if (part.outer) continue
      for (const [score, anchor] of part.ranked) {
        if (score < 0.12) break
        const { sprite } = part.label
        v1.copy(anchor[0]).applyMatrix4(part.jaw.matrixWorld)
        const size = (sprite.scale.x / (v1.distanceTo(camera.position) * Math.tan((camera.fov * Math.PI) / 360))) * half
        v1.project(camera)
        const [x, y] = [v1.x * half * camera.aspect, v1.y * half]
        const seen = [-0.2, 0, 0.2].filter(
          (k) => toothSeen(((v1.x + 1) / 2) * width + (k * size * width) / (2 * half * camera.aspect), ((v1.y + 1) / 2) * height) === tooth,
        )
        const covered = placed.some(([px, py]) => Math.abs(px - x) < size * 0.72 && Math.abs(py - y) < size * 0.55)
        if (seen.length < 2 || !seen.includes(0) || covered) continue
        part.anchor = anchor
        sprite.position.copy(anchor[0])
        sprite.visible = true
        placed.push([x, y])
        break
      }
    }
  }

  // ---------- ciclo: solo dibuja cuando algo cambia ----------
  let frame = 0
  let last = 0
  let numbersPending = false
  const NUMBERS_EVERY_MS = 200
  function loop(now: number) {
    frame = requestAnimationFrame(loop)
    const seconds = Math.min(0.05, (now - last) / 1000 || 0.016)
    last = now
    if (flight) {
      flight.t = Math.min(1, flight.t + seconds / flight.seconds)
      const k = smootherstep(flight.t, 0, 1)
      const { from, to, target } = flight
      controls.target.lerpVectors(target[0], target[1], k)
      camera.position.setFromSphericalCoords(lerp(from.radius, to.radius, k), lerp(from.phi, to.phi, k), lerp(from.theta, to.theta, k)).add(controls.target)
      setPose(lerp(flight.pose[0], flight.pose[1], k))
      dirty = true
      if (flight.t === 1) {
        flight = null
        numbersAt = 0
      }
    }
    controls.update()
    if (moved) {
      onHover(toothAt(moved))
      moved = null
    }
    if (!dirty && !(numbersPending && now - numbersAt > NUMBERS_EVERY_MS)) return
    dirty = false
    for (const [tooth, part] of teeth) {
      const on = selected.has(tooth)
      const goal = on ? 1 : 0
      part.gold = calm ? goal : part.gold + (goal - part.gold) * Math.min(1, seconds * 14)
      if (Math.abs(part.gold - goal) > 0.01) dirty = true
      else part.gold = goal
      const { material } = part.mesh
      material.color.copy(WHITE).lerp(GOLD, part.gold * 0.9)
      material.emissive.set(tooth === hovered && !on ? HOVER_BLUE : GOLD)
      material.emissiveIntensity = part.gold * 0.22 + (tooth === hovered ? 0.16 : 0)
      if (part.label.on !== on) {
        part.label.on = on
        part.label.draw(on)
      }
      part.ranked = part.anchors
        .map((anchor): [number, Anchor] => [facing(part, anchor[0], anchor[1]) + anchor[2] + (anchor === part.anchor ? 0.08 : 0), anchor])
        .sort((a, b) => b[0] - a[0])
      part.label.sprite.scale.set(part.width, part.width, 1)
      v1.copy(part.outside).applyMatrix4(part.jaw.matrixWorld).project(camera)
      const outer = outerNumbers.get(tooth)
      if (outer) {
        const [x, y] = [((v1.x + 1) / 2) * canvas.clientWidth, ((1 - v1.y) / 2) * canvas.clientHeight]
        outer.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
      }
    }
    if (now - numbersAt > NUMBERS_EVERY_MS) {
      numbersAt = now
      numbersPending = false
      placeNumbers()
    } else numbersPending = true
    renderer.render(scene, camera)
  }

  function resize() {
    const { width, height } = canvas.parentElement!.getBoundingClientRect()
    if (!width || !height) return
    renderer.setSize(width, height, false)
    const [w, h] = [Math.round(width / 2), Math.round(height / 2)]
    idTarget.setSize(w, h)
    idPixels = new Uint8Array(w * h * 4)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    show(view, true)
  }

  // ---------- el modelo ----------
  const physical = (options: T.MeshPhysicalMaterialParameters) => new T.MeshPhysicalMaterial({ vertexColors: true, ...options })
  const tissue = { color: 0xffffff, sheenColor: new T.Color(0xff8fa0) }
  const gum = withRelief(physical({ ...tissue, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.2, sheen: 0.25, sheenRoughness: 0.5 }), 1.5, 0.035)
  const tongue = withRelief(physical({ ...tissue, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.4, sheen: 0.4 }), 2.3, 0.1)

  function addTooth(mesh: T.Mesh, jaw: T.Object3D) {
    const { fdi, cara, cara_n, oclusal, oclusal_n, mesiodistal } = mesh.userData as Record<'cara' | 'cara_n' | 'oclusal' | 'oclusal_n', number[]> &
      Record<'fdi' | 'mesiodistal', number>
    mesh.material = physical({ roughness: 0.2, clearcoat: 0.75, clearcoatRoughness: 0.12, ior: 1.6, emissive: GOLD, emissiveIntensity: 0 })
    const outward = fromBlender(cara_n).normalize()
    const face = fromBlender(cara)
    const top = fromBlender(oclusal)
    // La cara de adentro (lengua o paladar) se busca con un rayo.
    ray.set(face.clone().applyMatrix4(jaw.matrixWorld).addScaledVector(outward, -25), outward)
    const [hit] = ray.intersectObject(mesh)
    const inner = hit ? jaw.worldToLocal(hit.point.clone()) : face.clone()
    const label = numberSprite(fdi)
    label.sprite.position.copy(face)
    jaw.add(label.sprite)
    const outside = face.clone().addScaledVector(outward, 9.2)
    outside.y = top.y * 0.6
    const biting = fromBlender(oclusal_n)
    teeth.set(fdi, {
      mesh: mesh as ToothPart['mesh'],
      jaw,
      label,
      outside,
      biting,
      anchors: [
        [face, outward, 0],
        [inner, outward.clone().negate(), -0.05],
        [top, biting, fdi % 10 > 3 ? 0.12 : -0.28],
      ],
      ranked: [],
      outer: false,
      gold: 0,
      width: clamp(mesiodistal * 0.8, 4.7, 5.8),
    })
  }

  const observer = new ResizeObserver(resize)
  function dispose() {
    cancelAnimationFrame(frame)
    observer.disconnect()
    listeners.abort()
    controls.dispose()
    scene.traverse((o) => {
      const { geometry, material } = o as Partial<T.Mesh>
      geometry?.dispose()
      for (const m of [material ?? []].flat()) {
        ;(m as T.SpriteMaterial).map?.dispose()
        m.dispose()
      }
    })
    for (const m of idMaterials.values()) m.dispose()
    idTarget.dispose()
    scene.environment?.dispose()
    pmrem.dispose()
    renderer.dispose()
  }

  try {
    const bytes = await download(onProgress, signal)
    await document.fonts.load('700 80px Montserrat').catch(() => {})
    const { scene: model } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, '')
    signal.throwIfAborted()
    const upperJaw = model.getObjectByName('Maxilar_superior')!
    const lowerJaw = model.getObjectByName('Mandibula_inferior')!
    upperJaw.position.set(0, 0.7, 48)
    lowerJaw.position.set(0, -0.7, 48)
    upper.add(upperJaw)
    lower.add(lowerJaw)
    scene.updateMatrixWorld(true)
    for (const jaw of [upperJaw, lowerJaw]) {
      const meshes: T.Mesh[] = []
      jaw.traverse((o) => (o as T.Mesh).isMesh && meshes.push(o as T.Mesh))
      for (const mesh of meshes) {
        mesh.castShadow = mesh.receiveShadow = true
        solids.push(mesh)
        if (mesh.userData.fdi) {
          addTooth(mesh, jaw)
          continue
        }
        mesh.material = mesh.name === 'Lengua' ? tongue : gum
        if (/Lengua|blando/.test(mesh.name)) soft.push({ mesh, size: mesh.scale.clone() })
      }
    }
    resize()
    observer.observe(canvas.parentElement!)
    frame = requestAnimationFrame(loop)
  } catch (cause) {
    dispose()
    throw cause
  }

  return {
    select: (next) => {
      selected = new Set(next)
      dirty = true
    },
    hover: (tooth) => {
      hovered = tooth
      dirty = true
    },
    show: (next) => show(next),
    dispose,
  }
}
