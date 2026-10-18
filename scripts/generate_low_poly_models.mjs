import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const output = fileURLToPath(new URL('../assets/explorations/low-poly-models/', import.meta.url));
mkdirSync(output, { recursive: true });
let seed = 581;
const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
const add = (a,b) => a.map((v,i)=>v+b[i]);
const mul = (a,s) => a.map(v=>v*s);
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit = a => mul(a,1/(Math.hypot(...a)||1));
function mesh() { return { positions: [], normals: [] }; }
function triangle(m,a,b,c) {
  const n = unit(cross(sub(b,a),sub(c,a)));
  m.positions.push(...a,...b,...c);
  m.normals.push(...n,...n,...n);
}
function tube(m,points,radii,sides=6) {
  const rings=points.map((p,i)=>{
    const tangent=unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]));
    const u=unit(cross(tangent,Math.abs(tangent[1])<0.9?[0,1,0]:[1,0,0]));
    const v=cross(tangent,u);
    return Array.from({length:sides},(_,j)=>add(p,add(mul(u,Math.cos(j*2*Math.PI/sides)*radii[i]),mul(v,Math.sin(j*2*Math.PI/sides)*radii[i]))));
  });
  for(let i=0;i<rings.length-1;i++) for(let j=0;j<sides;j++) {
    const k=(j+1)%sides;
    triangle(m,rings[i][j],rings[i][k],rings[i+1][k]);
    triangle(m,rings[i][j],rings[i+1][k],rings[i+1][j]);
  }
  for(let j=0;j<sides;j++) {
    const k=(j+1)%sides;
    triangle(m,points[0],rings[0][k],rings[0][j]);
    triangle(m,points.at(-1),rings.at(-1)[j],rings.at(-1)[k]);
  }
}
function treeModel() {
  const bark=mesh();
  const trunk=[[0,0,0],[0.16,0.9,0.05],[-0.09,1.8,-0.09],[0.27,2.7,0.05],[0.02,3.6,0.12],[0.23,4.45,-0.12],[-0.06,5.2,0.06]];
  const radii=[0.43,0.36,0.3,0.25,0.18,0.12,0.025];
  tube(bark,trunk,radii,7);
  function branch(start,direction,length,radius,depth) {
    const points=[start];
    let d=unit(direction);
    for(let i=1;i<=4;i++) {
      d=unit(add(d,[(random()-.5)*.75,(random()-.5)*.5,(random()-.5)*.65]));
      points.push(add(points.at(-1),mul(d,length/4)));
    }
    tube(bark,points,[radius,radius*.83,radius*.59,radius*.32,.004],5);
    if(depth>0) {
      branch(points[2],add(d,[(random()-.5)*1.8,.6,(random()-.5)*1.6]),length*.6,radius*.5,depth-1);
      branch(points[3],add(d,[(random()-.5)*1.7,.5,(random()-.5)*1.5]),length*.68,radius*.44,depth-1);
    }
  }
  for(let i=1;i<6;i++) {
    const angle=i*2.399;
    branch(trunk[i],[Math.cos(angle),.35+random()*.45,Math.sin(angle)],2.4-i*.18,radii[i]*.64,2);
    if(i<4) branch(trunk[i],[Math.cos(angle+Math.PI),.2,Math.sin(angle+Math.PI)],1.8,radii[i]*.48,1);
  }
  for(let i=0;i<7;i++) {
    const a=i*Math.PI*2/7;
    tube(bark,[[0,.22,0],[Math.cos(a)*.48,.06,Math.sin(a)*.48],[Math.cos(a)*.95,.015,Math.sin(a)*.95]],[.19,.12,.006],5);
  }
  return {parts:[{name:'TwistedTree',mesh:bark,material:0}],materials:[material('Charcoal bark',[.075,.085,.095,1])]};
}
function material(name,color) { return {name,pbrMetallicRoughness:{baseColorFactor:color,metallicFactor:0,roughnessFactor:.78},doubleSided:true}; }
function butterflyModel() {
  const body=mesh();
  tube(body,[[0,-.58,0],[0,-.25,0],[0,.25,0],[0,.48,0]],[.018,.07,.085,.025],7);
  for(const s of [-1,1]) tube(body,[[s*.03,.4,0],[s*.11,.6,.01],[s*.2,.7,.01]],[.013,.009,.002],4);
  const outline=[[.02,.23,0],[.52,.9,.06],[1.12,.81,0],[1.28,.36,.025],[.79,.08,.04],[1.03,-.38,-.02],[.7,-.72,.015],[.22,-.48,.02],[.01,-.08,0]];
  const parts=[{name:'BodyAndAntennae',mesh:body,material:0}];
  for(const s of [-1,1]) {
    const panels=[mesh(),mesh(),mesh()];
    const center=[s*.48,.12,.13];
    const vertices=outline.map(p=>[s*p[0],p[1],p[2]]);
    for(let i=0;i<vertices.length;i++) {
      const a=vertices[i],b=vertices[(i+1)%vertices.length];
      const m=panels[i%3];
      triangle(m,center,a,b);
      const back=p=>[p[0],p[1],p[2]-.035];
      triangle(m,back(center),back(b),back(a));
      triangle(m,a,back(a),back(b));triangle(m,a,back(b),b);
    }
    parts.push({name:s<0?'LeftWingPivot':'RightWingPivot',children:panels.map((m,i)=>({name:`WingFacet${i}`,mesh:m,material:i+1}))});
  }
  return {parts,materials:[material('Graphite body',[.055,.06,.085,1]),material('Petrol cyan',[.1,.66,.69,1]),material('Raspberry',[.72,.12,.36,1]),material('Pearl violet',[.45,.4,.69,1])]};
}
function saveGLB(name,model) {
  const gltf={asset:{version:'2.0',generator:'Interaction Lab procedural low-poly models'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:model.materials,buffers:[{byteLength:0}],bufferViews:[],accessors:[]};
  const buffers=[];let offset=0;
  function attribute(values) {
    const data=Buffer.from(new Float32Array(values).buffer);
    const view=gltf.bufferViews.length;
    gltf.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length,target:34962});
    buffers.push(data);offset+=data.length;
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    values.forEach((v,i)=>{min[i%3]=Math.min(min[i%3],v);max[i%3]=Math.max(max[i%3],v);});
    const index=gltf.accessors.length;
    gltf.accessors.push({bufferView:view,componentType:5126,count:values.length/3,type:'VEC3',min,max});
    return index;
  }
  function node(part) {
    const index=gltf.nodes.length;const entry={name:part.name};gltf.nodes.push(entry);
    if(part.mesh) {
      entry.mesh=gltf.meshes.length;
      gltf.meshes.push({name:part.name,primitives:[{attributes:{POSITION:attribute(part.mesh.positions),NORMAL:attribute(part.mesh.normals)},material:part.material,mode:4}]});
    }
    if(part.children) entry.children=part.children.map(node);
    return index;
  }
  gltf.scenes[0].nodes=model.parts.map(node);gltf.buffers[0].byteLength=offset;
  const json=Buffer.from(JSON.stringify(gltf));const padded=Buffer.alloc(Math.ceil(json.length/4)*4,32);json.copy(padded);
  const binary=Buffer.concat(buffers);const result=Buffer.alloc(12+8+padded.length+8+binary.length);
  result.writeUInt32LE(0x46546c67,0);result.writeUInt32LE(2,4);result.writeUInt32LE(result.length,8);
  result.writeUInt32LE(padded.length,12);result.writeUInt32LE(0x4e4f534a,16);padded.copy(result,20);
  const binHeader=20+padded.length;result.writeUInt32LE(binary.length,binHeader);result.writeUInt32LE(0x004e4942,binHeader+4);binary.copy(result,binHeader+8);
  writeFileSync(`${output}${name}.glb`,result);
  console.log(`${name}: ${gltf.meshes.length} meshes, ${gltf.accessors.filter((_,i)=>i%2===0).reduce((n,a)=>n+a.count/3,0)} triangles, ${result.length} bytes`);
}
saveGLB('twisted-tree',treeModel());
saveGLB('low-poly-butterfly',butterflyModel());
