/**
 * Format a date string to a localized short date
 * @param dateString - ISO date string
 * @param locale - Locale for formatting (defaults to pt-BR)
 * @returns Formatted date string
 */
export function formatDate(dateString: string | null | undefined, locale: string = 'pt-BR'): string {
  if (!dateString) return '-';
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateString;
  }
}

/**
 * Format a date string to a short date (day + month)
 * @param dateString - ISO date string
 * @param locale - Locale for formatting (defaults to pt-BR)
 * @returns Formatted short date string
 */
export function formatShortDate(dateString: string | null | undefined, locale: string = 'pt-BR'): string {
  if (!dateString) return '-';
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString(locale, {
      day: '2-digit',
      month: 'short',
    });
  } catch {
    return dateString;
  }
}

/**
 * Format a currency value
 * @param amount - Numeric amount
 * @param currency - Currency code (defaults to BRL)
 * @param locale - Locale for formatting (defaults to pt-BR)
 * @returns Formatted currency string
 */
export function formatCurrency(
  amount: number | null | undefined,
  currency: string = 'BRL',
  locale: string = 'pt-BR'
): string {
  if (amount === null || amount === undefined) return '-';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

/**
 * Format a relative time (e.g., "2h ago", "1d ago")
 * @param dateString - ISO date string
 * @param locale - Locale for formatting (defaults to en)
 * @returns Formatted relative time string
 */
export function formatRelativeTime(dateString: string | null | undefined, locale: string = 'en'): string {
  if (!dateString) return '-';
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffWeeks = Math.floor(diffDays / 7);

    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    if (diffWeeks < 4) return `${diffWeeks}w ago`;

    return formatShortDate(dateString, locale);
  } catch {
    return dateString;
  }
}

/**
 * Get client full name from firstname and lastname
 * @param firstname - First name
 * @param lastname - Last name (can be null)
 * @returns Full name string
 */
export function getClientFullName(firstname: string | null | undefined, lastname: string | null | undefined): string {
  const parts = [firstname, lastname].filter(Boolean);
  return parts.join(' ') || 'Unknown Client';
}

/**
 * Format document (CPF/CNPJ) for display
 * @param document - Document string
 * @returns Formatted document or original if invalid
 */
export function formatDocument(document: string | null | undefined): string {
  if (!document) return '-';
  // Remove any existing formatting
  const cleanDoc = document.replace(/\D/g, '');

  // CPF: 000.000.000-00
  if (cleanDoc.length === 11) {
    return cleanDoc.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }

  // CNPJ: 00.000.000/0000-00
  if (cleanDoc.length === 14) {
    return cleanDoc.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  }

  // Return as-is if not CPF/CNPJ
  return document;
}

/**
 * Truncate text with ellipsis
 * @param text - Text to truncate
 * @param maxLength - Maximum length before truncation
 * @returns Truncated text with ellipsis if needed
 */
export function truncateText(text: string | null | undefined, maxLength: number): string {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '...';
}

/**
 * Capitalize the first letter of each word in a string
 * @param text - Text to capitalize
 * @returns Capitalized text
 */
export function capitalizeFirstLetter(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}
