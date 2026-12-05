// tests/validar.test.js
const { validarTitulo } = require('../src/validar');
test('rechaza vacío', () => expect(validarTitulo('  ').ok).toBe(false));
test('rechaza más de 100 caracteres', () => expect(validarTitulo('a'.repeat(101)).ok).toBe(false));
test('recorta espacios', () => expect(validarTitulo('  hola ').valor).toBe('hola'));