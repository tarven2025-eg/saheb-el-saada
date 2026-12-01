export type FirebaseApp = { demo: true };
export const initializeApp = (): FirebaseApp => ({ demo: true });
export type FirebaseStorage = { demo: true };
export const getStorage = (): FirebaseStorage => ({ demo: true });
export const connectStorageEmulator = () => undefined;
export const ref = () => ({});
export const uploadBytes = async () => { throw new Error('رفع الصور غير متاح في النسخة التجريبية.'); };
export const getDownloadURL = async () => '';
export class ReCaptchaEnterpriseProvider { constructor(_k: string) { /* preview */ } }
export const initializeAppCheck = () => undefined;
