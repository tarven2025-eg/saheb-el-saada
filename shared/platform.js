/** Servio platform owners: see and manage every restaurant on the platform. */
export const PLATFORM_ADMINS = ['tarven2025@gmail.com'];
export const isPlatformAdmin = (email) => !!email && PLATFORM_ADMINS.includes(email.trim().toLowerCase());
/** Why a restaurant is closed by the platform (null = open). */
export function platformBlock(r) {
    if (!r)
        return null;
    if (r.suspended || r.approval === 'rejected')
        return 'suspended';
    if (r.approval === 'pending')
        return 'review';
    return null;
}
