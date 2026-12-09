'use client';

import { AuthShell } from '@/components/auth/AuthShell';
import { ForgotPasswordFlow } from '@/components/auth/ForgotPasswordFlow';

export default function TenantForgotPasswordPage() {
  return (
    <AuthShell>
      <ForgotPasswordFlow />
    </AuthShell>
  );
}
