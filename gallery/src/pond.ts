import * as T from "three";

const canvas = document.querySelector("canvas")!;
const renderer = new T.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new T.Scene();
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
camera.position.z = 1;

// Compose the botanical plate once, in the same coordinates as the water.
const plate = document.createElement("canvas");
plate.width = 1600;
plate.height = 900;
const ink = plate.getContext("2d")!;
let seed = 763;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function pad(x: number, y: number, radius: number, turn: number) {
  ink.save();
  ink.translate(x, y);
  ink.scale(radius, radius * 0.76);
  ink.rotate(turn);
  const tint = random() * 18;
  const wash = ink.createLinearGradient(-1, -1, 1, 1);
  wash.addColorStop(0, `hsl(${92 + tint} 24% 49%)`);
  wash.addColorStop(0.55, `hsl(${99 + tint} 25% 35%)`);
  wash.addColorStop(1, "#315747");
  ink.beginPath();
  ink.moveTo(-0.12, 0.06);
  for (let i = 0; i <= 150; i++) {
    const a = 0.16 + (i / 150) * 5.97;
    const r = 0.98 + 0.025 * Math.sin(7 * a + turn) + 0.013 * Math.sin(19 * a);
    ink.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  ink.closePath();
  ink.shadowColor = "#102f37b0";
  ink.shadowOffsetY = 6;
  ink.shadowBlur = 6;
  ink.fillStyle = wash;
  ink.fill();
  ink.shadowColor = "transparent";
  ink.clip();
  ink.strokeStyle = "#c4d29688";
  ink.lineWidth = 0.019;
  ink.stroke();
  for (let i = 0; i < 22; i++) {
    const a = 0.18 + i * 0.278;
    ink.save();
    ink.translate(-0.12, 0.06);
    ink.rotate(a);
    ink.lineWidth = 0.009;
    ink.strokeStyle = "#d1d9a459";
    ink.beginPath();
    ink.moveTo(0, 0);
    ink.quadraticCurveTo(0.46, 0.09, 1.15, 0);
    for (let j = 1; j <= 5; j++) {
      ink.moveTo(j * 0.16, 0.04);
      ink.quadraticCurveTo(j * 0.16 + 0.12, 0.055, j * 0.16 + 0.24, 0.15);
    }
    ink.stroke();
    ink.restore();
  }
  ink.restore();
}
function lily(x: number, y: number, size: number) {
  ink.save();
  ink.translate(x, y);
  ink.scale(size, size * 0.82);
  for (let ring = 0; ring < 3; ring++) {
    const count = 14 - ring * 3;
    for (let i = 0; i < count; i++) {
      ink.save();
      ink.rotate((i / count) * Math.PI * 2 + ring * 0.75);
      const length = (1 - ring * 0.23) * (0.94 + random() * 0.12);
      const tint = ink.createLinearGradient(0, 0, 0, -length);
      tint.addColorStop(0, "#d6b375");
      tint.addColorStop(0.42, ring ? "#f4e4d2" : "#e2c5ca");
      tint.addColorStop(1, "#fff8ef");
      ink.fillStyle = tint;
      ink.beginPath();
      ink.moveTo(0, 0);
      ink.bezierCurveTo(-0.21, -0.25, -0.13, -length * 0.8, 0, -length);
      ink.bezierCurveTo(0.12, -length * 0.84, 0.24, -0.28, 0, 0);
      ink.fill();
      ink.restore();
    }
  }
  for (let i = 0; i < 65; i++) {
    const a = random() * 2 * Math.PI,
      r = Math.sqrt(random()) * 0.17;
    ink.fillStyle = i % 2 ? "#e5b24d" : "#ffdb72";
    ink.beginPath();
    ink.arc(Math.cos(a) * r, Math.sin(a) * r, 0.018, 0, 2 * Math.PI);
    ink.fill();
  }
  ink.restore();
}
for (const [x, y, r] of [
  [-20, 245, 105],
  [100, 295, 70],
  [40, 405, 55],
  [198, 235, 49],
  [535, 176, 46],
  [615, 183, 66],
  [560, 236, 38],
  [970, 515, 86],
  [1085, 575, 62],
  [1040, 440, 41],
  [1165, 518, 46],
  [1280, 747, 96],
  [1410, 688, 83],
  [1510, 778, 112],
  [1580, 623, 64],
  [854, 655, 36],
  [282, 860, 82],
  [380, 825, 43],
])
  pad(x, y, r, random() * 6.28);
lily(976, 481, 51);
lily(595, 167, 28);
lily(1375, 690, 38);

const foliage = new T.CanvasTexture(plate);
const uniforms = {
  foliage: { value: foliage },
  time: { value: 0 },
  crop: { value: new T.Vector2(1, 1) },
  impact: { value: new T.Vector2() },
  since: { value: -100 },
};
const water = new T.ShaderMaterial({
  uniforms,
  vertexShader: `varying vec2 coord;
    void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `
    varying vec2 coord;
    uniform sampler2D foliage;
    uniform vec2 crop, impact;
    uniform float time, since;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){
      vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
        mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec2 uv=(coord-.5)*crop+vec2(.5+0.08*(1.-crop.x),.5);
      vec2 p=uv*vec2(1.77778,1.);
      float age=time-since, d=distance(p,impact);
      float ring=sin(145.*d-13.*age)*exp(-36.*abs(d-age*.09)-age*.65);
      float folds=sin(p.y*148.+5.*noise(p*12.)+time*1.1);
      vec2 sky=p+vec2(.012*folds+.015*ring,.005*sin(p.x*29.+time*.5));
      float b=noise(sky*3.)*.51+noise(sky*9.)*.28+noise(sky*22.)*.14+noise(sky*53.)*.07;
      float opening=smoothstep(.31,.69,b+.09*(p.y-.5));
      vec3 color=mix(vec3(.065,.19,.18),vec3(.53,.69,.69),opening);
      color+=vec3(.12,.14,.12)*smoothstep(.89,1.,folds)*smoothstep(.44,.72,b);
      color+=.14*ring;
      vec4 leaf=texture2D(foliage,uv+vec2(.00055*sin(uv.y*15.+time*.8),.0008*sin(uv.x*19.+time*.6)));
      color=mix(color,leaf.rgb,leaf.a);
      color+=(hash(gl_FragCoord.xy)-.5)*.025;
      gl_FragColor=vec4(color,1.);
    }`,
});
scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), water));
new ResizeObserver(() => {
  const { width, height } = canvas.getBoundingClientRect();
  renderer.setSize(width, height, false);
  const ratio = width / height / (16 / 9);
  uniforms.crop.value.set(Math.min(1, ratio), Math.min(1, 1 / ratio));
}).observe(canvas);
canvas.addEventListener("pointerdown", (event) => {
  const bounds = canvas.getBoundingClientRect();
  const crop = uniforms.crop.value;
  uniforms.impact.value.set(
    ((((event.clientX - bounds.left) / bounds.width - 0.5) * crop.x +
      0.5 +
      0.08 * (1 - crop.x)) *
      16) /
      9,
    (0.5 - (event.clientY - bounds.top) / bounds.height) * crop.y + 0.5,
  );
  uniforms.since.value = uniforms.time.value;
});
renderer.setAnimationLoop((now) => {
  if (document.hidden) return;
  uniforms.time.value = now / 1000;
  renderer.render(scene, camera);
  canvas.classList.add("ready");
});
