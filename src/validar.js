function validarTitulo(t) {
  if (typeof t !== 'string' || !t.trim()) return { ok: false, error: 'El título es obligatorio' };
  const valor = t.trim();
  if (valor.length > 100) return { ok: false, error: 'El título no puede pasar de 100 caracteres' };
  return { ok: true, valor };
}
module.exports = { validarTitulo };