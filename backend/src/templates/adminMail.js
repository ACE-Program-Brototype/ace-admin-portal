function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function copyFor(purpose, settings) {
  switch (purpose) {
    case 'invite':
      return ['Welcome to the ACE Admin Portal', 'Your administrator account is ready for setup.',
        'Temporary password', 'Sign in within ' + settings.inviteHours + ' hours and choose your own password.'];
    case 'forgot':
    case 'change':
      return [purpose === 'forgot' ? 'Reset your ACE password' : 'Confirm your ACE password change',
        'Enter this code in the ACE Admin Portal to continue.', 'Verification code',
        'This code expires in ' + settings.otpMinutes + ' minutes. Only the latest code works.'];
    case 'changed':
      return ['Your ACE password was updated', 'Your password was saved. Sign in again on each device.',
        '', 'If this was unexpected, contact your administrator immediately.'];
    default:
      throw new Error('Unknown admin mail purpose');
  }
}

export function renderAdminMail(settings, account, purpose, credential) {
  const [subject, intro, label, instruction] = copyFor(purpose, settings);
  const greeting = 'Hello ' + (account.name || 'Administrator') + ',';
  const notice = label ? 'Never share this with anyone. If you did not request it, contact your administrator.' : '';
  const showLink = purpose === 'invite' || purpose === 'changed';
  const textContent = [subject, greeting, intro, label && label + ': ' + credential, instruction,
    showLink && settings.loginUrl, notice, settings.sender.name].filter(Boolean).join('\n\n');
  const htmlContent = `<!doctype html><html lang="en"><body style="background:#f4f4f5;padding:24px 12px;font:16px/1.6 Arial,sans-serif;color:#18181b">
    <div style="max-width:500px;margin:auto;background:#fff;padding:28px;border-radius:14px">
      <strong>ACE · Admin Portal</strong>
      <h1 style="font-size:23px">${escapeHtml(subject)}</h1>
      <p>${escapeHtml(greeting)}</p><p>${intro}</p>
      ${label ? `<div style="background:#f4f4f5;padding:16px;border-radius:8px">${label}<br>
        <strong style="font: bold 19px monospace;overflow-wrap:anywhere">${escapeHtml(credential)}</strong></div>` : ''}
      <p>${instruction}</p>
      ${showLink ? `<a style="display:inline-block;padding:10px 18px;background:#ffbf00;color:#18181b;border-radius:8px;text-decoration:none"
        href="${escapeHtml(settings.loginUrl)}">Open ACE Admin Portal</a>` : ''}
      <p style="font-size:14px;color:#52525b">${notice}</p><strong>${escapeHtml(settings.sender.name)}</strong>
    </div></body></html>`;
  return { email: account.email, subject, textContent, htmlContent };
}
