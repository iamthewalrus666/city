import * as T from 'three'

// Static rectangular signs, tactile paving and contact shadows share a draw
// for each texture and parent. Moving trains retain their own local coordinates.
export function panels() {
  type Batch = { vertices: number[]; uv: number[]; indices: number[] }
  const groups = new Map<T.Group, Map<T.MeshBasicMaterial, Batch>>()
  function put(
    layer: T.Group,
    material: T.MeshBasicMaterial,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    angle: number,
    flat: boolean,
    u = 0,
    v = 0,
    du = 1,
    dv = 1,
  ) {
    let sheet = groups.get(layer)
    if (!sheet) {
      sheet = new Map()
      groups.set(layer, sheet)
    }
    let q = sheet.get(material)
    if (!q) {
      q = { vertices: [], uv: [], indices: [] }
      sheet.set(material, q)
    }
    const a = Math.cos(angle),
      b = Math.sin(angle),
      n = q.vertices.length / 3
    for (const [s, t] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const dx = (s - 0.5) * w,
        dy = (t - 0.5) * h
      q.vertices.push(
        x + a * dx - (flat ? b * dy : 0),
        y + (flat ? 0 : dy),
        z - b * dx - (flat ? a * dy : 0),
      )
      q.uv.push(u + s * du, v + t * dv)
    }
    q.indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  const mobile = matchMedia('(pointer:coarse)').matches
  // Desktop was 3x13=39 tiles/sheet and needed 4 sheets of 2048^2 for the
  // sign set; 5x16=80 tiles/sheet halves that to 2 sheets. Tiles shrink
  // from 682x157 to 409x128 px, still above typical on-screen sign size.
  const cols = 5,
    rows = mobile ? 20 : 16
  const cw = Math.floor(2048 / cols),
    ch = Math.floor(2048 / rows)
  const tiles = new Map<string, { material: T.MeshBasicMaterial; u: number; v: number }>()
  let paper: CanvasRenderingContext2D, ink: T.MeshBasicMaterial
  function sign(
    layer: T.Group,
    text: string,
    en: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    angle: number,
    color: string,
    light: string,
  ) {
    const id = [text, en, color, light].join('|')
    let tile = tiles.get(id)
    if (!tile) {
      const slot = tiles.size % (cols * rows)
      if (!slot) {
        const surface = document.createElement('canvas')
        surface.width = surface.height = 2048
        paper = surface.getContext('2d')!
        const tex = new T.CanvasTexture(surface)
        tex.colorSpace = T.SRGBColorSpace
        tex.anisotropy = 4
        ink = new T.MeshBasicMaterial({ map: tex })
      }
      const px = (slot % cols) * cw,
        py = Math.floor(slot / cols) * ch
      paper.save()
      paper.fillStyle = color
      paper.fillRect(px, py, cw, ch)
      paper.translate(px + 5, py + 5)
      paper.scale((cw - 10) / 768, (ch - 10) / 176)
      paper.fillStyle = light
      paper.fillRect(10, 160, 748, 4)
      paper.textAlign = 'center'
      paper.font = 'bold 74px "Noto Sans CJK JP",sans-serif'
      paper.fillText(text, 384, 92, 718)
      paper.font = '500 36px sans-serif'
      paper.fillText(en, 384, 141, 716)
      paper.restore()
      tile = { material: ink, u: (px + 5) / 2048, v: 1 - (py + ch - 5) / 2048 }
      tiles.set(id, tile)
    }
    put(
      layer,
      tile.material,
      x,
      y,
      z,
      w,
      h,
      angle,
      false,
      tile.u,
      tile.v,
      (cw - 10) / 2048,
      (ch - 10) / 2048,
    )
  }
  function finish() {
    for (const [layer, sheet] of groups)
      for (const [material, q] of sheet) {
        const geom = new T.BufferGeometry()
        geom.setAttribute('position', new T.Float32BufferAttribute(q.vertices, 3))
        geom.setAttribute('uv', new T.Float32BufferAttribute(q.uv, 2))
        if (material.lightMap) {
          const floor: number[] = []
          for (let i = 0; i < q.vertices.length; i += 3)
            floor.push(q.vertices[i], -q.vertices[i + 2])
          geom.setAttribute('uv1', new T.Float32BufferAttribute(floor, 2))
        }
        geom.setIndex(q.indices)
        const mesh = new T.Mesh(geom, material)
        mesh.matrixAutoUpdate = false
        layer.add(mesh)
      }
    groups.clear()
    tiles.clear()
  }
  return { put, sign, finish }
}
