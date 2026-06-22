import { ButtonHTMLAttributes } from 'react';

export function Button(props: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary'|'secondary' }) {
	const { variant = 'primary', className = '', ...rest } = props;
	const cls = `button ${variant === 'secondary' ? 'secondary' : ''} ${className}`.trim();
	return <button {...rest} className={cls} />;
}
