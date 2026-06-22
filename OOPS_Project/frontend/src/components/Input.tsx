import { InputHTMLAttributes, ReactNode } from 'react';

export function Input({ label, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label?: ReactNode }) {
	return (
		<label className="field">
			{label && <span className="label">{label}</span>}
			<input {...rest} className={`input ${rest.className ?? ''}`} />
		</label>
	);
}
