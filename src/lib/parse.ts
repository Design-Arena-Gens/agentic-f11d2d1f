import LinkifyIt from 'linkify-it';
import { Opportunity, OpportunityType } from './types';

const linkify = new LinkifyIt();

const scholarshipKeywords = [
  'scholarship',
  'bourse',
  'grant',
  'fellowship',
  'bourse d??tude',
  'tuition',
  'stipend',
  'erasmus',
  'daad',
  'european',
];
const internshipKeywords = [
  'internship',
  'intern',
  'stage',
  'apprenticeship',
  'summer',
  'graduate program',
  'trainee',
];
const algeriaKeywords = ['algeria', 'algerian', 'algiers', 'oran', 'constantine', 'dz', 'alger', 'alg?rie'];
const europeKeywords = [
  'europe',
  'eu',
  'germany',
  'france',
  'spain',
  'italy',
  'netherlands',
  'belgium',
  'poland',
  'sweden',
  'finland',
  'denmark',
  'norway',
  'switzerland',
  'austria',
  'ireland',
  'portugal',
  'czech',
  'romania',
  'bulgaria',
  'hungary',
  'slovakia',
  'slovenia',
  'croatia',
  'lithuania',
  'latvia',
  'estonia',
  'iceland',
  'luxembourg',
  'malta',
  'greece',
];

export function inferTypeFromText(text: string): OpportunityType | null {
  const lower = text.toLowerCase();
  const isScholarship = scholarshipKeywords.some((k) => lower.includes(k));
  const isInternship = internshipKeywords.some((k) => lower.includes(k));
  if (isScholarship && !isInternship) return 'scholarship';
  if (isInternship && !isScholarship) return 'internship';
  if (isScholarship) return 'scholarship';
  if (isInternship) return 'internship';
  return null;
}

export function detectLocation(text: string): { location?: string; remote?: boolean } {
  const lower = text.toLowerCase();
  const inAlgeria = algeriaKeywords.some((k) => lower.includes(k));
  const inEurope = europeKeywords.some((k) => lower.includes(k));
  const remote = /\bremote\b|\bwork from home\b/i.test(text);
  let location: string | undefined;
  if (inAlgeria) location = 'Algeria';
  else if (inEurope) location = 'Europe';
  return { location, remote };
}

export function detectLevel(text: string): Opportunity['level'] {
  const lower = text.toLowerCase();
  if (/\b(bachelor|undergrad|licence)\b/.test(lower)) return 'bachelor';
  if (/\b(master|msc|magister)\b/.test(lower)) return 'master';
  if (/\b(phd|doctorat|doctoral|dphil)\b/.test(lower)) return 'phd';
  if (/\b(postdoc|post-doctoral)\b/.test(lower)) return 'postdoc';
  if (/\b(high school|baccalaureat|bac)\b/.test(lower)) return 'highschool';
  return 'other';
}

export function detectDeadline(text: string): string | undefined {
  // Very rough date detection for deadlines like "Deadline: 12 March 2025" or "Apply by 2025-03-12"
  const deadlineMatch =
    text.match(/deadline[:\s-]*([0-9]{1,2}\s+[A-Za-z]{3,9}\s+[0-9]{4})/i) ||
    text.match(/apply (?:by|before)[:\s-]*([0-9]{4}-[0-9]{2}-[0-9]{2})/i);
  return deadlineMatch ? deadlineMatch[1] : undefined;
}

export function detectStipend(text: string): { stipendCurrency?: string; stipendAmount?: number } {
  let currencyRaw: string | undefined;
  let amountRaw: string | undefined;
  let currencyMatch = text.match(/\b(EUR|USD|GBP|DZD|DA)\s?([0-9][0-9.,]*)/i);
  if (currencyMatch) {
    currencyRaw = currencyMatch[1];
    amountRaw = currencyMatch[2];
  } else {
    const symbolMatch = text.match(/(\$)\s?([0-9][0-9.,]*)/);
    if (symbolMatch) {
      currencyRaw = symbolMatch[1];
      amountRaw = symbolMatch[2];
    }
  }
  if (!currencyRaw || !amountRaw) return {};
  const currency = normalizeCurrency(currencyRaw);
  const amount = parseFloat(amountRaw.replace(/[.,](?=[0-9]{3}\b)/g, '').replace(',', '.'));
  if (Number.isNaN(amount)) return {};
  return { stipendCurrency: currency, stipendAmount: amount };
}

function normalizeCurrency(sym: string): string {
  const s = sym.toUpperCase();
  if (s === '?' || s === 'EUR') return 'EUR';
  if (s === '$') return 'USD';
  if (s === '?' || s === 'GBP') return 'GBP';
  if (s === 'DA') return 'DZD';
  return s;
}

export function extractFirstUrl(text: string): string | undefined {
  const links = linkify.match(text || '');
  return links && links.length > 0 ? links[0].url : undefined;
}

export function toOpportunityId(input: { source: string; link?: string; title: string; publishedAt?: string }): string {
  const basis = `${input.source}|${input.link || ''}|${input.title}|${input.publishedAt || ''}`.toLowerCase();
  let hash = 0;
  for (let i = 0; i < basis.length; i++) {
    const chr = basis.charCodeAt(i);
    hash = (hash << 5) - hash + chr;
    hash |= 0;
  }
  return `opp_${Math.abs(hash)}`;
}

export function postProcess(opportunity: Opportunity): Opportunity {
  const tags = new Set(opportunity.tags || []);
  if (opportunity.type === 'scholarship') tags.add('scholarship');
  if (opportunity.type === 'internship') tags.add('internship');
  if (opportunity.location === 'Algeria') tags.add('algeria');
  if (opportunity.location === 'Europe') tags.add('europe');
  return { ...opportunity, tags: Array.from(tags) };
}

