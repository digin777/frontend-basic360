'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { tenantApi } from '@/lib/api/tenants';
import { getErrorMessage } from '@/lib/api/index';
import { CURRENCIES, DEFAULT_CURRENCY } from '@/lib/currency';
import { resetBaseCurrencyCache } from '@/hooks/useBaseCurrency';
import { useCanManage } from '@/hooks/useCanManage';

export function CompanyCurrencyCard() {
  const { success, error: showError } = useToast();
  const canManage = useCanManage('settings.manage');
  const [saved, setSaved] = useState<string | null>(null);
  const [value, setValue] = useState(DEFAULT_CURRENCY as string);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    tenantApi.getProfile()
      .then((r) => {
        const c = r.data?.tenant.baseCurrency ?? DEFAULT_CURRENCY;
        setSaved(c);
        setValue(c);
      })
      .catch((err) => showError('Could not load company currency', getErrorMessage(err)));
  }, [showError]);

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await tenantApi.updateProfile({ baseCurrency: value });
      resetBaseCurrencyCache();
      setSaved(value);
      success('Company currency saved', `Product prices and costs are now in ${value}`);
    } catch (err) {
      // 409 once products or sales exist
      setError(getErrorMessage(err));
      setValue(saved ?? DEFAULT_CURRENCY);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Company currency"
        description="Product list prices and costs are kept in this currency. Each store sells in its own currency using its own prices."
      />
      <CardContent>
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 max-w-md">
          <div className="flex-1">
            <Select label="Base currency" value={value} onChange={(e) => { setValue(e.target.value); setError(''); }}
              disabled={!canManage || saved === null || saving} error={error}
              helperText={canManage ? "Can only be changed before you add products or make sales." : 'Only a tenant owner, Admin or Manager can change this.'}>
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>
          {canManage && (
            <Button onClick={save} isLoading={saving} disabled={saved === null || value === saved}>Save</Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
