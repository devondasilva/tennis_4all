# 🎾 Tennis 4 All — site, backend et dashboard

Même identité que `tennis_4all` : police **Inter**, bleu nuit `#073743`, orange `#f7921e`, fond `#F8FAF5`.

```
tennis4all/
├── server/   Backend  — Node 22 · Express 5 · TypeScript · Drizzle ORM · PostgreSQL
├── web/      Frontend — React 19 · Vite · Tailwind 4 · site public + espace client (en anglais)
├── admin/    Dashboard — React 19 · Vite · Tailwind 4 (en français)
├── deploy/   Caddy (HTTPS automatique) + Dockerfile des deux sites
└── docker-compose.yml
```

## Ce que fait chaque partie

**Site public (`web`)** : accueil, programmes avec filtre par niveau, réservation en ligne (calendrier sur 21 jours et places restantes en direct), packs de séances, à propos, contact.
**Espace client** : séances à venir, historique, packs (séances restantes), reçus, profil et mot de passe. Le client peut annuler lui-même jusqu'à 24 h avant la séance, et récupère alors une séance de crédit.

**Paiements** :
| Moyen | Via | Remarque |
|---|---|---|
| Carte de débit / crédit (+ Apple Pay, Google Pay) | Stripe Checkout | page de paiement hébergée par Stripe |
| Cash App Pay | Stripe Checkout | clients US, en USD |
| PayPal (compte PayPal ou carte en invité) | API PayPal Orders v2 | |
| Pack de séances | interne | 1 séance débitée |
| Au club (cash) | dashboard | encaissement noté par le coach |

**Dashboard (`admin`)** :
- Vue d'ensemble : revenus du mois, graphique sur 30 jours, taux de remplissage, séances du jour, derniers paiements
- Planning : semaine par semaine, création de créneaux en série (jours, heures, nombre de semaines), liste des inscrits, présent/absent, inscription manuelle d'un joueur (cash, à encaisser, pack, offert), annulation d'un créneau (pluie, par exemple) avec une séance rendue à chaque inscrit
- Réservations : filtres, recherche, export CSV
- Clients & équipe : fiche joueur, notes privées du coach, séances offertes, rôles (Client / Coach / Admin), désactivation, export CSV
- Paiements : filtres, encaissement au club, **remboursement en un clic** (Stripe ou PayPal), export CSV
- Programmes, packs et lieux : création, modification et archivage
- Messages du formulaire de contact
- Réglages du site : bandeau d'annonce, textes de l'accueil, coordonnées, état des moyens de paiement

Rôles : **ADMIN** a accès à tout. **COACH** voit le planning, les réservations, les clients et les messages, sans les finances ni les réglages.

---

## 1. Lancer en local

Prérequis : Node 22 et PostgreSQL 16.

```bash
# Base de données
createdb tennis4all

# API
cd server
cp .env.example .env         # mets DATABASE_URL=postgresql://user:pass@localhost:5432/tennis4all
                             # et PAYMENTS_DEMO=true, SEED_DEMO_SLOTS=true pour tester sans Stripe/PayPal
npm install
npm run migrate:dev
npm run seed:dev             # admin + programmes + packs + lieux (+ planning d'exemple)
npm run dev                  # http://localhost:4000

# Site public
cd ../web && npm install && npm run dev      # http://localhost:5173

# Dashboard
cd ../admin && npm install && npm run dev    # http://localhost:5174
```

Connexion au dashboard : `ADMIN_EMAIL` / `ADMIN_PASSWORD` du `.env` (par défaut `admin@tennis4all.com` / `ChangeMe123!`). **Change ce mot de passe tout de suite.**

En mode `PAYMENTS_DEMO=true`, un moyen « Demo payment » simule un paiement réussi. Ça permet de tester tout le parcours sans aucune clé.

---

## 2. Mettre en ligne sur ton serveur

Prérequis : un VPS Ubuntu (2 Go de RAM suffisent) avec **Docker** et **Docker Compose**, et deux noms de domaine qui pointent vers l'IP du serveur :
- `tennis4all.com` → site public
- `admin.tennis4all.com` → dashboard

```bash
git clone <ton-repo> tennis4all && cd tennis4all
cp .env.example .env
nano .env                    # domaines, mots de passe, clés Stripe et PayPal
docker compose up -d --build
docker compose logs -f api   # tu dois voir « Stripe : actif » et « PayPal : actif »
```

Caddy obtient et renouvelle automatiquement les certificats HTTPS. Les migrations de la base s'appliquent à chaque démarrage.

Mise à jour : `git pull && docker compose up -d --build`
Sauvegarde : `docker compose exec db pg_dump -U tennis4all tennis4all > backup-$(date +%F).sql`

---

## 3. Configurer Stripe (carte de débit et Cash App Pay)

1. Crée ton compte sur https://dashboard.stripe.com et complète la vérification de l'entreprise (compte US).
2. **Settings → Payment methods** : active **Cards** et **Cash App Pay** (et Apple Pay / Google Pay si tu veux).
3. **Developers → API keys** : copie la *Secret key* dans `STRIPE_SECRET_KEY`.
4. **Developers → Webhooks → Add endpoint** :
   - URL : `https://tennis4all.com/server/webhooks/stripe`
   - Événements : `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`
   - Copie le *Signing secret* dans `STRIPE_WEBHOOK_SECRET`.
5. Pour tester d'abord, utilise les clés `sk_test_…` et la carte `4242 4242 4242 4242`.

> Même si le webhook tarde, la page de confirmation interroge Stripe directement : le client voit toujours sa réservation confirmée.

## 4. Configurer PayPal

1. https://developer.paypal.com → **Apps & Credentials** → *Create App* (type Merchant).
2. Copie le *Client ID* et le *Secret* dans `PAYPAL_CLIENT_ID` / `PAYPAL_CLIENT_SECRET`.
3. `PAYPAL_MODE=sandbox` pour tester, puis `live` avec les identifiants *Live*.

Si un moyen de paiement n'est pas configuré, il disparaît simplement du site.

---

## Règles métier (modifiables dans `.env`)
- **Blocage du créneau** pendant le paiement : 35 min (`BOOKING_HOLD_MINUTES`). Une commande non payée libère sa place automatiquement.
- **Annulation par le client** : jusqu'à 24 h avant (`CANCEL_POLICY_HOURS`). La séance est rendue sous forme de crédit valable 180 jours.
- **Places** : un verrou en base de données empêche deux personnes de prendre la dernière place en même temps.
- **Remboursement** : il rembourse la totalité via Stripe ou PayPal et annule la réservation ou le pack associé.

## API (résumé)
| Public | Client (connecté) | Admin |
|---|---|---|
| `GET /server/programs` `GET /server/packages` `GET /server/slots` `GET /server/settings` `GET /server/config` `POST /server/contact` | `POST /server/auth/register` `POST /server/auth/login` `GET/PATCH /server/auth/me` `GET /server/account/bookings` `POST /server/account/bookings/:id/cancel` `GET /server/account/credits` `GET /server/account/orders` `POST /server/checkout` `GET /server/checkout/orders/:id` `POST /server/checkout/paypal/capture` | `/server/admin/stats` `/slots` `/bookings` `/users` `/orders` (`/refund`, `/mark-paid`) `/programs` `/packages` `/locations` `/messages` `/settings` |

Sécurité : mots de passe hachés (bcrypt), JWT, rôles relus en base à chaque requête, Helmet, CORS limité aux deux domaines, limitation des tentatives de connexion, signature des webhooks vérifiée. Aucune donnée de carte ne transite par ton serveur.
