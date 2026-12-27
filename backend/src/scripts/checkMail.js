import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import { mailSettings } from '../config/mail.js';
import { createBrevoProvider } from '../providers/brevoProvider.js';

// This diagnostic never loads MongoDB or generates an account credential.
export async function checkMail(env, args, request) {
  const sandbox = args.length === 1 && args[0] === '--sandbox';
  const config = mailSettings(env);
  if (sandbox && config.mode === 'mock') throw new Error('Configure Brevo in sandbox or live mode first.');
  // Validate the real deployment settings before restricting just this request to the sandbox.
  const transport = sandbox ? { ...config, mode: 'sandbox', allowed: null } : config;
  const live = transport.mode === 'live';
  if (live && (args.length !== 1 || args[0] !== '--send' || config.allowed?.size !== 1)) {
    throw new Error('For a live check, set exactly one MAIL_ALLOWED_RECIPIENTS address and pass --send.');
  }
  if (!live && args.length && !sandbox) throw new Error('Use --send only in live mode.');
  const email = live ? [...config.allowed][0] : 'test@example.org';
  const result = await createBrevoProvider(transport, request).sendEmail({
    email, subject: 'ACE Admin Portal mail check',
    textContent: 'This is an email delivery check. No account action is required.',
    htmlContent: '<p>This is an email delivery check. No account action is required.</p>'
  });
  if (config.mode === 'mock') return 'Mock mode. No Brevo request or email sent.';
  if (result.status === 'simulated') return 'Brevo sandbox accepted the request. No email sent.';
  if (result.status === 'accepted') return 'Brevo accepted the message. Check the test inbox and delivery logs.';
  if (result.reason === 'ip_blocked') {
    throw new Error('Brevo blocked the server IP. Review Settings > Security > Authorized IPs in Brevo.');
  }
  if (result.reason === 'unauthorized' || result.reason === 'forbidden') {
    throw new Error('Brevo denied access. Check the API key and transactional email permissions.');
  }
  throw new Error('Mail check ' + result.status + '. Check Brevo permissions, credits, sender and delivery logs.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  dotenv.config();
  try {
    console.log(await checkMail(process.env, process.argv.slice(2)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
