import * as THREE from "three";
export const presets = {
  glass: {
    transmission: 100,
    roughness: 5,
    ior: 152,
    thickness: 110,
    tint: 8,
    reflection: 100,
  },
  acrylic: {
    transmission: 94,
    roughness: 16,
    ior: 149,
    thickness: 170,
    tint: 26,
    reflection: 85,
  },
  plastic: {
    transmission: 82,
    roughness: 32,
    ior: 146,
    thickness: 65,
    tint: 13,
    reflection: 65,
  },
};
export type Preset = keyof typeof presets;

export type MaterialValues = typeof presets.glass;
export function applyModelMaterial(
  material: THREE.MeshPhysicalMaterial,
  values: MaterialValues,
) {
  const nextTransmission = values.transmission / 100;
  if (material.transmission > 0 !== nextTransmission > 0)
    material.needsUpdate = true;
  material.transmission = nextTransmission;
  material.roughness = values.roughness / 100;
  material.ior = values.ior / 100;
  material.thickness = values.thickness / 100;
  material.color.copy(
    new THREE.Color(0xf0f5ed).lerp(
      new THREE.Color(0x368ac0),
      values.tint / 100,
    ),
  );
  material.attenuationColor.copy(material.color);
  material.envMapIntensity = values.reflection / 100;
}
