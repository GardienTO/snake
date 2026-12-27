import { Data } from './Data.js';
import { Obj, Phoneme } from './compat.js';

export class Lang extends Obj
{
	static PIX = "<font color='#92d930'>.</font>";
	static PIX2 = "<font color='#52b31e'>.</font>";
	static WHITE = "#FFFFFF";

	static MOJO_LEFT = "mojo restant";
	static MOJO_FULL = "mojo en trop";
	static CARD_LEFT = "Pas assez de cartes : ";
	static CARD_FULL = "Trop de cartes : ";
	static START_GAME = "Démarrer la partie";

	static I_SUBSCRIBE = "Jouer maintenant !";

	static UP_LEVEL = "niv.";

	static BROWSER_TUTO = "Choisissez vos cartes pour un total de 6 points de mojo.";
	static BROWSER_NO_CARD = "Vous ne pouvez pas atteindre 6 points"+Lang.PIX2+" de mojo avec vos cartes actives"+Lang.PIX2+".\nToute vos cartes seront\n réactivées à minuit !\n\nVous pouvez également acheter des"+Lang.PIX2+" cartes supplémentaires en boutique:";
	static BROWSER_HAND_LIMIT = "Vous ne pouvez jouer que %0 cartes";
	static BROWSER_TRAINING = "La carte Essai se joue seule : retirez-la pour choisir d'autres cartes.";
	static BROWSER_MULTI_LIMIT = "Vous ne pouvez jouer qu'un seul exemplaire de cette carte.";
	static FAVORITES = "mains favorites";
	static FAVORITES_KEEP = "Garder cette main dans vos favorites.";
	static FAVORITES_FORGET = "Une de vos mains favorites. Cliquez pour l'oublier.";
	static FAVORITES_FULL = "Vous avez déjà %0 mains favorites : oubliez-en une d'abord.";
	static FAVORITES_MISSING = "Pas disponible aujourd'hui : ";
	static FAVORITES_LOST = "Vous n'avez plus : %0. Cliquez pour oublier cette main.";
	static BROWSER_MIDNIGHT = "Cette carte sera de nouveau utilisable à minuit.";
	static BUY_CARD = "acheter une carte";
	static BUY = "acheter";

	static SUCCESS = "Quête réussie!";
	static FRUIT_UNKNOWN = "fruit inconnu";

	static FRUIT_TAGS = ["sucre", "rouge", "feuille", "petit", "noix", "fleur", "agrume", "vert", "liane", "alien", "baie", "long", "courge", "poire", "bleu", "pomme", "crotte", "orange", "jaune", "rose"];

	static CONTROL = "controles";
	static CHOOSE_CONTROL = "choisissez votre mode déplacement :";
	static CONTROL_NAMES = ["souris","clavier A","clavier B"];
	static DESC_CONTROL = [
			"Le serpent suis le pointeur de la "+Lang.white("souris")+". Utiliser le "+Lang.white("clic gauche")+" pour accélérer.",
			"Flèche "+Lang.white("haut bas gauche")+" et "+Lang.white("droite")+" pour choisir l'orientation du serpent.\n"+Lang.white("Barre espace")+" pour accélérer.",
			"Flèches "+Lang.white("gauche")+" et "+Lang.white("droite")+" de votre clavier pour faire pivoter le serpent.\nFlèche "+Lang.white("haut")+" pour accélérer.",
			Lang.white("Concentrez vous")+" sur un point de l'arène pour que le serpent s'y dirige.\nPour accélérer, concentrez-vous "+Lang.white("plus fort")+".",
	];
	static TOUCH_NAMES = ["doigt","joystick","flèches"];
	static DESC_TOUCH = [
			"Le serpent va vers votre "+Lang.white("doigt")+".\nUn "+Lang.white("deuxième doigt")+" ou le bouton pour accélérer.",
			"Posez le pouce et poussez le "+Lang.white("joystick")+" : le serpent prend sa direction.\nBouton "+Lang.white("Accélérer")+" à droite.",
			"Boutons "+Lang.white("gauche")+" et "+Lang.white("droite")+" pour faire pivoter le serpent.\nBouton "+Lang.white("Accélérer")+" à droite.",
	];
	static PAUSE_TITLE = "jeu en pause";
	static PAUSE_OFF = "reprendre";
	static GORE = "sang";
	static GORE_NAMES = ["rouge", "taches claires", "aucun"];
	static QUIT = "quitter";
	static OPTIONS = "options";

	static STATS = ["temps de jeu", "fruits ramassés", "frutibar maximum", "longueur maximum"];
	static SECTION_FRIENDS = "mes amis";
	static SECTION_ARCHIVE = "mes archives";
	static SECTION_TOP = "panthéon";
	static SECTION_DRAFT = "mon tournoi";
	static SECTION_RAINBOW = "Arc-en-ciel";

	static CNX_IMPOSSIBLE = "Connexion impossible";
	static CNX_KEPT = "Connexion impossible : partie gardée pour votre prochaine visite";
	static CNX_TRY = "tentative";

	static LOADING = "chargement";
	static ENCYLOPEFRUIT_PROGRESSION = "Progression Encyclopefruit";
	static BONUS = "Bonus";
	static PLAY_AGAIN = "rejouer";
	static LENGTH_UNIT = "cm";
	static TRAINING_GAME = "Partie d'essai";
	static TRAINING_INSTRUCTION = "Apprenez à manier le serpent grâce à cette partie.\nA chaque échec vous pourrez changer les controles.";

	static CAL_UNIT = "calories";
	static WEIGHT_UNIT = "mg";
	static FRUIT_PROPS = ["score", "vitamine", "nutrition", "conservation"];
	static TIME_UNIT = "sec";

	static NOT_ENOUGH_TOKEN = "Pas assez de jetons !";

	static TIME_INTERVAL = ["Cette semaine", "Ce mois-ci", "Cette année"];

	static PAGE = "page";
	static CARDS = "cartes";
	static COMPLETION = "complétion";
	static COLLECTION_SECTIONS = ["Collection","Boutique","Tombola","Bazar"];
	static LOTTERY_DESC = "Tous les soirs à minuit, la carte du jour est tirée au sort entre tous les participants de la loterie.";
	static YESTERDAY_WINNER = "Gagnant d'hier : ";
	static COLLECTION_TITLE_SHOP = "La boutique de Serpentin";
	static COLLECTION_TITLE_LOTTERY = "La tombola de Loterine";
	static COLLECTION_TITLE_BAZAR = "La bazar de Mephistouf";
	static SHOP_ITEMS = ["Carte supplémentaire", "Lot de 10x cartes", "Ticket de loterie"];
	static SHOP_DESC = [
		"La carte est tirée au hasard:\n- carte commune : 60%\n- carte normale : 30%\n- carte rare : 10%",
		"Lot de 10 cartes tirées au hasard :\n -6x cartes communes\n- 3x cartes normales\n- 1x carte rare",
		"Un ticket de loterie pour la carte du jour !\nTirage ce soir à minuit...",
	];
	static DAILY_CARD = "Carte du jour :";
	static LOTTERY_STATS = ["Vous possédez :", "Tickets vendus :", "Chance de gain :"];

	static PLAY = "jouer";
	static GAME_WILL_START = "La partie commencera dans ";
	static SECONDES = "secondes";
	static START = "commencer!";

	static BAZAR_OFFER = [
		"Je suis interessé par ta carte %1... Je t'en donne %2 jetons. Qu'est ce que tu en dis ?",
		"Il me faut absolument ta carte %1, C'est une carte %3, donc je t'en donne %2 jetons !",
		"Je te donne %2 jetons contre ta carte %1. Ca te va ?",
		"Je peux te donner %2 jetons en échange de ta carte %1. Ca marche ?",
		"J'ai une super combo à tester avec %4 et %5 il me manque juste %1, tu me l'échanges pour %2 jetons ?",
		"Waaah tu as %1 !! Si tu veux je te donne %2 jetons en échange, ok ?",
		"Mouef... Bon à part %1, je ne vois rien qui m'intéresse... Je te la prend contre %2 jetons ?",
	];
	static BAZAR_RAISE = [
		"Arch ! Bon %2 jetons, mais c'est mon dernier mot !",
		"T'es dur en affaire toi ! Va pour %2 jetons !",
		"Quoi ? Mais c'est juste une carte %3 ! Tsss.. Bon ok pour %2 jetons alors...",
	];
	static BAZAR_STAY = [
		"Non y'a pas moyen ! C'est %2 jetons à prendre ou à laisser !",
		"%2 jetons pour cette carte, tu trouveras pas mieux, alors je touche pas à mon prix.",
		"Non non non, je te rends déjà service en te débarassant de %1 donc c'est %2 ou rien du tout !",
		"J'arriverai à trouver une carte %1 pour %2 jetons ailleurs tu sais... ",
		"Je monterai jamais au dessus de %2 jetons pour une %3",
		"Bah j'aimerais bien mais j'ai que %2 jetons sur moi...",
	];
	static BAZAR_NEXT = [
		"Tu m'as pris pour un pigeon ? Laisse tomber pour cette carte...",
		"Bon je crois qu'on y arrivera pas pour cette carte...",
		"Je paierai pas plus pour %1, donc passons à la suite !",
		"Bon je crois que je vais plutot garder mes sous pour une autre carte...",
		"Tant pis, voyons voir la suite...",
	];
	static BAZAR_GIVE_UP = [
		"Pas grave !",
		"Dommage.",
		"Bon si tu en as besoin...",
		"Bon pas grave, je sais ou je peux en trouver une.",
		"Comme tu veux !",
		"C'est toi qui vois !",
		"Argh, j'arriverai jamais à en trouver une...",
	];
	static BAZAR_QUIT = [
		"Bon y'a pas moyen de faire affaire avec toi, je décolle !",
		"Ok je pense que je peux trouver un vendeur moins radin.",
		"J'ai pas assez de tokens, désolé...",
		"Je crois qu'on m'appelle, à plus !",
		"Bon je reviendrai demain, voir si t'es plus sympa",
		"Je passe sous un 'crr' tunnel, j'crchh' à la prochaine 'cccrrrhh'"
	];
	static BAZAR_FINISH = [
		"Il y a plus rien qui m'intéresse pour l'instant...",
		"Bon à part ça, il n'y a pas de cartes qui m'intéressent dans ta collection",
	];
	static BAZAR_DEAL = [
		"Chouette !! je la cherchais depuis 3 jours !",
		"Merci !",
		"Cool !",
		"Merci beaucoup !",
		"C'est un plaisir de faire des affaires avec toi !",
	];

	static BAZAR_CHOICES = ["Je la garde", "Plus cher", "D'accord" ];
	static BAZAR_NO_ENTER = "Il te faut au moins " + Lang.col("%1","#FF6666") + " cartes pour pouvoir entrer dans le bazar !!";
	static BAZAR_END = "Mephistouf est parti ! Si il est de bonne humeur, il reviendra probablement demain pour t'acheter de nouvelles cartes.";
	static FREQ = ["commune", "normale", "rare"];

	static DRAFT_DESC_CLOSE = "Chaque jour des tournois de %1 joueurs sont lancés entre %2 heures et %3 heures.\n\nLe tournoi est actuellement " + Lang.col("fermé", Lang.WHITE) + ", prochain tournoi dans %4 ";
	static DRAFT_DESC_OPEN = "Les inscriptions pour le tournoi sont ouvertes pendant %1.\nIl reste encore %2 place(s) libre(s) !";
	static DRAFT_SUBSCRIBE_ERROR = ["Votre inscription n'est pas acceptée!", "Vous n'avez pas assez de jetons.", "Plus de place libre pour ce tournoi."];

	static DRAFT_RULES = Lang.white("Règles du tournoi")+" : Chaque joueur reçoit "+Lang.pink("10 nouvelles cartes")+", il en choisit "+Lang.pink("une")+" puis fait passer le paquet à son voisin. On répète l'opération jusqu'à épuisement des cartes. Chacun joue ensuite autant de parties qu'il le peut avec les 10 cartes choisies, puis "+Lang.pink("le plus haut score")+" emporte le tournoi.\nUne partie de tournoi peut contenir entre "+Lang.green("1")+" et "+Lang.green("6 pts")+" de mojo.\nChacun repart avec ses 10 cartes et les 3 meilleurs reçoivent un prix.";
	static DRAFT_TEASING = "Les tournois sont disponibles tous les jours entre %1h et %2h --- Les 10 cartes séléctionnées dans un tournoi iront dans votre collection --- Dans un tournoi une partie peut être lancée avec seulement un point de mojo --- Visionnez les parties de votre tournoi dans la section classement --- ";
	static DRAFT_CARD_NOT_AVAILABLE = "Cette carte ne peut plus être utilisée pour le tournoi.";
	static DRAFT_LEFT_TIME = "Temps restant";

	static DRAFT_CHOOSE = "Choisissez une carte !";

	static SERVER_CONNECT = "connexion au serveur...";
	static WAITING_FOR_PLAYER = "En attente du joueur : ";
	static PLEASE_WAIT = "veuillez patienter";
	static WAITING_NEW_PLAYERS = "Attente de %1 joueur(s) supplémentaire(s)";
	static ABORT = "Le tournoi a été " + Lang.red("annulé") + " !\n" + Lang.green("(C'est un scandale)") + "\nVos jetons ont été remboursés.";
	static DISCONNECT = "Vous êtes déconnecté.\nPas de panique, vous pouvez rejoindre le tournoi à nouveau :";
	static RECONNECT = "Reconnecter";
	static PRIZES = "Récompenses";
	static POS = ["1er", "2ème", "3ème"];
	static TOURNAMENT = "Tournoi";

	static white(str) {
		return Lang.col(str, Lang.WHITE);
	}

	static pink(str) {
		return Lang.col(str, "#FF0088");
	}
	static red(str) {
		return Lang.col(str, "#FF5555");
	}
	static green(str) {
		return Lang.col(str, "#88DD00");
	}

	static col(str,col) {
		return "<font color='" + col + "'>" + str + "</font>";
	}

	static killLatin(str) {
		return Phoneme.removeAccentsUTF8(str);
	}

	static init() { }

	static rep(str, a, b = "b", c = "c", d = "d", e = "e") {
		str = str.replaceAll("%1", a);
		str = str.replaceAll("%2", b);
		str = str.replaceAll("%3", c);
		str = str.replaceAll("%4", d);
		str = str.replaceAll("%5", e);
		return str;
	}
}
