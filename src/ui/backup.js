import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
const pad = n => String(n).padStart(2, '0');
export async function saveBackup(st) {
  const d = new Date(), name = `trah-cadangan-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`, text = JSON.stringify({ app: 'trah', v: 1, at: d.toISOString(), data: st });
  if (Platform.OS === 'web') {
    const u = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return true;
  }
  const { File, Paths } = require('expo-file-system'), Sharing = require('expo-sharing');
  const f = new File(Paths.cache, name); if (f.exists) f.delete(); f.create(); await f.write(text);
  await Sharing.shareAsync(f.uri, { mimeType: 'application/json', dialogTitle: 'Simpan cadangan Trah' }); return true;
}
export async function readBackup() {
  const r = await DocumentPicker.getDocumentAsync({ type: Platform.OS === 'web' ? ['application/json', '.json', 'text/plain'] : '*/*', copyToCacheDirectory: true });
  if (r.canceled || !r.assets || !r.assets[0]) return null;
  if (r.assets[0].file) return r.assets[0].file.text();
  const { File } = require('expo-file-system'); return new File(r.assets[0].uri).text();
}
