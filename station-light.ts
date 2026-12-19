import * as T from 'three'
import { pillars, shops, planters, seats, links, offices } from './station.ts'

// One lighting pass on mobile. Use world space so the sun and cool bounce
// light stay put when the player turns or a train passes.
export function celPaint(actor = false) {
  return new T.ShaderMaterial({
    defines: actor ? { CHARACTER: 1 } : {},
    vertexShader: `
      varying vec3 pigment, wn, wp;
      void main() {
        mat4 m = modelMatrix * instanceMatrix;
        wp=(m*vec4(position,1.)).xyz;
        mat3 basis=mat3(m);
        vec3 len=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
        wn=normalize(basis*(normal/max(len,vec3(.0000001))));
        pigment=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader: `
      varying vec3 pigment,wn,wp;
      void main(){
        vec3 N=normalize(wn);
        vec3 toEye=cameraPosition-wp;
        vec3 V=normalize(toEye);
        float sun=dot(N,normalize(vec3(-.65,.85,-.38)));
        float edge=clamp(dot(N,V),0.,1.);
        float glow=1.-smoothstep(5.,12.,length(wp.xz*.84));
        vec3 shade = vec3(.43,.49,.69);
        vec3 rgb;
        #ifdef CHARACTER
          float lambert=smoothstep(-.14,-.075,sun);
          float key=smoothstep(.55,.59,sun);
          vec3 light=mix(shade,vec3(1.04,.99,.98),lambert)+key*vec3(.32,.25,.16);
          rgb=pigment*light;
          float rim = smoothstep(.12,.26,edge)*(1.-smoothstep(.26,.4,edge))*smoothstep(.05,.7,sun);
          rgb+=vec3(1.,.76,.45)*rim*(.25+.45*pigment.r);
          rgb+=vec3(.023,.025,.06)*(1.-edge)*max(0.,N.y+.4);
          rgb=mix(vec3(.012,.013,.045),rgb,.32+.68*smoothstep(.03,.18,edge));
        #else
          float direct = smoothstep(-.08,.09,sun);
          float sky = clamp(N.y*.5+.5,0.,1.);
          float wash=clamp((wp.y+4.)*.2,0.,1.);
          vec3 light = mix(vec3(.45,.49,.64),vec3(.84,.925,1.08),sky);
          light+=direct*vec3(.47,.34,.22)*(.7+.3*wash);
          light+=vec3(.22,.17,.11)*glow*max(0.,N.y);
          light*=.9+.1*smoothstep(.0,.69,abs(wp.y));
          rgb=pigment*light;
          rgb+=vec3(.045,.07,.106)*(1.-edge)*(1.-edge);
          rgb+=vec3(.11,.099,.067)*smoothstep(.96,1.,dot(reflect(-V,N),normalize(vec3(-.64,.9,-.36))));
        #endif
        float mist=1.-exp(-.00035*dot(toEye,toEye));
        rgb=mix(rgb,vec3(.68,.81,1.),mist);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  })
}

// Bake the projected silhouettes into a single mask, clipped by the real floor mesh.
export function concourseTiles(tile: T.Texture) {
  const a = document.createElement('canvas')
  a.width = a.height = 1024
  const c = a.getContext('2d')!
  c.scale(8, 8)
  c.translate(64, 52)
  c.fillStyle = '#fff'
  function cast(x: number, z: number, w: number, d: number, h: number) {
    const u = x - w / 2,
      v = z - d / 2,
      dx = 0.66 * h,
      dz = 0.38 * h
    c.beginPath()
    for (const [xx, zz] of [
      [u, v],
      [u + w, v],
      [u + w + dx, v + dz],
      [u + w + dx, v + d + dz],
      [u + dx, v + d + dz],
      [u, v + d],
    ])
      c.lineTo(xx, zz)
    c.closePath()
    c.fill()
  }
  for (const p of pillars) cast(p.x, p.z, 0.79, 0.77, 4.72)
  for (const p of [...shops, ...offices]) cast(p.x, p.z, p.w, p.d, 3.46)
  for (const p of planters) cast(p.x, p.z, p.w, p.d, 1.14)
  for (const p of links) cast(p.top.x, p.top.z, p.top.w, p.top.d, p.lift ? 4.2 : 1)
  cast(0, 0, 0.65, 0.65, 5.5)
  cast(2.56, 1.44, 1.56, 1.46, 1.25)
  for (const p of seats) {
    cast(p.x, p.z, 2, 0.66, 0.54)
    c.beginPath()
    c.ellipse(p.x + 1.78, p.z - Math.sign(p.z) * 0.56 + 1.02, 1.68, 1.55, 0.34, 0, 2 * Math.PI)
    c.fill()
  }
  const mask = new T.CanvasTexture(a)
  return new T.ShaderMaterial({
    uniforms: { tile: { value: tile }, shade: { value: mask } },
    side: T.DoubleSide,
    vertexShader: `
      varying vec3 wp;
      void main(){
        wp=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader: `
      varying vec3 wp;
      uniform sampler2D tile,shade;
      void main(){
        vec3 V=normalize(cameraPosition-wp);
        vec2 p=wp.xz;
        vec2 glass=p-vec2(2.,1.);
        glass.x-=glass.y*.26;
        float aperture=(1.-smoothstep(7.,8.,abs(glass.x)))*(1.-smoothstep(9.,10.,abs(glass.y)));
        vec2 grille=abs(fract(glass*.5)-.5);
        float muntin=smoothstep(.424,.495,max(grille.x,grille.y));
        float shape=texture2D(shade,vec2(p.x+64.,76.-p.y)/128.).a;
        float skyLight=aperture*(1.-muntin*.7)*(1.-shape);
        float bridge=smoothstep(23.,29.,abs(p.y))*(1.-smoothstep(7.,11.,abs(p.x-13.))*.22);
        vec3 paint=texture2D(tile,p*.2).rgb;
        vec3 rgb=paint*mix(vec3(.43,.51,.72),vec3(1.16,1.05,.88),skyLight);
        rgb+=paint*vec3(.39,.32,.23)*bridge*(1.-shape);
        rgb+=vec3(.092,.056,.027)*(1.-shape);
        // Blurred rectangular reflection of the clerestory, evaluated in the view direction.
        vec2 ref=p-V.xz*7.55/max(V.y,.04);
        float sheen=(1.-smoothstep(6.,10.,abs(ref.x)))*(1.-smoothstep(8.,12.,abs(ref.y)));
        rgb+=vec3(.152,.24,.32)*sheen*(1.-shape*.55);
        float haze=1.-exp(-.00048*dot(cameraPosition-wp,cameraPosition-wp));
        gl_FragColor=vec4(mix(rgb,vec3(.8,.88,1.),haze),1.);
        #include <colorspace_fragment>
      }`,
  })
}

// A painted sky, procedural cloud banks and a few drifting specks of light.
// No fullscreen render targets, texture downloads or per-particle draw calls.
export function atmosphere(scene: T.Scene) {
  const a = document.createElement('canvas')
  a.width = 1536
  a.height = 768
  const c = a.getContext('2d')!
  const gradient = c.createLinearGradient(0, 0, 0, 400)
  gradient.addColorStop(0, '#4695ed')
  gradient.addColorStop(0.6, '#7fceff')
  gradient.addColorStop(0.87, '#d6f0ff')
  gradient.addColorStop(1, '#fff2dc')
  c.fillStyle = gradient
  c.fillRect(0, 0, a.width, a.height)
  for (let k = 0; k < 22; k++) {
    const x = k * 73 - 40,
      y = 189 + Math.sin(k * 39) * 85
    for (let j = 0; j < 9; j++) {
      const r = (1 + Math.sin(j * 0.38)) * 14
      c.fillStyle = j % 3 ? '#fffefece' : '#f6faffb3'
      c.beginPath()
      c.ellipse(
        x + j * 14,
        y - 12 * Math.sin(j * 0.38),
        r,
        r * (0.3 + 0.3 * Math.sin(k + j * 2)),
        0,
        0,
        Math.PI * 2,
      )
      c.fill()
    }
  }
  const tex = new T.CanvasTexture(a)
  tex.colorSpace = T.SRGBColorSpace
  const sky = new T.Mesh(
    new T.SphereGeometry(112, 48, 22),
    new T.MeshBasicMaterial({ map: tex, side: T.BackSide, fog: false, depthWrite: false }),
  )
  sky.renderOrder = -2
  scene.add(sky)
  const dots = new Float32Array(3 * 118)
  for (let i = 0; i < dots.length; i++) dots[i] = Math.sin(i * 12.534) * 7.5
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(dots, 3))
  const dust = new T.Points(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { t: { value: 0 } },
      vertexShader: `
   uniform float t;
   varying float alpha;
   void main(){
     vec3 p=position;
     p.y=mod(p.y+t*.12,6.);
     p.x+=sin(t*.47+p.z)*.56;
     vec4 v=modelViewMatrix*vec4(p,1.);
     alpha=(.47+.4*sin(t*1.8+position.y*21.))*smoothstep(.2,2.,p.y);
     gl_Position=projectionMatrix*v;
     gl_PointSize=clamp(17./max(.1,-v.z),1.,6.);
   }`,
      fragmentShader: `
    varying float alpha;
    void main(){
      vec2 d=abs(gl_PointCoord-.5);
      gl_FragColor=vec4(1.,.82,.52,alpha*(1.-smoothstep(.0,.46,d.x+d.y)));
    }`,
    }),
  )
  scene.add(dust)
  return (t: number, x: number, z: number) => {
    sky.position.set(x, 0, z)
    dust.material.uniforms.t.value = t
    dust.visible = Math.abs(z) < 20 && Math.abs(x) < 20
  }
}
