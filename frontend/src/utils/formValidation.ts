import { validatePassword } from './passwordValidation.ts';

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export type LoginFieldErrors = {
  email?: string;
  password?: string;
};

export type PasswordFieldErrors = {
  current?: string;
  email?: string;
  code?: string;
  password?: string;
  confirm?: string;
};

export function validateEmail(email: string): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) return 'Email address is required.';
  if (trimmed.length > 254 || !EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return undefined;
}

export function validateLoginFields(email: string, password: string): LoginFieldErrors {
  const errors: LoginFieldErrors = {};
  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;
  if (!password) errors.password = 'Password is required.';
  return errors;
}

export function validatePasswordStepFields(params: {
  step: 'request' | 'verify' | 'save';
  changing: boolean;
  current: string;
  email: string;
  code: string;
  digits: number;
  password: string;
  confirm: string;
}): PasswordFieldErrors {
  const errors: PasswordFieldErrors = {};
  if (params.step === 'request') {
    if (params.changing) {
      if (!params.current) errors.current = 'Current password is required.';
    } else {
      const emailError = validateEmail(params.email);
      if (emailError) errors.email = emailError;
    }
    return errors;
  }
  if (params.step === 'verify') {
    if (!params.code) errors.code = 'Verification code is required.';
    else if (params.code.length !== params.digits) {
      errors.code = `Enter the ${params.digits}-digit verification code.`;
    }
    return errors;
  }
  if (!params.password) {
    errors.password = 'New password is required.';
  } else {
    const validation = validatePassword(params.password);
    if (!validation.isValid) {
      errors.password = validation.message || 'Please check the password requirements.';
    }
  }
  if (!params.confirm) {
    errors.confirm = 'Please confirm your password.';
  } else if (params.password && params.password !== params.confirm) {
    errors.confirm = 'Passwords do not match.';
  }
  return errors;
}
