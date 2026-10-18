import * as THREE from "three";

interface Palette {
  name: string;
  vivid?: boolean;
  fog: string;
  leaves: string[];
  bark: string;
  ground: string;
  water: string;
  flowers: string[];
  light: string;
  rim: string;
}

export const palettes: Record<string, Palette> = {
  living: {
    name: "繁花共生 · 融合配色",
    vivid: true,
    fog: "#87c6b0",
    leaves: ["#1a7d44", "#3aab58", "#8fbf3f", "#247b63", "#b0cb57", "#4c9851"],
    bark: "#285342",
    ground: "#3c7452",
    water: "#259e9b",
    flowers: ["#f04452", "#ffbe83", "#a06ae6", "#ff7c24"],
    light: "#fff4df",
    rim: "#ffae82",
  },
  party: {
    name: "Nicolas Party · 珊瑚红森林",
    vivid: true,
    fog: "#efb669",
    leaves: ["#e44838", "#f37d59", "#b3274f", "#ff9b61", "#a74874", "#ee5545"],
    bark: "#253d42",
    ground: "#446650",
    water: "#548fb5",
    flowers: ["#ffe895", "#faac46", "#b7e3c4", "#da8bce"],
    light: "#fff4df",
    rim: "#f5a093",
  },
  hughes: {
    name: "Shara Hughes · 跃动的光",
    vivid: true,
    fog: "#96d7b4",
    leaves: ["#93c620", "#318c58", "#d9cd1d", "#2585a5", "#367353", "#b0d94a"],
    bark: "#753e6b",
    ground: "#437c78",
    water: "#d8c347",
    flowers: ["#ff762c", "#ed5070", "#39d6b2", "#ffe148"],
    light: "#fff8de",
    rim: "#f0aecd",
  },
  milhazes: {
    name: "Beatriz Milhazes · 热带节奏",
    vivid: true,
    fog: "#df75ae",
    leaves: ["#dc5391", "#f78424", "#843faa", "#d74d57", "#eba835", "#b73c83"],
    bark: "#493369",
    ground: "#b97536",
    water: "#267fc2",
    flowers: ["#ffce24", "#ff582b", "#20cab1", "#f9bed7"],
    light: "#fff4ed",
    rim: "#f7b951",
  },
  jean: {
    name: "James Jean · 绯红幻境",
    vivid: true,
    fog: "#ed7a75",
    leaves: ["#9389c8", "#da94b2", "#618cac", "#b5a4dc", "#507d8a", "#d36b92"],
    bark: "#36475e",
    ground: "#b3444c",
    water: "#c3a7d8",
    flowers: ["#f5b332", "#df4436", "#f3c4d3", "#cdeeaf"],
    light: "#fff4ef",
    rim: "#ffc284",
  },

  hockney: {
    name: "霍克尼 · 盛夏的曲线",
    vivid: true,
    fog: "#59c9dc",
    leaves: ["#148c32", "#60b817", "#b5d827", "#067978", "#294fa9", "#7fbc26"],
    bark: "#423197",
    ground: "#53a326",
    water: "#7970d4",
    flowers: ["#ff6b24", "#f8c921", "#f23979", "#ffe744"],
    light: "#fff6e1",
    rim: "#ffc46c",
  },
  matisse: {
    name: "马蒂斯 · 热带剪纸",
    vivid: true,
    fog: "#f4c444",
    leaves: ["#174eaa", "#08794b", "#f19a15", "#2757cf", "#42a632", "#126c8e"],
    bark: "#252251",
    ground: "#de7040",
    water: "#177ac3",
    flowers: ["#f04825", "#ffbf12", "#ed3d78", "#fcf4c9"],
    light: "#fff6e9",
    rim: "#ffbf73",
  },
  derain: {
    name: "德兰 · 橙光与蓝影",
    vivid: true,
    fog: "#f3bd58",
    leaves: ["#e96c20", "#edab22", "#97b73a", "#198d80", "#ed814e", "#27aba0"],
    bark: "#244ba6",
    ground: "#dc9751",
    water: "#eb738e",
    flowers: ["#e83d30", "#ffe73b", "#265ac5", "#21c4b5"],
    light: "#fff1d6",
    rim: "#ffac5e",
  },
  rousseau: {
    name: "卢梭 · 热带花园",
    vivid: true,
    fog: "#87bfac",
    leaves: ["#176331", "#379536", "#8bba37", "#147b56", "#b6cf52", "#357c32"],
    bark: "#3e3b27",
    ground: "#578139",
    water: "#238e93",
    flowers: ["#ff7332", "#f195aa", "#ffe38d", "#f34e46"],
    light: "#fff3d0",
    rim: "#f5b666",
  },
  kirchner: {
    name: "基希纳 · 电光花林",
    vivid: true,
    fog: "#ec79aa",
    leaves: ["#13876b", "#a7c632", "#287b3f", "#3d56ba", "#df4289", "#57b87c"],
    bark: "#392254",
    ground: "#ac3985",
    water: "#f36caa",
    flowers: ["#ffac24", "#e93157", "#beeb27", "#37d8d4"],
    light: "#fff3e9",
    rim: "#ffa466",
  },
  okeeffe: {
    name: "欧姬芙 · 蓝绿深呼吸",
    vivid: true,
    fog: "#51c3d9",
    leaves: ["#123a91", "#167e70", "#39b778", "#2168c6", "#78c937", "#079da0"],
    bark: "#20254d",
    ground: "#1d6b70",
    water: "#18bcca",
    flowers: ["#f5f6e3", "#a3dc42", "#42c9f2", "#4c55db"],
    light: "#f2fcf6",
    rim: "#96ecbb",
  },

  mist: {
    name: "雾蓝 · 杏粉",
    fog: "#99acba",
    leaves: ["#48687a", "#638695", "#94a6ac", "#547c8b", "#a5b5b8", "#6d8b98"],
    bark: "#404d60",
    ground: "#596d78",
    water: "#7cabb7",
    flowers: ["#e8a69b", "#f1c5a9", "#d3b6bc", "#f0d5bd"],
    light: "#f9e8da",
    rim: "#f1b1a4",
  },
  coral: {
    name: "墨绿 · 珊瑚",
    fog: "#3c6864",
    leaves: ["#174d46", "#256758", "#518875", "#205f5a", "#76a08a", "#3b7d73"],
    bark: "#243c3b",
    ground: "#234d43",
    water: "#477f7b",
    flowers: ["#e68178", "#f5af91", "#d99d88", "#ecc9a8"],
    light: "#f9e7d1",
    rim: "#ff9783",
  },
  dusk: {
    name: "紫灰 · 琥珀",
    fog: "#8c829c",
    leaves: ["#504660", "#74647b", "#a090a6", "#625770", "#b4a3b3", "#85758f"],
    bark: "#393448",
    ground: "#645765",
    water: "#8b839e",
    flowers: ["#dc9658", "#e7b777", "#c99177", "#f0d5a0"],
    light: "#f7dec3",
    rim: "#e0a07b",
  },
  celadon: {
    name: "青瓷 · 奶油",
    fog: "#b1c5b9",
    leaves: ["#597d73", "#83a393", "#afbd9e", "#6d958b", "#cad0af", "#92b2a3"],
    bark: "#58635e",
    ground: "#839688",
    water: "#a3c5be",
    flowers: ["#e2cbb5", "#eee0b8", "#c7b8b1", "#f2e9d2"],
    light: "#fff4df",
    rim: "#efd6b8",
  },
};

const leaves = [
  "#1e7861",
  "#418c52",
  "#72a84a",
  "#176956",
  "#93b556",
  "#256a68",
  "#43845d",
  "#4a8758",
  "#567d47",
  "#718d48",
  "#719051",
  "#87a456",
];
const flowers = [
  "#e36b83",
  "#efa176",
  "#aba1dc",
  "#f3c87d",
  "#f5ab57",
  "#65d8d4",
  "#dca3f1",
  "#ee7f8a",
  "#e7a45d",
  "#7ac2be",
  "#de6d4e",
  "#3d91a1",
];
const bark = [
  "#42584b",
  "#5d5c49",
  "#344c48",
  "#28382f",
  "#283b35",
  "#2a3330",
  "#26364c",
  "#2c5260",
  "#365963",
];

/** Recolor material roles, preserving geometry, motion and camera for fair comparison. */
export function applyPalette(scene: THREE.Scene, key: string): string | null {
  const palette = palettes[key];
  if (!palette) return null;
  const colorMap = new Map<string, string>();
  leaves.forEach((color, i) =>
    colorMap.set(color, palette.leaves[i % palette.leaves.length]),
  );
  flowers.forEach((color, i) => colorMap.set(color, palette.flowers[i % 4]));
  bark.forEach((color) => colorMap.set(color, palette.bark));
  colorMap.set("#244b3c", palette.ground);
  colorMap.set("#287d78", palette.water);
  colorMap.set("#1b645c", palette.water);
  colorMap.set("#446257", palette.bark);
  colorMap.set("#679376", palette.leaves[2]);
  const seen = new Set<THREE.Material>();
  scene.traverse((object) => {
    if (!(
      object instanceof THREE.Mesh ||
      object instanceof THREE.Points ||
      object instanceof THREE.Line
    ))
      return;
    const materials = Array.isArray(object.material)
      ? object.material
      : [object.material];
    materials.forEach((material) => {
      if (seen.has(material)) return;
      seen.add(material);
      if ("color" in material && material.color instanceof THREE.Color) {
        const replacement = colorMap.get(`#${material.color.getHexString()}`);
        if (replacement) material.color.set(replacement);
      }
      if (material instanceof THREE.MeshStandardMaterial) {
        if (palette.vivid) {
          material.emissive.copy(material.color);
          material.emissiveIntensity = 0.1;
        }
        const replacement = colorMap.get(
          `#${material.emissive.getHexString()}`,
        );
        if (replacement) material.emissive.set(replacement);
      }
    });
  });
  scene.background = new THREE.Color(palette.fog);
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.set(palette.fog);
    if (palette.vivid) scene.fog.density = 0.015;
  }
  return palette.name;
}
