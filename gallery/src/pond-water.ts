import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

export function createPondWater() {
  const water = new Reflector(new T.PlaneGeometry(166, 112), {
    textureWidth: 960,
    textureHeight: 600,
    multisample: 0,
    clipBias: 0.0005,
    shader: {
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        time: { value: 0 },
        ripples: {
          value: Array.from({ length: 4 }, () => new T.Vector3(0, 0, -100)),
        },
      },
      vertexShader: `
        uniform mat4 textureMatrix; varying vec4 mirrorUV; varying vec3 surface;
        void main() {
          surface=(modelMatrix*vec4(position,1.)).xyz;
          mirrorUV=textureMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform vec3 ripples[4]; uniform float time;
        varying vec4 mirrorUV; varying vec3 surface;
        void main(){
          vec2 p=surface.xz;
          float broad=sin(3.5*p.y+.8*p.x-time*1.4+1.1*sin(.91*p.x+.56*p.y));
          float fine=sin(11.3*p.y-2.7*p.x+time*1.9+.9*sin(p.x*2.3+p.y*.8));
          vec2 slope=vec2(.029*sin(p.x*3.1+p.y*3.2-time*.78)+.009*fine,.046*broad+.024*fine);
          float rings=0.;
          for(int i=0;i<4;i++){
            float age=time-ripples[i].z;
            if(age>=0. && age<3.){
              vec2 delta=p-ripples[i].xy;
              float d=length(delta), crest=d-age*.79;
              float wave=sin(35.*crest)*exp(-27.*crest*crest-age*1.08)*smoothstep(0.,.075,age);
              slope+=delta/max(.02,d)*wave*.15;
              rings+=wave;
            }
          }
          vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
          vec3 eye=normalize(cameraPosition-surface);
          float grazing=pow(1.-max(0.,dot(n,eye)),2.8);
          vec2 uv=mirrorUV.xy/mirrorUV.w+slope*vec2(.075,.142);
          vec3 reflection=texture2D(tDiffuse,clamp(uv,.001,.999)).rgb;
          vec3 halfVector=normalize(eye+normalize(vec3(-.47,.37,-.81)));
          float sparkle=pow(max(0.,dot(n,halfVector)),680.);
          float opacity=.24+.72*grazing;
          vec3 wash=mix(vec3(.028,.16,.128),reflection, .28+.66*grazing);
          wash+=vec3(2.6,2.4,1.95)*sparkle+.10*rings;
          gl_FragColor=vec4(wash,clamp(opacity+.65*sparkle+.16*abs(rings),0.,1.));
        }`,
    },
  });
  water.name = "Water surface";
  water.rotation.x = -Math.PI / 2;
  water.position.z = -46;
  water.renderOrder = 2;
  const material = water.material as T.ShaderMaterial;
  material.transparent = true;
  material.depthWrite = false;

  // The fixed camera reflects a stationary bank. Waves perturb this live scene capture.
  let needsReflection = true;
  const reflect = water.onBeforeRender;
  water.onBeforeRender = (...args) => {
    if (needsReflection) {
      reflect.apply(water, args);
      needsReflection = false;
    }
  };
  return {
    water,
    uniforms: material.uniforms,
    refresh: () => {
      needsReflection = true;
    },
  };
}
