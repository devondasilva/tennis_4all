import { api } from './api';
import { providerFor, type PayChoice } from '../components/PaymentPicker';

/** Lance le paiement : redirige vers Stripe / PayPal, ou renvoie l'URL interne de confirmation. */
export async function startCheckout(type: 'slot' | 'package', id: string, choice: PayChoice): Promise<string | null> {
  const r = await api<{ status: 'redirect' | 'confirmed'; url?: string; bookingId?: string }>('/checkout', {
    body: { type, id, provider: providerFor(choice) },
  });
  if (r.status === 'redirect' && r.url) {
    window.location.href = r.url;
    return null;
  }
  return `/checkout/success?booking=${r.bookingId}`;
}
