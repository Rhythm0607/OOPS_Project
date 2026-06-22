import { HTMLAttributes } from 'react';

export function Card({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
	return <div {...rest} className={`panel card ${className}`} />;
}
