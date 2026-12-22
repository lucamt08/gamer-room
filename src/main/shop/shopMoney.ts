// Magasin : l'argent. La monnaie du joueur (celle de son pays), l'écriture d'un prix (« 32,99 € »), et la
// conversion d'un prix venu d'une autre monnaie (les prix américains de CheapShark, en dollars).
//
// Les taux de change viennent de la Banque centrale européenne (adresse publique, sans clé ni compte), mis à
// jour chaque jour ouvré : https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml
// Ils sont gardés 12 heures dans userData\game-info (comme les fiches de jeux, voir httpJson.ts).
// Un prix converti n'est qu'une APPROCHE : un magasin ne fait pas toujours le calcul (19,99 $ peut devenir
// 19,99 €). L'interface l'écrit donc avec « ≈ », et le vrai prix s'affiche sur le site.

import { getText, readCache, writeCache } from '../httpJson'
import { playerCountry } from '../appLanguage'
import { locale, t } from '@shared/i18n'

const RATES_KEEP_FOR = 12 * 60 * 60_000 // 12 h

/** Pays de l'euro (et ceux qui l'utilisent sans en faire partie : Monaco, Andorre…). */
const EURO_COUNTRIES = new Set([
  'AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI',
  'SK', 'AD', 'MC', 'SM', 'VA', 'ME', 'XK', 'RE', 'GP', 'MQ', 'GF', 'YT', 'PM', 'BL', 'MF'
])

/** Les autres pays : leur monnaie (les plus courants ; sinon le dollar, comme Steam le fait souvent). */
const OTHER_CURRENCIES: Record<string, string> = {
  GB: 'GBP', CH: 'CHF', LI: 'CHF', US: 'USD', CA: 'CAD', AU: 'AUD', NZ: 'NZD', PL: 'PLN', SE: 'SEK', NO: 'NOK',
  DK: 'DKK', CZ: 'CZK', HU: 'HUF', RO: 'RON', BG: 'BGN', JP: 'JPY', KR: 'KRW', BR: 'BRL', MX: 'MXN', IN: 'INR',
  TR: 'TRY', ZA: 'ZAR', IL: 'ILS', SG: 'SGD', HK: 'HKD', CN: 'CNY', TH: 'THB', ID: 'IDR', MY: 'MYR', PH: 'PHP',
  MA: 'MAD', TN: 'TND', DZ: 'DZD'
}

/** La monnaie du joueur (code à 3 lettres : « EUR », « CHF »…), d'après le pays de Windows. */
export function playerCurrency(): string {
  const country = playerCountry().toUpperCase()
  if (EURO_COUNTRIES.has(country)) return 'EUR'
  return OTHER_CURRENCIES[country] ?? 'USD'
}

/** Un prix écrit à la française : « 32,99 € », « 4,50 CHF ». 0 = « Gratuit ». */
export function formatPrice(amount: number, currency = playerCurrency()): string {
  if (amount === 0) return t('Gratuit')
  try {
    return new Intl.NumberFormat(locale(), { style: 'currency', currency }).format(amount)
  } catch {
    return `${amount.toFixed(2)} ${currency}`
  }
}

/** Taux de la BCE : combien vaut 1 € dans chaque monnaie (« USD » → 1,07). */
type Rates = Record<string, number>

let rates: Rates | null = null
let ratesAt = 0
let pendingRates: Promise<Rates | null> | null = null

async function downloadRates(): Promise<Rates | null> {
  const xml = await getText('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml')
  if (!xml) return null
  const found: Rates = { EUR: 1 }
  for (const match of xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) {
    const rate = Number(match[2])
    if (rate > 0) found[match[1]] = rate
  }
  return Object.keys(found).length > 1 ? found : null
}

/** Les taux du jour (mémoire, puis cache sur le disque, puis Internet). null = pas de taux (pas d'Internet). */
async function currentRates(): Promise<Rates | null> {
  if (rates && Date.now() - ratesAt < RATES_KEEP_FOR) return rates
  const cached = readCache<{ fetchedAt: number; rates: Rates }>('shop-taux-de-change')
  if (cached && Date.now() - cached.fetchedAt < RATES_KEEP_FOR) {
    rates = cached.rates
    ratesAt = cached.fetchedAt
    return rates
  }
  pendingRates ??= downloadRates().finally(() => (pendingRates = null))
  const fresh = await pendingRates
  if (fresh) {
    rates = fresh
    ratesAt = Date.now()
    writeCache('shop-taux-de-change', { fetchedAt: ratesAt, rates: fresh })
    return fresh
  }
  // Pas d'Internet : les derniers taux connus, même vieux (un prix approché vaut mieux que rien)
  return rates ?? cached?.rates ?? null
}

/**
 * Convertit un prix d'une monnaie à une autre (ex. 19,99 USD → EUR). null si on ne connaît pas l'une des deux
 * monnaies (ou pas de taux du tout). Arrondi au centime.
 */
export async function convertPrice(amount: number, from: string, to = playerCurrency()): Promise<number | null> {
  if (from === to) return amount
  const table = await currentRates()
  const fromRate = table?.[from]
  const toRate = table?.[to]
  if (!fromRate || !toRate) return null
  return Math.round((amount / fromRate) * toRate * 100) / 100
}
