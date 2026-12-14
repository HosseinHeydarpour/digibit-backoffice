/** Customer-facing ticket number: `#45678`, not the storage code. */
export function ticketNumber(code: string): string {
  return code.startsWith('TKT-') ? code.slice(code.lastIndexOf('-') + 1) : code.replace(/^#/, '');
}

/** Display department derived from the ticket subject, shared by both sides. */
export function ticketDepartment(subject: string): string {
  if (subject.includes('پرداخت') || subject.includes('وجه')) return 'مالی و پرداخت‌ها';
  if (subject.includes('ارسال') || subject.includes('سفارش') || subject.includes('مرجوعی')) {
    return 'سفارشات و ارسال';
  }
  if (subject.includes('محصول')) return 'محصولات';
  return 'پشتیبانی';
}
