import { Vector3, Color } from 'three';

export const sharedLight = {
  uSunDir: { value: new Vector3(-0.4, 0.55, -0.7).normalize() },
  uSunCol: { value: new Color(0xfff1d6) },
  uSkyCol: { value: new Color(0xbfe9f0) },
  uGroundCol: { value: new Color(0xf6d5c0) },
  uNight: { value: 0 },
};
