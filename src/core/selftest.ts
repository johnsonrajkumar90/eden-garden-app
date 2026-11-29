/*
 * Upload self-test (used by the automatic emulator test, not by people): opened with triparro-app://selftest-upload.
 * Uploads a tiny photo the way the app does and logs what came back ("SELFTEST ..."). The address needs a signed-in
 * member, so nothing is saved: a "sign in" answer from the website means the upload itself got through.
 */
import * as FileSystem from 'expo-file-system/legacy';
import { Api } from './api';

const log = (...a: any[]) => console.log('SELFTEST', ...a);
const JPEG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAwAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDMooor50/RwooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKAP/9k=';

export async function runUploadSelfTest() {
  try {
    const uri = FileSystem.cacheDirectory + 'selftest.jpg';
    await FileSystem.writeAsStringAsync(uri, JPEG, { encoding: FileSystem.EncodingType.Base64 });
    const info: any = await FileSystem.getInfoAsync(uri);
    log('file', uri, 'exists', info.exists, 'size', info.size);
    try { const r = await Api.postMultipart('trip-groups/1/items', [['kind', 'note'], ['title', 'x']], [{ field: 'photo', uri, name: 'selftest.jpg', type: 'image/jpeg' }]); log('A api ok', JSON.stringify(r).slice(0, 200)); }
    catch (e: any) { log('A api answer', e?.status, e?.code, e?.message); }
    log('done');
  } catch (e: any) { log('failed', String(e?.message || e)); }
}
