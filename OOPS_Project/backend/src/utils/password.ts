import { randomBytes, scrypt as _scrypt, timingSafeEqual } from 'crypto';
import { promisify } from 'util';

const scrypt = promisify(_scrypt);

export async function hashPassword(plain: string): Promise<{ hash: string; salt: string }>{
	const salt = randomBytes(16).toString('hex');
	const derived = (await scrypt(plain, salt, 32)) as Buffer;
	return { hash: derived.toString('hex'), salt };
}

export async function verifyPassword(plain: string, hash: string, salt: string): Promise<boolean>{
	const derived = (await scrypt(plain, salt, 32)) as Buffer;
	const given = Buffer.from(hash, 'hex');
	return given.length === derived.length && timingSafeEqual(given, derived);
}
