const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export async function createStudentCode(reserved, isUsed) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    const code = Array.from(bytes, byte => alphabet[byte % alphabet.length]).join('');
    if (reserved.has(code) || (isUsed && await isUsed(code))) continue;
    reserved.add(code);
    return code;
  }
  throw new Error('Impossible de générer un code unique. Réessaie.');
}
