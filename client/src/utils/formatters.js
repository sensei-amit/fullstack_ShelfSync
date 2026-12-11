const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCurrency(value) {
  const num = Number(value);
  return currencyFormatter.format(Number.isFinite(num) ? num : 0);
}

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getExpiryStatus(expiryDate) {
  if (!expiryDate) {
    return { label: 'No Expiry', tone: 'neutral', daysLeft: null, isExpired: false, isExpiringSoon: false };
  }
  const now = new Date();
  const target = new Date(expiryDate);
  const diffDays = Math.ceil((target.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));

  if (diffDays < 0) {
    return {
      label: `Expired ${Math.abs(diffDays)}d ago`,
      tone: 'danger',
      daysLeft: diffDays,
      isExpired: true,
      isExpiringSoon: false,
    };
  }
  if (diffDays === 0) {
    return {
      label: 'Expires today',
      tone: 'warning',
      daysLeft: 0,
      isExpired: false,
      isExpiringSoon: true,
    };
  }
  if (diffDays <= 30) {
    return {
      label: `Expires in ${diffDays}d`,
      tone: 'warning',
      daysLeft: diffDays,
      isExpired: false,
      isExpiringSoon: true,
    };
  }
  return {
    label: formatDate(expiryDate),
    tone: 'neutral',
    daysLeft: diffDays,
    isExpired: false,
    isExpiringSoon: false,
  };
}
