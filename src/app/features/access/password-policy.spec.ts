import { passwordProblem } from './password-policy';

describe('passwordProblem', () => {
  it('asks for a password first', () => {
    expect(passwordProblem('', 'admin@shop.test')).toBe('رمز عبور را وارد کنید.');
    expect(passwordProblem('   ', 'admin@shop.test')).toBe('رمز عبور را وارد کنید.');
  });

  it('rejects a short password', () => {
    expect(passwordProblem('Abcdef1!', 'admin@shop.test')).toBe(
      'رمز عبور باید حداقل ۱۲ کاراکتر باشد.',
    );
  });

  it('requires upper, lower, digit and symbol', () => {
    expect(passwordProblem('abcdefghij1!', 'admin@shop.test')).toBe(
      'رمز عبور باید حرف بزرگ، حرف کوچک، رقم و علامت داشته باشد.',
    );
    expect(passwordProblem('ABCDEFGHIJ1!', 'admin@shop.test')).toBe(
      'رمز عبور باید حرف بزرگ، حرف کوچک، رقم و علامت داشته باشد.',
    );
    expect(passwordProblem('Abcdefghijk!', 'admin@shop.test')).toBe(
      'رمز عبور باید حرف بزرگ، حرف کوچک، رقم و علامت داشته باشد.',
    );
    expect(passwordProblem('Abcdefghijk1', 'admin@shop.test')).toBe(
      'رمز عبور باید حرف بزرگ، حرف کوچک، رقم و علامت داشته باشد.',
    );
  });

  it('rejects a password equal to the email or its local part', () => {
    expect(passwordProblem('Digibit.admin1@shop.test', 'digibit.admin1@shop.test')).toBe(
      'رمز عبور نباید با ایمیل یکسان باشد.',
    );
    expect(passwordProblem('Digibit.admin1', 'digibit.admin1@shop.test')).toBe(
      'رمز عبور نباید با ایمیل یکسان باشد.',
    );
  });

  it('accepts a strong password', () => {
    expect(passwordProblem('Digibit@2026', 'admin@shop.test')).toBeNull();
  });
});
