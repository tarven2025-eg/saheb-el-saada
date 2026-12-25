/** A branch with a logo of its own goes by its own name and logo; every other branch by the restaurant's. */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { login, errCode, type Client } from './client';
import { gdb, auth } from '../../functions/src/common';

const REST = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const OWN = 'data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==';

describe('a logo for each branch (emulators)', () => {
  let boss: Client, guest: Client, rid = '';
  let bobine: { branchId: string; joinCode: string }, maadi: { branchId: string; joinCode: string };
  const branch = async (id: string) => (await gdb.doc(`restaurants/${rid}/branches/${id}`).get()).data()!;
  const joinPage = (code: string) => guest.call('lookupJoinCode', { code });

  beforeAll(async () => {
    boss = await login('logo.owner@example.com', 'صاحب المطعم');
    ({ rid } = await boss.call('createRestaurant', {
      name: 'مطعم اللوجو', managerName: 'صاحب المطعم', phone: '01001234567', city: 'القاهرة', address: 'شارع الهرم، الجيزة',
      ownerRole: 'owner', venueType: 'restaurant', staffCount: '10_30', branches: '1', whatsapp: true, agreedToPolicies: true,
    }));
    await boss.auth.currentUser!.getIdToken(true);
    await boss.call('setRestaurantLogo', { logo: REST });
    bobine = await boss.call('addBranch', { nameAr: 'بوبيني', logo: OWN, logoTone: 'dark' });
    maadi = await boss.call('addBranch', { nameAr: 'فرع المعادي', sameAsMain: true });
    guest = await login('logo.guest@example.com', 'موظف جديد');
  }, 60000);

  it('is given when the branch is created, or not at all; a bad picture stops the branch before it exists', async () => {
    expect(await branch(bobine.branchId)).toMatchObject({ logo: OWN, logoTone: 'dark' });
    expect(await branch(maadi.branchId)).not.toHaveProperty('logo');
    const count = async () => (await gdb.collection(`restaurants/${rid}/branches`).get()).size, before = await count();
    expect(await errCode(boss.call('addBranch', { nameAr: 'فرع بصورة غلط', logo: 'data:image/svg+xml;base64,PHN2Zz4=' }))).toContain('invalid-argument');
    expect(await errCode(boss.call('addBranch', { nameAr: 'فرع بصورة كبيرة', logo: `data:image/png;base64,${'A'.repeat(200_000)}` }))).toContain('invalid-argument');
    expect(await count()).toBe(before);
  });

  it('the join page shows the branch\'s own name and logo, else the restaurant\'s with the branch\'s name', async () => {
    expect(await joinPage(bobine.joinCode)).toMatchObject({ restaurantName: 'بوبيني', logo: OWN, logoTone: 'dark', branchName: null });
    expect(await joinPage(maadi.joinCode)).toMatchObject({ restaurantName: 'مطعم اللوجو', logo: REST, logoTone: null, branchName: 'فرع المعادي' });
  });

  it('so do the promotion certificates and the job test; a certificate keeps the name it was issued in', async () => {
    const cert = async (branchId: string, fullName: string) => {
      const e = await boss.call<{ id: string }>('createEmployee', { fullName, positionId: 'captain', branchId });
      return boss.call<{ id: string }>('issueCurrentPromotionCert', { employeeId: e.id });
    };
    const own = await cert(bobine.branchId, 'كابتن بوبيني'), rest = await cert(maadi.branchId, 'كابتن المعادي');
    const read = (id: string) => boss.call('getPromotionCert', { id });
    expect(await read(own.id)).toMatchObject({ restaurantName: 'بوبيني', logo: OWN, logoTone: 'dark' });
    expect(await read(rest.id)).toMatchObject({ restaurantName: 'مطعم اللوجو', logo: null });
    // the branch on screen when the candidate was added is the one he applies to
    const applying = async (_cb?: string) => {
      const c = await boss.call<{ id: string; token: string }>('createCandidate', { fullName: 'متقدم جديد', positionId: 'captain', _cb });
      return [(await guest.call('candidateTest', { token: c.token, action: 'state' })).restaurantName, (await boss.call('getCandidate', { id: c.id })).restaurantName];
    };
    expect(await applying(bobine.branchId)).toEqual(['بوبيني', 'بوبيني']);
    expect(await applying(maadi.branchId)).toEqual(['مطعم اللوجو', 'مطعم اللوجو']);
    expect(await applying()).toEqual(['مطعم اللوجو', 'مطعم اللوجو']);

    await boss.call('setRestaurantLogo', { logo: null, branchId: bobine.branchId });
    expect(await branch(bobine.branchId)).not.toHaveProperty('logo');
    expect(await joinPage(bobine.joinCode)).toMatchObject({ restaurantName: 'مطعم اللوجو', logo: REST, branchName: 'بوبيني' });
    expect(await read(own.id)).toMatchObject({ restaurantName: 'بوبيني', logo: null });
    await boss.call('setRestaurantLogo', { logo: OWN, branchId: bobine.branchId });
    expect(await read(own.id)).toMatchObject({ restaurantName: 'بوبيني', logo: OWN, logoTone: null });
  }, 60000);

  it('a branch manager changes his own branch\'s logo only; staff change none', async () => {
    const m = await boss.call<{ id: string }>('createEmployee', { fullName: 'مدير بوبيني', email: 'logo.mgr@example.com', positionId: 'branch_manager', accessRole: 'manager', invite: true });
    const w = await boss.call<{ id: string }>('createEmployee', { fullName: 'ويتر بوبيني', email: 'logo.waiter@example.com', positionId: 'waiter', branchId: bobine.branchId, invite: true });
    expect(w.id).toBeTruthy();
    const mgr = await login('logo.mgr@example.com', 'مدير بوبيني'), waiter = await login('logo.waiter@example.com', 'ويتر بوبيني');
    await boss.call('setBranchScope', { employeeId: m.id, branchId: bobine.branchId });
    await mgr.auth.currentUser!.getIdToken(true);
    expect(await errCode(mgr.call('setRestaurantLogo', { logo: REST, branchId: maadi.branchId }))).toContain('permission-denied');
    expect(await errCode(mgr.call('setRestaurantLogo', { logo: OWN }))).toContain('permission-denied'); // the restaurant's
    expect(await errCode(waiter.call('setRestaurantLogo', { logo: OWN, branchId: bobine.branchId }))).toContain('permission-denied');
    expect(await errCode(boss.call('setRestaurantLogo', { logo: OWN, branchId: 'nope' }))).toContain('not-found');
    expect(await errCode(mgr.call('setRestaurantLogo', { logo: REST, logoTone: 'light', branchId: bobine.branchId }))).toBe('ok');
    expect(await branch(bobine.branchId)).toMatchObject({ logo: REST, logoTone: 'light' });
    expect(await branch(maadi.branchId)).not.toHaveProperty('logo');
    expect((await gdb.doc(`restaurants/${rid}`).get()).get('logo')).toBe(REST);
  }, 60000);

  describe('the first restaurant (its own logo is built in)', () => {
    const saada = gdb.doc('restaurants/saada');
    afterAll(() => gdb.recursiveDelete(saada));
    it('a branch of it can have a logo; the restaurant itself keeps the built-in one', async () => {
      const gm = await login('logo.saada@example.com', 'مدير عام'), uid = gm.auth.currentUser!.uid;
      await saada.set({ name: 'صاحب السعادة', plan: { tier: 'lifetime', status: 'active' } });
      await saada.collection('branches').doc('own').set({ nameAr: 'بوبيني', code: 'BOBINX', active: true, content: 'own' });
      await saada.collection('employees').doc('gm').set({ fullName: 'مدير عام', accessRole: 'gm', status: 'active', uid });
      await auth.setCustomUserClaims(uid, { rid: 'saada', role: 'gm', eid: 'gm' });
      await gm.auth.currentUser!.getIdToken(true);
      expect(await errCode(gm.call('setRestaurantLogo', { logo: OWN }))).toContain('failed-precondition');
      expect(await errCode(gm.call('setRestaurantLogo', { logo: OWN, branchId: 'saada-main' }))).toContain('failed-precondition');
      expect(await errCode(gm.call('setRestaurantLogo', { logo: OWN, branchId: 'own' }))).toBe('ok');
      expect((await saada.collection('branches').doc('own').get()).get('logo')).toBe(OWN);
      expect((await saada.get()).get('logo')).toBeUndefined();
    }, 60000);
  });
});
