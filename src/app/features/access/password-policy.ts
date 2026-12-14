/**
 * The browser half of `Digibit.Api.Auth.PasswordPolicy`. It mirrors the same
 * rules so the form can explain a bad password before the request leaves, and
 * the two sentences stay identical to the server's `fields.password` messages.
 * The server still owns the answer: the common-password list lives only there.
 */
export function passwordProblem(value: string, email: string): string | null {
  if (value.trim() === '') {
    return 'رمز عبور را وارد کنید.';
  }

  if (value.length < 12) {
    return 'رمز عبور باید حداقل ۱۲ کاراکتر باشد.';
  }

  if (
    !/[A-Z]/.test(value) ||
    !/[a-z]/.test(value) ||
    !/[0-9]/.test(value) ||
    !/[^A-Za-z0-9]/.test(value)
  ) {
    return 'رمز عبور باید حرف بزرگ، حرف کوچک، رقم و علامت داشته باشد.';
  }

  const normalizedEmail = email.trim().toLowerCase();
  const local = normalizedEmail.split('@')[0];

  if (
    normalizedEmail !== '' &&
    (value.toLowerCase() === normalizedEmail || value.toLowerCase() === local)
  ) {
    return 'رمز عبور نباید با ایمیل یکسان باشد.';
  }

  return null;
}
