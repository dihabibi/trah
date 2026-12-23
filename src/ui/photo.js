// Pilih foto, lalu potong jadi kotak kecil supaya hemat tempat penyimpanan.
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
export async function pickPhoto() {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  if (r.canceled || !r.assets || !r.assets[0]) return null;
  const a = r.assets[0];
  let { width: w, height: h } = a;
  if (!w || !h) { const i = await ImageManipulator.manipulate(a.uri).renderAsync(); w = i.width; h = i.height; }
  const s = Math.min(w, h), k = ImageManipulator.manipulate(a.uri);
  k.crop({ originX: Math.floor((w - s) / 2), originY: Math.floor((h - s) / 2.6), width: s, height: s }).resize({ width: 320, height: 320 });
  const out = await (await k.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.72, base64: true });
  const b = out.base64 || ''; return b.startsWith('data:') ? b : 'data:image/jpeg;base64,' + b;
}
