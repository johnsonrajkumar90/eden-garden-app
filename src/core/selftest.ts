/*
 * Upload self-test (used by the automatic emulator test, not by people): opened with triparro-app://selftest-upload.
 * Sends a photo to the website the three ways the app can, and writes what happened to the log ("SELFTEST ...").
 * The address it posts to needs a signed-in member, so nothing is saved — the test only looks at whether the
 * website's answer comes back.
 */
import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import { Api } from './api';
import { uploadOf } from './files';

const log = (...a: any[]) => console.log('SELFTEST', ...a);

export async function runUploadSelfTest() {
  try {
    const a = Asset.fromModule(require('../../assets/icon.png'));
    await a.downloadAsync();
    const src = a.localUri || a.uri;
    log('asset', src);
    const up = await uploadOf('photo', { uri: src, width: a.width || 1024, height: a.height || 1024, type: 'image/png', name: 'icon.png' }, 'selftest', 1600);
    const info: any = await FileSystem.getInfoAsync(up.uri);
    log('file', up.uri, 'exists', info.exists, 'size', info.size);
    const url = Api.url('api/trip-groups/1/items');
    // 1) the app's own upload
    try { const r = await Api.postMultipart('trip-groups/1/items', [['kind', 'note'], ['title', 'x']], [up]); log('A api ok', JSON.stringify(r).slice(0, 200)); }
    catch (e: any) { log('A api error', e?.status, e?.code, e?.message); }
    // 2) plain fetch: the real network error, if any
    try {
      const fd = new FormData(); fd.append('kind', 'note'); fd.append('photo', { uri: up.uri, name: up.name, type: up.type } as any);
      const r = await fetch(url, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
      log('B fetch status', r.status, (await r.text()).slice(0, 160));
    } catch (e: any) { log('B fetch error', String(e?.message || e)); }
    // 3) XMLHttpRequest
    await new Promise<void>((done) => {
      const x = new XMLHttpRequest();
      x.open('POST', url); x.setRequestHeader('Accept', 'application/json');
      x.onload = () => { log('C xhr status', x.status, String(x.responseText).slice(0, 160)); done(); };
      x.onerror = (e: any) => { log('C xhr error', JSON.stringify(e)?.slice(0, 200)); done(); };
      x.ontimeout = () => { log('C xhr timeout'); done(); };
      const fd = new FormData(); fd.append('kind', 'note'); fd.append('photo', { uri: up.uri, name: up.name, type: up.type } as any);
      x.send(fd);
    });
    // 4) the native uploader
    try {
      const r = await FileSystem.uploadAsync(url, up.uri, { httpMethod: 'POST', uploadType: FileSystem.FileSystemUploadType.MULTIPART, fieldName: 'photo', mimeType: up.type, parameters: { kind: 'note' }, headers: { Accept: 'application/json' } });
      log('D native status', r.status, String(r.body).slice(0, 160));
    } catch (e: any) { log('D native error', String(e?.message || e)); }
    log('done');
  } catch (e: any) { log('failed', String(e?.message || e)); }
}
