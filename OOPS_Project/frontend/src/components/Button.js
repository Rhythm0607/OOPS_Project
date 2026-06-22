import { jsx as _jsx } from "react/jsx-runtime";
export function Button(props) {
    const { variant = 'primary', className = '', ...rest } = props;
    const cls = `button ${variant === 'secondary' ? 'secondary' : ''} ${className}`.trim();
    return _jsx("button", { ...rest, className: cls });
}
