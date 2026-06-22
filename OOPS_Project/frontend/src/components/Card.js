import { jsx as _jsx } from "react/jsx-runtime";
export function Card({ className = '', ...rest }) {
    return _jsx("div", { ...rest, className: `panel card ${className}` });
}
