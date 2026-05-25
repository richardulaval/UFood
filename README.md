# UFood Session Project

_Version française ci-dessous._

## Technologies Used

- **JavaScript framework:** [Vue](https://vuejs.org/)
- **CSS framework:** [Bulma](https://bulma.io/)
- **Maps and directions:** [Mapbox GL JS](https://docs.mapbox.com/mapbox-gl-js/) and the [Mapbox Directions API](https://docs.mapbox.com/api/navigation/directions/)

---

## Advanced functionalities implemented

- **Search bar autocomplete** (see *Navigation Search Bar* section for details).
- **Gravatar profile picture** (see *Gravatar* section for details).

---

## Map Features

We use Mapbox GL JS and the Mapbox Directions API to provide the following features:

- **User geolocation** to determine the starting point (with user permission).
- **Restaurant marker** that shows the restaurant’s address on hover.
- **Route display** from the user’s position to the restaurant.
- **Turn-by-turn directions** with an estimated travel time.
- **Interactive directions list:**  
  The user can click on individual steps in the written directions to highlight the corresponding segment on the map.
- **Toggleable written directions:**  
  The written driving directions are displayed over the map. If the user does not want to see them, they can click the **“Hide directions”** button, which toggles the visibility of the directions.

Directions are only loaded and displayed when the user clicks the **“Directions”** button on the restaurant page.  
If the user denies geolocation access, the default starting point for directions is set to **Université Laval**.

When the **“Directions”** button is not clicked:

- A **red marker** indicates the restaurant’s location on the map.
- Hovering over the marker shows the restaurant’s address.
- The user can **zoom in and out** to explore the surrounding area.

---

## Authentication and Global Behavior

- Clicking **Login** in the navigation bar redirects to the login page. There you can create an account or log in with an existing one. To create an account, you need to click on the "Create one here" link.
- Clicking **Logout** clears the current user and switches the UI to logged‑out mode.
- When logging out from any page other than the auth pages, the user is automatically redirected to the **login page**.

Many features are **auth‑aware**:

- When **logged out**:
  - You can search and view restaurants.
  - You cannot see user search results in the navbar.
  - You cannot manage favorites or visit history.
- When **logged in**:
  - You can search for both restaurants and users (navbar placeholder changes accordingly).
  - You can manage your favorites and visit history.
  - You can view other users’ profiles in read‑only mode (no list management).

Authentication is persisted with cookies so the session can be restored on refresh. If the API returns **401 Unauthorized**, the app automatically clears the session and displays a session-expired message asking the user to log in again.

On some pages, behavior also depends on whether you are viewing **your own profile** or **another user’s profile**.

---

## Home page

On the **home page**:

- You can **log in** via the button in the top-right navigation.
- The main content is a **searchable, filterable list** of restaurants:
  - Filter by name, price range, and genres.
  - Switch between **grid view** and **map view**.

### Visits (Home)

- When **logged in**, restaurants you have visited are marked with a **visited badge** in the grid.
- When **logged out**, visited information is not loaded and the badge is hidden.

### Favorites (Home)

- When **logged in**, each card in the grid shows a **favorite heart icon**:
  - **Filled** if the restaurant is in at least one of your favorite lists.
  - **Outline** otherwise.
- Clicking the icon opens the **FavoriteListPicker** modal, where you can:
  - See all your favorite lists.
  - Add or remove the restaurant to/from multiple lists at once.
- When **logged out**, the favorite icon is hidden and the picker cannot be opened.

---

## Restaurant Page

On an individual **restaurant page**:

- The header shows restaurant details (name, rating, price range, genres, address, phone).
- You can open the map and **request directions**:
  - The app attempts to use your current location (geolocation) as the starting point.
  - If geolocation is denied or fails, Université Laval is used as the default origin.

### Favorites (Restaurant Page)

- When **logged in**, a **heart icon** is shown next to the “Directions” button:
  - Filled when the restaurant is in one or more of your favorite lists.
  - Outline otherwise.
- Clicking the heart opens the **FavoriteListPicker** modal:
  - You can add/remove this restaurant to/from any of your lists.
  - After saving changes, the local favorite state is refreshed so the heart icon always reflects the current state.
- When **logged out**, the heart icon is hidden and the picker cannot be opened.

### Visits (Restaurant Page)

- There is a **“Log a visit”** button shown only when **logged in**.
- Visit creation and viewing are handled by a global **Visit modal** (see below).

---

## User Profile Page

The **user profile** page (`/user/:id`) displays a summary of a user and their restaurant-related activity.

There are two main cases:

1. **Viewing your own profile** (owner view).
2. **Viewing someone else’s profile** (visitor view).

### Profile Header

- Shows:
  - Display name
  - Handle (derived from email)
  - Score/rating
- When viewing **someone else’s profile**:
  - A **Follow / Unfollow** button lets you follow or unfollow that user through the API.
- When viewing **your own profile**:
  - The follow button is hidden (you cannot follow yourself).

### Followers and Following

- A right-hand column shows the user’s **Following** and **Followers** lists.
- These lists are paginated and can be browsed independently of the restaurant activity area.
- In owner view, the **Following** tab lets you remove followed users directly from the list.

---

## Gravatar

Profile pictures use [Gravatar](https://gravatar.com/). The helper in `src/utils/gravatar.js` normalizes the email, hashes it with **SHA-256** in the browser via the Web Crypto API, and returns a Gravatar URL (size and default image style are configurable; the default style is `retro`). The URL is used for the **navbar** avatar (small) and the **user profile** header (larger). If the email is missing/invalid or hashing fails, the profile page uses a **fallback identicon** URL so an image still appears.

---

## Navigation Search Bar

The navigation search bar is always present at the top of the screen. It lets the user search for restaurants and users (with restrictions - see below).

### Permissions

- Search for restaurants (Always)
- Search for users (Only if logged in)

### Home
Go to the home page by clicking on the logo on the left of the navigation bar.

### Autocomplete

The search bar offers auto-complete by presenting the results with a ranking system for relevance :

1. Title starts with query ("harvey's" with user input "ha").
2. Any word in title starts with query ("El Habanero" has word "habanero" starting with "ha").
3. Title contains query anywhere ("Chanchai" contains "ha").
4. No match.

---

## Recently Visited List (User Profile)

On the **user profile** page, a **"Recently visited"** section displays restaurants that the user has logged visits to. This list is accessible via the **"Recently Visited"** entry at the top of the navigation side panel (`NavSidePanel.vue`), alongside the user's favorite lists.

Features:

- **Chronological display** — Restaurants are sorted by visit date (most recent first).
- **Visit cards** — Each entry shows the restaurant's name, rating, price range, genres, and the date of the visit. Clicking a card opens the read-only visit modal to view the full visit details (date, rating, comment) and optionally navigate to the restaurant page.
- **Pagination** — Results are paginated (6 items per page) for easy browsing.
- **Favorite management** — When viewing your own profile, you can add or remove restaurants from your favorite lists directly from the recently visited grid via the heart icon.
- **Empty state** — If no visits exist, a message is displayed with a button to return to the home page.

The recently visited list is refreshed automatically when a new visit is logged (via the visit modal).

## Favorite Lists and NavSidePanel

### Behavior When Viewing Another User’s Profile (Visitor)

When `isOwner` is false (you are viewing someone else’s profile):

- You still see:
  - Their **favorite lists** and can click them to view the restaurants they contain.
  - The **“Recently Visited”** section for that user.
- But you **cannot modify** their lists:
  - The **ellipsis (⋮)** context menu is hidden.
  - The **“Add list”** button is hidden.
  - No delete/rename actions are available.

In other words, the panel is read‑only for other users’ profiles.

---

## Favorite Lists in the Profile Main Area

The main area of the profile has two modes, controlled by the side panel:

1. **Recently visited** (default).
2. **Selected favorite list**.

### Recently Visited (owner vs visitor)

- **Owner view:**
  - Shows visit cards with a favorite icon.
  - Clicking the icon opens the **FavoriteListPicker** to add/remove the restaurant to/from your lists.
  - The FavoriteListPicker synchronizes with the backend and the card’s visual state is updated after changes.
- **Visitor view:**
  - Same visit information is shown.
  - The favorite icon is **hidden**, making this list read‑only.

### Selected Favorite List

When a favorite list is selected from `NavSidePanel`:

- The header shows the **list name**.
- The grid displays the restaurants in that list.

Owner vs visitor behavior:

- **Owner**:
  - Can search for restaurants and add them directly to the selected list.
  - Can remove restaurants from the list using a delete/trash action in each card.
  - The list is updated in the backend and the grid refreshes.
- **Visitor**:
  - Can see which restaurants belong to that user’s list.
  - Cannot delete or modify the list or its contents (delete actions are hidden).

---

## FavoriteListPicker Modal

The **FavoriteListPicker** modal is used in several places:

- **Home page** (restaurant grid).
- **Restaurant page** (heart icon).
- **User profile** (recently visited grid, owner only).

Common behavior:

- Displays all of the **current user’s favorite lists**.
- Indicates which lists already contain the selected restaurant.
- Lets the user:
  - Check/uncheck lists to add/remove the restaurant from them.
  - Confirm changes, which triggers API calls to update the corresponding lists.
- After updates:
  - The caller (Home, Restaurant, or User profile) reloads favorites metadata so icons/hearts stay in sync.

Access rules:

- Only available when **logged in**.
- Only affects the **logged-in user’s** lists, even when viewing another user’s profile.

---

## Visit Modal

The visit modal (`VisitModal.vue`) is a global component mounted in `App.vue` and controlled via the `useVisitModal` composable, making it accessible from anywhere in the app without prop drilling.

It supports two modes:

- **Write mode** — lets the user log a visit by entering a date, a star rating (1–5), and an optional comment. The form is validated before submission and calls the API to save the visit.
- **Read-only mode** — displays the details of an existing visit (date, rating, comment). A **"View restaurant"** button navigates directly to the restaurant's page.

The modal is opened by calling `openModal(id, name, readOnly, visitData)` from the composable, which any component can import.

---

## Styling Structure

We organize styling as follows:

- `bulma.scss`  
  Used to override selected Bulma default variables and styles.

- `main.css`  
  Contains styles applied globally across the site, including rules that need to load at the main entry point (for example, to override some Mapbox default styles).

- **Component-specific styles**  
  CSS or `<style>` blocks that apply only to particular Vue components are kept within those component files to keep styles modular and maintainable.

---

## Installation and Setup

1. **Install dependencies:**

   ```bash
   npm install

   ```

2. **Run the development server:**
   ```bash
   npm run dev
   ```

---

---

# Projet de session UFood

## Technologies utilisées

- **Framework JavaScript :** [Vue](https://vuejs.org/)
- **Framework CSS :** [Bulma](https://bulma.io/)
- **Carte et itinéraires :** [Mapbox GL JS](https://docs.mapbox.com/mapbox-gl-js/) et [Mapbox Directions API](https://docs.mapbox.com/api/navigation/directions/)

---

## Fonctionnalités avancées implémentées

- **Autocomplétion dans la barre de recherche** (voir la section *Barre de recherche* pour plus de détails).
- **Gravatar** (voir la section *Gravatar* pour plus de détails).

---

## Fonctionnalités de la carte

Nous utilisons Mapbox GL JS et la Mapbox Directions API pour offrir les fonctionnalités suivantes :

- **Géolocalisation de l’utilisateur** afin de déterminer le point de départ (avec l’autorisation de l’utilisateur).
- **Marqueur du restaurant** qui affiche l’adresse du restaurant au survol de la souris.
- **Affichage d’un itinéraire** depuis la position de l’utilisateur jusqu’au restaurant.
- **Instructions détaillées** (tour par tour) avec une estimation du temps de trajet.
- **Liste d’instructions interactive :**  
  L’utilisateur peut cliquer sur chaque étape des indications écrites pour mettre en évidence le segment correspondant sur la carte.
- **Affichage des indications textuelles contrôlable :**  
  Les indications de trajet écrites s’affichent par-dessus la carte. Si l’utilisateur ne souhaite pas les voir, il peut cliquer sur le bouton **“Hide directions”** qui permet d’afficher ou de masquer les indications selon sa préférence.

Les indications d’itinéraire sont chargées et affichées uniquement lorsque l’utilisateur clique sur le bouton **« Directions »** sur la page du restaurant.  
Si l’utilisateur refuse la géolocalisation, le point de départ par défaut est défini à **l’Université Laval**.

Lorsque le bouton **« Itinéraire »** n’est pas cliqué :

- Un **marqueur rouge** indique l’emplacement du restaurant sur la carte.
- Le survol du marqueur affiche l’adresse du restaurant.
- L’utilisateur peut **zoomer et dézoomer** pour explorer les environs.

---

## Authentification et comportement global

- Un clic sur **Login** dans la barre de navigation redirige vers la page de connexion. Là, vous pouvez créer un compte ou vous connecter avec un compte existant. Pour créer un compte, vous devez cliquer sur le lien "Create one here".
- Un clic sur **Logout** déconnecte l’utilisateur et bascule l’interface en mode déconnecté.
- Lorsqu’on se déconnecte depuis n’importe quelle page autre que les pages d’authentification, l’utilisateur est automatiquement redirigé vers la **page de connexion**.

De nombreuses fonctionnalités sont **sensibles à l’authentification** :

- En mode **déconnecté** :
  - On peut rechercher et consulter les restaurants.
  - On ne voit pas les résultats de recherche d’utilisateurs dans la barre de navigation.
  - On ne peut pas gérer les favoris ni l’historique de visites.
- En mode **connecté** :
  - On peut rechercher à la fois des restaurants et des utilisateurs (le placeholder de la barre de recherche change en conséquence).
  - On peut gérer ses favoris et son historique de visites.
  - On peut consulter le profil d’autres utilisateurs en **lecture seule** (sans gestion de listes).

L’authentification est conservée dans des cookies afin de restaurer la session après un rafraîchissement. Si l’API retourne **401 Unauthorized**, l’application efface automatiquement la session et affiche un message indiquant que la session a expiré et qu’il faut se reconnecter.

Sur certaines pages, le comportement dépend aussi du fait que l’on consulte **son propre profil** ou **le profil d’un autre utilisateur**.

---

## Page d’accueil

Sur la **page d’accueil** :

- On peut **se connecter** via le bouton situé en haut à droite dans la barre de navigation.
- Le contenu principal est une **liste de restaurants filtrable et recherchable** :
  - Filtre par nom, fourchette de prix et genres.
  - Bascule entre **vue grille** et **vue carte**.

### Visites (Accueil)

- En mode **connecté**, les restaurants que vous avez visités sont marqués par un **badge de visite** dans la grille.
- En mode **déconnecté**, les informations de visite ne sont pas chargées et le badge est masqué.

### Favoris (Accueil)

- En mode **connecté**, chaque carte de restaurant affiche une **icône de favori** (cœur) :
  - **Pleine** si le restaurant se trouve dans au moins une de vos listes de favoris.
  - **Contour** sinon.
- Un clic sur cette icône ouvre la modale **FavoriteListPicker**, qui permet :
  - De voir toutes vos listes de favoris.
  - D’ajouter ou de retirer le restaurant à/de plusieurs listes en une seule opération.
- En mode **déconnecté**, l’icône de favori est masquée et la modale n’est pas accessible.

---

## Page de restaurant

Sur une **page de restaurant** donnée :

- L’en-tête affiche les détails du restaurant (nom, note, fourchette de prix, genres, adresse, téléphone).
- On peut ouvrir la carte et **demander un itinéraire** :
  - L’application tente d’utiliser la position actuelle de l’utilisateur (géolocalisation) comme point de départ.
  - Si la géolocalisation est refusée ou échoue, l’Université Laval est utilisée comme origine par défaut.

### Favoris (Page de restaurant)

- En mode **connecté**, une **icône cœur** est affichée à côté du bouton « Directions » :
  - Cœur plein si le restaurant est présent dans une ou plusieurs de vos listes de favoris.
  - Cœur vide sinon.
- Un clic sur cette icône ouvre la modale **FavoriteListPicker** :
  - Vous pouvez ajouter ou retirer ce restaurant de vos différentes listes.
  - Après enregistrement des changements, l’état local des favoris est rechargé afin que l’icône reflète toujours l’état réel.
- En mode **déconnecté**, l’icône cœur est masquée et la modale n’est pas accessible.

### Visites (Page de restaurant)

- Un bouton **« Log a visit »** (enregistrer une visite) est visible uniquement lorsque l’utilisateur est **connecté**.
- La création et la consultation des visites sont gérées par une **modale de visite** globale (voir plus bas).

---

## Page de profil utilisateur

La **page de profil utilisateur** (`/user/:id`) affiche un résumé d’un utilisateur ainsi que son activité liée aux restaurants.

Deux cas principaux :

1. **Consultation de son propre profil** (vue propriétaire).
2. **Consultation du profil d’un autre utilisateur** (vue visiteur).

### En-tête du profil

- Affiche :
  - Le nom d’affichage.
  - Le handle (dérivé de l’adresse courriel).
  - Le score / la note de l’utilisateur.
- Lorsqu’on consulte **le profil de quelqu’un d’autre** :
  - Un bouton **Follow / Unfollow** permet de suivre ou de ne plus suivre cet utilisateur via l’API.
- Lorsqu’on consulte **son propre profil** :
  - Le bouton Follow/Unfollow est masqué (on ne peut pas se suivre soi-même).

### Abonnements et abonnés

- Une colonne à droite affiche les listes **Following** et **Followers** de l’utilisateur.
- Ces listes sont paginées et peuvent être consultées indépendamment de la zone d’activité des restaurants.
- En vue propriétaire, l’onglet **Following** permet de retirer directement des utilisateurs suivis.

---

## Gravatar

Les photos de profil passent par [Gravatar](https://gravatar.com/). Le module `src/utils/gravatar.js` normalise l’adresse courriel, calcule un hachage **SHA-256** dans le navigateur (API Web Crypto), puis construit l’URL Gravatar (taille et image par défaut configurables ; style par défaut : `retro`). Cette URL sert à l’**avatar de la barre de navigation** (petit format) et à l’**en-tête du profil** (plus grand). Si l’adresse est absente/invalide ou si le hachage échoue, la page de profil utilise une **image de secours** (identicon) pour qu’une image s’affiche tout de même.

---

## Barre de recherche

La barre de recherche est toujours présente en haut de l'écran. Elle permet de rechercher des restaurants et des utilisateurs (avec certaines restrictions – voir ci-dessous).

### Autorisations

- Recherche de restaurants (Toujours)
- Recherche d'utilisateurs (Uniquement si connecté)

### Accueil
Il est possible de retourner sur la page d'accueil en cliquant sur le logo à gauche de la barre de navigation.

### Autocomplétion de la saisie

La barre de recherche propose l'autocomplétion de la saisie en classant les résultats par pertinence :

1. Le titre commence par la requête (« harvey's » avec la saisie utilisateur « ha »).
2. Un mot du titre commence par la requête (« El Habanero » contient le mot « habanero » commençant par « ha »).
3. Le titre contient la requête n'importe où (« Chanchai » contient « ha »).
4. Aucune correspondance.

---

## Liste des visites récentes (Profil utilisateur)

Sur la **page de profil utilisateur**, une section **« Visites récentes »** affiche les restaurants pour lesquels l'utilisateur a enregistré des visites. Cette liste est accessible via l'entrée **« Recently Visited »** en haut du panneau de navigation latéral (`NavSidePanel.vue`), à côté des listes de favoris.

Fonctionnalités :

- **Affichage chronologique** — Les restaurants sont triés par date de visite (les plus récents en premier).
- **Cartes de visite** — Chaque entrée affiche le nom du restaurant, la note, la fourchette de prix, les genres et la date de visite. Un clic sur une carte ouvre la modale de visite en mode lecture pour afficher les détails complets (date, note, commentaire) et éventuellement naviguer vers la page du restaurant.
- **Pagination** — Les résultats sont paginés (6 éléments par page) pour faciliter la consultation.
- **Gestion des favoris** — Lors de la consultation de votre propre profil, vous pouvez ajouter ou retirer des restaurants de vos listes de favoris directement depuis la grille des visites récentes via l'icône cœur.
- **État vide** — S'il n'y a aucune visite, un message est affiché avec un bouton pour retourner à la page d'accueil.

La liste des visites récentes est mise à jour automatiquement lorsqu'une nouvelle visite est enregistrée (via la modale de visite).

---

## Listes de favoris et NavSidePanel

En résumé, le panneau est en **lecture seule** pour les profils des autres utilisateurs.

---

## Listes de favoris dans la zone principale du profil

La zone principale de la page de profil a deux modes, contrôlés par le panneau latéral :

1. **Recently visited** (par défaut).
2. **Liste de favoris sélectionnée**.

### Recently visited (propriétaire vs visiteur)

- **Vue propriétaire :**
  - Peut rechercher des restaurants et les ajouter directement à la liste sélectionnée.
  - Affiche des cartes de visites, avec éventuellement une icône de favori.
  - Un clic sur l’icône ouvre la modale **FavoriteListPicker** pour ajouter/retirer le restaurant de vos listes.
  - La modale synchronise les données avec le backend, et l’état visuel de la carte est mis à jour après les changements.
- **Vue visiteur :**
  - Les mêmes informations de visite sont présentées.
  - L’icône de favori est **masquée**, rendant cette liste strictement en lecture seule.

### Liste de favoris sélectionnée

Lorsqu’une liste de favoris est sélectionnée depuis le `NavSidePanel` :

- L’en-tête affiche le **nom de la liste**.
- La grille présente les restaurants appartenant à cette liste.

Comportement propriétaire vs visiteur :

- **Propriétaire :**
  - Peut retirer des restaurants de la liste via une action de suppression (icône de poubelle) sur chaque carte.
  - La liste est mise à jour côté serveur et la grille est rechargée.
- **Visiteur :**
  - Peut voir quels restaurants composent la liste de l’utilisateur.
  - Ne peut ni supprimer ni modifier la liste ou son contenu (les actions de suppression sont masquées).

---

## Modale FavoriteListPicker

La modale **FavoriteListPicker** est utilisée à plusieurs endroits :

- **Page d’accueil** (grille de restaurants).
- **Page de restaurant** (icône cœur).
- **Profil utilisateur** (grille des visites récentes, propriétaire uniquement).

Comportement commun :

- Affiche toutes les **listes de favoris de l’utilisateur connecté**.
- Indique quelles listes contiennent déjà le restaurant sélectionné.
- Permet à l’utilisateur de :
  - Cocher/décocher les listes pour ajouter/retirer le restaurant.
  - Confirmer les modifications, ce qui déclenche des appels à l’API pour mettre à jour les listes correspondantes.
- Après les mises à jour :
  - Le composant appelant (Accueil, Restaurant ou Profil utilisateur) recharge les métadonnées de favoris pour que les icônes (étoiles/cœurs) restent synchronisées.

Règles d’accès :

- Disponible uniquement lorsque l’utilisateur est **connecté**.
- N’affecte que les **listes de l’utilisateur connecté**, même lorsqu’il consulte le profil de quelqu’un d’autre.

---

## Modale de visite

La modale de visite (`VisitModal.vue`) est un composant global monté dans `App.vue` et contrôlé via le composable `useVisitModal`, ce qui le rend accessible depuis n'importe où dans l'application sans faire passer de props.

Elle supporte deux modes :

- **Mode écriture** — permet à l'utilisateur d'enregistrer une visite en saisissant une date, une note en étoiles (1–5) et un commentaire facultatif. Le formulaire est validé avant la soumission et appelle l'API pour sauvegarder la visite.
- **Mode lecture seule** — affiche les détails d'une visite existante (date, note, commentaire). Un bouton **« View restaurant »** permet de naviguer directement vers la page du restaurant.

La modale s'ouvre en appelant `openModal(id, name, readOnly, visitData)` depuis le composable, que n'importe quel composant peut importer.

---

## Structure des styles

Nous organisons les styles de la manière suivante :

- `bulma.scss`  
  Utilisé pour surcharger certaines variables et valeurs par défaut de Bulma.

- `main.css`  
  Contient les styles globaux appliqués à l’ensemble du site, y compris les règles qui doivent être chargées au point d’entrée principal (par exemple, pour surcharger certains styles par défaut de Mapbox).

- **Styles spécifiques aux composants**  
  Le CSS ou les blocs `<style>` qui s’appliquent uniquement à certains composants Vue sont conservés directement dans les fichiers de ces composants, afin de garder les styles modulaires et maintenables.

---

## Installation et exécution

1. **Installer les dépendances :**

   ```bash
   npm install

   ```

2. **Lancer le serveur de développement :**
   ```bash
   npm run dev
   ```
