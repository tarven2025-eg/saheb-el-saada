/**
 * Small celebrations: confetti where he tapped, a floating "+XP", a big burst when a session ends.
 * Pure DOM (no library), cleaned up after itself, and off when the user prefers reduced motion.
 */
let lastX = typeof window !== 'undefined' ? window.innerWidth / 2 : 0;
let lastY = typeof window !== 'undefined' ? window.innerHeight / 2 : 0;
if (typeof window !== 'undefined') {
    window.addEventListener('pointerdown', (e) => { lastX = e.clientX; lastY = e.clientY; }, { passive: true, capture: true });
}
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const COLORS = ['#10a196', '#e0b04a', '#e8664a', '#23855a', '#0d7a73', '#f7e8c6'];
export function confetti(count = 18, x = lastX, y = lastY, spread = 1) {
    if (reduced() || typeof document === 'undefined')
        return;
    for (let i = 0; i < count; i++) {
        const el = document.createElement('span');
        el.className = 'confetti-bit';
        el.style.background = COLORS[i % COLORS.length];
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        document.body.appendChild(el);
        const angle = Math.random() * Math.PI * 2;
        const dist = (60 + Math.random() * 90) * spread;
        const dx = Math.cos(angle) * dist;
        const dy = Math.sin(angle) * dist - 60 * spread;
        const rot = (Math.random() - 0.5) * 720;
        el.animate([
            { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${rot / 2}deg)`, opacity: 1, offset: 0.6 },
            { transform: `translate(calc(-50% + ${dx * 1.1}px), calc(-50% + ${dy + 120}px)) rotate(${rot}deg)`, opacity: 0 },
        ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }).onfinish = () => el.remove();
    }
}
export function floatText(text, x = lastX, y = lastY) {
    if (reduced() || typeof document === 'undefined')
        return;
    const el = document.createElement('span');
    el.className = 'xp-float';
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y - 20}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1000);
}
/** Right answer: a small burst where he tapped. */
export function celebrateSmall() { confetti(14); floatText('+١ 👏'); }
/** Finished something: a big burst from the middle of the screen. */
export function celebrateBig() {
    if (typeof window === 'undefined')
        return;
    confetti(40, window.innerWidth / 2, window.innerHeight / 3, 1.8);
    setTimeout(() => confetti(30, window.innerWidth * 0.25, window.innerHeight / 2, 1.4), 180);
    setTimeout(() => confetti(30, window.innerWidth * 0.75, window.innerHeight / 2, 1.4), 320);
}
