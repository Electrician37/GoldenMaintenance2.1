import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { Album, Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { fmtDateTime, newId } from '../logic';
import type { Data, Task } from '../types';

const ALBUM = 'GoldenMaintenance';
const photosDir = () => {
  const dir = new Directory(Paths.document, 'photos');
  dir.create({ idempotent: true, intermediates: true });
  return dir;
};
export const photoFile = (name: string) => new File(photosDir(), name);

export async function keepImage(uri: string, prefix: string) {
  const name = `${prefix.replace(/[^\w-]/g, '')}_${newId()}.jpg`;
  await new File(uri).copy(photoFile(name));
  return name;
}

/** Android 10+ needs no permission to add its own pictures. */
export async function saveToGallery(uri: string) {
  try {
    if (Platform.OS === 'android' && Number(Platform.Version) <= 28) {
      if (!(await requestPermissionsAsync(true)).granted) return false;
    }
    try {
      await Album.create(ALBUM, [uri]);
    } catch {
      await Asset.create(uri);
    }
    return true;
  } catch {
    return false;
  }
}

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export type ReportRow = { title: string; fields: [string, string][] };
export async function sharePdf(heading: string, rtl: boolean, rows: ReportRow[], tasks: Task[]) {
  const images: string[] = [];
  if (tasks.length === 1) {
    for (const p of tasks[0].photos) {
      const file = photoFile(p.file);
      if (file.exists) images.push(`<img src="data:image/jpeg;base64,${await file.base64()}"/>`);
    }
  }
  const body = rows.map((r) =>
    `<section><h3>${escape(r.title)}</h3><table>${r.fields.filter((f) => f[1])
      .map(([k, v]) => `<tr><th>${escape(k)}</th><td dir="auto">${escape(v)}</td></tr>`).join('')}</table></section>`).join('');
  const html = `<!doctype html><html dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><style>
    body{font-family:sans-serif;padding:24px}h1{margin:0}section{margin-top:18px;page-break-inside:avoid}
    table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:5px;text-align:start;vertical-align:top}
    th{width:28%;background:#eef}img{max-width:100%;max-height:420px;margin-top:12px;display:block}
    </style></head><body><h1>GOLDEN LOGISTICS</h1><h2>${escape(heading)}</h2>
    <p dir="ltr">BARAKA SAID · ${fmtDateTime(Date.now())}</p>${body}${images.join('')}</body></html>`;
  const { uri } = await Print.printToFileAsync({ html });
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}

export async function exportBackup(data: Data) {
  const photos: Record<string, string> = {};
  const names = data.tasks.flatMap((t) => t.photos.map((p) => p.file)).concat(data.profile.photo);
  for (const name of names) {
    if (name && photoFile(name).exists) photos[name] = await photoFile(name).base64();
  }
  const file = new File(Paths.cache, `golden-backup-${Date.now()}.json`);
  file.create({ overwrite: true });
  file.write(JSON.stringify({ version: 2, data, photos }));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json' });
}

/** Reads and checks the whole file before anything is replaced. Returns null if cancelled. */
export async function readBackup(): Promise<Data | null> {
  const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, type: '*/*' });
  if (picked.canceled) return null;
  const parsed = JSON.parse(await new File(picked.assets[0].uri).text());
  const d = parsed?.data;
  const lists = [d?.tasks, d?.plans, d?.branches, d?.taskTypes, d?.components];
  if (parsed.version !== 2 || !d.settings || !d.profile || !lists.every(Array.isArray) || !d.tasks.every((t: Task) => Array.isArray(t.photos))) {
    throw new Error('Invalid backup');
  }
  for (const [name, base64] of Object.entries(parsed.photos ?? {})) {
    if (!/^[\w-]+\.jpg$/.test(name)) continue;
    const file = photoFile(name);
    file.create({ overwrite: true });
    file.write(base64 as string, { encoding: 'base64' });
  }
  return d as Data;
}
