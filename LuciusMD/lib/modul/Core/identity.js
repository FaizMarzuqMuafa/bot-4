export const digitsOf = (j) => String(j || '').split(':')[0].split('@')[0].replace(/\D/g, '');
export const userPart = (j) => String(j || '').split(':')[0].split('@')[0];
