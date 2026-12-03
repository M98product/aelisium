# Aelysium — Prompt in. Live link out.

Agent IA pour Elysium : tu écris un prompt, Aelysium écrit la page, la teste dans un navigateur, corrige ses erreurs et la met en ligne sur un vrai lien. Wallet HYPE self-custody inclus.

## Ce qu'il y a dedans

| Adresse | Ce que c'est |
|---|---|
| `/` + `*.html` | Le site vitrine (6 pages) — fichiers dans `public/` |
| `/run` | L'app : prompt → aperçu en direct → vérification → lien live, puis modifications sur le même lien |
| `/wallet` | Wallet Elysium : créer / importer, solde HYPE, recevoir (QR), envoyer avec confirmation, plafonds |
| `/p/<id>` | Les pages générées, servies dans un bac à sable isolé |
| `/api/generate` | Appelle Groq en streaming |
| `/api/publish` | Enregistre la page dans Vercel Blob (seul le créateur peut la modifier) |
| `/api/rpc` | Relais vers le RPC Elysium (méthodes autorisées seulement) |

## Mise en ligne (GitHub + Vercel)

1. **GitHub** : crée un repo `aelysium` et mets-y tous les fichiers de ce dossier.
2. **Vercel** → *Add New → Project* → importe le repo. Next.js est détecté tout seul.
3. **Variables d'environnement** (*Settings → Environment Variables*) :
   - `GROQ_API_KEY` = ta clé Groq (console.groq.com → API Keys). **Obligatoire.**
4. **Stockage** : *Storage → Create → Blob* → choisis **Private** → *Connect* au projet. Ça ajoute `BLOB_READ_WRITE_TOKEN` tout seul.
   (Si tu crées un store *Public*, ajoute aussi `BLOB_ACCESS=public`.)
5. **Redeploy**. C'est en ligne.

## Elysium

- Par défaut : **testnet** (chain 99801), RPC public, rien à régler.
- Pour le **mainnet** (chain 99901) :
  - `NEXT_PUBLIC_ELYSIUM_NETWORK=mainnet`
  - `ELYSIUM_RPC_URL=` l'URL d'un fournisseur (ex. `https://elysium-mainnet.g.alchemy.com/v2/<CLÉ>`). La clé reste côté serveur.
  - Optionnel : `NEXT_PUBLIC_ELYSIUM_EXPLORER=` l'URL de l'explorer pour les liens de transactions.
- Redeploy après chaque changement de variable `NEXT_PUBLIC_*`.

## Réglages optionnels

- `GROQ_MODEL` — modèle Groq qui construit les pages (défaut `openai/gpt-oss-120b`).
- `GROQ_REASONING` — effort de réflexion pour la construction : `low`, `medium` (défaut) ou `high` (plus beau, plus lent).
- `GROQ_BRIEF_MODEL` — modèle pour la direction artistique (défaut : le même).
- `PAGES_SANDBOX=off` — seulement si tu sers les pages générées sur un **autre domaine** que l'app.

## Le CA de $AELYSIUM

Une seule ligne à changer : `public/assets/site.js`, tout en haut → `const CA = "0x…";`. Il apparaît partout sur le site.

## Sécurité, en bref

- La clé du wallet est chiffrée dans le navigateur (AES-256, PBKDF2 310k) avec le mot de passe. Le serveur ne la voit jamais : il relaie seulement les transactions déjà signées.
- Chaque page générée tourne dans un bac à sable (`CSP sandbox`) : elle ne peut pas lire le stockage de l'app, donc pas le wallet.
- Chaque envoi passe par un écran de confirmation, un plafond journalier et un mot de passe au-dessus d'un seuil.
- Limite anti-abus : 20 générations / 10 min par adresse IP (par instance serveur).

## En local

```bash
npm install
cp .env.example .env.local   # mets ta GROQ_API_KEY
npm run dev                  # http://localhost:3000
```
Sans Blob en local, les pages sont gardées dans `.data/`.
