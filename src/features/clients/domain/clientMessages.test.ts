import { birthdayMessage, genericMessage, paymentReminderMessage } from './clientMessages';

describe('clientMessages', () => {
  it('saluda por el primer nombre', () => {
    expect(genericMessage('Marta Giménez')).toBe('Hola Marta, ¿cómo estás?');
  });

  it('si no hay nombre, saluda sin nombre', () => {
    expect(genericMessage('   ')).toBe('Hola, ¿cómo estás?');
    expect(birthdayMessage('')).toContain('¡Feliz cumple! ');
    expect(paymentReminderMessage({ name: '', saldoCentavos: 100000 })).toContain(
      'Hola, ¿cómo estás? Te escribo',
    );
  });

  it('saluda el cumpleaños', () => {
    expect(birthdayMessage('Lucía Paz')).toContain('¡Feliz cumple, Lucía!');
  });

  it('recuerda el saldo sin vencimiento', () => {
    const msg = paymentReminderMessage({ name: 'Marta Giménez', saldoCentavos: 600000 });
    expect(msg).toContain('Hola Marta');
    expect(msg).toContain('$ 6.000');
    expect(msg).not.toContain('vencimiento');
  });

  it('incluye el vencimiento futuro y avisa si ya venció', () => {
    const base = { name: 'Ana', saldoCentavos: 100000, venceEl: '2026-11-20' };
    expect(paymentReminderMessage({ ...base, today: '2026-11-10' })).toContain(
      'con vencimiento el 20/11/2026',
    );
    expect(paymentReminderMessage({ ...base, today: '2026-11-25' })).toContain(
      'que venció el 20/11/2026',
    );
  });
});
