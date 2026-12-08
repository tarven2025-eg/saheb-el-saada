import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { cx } from '@/components/ui';
/** The Servio wordmark (teal on light, white on dark). */
export function ServioLogo({ className }) {
    return (_jsxs("span", { className: cx('inline-flex', className), dir: "ltr", children: [_jsx("img", { src: "/servio-logo.png", alt: "Servio", className: "h-full w-auto dark:hidden" }), _jsx("img", { src: "/servio-logo-white.png", alt: "Servio", className: "hidden h-full w-auto dark:block" })] }));
}
