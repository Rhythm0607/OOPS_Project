import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function Input({ label, ...rest }) {
    return (_jsxs("label", { className: "field", children: [label && _jsx("span", { className: "label", children: label }), _jsx("input", { ...rest, className: `input ${rest.className ?? ''}` })] }));
}
