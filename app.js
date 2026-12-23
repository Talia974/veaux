"use strict";
/* ---------- QUESTIONS : c'est ici qu'on modifie les textes et les choix ---------- */
const ON = ["Oui", "Non"], ONS = ["Oui", "Non", "Je ne sais pas"];
const RACES = ["Salers", "Limousine", "Aubrac"]; // « Autre » est ajouté tout seul, avec une case pour préciser
const MOTIFS = ["Diarrhée", "Toux / respiration", "Nombril"];
const SECTIONS = {
  veau: { titre: "🐮 Identité du veau", champs: [
    { c: "dateNaissance", q: "Date de naissance", t: "date", obligatoire: true },
    { c: "numVeau", q: "Numéro complet du veau", t: "numero", aide: "Pas encore bouclé ? Laissez vide, vous l'ajouterez plus tard." },
    { c: "sexe", q: "Sexe", t: "choix", o: ["Mâle", "Femelle"] },
    { c: "raceVeau", q: "Race", t: "choix", o: RACES, autre: true },
    { c: "jumeau", q: "Jumeau ?", t: "choix", o: ON },
    { c: "supplemente", q: "Seringue donnée à ce veau ?", t: "choix", o: ON } ] },
  mere: { titre: "🐄 Identité de la mère", champs: [
    { c: "numMere", q: "Numéro de la mère", t: "numero" },
    { c: "raceMere", q: "Race de la mère", t: "choix", o: RACES, autre: true },
    { c: "primipare", q: "Primipare ?", t: "choix", o: ON, aide: "Oui si c'est son premier vêlage." },
    { c: "vaccinee", q: "Vaccinée contre les diarrhées néonatales ?", t: "choix", o: ONS, aide: "Oui seulement si le protocole du vaccin a été respecté." },
    { c: "suppMere", q: "Supplémentée pendant la gestation ?", t: "choix", o: ON },
    { c: "suppForme", q: "Sous quelle forme ?", t: "texte", aide: "Par exemple : bolus, seau, poudre, injection.", si: v => v.suppMere === "Oui" },
    { c: "suppQuand", q: "Quand ?", t: "texte", aide: "Par exemple : 1 mois avant le vêlage.", si: v => v.suppMere === "Oui" } ] },
  velage: { titre: "🍼 Vêlage et colostrum", champs: [
    { c: "velage", q: "Comment s'est passé le vêlage ?", t: "choix", o: ["Simple", "Avec complications"] },
    { c: "complications", q: "Quelles complications ?", t: "long", si: v => v.velage === "Avec complications" },
    { c: "colostrumPris", q: "Prise du colostrum ?", t: "choix", o: ONS },
    { c: "colostrum", q: "En moins de 6 heures ?", t: "choix", o: ONS, si: v => v.colostrumPris === "Oui" } ] },
  pesee0: { titre: "⚖️ Pesée à la naissance", champs: [
    { c: "poids0", q: "Poids à la naissance (kg)", t: "poids" } ] },
  pesee14: { titre: "⚖️ Pesée à 14 jours", champs: [
    { c: "poids14", q: "Poids (kg)", t: "poids" },
    { c: "datePoids14", q: "Date de la pesée", t: "date", poids: "poids14", j: 14 } ] },
  pesee28: { titre: "⚖️ Pesée à 28 jours", champs: [
    { c: "poids28", q: "Poids (kg)", t: "poids" },
    { c: "datePoids28", q: "Date de la pesée", t: "date", poids: "poids28", j: 28 } ] },
  soin: { titre: "🩺 Soin", champs: [
    { c: "motif", q: "Pourquoi ?", t: "choix", o: MOTIFS, autre: true },
    { c: "date", q: "Date", t: "date", obligatoire: true },
    { c: "nature", q: "Quoi ?", t: "long", aide: "Par exemple : perfusion, réhydratation, antibiotique." } ] },
  mort: { titre: "Animal décédé", champs: [
    { c: "dateMort", q: "Date de la mort", t: "date", obligatoire: true },
    { c: "causeMort", q: "Cause de la mort, si vous la connaissez", t: "long" } ] }
};
const ETAPES = ["veau", "mere", "velage", "pesee0"]; // enchaînement pour un nouveau veau

/* ---------- OUTILS ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const chiffres = s => String(s ?? "").replace(/\D/g, "");
const pareil = (a, b) => JSON.stringify(a ?? "") === JSON.stringify(b ?? "");
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const jour = s => { const [a, m, j] = s.split("-").map(Number); return new Date(a, m - 1, j, 12); };
const fr = s => /^\d{4}-\d\d-\d\d$/.test(s || "") ? s.split("-").reverse().join("/") : "";
const virgule = x => esc(x).replace(".", ",");
const age = v => fr(v.dateNaissance) ? Math.round((jour(iso(new Date())) - jour(v.dateNaissance)) / 864e5) : null;
const plusJours = (s, n) => { const d = jour(s); d.setDate(d.getDate() + n); return iso(d); };
const nouvelId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");

/* ---------- MÉMOIRE DU TÉLÉPHONE ---------- */
const DEMO = !!window.DEMO;
const memoire = {
  lire(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return DEMO; } }
};
const codeLien = new URLSearchParams(location.search).get("e");
const code = DEMO ? "demo" : (codeLien || memoire.lire("veaux:dernier"));
const cle = "veaux:" + code;
const equipe = !DEMO && /^t/.test(code || ""); // lien de l'équipe : donne accès à tous les élevages
let ici = ""; // élevage ouvert, pour l'équipe
const VIDE = { elevage: "", couleur: "", elevages: [], veaux: {}, attente: {} }; // attente = saisies pas encore envoyées
let base = memoire.lire(cle) || structuredClone(VIDE);
if (code && !DEMO) memoire.ecrire("veaux:dernier", code);
if (DEMO && !base.elevage) {
  const il = n => iso(new Date(Date.now() - n * 864e5));
  base = { elevage: "Élevage de démonstration", attente: {}, veaux: {
    d1: { id: "d1", numVeau: "FR1512345678", dateNaissance: il(15), sexe: "Femelle", raceVeau: "Salers", jumeau: "Non", supplemente: "Oui", numMere: "FR1500001234", raceMere: "Salers", primipare: "Non", vaccinee: "Oui", suppMere: "Non", velage: "Simple", colostrumPris: "Oui", colostrum: "Oui", poids0: "41", soins: [] },
    d2: { id: "d2", numVeau: "", dateNaissance: il(1), sexe: "Mâle", raceVeau: "Croisé", numMere: "FR1500004321", soins: [] } } };
}
function garder() {
  if (!memoire.ecrire(cle, base)) alert("Le téléphone n'a pas pu garder la saisie. Vérifiez qu'il reste de la place et que vous n'êtes pas en navigation privée.");
}
const veau = id => base.attente[id]?.supprimer ? null : base.veaux[id] || base.attente[id] ? { soins: [], ...base.veaux[id], ...(base.attente[id]?.champs), id, elevage: base.veaux[id]?.elevage ?? base.attente[id]?.elevage } : null;
const tous = () => [...new Set([...Object.keys(base.veaux), ...Object.keys(base.attente)])].map(veau).filter(v => v && (!equipe || v.elevage === ici));
const ferme = id => (base.elevages || []).find(e => e.id === id);
// Les 3 onglets du bas. L'équipe a les mêmes, dans l'élevage choisi.
const B = () => equipe ? "/e/" + ici : "";
const maison = () => B() || "/";
const versListe = () => B() + "/liste";
const versNaissance = () => "/nouveau" + (equipe ? "/" + ici : "");
const nbAttente = () => Object.keys(base.attente).length;

function noter(id, champs) {
  // Relit la mémoire : l'appli peut être ouverte dans deux onglets.
  if (!DEMO) base = memoire.lire(cle) || base;
  const a = base.attente[id] || { nouveau: !base.veaux[id], champs: {}, elevage: base.veaux[id]?.elevage ?? ici };
  Object.assign(a.champs, champs);
  base.attente[id] = a;
  garder();
  synchro();
}
function supprimer(id) {
  if (!DEMO) base = memoire.lire(cle) || base;
  base.attente[id] = { supprimer: true, champs: {}, elevage: veau(id)?.elevage ?? ici };
  garder();
  synchro();
}

/* ---------- ENVOI VERS LE CLASSEUR ---------- */
let enCours = false, encore = false, souci = "";
async function synchro() {
  if (!code) return;
  if (DEMO) {
    for (const [id, a] of Object.entries(base.attente)) if (a.supprimer) delete base.veaux[id]; else base.veaux[id] = { soins: [], ...base.veaux[id], ...a.champs, id };
    base.attente = {}; garder(); return etat();
  }
  if (enCours) { encore = true; return; }
  enCours = true; etat();
  try {
    const envoi = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(base.attente).slice(0, 200)))); // 200 veaux au plus par envoi
    const stop = new AbortController(), minuteur = setTimeout(() => stop.abort(), 45000);
    let r;
    try {
      r = await (await fetch(window.ADRESSE_CLASSEUR, { method: "POST", signal: stop.signal,
        body: JSON.stringify({ code, modifs: Object.entries(envoi).map(([id, a]) => ({ id, elevage: a.elevage, nouveau: a.nouveau, supprimer: a.supprimer, champs: a.champs })) }) })).json();
    } finally { clearTimeout(minuteur); }
    if (!r.ok) souci = r.erreur === "lien" ? "lien" : "technique";
    else {
      souci = "";
      base = memoire.lire(cle) || base;
      // On ne retire que ce qui a été envoyé tel quel : une saisie faite entre-temps reste en attente.
      for (const [id, a] of Object.entries(envoi)) {
        const b = base.attente[id]; if (!b) continue;
        if (b.supprimer) { if (a.supprimer) delete base.attente[id]; continue; }
        b.nouveau = false;
        for (const k in a.champs) if (pareil(b.champs[k], a.champs[k])) delete b.champs[k];
        if (!Object.keys(b.champs).length || r.introuvables.includes(id)) delete base.attente[id];
      }
      base.elevage = r.elevage || ""; base.couleur = r.couleur || ""; base.elevages = r.elevages || []; base.cleRappel = r.cleRappel || "";
      base.veaux = Object.fromEntries(r.veaux.map(v => [v.id, v]));
      garder();
      if (placer()) return;
      if (!brouillon && document.activeElement?.id !== "r") afficher(); // ne jamais redessiner pendant une saisie
    }
  } catch { souci = "reseau"; }
  enCours = false; etat();
  if (equipe && !base.elevages?.length && !brouillon) afficher();
  if (encore) { encore = false; synchro(); }
}
function etat() {
  const e = $("#etat"), n = nbAttente(), txt = n + (n > 1 ? " veaux gardés" : " veau gardé") + " sur le téléphone";
  e.className = souci === "lien" || souci === "technique" ? "erreur" : n ? "attente" : "";
  e.textContent = DEMO ? "Démonstration : rien n'est envoyé"
    : souci === "lien" ? "Ce lien n'est plus valable. Demandez un nouveau lien."
    : enCours ? "Envoi en cours…"
    : souci === "technique" ? (n ? txt + ". " : "") + "Envoi impossible. Toucher pour réessayer"
    : n ? txt + ", envoi dès qu'il y a du réseau"
    : souci === "reseau" ? "Pas de réseau. Vous pouvez quand même saisir" : "✓ Tout est envoyé";
}
$("#etat").onclick = () => synchro();

/* ---------- RAPPELS DES PESÉES (notifications) ---------- */
// Le classeur envoie chaque matin un rappel aux téléphones abonnés, les jours où une pesée est prévue.
const cleRappel = "veaux:rappel:" + code;
const rappels = {
  possible: () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window,
  async abonnement() { try { const r = await navigator.serviceWorker.getRegistration(RACINE); return r ? await r.pushManager.getSubscription() : null; } catch { return null; } },
  dessiner(on) { const b = $("#bascule"); if (b) { b.setAttribute("aria-checked", on); b.querySelector(".txt").textContent = on ? "ON" : "OFF"; } },
  dire(t) { const m = $("#msgRappel"); if (m) m.textContent = t; },
  async montrer() {
    const b = $("#bascule"); if (!b) return;
    this.dessiner(!!memoire.lire(cleRappel));
    b.onclick = () => this.basculer();
    if (DEMO || !this.possible()) return;
    const on = !!(await this.abonnement()) && Notification.permission === "granted";
    memoire.ecrire(cleRappel, on); this.dessiner(on);
  },
  envoyer: async rappel => (await fetch(window.ADRESSE_CLASSEUR, { method: "POST", body: JSON.stringify({ code, rappel }) })).json(),
  installee: () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true,
  // Éleveurs, appli installée : rappels activés d'office. Le téléphone exige un toucher avant de demander
  // l'autorisation : la demande part donc au premier toucher dans l'appli. Jamais après un OFF choisi.
  async auto() {
    if (equipe || DEMO || this.attend || this.occupe || !base.cleRappel || !this.possible() || !this.installee()) return;
    if (memoire.lire(cleRappel + ":off") || Notification.permission === "denied") return;
    if (memoire.lire(cleRappel) && await this.abonnement()) return;
    if (Notification.permission === "granted") return this.activer();
    this.attend = true;
    document.addEventListener("click", () => { this.attend = false; if (Notification.permission === "default" && !memoire.lire(cleRappel + ":off")) this.activer(); }, { once: true, capture: true });
  },
  async basculer() {
    if (this.occupe) return;
    const on = $("#bascule").getAttribute("aria-checked") === "true";
    memoire.ecrire(cleRappel + ":off", on);
    if (DEMO) { memoire.ecrire(cleRappel, !on); return this.dessiner(!on); }
    if (!this.possible()) return this.dire(/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone
      ? "Sur iPhone : ajoutez d'abord l'appli à l'écran d'accueil (bouton Partager, puis « Sur l'écran d'accueil »), ouvrez-la depuis son icône, puis activez les rappels."
      : "Ce téléphone ou ce navigateur ne permet pas les rappels.");
    if (!on && !base.cleRappel) return this.dire("Les rappels ne sont pas encore prêts. Réessayez dans un moment, avec du réseau.");
    if (!on) return this.activer();
    this.occupe = true; this.dire("");
    try {
      const s = await this.abonnement();
      if (s) { await this.envoyer({ action: "desabonner", endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); }
      memoire.ecrire(cleRappel, false); this.dessiner(false); this.dire("Rappels désactivés sur ce téléphone.");
    } finally { this.occupe = false; }
  },
  async activer() {
    if (this.occupe) return;
    this.occupe = true; this.dire("");
    try {
      // La demande d'autorisation doit venir tout de suite après le toucher (iPhone).
      if (await Notification.requestPermission() !== "granted") return this.dire("Les notifications sont refusées. Autorisez-les dans les réglages du téléphone (Notifications), puis réessayez.");
      const reg = await navigator.serviceWorker.getRegistration(RACINE) || await navigator.serviceWorker.ready;
      const cle = Uint8Array.from(atob(base.cleRappel.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
      let s = await reg.pushManager.getSubscription();
      const k = s?.options?.applicationServerKey;
      if (s && k && new Uint8Array(k).join() !== cle.join()) { await s.unsubscribe(); s = null; }
      s = s || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cle });
      const r = await this.envoyer({ action: "abonner", endpoint: s.endpoint });
      if (!r.ok) { await s.unsubscribe(); return this.dire(r.erreur === "lien" ? "Ce lien n'est plus valable." : "Activation impossible. Réessayez avec du réseau."); }
      memoire.ecrire(cleRappel, true); this.dessiner(true);
      this.dire("Rappels activés : une notification arrive vers 8 h les jours où une pesée est prévue.");
    } catch { this.dire("Activation impossible. Réessayez avec du réseau."); }
    finally { this.occupe = false; }
  }
};

/* ---------- ÉCRANS ---------- */
let brouillon = null, route = "", filtre = "";
const aller = h => { location.hash = h; };
function tete(titre, retour) {
  const e = equipe && ferme(ici), choix = equipe && !e; // choix = écran où l'équipe choisit l'élevage
  teinter(choix ? NOIR : (e ? e.couleur : base.couleur) || document.documentElement.dataset.couleur);
  // L'équipe voit toujours dans quel élevage elle saisit.
  $("#tete").innerHTML = (retour ? '<button class="retour" type="button">‹ ' + (equipe && retour === "/" ? "Élevages" : "Retour") + "</button>" : "") + "<h1>" + (e && titre !== e.nom ? '<span class="ou">' + esc(e.nom) + "</span>" : "") + esc(titre) + "</h1>";
  if (retour) $(".retour").onclick = () => aller(retour);
}
// Toutes les teintes de la page viennent d'une seule couleur.
const NOIR = "#1a1a1a"; // couleur de l'équipe
// Chaque couleur a sa page (dossier), qui porte l'icône de cette couleur : l'iPhone lit l'icône dans la page, au chargement.
const PAGES = { "#1a1a1a": "noir", "#1d4a36": "vert", "#f2c200": "jaune", "#1f4e9c": "bleu", "#6b2fa0": "violet", "#b34700": "orange", "#b0246b": "rose", "#0b6e75": "turquoise", "#6b4423": "marron", "#7d1f2d": "bordeaux", "#0b72b5": "bleu-ciel" };
const RACINE = document.currentScript.src.replace(/app\.js.*$/, ""), SW = "sw.js?v=6";
// Passe à la page de la bonne couleur. Jamais pendant une saisie.
function placer() {
  const page = PAGES[equipe ? NOIR : base.couleur], sw = navigator.serviceWorker?.controller;
  if (DEMO || !code || !page || page === document.documentElement.dataset.page || brouillon || document.activeElement?.id === "r") return false;
  if (sw && !sw.scriptURL.endsWith(SW)) return false; // ancienne version encore active : on attend la nouvelle
  location.replace(RACINE + page + "/?e=" + code + location.hash);
  return true;
}
const melange = (a, b, part) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * part + parseInt(b.slice(i, i + 2), 16) * (1 - part)).toString(16).padStart(2, "0")).join("");
// Même teinte, plus claire : l = 1 donne du blanc
const nuance = (h, l) => {
  const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), M = Math.max(...c), m = Math.min(...c), L = (M + m) / 2;
  const k = M === m ? 0 : (1 - l) / (L > .5 ? 1 - L : L); // garde la saturation
  return "#" + c.map(x => Math.round(255 * Math.min(1, Math.max(0, l + (x - L) * k))).toString(16).padStart(2, "0")).join("");
};
const clarte = h => { const [r, v, b] = [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2); return .2126 * r + .7152 * v + .0722 * b; };
const texteSur = h => clarte(h) > .25 ? "#1a1a1a" : "#ffffff"; // texte noir sur une couleur claire (jaune)
function teinter(h) {
  const fonce = clarte(h) > .16 ? melange(h, "#000000", .42) : h; // une couleur claire est assombrie pour rester lisible sur du blanc
  const t = { bande: h, sur: texteSur(h), fonce, doux: melange(fonce, "#555555", .4), bord: melange(fonce, "#909090", .35), fond: nuance(h, .93), clair: nuance(h, .85), trait: nuance(h, .76) };
  for (const k in t) document.documentElement.style.setProperty("--" + k, t[k]);
  $("meta[name=theme-color]").content = h;
}
const boucle = v => v.numVeau ? '<span class="boucle">' + esc((chiffres(v.numVeau) || v.numVeau).slice(-4)) + "</span>" : '<span class="boucle vide">pas de boucle</span>';
const mortLe = v => "Mort" + (v.sexe === "Femelle" ? "e" : "") + (fr(v.dateMort) ? " le " + fr(v.dateMort) : "");
function aFaire(v) {
  if (v.mort === "Oui") return ['<span class="etq noir">' + mortLe(v) + "</span>"];
  const j = age(v), r = [];
  if (!v.numVeau) r.push("Boucle à ajouter");
  if (!v.numMere) r.push("Mère à ajouter");
  if (j >= 14 && j < 28 && !v.poids14) r.push("Pesée 14 jours");
  if (j >= 28 && !v.poids28) r.push("Pesée 28 jours");
  return r.map(t => '<span class="etq">' + t + "</span>");
}
const depuis = v => { const j = age(v); return j === null ? "Date de naissance à ajouter" : "Né" + (v.sexe === "Femelle" ? "e" : "") + " le " + fr(v.dateNaissance) + " (" + j + (j > 1 ? " jours)" : " jour)"); };
const court = v => v.numVeau ? (chiffres(v.numVeau) || v.numVeau).slice(-4) : "sans boucle";
// Pesées à faire : le jour prévu, ou en retard (même règle que sur la fiche du veau)
function peseesAFaire() {
  const r = [];
  for (const v of tous()) {
    if (v.mort === "Oui" || !fr(v.dateNaissance)) continue;
    const j = age(v);
    if (j >= 14 && j < 28 && !v.poids14) r.push({ v, s: "pesee14", nom: "Pesée 14 jours", retard: j - 14 });
    if (j >= 28 && !v.poids28) r.push({ v, s: "pesee28", nom: "Pesée 28 jours", retard: j - 28 });
  }
  return r.sort((a, b) => a.retard - b.retard);
}
// Protocole : un veau sur deux reçoit la seringue, dans l'ordre d'enregistrement.
function seringueSuivante() {
  const l = tous().filter(v => v.supplemente === "Oui" || v.supplemente === "Non");
  return l.length ? (l[l.length - 1].supplemente === "Oui" ? "Non" : "Oui") : "";
}
// Recherche par la fin du numéro du veau, et aussi par celui de la mère (veau pas encore bouclé).
function trouver(brut) {
  const n = chiffres(brut);
  return tous().filter(v => !brut || (n && (chiffres(v.numVeau).endsWith(n) || chiffres(v.numMere).endsWith(n) || chiffres(v.numVeau).slice(-4).startsWith(n) || chiffres(v.numMere).slice(-4).startsWith(n))))
    .sort((a, b) => (b.dateNaissance || "").localeCompare(a.dateNaissance || ""));
}
const ligneVeau = v => '<button class="veau" type="button" data-id="' + esc(v.id) + '">' + boucle(v) + '<span class="t"><p>' + depuis(v) + '</p><p class="m">' + (v.numMere ? "Mère " + esc(v.numMere) : "") + "</p>" + (v.mort === "Oui" ? '<span class="etq noir">' + mortLe(v) + "</span>" : "") + "</span></button>";
let annonce = null; // { texte, h } : message montré sur l'accueil après une saisie faite depuis l'accueil, jusqu'à ce qu'on le quitte
const annoncer = t => { annonce = t ? { texte: t, h: "#" + maison() } : null; };

function afficher() {
  $(".bas")?.remove(); $(".onglets")?.remove();
  ecran();
  if (code && (!equipe || ici) && !$(".bas") && (DEMO || /^https:\/\//.test(window.ADRESSE_CLASSEUR || ""))) barre();
  if (code) rappels.auto();
}
function ecran() {
  if (!code) { tete("Mes veaux"); $("#page").innerHTML = '<div class="msg">Ce lien est incomplet. Ouvrez l\'appli avec le lien reçu pour votre élevage.</div>'; $("#etat").hidden = true; return; }
  if (!DEMO && !/^https:\/\//.test(window.ADRESSE_CLASSEUR || "")) { tete("Mes veaux"); $("#page").innerHTML = '<div class="msg">L\'adresse du classeur manque dans le fichier config.js.</div>'; $("#etat").hidden = true; return; }
  const p = location.hash.slice(2).split("/"); // #/v/ID/section/suite
  if (equipe) {
    ici = p[0] === "v" ? veau(p[1])?.elevage ?? "" : p[0] === "e" || p[0] === "nouveau" ? p[1] : "";
    if (!ferme(ici)) { ici = ""; return choisirElevage(); }
  }
  const q = equipe && p[0] === "e" ? p.slice(2) : p; // écran dans l'élevage
  if (p[0] === "nouveau") return formulaire(nouvelId(), "veau", true);
  if (p[0] === "v" && veau(p[1])) {
    if (p[2] === "supprimer") return ecranSupprimer(p[1]);
    if (p[2] === "pesees") return choixPesee(p[1]);
    if (p[2] === "soins" || (p[2] === "soin" && p[3] !== "nouveau" && (!veau(p[1]).soins[p[3]] || verrou(veau(p[1]).soins[p[3]])))) return listeSoins(p[1]);
    if (p[2] === "soin") return formulaire(p[1], "soin", false, p[3], p[4] === "m");
    return SECTIONS[p[2]] ? formulaire(p[1], p[2], p[3] === "suite", undefined, p[3] === "m") : fiche(p[1]);
  }
  if (q[0] === "liste") return listeVeaux();
  if (q[0] === "chercher" && (q[1] === "soin" || q[1] === "pesee")) return chercher(q[1]);
  accueil();
}

// Bandeau du bas : tête de vache (les veaux), biberon (nouvelle naissance), stéthoscope (soin), balance (pesées, page d'arrivée)
const ICONES = {
  maison: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.2 12 3.8l9 7.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.6 9.6v10.2h4.6v-6h3.6v6h4.6V9.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  biberon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.6 2.2h2.8l.7 3.4H9.9z" fill="currentColor"/><rect x="8.2" y="5.6" width="7.6" height="2.6" rx="1" fill="currentColor"/><path d="M9 8.2h6c.9 1 1.4 2.3 1.4 3.6v7.6a2.4 2.4 0 0 1-2.4 2.4h-4a2.4 2.4 0 0 1-2.4-2.4v-7.6c0-1.3.5-2.6 1.4-3.6z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.6 13h3.2M8.6 16.2h3.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  balance: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v17M7 20.5h10M4.5 6.5h15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><circle cx="12" cy="4.2" r="1.6" fill="currentColor"/><path d="M5.5 7 2.6 13.4h5.8zM18.5 7l-2.9 6.4h5.8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M2.6 13.4a2.9 2.4 0 0 0 5.8 0zM15.6 13.4a2.9 2.4 0 0 0 5.8 0z" fill="currentColor"/></svg>',
  soin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 3.2H4.4v5.6a4.8 4.8 0 0 0 9.6 0V3.2h-1.1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.2 13.6v1.8a4.9 4.9 0 0 0 9.8 0v-1.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="19" cy="11.3" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  // la tête de veau de l'icône de l'appli
  vache: '<svg viewBox="40 60 470 420" aria-hidden="true"><g transform="translate(256 262) scale(.87) translate(-262 -262)"><path d="M166 178C122 128 58 124 24 158c10 62 72 96 140 80z" fill="#fbf1ea" stroke="#4a1810" stroke-width="6"/><path d="M150 192c-32-28-66-34-92-24 14 32 50 48 94 44z" fill="#eeb49c"/><path d="M346 178c44-50 108-54 142-20-10 62-72 96-140 80z" fill="#fbf1ea" stroke="#4a1810" stroke-width="6"/><path d="M256 88c78 0 120 46 116 116-2 52-20 94-27 142-6 56-42 92-89 92s-83-36-89-92c-7-48-25-90-27-142-4-70 38-116 116-116z" fill="#fbf1ea" stroke="#4a1810" stroke-width="6"/><path d="M236 89c-66 6-100 50-96 115 1 34 9 63 17 92 48 8 84-20 88-66 4-48-26-84-9-141z" fill="#4a1810"/><ellipse cx="256" cy="366" rx="104" ry="74" fill="#eeb49c"/><ellipse cx="217" cy="356" rx="14" ry="18" fill="#4a1810"/><ellipse cx="295" cy="356" rx="14" ry="18" fill="#4a1810"/><path d="M226 402q30 20 60 0" fill="none" stroke="#4a1810" stroke-width="11" stroke-linecap="round"/><circle cx="196" cy="240" r="21" fill="#fbf1ea"/><circle cx="316" cy="240" r="21" fill="#4a1810"/><g transform="translate(442 196) scale(1.12) translate(-432 -196)"><path d="M418 178h28l10 34h14a16 16 0 0 1 16 16v92a16 16 0 0 1-16 16h-76a16 16 0 0 1-16-16v-92a16 16 0 0 1 16-16h14z" fill="#ffbe3d" stroke="#4a1810" stroke-width="12" stroke-linejoin="round"/><circle cx="432" cy="196" r="8" fill="#4a1810"/></g></g></svg>'
};
function barre() {
  const h = location.hash.slice(2), veaux = /^(v\/|liste|e\/[^/]+\/liste)/.test(h), soin = /(^|\/)chercher\/soin$/.test(h);
  const n = document.createElement("nav"); n.className = "onglets"; n.setAttribute("aria-label", "Menu");
  n.innerHTML = [["vache", "Mes veaux", versListe(), veaux], ["biberon", "Nouvelle naissance", versNaissance(), false], ["soin", "Soin", B() + "/chercher/soin", soin], ["balance", "Pesées", maison(), !veaux && !soin]]
    .map(([i, nom, h, actif]) => '<button type="button" data-aller="' + esc(h) + '" class="' + i + (actif ? ' actif" aria-current="page"' : '"') + '><span class="ico">' + ICONES[i] + "</span>" + nom + "</button>").join("");
  document.body.append(n);
  n.querySelectorAll("button").forEach(b => b.onclick = () => { if (b.dataset.aller === versListe()) filtre = ""; aller(b.dataset.aller); });
}

// Équipe seulement : liste des élevages, chacun avec sa couleur
function choisirElevage() {
  const nb = id => [...new Set([...Object.keys(base.veaux), ...Object.keys(base.attente)])].map(veau).filter(v => v?.elevage === id).length;
  tete("Choisir un élevage");
  $("#page").innerHTML = (base.elevages || []).map(e => { const n = nb(e.id);
    return '<button class="ferme" type="button" data-e="' + esc(e.id) + '" style="background:' + esc(e.couleur) + ";color:" + texteSur(e.couleur) + '"><b>' + esc(e.nom) + "</b><span>" + n + (n > 1 ? " veaux" : " veau") + " ›</span></button>"; }).join("") ||
    '<p class="vide-liste">' + (souci ? "Ouvrez l'appli une première fois avec du réseau." : "Chargement des élevages…") + "</p>";
  document.querySelectorAll("[data-e]").forEach(b => b.onclick = () => { filtre = ""; aller("/e/" + b.dataset.e); });
}

const champRecherche = '<div class="recherche"><input id="r" type="search" inputmode="numeric" autocomplete="off" placeholder=" "><label for="r"><b>🔍 Retrouver un veau</b> (4 derniers chiffres du veau ou de la mère)</label></div><div id="liste"></div>';

// Balance (page d'arrivée) : pesées du jour, puis pesée d'un autre veau
function accueil() {
  tete(equipe ? ferme(ici).nom : base.elevage || "Mes veaux", equipe ? "/" : "");
  const l = peseesAFaire();
  $("#page").innerHTML = (annonce?.h === location.hash ? '<p class="annonce" role="status">' + esc(annonce.texte) + "</p>" : "") +
    '<div class="faire"><h2>À faire aujourd\'hui</h2>' + (equipe ? "" : '<span class="rappel">Rappels <button type="button" id="bascule" class="bascule" role="switch" aria-checked="false" aria-label="Rappels des pesées"><span class="txt">OFF</span><span class="rond"></span></button></span>') + '</div>' +
    '<p class="aide" id="msgRappel" role="status"></p>' +
    (l.map(x => '<button class="veau afaire" type="button" data-id="' + esc(x.v.id) + '" data-s="' + x.s + '">' + boucle(x.v) + '<span class="t"><p><b>' + x.nom + '</b></p><p class="m">' +
      (x.retard ? '<span class="retard">En retard de ' + x.retard + (x.retard > 1 ? " jours" : " jour") + "</span> (prévue le " + fr(plusJours(x.v.dateNaissance, x.s === "pesee14" ? 14 : 28)) + ")" : "Aujourd'hui") +
      "</p></span><span class=\"go\">›</span></button>").join("") || '<p class="vide-liste">Aucune pesée à faire aujourd\'hui.</p>') +
    '<button class="plein second" id="pesee" type="button">⚖️ Enregistrer une pesée</button>';
  $("#pesee").onclick = () => aller(B() + "/chercher/pesee");
  document.querySelectorAll(".afaire").forEach(b => b.onclick = () => aller("/v/" + b.dataset.id + "/" + b.dataset.s + "/m"));
  rappels.montrer();
}

// Tête de vache : tous les veaux, avec la recherche
function listeVeaux() {
  tete(equipe ? ferme(ici).nom : "Mes veaux", equipe ? "/" : "");
  $("#page").innerHTML = champRecherche;
  const liste = () => {
    const brut = filtre = $("#r").value.trim(), l = trouver(brut);
    $("#liste").innerHTML = l.map(ligneVeau).join("") ||
      '<p class="vide-liste">' + (brut ? "Aucun veau avec ce numéro. Essayez les 4 derniers chiffres de la mère." : "Aucun veau pour l'instant. Touchez le biberon, en bas, pour enregistrer une naissance.") + "</p>";
    document.querySelectorAll(".veau").forEach(b => b.onclick = () => aller("/v/" + b.dataset.id));
  };
  $("#r").value = filtre; $("#r").oninput = liste; liste();
}

// Soin ou pesée depuis l'accueil : d'abord le numéro du veau
function chercher(type) {
  const soin = type === "soin";
  tete(soin ? "🩺 Enregistrer un soin" : "⚖️ Enregistrer une pesée", maison());
  $("#page").innerHTML = '<p class="q">Quel veau ?</p>' + champRecherche;
  const liste = () => {
    const brut = $("#r").value.trim(), l = brut ? trouver(brut) : [];
    $("#liste").innerHTML = l.map(ligneVeau).join("") ||
      '<p class="vide-liste">' + (brut ? "Aucun veau avec ce numéro. Essayez les 4 derniers chiffres de la mère." : "Tapez le numéro du veau, puis touchez-le dans la liste.") + "</p>";
    document.querySelectorAll(".veau").forEach(b => b.onclick = () => aller("/v/" + b.dataset.id + (soin ? "/soin/nouveau/m" : "/pesees")));
  };
  $("#r").oninput = liste; liste(); $("#r").focus();
}

// Pesée depuis l'accueil : laquelle ?
function choixPesee(id) {
  const v = veau(id);
  tete("⚖️ Quelle pesée ?", B() + "/chercher/pesee");
  $("#page").innerHTML = '<div class="entete">' + boucle(v) + '<div><p class="n">' + esc(v.numVeau || "Pas encore bouclé") + "</p><p>" + depuis(v) + "</p></div></div>" + cartePesees(v);
  document.querySelectorAll("[data-s]").forEach(b => b.onclick = () => aller("/v/" + id + "/" + b.dataset.s + "/m"));
}

// « (3 jours) » : âge du veau à une date donnée
function ageA(v, date) {
  if (!fr(v.dateNaissance) || !fr(date)) return "";
  const n = Math.round((jour(date) - jour(v.dateNaissance)) / 864e5);
  return " (" + n + (n > 1 ? " jours)" : " jour)");
}
function resume(v, s) {
  return SECTIONS[s].champs.filter(f => v[f.c] && (!f.si || f.si(v)))
    .map(f => f.q.replace(/ ?\?$/, "") + " : " + (f.t === "date" ? fr(v[f.c]) : v[f.c])).join("\n") || "Rien de saisi";
}
const PESEES = [[0, "À la naissance"], [14, "À 14 jours"], [28, "À 28 jours"]];
function cartePesees(v) {
  return '<div class="section"><b>⚖️ Pesées</b>' + PESEES.map(([j, nom]) => {
    const p = v["poids" + j], le = v["datePoids" + j], prevu = j && fr(v.dateNaissance) ? "prévue le " + fr(plusJours(v.dateNaissance, j)) : "";
    return '<button class="pesee" type="button" data-s="pesee' + j + '"><span class="t"><strong>' + nom + "</strong><small>" + (p ? (fr(le) ? "le " + fr(le) : "") : prevu) + "</small></span>" +
      (p ? '<span class="kg">' + virgule(p) + " kg</span><u>Modifier</u>" : '<span class="ajout">+ Ajouter</span>') + "</button>";
  }).join("") + "</div>";
}
// Soin enregistré avec le lien de l'équipe (noir) : fait par le vétérinaire. L'éleveur le voit sans pouvoir le changer.
const verrou = x => !equipe && x.par === "veto";
const parVeto = x => x.par === "veto" ? "🩺 Vétérinaire · " : "";
function carteSoins(v) {
  return '<button class="section" type="button" data-s="soins"><b>🩺 Soins<span>' + (v.soins.length ? "Voir ou ajouter" : "Ajouter") + "</span></b><small>" +
    (v.soins.map(x => esc(parVeto(x) + [x.motif, fr(x.date) + ageA(v, x.date), x.nature].filter(Boolean).join(", "))).join("\n") || "Aucun soin enregistré") + "</small></button>";
}
function listeSoins(id) {
  const v = veau(id);
  tete("🩺 Soins", "/v/" + id);
  $("#page").innerHTML = '<div class="entete">' + boucle(v) + '<div><p class="n">' + esc(v.numVeau || "Pas encore bouclé") + "</p><p>" + depuis(v) + "</p></div></div>" +
    '<button class="plein" type="button" id="as">+ Ajouter un soin</button><div style="height:18px"></div>' +
    (v.soins.map((x, n) => ({ x, n })).sort((a, b) => (b.x.date || "").localeCompare(a.x.date || "")).map(({ x, n }) =>
      '<button class="section" type="button" data-n="' + n + '"><b>' + esc(x.motif || "Soin") + "<span>" + (verrou(x) ? "🔒" : "Modifier") + "</span></b><small>" + esc(parVeto(x) + fr(x.date) + ageA(v, x.date)) + (x.nature ? "\n" + esc(x.nature) : "") + "</small></button>").join("") ||
      '<p class="vide-liste">Aucun soin enregistré pour ce veau.</p>');
  $("#as").onclick = () => aller("/v/" + id + "/soin/nouveau");
  document.querySelectorAll("[data-n]").forEach(b => b.onclick = () => verrou(v.soins[b.dataset.n]) ? alert("Ce soin a été enregistré par le vétérinaire. Vous ne pouvez pas le modifier.") : aller("/v/" + id + "/soin/" + b.dataset.n));
}
function fiche(id) {
  const v = veau(id);
  tete("Fiche du veau", versListe());
  $("#page").innerHTML = '<div class="entete">' + boucle(v) + '<div><p class="n">' + esc(v.numVeau || "Pas encore bouclé") + "</p><p>" + depuis(v) + "</p>" + aFaire(v).join("") + "</div></div>" +
    ["veau", "mere", "velage"].map(s => '<button class="section" type="button" data-s="' + s + '"><b>' + SECTIONS[s].titre + "<span>" + (resume(v, s) === "Rien de saisi" ? "Remplir" : "Modifier") + "</span></b><small>" + esc(resume(v, s)) + "</small></button>").join("") + cartePesees(v) + carteSoins(v) +
    (v.mort === "Oui" ? '<button class="section deces" type="button" data-s="mort"><b>Animal décédé<span>Modifier</span></b><small>' + (fr(v.dateMort) ? "Le " + fr(v.dateMort) + ageA(v, v.dateMort) + "\n" : "") + esc(v.causeMort ? "Cause : " + v.causeMort : "Cause non renseignée") + "</small></button>"
      : '<button class="plein noir" type="button" id="dc">Animal décédé</button>') +
    '<button class="lien rouge" type="button" id="sup">Supprimer ce veau, enregistré par erreur</button>';
  if ($("#dc")) $("#dc").onclick = () => aller("/v/" + id + "/mort");
  $("#sup").onclick = () => v.soins.some(verrou) ? alert("Ce veau a un soin enregistré par le vétérinaire : seul le vétérinaire peut le supprimer.") : aller("/v/" + id + "/supprimer");
  document.querySelectorAll("[data-s]").forEach(b => b.onclick = () => aller("/v/" + id + "/" + b.dataset.s));
}

function ecranSupprimer(id) {
  const v = veau(id);
  tete("Supprimer ce veau ?", "/v/" + id);
  $("#page").innerHTML = '<div class="entete">' + boucle(v) + '<div><p class="n">' + esc(v.numVeau || "Pas encore bouclé") + "</p><p>" + depuis(v) + "</p>" + (v.numMere ? "<p>Mère " + esc(v.numMere) + "</p>" : "") + "</div></div>" +
    '<p>À utiliser seulement si ce veau n\'existe pas. Toute sa fiche sera effacée.</p><p>Si le veau est mort, revenez à sa fiche et touchez « Animal décédé ».</p>' +
    '<button class="plein danger" type="button" id="oui">Supprimer ce veau</button><button class="lien" type="button" id="non">Garder ce veau</button>';
  $("#oui").onclick = () => { supprimer(id); aller(versListe()); };
  $("#non").onclick = () => aller("/v/" + id);
}

// rang : numéro du soin à modifier, ou « nouveau ». Le formulaire porte alors sur ce soin, sinon sur le veau.
// m : saisie lancée depuis l'accueil, on y revient ensuite.
function formulaire(id, s, suite, rang, m) {
  const soin = s === "soin", nouveauSoin = rang === "nouveau", retour = m ? maison() : "/v/" + id + (soin ? "/soins" : "");
  const origine = soin ? (nouveauSoin ? { motif: "", date: iso(new Date()), nature: "" } : veau(id).soins[rang]) : veau(id) || { id, soins: [] };
  const naissance = () => soin ? veau(id).dateNaissance : d.dateNaissance;
  const d = JSON.parse(JSON.stringify(origine)), sec = SECTIONS[s], etape = ETAPES.indexOf(s);
  if (!veau(id)) d.dateNaissance = iso(new Date());
  const auj = iso(new Date());
  // Date de pesée proposée : le jour prévu, ou aujourd'hui s'il n'est pas encore arrivé.
  for (const c of sec.champs) if (c.poids && !d[c.c]) { const p = fr(d.dateNaissance) ? plusJours(d.dateNaissance, c.j) : auj; d[c.c] = p > auj ? auj : p; }
  if (s === "mort" && !d.dateMort) d.dateMort = auj;
  // Nouveau veau : seringue proposée selon le veau enregistré juste avant (un sur deux)
  const seringue = s === "veau" && !veau(id) ? seringueSuivante() : "";
  if (seringue) d.supplemente = seringue;
  const initial = JSON.stringify(d);
  brouillon = { change: () => JSON.stringify(d) !== initial };
  tete(soin && nouveauSoin ? "🩺 Nouveau soin" : sec.titre, veau(id) ? retour : maison());
  $("#page").innerHTML = (s === "mort" ? '<p>À remplir seulement si ce veau est mort avant ses 28 jours.</p>' : "") + (suite ? '<p class="etape">Étape ' + (etape + 1) + " sur " + ETAPES.length + "</p>" : "") +
    (seringue ? '<div class="seringue ' + (seringue === "Oui" ? "oui" : "non") + '" role="status"><b>💉 Ce veau : ' + (seringue === "Oui" ? "à complémenter" : "ne pas complémenter") + "</b>Le veau enregistré juste avant lui " + (seringue === "Oui" ? "n'a pas eu" : "a eu") + " la seringue.</div>" : "") + '<form id="f" novalidate></form>';
  const bas = document.createElement("div"); bas.className = "bas";
  bas.innerHTML = '<div class="l"><button class="plein" type="button">' + (suite && etape < ETAPES.length - 1 ? "Enregistrer et continuer" : s === "mort" && d.mort !== "Oui" ? "Confirmer le décès" : "Enregistrer") + "</button>" +
    (suite && etape > 0 ? '<button class="lien" type="button">Compléter plus tard</button>' : "") + (s === "mort" && d.mort === "Oui" ? '<button class="lien" type="button" id="vivant">Annuler le décès : ce veau est vivant</button>' : "") + (soin && !nouveauSoin ? '<button class="lien rouge" type="button" id="xs">Supprimer ce soin</button>' : "") + "</div>";
  document.body.append(bas);
  const f = $("#f");
  f.onsubmit = e => { e.preventDefault(); valider(); };

  const boutons = (o, val, attr) => '<div class="choix" role="group">' + o.map(x => '<button type="button" ' + attr + ' data-val="' + esc(x) + '" aria-pressed="' + (x === val) + '">' + esc(x) + "</button>").join("") + "</div>";
  function dessiner() {
    f.innerHTML = sec.champs.filter(c => !c.si || c.si(d)).map(c => {
      const val = d[c.c] ?? "", aide = c.aide || (c.poids ? "À changer si la pesée n'a pas eu lieu ce jour-là." : "");
      let h = '<div class="champ" data-champ="' + c.c + '">' + (c.t === "choix" ? '<div class="q">' : '<label class="q" for="i-' + c.c + '">') + esc(c.q) + (c.t === "choix" ? "</div>" : "</label>") + (aide ? '<p class="aide">' + esc(aide) + "</p>" : "");
      if (c.t === "choix") {
        const autre = c.autre && (d["_" + c.c] || (val && !c.o.includes(val)));
        h += boutons(c.autre ? [...c.o, "Autre"] : c.o, autre ? "Autre" : val, 'data-c="' + c.c + '"');
        if (autre) h += '<input style="margin-top:10px" aria-label="Autre" placeholder="Préciser" data-t="' + c.c + '" value="' + esc(val) + '">';
      } else if (c.t === "long") h += '<textarea id="i-' + c.c + '" data-t="' + c.c + '">' + esc(val) + "</textarea>";
      else h += '<input id="i-' + c.c + '" data-t="' + c.c + '" value="' + (c.t === "poids" ? virgule(val) : esc(val)) + '" autocomplete="off" ' + (c.t === "date" ? 'type="date" max="' + iso(new Date()) + '"' : c.t === "poids" ? 'inputmode="decimal"' : c.t === "numero" ? 'autocapitalize="characters" placeholder="FR 15 1234 5678"' : "") + ">";
      return h + "</div>";
    }).join("");
    f.querySelectorAll("[data-c]").forEach(b => b.onclick = () => {
      const k = b.dataset.c, x = b.dataset.val;
      if (x === "Autre") { d["_" + k] = true; d[k] = ""; }
      else { delete d["_" + k]; d[k] = d[k] === x ? "" : x; }
      dessiner();
    });
    f.querySelectorAll("[data-t]").forEach(i => i.oninput = () => { d[i.dataset.t] = i.value; });
  }
  function refuser(c, texte) {
    const z = f.querySelector(c);
    f.querySelectorAll(".erreurChamp").forEach(x => x.remove());
    const e = document.createElement("p"); e.className = "erreurChamp"; e.setAttribute("role", "alert"); e.textContent = texte;
    z.append(e); z.scrollIntoView({ block: "center" });
  }
  function valider() {
    const patch = {};
    for (const c of sec.champs) {
      let x = d[c.c], ou = '[data-champ="' + c.c + '"]';
      if (c.si && !c.si(d)) x = "";
      else if (c.poids && !String(d[c.poids] ?? "").trim()) x = ""; // pas de poids, pas de date
      else {
        x = String(x ?? "").trim();
        if (c.t === "numero") {
          x = x.toUpperCase().replace(/[\s.\-]/g, "");
          if (c.c === "numVeau" && x && !veau(id) && tous().some(v => chiffres(v.numVeau) && chiffres(v.numVeau) === chiffres(x))) {
            alert("Ce veau existe déjà.");
            brouillon = null; filtre = chiffres(x).slice(-4); aller(versListe()); return;
          }
          if (c.c === "numVeau" && x) {
            if (chiffres(x).length < 10 && x !== origine.numVeau && !confirm("Ce numéro semble incomplet (un numéro complet a 10 chiffres). Enregistrer quand même ?")) return;
            if (chiffres(x).length >= 10 && tous().some(v => v.id !== id && chiffres(v.numVeau) === chiffres(x))) return refuser(ou, "Un autre veau porte déjà ce numéro.");
          }
        }
        if (c.t === "poids" && x) {
          x = x.replace(",", ".").replace(/\s*kg$/i, "");
          if (!/^\d+(\.\d+)?$/.test(x) || +x < 10 || +x > 200) return refuser(ou, "Le poids doit être entre 10 et 200 kg.");
          x = String(+x);
        }
        if ((c.obligatoire || c.poids) && !x) return refuser(ou, "Cette information est nécessaire.");
        if (c.t === "date" && x > iso(new Date())) return refuser(ou, "La date ne peut pas être dans le futur.");
        if ((c.poids || soin || s === "mort") && c.t === "date" && fr(naissance()) && x < naissance()) return refuser(ou, "La date ne peut pas être avant la naissance (" + fr(naissance()) + ").");
        if (c.c === "dateMort" && fr(naissance()) && x > plusJours(naissance(), 28)) return refuser(ou, "À cette date, le veau avait plus de 28 jours : sa mort n'est pas à déclarer ici.");
      }
      if (!pareil(x, origine[c.c])) patch[c.c] = x;
    }
    if (soin) {
      const y = { ...origine, ...patch };
      if (nouveauSoin && equipe) y.par = "veto";
      if (!y.motif && !y.nature) return refuser('[data-champ="motif"]', "Indiquez pourquoi ce soin a été fait.");
      if (m) annoncer("✓ Soin enregistré pour le veau " + court(veau(id)));
      return garderSoins(l => { if (nouveauSoin) l.push(y); else l[rang] = y; });
    }
    if (s === "mort" && origine.mort !== "Oui") patch.mort = "Oui";
    brouillon = null;
    if (m) annoncer(Object.keys(patch).length ? "✓ " + sec.titre.replace(/^\S+ /, "") + " enregistrée pour le veau " + court(veau(id)) : "");
    if (Object.keys(patch).length || !veau(id)) noter(id, patch);
    continuer();
  }
  function garderSoins(changer) {
    const l = JSON.parse(JSON.stringify(veau(id).soins)); changer(l);
    brouillon = null;
    // La colonne « Soins particuliers » passe à « Oui » dès le premier soin. Elle reste vide sinon.
    noter(id, { soins: l, soinsOuiNon: l.length ? "Oui" : "" });
    aller(retour);
  }
  function continuer() {
    brouillon = null;
    aller(suite && etape < ETAPES.length - 1 ? "/v/" + id + "/" + ETAPES[etape + 1] + "/suite" : m ? maison() : "/v/" + id);
  }
  bas.querySelector(".plein").onclick = valider;
  if ($("#vivant")) $("#vivant").onclick = () => { brouillon = null; noter(id, { mort: "", dateMort: "", causeMort: "" }); aller("/v/" + id); };
  else if ($("#xs")) $("#xs").onclick = () => { if (confirm("Supprimer ce soin ?")) garderSoins(l => l.splice(rang, 1)); };
  else if (bas.querySelector(".lien")) bas.querySelector(".lien").onclick = () => aller("/v/" + id);
  dessiner();
}

addEventListener("hashchange", () => {
  if (location.hash === route) return;
  if (brouillon?.change() && !confirm("Quitter sans enregistrer ?")) { history.replaceState(null, "", route || "#/"); return; }
  brouillon = null; route = location.hash; if (annonce?.h !== route) annonce = null; afficher(); scrollTo(0, 0);
});
addEventListener("online", synchro);
addEventListener("offline", () => { souci = "reseau"; etat(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) synchro(); });
addEventListener("storage", e => { if (e.key === cle) { base = memoire.lire(cle) || base; if (!brouillon) afficher(); etat(); } });
setInterval(() => { if (nbAttente()) synchro(); }, 60000);
$("main").insertAdjacentHTML("beforeend", '<p class="credit">Créé par BOUSQUET Talia</p>');
route = location.hash;
if (!placer()) { etat(); afficher(); synchro(); }
if (!DEMO) {
  navigator.serviceWorker?.addEventListener("controllerchange", placer);
  navigator.serviceWorker?.register(RACINE + SW).catch(() => {});
  navigator.storage?.persist?.();
}
