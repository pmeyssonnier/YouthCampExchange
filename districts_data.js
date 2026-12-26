// Lions YCE - données propres à CE déploiement (les autres fichiers sont communs à tous les pays).
// Pour déployer le programme dans un autre pays : forker le dépôt, puis n'éditer QUE ce fichier
// (via la page d'administration ou à la main) : dépôt, districts, équipe nationale, frais et coordonnées bancaires.

// Dépôt GitHub servi par ce déploiement (owner/repo) — utilisé par la page d'administration.
// Sur *.github.io il est détecté automatiquement ; cette valeur sert pour un domaine personnalisé.
const SITE_REPO = "pmeyssonnier/YouthCampExchange";

// Coffre des dossiers (yce_vault.html) — projet Supabase de CE déploiement (voir docs/VAULT_SETUP.md).
// La clé "anon" est publique par conception : la protection vient des règles d'accès de la base.
// Vides = coffre désactivé.
const SUPABASE_URL = "https://uqhwimgeenlufatvhgbm.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVxaHdpbWdlZW5sdWZhdHZoZ2JtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI5MjM3NTcsImV4cCI6MjEwODQ5OTc1N30.Maieqg-5jUzEvN77rLGUrSVBgY5P3X9nmxyvl9Op3Ds";
// true une fois la fonction vault-notify installée (docs/VAULT_SETUP.md) : le coffre prévient lui-même
// la personne suivante par e-mail ; false : chacun écrit l'e-mail proposé par la page.
const VAULT_AUTO_EMAIL = false;
// false : coffre en pause (pas encore installé et contrôlé) — le site dit aux candidats de garder leur dossier,
// la page du coffre ne propose pas de connexion (essais de l'équipe : yce_vault.html?preview, données fictives).
// true : coffre ouvert, les textes du site changent d'eux-mêmes.
const VAULT_OPEN = false;

// Multiple District et pays de CE déploiement — écrits dans le formulaire à l'ouverture
// (le fichier de référence est neutre : aucune référence au MD ni au pays).
const MD = "112";
const MD_COUNTRY = "Belgium";

// Responsables YCE par district — écrits dans le formulaire (AF1, AH78, I78, E79, E80),
// affichés sur les cartes du site et utilisés par les e-mails pré-rédigés.
// Personnalisation de la page d'accueil de CE déploiement (textes selon le pays).
// Une clé absente/vide laisse le texte par défaut écrit dans index.html.
const SITE = {
  label: "MD112 Belgium",
  announce: "📢 <strong>Registrations for 2027 are open.</strong> Follow us on Facebook for updates.",
  heroTitle: "Bringing youth together, <em>worldwide</em>",
  heroLead: "Live with a host family, join an international camp, and share ideas with young people from every continent. Lions Youth Camp & Exchange sends Belgian youth aged 16–22 abroad for 2 to 4 unforgettable weeks — and welcomes the world to Belgium.",
  welcomeNav: "Come to Belgium",
  welcomeKicker: "Do you want to come?",
  welcomeTitle: "Discover Belgium with us",
  welcomeText: "Every summer, MD112 Belgium welcomes young people from all over the world for its own camp — the perfect mirror of what our Belgian participants experience abroad.",
  welcomeList: ["Stay with a warm Belgian host family","Visit Brussels, Bruges, Antwerp, Ghent and more","Sports, games and team activities with youth from 20+ countries","Discover Belgian culture — chocolate, fries and all"],
  welcomeButton: "🇧🇪 See the Belgian camp",
  galleryTitle: "The programme in pictures",
  address: "📍 Houba de Strooperlaan 90, 1020 Brussels",
  phone: "+32 2 478 17 31"
};

// Équipe nationale affichée sur la page d'accueil (section « The Team ») — gérée depuis la page d'administration.
// national = commission nationale, outgoing = secrétaires outgoing ; chaque membre : name, role, club, email, mobile.
const TEAM = {"national":[{"name":"Stijn Renier","role":"President · Incoming","club":"LC Aarschot","email":"stijn.renier@renier.be","mobile":"+32 475 78 25 93"},{"name":"Frank Lauwers","role":"Camp Organizer","club":"LC Bruxelles Royal","email":"frank@lauwco.be","mobile":"+32 473 22 20 04"},{"name":"Astrid Ricquier","role":"Secretary","club":"Leo Club Schelde-Leie","email":"astridricquier@live.fr","mobile":"+32 496 20 99 47"},{"name":"Paul Vanderhaeghen","role":"Treasurer","club":"LC Damme Zwin","email":"paulvdh@skynet.be","mobile":"+32 479 72 95 20"}],"outgoing":[{"name":"Gautier Vanhonacker","role":"Outgoing · Europe","club":"LC Silly Arenberg","email":"gvanhonacker@gmail.com","mobile":"+32 474 28 24 34"},{"name":"Paul Berghmans","role":"Outgoing · USA & Canada","club":"LC Mechelen","email":"paulberghmans@nysna.be","mobile":"+32 473 85 06 25"},{"name":"Alexander Vissers","role":"Outgoing · Far Destinations","club":"LC Antwerpen-Moerland","email":"alexander.vissers.12@gmail.com","mobile":"+32 497 91 99 52"}]};

// Frais de dossier et coordonnées bancaires affichés sur la page d'accueil — gérés depuis la page d'administration.
const PAYMENT = {"amount":"€125","iban":"BE62 3100 7424 1361","bic":"BBRUBEBB","beneficiary":"Lions Youth Camp & Exchange","communication":"Name · Destination · District"};

// Contrôles de poids/taille des pièces jointes du formulaire (scan, photo, PDF) — gérés depuis la page d'administration.
const UPLOAD_LIMITS = {"photo":{"minSidePx":400,"minKb":20,"maxKb":1024,"maxPx":800},"id":{"minLongPx":1000,"minKb":60,"maxKb":1536,"maxPx":1600},"pdf":{"minKb":20,"maxKb":5120}};

// Témoignages de la page d'accueil — gérés depuis la page d'administration (prénom seulement, avec l'accord de la personne).
const TESTIMONIALS = {"note":"Messages about Finland, summer 2026 — the French ones are translated.","items":[{"name":"Louis","place":"Michigan, USA","text":"I really met the world — and more precisely something US people call “worldkindness”. The host family experience was so enriching."},{"name":"Matthieu","place":"Texas, USA","text":"The best trip I have ever taken. I am still in contact with the people I met there."},{"name":"Camille","place":"Georgia, USA","text":"Three weeks helping with Lions projects and living with a host family — I formed bonds that will last."},{"name":"Aurélie","place":"Italy","text":"I learned so much about other nationalities and became far more social — essential in Italian culture!"},{"name":"Emilie","place":"León, Spain","text":"The hospitality of my host family, meeting people from so many countries… we found common ground instantly."},{"name":"Zoë","place":"Exchange participant","text":"The experience helped me mature and step out of my comfort zone — I became open to everything new."},{"name":"Chloé","place":"Finland, 2026","text":"I came back from Finland a few days ago and wanted to thank you enormously. I had plenty of unforgettable moments and met incredible people."},{"name":"Camille","place":"Helsinki, Finland","text":"Everything is going wonderfully. My host family is adorable and I have visited so many places. I also met some of the young people from the camp: they are very welcoming and kind."},{"name":"Amaé","place":"Kuopio, Finland","text":"My host family is really great, and it is a real pleasure to discover Finnish culture and improve my English."},{"name":"Camille","place":"Oulu & Kalajoki, Finland","text":"A wonderful week with my host family in Oulu: I swam in the sea and the lakes, tried Finnish cuisine, lived a few hours like a Finn in the Stone Age, learned golf, danced to traditional music and even went to an IKEA in Sweden! I now look forward to introducing Belgian culture to a young person from another country next year."}]};

// Galerie photos animée de la page d'accueil — gérée depuis la page d'administration.
// Chaque entrée : {"src": "assets/gallery/….jpg", "caption": "…"}. Vide = section masquée.
const GALLERY = [{"src":"assets/gallery/20190726_184657.jpg","caption":""},{"src":"assets/gallery/20190726_184627.jpg","caption":""},{"src":"assets/gallery/20190726_191740.jpg","caption":""},{"src":"assets/gallery/20190726_201436.jpg","caption":""},{"src":"assets/gallery/20190726_202353.jpg","caption":""},{"src":"assets/gallery/20190726_202736.jpg","caption":""},{"src":"assets/gallery/20190726_203022.jpg","caption":""},{"src":"assets/gallery/20190726_203949.jpg","caption":""},{"src":"assets/gallery/20190726_203952.jpg","caption":""}];

const DISTRICTS = {
  A: {name: "Harboort Jan", club: "LC Zottegem", email: "jan@harboort.com", mobile: "+32 473 40 01 10"},
  B: {name: "De Beule Dirk", club: "LC Antwerpen Voorkempen", email: "d.debeule@a-law.eu", mobile: "+32 478 44 69 98"},
  C: {name: "Meyssonnier Pierre", club: "LC Bruxelles Saint Hubert", email: "pmeyssonnier@gmail.com", mobile: "+32 477 20 08 88"},
  D: {name: "Loix George", club: "LC Hannut", email: "loixgeorges@hotmail.com", mobile: "+32 497 05 89 40"}
};
